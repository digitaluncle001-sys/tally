// Sends the person to Google to approve access to files Akosile creates.
import {createHash,randomBytes} from 'node:crypto';
import {ID,SCOPE,FLOW,ready,seal,set,go,back} from './_lib.mjs';
export default function handler(req,res){
  if(!ready())return go(res,'/?drive=setup#more');
  const state=randomBytes(24).toString('base64url'),verifier=randomBytes(48).toString('base64url');
  const q=new URLSearchParams({client_id:ID,redirect_uri:back(req),response_type:'code',scope:SCOPE,access_type:'offline',prompt:'select_account consent',state,
    code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'});
  go(res,'https://accounts.google.com/o/oauth2/v2/auth?'+q,set(FLOW,seal(JSON.stringify({state,verifier})),600))}
