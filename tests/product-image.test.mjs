import test from 'node:test';
import assert from 'node:assert/strict';
import {createProductImageHandler} from '../api/product-image.mjs';

test('private photos are served only from the current reviewed publication version',async()=>{
 let row={id:'p1',status:'published',is_demo:false,deleted_at:null,published_snapshot:{version:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',images:['storage://armin-drafts/p1/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa.webp']}};
 let downloads=0;
 const client={async rpc(name,args){assert.equal(name,'catalog_image_reference');return {data:row.deleted_at||row.status!=='published'||row.published_snapshot.version!==args.p_version?null:row.published_snapshot.images[args.p_index]};},storage:{from:()=>({async download(){downloads++;return {data:new Blob(['image'],{type:'image/webp'})};}})}};
 const handler=createProductImageHandler({consumeLimit:async()=>true,env:{SUPABASE_URL:'https://example.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'server-only'},createClientFn:()=>client});
 async function request(version){const res={headers:{},setHeader(k,v){this.headers[k]=v;},end(data){this.data=data;}};await handler({method:'GET',url:'/api/product-image?product=p1&v='+version+'&image=0'},res);return res;}
 const published=await request('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa');assert.equal(published.statusCode,200);assert.match(published.headers['Cache-Control'],/s-maxage=300/,'versioned image gets a short shared cache');assert.ok(published.headers.ETag);assert.equal(downloads,1);
 assert.equal((await request('bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb')).statusCode,404);
 row={...row,status:'draft'};assert.equal((await request('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa')).statusCode,404);
 row={...row,status:'published',deleted_at:'2026-12-07'};assert.equal((await request('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa')).statusCode,404);assert.equal(downloads,1);
});
