'use strict';
/* The private journal. Each entry is encrypted before it is saved, here and in Google Drive.
   A random key locks the entries. That key is itself locked twice: by the password and by the recovery code.
   Neither is ever stored or sent, so nobody can open the journal without one of them, the site owner included. */
const JDRAFT='tally.draft.journal',ROUNDS=600000,AWAY=60000,IDLE=5*60000;
let J={keys:new Map(),list:new Map(),mode:'',code:'',draft:'',q:'',edit:''},jIdle,jDraftT,jGone=0;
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
const okB=(s,n)=>typeof s==='string'&&s.length>0&&s.length<n&&/^[A-Za-z0-9+/=]+$/.test(s),okBox=b=>b&&okB(b.salt,64)&&okB(b.iv,64)&&okB(b.ct,200),okId=s=>/^[\w-]{1,40}$/.test(s);
const cleanVaults=a=>(Array.isArray(a)?a:[]).filter(v=>v&&okId(v.id)&&okBox(v.pw)&&okBox(v.rc)).map(v=>({id:v.id,made:+v.made||1,pw:{salt:v.pw.salt,iv:v.pw.iv,ct:v.pw.ct},rc:{salt:v.rc.salt,iv:v.rc.iv,ct:v.rc.ct},u:+v.u||1}));
const cleanJournal=a=>(Array.isArray(a)?a:[]).filter(e=>e&&okId(e.id)&&okId(e.v)&&okB(e.iv,64)&&okB(e.ct,1e6)).map(e=>({id:e.id,v:e.v,iv:e.iv,ct:e.ct,u:+e.u||1}));
const mainVault=()=>[...S.vaults].sort((a,b)=>a.made-b.made||(a.id<b.id?-1:1)).find(v=>J.keys.has(v.id));

function jTouch(){clearTimeout(jIdle);if(J.keys.size)jIdle=setTimeout(jLock,IDLE)}
async function keepDraft(text,key=mainVault()&&J.keys.get(mainVault().id)){J.draft=text;try{if(!text)localStorage.removeItem(JDRAFT);else if(key)localStorage.setItem(JDRAFT,JSON.stringify(await seal(key,'draft',{text})))}catch{}}
function jLock(){if(!J.keys.size)return;const b=$('jnote');clearTimeout(jDraftT);clearTimeout(jIdle);stopMic();if(b)keepDraft(b.value);
  J={keys:new Map(),list:new Map(),mode:'',code:'',draft:'',q:'',edit:''};if(location.hash==='#journal')render()}
async function jRead(){for(const e of S.journal){const k=J.keys.get(e.v),have=J.list.get(e.id);if(!k||have?.u===e.u)continue;try{J.list.set(e.id,{...await unseal(k,e.id,e),u:e.u})}catch{J.list.set(e.id,{bad:true,text:'',at:0,u:e.u})}}
  for(const id of [...J.list.keys()])if(!S.journal.some(e=>e.id===id))J.list.delete(id)}
async function jOpen(secret,by){let hit=null;for(const v of S.vaults){const raw=await openKey(v[by],secret);if(raw){J.keys.set(v.id,await useKey(raw));hit={v,raw}}}
  if(hit){await jRead();try{const d=localStorage.getItem(JDRAFT);if(d)for(const k of J.keys.values())try{J.draft=(await unseal(k,'draft',JSON.parse(d))).text;break}catch{}}catch{}jTouch()}return hit}

const jField=(id,l,a='current-password')=>`<label class="f">${l}<input id="${id}" type="password" autocomplete="${a}" maxlength="200"></label>`;
const jErr='<p class="err" id="jErr" role="alert"></p>';
function journalView(){
  if(!canLock())return '<h1>Journal</h1><p>This browser cannot lock a journal safely. Open Akosile in an up to date Chrome or Safari.</p>';
  if(J.code)return `<h1>Keep this code</h1><section class="card" style="max-width:560px"><p>If you forget your password, this code is the only other way in. Nobody can reset it for you, so write it on paper and keep it away from your phone.</p><p class="fig code">${esc(J.code)}</p><button class="ghost" data-act="jCopy">Copy the code</button><button class="btn" data-act="jKept">I have written it down</button></section>`;
  if(!S.vaults.length)return `<h1>A journal only you can open</h1><form class="card" id="jNew" style="max-width:560px"><p>What you write here is locked with your own password before it is saved, on this phone and in your Drive. Somebody holding your phone cannot read it without the password.</p>${jField('jp1','Choose a password','new-password')}${jField('jp2','Type it again','new-password')}<p class="muted">At least 8 characters. A few words together is strong and easy to remember.</p>${jErr}<button class="btn">Lock my journal</button></form>`;
  if(!J.keys.size){if(J.mode==='forgot')return `<h1>Use your code</h1><form class="card" id="jReset" style="max-width:560px"><label class="f">The code you wrote down<input id="jc" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40"></label>${jField('jp1','New password','new-password')}${jField('jp2','Type it again','new-password')}${jErr}<button class="btn">Open and change password</button><button class="link" type="button" data-act="jBack">Back</button></form><section style="max-width:560px"><p class="muted">No password and no code? Then the journal cannot be opened by anybody. You can only remove it and start a new one.</p><button class="link red" data-act="jDrop">Remove the locked journal</button></section>`;
    return `<h1>Journal</h1><form class="card" id="jIn" style="max-width:560px"><p>Locked. ${plural(S.journal.length,'entry').replace('entrys','entries')} inside.</p>${jField('jp','Password')}${jErr}<button class="btn">Open</button><button class="link" type="button" data-act="jForgot">I forgot my password</button></form>`}
  if(J.mode==='change')return `<h1>Change password</h1><form class="card" id="jChange" style="max-width:560px">${jField('jp','Password now')}${jField('jp1','New password','new-password')}${jField('jp2','Type it again','new-password')}${jErr}<button class="btn">Change it</button><button class="link" type="button" data-act="jBack">Back</button></form>`;
  const shut=S.journal.filter(e=>!J.keys.has(e.v)).length;
  return `<div class="row between"><h1>Journal</h1><button class="btn" data-act="jLock">Lock</button></div>
  <form class="card" id="jForm"><h2>${say(today(),{weekday:'long',day:'numeric',month:'long'})}</h2><textarea id="jnote" aria-label="New journal entry" placeholder="What is on your mind?">${esc(J.draft)}</textarea><div class="row"><button class="ghost" type="button" data-act="micj" aria-pressed="false">${ico.mic}<span>Speak</span></button><button class="btn">Save entry</button></div><p class="muted">If you speak, the sound leaves your phone to be turned into words. For your most private things, type.</p></form>
  ${shut?`<p class="muted">${shut} more locked with a different password. Lock the journal, then open it with that one.</p>`:''}
  ${S.journal.length>3?`<input id="jq" type="search" autocomplete="off" aria-label="Search your journal" placeholder="Search your journal" value="${esc(J.q)}">`:''}<div id="jlist" class="home" style="grid-template-columns:minmax(0,1fr)">${jList()}</div>
  <div class="row"><button class="link" data-act="jChange">Change password</button>${S.journal.length?'<button class="link" data-act="jText">Download as text</button>':''}</div>`}
function jList(){const q=J.q.toLowerCase(),here=new Set(S.journal.map(e=>e.id)),a=[...J.list].filter(([id])=>here.has(id)).map(([id,x])=>({id,...x})).filter(x=>!q||x.text.toLowerCase().includes(q)).sort((a,b)=>b.at-a.at);
  if(!a.length)return `<p class="muted">${q?'No entry has that word.':'Your entries will show here.'}</p>`;
  return a.map(x=>x.bad?'<article class="card"><p>This entry is damaged and cannot be read.</p></article>':J.edit===x.id?`<form class="card note" id="jEdit"><textarea id="jtext" aria-label="Edit entry">${esc(x.text)}</textarea><div class="row"><button class="btn">Save</button><button class="ghost" type="button" data-act="jBack">Cancel</button></div></form>`:`<article class="card note"><p>${esc(x.text)}</p><div class="row between"><span class="muted">${new Date(x.at).toLocaleString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true})}</span><span class="row"><button class="link" data-act="jEditOn" data-id="${esc(x.id)}">Edit</button><button class="link" data-act="jDel" data-id="${esc(x.id)}">Delete</button></span></div></article>`).join('')}
/* Entries that arrived from another device are opened after the screen is drawn */
function journalFresh(){if(J.keys.size&&S.journal.some(e=>J.keys.has(e.v)&&J.list.get(e.id)?.u!==e.u))jRead().then(calm)}

const twice=()=>{const a=$('jp1').value,b=$('jp2').value;return a.length<8?'Use at least 8 characters.':a!==b?'The two passwords are not the same.':''};
async function journalSubmit(f){const err=t=>{const e=$('jErr');if(e)e.textContent=t},btn=f.querySelector('.btn');
  if(f.id==='jForm'){const box=$('jnote'),text=box.value.trim(),v=mainVault();if(!text||!v)return box.focus();stopMic();clearTimeout(jDraftT);const id=uid(),x={text:text.slice(0,200000),at:Date.now()},u=Date.now(),key=J.keys.get(v.id);
    btn.disabled=true;const c=await seal(key,id,x);S.journal.push({id,v:v.id,...c,u});if(J.keys.size)J.list.set(id,{...x,u});const ok=save();if(ok)await keepDraft('',key);render();if(ok)toast('Saved and locked');return}
  if(f.id==='jEdit'){const id=J.edit,e=S.journal.find(e=>e.id===id),old=J.list.get(id),text=$('jtext').value.trim();if(!e||!text)return;const x={text,at:old.at},c=await seal(J.keys.get(e.v),id,x),n=S.journal.find(e=>e.id===id);if(!n)return;Object.assign(n,c,{u:Date.now()});J.list.set(id,{...x,u:n.u});J.edit='';save();return render()}
  const bad=f.id==='jIn'?'':twice();if(bad)return err(bad);
  if(btn.disabled)return;btn.disabled=true;const was=btn.textContent;btn.textContent='One moment';const fail=t=>{btn.disabled=false;btn.textContent=was;err(t)};
  try{
    if(f.id==='jNew'){const raw=rnd(32),code=newCode(),pw=await lockKey(raw,$('jp1').value),rc=await lockKey(raw,bareCode(code)),id=uid();S.vaults.push({id,made:Date.now(),pw,rc,u:Date.now()});J.keys.set(id,await useKey(raw));J.code=code;save();jTouch();return render()}
    if(f.id==='jIn'){if(!await jOpen($('jp').value,'pw'))return fail('That is not the password.');return render()}
    const next=$('jp1').value,secret=f.id==='jReset'?bareCode($('jc').value):$('jp').value,by=f.id==='jReset'?'rc':'pw',hit=await jOpen(secret,by);
    if(!hit)return fail(by==='rc'?'That code does not match.':'That is not your password now.');
    for(const v of S.vaults){const raw=await openKey(v[by],secret);if(raw){v.pw=await lockKey(raw,next);v.u=Date.now()}}
    J.mode='';save();render();toast('Password changed')
  }catch{fail('Something went wrong. Try again.')}}
const JACT={jLock,jForgot(){J.mode='forgot';render()},jBack(){J.mode='';J.edit='';render()},jChange(){J.mode='change';render()},jKept(){J.code='';render()},
jCopy:()=>navigator.clipboard.writeText(J.code).then(()=>toast('Copied. Paste it somewhere safe, not in this phone alone.')).catch(()=>toast('Could not copy. Write it down instead.')),
jEditOn(b){J.edit=b.dataset.id;render();$('jtext')?.focus()},jDel(b){remove(()=>S.journal,b.dataset.id,'Entry deleted');render()},
jDrop(){toast('Remove the journal for good?','Yes, remove',()=>{const t=Date.now();for(const x of[...S.vaults,...S.journal])S.del[x.id]=t;S.vaults=[];S.journal=[];J.mode='';try{localStorage.removeItem(JDRAFT)}catch{}save();render();toast('Journal removed')})},
jText:()=>file('akosile-journal-'+today()+'.txt',[...J.list.values()].filter(x=>!x.bad).sort((a,b)=>a.at-b.at).map(x=>new Date(x.at).toLocaleString('en-GB')+'\n'+x.text).join('\n\n----------\n\n'),'text/plain'),
micj:b=>listen(b,$('jnote'),true)};
document.addEventListener('input',e=>{if(!J.keys.size)return;jTouch();if(e.target.id==='jnote'){const t=e.target.value;J.draft=t;clearTimeout(jDraftT);jDraftT=setTimeout(()=>keepDraft(t),700)}if(e.target.id==='jq'){J.q=e.target.value;$('jlist').innerHTML=jList()}});
document.addEventListener('pointerdown',()=>{if(J.keys.size)jTouch()});
document.addEventListener('visibilitychange',()=>{document.documentElement.classList.toggle('away',document.hidden);if(document.hidden){jGone=Date.now();const b=$('jnote');if(b&&J.keys.size)keepDraft(b.value);setTimeout(()=>{if(document.hidden&&Date.now()-jGone>=AWAY)jLock()},AWAY+50)}else if(jGone&&Date.now()-jGone>=AWAY)jLock()});
