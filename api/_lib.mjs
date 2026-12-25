// Shared helpers. Files that start with "_" are not public on Vercel.
import {createHash,createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
export const ID=process.env.GOOGLE_CLIENT_ID,SECRET=process.env.GOOGLE_CLIENT_SECRET;
export const SCOPE='https://www.googleapis.com/auth/drive.file';
export const TOKEN_URL='https://oauth2.googleapis.com/token';
export const ready=()=>!!(ID&&SECRET);
const key=()=>createHash('sha256').update('akosile-cookie:'+SECRET).digest();
export function seal(text){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key(),iv);const d=Buffer.concat([c.update(text,'utf8'),c.final()]);return Buffer.concat([iv,c.getAuthTag(),d]).toString('base64url')}
export function open(v){try{const b=Buffer.from(v,'base64url'),d=createDecipheriv('aes-256-gcm',key(),b.subarray(0,12));d.setAuthTag(b.subarray(12,28));return d.update(b.subarray(28),undefined,'utf8')+d.final('utf8')}catch{return null}}
export const cookie=(req,n)=>{for(const p of(req.headers.cookie||'').split(';')){const i=p.indexOf('=');if(p.slice(0,i).trim()===n)return p.slice(i+1).trim()}return ''};
export const set=(n,v,age)=>`${n}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
export const LOGIN='__Host-akosile',FLOW='__Host-akosile-flow',YEAR=34560000; // 400 days, renewed each time the app opens
export const back=req=>`https://${req.headers.host}/api/callback`;
export function json(res,code,body,cookies){res.statusCode=code;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');if(cookies)res.setHeader('Set-Cookie',cookies);res.end(JSON.stringify(body))}
export function go(res,to,cookies){res.statusCode=302;res.setHeader('Location',to);res.setHeader('Cache-Control','no-store');if(cookies)res.setHeader('Set-Cookie',cookies);res.end()}
// Only Akosile's own page may call the POST routes.
export const own=req=>req.method==='POST'&&req.headers['x-akosile']==='1'&&(!req.headers.origin||req.headers.origin===`https://${req.headers.host}`);
export const ask=body=>fetch(TOKEN_URL,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:ID,client_secret:SECRET,...body})});
