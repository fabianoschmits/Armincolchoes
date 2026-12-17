import {createClient} from '@supabase/supabase-js';
import {readJsonBody,sameOrigin,jsonReply,consumeRateLimit} from '../server/security.mjs';
import {normalizePhone} from '../scripts/whatsapp-order.mjs';
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export function createSellersHandler({env=process.env,createClientFn=createClient,consumeLimit=consumeRateLimit}={}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  const reply=(status,payload)=>jsonReply(res,status,payload);
  if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return reply(405,{error:{code:'VALIDATION'}});}
  if(!sameOrigin(req,{required:req.method==='POST'}))return reply(403,{error:{code:'ACCESS_DENIED'}});
  if(!env.SUPABASE_URL||!env.SUPABASE_SERVICE_ROLE_KEY)return reply(503,{error:{code:'NETWORK'}});
  try{
   const client=createClientFn(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
   if(!await consumeLimit(client,req,env,'sellers',{limit:60,windowSeconds:60}))return reply(429,{error:{code:'RATE_LIMITED'}});
   const result=await client.rpc('seller_directory_server');
   if(result.error||!Array.isArray(result.data))return reply(503,{error:{code:'NETWORK'}});
   const rows=result.data.filter(row=>uuid(row.id)&&typeof row.name==='string');
   if(req.method==='GET')return reply(200,{data:rows.map(({id,name})=>({id,name}))});
   let body;try{body=await readJsonBody(req,8192);}catch{return reply(400,{error:{code:'VALIDATION'}});}
   if(!uuid(body.seller_id)||typeof body.message!=='string'||!body.message.trim()||body.message.length>4000)return reply(400,{error:{code:'VALIDATION'}});
   const seller=rows.find(row=>row.id.toLowerCase()===body.seller_id.toLowerCase());
   if(!seller)return reply(404,{error:{code:'VALIDATION'}});
   let phone;try{phone=normalizePhone(seller.phone);}catch{return reply(503,{error:{code:'NETWORK'}});}
   return reply(200,{data:{url:'https://wa.me/'+phone+'?text='+encodeURIComponent(body.message)}});
  }catch{return reply(503,{error:{code:'NETWORK'}});}
 };
}
export default createSellersHandler();
