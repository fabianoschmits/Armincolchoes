import {createClient} from '@supabase/supabase-js';
import {consumeRateLimit} from '../server/security.mjs';

// Only an image referenced by the current public revision can leave private Storage.
export function createProductImageHandler({env=process.env,createClientFn=createClient,consumeLimit=consumeRateLimit}={}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  const missing=()=>{res.statusCode=404;res.setHeader('Cache-Control','no-store');res.end();};
  if(!['GET','HEAD'].includes(req.method)){res.statusCode=405;res.setHeader('Allow','GET, HEAD');res.end();return;}
  const params=new URL(req.url,'http://localhost').searchParams;
  const id=params.get('product'),version=params.get('v'),index=Number(params.get('image'));
  if(!/^[A-Za-z0-9_-]{1,100}$/.test(id||'')||!(/^[0-9a-f-]{36}$/i.test(version||''))||!params.has('image')||!Number.isInteger(index)||index<0||index>5)return missing();
  if(!env.SUPABASE_URL||!env.SUPABASE_SERVICE_ROLE_KEY)return missing();
  try{
   const client=createClientFn(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
   // Generous per-address cap (a catalog page loads many photos, store Wi-Fi
   // shares one address); it only stops bulk scraping of private Storage.
   if(!await consumeLimit(client,req,env,'product-image',{limit:600,windowSeconds:60})){res.statusCode=429;res.setHeader('Retry-After','60');res.end();return;}
   const {data:reference,error}=await client.rpc('catalog_image_reference',{p_product_id:id,p_version:version,p_index:index});
   if(error||!reference)return missing();
   const prefix='storage://armin-drafts/'+id+'/';
   if(typeof reference!=='string'||!reference.startsWith(prefix)||!(/^[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$/i.test(reference.slice(prefix.length))))return missing();
   // Versioned URL: content is immutable per version, so a short shared cache
   // is safe; unpublishing still takes effect within 5 minutes at the edge.
   const etag='"'+version+'-'+index+'"';
   res.setHeader('Cache-Control','public, max-age=86400, s-maxage=300, stale-while-revalidate=60');
   res.setHeader('ETag',etag);
   if(req.headers?.['if-none-match']===etag){res.statusCode=304;res.end();return;}
   const image=await client.storage.from('armin-drafts').download(reference.slice('storage://armin-drafts/'.length));
   if(image.error||!image.data||image.data.size>8*1024*1024||!['image/jpeg','image/png','image/webp'].includes(image.data.type))return missing();
   res.statusCode=200;res.setHeader('Content-Type',image.data.type);
   res.end(req.method==='HEAD'?undefined:Buffer.from(await image.data.arrayBuffer()));
  }catch{return missing();}
 };
}
export default createProductImageHandler();
