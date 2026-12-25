'use strict';
/* The private journal. Each entry is encrypted before it is saved, here and in Google Drive.
   A random key locks the entries. That key is itself locked twice: by the password and by the recovery code.
   Neither is ever stored or sent. If Google Drive is connected, a third lock allows a reset through the person's own
   Google account after a day's wait (api/recover.mjs). */
const JDRAFT='tally.draft.journal',ROUNDS=600000,AWAY=60000,IDLE=5*60000;
let J={keys:new Map(),list:new Map(),mode:'',code:'',draft:'',head:'',q:'',edit:''},jIdle,jDraftT,jGone=0;
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))),un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),utf=s=>new TextEncoder().encode(s),rnd=n=>crypto.getRandomValues(new Uint8Array(n));
const canLock=()=>!!(window.crypto&&crypto.subtle);
async function stretch(secret,salt){const k=await crypto.subtle.importKey('raw',utf(secret.normalize('NFKC')),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ROUNDS},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function lockKey(raw,secret){const salt=rnd(16),iv=rnd(12);return {salt:b64(salt),iv:b64(iv),ct:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},await stretch(secret,salt),raw))}}
async function openKey(box,secret){try{return await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(box.iv)},await stretch(secret,un64(box.salt)),un64(box.ct))}catch{return null}}
const useKey=raw=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
async function seal(key,id,o){const iv=rnd(12),d=utf(JSON.stringify(o)),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf(id)},key,d));let s='';for(let i=0;i<ct.length;i+=8192)s+=String.fromCharCode(...ct.subarray(i,i+8192));return {iv:b64(iv),ct:btoa(s)}}
async function unseal(key,id,x){return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(x.iv),additionalData:utf(id)},key,un64(x.ct))))}
const newCode=()=>{const a='ABCDEFGHJKMNPQRSTUVWXYZ23456789';let s='';while(s.length<20)for(const b of rnd(32))if(b<248&&s.length<20)s+=a[b%31];return s.match(/.{5}/g).join('-')};
const bareCode=s=>s.toUpperCase().replace(/[^A-Z0-9]/g,'');
/* What may be saved: only the locked form */
const okB=(s,n)=>typeof s==='string'&&s.length>0&&s.length<n&&/^[A-Za-z0-9+/=]+$/.test(s),okBox=b=>b&&okB(b.salt,64)&&okB(b.iv,64)&&okB(b.ct,200),okU=s=>typeof s==='string'&&/^[\w-]{20,2000}$/.test(s),okId=s=>/^[\w-]{1,40}$/.test(s);
const cleanVaults=a=>(Array.isArray(a)?a:[]).filter(v=>v&&okId(v.id)&&okBox(v.pw)&&okBox(v.rc)).map(v=>({id:v.id,made:+v.made||1,pw:{salt:v.pw.salt,iv:v.pw.iv,ct:v.pw.ct},rc:{salt:v.rc.salt,iv:v.rc.iv,ct:v.rc.ct},...(okBox(v.gw)&&okU(v.g)&&{gw:{salt:v.gw.salt,iv:v.gw.iv,ct:v.gw.ct},g:v.g}),...(v.ask&&okU(v.ask.t)&&+v.ask.at>0&&{ask:{t:v.ask.t,at:+v.ask.at}}),...(v.nog&&{nog:1}),u:+v.u||1}));
const cleanJournal=a=>(Array.isArray(a)?a:[]).filter(e=>e&&okId(e.id)&&okId(e.v)&&okB(e.iv,64)&&okB(e.ct,1e6)).map(e=>({id:e.id,v:e.v,iv:e.iv,ct:e.ct,u:+e.u||1}));
const mainVault=()=>[...S.vaults].sort((a,b)=>a.made-b.made||(a.id<b.id?-1:1)).find(v=>J.keys.has(v.id));

function jTouch(){clearTimeout(jIdle);if(J.keys.size)jIdle=setTimeout(jLock,IDLE)}
async function keepDraft(text,key=mainVault()&&J.keys.get(mainVault().id),title=$('jhead')?$('jhead').value:J.head){J.draft=text;J.head=title;try{if(!text&&!title)localStorage.removeItem(JDRAFT);else if(key)localStorage.setItem(JDRAFT,JSON.stringify(await seal(key,'draft',{text,title})))}catch{}}
function jLock(){fHold=null;if(!J.keys.size)return;const b=$('jnote');clearTimeout(jDraftT);clearTimeout(jIdle);stopMic();if(b)keepDraft(b.value);
  J={keys:new Map(),list:new Map(),mode:'',code:'',draft:'',head:'',q:'',edit:''};if(location.hash==='#journal')render()}
async function jRead(){for(const e of S.journal){const k=J.keys.get(e.v),have=J.list.get(e.id);if(!k||have?.u===e.u)continue;try{J.list.set(e.id,{...await unseal(k,e.id,e),u:e.u})}catch{J.list.set(e.id,{bad:true,text:'',at:0,u:e.u})}}
  for(const id of [...J.list.keys()])if(!S.journal.some(e=>e.id===id))J.list.delete(id)}
async function gAsk(o){const r=await fetch('/api/recover',{method:'POST',headers:{'X-Akosile':'1','Content-Type':'application/json'},body:JSON.stringify(o)}),j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'google');return j}
/* Adds the Google lock. Needs the raw key, so it can only run while the password or code is being used. */
async function gKeep(id,raw){if(!drive.on||window.claude)return false;const v=S.vaults.find(v=>v.id===id);if(!v||v.nog||v.g)return !!v?.g;
  try{const key=b64(rnd(32)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,''),{box}=await gAsk({step:'keep',key}),gw=await lockKey(raw,key),n=S.vaults.find(v=>v.id===id);if(!n)return false;n.g=box;n.gw=gw;n.u=Date.now();save();return true}catch{return false}}
const asked=()=>S.vaults.find(v=>v.ask);
const waitText=at=>{const h=Math.ceil((at-Date.now())/3600e3);return h>1?`in ${h} hours`:'within the hour'};
async function jOpen(secret,by){let hit=null;for(const v of S.vaults){const raw=await openKey(v[by],secret);if(raw){J.keys.set(v.id,await useKey(raw));hit={v,raw}}}
  if(hit)await jReady();return hit}
async function jReady(){await jRead();try{const d=localStorage.getItem(JDRAFT);if(d)for(const k of J.keys.values())try{const x=await unseal(k,'draft',JSON.parse(d));J.draft=x.text||'';J.head=x.title||'';break}catch{}}catch{}jTouch()}

/* Opening with a fingerprint or face. Off unless the person chooses it, and only for this device.
   The phone checks the finger itself and, through a passkey, hands back a secret (WebAuthn "prf"). That secret locks a copy
   of the journal key, kept in this browser only. Without the finger there is nothing here that opens the journal. */
const FKEY='tally.finger',BIO=/iP(hone|ad|od)/.test(navigator.userAgent)?'Face ID or Touch ID':'fingerprint',FSALT=utf('akosile journal key v1');let bioOK=false,fHold=null,fBusy=false;
if(window.PublicKeyCredential&&!window.claude&&canLock())addEventListener('load',async()=>{try{bioOK=await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()&&(await PublicKeyCredential.getClientCapabilities?.())?.['extension:prf']!==false}catch{}if(bioOK&&/^#(journal|more)$/.test(location.hash))calm()});
function finger(){try{const f=JSON.parse(localStorage.getItem(FKEY));return f&&okB(f.cred,2000)&&okB(f.iv,64)&&okB(f.ct,200)&&S.vaults.some(v=>v.id===f.v)?f:null}catch{return null}}
function fForget(){let f=null;try{f=JSON.parse(localStorage.getItem(FKEY));localStorage.removeItem(FKEY)}catch{}if(f?.cred)fDrop(f.cred)}
const fDrop=c=>{try{PublicKeyCredential.signalUnknownCredential?.({rpId:location.hostname,credentialId:c.replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'')})?.catch(()=>{})}catch{}};
const fKeyOf=async bits=>crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(32),info:FSALT},await crypto.subtle.importKey('raw',bits,'HKDF',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
async function fTouch(cred){const c=await navigator.credentials.get({publicKey:{challenge:rnd(32),rpId:location.hostname,allowCredentials:[{type:'public-key',id:un64(cred),transports:['internal']}],userVerification:'required',timeout:60000,extensions:{prf:{eval:{first:FSALT}}}}});return c.getClientExtensionResults().prf?.results?.first}
/* Step one makes the passkey, step two asks it for the secret. Some phones do both with one touch. */
async function fSet(){const h=fHold;let bits;
  if(!h.cred){const c=await navigator.credentials.create({publicKey:{challenge:rnd(32),rp:{name:'Akosile',id:location.hostname},user:{id:rnd(16),name:'Akosile journal',displayName:'Akosile journal'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
      authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'required',requireResidentKey:true,userVerification:'required'},timeout:60000,extensions:{prf:{eval:{first:FSALT}}}}}),p=c.getClientExtensionResults().prf;
    h.cred=b64(c.rawId);bits=p?.results?.first;if(!bits&&!p?.enabled){fDrop(h.cred);throw Error('noprf')}}
  if(!bits)bits=await fTouch(h.cred);if(!bits){fDrop(h.cred);throw Error('noprf')}
  const iv=rnd(12),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf(h.v)},await fKeyOf(bits),h.raw),old=finger();
  localStorage.setItem(FKEY,JSON.stringify({v:h.v,cred:h.cred,iv:b64(iv),ct:b64(ct)}));if(old&&old.cred!==h.cred)fDrop(old.cred)}
async function fTry(){if(fBusy||!fHold)return;fBusy=true;try{await fSet();fHold=null;J.mode='';render();toast(`Done. Next time, open your journal with your ${BIO}.`)}
  catch(e){if(e.message==='noprf'){fHold=null;J.mode='';bioOK=false;render();toast('This phone cannot do this safely. Carry on with your password.')}else if(fHold){J.mode='touch';render();const x=$('jErr');if(x&&fHold.tried)x.textContent='That did not go through. Try again, or leave it for now.';fHold.tried=1}}finally{fBusy=false}}
async function fOpen(){const f=finger();if(!f||fBusy)return;fBusy=true;const err=t=>{const e=$('fErr');if(e)e.textContent=t};err('');
  try{const bits=await fTouch(f.cred);if(!bits)throw 0;const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(f.iv),additionalData:utf(f.v)},await fKeyOf(bits),un64(f.ct));
    J.keys.set(f.v,await useKey(raw));await jReady();for(const v of S.vaults)if(v.ask){delete v.ask;v.u=Date.now();save()}render();gKeep(f.v,raw).then(calm)}
  catch{err('That did not open it. Try again, or type your password.')}finally{fBusy=false}}
const fNote=`Any fingerprint, face or screen PIN that unlocks this phone will also open your journal. If you share your phone, stay with the password.`;

const jField=(id,l,a='current-password')=>`<label class="f">${l}<input id="${id}" type="password" autocomplete="${a}" maxlength="200"></label>`;
const jErr='<p class="err" id="jErr" role="alert"></p>';
function gCard(){const v=S.vaults.find(v=>v.g);if(!v)return `<p class="muted" style="max-width:560px">Resetting with Google was not set up for this journal, so you need the code you wrote down.</p>`;
  if(!v.ask)return `<section class="card" style="max-width:560px"><h2>Reset with Google</h2><p>You will be able to choose a new password after 24 hours. The wait protects you if somebody else is holding your phone.</p><button class="btn" data-act="jAsk">Ask for a reset</button></section>`;
  if(v.ask.at>Date.now())return `<section class="card" style="max-width:560px"><h2>Reset asked for</h2><p>You can choose a new password ${waitText(v.ask.at)}. If you remember the old one before then, just use it.</p><button class="ghost" data-act="jStop">Cancel the reset</button></section>`;
  return `<form class="card" id="jGoogle" style="max-width:560px"><h2>Choose a new password</h2>${jField('jp1','New password','new-password')}${jField('jp2','Type it again','new-password')}${jErr}<button class="btn">Change it and open</button><button class="link" type="button" data-act="jStop">Cancel the reset</button></form>`}
function journalView(){
  if(!canLock())return '<h1>Journal</h1><p>This browser cannot lock a journal safely. Open Akosile in an up to date Chrome or Safari.</p>';
  if(J.code)return `<h1>Keep this code</h1><section class="card" style="max-width:560px"><p>${J.google?'If you forget your password, you can reset it with your Google account. This code is a spare that works at once, so write it on paper too.':'If you forget your password, this code opens your journal. Write it on paper and keep it away from your phone. Once you connect Google Drive, you can also reset the password with your Google account.'}</p><p class="fig code">${esc(J.code)}</p><button class="ghost" data-act="jCopy">Copy the code</button><button class="btn" data-act="jKept">I have written it down</button></section>`;
  const gv=S.vaults.find(v=>v.ask&&v.g&&v.ask.at<=Date.now());J.google2=J.mode==='forgot'&&!!gv;
  if(!S.vaults.length)return `<h1>A journal only you can open</h1><form class="card" id="jNew" style="max-width:560px"><p>What you write here is locked with your own password before it is saved, on this phone and in your Drive. Somebody holding your phone cannot read it without the password.</p>${jField('jp1','Choose a password','new-password')}${jField('jp2','Type it again','new-password')}<p class="muted">At least 8 characters. A few words together is strong and easy to remember.</p>${jErr}<button class="btn">Lock my journal</button></form>`;
  if(J.mode==='finger')return `<h1>Open with your ${BIO}</h1><form class="card" id="jFinger" style="max-width:560px"><p>Akosile uses the ${BIO} already saved on this phone. It never sees it. Your password will still work, so do not forget it.</p><p><b>Before you choose this:</b> ${fNote}</p>${jField('jp','Type your password to agree')}${jErr}<button class="btn">Continue</button><button class="link" type="button" data-act="jBack">Not now</button></form>`;
  if(J.mode==='touch'&&fHold)return `<h1>One more step</h1><section class="card" style="max-width:560px"><p>Your password is correct. Tap the button, then follow what your phone asks.</p>${jErr}<button class="btn" data-act="fTry">${ico.finger}Continue with ${BIO}</button><button class="link" data-act="jBack">Not now</button></section>`;
  if(!J.keys.size){if(J.mode==='forgot')return `<h1>Forgot your password?</h1>${gCard()}${J.google2?'':`<form class="card" id="jReset" style="max-width:560px"><h2>Use your code</h2><label class="f">The code you wrote down<input id="jc" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40"></label>${jField('jp1','New password','new-password')}${jField('jp2','Type it again','new-password')}${jErr}<button class="btn">Open and change password</button><button class="link" type="button" data-act="jBack">Back</button></form>`}<section style="max-width:560px"><p class="muted">If neither way works, the journal cannot be opened. You can remove it and start a new one.</p><button class="link red" data-act="jDrop">Remove the locked journal</button></section>`;
    const f=bioOK&&finger();return `<h1>Journal</h1>${f?`<section class="card" style="max-width:560px"><p>Locked. ${plural(S.journal.length,'entry').replace('entrys','entries')} inside.</p><button class="btn" data-act="fOpen">${ico.finger}Use ${BIO}</button><p class="err" id="fErr" role="alert"></p></section>`:''}<form class="card" id="jIn" style="max-width:560px">${f?'<h2>Or type your password</h2>':`<p>Locked. ${plural(S.journal.length,'entry').replace('entrys','entries')} inside.</p>`}${jField('jp','Password')}${jErr}<button class="${f?'ghost':'btn'}">Open</button><button class="link" type="button" data-act="jForgot">I forgot my password</button></form>`}
  if(J.mode==='change')return `<h1>Change password</h1><form class="card" id="jChange" style="max-width:560px">${jField('jp','Password now')}${jField('jp1','New password','new-password')}${jField('jp2','Type it again','new-password')}${jErr}<button class="btn">Change it</button><button class="link" type="button" data-act="jBack">Back</button></form>`;
  const shut=S.journal.filter(e=>!J.keys.has(e.v)).length;
  return `<div class="row between"><h1>Journal</h1><button class="btn" data-act="jLock">Lock</button></div>
  <form class="card" id="jForm"><h2>${say(today(),{weekday:'long',day:'numeric',month:'long'})}</h2><input id="jhead" class="jh" maxlength="160" autocomplete="off" enterkeyhint="next" aria-label="Heading" placeholder="Heading" value="${esc(J.head)}"><textarea id="jnote" aria-label="New journal entry" placeholder="What is on your mind?">${esc(J.draft)}</textarea><div class="row"><button class="ghost" type="button" data-act="micj" aria-pressed="false">${ico.mic}<span>Speak</span></button><button class="btn">Save entry</button></div><p class="muted">If you speak, the sound leaves your phone to be turned into words. For your most private things, type.</p></form>
  ${shut?`<p class="muted">${shut} more locked with a different password. Lock the journal, then open it with that one.</p>`:''}
  ${S.journal.length>3?`<input id="jq" type="search" autocomplete="off" aria-label="Search your journal" placeholder="Search your journal" value="${esc(J.q)}">`:''}<div id="jlist" class="home" style="grid-template-columns:minmax(0,1fr)">${jList()}</div>
  ${(v=>!v||window.claude?'':`<p class="muted">${v.g?'If you forget your password, you can reset it with Google after a 24-hour wait.':v.nog?'Resetting with Google is off. Only your written code can save a forgotten password. <button class="link" data-act="jYesG">Switch it on</button>':drive.on?'To be able to reset a forgotten password with Google, lock the journal and open it once more.':'Connect Google Drive under More, so you can reset a forgotten password.'}</p>`)(mainVault())}
  ${bioOK?finger()?`<p class="muted">This phone can open your journal with your ${BIO}. <button class="link" data-act="fStop">Use only my password</button></p>`:`<p class="muted">Tired of typing your password? <button class="link" data-act="fStart">Use my ${BIO}</button></p>`:''}
  <div class="row"><button class="link" data-act="jChange">Change password</button>${S.journal.length?'<button class="link" data-act="jText">Download as text</button>':''}</div>`}
function jList(){const q=J.q.toLowerCase(),here=new Set(S.journal.map(e=>e.id)),a=[...J.list].filter(([id])=>here.has(id)).map(([id,x])=>({id,...x})).filter(x=>!q||((x.title||'')+' '+x.text).toLowerCase().includes(q)).sort((a,b)=>b.at-a.at);
  if(!a.length)return `<p class="muted">${q?'No entry has that word.':'Your entries will show here.'}</p>`;
  return a.map(x=>x.bad?'<article class="card"><p>This entry is damaged and cannot be read.</p></article>':J.edit===x.id?`<form class="card note" id="jEdit"><input id="jheadE" class="jh" maxlength="160" autocomplete="off" enterkeyhint="next" aria-label="Heading" placeholder="Heading" value="${esc(x.title||'')}"><textarea id="jtext" aria-label="Edit entry">${esc(x.text)}</textarea><div class="row"><button class="btn">Save</button><button class="ghost" type="button" data-act="jBack">Cancel</button></div></form>`:`<article class="card note">${x.title?`<h2>${esc(x.title)}</h2>`:''}${x.text?`<p>${esc(x.text)}</p>`:''}<div class="row between"><span class="muted">${new Date(x.at).toLocaleString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true})}</span><span class="row"><button class="link" data-act="jEditOn" data-id="${esc(x.id)}">Edit</button><button class="link" data-act="jDel" data-id="${esc(x.id)}">Delete</button></span></div></article>`).join('')}
/* Entries that arrived from another device are opened after the screen is drawn */
function journalFresh(){if(J.keys.size&&S.journal.some(e=>J.keys.has(e.v)&&J.list.get(e.id)?.u!==e.u))jRead().then(calm)}

const twice=()=>{const a=$('jp1').value,b=$('jp2').value;return a.length<8?'Use at least 8 characters.':a!==b?'The two passwords are not the same.':''};
async function journalSubmit(f){const err=t=>{const e=$('jErr');if(e)e.textContent=t},stop=()=>{for(const v of S.vaults)if(v.ask){delete v.ask;v.u=Date.now();save()}},btn=f.querySelector('.btn')||f.querySelector('button');
  if(f.id==='jForm'){const box=$('jnote'),text=box.value.trim(),title=$('jhead').value.trim(),v=mainVault();if(!(text||title)||!v)return box.focus();stopMic();clearTimeout(jDraftT);const id=uid(),x={text:text.slice(0,200000),at:Date.now(),...(title&&{title})},u=Date.now(),key=J.keys.get(v.id);
    btn.disabled=true;const c=await seal(key,id,x);S.journal.push({id,v:v.id,...c,u});if(J.keys.size)J.list.set(id,{...x,u});const ok=save();if(ok)await keepDraft('',key,'');render();if(ok)toast('Saved and locked');return}
  if(f.id==='jEdit'){const id=J.edit,e=S.journal.find(e=>e.id===id),old=J.list.get(id),text=$('jtext').value.trim(),title=$('jheadE').value.trim();if(!e||!(text||title))return;const x={text,at:old.at,...(title&&{title})},c=await seal(J.keys.get(e.v),id,x),n=S.journal.find(e=>e.id===id);if(!n)return;Object.assign(n,c,{u:Date.now()});J.list.set(id,{...x,u:n.u});J.edit='';save();return render()}
  const bad=f.id==='jIn'||f.id==='jFinger'?'':twice();if(bad)return err(bad);
  if(btn.disabled)return;btn.disabled=true;const was=btn.textContent;btn.textContent='One moment';const fail=t=>{btn.disabled=false;btn.textContent=was;err(t)};
  try{
    if(f.id==='jNew'){const raw=rnd(32),code=newCode(),pw=await lockKey(raw,$('jp1').value),rc=await lockKey(raw,bareCode(code)),id=uid();S.vaults.push({id,made:Date.now(),pw,rc,u:Date.now()});J.keys.set(id,await useKey(raw));J.code=code;save();J.google=await gKeep(id,raw);jTouch();return render()}
    if(f.id==='jIn'){const secret=$('jp').value,hit=await jOpen(secret,'pw');if(!hit)return fail('That is not the password.');stop();render();return void gKeep(hit.v.id,hit.raw).then(calm)}
    if(f.id==='jFinger'){const hit=await jOpen($('jp').value,'pw');if(!hit)return fail('That is not the password.');stop();fHold={v:hit.v.id,raw:hit.raw};return void await fTry()}
    if(f.id==='jGoogle'){const v=S.vaults.find(v=>v.ask&&v.g),next=$('jp1').value;if(!v)return render();
      const {key}=await gAsk({step:'open',box:v.g,ticket:v.ask.t}),raw=await openKey(v.gw,key);if(!raw)return fail('That did not work. Use the code you wrote down.');
      const n=S.vaults.find(x=>x.id===v.id);n.pw=await lockKey(raw,next);delete n.ask;delete n.g;delete n.gw;n.u=Date.now();await jOpen(next,'pw');J.mode='';save();render();toast('Password changed. Your journal is open.');return void gKeep(n.id,raw).then(calm)}
    const next=$('jp1').value,secret=f.id==='jReset'?bareCode($('jc').value):$('jp').value,by=f.id==='jReset'?'rc':'pw',hit=await jOpen(secret,by);
    if(!hit)return fail(by==='rc'?'That code does not match.':'That is not your password now.');
    for(const v of S.vaults){const raw=await openKey(v[by],secret);if(raw){v.pw=await lockKey(raw,next);v.u=Date.now()}}
    J.mode='';stop();save();render();toast('Password changed')
  }catch(e){fail(gSay(e))}}
const gSay=e=>({wait:'The 24 hours are not over yet.',account:'This is a different Google account from the one that set it up.',google:'Google Drive is not connected on this device. Connect it under More, then try again.',box:'That did not work. Use the code you wrote down.',ticket:'That request is no longer good. Ask again.'}[e.message]||'Something went wrong. Check your internet and try again.');
const JACT={jLock,fOpen,fTry,fStart(){J.mode='finger';if(location.hash!=='#journal'){location.hash='journal';return}render(true);$('jp')?.focus()},fStop(){fForget();render();toast('Only your password opens it now.')},
async jAsk(b){const v=S.vaults.find(v=>v.g);b.disabled=true;try{const {ticket,at}=await gAsk({step:'ask',box:v.g}),n=S.vaults.find(x=>x.id===v.id);n.ask={t:ticket,at};n.u=Date.now();save();render()}catch(e){b.disabled=false;toast(gSay(e))}},
jStop(){for(const v of S.vaults)if(v.ask){delete v.ask;v.u=Date.now()}save();render();toast('Reset cancelled')},
jYesG(){const v=mainVault();delete v.nog;v.u=Date.now();save();jLock();toast('Open the journal with your password to finish')},jForgot(){J.mode='forgot';render()},jBack(){if(fHold?.cred)fDrop(fHold.cred);fHold=null;J.mode='';J.edit='';render()},jChange(){J.mode='change';render()},jKept(){J.code='';render()},
jCopy:()=>navigator.clipboard.writeText(J.code).then(()=>toast('Copied. Paste it somewhere safe, not in this phone alone.')).catch(()=>toast('Could not copy. Write it down instead.')),
jEditOn(b){J.edit=b.dataset.id;render();$('jtext')?.focus()},jDel(b){remove(()=>S.journal,b.dataset.id,'Entry deleted');render()},
jDrop(){sure('Remove the journal?',`Every entry inside will be deleted${drive.on?' from this phone and from your Drive backup':''}. Nobody can bring it back.`,'Remove the journal',()=>{const t=Date.now();for(const x of[...S.vaults,...S.journal])S.del[x.id]=t;fForget();S.vaults=[];S.journal=[];J.mode='';try{localStorage.removeItem(JDRAFT)}catch{}save();render();toast('Journal removed')})},
jText:()=>file('akosile-journal-'+today()+'.txt',[...J.list.values()].filter(x=>!x.bad).sort((a,b)=>a.at-b.at).map(x=>new Date(x.at).toLocaleString('en-GB')+(x.title?'\n'+x.title:'')+'\n'+x.text).join('\n\n----------\n\n'),'text/plain'),
micj:b=>listen(b,$('jnote'),true)};
document.addEventListener('input',e=>{if(!J.keys.size)return;jTouch();if(e.target.id==='jnote'||e.target.id==='jhead'){J.draft=$('jnote').value;J.head=$('jhead').value;clearTimeout(jDraftT);jDraftT=setTimeout(()=>keepDraft(J.draft),700)}if(e.target.id==='jq'){J.q=e.target.value;$('jlist').innerHTML=jList()}});
/* Enter in the heading moves to the writing, it does not save */
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.target.id==='jhead'||e.target.id==='jheadE')){e.preventDefault();$(e.target.id==='jhead'?'jnote':'jtext').focus()}});
document.addEventListener('pointerdown',()=>{if(J.keys.size)jTouch()});
document.addEventListener('visibilitychange',()=>{document.documentElement.classList.toggle('away',document.hidden);if(document.hidden){jGone=Date.now();const b=$('jnote');if(b&&J.keys.size)keepDraft(b.value);setTimeout(()=>{if(document.hidden&&Date.now()-jGone>=AWAY)jLock()},AWAY+50)}else if(jGone&&Date.now()-jGone>=AWAY)jLock()});
