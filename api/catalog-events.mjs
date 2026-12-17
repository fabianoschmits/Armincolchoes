import {createClient} from '@supabase/supabase-js';
import {readJsonBody,sameOrigin,jsonReply,consumeRateLimit} from '../server/security.mjs';
const productTypes=new Set(['product_view','favorite_add','selection_add','product_share']);
const types=new Set([...productTypes,'whatsapp_contact','collection_view','page_view','search']);
const pages=new Set(['inicio','catalogo','produto','colecao','marcas','guia','cuidados','favoritos','comparar','carrinho','checkout','ajuda','pedidos','sobre','busca']);
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export function createCatalogEventsHandler({env=process.env,createClientFn=createClient,consumeLimit=consumeRateLimit}={}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  const reply=(status,error)=>jsonReply(res,status,error?{error:{code:error}}:{});
  if(req.method!=='POST'){res.setHeader('Allow','POST');return reply(405,'VALIDATION');}
  if(!sameOrigin(req,{required:true}))return reply(403,'ACCESS_DENIED');
  let data;try{data=await readJsonBody(req);}catch{return reply(400,'VALIDATION');}
  if(data.consent!==true||req.headers.dnt==='1'||req.headers['sec-gpc']==='1')return reply(204);
  if(!types.has(data.type)||!uuid(data.event_id)||Object.keys(data).some(key=>!['consent','type','event_id','product_id','seller_id','collection_token','page'].includes(key)))return reply(400,'VALIDATION');
  if(productTypes.has(data.type)&&!(typeof data.product_id==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(data.product_id)))return reply(400,'VALIDATION');
  if(data.type==='whatsapp_contact'&&!uuid(data.seller_id)||data.type==='collection_view'&&!uuid(data.collection_token))return reply(400,'VALIDATION');
  if((data.type==='page_view'||data.type==='search')&&!pages.has(data.page))return reply(400,'VALIDATION');
  if(!env.SUPABASE_URL||!env.SUPABASE_SERVICE_ROLE_KEY)return reply(503,'NETWORK');
  const event={type:data.type,event_id:data.event_id,...(productTypes.has(data.type)?{product_id:data.product_id}:{}),...(data.type==='whatsapp_contact'?{seller_id:data.seller_id}:{}),...(data.type==='collection_view'?{collection_token:data.collection_token}:{}),...((data.type==='page_view'||data.type==='search')?{page:data.page}:{})};
  try{
   const client=createClientFn(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
   if(!await consumeLimit(client,req,env,'catalog-events',{limit:60,windowSeconds:60}))return reply(429,'RATE_LIMITED');
   // Anti-forgery: one address cannot inflate a single product/seller/page.
   // The client itself dedupes to 1/min per target, so 15/min is generous.
   const target=data.product_id||data.seller_id||data.collection_token||data.page||'';
   if(!await consumeLimit(client,req,env,'catalog-events-target',{limit:15,windowSeconds:60,identity:data.type+':'+target}))return reply(429,'RATE_LIMITED');
   const result=await client.rpc('record_catalog_event',{p_event:event});
   if(result.error)return reply(result.error.code==='22023'?400:503,result.error.code==='22023'?'VALIDATION':'NETWORK');
   return reply(204);
  }catch{return reply(503,'NETWORK');}
 };
}
export default createCatalogEventsHandler();
