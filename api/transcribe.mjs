// Turns a voice recording into words with Whisper on Groq. The sound is passed on and not kept here.
import {json,own} from './_lib.mjs';
const KEY=process.env.GROQ_API_KEY,MAX=4.2e6;
export default async function handler(req,res){
  if(req.method==='GET')return json(res,200,{on:!!KEY});
  if(!own(req))return json(res,403,{error:'forbidden'});
  if(!KEY)return json(res,501,{error:'setup'});
  try{
    const parts=[];let n=0;for await(const c of req){n+=c.length;if(n>MAX)return json(res,413,{error:'long'});parts.push(c)}
    const f=await new Response(Buffer.concat(parts),{headers:{'Content-Type':req.headers['content-type']||''}}).formData().catch(()=>null),a=f?.get('file');
    if(!a||typeof a==='string'||!/^(audio|video)\//.test(a.type)||!a.size)return json(res,400,{error:'audio'});
    const b=new FormData();b.set('file',a,'note.'+(/mp4|m4a|aac/.test(a.type)?'m4a':/ogg/.test(a.type)?'ogg':'webm'));
    b.set('model','whisper-large-v3');b.set('language','en');b.set('temperature','0');b.set('response_format','verbose_json');
    const p=String(f.get('prompt')||'').slice(0,600);if(p)b.set('prompt',p);
    const r=await fetch('https://api.groq.com/openai/v1/audio/transcriptions',{method:'POST',headers:{Authorization:'Bearer '+KEY},body:b,signal:AbortSignal.timeout(50000)});
    if(!r.ok)return json(res,r.status===429?429:502,{error:r.status===429?'busy':'speech'});
    const j=await r.json();
    // Whisper invents words over silence, so parts it doubts are left out
    const t=Array.isArray(j.segments)?j.segments.filter(s=>!(s.no_speech_prob>.6&&s.avg_logprob<-.8)).map(s=>s.text).join(''):j.text||'';
    return json(res,200,{text:t.replace(/\s+/g,' ').trim()})
  }catch{return json(res,502,{error:'speech'})}}
