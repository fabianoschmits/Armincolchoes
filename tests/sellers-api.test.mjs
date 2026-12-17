import test from 'node:test';
import assert from 'node:assert/strict';
import {createSellersHandler} from '../api/sellers.mjs';
const seller={id:'11111111-1111-4111-8111-111111111111',name:'Vendedora',phone:'51999991234'};
const handler=createSellersHandler({env:{SUPABASE_URL:'https://x.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'k'},createClientFn:()=>({rpc:async()=>({data:[seller],error:null})}),consumeLimit:async()=>true});
async function run(method,body){
 const res={headers:{},setHeader(k,v){this.headers[k]=v;},end(b){this.body=b;}};
 await handler({method,headers:{host:'loja.test',origin:'https://loja.test'},body},res);
 return {status:res.statusCode,json:JSON.parse(res.body)};
}
test('GET vendedores sem telefone',async()=>{
 const r=await run('GET');assert.equal(r.status,200);
 assert.deepEqual(r.json.data,[{id:seller.id,name:'Vendedora'}]);
 assert.doesNotMatch(JSON.stringify(r.json),/99999/);
});
test('POST monta wa.me no servidor e valida',async()=>{
 const ok=await run('POST',{seller_id:seller.id,message:'Olá'});
 assert.equal(ok.status,200);assert.match(ok.json.data.url,/^https:\/\/wa\.me\/5551999991234/);
 assert.equal((await run('POST',{seller_id:'x',message:'Olá'})).status,400);
 assert.equal((await run('POST',{seller_id:'22222222-2222-4222-8222-222222222222',message:'Olá'})).status,404);
});
