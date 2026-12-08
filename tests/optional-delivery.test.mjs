import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFile} from 'node:fs/promises';
import {buildStorefront} from '../scripts/storefront.mjs';
import {optionalDeliveryMarkup,updateDeliveryTotal} from '../scripts/optional-delivery.mjs';
test('delivery calculator appears only in checkout, collapsed and separate from the order form',async()=>{
 const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 const s=buildStorefront(source,{supabaseUrl:'https://abcdefghijklmnopqrst.supabase.co',supabasePublishableKey:'sb_publishable_test'});
 const checkout=s.slice(s.indexOf('function checkout()'),s.indexOf('function guideCriteria('));
 const ctx=vm.createContext({subtotal:()=>100,cart:{p:1},products:[{id:'p',name:'Teste'}],shipping:null,esc:x=>x,brl:x=>'R$ '+x,icon:()=>''});
 vm.runInContext(optionalDeliveryMarkup.toString()+checkout,ctx);const html=vm.runInContext('checkout()',ctx);
 assert.match(html,/<details class="delivery-estimate">/,'calculator starts collapsed');
 assert.ok(html.indexOf('id="ship"')>html.indexOf('</form>'),'calculator is outside the order form');
 for(const name of ['detail','cartpage']){const start=s.indexOf('function '+name+'('),end=s.indexOf('\nfunction ',start+1);assert.equal(s.slice(start,end).includes('id="ship"'),false,name+' has no delivery calculator');}
});
test('delivery without a quote adds no automatic charge; pickup ignores previous quotes',()=>{
 const total={innerHTML:''},delivery={value:'ship'},ctx=vm.createContext({$:id=>id==='#checkouttotal'?total:delivery,shipping:null,subtotal:()=>100,brl:x=>'R$ '+x});
 vm.runInContext(updateDeliveryTotal.toString()+';updateDeliveryTotal()',ctx);
 assert.match(total.innerHTML,/A combinar/);assert.match(total.innerHTML,/R\$ 100/);assert.doesNotMatch(total.innerHTML,/179/);
 ctx.shipping={cost:29};vm.runInContext('updateDeliveryTotal()',ctx);assert.match(total.innerHTML,/R\$ 100/);assert.doesNotMatch(total.innerHTML,/R\$ 129/);
 delivery.value='pickup';vm.runInContext('updateDeliveryTotal()',ctx);assert.match(total.innerHTML,/Retirada na loja/);assert.match(total.innerHTML,/R\$ 100/);
});
