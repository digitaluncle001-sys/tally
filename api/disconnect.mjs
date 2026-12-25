// Forgets the Google connection. The backup file stays in the person's Drive.
import {LOGIN,set,json,own} from './_lib.mjs';
export default async function handler(req,res){
  if(!own(req))return json(res,403,{error:'forbidden'});
  // The key is only dropped here, not revoked at Google, because revoking would cut off the person's other devices too.
  json(res,200,{ok:true},[set(LOGIN,'',0)])}
