// Google returns here. The long-lived key is encrypted into a cookie only this server can read.
import {FLOW,LOGIN,YEAR,SCOPE,ready,cookie,open,seal,set,go,back,ask} from './_lib.mjs';
export default async function handler(req,res){
  const end=(r,c=[])=>go(res,`/?drive=${r}#more`,[set(FLOW,'',0),...c]);
  if(!ready())return end('setup');
  const q=new URL(req.url,'https://x').searchParams;let flow=null;try{flow=JSON.parse(open(cookie(req,FLOW)))}catch{}
  if(q.get('error'))return end('cancelled');
  if(!flow||!q.get('code')||q.get('state')!==flow.state)return end('failed');
  try{const r=await ask({grant_type:'authorization_code',code:q.get('code'),redirect_uri:back(req),code_verifier:flow.verifier}),t=await r.json();
    if(!r.ok||!t.refresh_token)return end('failed');
    if(!(t.scope||'').split(' ').includes(SCOPE))return end('noaccess');
    return end('ok',[set(LOGIN,seal(t.refresh_token),YEAR)])
  }catch{return end('failed')}}
