'use strict';
/* Akosile. Records are saved in this browser first, then backed up to the person's own Google Drive once connected.
   To add a new section later: add it to TABS and write a function for it in VIEWS. */
// These two keep the app's first name on purpose. Changing them would hide records people already saved.
const KEY='tally.v1', DRAFT='tally.draft.';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>iso(new Date());
const ago=n=>{const d=new Date();d.setDate(d.getDate()-n);return iso(d)};
const at=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d||1)};
const shift=(ym,n)=>{const d=at(ym);d.setDate(1);d.setMonth(d.getMonth()+n);return iso(d).slice(0,7)};
const say=(s,o)=>at(s).toLocaleDateString('en-GB',o);
const day=s=>s===today()?'Today':s===ago(1)?'Yesterday':say(s,{weekday:'short',day:'numeric',month:'short',year:'numeric'});
const n0=n=>(+n).toLocaleString('en-NG',{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2});
const naira=n=>(n<0?'−':'')+'₦'+n0(Math.abs(n));
const short=n=>'₦'+(n>=1e6?+(n/1e6).toFixed(1)+'m':n>=1e3?Math.round(n/1e3)+'k':Math.round(n));
const sum=a=>Math.round(a.reduce((t,e)=>t+e.amt,0)*100)/100;
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
/* One small drawing for each kind of spending */
const DRAW={'Food':'<path d="M3 11h18c0 5-4 9-9 9s-9-4-9-9zM8 7c-1-1 1-2 0-4M12 7c-1-1 1-2 0-4M16 7c-1-1 1-2 0-4"/>','Transport':'<path d="M3 16v-5l3-5h9l5 5h1v5zM3 11h17M11 6v5"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/>','Fuel and power':'<path d="M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M3 20h13M7.500 7.500h4v4h-4zM14 12h2a1.500 1.500 0 0 1 1.500 1.500V16a1.500 1.500 0 0 0 3 0V9l-3-3"/>','Data and airtime':'<path d="M4 10a12 12 0 0 1 16 0M7 13.500a7.500 7.500 0 0 1 10 0M10 17a3 3 0 0 1 4 0"/>','Rent and home':'<path d="M4 11 12 4l8 7v9H4zM10 20v-6h4v6"/>','Family and giving':'<path d="M12 20C5 15 3 12 3 9a4.500 4.500 0 0 1 9-1.500A4.500 4.500 0 0 1 21 9c0 3-2 6-9 11z"/>','Health':'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>','Work':'<path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16"/>','Books and learning':'<path d="M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14"/>','Clothes and care':'<path d="M9 4 4 7l2 4 2-1v10h8V10l2 1 2-4-5-3c-1 2-5 2-6 0z"/>','Fun':'<path d="M4 7h16v3.500a1.500 1.500 0 0 0 0 3V17H4v-3.500a1.500 1.500 0 0 0 0-3zM14 7v10"/>','in':'<path d="M12 4v11M7 10.500l5 5 5-5M5 20h14"/>','lock':'<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>','Other':'<path d="M4 12V4h8l8 8-8 8zM8 8h.01"/>'};
const I=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const ico={home:I('<path d="M4 11 12 4l8 7v9H4z"/>'),money:I('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>'),books:I('<path d="M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14"/>'),journal:I('<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v2"/>'),more:I('<path d="M4 7h16M4 12h16M4 17h10"/>'),
mic:I('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),finger:I('<path d="M5 9.5a7.5 7.5 0 0 1 14 2.5v2M5 14v-1M8.5 19.5C7.6 17 8 15 8 12a4 4 0 0 1 8 0c0 3 0 5-1 8M12 12c0 4 0 6-.6 9M18.7 17.5l-.4 1.5"/>'),theme:I('<circle cx="12" cy="12" r="8"/><path d="M12 4v16M15 6v12M18 8v8"/>'),plus:I('<path d="M12 5v14M5 12h14"/>'),l:I('<path d="m14 6-6 6 6 6"/>'),r:I('<path d="m10 6 6 6-6 6"/>')};

/* ---------- categories ---------- */
const CATS={out:['Food','Transport','Fuel and power','Data and airtime','Rent and home','Family and giving','Health','Work','Books and learning','Clothes and care','Fun','Other'],
in:['Salary','Client work','Business','Gift','Other']};
const HINTS=[['Fuel and power',/\b(fuel|petrol|diesel|gen|generator|nepa|phcn|electricity|prepaid|gas|light bill)\b/],['Data and airtime',/\b(data|airtime|recharge|mtn|glo|airtel|9mobile|internet|wifi|subscription)\b/],
['Transport',/\b(bolt|uber|indrive|bus|danfo|keke|okada|brt|taxi|cab|transport|flight|fare|t ?fare|parking|toll)\b/],['Food',/\b(food|rice|bread|eggs?|suya|shawarma|lunch|dinner|breakfast|amala|jollof|chicken|snacks?|drinks?|water|market|groceries|restaurant|pizza|beans|yam|fish|meat|provisions|coffee|tea)\b/],
['Rent and home',/\b(rent|landlord|plumber|electrician|furniture|cleaning|laundry|service charge|estate)\b/],['Family and giving',/\b(mum|mom|dad|mother|father|brother|sister|family|church|tithe|offering|mosque|zakat|gift|donation|wedding|aso ?ebi)\b/],
['Health',/\b(hospital|drugs|pharmacy|medicine|clinic|doctor|gym|test)\b/],['Books and learning',/\b(books?|course|school|fees|tuition|training)\b/],['Work',/\b(domain|hosting|software|canva|claude|printing|laptop|office|ads?)\b/],
['Clothes and care',/\b(shirts?|shoes?|clothes|barber|haircut|hair|salon|cream|perfume|tailor)\b/],['Fun',/\b(movies?|cinema|netflix|spotify|party|game|outing|hangout|club)\b/]];
const HINTIN=[['Salary',/\b(salary|wages?|payroll)\b/],['Client work',/\b(client|project|invoice|gig|freelance|contract)\b/],['Business',/\b(sales?|business|customer|profit)\b/],['Gift',/\b(gift|dash|birthday)\b/]];

/* ---------- saved data ---------- */
const LOOKS=[['quiet','Quiet','Calm, black on white'],['market','Market','Warm and colourful'],['night','Night','Dark and soft']];
let S={entries:[],books:[],cats:{out:[],in:[]},look:'',auto:true,name:'',backup:'',del:{},words:[],vaults:[],journal:[],hide:[]};
const str=(v,n)=>String(v??'').slice(0,n), okD=s=>/^\d{4}-\d\d-\d\d$/.test(s);
function clean(d){ // accepts only what we understand, from storage or a backup file
  const id=v=>/^[\w-]{1,40}$/.test(v)?v:uid();
  return {entries:(Array.isArray(d.entries)?d.entries:[]).filter(e=>e&&+e.amt>0&&isFinite(e.amt)&&okD(e.date)).map(e=>({id:id(e.id),t:e.t==='in'?'in':'out',amt:+e.amt,what:str(e.what,120),cat:str(e.cat,40)||'Other',date:e.date,u:+e.u||1,...(e.demo&&{demo:1})})),
  books:(Array.isArray(d.books)?d.books:[]).filter(b=>b&&b.title).map(b=>({id:id(b.id),title:str(b.title,160),author:str(b.author,120),done:b.done===true,finished:okD(b.finished)?b.finished:'',added:+b.added||1,u:+b.u||1,...(b.demo&&{demo:1}),
    notes:(Array.isArray(b.notes)?b.notes:[]).filter(n=>n&&n.text).map(n=>({id:id(n.id),text:str(n.text,200000),at:+n.at||1,how:n.how==='voice'?'voice':'typed',u:+n.u||+n.at||1}))})),
  cats:{out:[],in:[],...Object.fromEntries(['out','in'].map(t=>[t,(Array.isArray(d.cats?.[t])?d.cats[t]:[]).map(c=>str(c,40)).filter(Boolean)]))},look:LOOKS.some(l=>l[0]===d.look)?d.look:d.theme==='dark'?'night':'',auto:d.auto!==false,name:str(d.name,40).trim(),backup:okD(d.backup)?d.backup:'',
  hide:(Array.isArray(d.hide)?d.hide:[]).filter(x=>x==='books'||x==='journal'),vaults:cleanVaults(d.vaults),journal:cleanJournal(d.journal),
  words:(Array.isArray(d.words)?d.words:[]).filter(w=>w&&w.say).map(w=>({id:id(w.id),hear:str(w.hear,60).trim(),say:str(w.say,60).trim(),u:+w.u||1})),
  del:Object.fromEntries(Object.entries(d.del&&typeof d.del==='object'?d.del:{}).filter(([k,v])=>/^[\w-]{1,40}$/.test(k)&&+v>0).map(([k,v])=>[k,+v]))}}
function load(){try{const r=localStorage.getItem(KEY);if(r){S=clean(JSON.parse(r));return true}}catch{}return false}
const store=()=>localStorage.setItem(KEY,JSON.stringify(S));
function save(){try{store();soon();return true}catch{toast('Could not save on this device. Download a backup from More now.');return false}}
const catsFor=t=>[...new Set([...CATS[t].slice(0,-1),...S.cats[t],'Other'])];

/* ---------- understanding "fuel 15k" ---------- */
function guess(what,t){const w=what.toLowerCase().trim();const old=S.entries.filter(e=>e.t===t&&e.what.toLowerCase()===w).pop();
  if(old)return old.cat;const h=(t==='in'?HINTIN:HINTS).find(([,r])=>r.test(w));return h?h[0]:'Other'}
function money(s){const m=String(s).replace(/[₦,\s]/g,'').match(/^(?:ngn|n)?(\d+(?:\.\d+)?)(k|m)?$/i);return m?Math.round(m[1]*({k:1e3,m:1e6}[(m[2]||'').toLowerCase()]||1)*100)/100:0}
function parse(s){
  let best=null;const re=/(?:₦|\bngn\s*|\bn(?=\d))?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|m|thousand|million)?(?![a-z\d])(?:\s*naira\b)?/gi;
  for(const m of s.matchAll(re)){const u=(m[2]||'')[0]?.toLowerCase();const v=+m[1].replace(/,/g,'')*(u==='k'||u==='t'?1e3:u==='m'?1e6:1);if(v>0&&(!best||v>=best.v))best={v,m}}
  const t=/\b(received|paid me|sent me|gave me|salary|earned|income|credited|came in|got paid)\b/i.test(s)?'in':'out';
  const date=/\byesterday\b/i.test(s)?ago(1):today();
  let w=best?s.slice(0,best.m.index)+' '+s.slice(best.m.index+best.m[0].length):s;
  w=w.replace(/\b(today|yesterday)\b/gi,' ').replace(/\s+/g,' ').trim();
  let p;do{p=w;w=w.replace(/^(i|just|spent|paid|bought|used|received|earned|on|for|from|of|got)\b\s*/i,'').replace(/\s*\b(on|for|from|naira|paid me|sent me|gave me|came in)$/i,'').replace(/^[\s,.:-]+|[\s,.:-]+$/g,'')}while(p!==w);
  return {t,amt:best?Math.round(best.v*100)/100:0,what:cap(w).slice(0,120),date}}

/* ---------- speech to text ----------
   Two ways. If the site has a speech key (see README), the recording goes to Whisper, which copes better with names.
   If not, the browser's own speech service is used. Both then get the person's own corrections. */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let mic=null,whisper=false,learn=[];
if(!window.claude)fetch('/api/transcribe').then(r=>r.ok?r.json():{}).then(j=>{whisper=!!j.on&&!!window.MediaRecorder&&!!navigator.mediaDevices?.getUserMedia}).catch(()=>{});
const rx=t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+');
function fix(t){for(const w of S.words)if(w.hear)t=t.replace(new RegExp('(^|[^\\p{L}\\p{N}])'+rx(w.hear)+'(?![\\p{L}\\p{N}])','giu'),(m,a)=>a+w.say);return t}
function hint(long){const names=S.words.map(w=>w.say).slice(-40).join(', '),b=curBook();
  if(long&&!b)return names?names+'.':'';
  if(long&&b)return `Notes on the book ${b.title}${b.author?' by '+b.author:''}.${names?' '+names+'.':''}`;
  return `Fuel 15,000 naira. ${[...new Set(S.entries.slice(-60).map(e=>e.what))].slice(-20).join(', ')}. ${names}`}
const label=(btn,t)=>{const l=btn.querySelector('span');if(l)l.textContent=t};
const rest=btn=>{btn.classList.remove('on');btn.disabled=false;btn.setAttribute('aria-pressed','false');label(btn,'Speak')};
function stopMic(){if(mic){const m=mic;mic=null;m.stop()}}
function listen(btn,box,long){
  if(mic){const same=mic.btn===btn;stopMic();if(same)return}
  if(whisper)return record(btn,box,long);
  if(!SR){box.focus();toast("This browser can't turn speech into text. Tap the mic on your phone keyboard instead.");return}
  let base=box.value.trim(),rec;const me=mic={btn,stop(){try{rec.stop()}catch{}rest(btn);if(box.isConnected&&box.value){put(box,fix(box.value));if(long&&box.id==='note')box.dataset.raw=box.value}}};
  const start=()=>{const r=rec=new SR();r.lang='en-NG';r.continuous=long;r.interimResults=true;let now='';
    r.onresult=e=>{if(mic!==me)return;const f=[];let live='';for(const x of e.results){const s=x[0].transcript.trim();if(!s)continue;
        if(x.isFinal){const l=f[f.length-1];if(l&&s.toLowerCase().startsWith(l.toLowerCase()))f[f.length-1]=s;else f.push(s)}else live+=' '+s} // some Android phones repeat earlier words
      now=(f.join(' ')+live).replace(/\s+/g,' ').trim();if(!box.isConnected)return stopMic();
      put(box,[base,now].filter(Boolean).join(long&&base?'\n':' '))};
    r.onerror=e=>{if(e.error==='no-speech'||e.error==='aborted')return;if(mic===me)stopMic();
      toast(e.error==='network'?'Speech needs internet. You can type it for now.':"The mic isn't allowed here. Tap the mic on your phone keyboard, or type it.")};
    r.onend=()=>{if(mic!==me)return;base=box.value.trim();if(long)setTimeout(()=>{if(mic===me)try{start()}catch{stopMic()}},250);else stopMic()};
    r.start()};
  btn.classList.add('on');btn.setAttribute('aria-pressed','true');label(btn,'Stop');
  if(long)box.dataset.voice='1';
  try{start()}catch{stopMic()}}
const put=(box,t)=>{box.value=t;box.dispatchEvent(new Event('input',{bubbles:true}))};
async function record(btn,box,long){
  const priv=box.id==='jnote'?J.keys.get(mainVault()?.id):null,book=long&&!priv?curBook()?.id:'',words=hint(long);let gone=false,rec,stream,clock;const me=mic={btn,stop(){gone=true;clearInterval(clock);if(rec&&rec.state!=='inactive')rec.stop();else{stream?.getTracks().forEach(t=>t.stop());rest(btn)}}};
  btn.classList.add('on');btn.setAttribute('aria-pressed','true');label(btn,'Stop');
  try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}
  catch{if(mic===me)stopMic();toast("The mic isn't allowed. Allow it in your browser settings, or type it.");return}
  if(gone){stream.getTracks().forEach(t=>t.stop());return}
  const type=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t));
  rec=new MediaRecorder(stream,{...(type&&{mimeType:type}),audioBitsPerSecond:32000});const bits=[],t0=Date.now();let size=0;
  rec.ondataavailable=e=>{bits.push(e.data);size+=e.data.size;if(size>3.6e6&&mic===me){stopMic();toast('That is the limit for one go. Tap Speak again to carry on.')}};
  rec.onstop=()=>{clearInterval(clock);stream.getTracks().forEach(t=>t.stop());if(mic===me)mic=null;rest(btn);
    if(Date.now()-t0<700)return toast('That was too short. Tap the mic, talk, then tap it again.');write(new Blob(bits,{type:(rec.mimeType||type||'audio/webm').split(';')[0]}),{btn,box,long,book,words,priv})};
  rec.start(1000);clock=setInterval(()=>{const s=Math.floor((Date.now()-t0)/1000);label(btn,`Stop ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`)},500)}
async function write(blob,o){ // the recording is held until its words are safe
  o.btn.disabled=true;label(o.btn,'Writing');if(!o.long)toast('Writing it down');
  try{const f=new FormData();f.set('file',blob,'note');f.set('prompt',o.words);
    const r=await fetch('/api/transcribe',{method:'POST',headers:{'X-Akosile':'1'},body:f});if(!r.ok)throw Error(r.status===429?'busy':'');
    const text=fix((await r.json()).text||'');rest(o.btn);if(!text)return toast('I did not hear any words. Try again, closer to the phone.');
    const box=o.box.isConnected?o.box:o.priv?$('jnote'):o.long?(curBook()?.id===o.book?$('note'):null):$('q');
    if(box){const t=[box.value.trim(),text].filter(Boolean).join(o.long?'\n':' ');put(box,t);if(o.long){if(!o.priv){box.dataset.voice='1';box.dataset.raw=t}}else $('toast').replaceChildren()}
    else if(o.priv){let d='',title='';try{({text:d,title=''}=await unseal(o.priv,'draft',JSON.parse(localStorage.getItem(JDRAFT))))}catch{}const t=[d,text].filter(Boolean).join('\n');localStorage.setItem(JDRAFT,JSON.stringify(await seal(o.priv,'draft',{text:t,title})));if(J.keys.size)J.draft=t;toast('Your spoken entry is waiting in the journal.')}
    else if(o.long){const k=DRAFT+o.book;localStorage.setItem(k,[localStorage.getItem(k)||'',text].filter(Boolean).join('\n'));toast('Your spoken note is waiting in the book.')}
  }catch(e){rest(o.btn);toast(e.message==='busy'?'Too many voice notes at once. Wait a minute.':'Could not write it down. Your recording is still here.','Try again',()=>write(blob,o))}}
/* When someone corrects a spoken note, find the words that changed, so they can be fixed by themselves next time */
function changes(a,b){const w=t=>t.split(/\s+/).filter(Boolean),bare=t=>t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,''),A=w(a),B=w(b);if(A.length>600||B.length>600)return[];
  const L=Array.from({length:A.length+1},()=>new Uint16Array(B.length+1));for(let i=A.length;i--;)for(let j=B.length;j--;)L[i][j]=bare(A[i])===bare(B[j])?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
  if(L[0][0]<A.length*.4)return[];const out=[];let i=0,j=0,p=[],q=[];
  const end=()=>{const x=bare(p.join(' ')),y=bare(q.join(' '));if(p.length&&q.length&&p.length<5&&q.length<5&&x!==y&&x.length>2&&y&&!/\d/.test(x+y)&&!S.words.some(k=>k.hear.toLowerCase()===x.toLowerCase()))out.push({hear:x,say:y});p=[];q=[]};
  while(i<A.length||j<B.length){if(i<A.length&&j<B.length&&bare(A[i])===bare(B[j])){end();i++;j++}else if(j>=B.length||(i<A.length&&L[i+1][j]>=L[i][j+1]))p.push(A[i++]);else q.push(B[j++])}end();return out.slice(0,4)}

/* Counts drawn as tally marks, five to a bundle, up to 25 */
const marks=(n,max=25,draw)=>{const m=Math.min(n,max);let h='';for(let i=0;i<m;i+=5){const k=Math.min(5,m-i),c=Math.min(k,4);h+=`<svg class="tm" viewBox="0 0 ${k===5?34:c*7+1} 24">${[...Array(c)].map((_,j)=>`<path d="M${(k===5?6:4)+j*7} 3v18"/>`).join('')}${k===5?'<path class="x" d="M2 18 32 6"/>':''}</svg>`}return `<span class="tms${draw?' draw':''}" aria-hidden="true">${h}</span>`};
let fresh=false,allCats=false;
const days=m=>new Set([...S.entries.map(e=>e.date),...S.books.flatMap(b=>b.notes.map(n=>iso(new Date(n.at))))].filter(d=>d.startsWith(m)&&d<=today())).size;

/* ---------- screens ---------- */
const TABS=[['home','Today'],['money','Money'],['books','Books'],['journal','Journal']];
let per='month',ym=today().slice(0,7),fil={q:'',t:'',cat:'',n:15},bq='';
const inPer=e=>per==='all'||e.date.startsWith(per==='year'?ym.slice(0,4):ym);
const perName=()=>per==='all'?'All time':per==='year'?ym.slice(0,4):say(ym,{month:'long',year:'numeric'});
const group=(a,k)=>{const m=new Map();for(const e of a){const x=k(e);m.has(x)?m.get(x).push(e):m.set(x,[e])}return [...m]};
const kc=(c,t)=>t==='in'?'kin':'k'+Math.max(0,CATS.out.indexOf(c))%6;
const pic=(c,t)=>`<span class="ci ${kc(c,t)}">${I(DRAW[t==='in'?'in':c]||DRAW.Other)}</span>`;
const madeAt=x=>{const n=parseInt(String(x.id).slice(0,-5),36);return n>1.6e12&&n<Date.now()+864e5?n:0};
const clock=n=>new Date(n).toLocaleTimeString('en-GB',{hour:'numeric',minute:'2-digit',hour12:true});
const row=(e,sub)=>`<button class="ev" data-act="edit" data-id="${esc(e.id)}">${pic(e.cat,e.t)}<span class="tx"><b>${esc(e.what||e.cat)}</b><small>${sub}</small></span><span class="fig ${e.t==='in'?'green':''}">${e.t==='in'?'+':''}${naira(e.amt)}</span></button>`;
const entryRow=e=>`<li>${row(e,esc(e.cat))}</li>`;
/* The day as one list: money, book notes and journal together */
function feed(){const T=today(),from=ago(14),m=new Map(),put=(d,at,h)=>{if(d>from&&d<=T)(m.get(d)||m.set(d,[]).get(d)).push([at,h])};
  for(const e of S.entries){const n=madeAt(e),same=n&&iso(new Date(n))===e.date;put(e.date,same?n:0,row(e,same?clock(n):esc(e.cat)))}
  if(!S.hide.includes('books'))for(const b of S.books)for(const n of b.notes)put(iso(new Date(n.at)),n.at,`<a class="ev" href="#book-${esc(b.id)}"><span class="ci kb">${ico.books}</span><span class="tx"><b>${esc(b.title)}</b><span class="ex">${esc(n.text.slice(0,220))}</span></span></a>`);
  if(!S.hide.includes('journal'))for(const d of new Set(S.journal.map(e=>iso(new Date(e.u)))))put(d,1,`<a class="ev" href="#journal"><span class="ci kj">${I(DRAW.lock)}</span><span class="tx"><b>Journal</b><small>Locked</small></span></a>`);
  const ds=[...m.keys()].sort().reverse().slice(0,3);
  return (m.has(T)?'':'<p class="muted none">Nothing written yet today. Tap + when you spend, read or think of something.</p>')+ds.map(d=>`<section class="day">${d===T?'<h2 class="sr">Today</h2>':`<h2>${day(d)}</h2>`}<div>${m.get(d).sort((a,b)=>b[0]-a[0]).map(x=>x[1]).join('')}</div></section>`).join('')}
/* This month's spending climbing day by day, beside last month's */
function climb(){const p=shift(ym,-1),cur=ym===today().slice(0,7),end=cur?+today().slice(8):at(shift(ym,1)+'-00').getDate(),run=(m,n)=>{let t=0;return [...Array(n)].map((_,i)=>t+=sum(S.entries.filter(e=>e.t==='out'&&e.date===m+'-'+String(i+1).padStart(2,'0'))))};
  const a=run(ym,end),b=run(p,31),mx=Math.max(1,a[a.length-1],b[30]),X=i=>i/30*360,Y=v=>132-v/mx*118,path=l=>l.map((v,i)=>i?`C${X(i-.5)} ${Y(l[i-1])} ${X(i-.5)} ${Y(v)} ${X(i)} ${Y(v)}`:`M0 ${Y(v)}`).join(''),mn=m=>say(m,{month:'long'}),z=a.length-1;
  return `<figure class="climb"><div><svg viewBox="0 0 360 140" preserveAspectRatio="none" role="img" aria-label="${mn(ym)}: ${naira(a[z])} by day ${end}. ${mn(p)}: ${naira(b[30])} in all."><path class="was" d="${path(b)}"/><path class="fill" d="${path(a)}L${X(z)} 140L0 140z"/><path class="now" d="${path(a)}"/></svg><i style="left:${X(z)/3.6}%;top:${Y(a[z])/1.4}%"></i></div><figcaption><span class="kn">${mn(ym)}</span>${b[30]?`<span class="kw">${mn(p)}</span>`:''}</figcaption></figure>`}
const welcome=()=>`<section class="hello"><svg class="art" viewBox="0 0 320 150" aria-hidden="true"><path d="M40 88v44M100 60v72M160 76v56M220 30v102" stroke-width="20"/><path class="x" d="M14 122 290 52" stroke-width="16"/></svg>
  <h1>Your day, written down.</h1><p>What you spent, what your books left with you, and a journal only you can open. All on one page.</p></section>
  <div class="row"><button class="btn" data-act="add">Start writing</button><button class="ghost" data-act="demo">See it with examples</button></div>
  ${seen()?'<button class="link" data-act="introAgain">See the introduction again</button>':`<ul class="how"><li>${pic('Fuel and power')}<span><b>Say it or type it</b>"Fuel 15k" is enough. Akosile works out the rest.</span></li><li><span class="ci kb">${ico.books}</span><span><b>Keep what you read</b>Finish a book, then talk about it. Your words are saved under it.</span></li><li><span class="ci kj">${I(DRAW.lock)}</span><span><b>It stays yours</b>No sign-up. Your records live on your phone and in your own Google Drive.</span></li></ul>`}
  ${window.claude||drive.on||drive.err==='setup'?'':'<button class="link" data-act="connect">I have used Akosile before</button>'}`;
/* ---------- first visit: five short screens, counted with the tally mark ---------- */
const INTRO='tally.intro',IOS=/iP(hone|ad|od)/.test(navigator.userAgent)&&!navigator.standalone;let step=0;
const seen=()=>{try{return !!localStorage.getItem(INTRO)}catch{return true}};
const looks=()=>`<div class="looks">${LOOKS.map(([k,l,d])=>`<button type="button" data-act="look" data-v="${k}" data-look="${k}" aria-pressed="${(S.look||'quiet')===k}"><span aria-hidden="true"><i></i><u></u><u></u></span><b>${l}</b><small>${d}</small></button>`).join('')}</div>`;
const TRY=['Fuel 15k','Lunch 3500','Received 80k from client'];
const tried=t=>{const p=parse(t),c=guess(p.what,p.t);return `<div class="ev">${pic(c,p.t)}<span class="tx"><b>${esc(p.what)}</b><small>${esc(c)}</small></span><span class="fig ${p.t==='in'?'green':''}">${p.t==='in'?'+':''}${naira(p.amt)}</span></div>`};
const canDrive=()=>!window.claude&&!drive.on&&drive.err!=='setup';
const SLIDES=[
  ()=>`<div class="demo"><div class="chips">${TRY.map((t,i)=>`<button type="button" class="chip" data-act="tryIt" data-v="${t}" aria-pressed="${!i}">${t}</button>`).join('')}</div><div id="tryOut" aria-live="polite">${tried(TRY[0])}</div></div>
    <h2 tabindex="-1">Write money the way you talk</h2><p>Tap one above to see it. You type or say one line, and Akosile works out the amount and where it belongs.</p><p>At the end of the month, you see what is taking the most.</p>`,
  ()=>`<div class="demo"><div class="shelf" aria-hidden="true">${[['s1',146,'Things Fall Apart'],['s2',155,'Purple Hibiscus'],['s3',128,'Atomic Habits'],['s4',137,'Rich Dad Poor Dad'],['five',150,'Outliers']].map(([c,h,t])=>`<a class="${c}" style="height:${h}px"><span>${t}</span></a>`).join('')}</div></div>
    <h2 tabindex="-1">Keep what a book left with you</h2><p>When you finish a book, open it here, tap Speak and talk. Your words are written under that book.</p><p>If you discussed the book with an AI, paste the chat there too, so it does not get lost.</p>`,
  ()=>`<div class="demo"><div class="ev"><span class="ci kj">${I(DRAW.lock)}</span><span class="tx"><b>Journal</b><small>Locked</small></span></div><div class="lines" aria-hidden="true"><i></i><i></i><i></i></div></div>
    <h2 tabindex="-1">A journal only you can open</h2><p>You choose a password the first time you open it. Somebody holding your phone cannot read it without that password. If your phone allows it, you can choose to use your fingerprint instead of typing.</p><p>If you forget the password, your Google account can reset it after 24 hours, as long as Google Drive is connected.</p>`,
  ()=>`<h2 tabindex="-1">Make it yours</h2><label class="f">What should it call you?<input id="iname" maxlength="40" autocomplete="given-name" value="${esc(S.name)}" placeholder="Your name"></label>
    <p class="f">How should it look?</p>${looks()}<p class="muted">You can change both later. Tap the three lines at the top.</p>`,
  ()=>drive.on?`<h2 tabindex="-1">You are set</h2><p>Google Drive is connected, so every change is backed up by itself.</p>`:`<h2 tabindex="-1">Keep it safe if your phone is lost</h2>${canDrive()?`<p>Connect your own Google Drive once. After that, Akosile backs up by itself, and a new phone gets everything back.</p>
    <ol class="how"><li><span class="ci">1</span><span><b>Google opens</b>Choose your own Google account.</span></li><li><span class="ci">2</span><span><b>Allow Google Drive</b>If you see a box for Google Drive, tick it. Akosile can only open the backup file it made, not your other files.</span></li><li><span class="ci">3</span><span><b>You come back here</b>If you used Akosile before, your records return.</span></li></ol>${IOS?'<p class="muted">On iPhone, first tap Share, then "Add to Home Screen". Open Akosile from there before you connect.</p>':''}`:`<p>${window.claude?'On your own site, this is where you connect your Google Drive. It cannot connect inside this preview.':'Google Drive is not set up on this site yet. You can download your own copy from More.'}</p>`}`];
function introAt(n,focus){step=Math.max(0,Math.min(SLIDES.length-1,n));const last=step===SLIDES.length-1,el=[...$('slides').children];
  el.forEach((s,i)=>s.inert=i!==step);[...$('steps').children].forEach((p,i)=>p.classList.toggle('done',i<=step));$('steps').setAttribute('aria-label',`Screen ${step+1} of ${SLIDES.length}`);$('iSkip').hidden=last;
  $('ifoot').innerHTML=(step?'<button type="button" class="ghost" data-act="introBack">Back</button>':canDrive()?'<button type="button" class="link" data-act="introGo" data-v="4">I have used it before</button>':'')+(last?canDrive()?'<button type="button" class="ghost" data-act="introEnd">Later</button><button type="button" class="btn" data-act="connect">Connect Drive</button>':'<button type="button" class="btn" data-act="introEnd">Start</button>':'<button type="button" class="btn" data-act="introNext">Next</button>');
  if(focus){const s=$('slides');s.scrollTo({left:step*s.clientWidth,behavior:'instant'});el.forEach((x,i)=>x.classList.toggle('in',i===step));el[step].querySelector('h2').focus({preventScroll:true})}}
function intro(){$('slides').innerHTML=SLIDES.map(f=>`<section><div>${f()}</div></section>`).join('');if(!$('intro').open)$('intro').showModal();$('slides').scrollLeft=0;introAt(0);$('slides').querySelector('h2').focus({preventScroll:true})}
const introDone=()=>{try{localStorage.setItem(INTRO,'1')}catch{}};
let sw;$('slides').addEventListener('scroll',()=>{clearTimeout(sw);sw=setTimeout(()=>{const s=$('slides'),n=Math.round(s.scrollLeft/s.clientWidth);if(n!==step)introAt(n)},120)});
addEventListener('resize',()=>{if($('intro').open)$('slides').scrollLeft=step*$('slides').clientWidth});
$('intro').addEventListener('cancel',e=>{if(step){e.preventDefault();introAt(step-1,true)}});
$('intro').addEventListener('close',()=>{introDone();render(true)});

/* Books on a shelf, counted like a tally: four stand, the fifth leans */
const shelf=()=>{const h=b=>[...b.id].reduce((n,c)=>n+c.charCodeAt(0),0),l=[...S.books].sort((a,b)=>b.done-a.done||(a.finished||'').localeCompare(b.finished||'')||a.added-b.added);let n=0;
  return `<div class="shelf" tabindex="0" role="group" aria-label="Your shelf">${l.map(b=>{if(b.done)n++;const five=b.done&&n%5===0;return `<a href="#book-${esc(b.id)}" class="${b.done?five?'five':'s'+n%5:'open'}" style="height:${128+h(b)%5*9}px"><span>${esc(b.title)}</span></a>`}).join('')}</div>`};
const VIEWS={
home(){if(!S.entries.length&&!S.books.length&&!S.vaults.length)return welcome();
  const T=today(),M=T.slice(0,7),h=new Date().getHours(),out=S.entries.filter(e=>e.t==='out'),mo=out.filter(e=>e.date.startsWith(M)&&e.date<=T),top=group(mo,e=>e.cat).map(([c,a])=>[c,sum(a)]).sort((a,b)=>b[1]-a[1])[0],wrote=days(M),drawn=fresh;fresh=false;
  return `<section class="hi"><div><h1>Good ${h<12?'morning':h<16?'afternoon':'evening'}${S.name?', '+esc(S.name):''}</h1><p class="muted">${say(T,{weekday:'long',day:'numeric',month:'long'})}</p></div>
  <div class="row between foot"><div><p class="lab">Spent today</p><p class="fig xl">${naira(sum(out.filter(e=>e.date===T)))}</p></div><a class="to" href="#money">${naira(sum(mo))} this month${ico.r}</a></div>${top?`<p class="say">${esc(top[0])} is taking the most.</p>`:''}</section>
  <div class="feed">${feed()}</div>
  ${wrote?`<div class="wrote">${marks(wrote,31,drawn)}<span>${plural(wrote,'day')} written down in ${say(M,{month:'long'})}</span></div>`:''}`},
money(){
  const now=S.entries.filter(inPer),out=now.filter(e=>e.t==='out'),spent=sum(out),got=sum(now.filter(e=>e.t==='in')),left=Math.round((got-spent)*100)/100;
  const cats=group(out,e=>e.cat).map(([c,a])=>[c,sum(a)]).sort((a,b)=>b[1]-a[1]);
  const cur=ym===today().slice(0,7);let cmp='';
  if(per==='month'){const d=cur?today().slice(8):'31',pm=shift(ym,-1),prev=sum(S.entries.filter(e=>e.t==='out'&&e.date.startsWith(pm)&&e.date.slice(8)<=d)),x=spent-prev,mn=say(pm,{month:'long'});
    if(prev)cmp=x===0?`Same as ${mn}${cur?' by this day':''}`:`${naira(Math.abs(x))} ${x>0?'more':'less'} than ${mn}${cur?' by this day':''}`}
  const keep=group(S.entries.filter(e=>e.t==='out'&&e.date>ago(90)&&e.date<=today()),e=>(e.what||e.cat).toLowerCase().trim()).filter(([,a])=>a.length>2).map(([,a])=>[a[a.length-1].what||a[0].cat,a.length,sum(a),a[0].cat]).sort((a,b)=>b[1]-a[1]||b[2]-a[2]).slice(0,3);
  const last=per==='year'?ym.slice(0,4)+'-12':today().slice(0,7),cnt=per==='year'?12:6,ms=[...Array(cnt)].map((_,i)=>shift(last,i-cnt+1)).map(m=>[m,sum(S.entries.filter(e=>e.t==='out'&&e.date.startsWith(m)))]),mx=Math.max(1,...ms.map(m=>m[1]));
  if(!S.entries.length)return '<h1>Money</h1><div class="empty"><h2>Nothing here yet</h2><p>Add the last thing you paid for. It takes one line.</p><button class="btn" data-act="add">Add it</button></div>';
  return `<section class="hi"><div class="row between tight"><div class="chips">${[['month','Month'],['year','Year'],['all','All']].map(([k,l])=>`<button class="chip" data-act="per" data-v="${k}" aria-pressed="${per===k}">${l}</button>`).join('')}</div>
  <div class="row" style="gap:0">${per==='all'?'':`<button class="icon" data-act="step" data-v="-1" aria-label="Earlier">${ico.l}</button><b>${per==='year'?perName():say(ym,{month:'short',year:'numeric'})}</b><button class="icon" data-act="step" data-v="1" aria-label="Later">${ico.r}</button>`}</div></div>
  <div><h1 class="lab">Spent, ${perName()}</h1><p class="fig xl">${naira(spent)}</p>${cmp?`<p class="say">${cmp}</p>`:''}</div>
  <div class="two"><div><p class="lab">Came in</p><p class="fig">${naira(got)}</p></div><div><p class="lab">${left<0?'Overspent by':'Left'}</p><p class="fig">${naira(Math.abs(left))}</p></div></div></section>
  <div class="split"><div class="home">
  ${per==='month'?(spent?climb():''):`<div class="months">${ms.map(([m,v])=>`<button data-act="month" data-v="${m}" ${m===ym?'aria-current="true"':''} aria-label="${say(m,{month:'long',year:'numeric'})}, ${naira(v)}">${cnt===6&&v?short(v):''}<u style="height:${v/mx*68}%"></u>${say(m,{month:'short'}).slice(0,3)}</button>`).join('')}</div>`}
  ${cats.length?`<section><h2>${esc(cats[0][0])} took the most</h2><div class="tiles">${cats.slice(0,3).map(([c,v])=>`<button class="tile ${kc(c)}" data-act="cat" data-v="${esc(c)}">${I(DRAW[c]||DRAW.Other)}<span>${esc(c)}<b>${naira(v)}</b></span></button>`).join('')}</div>
    ${allCats?`<div>${cats.map(([c,v],i)=>`<button class="bar ${i?'':'first'}" data-act="cat" data-v="${esc(c)}"><span><span>${esc(c)}</span><span>${naira(v)} <span class="muted">${Math.round(v/spent*100)}%</span></span></span><i><u style="width:${v/spent*100}%"></u></i></button>`).join('')}</div>`:''}${cats.length>3?`<button class="link" data-act="allCats">${allCats?'Show fewer':`Show all ${cats.length}`}</button>`:''}</section>`:''}
  ${keep.length?`<section><h2>You keep spending on</h2><ul>${keep.map(([w,n,v,c])=>`<li><button class="ev" data-act="find" data-v="${esc(w)}">${pic(c)}<span class="tx"><b>${esc(w)}</b>${marks(n)}<small>${n} times in 90 days</small></span><span class="fig">${naira(v)}</span></button></li>`).join('')}</ul></section>`:''}</div>
  <section class="home" id="records"><h2>Every record</h2><input id="mq" type="search" aria-label="Search money" placeholder="Search, e.g. fuel" value="${esc(fil.q)}">
  <div class="row"><div class="chips">${[['','All'],['out','Spent'],['in','Came in']].map(([k,l])=>`<button class="chip" data-act="ft" data-v="${k}" aria-pressed="${fil.t===k}">${l}</button>`).join('')}</div>
  <select id="fc" aria-label="Category" style="width:auto;min-height:44px;padding:8px 12px"><option value="">Every category</option>${[...new Set(S.entries.map(e=>e.cat))].sort().map(c=>`<option ${c===fil.cat?'selected':''}>${esc(c)}</option>`).join('')}</select></div><div id="mlist" class="home">${moneyList()}</div></section></div>`},
books(){return `<div class="row between"><h1>Books</h1><button class="btn" data-act="newBook">Add a book</button></div>
  ${S.books.length?shelf():''}${(y=>{const n=S.books.filter(b=>b.done&&(b.finished||'').startsWith(y)).length;return n?`<div class="row">${marks(n)}<b>${plural(n,'book')} read in ${y}</b></div>`:''})(today().slice(0,4))}
  ${S.books.length?`<input id="bq" type="search" aria-label="Search books and notes" placeholder="Search every book and note" value="${esc(bq)}">`:''}<div id="blist" class="books">${bookList()}</div>`},
journal(){return journalView()},
more(){return `<div><h1>Yours to keep</h1><p style="margin-top:8px">Akosile, from the Yoruba <span style="font-family:system-ui,sans-serif">àkọsílẹ̀</span>: what has been written down.</p></div><div class="cols">
  <section class="card"><h2>How it looks</h2>${looks()}<label class="sw">Night when my phone goes dark<input type="checkbox" data-act="auto" ${S.auto?'checked':''}></label><label class="f">What should it call you?<input id="name" maxlength="40" autocomplete="given-name" value="${esc(S.name)}" placeholder="Your name"></label></section>
  <section class="card" id="driveCard">${driveCard()}</section>
  <section class="card"><h2>What you want to use</h2>${[['books','Books'],['journal','Journal']].map(([k,l])=>`<label class="sw">${l}<input type="checkbox" data-act="show" data-v="${k}" ${S.hide.includes(k)?'':'checked'}></label>`).join('')}<p class="muted">Switching one off only hides it. Nothing is deleted.</p>${bioOK&&S.vaults.length&&!S.hide.includes('journal')&&!finger()?`<button class="link" data-act="fStart">Open my journal with my ${BIO}</button>`:''}<button class="link" data-act="introAgain">See the introduction again</button></section></div><div class="cols">
  <details class="card" id="d-words-it-gets-wrong"><summary>Words it gets wrong${ico.r}</summary><div class="in"><p class="muted">Teach it names and words it keeps missing when you speak. Leave the first box empty to just give it a name to know.</p>
    ${S.words.length?`<ul>${S.words.map(w=>`<li class="item"><span class="swap">${w.hear?esc(w.hear)+' '+ico.r:''}<b>${esc(w.say)}</b></span><button class="link" data-act="delWord" data-id="${esc(w.id)}">Remove</button></li>`).join('')}</ul>`:''}
    <form id="wordForm" class="pair"><label class="f">It writes<input id="wHear" maxlength="60" autocomplete="off" placeholder="glad well"></label><label class="f">It should be<input id="wSay" maxlength="60" autocomplete="off" placeholder="Gladwell"></label><button class="ghost">Teach it</button></form></div></details>
  <details class="card" id="d-take-it-out"><summary>Take it out${ico.r}</summary><div class="in"><p class="muted">The money file opens in Excel or Google Sheets.</p><button class="ghost" data-act="csv">Download money (CSV)</button><button class="ghost" data-act="txt">Download book notes (text)</button></div></details>
  <details class="card" id="d-your-own-copy"><summary>Your own copy${ico.r}</summary><div class="in"><p class="muted">A file you keep yourself. You do not need this once Google Drive is connected.</p><p><b>Last downloaded:</b> ${S.backup?day(S.backup):'never'}</p><button class="ghost" data-act="backup">Download backup</button><button class="ghost" data-act="restore">Restore from a backup</button></div></details>
  <details class="card" id="d-put-it-on-your-home-screen"><summary>Put it on your home screen${ico.r}</summary><div class="in"><p>Android: open the browser menu, then "Add to Home screen". iPhone: tap Share, then "Add to Home Screen". On iPhone, do this first, then connect Google Drive from the home screen app.</p></div></details>
  <details class="card" id="d-privacy"><summary>Privacy${ico.r}</summary><div class="in"><p>Your records stay between this device and your own Google Drive. Anyone you share the link with starts with their own empty Akosile. The journal is locked with your own password, on this phone and in Drive. When you tap the mic, the sound goes to ${whisper?'a speech service called Groq':'Google or Apple, through your browser,'} to be turned into words. Akosile keeps the words, not the sound.</p><a class="link" href="privacy.html">Read the privacy page</a></div></details>
  <details class="card" id="d-start-over"><summary>Start over${ico.r}</summary><div class="in"><p class="muted">This removes everything on this device${drive.on?' and in your Drive backup':''}.</p><button class="ghost red" data-act="wipe">Delete everything</button></div></details></div>`}};
function moneyList(){const q=fil.q.toLowerCase();const a=S.entries.filter(e=>(!fil.t||e.t===fil.t)&&(!fil.cat||e.cat===fil.cat)&&(!q||(e.what+' '+e.cat).toLowerCase().includes(q))).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:a.id<b.id?1:-1);
  if(!a.length)return `<div class="empty"><h2>${S.entries.length?'No match':'Nothing here yet'}</h2><p>${S.entries.length?'Try another word or category.':'Add the last thing you paid for.'}</p></div>`;
  const o=sum(a.filter(e=>e.t==='out')),i=sum(a.filter(e=>e.t==='in'));
  return `<p><b>${plural(a.length,'record')}</b>${o?`, ${naira(o)} spent`:''}${i?`, <span class="green">${naira(i)} came in</span>`:''}</p><section>${group(a.slice(0,fil.n),e=>e.date).map(([d,x])=>`<div class="day"><h3>${day(d)}</h3><ul>${x.map(entryRow).join('')}</ul></div>`).join('')}</section>${a.length>fil.n?'<button class="ghost" data-act="older">Show older</button>':''}`}
function bookList(){const q=bq.toLowerCase();if(!S.books.length)return `<div class="empty"><h2>No books yet</h2><p>Add the last book you finished, then say what stayed with you.</p></div>`;
  const a=S.books.filter(b=>!q||(b.title+' '+b.author+' '+b.notes.map(n=>n.text).join(' ')).toLowerCase().includes(q)).sort((a,b)=>(a.done-b.done)||b.added-a.added);
  return a.map(b=>{const hit=(q&&b.notes.find(n=>n.text.toLowerCase().includes(q)))||b.notes[b.notes.length-1];let s=hit?hit.text:'';if(q&&hit){const i=s.toLowerCase().indexOf(q);if(i>60)s='…'+s.slice(i-40)}
    return `<a class="card bk" href="#book-${esc(b.id)}"><div><h3>${esc(b.title)}</h3><span class="muted">${esc(b.author)}</span></div>${s?`<p>${esc(s.slice(0,240))}</p>`:'<p class="muted">No notes yet</p>'}<div class="row between"><span class="tag ${b.done?'ok':''}">${b.done?'Read':'Reading'}</span><span class="muted">${plural(b.notes.length,'note')}</span></div></a>`}).join('')||'<div class="empty"><h2>No match</h2><p>No book or note has that word.</p></div>'}
function bookView(b){let d='';try{d=localStorage.getItem(DRAFT+b.id)||''}catch{}
  return `<div><a class="link" href="#books" style="display:inline-flex;align-items:center;text-decoration:none">${ico.l} All books</a><h1>${esc(b.title)}</h1><div class="row" style="margin-top:10px"><span>${esc(b.author)}</span><span class="tag ${b.done?'ok':''}">${b.done?'Read'+(b.finished?', '+say(b.finished,{day:'numeric',month:'short',year:'numeric'}):''):'Reading'}</span><button class="link" data-act="editBook" data-id="${esc(b.id)}">Edit</button></div></div>
  <form class="card" id="noteForm" data-id="${esc(b.id)}"><h2>What stayed with you?</h2><textarea id="note" aria-label="New note" placeholder="Tap Speak and talk, type it, or paste a chat you had about the book.">${esc(d)}</textarea><div class="row"><button class="ghost" type="button" data-act="micn" aria-pressed="false">${ico.mic}<span>Speak</span></button><button class="btn">Save note</button></div></form>
  ${learn.length?`<section class="card" aria-live="polite"><h2>Should I remember these?</h2><p class="muted">You changed them after speaking. Tap Always and they will be written your way next time.</p>${learn.map((w,i)=>`<div class="row between"><span class="swap">${esc(w.hear)} ${ico.r}<b>${esc(w.say)}</b></span><span class="row"><button class="ghost" data-act="keepWord" data-v="${i}">Always</button><button class="link" data-act="skipWord" data-v="${i}">No</button></span></div>`).join('')}</section>`:''}
  ${b.notes.length?[...b.notes].reverse().map(n=>`<article class="card note" id="n-${esc(n.id)}"><p>${esc(n.text)}</p><div class="row between"><span class="muted">${n.how==='voice'?'Spoken':'Written'}, ${new Date(n.at).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true})}</span><span class="row"><button class="link" data-act="editNote" data-id="${esc(n.id)}">Edit</button><button class="link" data-act="delNote" data-id="${esc(n.id)}">Delete</button></span></div></article>`).join(''):'<p class="muted">Your notes on this book will show here.</p>'}`}

const curBook=()=>S.books.find(b=>'#book-'+b.id===location.hash);
const DARK=matchMedia('(prefers-color-scheme:dark)');
function dress(){const d=document.documentElement;d.dataset.look=S.auto&&DARK.matches?'night':S.look||'quiet';const m=document.querySelector('meta[name=theme-color]');if(m)m.content=getComputedStyle(document.querySelector('.top')).backgroundColor}
function render(top){stopMic();const b=curBook();let tab=b?'books':location.hash.slice(1);if(!VIEWS[tab]||S.hide.includes(tab))tab='home';
  document.documentElement.dataset.tab=tab;dress();
  $('nav').innerHTML=TABS.filter(([k])=>!S.hide.includes(k)).map(([k,l])=>`<a href="#${k}" ${k===tab?'aria-current="page"':''}>${l}</a>`).join('');$('moreLink').toggleAttribute('aria-current',tab==='more');
  const demo=S.entries.some(e=>e.demo)||S.books.some(x=>x.demo),n=S.entries.length+S.books.length;
  const bar=(t,act,l)=>`<div class="warn"><span>${t}</span><button class="ghost" data-act="${act}">${l}</button></div>`;
  $('banner').innerHTML=asked()?bar(asked().ask.at>Date.now()?`Somebody asked to reset your journal password. It can be changed ${waitText(asked().ask.at)}.`:'Your journal password can now be reset.','jStop','It was not me'):drive.err==='expired'?bar('Google Drive backup has stopped.','connect','Connect again'):demo?bar('These are examples','undemo','Clear them'):tab!=='home'||b||!n||drive.on?'':drive.err!=='setup'&&!window.claude&&n>2?bar('Keep these safe if your phone is lost','connect','Connect Drive'):n>14&&(!S.backup||S.backup<ago(30))?bar('No backup in the last 30 days','backup','Download'):'';
  const open=[...document.querySelectorAll('details[open]')].map(d=>d.id);$('view').innerHTML=b?bookView(b):VIEWS[tab]();$('view').firstElementChild.classList.add('lead');for(const d of open){const x=$(d);if(x)x.open=true}if(tab==='journal')journalFresh();if(top)scrollTo(0,0)}
let tt;function toast(m,label,fn){clearTimeout(tt);const t=$('toast');(document.querySelector('dialog[open]')||document.body).append(t);t.replaceChildren(document.createElement('span'));t.firstChild.textContent=m;if(label){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{t.replaceChildren();fn()};t.append(b)}tt=setTimeout(()=>t.replaceChildren(),label?8000:5000)}
/* For the things that cannot be brought back: the word must be typed, so a stray tap does nothing */
let sureFn=null;function sure(title,text,label,fn){$('sureTitle').textContent=title;$('sureText').textContent=text;$('sureGo').textContent=label;$('sureWord').value='';$('sureGo').disabled=true;sureFn=fn;$('sure').showModal();$('sureWord').focus()}
$('sureWord').addEventListener('input',e=>{$('sureGo').disabled=e.target.value.trim().toLowerCase()!=='delete'});
$('sureForm').addEventListener('submit',e=>{e.preventDefault();if($('sureGo').disabled)return;$('sure').close();sureFn?.();sureFn=null});
function remove(get,id,msg){const l=get(),i=l?l.findIndex(x=>x.id===id):-1;if(i<0)return;const[x]=l.splice(i,1);S.del[id]=Date.now();save();
  toast(msg,'Undo',()=>{const l=get();if(!l)return;delete S.del[id];x.u=Date.now()+1;if(!l.some(y=>y.id===id))l.splice(Math.min(i,l.length),0,x);save();render()})}

/* ---------- money form ---------- */
let ed=null,cat='',picked=false;
const formT=()=>$('tIn').checked?'in':'out';
function drawCats(){const c=catsFor(formT());if(cat&&!c.includes(cat))c.push(cat);$('cats').innerHTML=c.map(x=>`<button type="button" class="chip" data-act="pick" data-v="${esc(x)}" aria-pressed="${x===cat}">${esc(x)}</button>`).join('')+'<button type="button" class="chip" data-act="newCat">+ New</button>'}
function openEntry(e,isNew){ed=isNew?null:e.id;$('entryTitle').textContent=isNew?'Add money':'Edit record';$('tIn').checked=e.t==='in';$('tOut').checked=e.t!=='in';$('amt').value=e.amt?n0(e.amt):'';$('what').value=e.what||'';$('date').value=e.date;cat=e.cat||'';picked=!isNew;$('entryErr').textContent='';$('entryDel').hidden=isNew;drawCats();$('entry').showModal();$(e.amt?'what':'amt').focus()}
$('entryForm').addEventListener('submit',ev=>{ev.preventDefault();const amt=money($('amt').value),date=$('date').value;
  if(!amt){$('entryErr').textContent='Enter an amount, like 5,000 or 5k.';$('amt').focus();return}if(!okD(date)){$('entryErr').textContent='Pick a date.';return}
  const old=S.entries.find(e=>e.id===ed),v={id:ed||uid(),t:formT(),amt,what:$('what').value.trim(),date,u:Date.now()};v.cat=cat||guess(v.what,v.t);
  if(old){Object.assign(old,v);delete old.demo}else S.entries.push(v);$('entry').close();const ok=save();render();if(ok)toast('Saved')});
$('what').addEventListener('input',()=>{if(!picked){cat=$('what').value.trim()?guess($('what').value,formT()):'';drawCats()}});
for(const i of['tIn','tOut'])$(i).addEventListener('change',()=>{picked=false;cat=$('what').value.trim()?guess($('what').value,formT()):'';drawCats()});

/* ---------- book form ---------- */
let eb=null;const doneBox=()=>{$('doneWrap').hidden=!$('sD').checked};
function openBook(b){eb=b?.id||null;$('bookTitle').textContent=b?'Edit book':'Add a book';$('bTitle').value=b?.title||'';$('bAuthor').value=b?.author||'';$('sD').checked=b?b.done:true;$('sR').checked=b?!b.done:false;$('bDone').value=b?b.finished:today();$('bookErr').textContent='';$('bookDel').hidden=!b;doneBox();$('book').showModal();$('bTitle').focus()}
for(const i of['sR','sD'])$(i).addEventListener('change',()=>{doneBox();if($('sD').checked&&!$('bDone').value)$('bDone').value=today()});
$('bookForm').addEventListener('submit',ev=>{ev.preventDefault();const title=$('bTitle').value.trim();if(!title){$('bookErr').textContent='Enter the title.';$('bTitle').focus();return}
  const v={title,author:$('bAuthor').value.trim(),done:$('sD').checked,finished:$('sD').checked?$('bDone').value:'',u:Date.now()};let b=S.books.find(x=>x.id===eb);
  if(b){Object.assign(b,v);delete b.demo}else{b={id:uid(),added:Date.now(),notes:[],...v};S.books.push(b)}
  $('book').close();save();const h='#book-'+b.id;if(location.hash===h)render();else location.hash=h});

/* ---------- files ---------- */
async function file(name,text,type){let c=null;try{c=window.claude?.use&&await window.claude.use('downloads')}catch{}
  if(c){try{await c.save({filename:name,data:new Blob([text],{type})});return true}catch{return false}}
  if(window.claude){toast("Downloads don't work in this preview. They work on your own site.");return false}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),20000);return true}
const cell=s=>{s=String(s);if(/^[=+\-@\t]/.test(s))s="'"+s;return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
const csv=()=>'\ufeff'+[['Date','Type','What','Category','Amount (NGN)'],...[...S.entries].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0).map(e=>[e.date,e.t==='in'?'Came in':'Spent',e.what,e.cat,e.amt])].map(r=>r.map(cell).join(',')).join('\r\n');
const txt=()=>S.books.map(b=>`${b.title}${b.author?' by '+b.author:''}\n${b.done?'Read'+(b.finished?' '+b.finished:''):'Reading'}\n\n${b.notes.map(n=>new Date(n.at).toLocaleString('en-GB')+'\n'+n.text).join('\n\n')||'No notes'}`).join('\n\n----------\n\n');
$('restore').addEventListener('change',async ev=>{const f=ev.target.files[0];ev.target.value='';if(!f)return;
  try{const raw=JSON.parse(await f.text());if(!raw||!Array.isArray(raw.entries)||!Array.isArray(raw.books))throw 0;const d=clean(raw);let n=0;
    const now=Date.now(),fresh=x=>{x.u=now;delete S.del[x.id];n++;return x};for(const e of d.entries)if(!S.entries.some(x=>x.id===e.id))S.entries.push(fresh(e));
    for(const b of d.books){const o=S.books.find(x=>x.id===b.id);if(!o){b.notes.forEach(m=>{delete S.del[m.id]});S.books.push(fresh(b))}else for(const m of b.notes)if(!o.notes.some(x=>x.id===m.id))o.notes.push(fresh(m))}
    for(const l of['vaults','journal'])for(const x of d[l])if(!S[l].some(y=>y.id===x.id))S[l].push(fresh(x));
    for(const w of d.words)if(!S.words.some(x=>x.id===w.id))S.words.push(fresh(w));
    for(const t of['out','in'])S.cats[t]=[...new Set([...S.cats[t],...d.cats[t]])];
    if(save()){render();toast(n?`Restored ${plural(n,'item')}. Nothing already here was changed.`:'Everything in that backup is already here.')}
  }catch{toast('That is not an Akosile backup file.')}});

/* ---------- Google Drive ---------- */
const DKEY='tally.drive',FNAME='Akosile backup (do not delete).json',API='https://www.googleapis.com/';
let drive={on:false,last:0,err:''},pass=null,busy=false,again=false,timer=0,working=false;
try{drive={...drive,...JSON.parse(localStorage.getItem(DKEY)||'{}')}}catch{}
function setDrive(v){const was=drive.on+drive.err;Object.assign(drive,v);try{localStorage.setItem(DKEY,JSON.stringify(drive))}catch{}
  const c=$('driveCard');if(c)c.innerHTML=driveCard();if(was!==drive.on+drive.err)calm()}
function driveCard(){const h='<h2>Google Drive backup</h2>';
  if(window.claude)return h+'<p>On your own site, you connect Google Drive once and Akosile backs up by itself. It cannot connect inside this preview.</p>';
  if(drive.err==='setup')return h+'<p>Google Drive is not set up on this site yet. The steps are in the README file.</p>';
  if(!drive.on)return h+`<p>${drive.err==='expired'?'The connection has ended. Connect again to carry on.':'Connect once. After that, every change is saved to your Drive by itself, and a new phone gets everything back when you connect it.'}</p><p class="muted">Akosile can only see the one file it creates in your Drive.</p><button class="btn" data-act="connect">${drive.err==='expired'?'Connect again':'Connect Google Drive'}</button>`;
  const t=drive.last?new Date(drive.last).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',hour12:true}):'';
  const msg=working?'Backing up now':drive.err==='offline'?'No internet. It will back up when you are online.':drive.err==='file'?'The backup file in your Drive could not be read, so Akosile left it alone. Your records are safe on this device.':drive.err?'Google did not answer. Akosile will try again by itself.':'On. Every change is backed up by itself.';
  return h+`<p>${msg}</p>${t?`<p><b>Last backed up:</b> ${t}</p>`:''}<div class="row"><button class="ghost" data-act="syncNow">Back up now</button></div>`}
/* Two devices are joined record by record: the newer edit wins and a delete stays deleted. */
const newer=(a,b)=>!a?b:!b?a:a.u!==b.u?(a.u>b.u?a:b):JSON.stringify(a)>=JSON.stringify(b)?a:b;
const join=(a,b,f=newer)=>{const m=new Map(a.map(x=>[x.id,x]));for(const x of b)m.set(x.id,m.has(x.id)?f(m.get(x.id),x):x);return [...m.values()]};
function merge(a,b){a=clean(a);const del={...a.del};for(const k in b.del)del[k]=Math.max(del[k]||0,b.del[k]);const live=x=>!(del[x.id]>=x.u);
  const books=join(a.books,b.books,(x,y)=>({...newer({...x,notes:0},{...y,notes:0}),notes:join(x.notes,y.notes)})).map(x=>({...x,notes:x.notes.filter(live).sort((p,q)=>p.at-q.at||(p.id<q.id?-1:1))})).filter(x=>!(del[x.id]>=Math.max(x.u,...x.notes.map(n=>n.u))));
  return {...a,entries:join(a.entries,b.entries).filter(live),words:join(a.words,b.words).filter(live),vaults:join(a.vaults,b.vaults).filter(live),journal:join(a.journal,b.journal).filter(live),books,del,cats:{out:[...new Set([...a.cats.out,...b.cats.out])],in:[...new Set([...a.cats.in,...b.cats.in])]}}}
function pack(d){d=clean(d);const o=a=>[...a].sort((x,y)=>x.id<y.id?-1:1);return JSON.stringify({app:'akosile',v:1,entries:o(d.entries.filter(e=>!e.demo)),books:o(d.books.filter(b=>!b.demo)).map(b=>({...b,notes:o(b.notes)})),words:o(d.words),vaults:o(d.vaults),journal:o(d.journal),cats:{out:[...d.cats.out].sort(),in:[...d.cats.in].sort()},del:Object.fromEntries(Object.entries(d.del).sort(([x],[y])=>x<y?-1:1))})}
const typing=()=>mic||document.querySelector('dialog[open],.note textarea')||/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
let calmT;function calm(){clearTimeout(calmT);if(typing())calmT=setTimeout(calm,2000);else render()} // never redraw under someone's typing
async function getPass(){if(pass&&pass.till>Date.now())return pass.token;const r=await fetch('/api/token',{method:'POST',headers:{'X-Akosile':'1'}});
  if(r.ok){const j=await r.json();pass={token:j.token,till:Date.now()+(j.ttl-120)*1000};return pass.token}
  let e='';try{e=(await r.json()).error}catch{}throw Error(e==='none'?(drive.on?'expired':'none'):e==='expired'||e==='setup'?e:r.status===404||r.status===405?'setup':'google')}
async function gd(path,o={}){const r=await fetch(API+path,{...o,cache:'no-store',headers:{...o.headers,Authorization:'Bearer '+await getPass()}});if(r.status===401)pass=null;if(!r.ok)throw Error('google');return r}
async function sync(loud){clearTimeout(timer);if(window.claude)return;if(busy){again=true;return}busy=true;let err='';
  try{await getPass();working=true;setDrive({on:true});
    const q=encodeURIComponent(`name='${FNAME}' and trashed=false`),{files}=await(await gd(`drive/v3/files?q=${q}&orderBy=createdTime&pageSize=10&fields=files(id)`)).json();
    const got=[];for(const f of files){let raw;const t=await(await gd(`drive/v3/files/${f.id}?alt=media`)).text();try{raw=JSON.parse(t);if(!Array.isArray(raw.entries)||!Array.isArray(raw.books))throw 0}catch{throw Error('file')}got.push(clean(raw))}
    const before=pack(S);for(const g of got)S=merge(S,g);const now=pack(S);if(now!==before){store();calm()}
    if(!got.length){const b='akosile'+uid();await gd('upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body:`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name:FNAME,mimeType:'application/json'})}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${now}\r\n--${b}--`})}
    else if(got.length>1||pack(got[0])!==now)await gd(`upload/drive/v3/files/${files[0].id}?uploadType=media`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:now});
    for(const f of files.slice(1))await gd('drive/v3/files/'+f.id,{method:'DELETE'}); // spare copies, already joined into the first
    if(pack(S)!==now)again=true;drive.last=Date.now()
  }catch(e){err=e instanceof TypeError?'offline':['none','expired','setup','file'].includes(e.message)?e.message:'google'}
  busy=working=false;
  if(err==='none')setDrive({on:false,err:''});else if(err==='expired'||err==='setup')setDrive({on:false,err});else setDrive({err});
  if(loud)toast(err?'Not backed up yet. Your records are safe on this device.':'Backed up to Google Drive');
  if(again&&!err){again=false;soon()}else{again=false;if(err==='google')timer=setTimeout(sync,60000)}}
function soon(){if(drive.on&&!window.claude){clearTimeout(timer);timer=setTimeout(sync,2500)}}
document.addEventListener('visibilitychange',()=>{if(drive.on&&(document.hidden||Date.now()-drive.last>30000))sync()});
addEventListener('online',()=>{if(drive.on)sync()});

/* ---------- taps ---------- */
const ACT={...JACT,
close:b=>b.closest('dialog').close(),
new:()=>{$('add').close();openEntry({date:today()},true)},
edit:b=>{const e=S.entries.find(x=>x.id===b.dataset.id);if(e)openEntry(e)},
delEntry(){$('entry').close();remove(()=>S.entries,ed,'Record deleted');render()},
pick(b){cat=b.dataset.v;picked=true;drawCats()},
newCat(b){const i=document.createElement('input');i.placeholder='Name, then Enter';i.maxLength=40;i.setAttribute('aria-label','New category name');i.style.width='190px';b.replaceWith(i);i.focus();
  let ok=false;const add=()=>{if(ok)return;ok=true;const v=cap(i.value.trim());if(v){const t=formT();if(!catsFor(t).includes(v)){S.cats[t].push(v);save()}cat=v;picked=true}drawCats()};i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add()}});i.addEventListener('blur',add)},
allCats(){allCats=!allCats;render()},
show(b){const k=b.dataset.v;S.hide=S.hide.includes(k)?S.hide.filter(x=>x!==k):[...S.hide,k];save();render()},
per(b){per=b.dataset.v;if(per==='month'&&ym>today().slice(0,7))ym=today().slice(0,7);render()},
step(b){ym=shift(ym,b.dataset.v*(per==='year'?12:1));render()},
month(b){per='month';ym=b.dataset.v;render()},
cat(b){fil={q:'',t:'out',cat:b.dataset.v,n:40};render();$('records').scrollIntoView()},
find(b){fil={q:b.dataset.v,t:'out',cat:'',n:40};render();$('records').scrollIntoView()},
ft(b){fil.t=b.dataset.v;render()},
older(){fil.n+=100;$('mlist').innerHTML=moneyList()},
micq:b=>listen(b,$('q'),false),micn:b=>listen(b,$('note'),true),
newBook:()=>{$('add').close();openBook()},editBook:b=>openBook(S.books.find(x=>x.id===b.dataset.id)),
delBook(){$('book').close();remove(()=>S.books,eb,'Book and its notes deleted');location.hash='books';render()},
delNote(b){const k=curBook().id;remove(()=>S.books.find(x=>x.id===k)?.notes,b.dataset.id,'Note deleted');render()},
editNote(b){const k=curBook(),n=k.notes.find(x=>x.id===b.dataset.id),c=$('n-'+n.id);c.innerHTML='<textarea aria-label="Edit note"></textarea><div class="row"><button class="btn" type="button">Save</button><button class="ghost" type="button">Cancel</button></div>';
  const[x]=c.getElementsByTagName('textarea'),[s,q]=c.getElementsByTagName('button');x.value=n.text;x.focus();q.onclick=()=>render();s.onclick=()=>{const v=x.value.trim();const nk=S.books.find(y=>y.id===k.id),nn=nk?.notes.find(y=>y.id===n.id);if(v&&nn){if(nn.how==='voice')learn=changes(nn.text,v);nn.text=v;nn.u=Date.now();delete nk.demo;save();c.replaceChildren();render()}}},
csv:async()=>{if(!S.entries.length)return toast('No money records yet.');await file('akosile-money-'+today()+'.csv',csv(),'text/csv')},
txt:async()=>{if(!S.books.length)return toast('No books yet.');await file('akosile-book-notes-'+today()+'.txt',txt(),'text/plain')},
backup:async()=>{if(await file('akosile-backup-'+today()+'.json',JSON.stringify(S),'application/json')){S.backup=today();save();render()}},
restore:()=>$('restore').click(),
wipe(){sure('Delete everything?',`All your money records, books, notes and journal will be deleted${drive.on?' from this phone and from your Drive backup':''}.`,'Delete everything',()=>{const old=S,t=Date.now(),del={...S.del};for(const x of[...S.entries,...S.books,...S.words,...S.vaults,...S.journal])del[x.id]=t;S=clean({look:old.look,auto:old.auto,name:old.name,hide:old.hide,del});save();render();
  toast('Everything deleted','Undo',()=>{const u=Date.now()+1;for(const x of[...old.entries,...old.books,...old.words,...old.vaults,...old.journal])x.u=u;S={...old,del:Object.fromEntries(Object.entries(old.del))};save();render()})})},
add(){stopMic();const f=group(S.entries.filter(e=>e.t==='out'&&e.date>ago(60)&&e.what),e=>e.what.toLowerCase()).filter(([,a])=>a.length>1).sort((a,b)=>b[1].length-a[1].length).slice(0,4).map(([,a])=>a[a.length-1]);
  $('often').innerHTML=f.map(e=>`<button class="chip" data-act="fillq" data-v="${esc(e.what)} ${e.amt}">${esc(e.what)} ${short(e.amt)}</button>`).join('');
  $('ways').innerHTML=`<button data-act="new">${ico.money}Fill in the details</button>${S.hide.includes('books')?'':`<button data-act="newBook">${ico.books}Add a book</button>`}${S.hide.includes('journal')?'':`<button data-act="goJournal">${ico.journal}Write in my journal</button>`}`;$('add').showModal();$('q').focus()},
fillq(b){$('q').value=b.dataset.v;$('q').focus()},goJournal(){$('add').close();location.hash='journal'},
look(b){S.look=b.dataset.v;if(S.look!=='night'&&S.auto&&DARK.matches){S.auto=false;toast('Night when my phone goes dark is now off, so you can see it.')}save();render();for(const x of $('intro').querySelectorAll('[data-act=look]'))x.setAttribute('aria-pressed',x.dataset.v===S.look)},auto(){S.auto=!S.auto;save();render()},
tryIt(b){for(const x of b.parentNode.children)x.setAttribute('aria-pressed',x===b);$('tryOut').innerHTML=tried(b.dataset.v)},
introNext(){introAt(step+1,true)},introBack(){introAt(step-1,true)},introGo(b){introAt(+b.dataset.v,true)},introEnd(){$('intro').close()},introAgain:()=>intro(),
connect(){introDone();location.href='/api/connect'},
keepWord(b){const w=learn.splice(+b.dataset.v,1)[0];if(w){S.words.push({id:uid(),...w,u:Date.now()});if(save())toast(`Next time it will write ${w.say}`)}render()},
skipWord(b){learn.splice(+b.dataset.v,1);render()},
delWord(b){remove(()=>S.words,b.dataset.id,'Word removed');render()},
syncNow(){sync(true)},
demo(){addDemo();save();render(true)},
undemo(){S.entries=S.entries.filter(e=>!e.demo);S.books=S.books.filter(b=>!b.demo);save();render(true)}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)ACT[b.dataset.act]?.(b)});
document.addEventListener('submit',e=>{
  if(/^j[A-Z]/.test(e.target.id)){e.preventDefault();journalSubmit(e.target);return}
  if(e.target.id==='quick'){e.preventDefault();stopMic();const v=$('q').value.trim(),p=parse(v);
    if(!p.amt||!p.what){$('add').close();return openEntry({...p,cat:p.what?guess(p.what,p.t):''},true)}
    const x={id:uid(),...p,cat:guess(p.what,p.t),u:Date.now()};const m=x.date.slice(0,7),had=days(m);S.entries.push(x);fresh=days(m)>had;const ok=save();per='month';ym=x.date.slice(0,7);$('q').value='';$('add').close();render();if(ok)toast(`${x.what}, ${naira(x.amt)} ${x.t==='in'?'came in':'spent'}, under ${x.cat}`,'Change',()=>openEntry(x))}
  if(e.target.id==='wordForm'){e.preventDefault();const say=$('wSay').value.trim(),hear=$('wHear').value.trim();if(!say)return $('wSay').focus();
    const w=hear&&S.words.find(x=>x.hear.toLowerCase()===hear.toLowerCase());if(w){w.say=say;w.u=Date.now()}else S.words.push({id:uid(),hear,say,u:Date.now()});const ok=save();render();if(ok)toast('Learnt')}
  if(e.target.id==='noteForm'){e.preventDefault();stopMic();const k=curBook(),box=$('note'),v=box.value.trim();if(!v)return box.focus();
    learn=box.dataset.raw?changes(box.dataset.raw,v):[];k.notes.push({id:uid(),text:v,at:Date.now(),u:Date.now(),how:box.dataset.voice?'voice':'typed'});delete k.demo;if(save()){try{localStorage.removeItem(DRAFT+k.id)}catch{}render();if(!learn.length)toast('Note saved')}}});
document.addEventListener('input',e=>{const t=e.target;
  if(t.id==='name'||t.id==='iname'){S.name=t.value.trim().slice(0,40);save()}
  if(t.id==='mq'){fil.q=t.value;fil.n=40;$('mlist').innerHTML=moneyList()}
  if(t.id==='fc'){fil.cat=t.value;$('mlist').innerHTML=moneyList()}
  if(t.id==='bq'){bq=t.value;$('blist').innerHTML=bookList()}
  if(t.id==='note'){const k=curBook();try{t.value?localStorage.setItem(DRAFT+k.id,t.value):localStorage.removeItem(DRAFT+k.id)}catch{}}});
$('moreLink').innerHTML=ico.more;$('qMic').innerHTML=ico.mic;document.querySelector('.fab').innerHTML=ico.plus;DARK.addEventListener?.('change',()=>dress());
addEventListener('hashchange',()=>{learn=[];render(true)});
addEventListener('storage',e=>{if(e.key===KEY&&!document.querySelector('dialog[open]')&&!$('note')?.value){load();render()}});

/* ---------- examples ---------- */
function addDemo(){const add=(d,what,amt,cat,t='out')=>{const w=new Date();w.setDate(w.getDate()-d);if(d)w.setHours(8+(amt/50|0)%11,(amt/10|0)%60);S.entries.push({id:w.getTime().toString(36)+Math.random().toString(36).slice(2,7).padEnd(5,'0'),t,amt,what,cat,date:ago(d),demo:1})};
  for(let d=1;d<150;d+=9)add(d,'Fuel',14000+(d%4)*1500,'Fuel and power');
  for(let d=0;d<150;d+=5)add(d,'Bolt',2800+(d%7)*450,'Transport');
  for(let d=2;d<150;d+=7)add(d,'Lunch',3500+(d%5)*400,'Food');
  for(let d=4;d<150;d+=15)add(d,'Market',28000+(d%6)*2500,'Food');
  for(let d=6;d<150;d+=28){add(d,'MTN data',10000,'Data and airtime');add(d+2,'Mum',25000,'Family and giving')}
  for(let d=3;d<150;d+=30){add(d,'Salary',280000,'Salary','in');add(d+9,'Client video',90000,'Client work','in')}
  add(12,'Outliers paperback',9500,'Books and learning');add(20,'Haircut',4000,'Clothes and care');add(16,'Cinema',8500,'Fun');
  const day=864e5;S.books.push({id:uid(),title:'Outliers',author:'Malcolm Gladwell',done:true,finished:ago(10),added:Date.now()-10*day,demo:1,notes:[
    {id:uid(),how:'voice',at:Date.now()-10*day,text:'What stayed with me is that success is not only about talent. When you were born, who your people are and the chances that opened for you all matter. The hockey players born early in the year is the example I will not forget.'},
    {id:uid(),how:'typed',at:Date.now()-60000,text:'Question for myself: which chances do I have now that I am not using? The practice part only works if somebody gives you room to practise.'}]},
   {id:uid(),title:'Atomic Habits',author:'James Clear',done:false,finished:'',added:Date.now()-3*day,demo:1,notes:[{id:uid(),how:'voice',at:Date.now()-2*day,text:'Make the thing easy to start. That is why I want to log money in one line, not in a long form.'}]})}

const had=load(),none=()=>!S.entries.length&&!S.books.length&&!S.vaults.length;const newHere=!seen()&&none();if(!had&&window.claude)addDemo();
const res=new URLSearchParams(location.search).get('drive');
if(res){history.replaceState(null,'',location.pathname+location.hash);if(res==='ok'){drive={on:true,last:0,err:''};if(none())history.replaceState(null,'',location.pathname+'#home')}}
render();
if(res)toast({ok:'Google Drive connected',cancelled:'Google Drive was not connected.',noaccess:'Tick the Google Drive box on the Google page, then try again.',setup:'Google Drive is not set up on this site yet.'}[res]||'Could not connect to Google. Try again.');
if(newHere&&!res&&!drive.on)intro();
sync().then(()=>{if(newHere&&$('intro').open&&!none()&&!window.claude)$('intro').close()}); // also brings records back if the browser cleared them but the connection is still there
navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker'in navigator&&!window.claude)navigator.serviceWorker.register('sw.js').catch(()=>{});
