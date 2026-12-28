import {createHmac} from 'node:crypto';

export async function readJsonBody(req,maximum=4096){
 let text='';
 if(req.body&&typeof req.body==='object'&&!Array.isArray(req.body)){
  if(Buffer.byteLength(JSON.stringify(req.body))>maximum)throw Error('body');
  return req.body;
 }
 if(typeof req.body==='string')text=req.body;
 else for await(const chunk of req){text+=chunk.toString();if(Buffer.byteLength(text)>maximum)throw Error('body');}
 if(Buffer.byteLength(text)>maximum)throw Error('body');
 const body=JSON.parse(text);if(!body||typeof body!=='object'||Array.isArray(body))throw Error('body');return body;
}
export function sameOrigin(req,{required=false}={}){
 // Browsers always send Origin on POST fetch; requiring it on mutations stops
 // naive cross-site/no-origin scripts (rate limits remain the real throttle).
 const fetchSite=req.headers['sec-fetch-site'];
 if(fetchSite&&!['same-origin','same-site','none'].includes(fetchSite))return false;
 if(!req.headers.origin)return !required;
 try{return new URL(req.headers.origin).host===req.headers.host;}catch{return false;}
}
export function jsonReply(res,status,payload){
 res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');
 res.end(status===204?undefined:JSON.stringify(payload));
}
// Buckets expire in PostgreSQL; only a keyed digest, never the address or login,
// leaves this process. No process-local counters that disappear between invocations.
export async function consumeRateLimit(client,req,env,scope,{limit=60,windowSeconds=60,identity}={}){
 const secret=env.ARMIN_RATE_LIMIT_SECRET||env.SUPABASE_SERVICE_ROLE_KEY;
 if(!secret)throw Error('rate-config');
 const address=String(req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();
 const period=Math.floor(Date.now()/(windowSeconds*1000));
 const hash=value=>createHmac('sha256',secret).update(scope+':'+period+':'+value).digest('hex');
 const buckets=[scope+':address:'+hash(address),...(identity?[scope+':identity:'+hash(identity)]:[])];
 for(const bucket of buckets){
  const result=await client.rpc('consume_catalog_rate_limit',{p_bucket:bucket,p_limit:limit,p_window_seconds:windowSeconds});
  if(result.error)throw Error('rate-unavailable');
  if(result.data!==true)return false;
 }
 return true;
}
// Single keyed bucket for one value (for example identical content), without
// also counting the address bucket.
export async function consumeBucketLimit(client,env,scope,value,{limit=1,windowSeconds=86400}={}){
 const secret=env.ARMIN_RATE_LIMIT_SECRET||env.SUPABASE_SERVICE_ROLE_KEY;
 if(!secret)throw Error('rate-config');
 const period=Math.floor(Date.now()/(windowSeconds*1000));
 const hash=createHmac('sha256',secret).update(scope+':'+period+':'+value).digest('hex');
 const result=await client.rpc('consume_catalog_rate_limit',{p_bucket:scope+':value:'+hash,p_limit:limit,p_window_seconds:windowSeconds});
 if(result.error)throw Error('rate-unavailable');
 return result.data===true;
}
export function requestAddress(req){
 return String(req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();
}
