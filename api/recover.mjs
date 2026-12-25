// Resets a forgotten journal password through the person's own Google account, after a day's wait.
// The spare key is sealed here but kept in the person's Drive, so neither this server nor a copy of that file is enough alone.
// This server never sees the journal or the key that opens it.
import {createHash} from 'node:crypto';
import {LOGIN,ready,cookie,open,seal,json,own,ask} from './_lib.mjs';
const WAIT=24*3600e3,read=v=>{try{return JSON.parse(open(v))}catch{return null}},mark=v=>createHash('sha256').update(v).digest('base64url');
async function who(req){ // which Google account is connected
  const refresh=open(cookie(req,LOGIN)||'');if(!refresh)return null;
  const r=await ask({grant_type:'refresh_token',refresh_token:refresh}),t=await r.json();if(!r.ok||!t.access_token)return null;
  const a=await fetch('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)',{headers:{Authorization:'Bearer '+t.access_token}});
  return a.ok?(await a.json()).user?.permissionId||null:null}
export default async function handler(req,res){
  if(!own(req))return json(res,403,{error:'forbidden'});
  if(!ready())return json(res,501,{error:'setup'});
  try{
    let s='';for await(const c of req){s+=c;if(s.length>8000)return json(res,413,{error:'big'})}
    const q=JSON.parse(s||'{}'),me=await who(req);if(!me)return json(res,401,{error:'google'});
    if(q.step==='keep'){if(typeof q.key!=='string'||!/^[\w-]{40,60}$/.test(q.key))return json(res,400,{error:'key'});return json(res,200,{box:seal(JSON.stringify({k:'spare',key:q.key,me}))})}
    const box=typeof q.box==='string'?read(q.box):null;
    if(box?.k!=='spare')return json(res,400,{error:'box'});
    if(box.me!==me)return json(res,403,{error:'account'});
    if(q.step==='ask'){const at=Date.now()+WAIT;return json(res,200,{ticket:seal(JSON.stringify({k:'ticket',box:mark(q.box),at})),at})}
    if(q.step==='open'){const t=typeof q.ticket==='string'?read(q.ticket):null;
      if(t?.k!=='ticket'||t.box!==mark(q.box))return json(res,400,{error:'ticket'});
      if(Date.now()<t.at)return json(res,425,{error:'wait',at:t.at});return json(res,200,{key:box.key})}
    return json(res,400,{error:'step'})
  }catch{return json(res,502,{error:'google'})}}
