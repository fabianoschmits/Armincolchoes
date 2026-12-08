import test from 'node:test';import assert from 'node:assert/strict';
import {createShareProductHandler} from '../api/share-product.mjs';
import {createCatalogEventsHandler} from '../api/catalog-events.mjs';
import {consumeRateLimit} from '../server/security.mjs';
const env={SUPABASE_URL:'https://example.supabase.co',SUPABASE_PUBLISHABLE_KEY:'public',SUPABASE_SERVICE_ROLE_KEY:'server-key'};
const id='12345678-1234-4234-8234-123456789abc';
function response(){return{statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v;},end(body){this.body=body;}};}
test('sharing reads only the public view, escapes metadata, and never reveals an unavailable price',async()=>{
 let available=true;const reads=[];
 const handler=createShareProductHandler({env,createClientFn:(_url,key)=>{assert.equal(key,'public');return{from(table){reads.push(table);const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{id,name:'Modelo <script>',brand:'Marca "A"',size:'Casal',available,price:1999,img:'/fallback.svg'}})};return q;}};}});
 let res=response();await handler({method:'GET',url:'/p/'+id},res);
 assert.equal(res.statusCode,200);assert.match(res.body,/og:title/);assert.match(res.body,/Modelo &lt;script&gt;/);assert.doesNotMatch(res.body,/<script>/);assert.match(res.body,/1\.999,00/);assert.match(res.body,/#\/produto\//);
 available=false;res=response();await handler({method:'GET',url:'/p/'+id},res);assert.equal(res.statusCode,200);assert.doesNotMatch(res.body,/1\.999|1999/);assert.deepEqual(reads,['catalog_showcase','catalog_showcase']);
});
test('private or invalid share links have no metadata or image disclosure',async()=>{
 let reads=0;const q={select:()=>q,eq:()=>q,maybeSingle:async()=>{reads++;return{data:null};}};
 const handler=createShareProductHandler({env,createClientFn:()=>({from:()=>q})});
 for(const url of ['/p/private-id','/api/share-product?id=%3Cscript%3E']){const res=response();await handler({method:'GET',url},res);assert.equal(res.statusCode,404);assert.doesNotMatch(res.body,/og:image|og:title/);}
 assert.equal(reads,1);
});
test('interest events require opt-in, reject personal fields and fail closed under persistent throttling',async()=>{
 const written=[];let allowed=true;const handler=createCatalogEventsHandler({env,consumeLimit:async()=>allowed,createClientFn:()=>({rpc:async(name,args)=>{written.push({name,args});return{data:true};}})});
 const call=async(body,headers={})=>{const res=response();await handler({method:'POST',headers:{host:'shop.test',origin:'https://shop.test',...headers},body},res);return res;};
 const event={consent:true,type:'product_view',event_id:id,product_id:'wellness'};
 assert.equal((await call({...event,consent:false})).statusCode,204);assert.equal(written.length,0);
 assert.equal((await call(event,{dnt:'1'})).statusCode,204);assert.equal(written.length,0);
 assert.equal((await call({...event,email:'person@example.test'})).statusCode,400);assert.equal(written.length,0);
 assert.equal((await call(event)).statusCode,204);assert.equal(written[0].name,'record_catalog_event');assert.deepEqual(written[0].args.p_event,{type:'product_view',event_id:id,product_id:'wellness'});
 allowed=false;assert.equal((await call({...event,event_id:'22345678-1234-4234-8234-123456789abc'})).statusCode,429);assert.equal(written.length,1);
});
test('rate buckets remain shared between invocations without storing addresses or account names',async()=>{
 const calls=[],counts=new Map();const client={rpc:async(name,args)=>{calls.push({name,args});const n=(counts.get(args.p_bucket)||0)+1;counts.set(args.p_bucket,n);return{data:n<=args.p_limit};}};
 const req={headers:{'x-vercel-forwarded-for':'192.0.2.5'}};
 assert.equal(await consumeRateLimit(client,req,env,'staff-login',{limit:1,identity:'seller@example.test'}),true);
 assert.equal(await consumeRateLimit(client,req,env,'staff-login',{limit:1,identity:'seller@example.test'}),false);
 assert.doesNotMatch(JSON.stringify(calls),/192\.0\.2\.5|seller@example/);
 await assert.rejects(()=>consumeRateLimit({rpc:async()=>({error:{code:'offline'}})},req,env,'staff-login'));
});
