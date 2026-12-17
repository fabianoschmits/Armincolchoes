import {createClient} from '@supabase/supabase-js';

// Raster og:image for product shares. Catalog photos are SVG wrappers around
// an embedded JPEG (data:image/jpeg;base64,...), which WhatsApp/Facebook do
// not render as og:image. This endpoint resolves the product's current public
// photo, and when it is one of our own SVG wrappers, extracts and serves the
// embedded raster. Anything else falls back to the store OG image redirect.
const origin='https://www.eletroarmincolchoes.com.br';
const ownSvg=/^\/(?:produtos-reais\/[a-z0-9/_-]+|catalogo\/[A-Za-z0-9_-]+)\.svg$/i;

export function extractEmbeddedRaster(svg){
 if(typeof svg!=='string'||svg.length>6*1024*1024)return null;
 const match=/data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)/.exec(svg);
 if(!match)return null;
 const data=Buffer.from(match[2],'base64');
 if(!data.length||data.length>4*1024*1024)return null;
 return {type:'image/'+match[1],data};
}

export function createOgProductHandler({env=process.env,createClientFn=createClient,fetchFn=fetch}={}){
 return async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  const fallback=()=>{res.statusCode=302;res.setHeader('Location',origin+'/og-eletro-armin.png');res.setHeader('Cache-Control','public, max-age=0, s-maxage=60');res.end();};
  if(!['GET','HEAD'].includes(req.method)){res.statusCode=405;res.setHeader('Allow','GET, HEAD');res.end();return;}
  const url=new URL(req.url,'http://localhost');
  const id=req.query?.id||url.searchParams.get('id');
  if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(id)||!env.SUPABASE_URL||!env.SUPABASE_PUBLISHABLE_KEY)return fallback();
  try{
   const client=createClientFn(env.SUPABASE_URL,env.SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
   const result=await client.from('catalog_showcase').select('id,img').eq('id',id).maybeSingle();
   const img=result.data?.img;
   if(result.error||typeof img!=='string'||!ownSvg.test(img))return fallback();
   // Only our own static path on the canonical origin is ever fetched.
   const response=await fetchFn(origin+img,{signal:AbortSignal.timeout(10000),headers:{accept:'image/svg+xml'}});
   if(!response.ok)return fallback();
   const raster=extractEmbeddedRaster(await response.text());
   if(!raster)return fallback();
   res.statusCode=200;
   res.setHeader('Content-Type',raster.type);
   res.setHeader('Cache-Control','public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
   res.end(req.method==='HEAD'?undefined:raster.data);
  }catch{return fallback();}
 };
}
export default createOgProductHandler();
