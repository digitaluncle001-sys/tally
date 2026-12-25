// Gives the app a one-hour Drive pass. Records never pass through this server.
import {LOGIN,YEAR,ready,cookie,open,set,json,own,ask} from './_lib.mjs';
export default async function handler(req,res){
  if(!own(req))return json(res,403,{error:'forbidden'});
  if(!ready())return json(res,501,{error:'setup'});
  const c=cookie(req,LOGIN),refresh=c&&open(c);
  if(!refresh)return json(res,401,{error:c?'expired':'none'},c?[set(LOGIN,'',0)]:undefined);
  try{const r=await ask({grant_type:'refresh_token',refresh_token:refresh}),t=await r.json();
    if(r.ok&&t.access_token)return json(res,200,{token:t.access_token,ttl:t.expires_in||3600},[set(LOGIN,c,YEAR)]);
    if(t.error==='invalid_grant')return json(res,401,{error:'expired'},[set(LOGIN,'',0)]);
    return json(res,502,{error:'google'})
  }catch{return json(res,502,{error:'google'})}}
