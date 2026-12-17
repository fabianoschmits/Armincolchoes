import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createStaffLoginHandler} from '../api/staff-login.mjs';
import {createCatalogEventsHandler} from '../api/catalog-events.mjs';
import {createProductImageHandler} from '../api/product-image.mjs';
import {createShareProductHandler} from '../api/share-product.mjs';
import {createOgProductHandler,extractEmbeddedRaster} from '../api/og-product.mjs';
import {sameOrigin} from '../server/security.mjs';
import {ogImage} from '../scripts/seo.mjs';
import {buildStorefront} from '../scripts/storefront.mjs';

const env={SUPABASE_URL:'https://example.supabase.co',SUPABASE_PUBLISHABLE_KEY:'pub',SUPABASE_SERVICE_ROLE_KEY:'srv'};
const res=()=>({statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v;},status(c){this.statusCode=c;return this;},json(p){this.body=p;return this;},end(b){this.body=b;}});
const originHeaders={host:'loja.test',origin:'https://loja.test'};

test('sameOrigin can require Origin and rejects cross-site fetch metadata',()=>{
 assert.equal(sameOrigin({headers:{}}),true);
 assert.equal(sameOrigin({headers:{}},{required:true}),false);
 assert.equal(sameOrigin({headers:{...originHeaders,'sec-fetch-site':'cross-site'}}),false);
 assert.equal(sameOrigin({headers:originHeaders},{required:true}),true);
});

test('staff-login rate-limit identity is normalized and listUsers paginates',async()=>{
 const identities=[];const pages=[];
 const filler=Array.from({length:1000},(_,i)=>({id:'x'+i,email:'x'+i+'@t.test',user_metadata:{full_name:'Cliente '+i}}));
 const ana={id:'u1',email:'ana@armin.test',user_metadata:{full_name:'Cláudia Fischer'}};
 const handler=createStaffLoginHandler({env,
  consumeLimit:async(_c,_r,_e,_s,opts)=>{identities.push(opts.identity);return true;},
  createClientFn:()=>({
   from:()=>({select:async()=>({data:[{user_id:'u1',active:true}],error:null})}),
   auth:{admin:{listUsers:async({page})=>{pages.push(page);return{data:{users:page===1?filler:[ana]},error:null};}},
    signInWithPassword:async()=>({data:{session:{access_token:'t',refresh_token:'r'}},error:null})}})});
 const r=res();await handler({method:'POST',headers:originHeaders,body:{name:'  CLAUDIA   fischer ',password:'valid-password'}},r);
 assert.equal(r.statusCode,200);
 assert.deepEqual(identities,['claudia fischer'],'accent/space/case variants share one bucket');
 assert.deepEqual(pages,[1,2],'staff beyond first 1000 Auth users still found');
 const noOrigin=res();await handler({method:'POST',headers:{host:'loja.test'},body:{name:'Claudia Fischer',password:'valid-password'}},noOrigin);
 assert.equal(noOrigin.statusCode,403);
});

test('catalog-events requires Origin and limits per target',async()=>{
 const scopes=[];let targetAllowed=true;
 const handler=createCatalogEventsHandler({env,
  consumeLimit:async(_c,_r,_e,scope,opts)=>{scopes.push([scope,opts.identity]);return scope!=='catalog-events-target'||targetAllowed;},
  createClientFn:()=>({rpc:async()=>({data:true,error:null})})});
 const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 const body={consent:true,type:'product_view',event_id:id,product_id:'wellness'};
 let r=res();await handler({method:'POST',headers:{host:'loja.test'},body},r);
 assert.equal(r.statusCode,403,'no-origin forgery rejected');
 r=res();await handler({method:'POST',headers:originHeaders,body},r);
 assert.equal(r.statusCode,204);
 assert.deepEqual(scopes,[['catalog-events',undefined],['catalog-events-target','product_view:wellness']]);
 targetAllowed=false;r=res();await handler({method:'POST',headers:originHeaders,body},r);
 assert.equal(r.statusCode,429);
});

test('product-image is rate-limited, cached briefly and answers ETag',async()=>{
 let downloads=0;let allowed=true;
 const client={rpc:async()=>({data:'storage://armin-drafts/p1/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa.webp',error:null}),
  storage:{from:()=>({download:async()=>{downloads++;return{data:new Blob(['img'],{type:'image/webp'}),error:null};}})}};
 const handler=createProductImageHandler({env,createClientFn:()=>client,consumeLimit:async()=>allowed});
 const url='/api/product-image?product=p1&v=aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa&image=0';
 let r=res();await handler({method:'GET',url,headers:{}},r);
 assert.equal(r.statusCode,200);assert.match(r.headers['Cache-Control'],/s-maxage=300/);
 const etag=r.headers.ETag;assert.ok(etag);
 r=res();await handler({method:'GET',url,headers:{'if-none-match':etag}},r);
 assert.equal(r.statusCode,304);assert.equal(downloads,1,'ETag avoids re-download');
 allowed=false;r=res();await handler({method:'GET',url,headers:{}},r);
 assert.equal(r.statusCode,429);
});

test('share and SEO og:image are raster, never the SVG wrapper',async()=>{
 assert.equal(ogImage({id:'p1',img:'/produtos-reais/gazin/x/padrao/1/1-quarto.svg'}),
  'https://www.eletroarmincolchoes.com.br/api/og-product?id=p1');
 assert.equal(ogImage({id:'p1',img:'/produtos-reais/gazin/x.svg',images:['/produtos-reais/gazin/x.svg','https://cdn.test/foto.jpg']}),
  'https://cdn.test/foto.jpg');
 assert.equal(ogImage({id:'p1',img:'/fallback.svg'}),'https://www.eletroarmincolchoes.com.br/og-eletro-armin.png');
 const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{id:'p1',name:'Modelo',brand:'Gazin',size:'Casal',available:true,price:1999,img:'/produtos-reais/gazin/x/padrao/1/1-quarto.svg',sku:'1'}})};
 const handler=createShareProductHandler({env,createClientFn:()=>({from:()=>q})});
 const r=res();await handler({method:'GET',url:'/p/p1',headers:{}},r);
 assert.match(r.body,/og:image" content="https:\/\/www\.eletroarmincolchoes\.com\.br\/api\/og-product\?id=p1"/);
 assert.doesNotMatch(r.body,/og:image" content="[^"]*\.svg/);
});

test('og-product extracts the embedded JPEG only from own SVG paths',async()=>{
 const jpeg=Buffer.from([0xff,0xd8,0xff,0xdb,1,2,3]);
 const svg='<svg><image href="data:image/jpeg;base64,'+jpeg.toString('base64')+'"/></svg>';
 assert.deepEqual(extractEmbeddedRaster(svg).data,jpeg);
 assert.equal(extractEmbeddedRaster('<svg><rect/></svg>'),null);
 let fetched=null;
 const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{id:'p1',img:'/produtos-reais/gazin/x/1-quarto.svg'}})};
 const handler=createOgProductHandler({env,createClientFn:()=>({from:()=>q}),
  fetchFn:async(url)=>{fetched=url;return{ok:true,text:async()=>svg};}});
 const r=res();await handler({method:'GET',url:'/api/og-product?id=p1',headers:{}},r);
 assert.equal(r.statusCode,200);assert.equal(r.headers['Content-Type'],'image/jpeg');
 assert.match(r.headers['Cache-Control'],/s-maxage=86400/);
 assert.equal(fetched,'https://www.eletroarmincolchoes.com.br/produtos-reais/gazin/x/1-quarto.svg');
 const evil={select:()=>evil,eq:()=>evil,maybeSingle:async()=>({data:{id:'p1',img:'https://evil.test/x.svg'}})};
 const blocked=createOgProductHandler({env,createClientFn:()=>({from:()=>evil}),
  fetchFn:async()=>{throw Error('must not fetch foreign URL');}});
 const r2=res();await blocked({method:'GET',url:'/api/og-product?id=p1',headers:{}},r2);
 assert.equal(r2.statusCode,302);
});

test('functional storage is not read before consent in the generated storefront',async()=>{
 const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 const generated=buildStorefront(source,null);
 assert.match(generated,/function store\(k,d\)\{if\(previewMode\)return d;if\(\['cart','favs','compare'/);
 assert.match(generated,/consentAllows\('functional'\)\)\)return d;try\{/);
});

test('trailing slash, branded 404 and skip links are wired',async()=>{
 const vercel=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
 assert.equal(vercel.trailingSlash,false);
 const notFound=await readFile(new URL('../site/404.html',import.meta.url),'utf8');
 assert.match(notFound,/Página não encontrada/);assert.match(notFound,/noindex/);
 for(const page of ['index','painel']){
  const html=await readFile(new URL('../site/'+page+'.html',import.meta.url),'utf8');
  assert.match(html,/class="skip-link"/,page);
 }
 const css=await readFile(new URL('../site/style.css',import.meta.url),'utf8');
 assert.match(css,/\.skip-link:focus/);assert.match(css,/\.icon\{width:44px;height:44px\}/);
});
