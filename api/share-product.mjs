import {createClient} from '@supabase/supabase-js';

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const origin='https://www.eletroarmincolchoes.com.br';
// WhatsApp/Facebook do not render SVG og:image. Product photos are SVG
// wrappers around a JPEG, so route those through /api/og-product, which
// extracts and serves the embedded raster. Only raster URLs pass directly.
function publicImage(value,id){
 if(typeof value!=='string')return origin+'/og-eletro-armin.png';
 if(/^\/api\/product-image\?product=[A-Za-z0-9_-]{1,100}&v=[0-9a-f-]{36}&image=[0-5]$/i.test(value))return origin+value;
 if(/^\/(?:produtos-reais\/[a-z0-9/_-]+|catalogo\/[A-Za-z0-9_-]+)\.svg$/i.test(value))return origin+'/api/og-product?id='+encodeURIComponent(id);
 try{const url=new URL(value);if(url.protocol==='https:'&&!url.username&&!url.password&&/\.(?:jpe?g|png|webp)$/i.test(url.pathname)&&!/\/storage\/v1\/object\/(?:sign|authenticated)\//i.test(url.pathname))return url.href;}catch{}
 return origin+'/og-eletro-armin.png';
}
export function createShareProductHandler({env=process.env,createClientFn=createClient}={}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'none'; img-src https:; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  const missing=()=>{res.statusCode=404;res.setHeader('Content-Type','text/html; charset=utf-8');res.end(req.method==='HEAD'?undefined:'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>Produto indisponível | Eletro Armin</title><p>Este anúncio não está disponível.</p><a href="/#/catalogo">Explorar o catálogo</a></html>');};
  if(!['GET','HEAD'].includes(req.method)){res.statusCode=405;res.setHeader('Allow','GET, HEAD');res.end();return;}
  const url=new URL(req.url,'http://localhost');
  const id=req.query?.id||url.searchParams.get('id')||url.pathname.match(/^\/p\/([A-Za-z0-9_-]{1,100})\/?$/)?.[1];
  if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(id)||!env.SUPABASE_URL||!env.SUPABASE_PUBLISHABLE_KEY)return missing();
  try{
   const client=createClientFn(env.SUPABASE_URL,env.SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
   const result=await client.from('catalog_showcase').select('id,name,brand,size,available,price,img,sku').eq('id',id).maybeSingle();
   const p=result.data;if(result.error||!p)return missing();
   const title=[p.name,p.brand,p.size].filter(Boolean).join(' · ');
   const price=p.available===true?(Number.isFinite(Number(p.price))&&Number(p.price)>1?Number(p.price).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'Consultar preço'):null;
   const description=price?price+' · Solicite um orçamento com um vendedor da Eletro Armin.':'Consulte as características e a disponibilidade com a Eletro Armin.';
   const slug=[p.brand,p.name,p.size,p.sku||p.id].filter(Boolean).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');const canonical=origin+'/produto/'+slug,target=origin+'/#/produto/'+encodeURIComponent(id),image=publicImage(p.img,id);
   const html='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(title)+' | Eletro Armin</title><meta name="description" content="'+escape(description)+'"><meta property="og:type" content="product"><meta property="og:site_name" content="Eletro Armin"><meta property="og:locale" content="pt_BR"><meta property="og:title" content="'+escape(title)+'"><meta property="og:description" content="'+escape(description)+'"><meta property="og:url" content="'+escape(canonical)+'"><meta property="og:image" content="'+escape(image)+'"><meta property="og:image:alt" content="'+escape(title)+'"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="'+escape(image)+'"><link rel="canonical" href="'+escape(canonical)+'"><meta http-equiv="refresh" content="0;url='+escape(target)+'"></head><body><main><h1>'+escape(title)+'</h1><p>'+escape(description)+'</p><a href="'+escape(target)+'">Ver produto na Eletro Armin</a></main></body></html>';
   res.statusCode=200;res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','public, max-age=0, s-maxage=60, stale-while-revalidate=300');res.end(req.method==='HEAD'?undefined:html);
  }catch{return missing();}
 };
}
export default createShareProductHandler();
