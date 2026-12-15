import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFile} from 'node:fs/promises';
import {buildStorefront} from '../scripts/storefront.mjs';
import {updateDeliveryTotal,cartHasConsultPrice,cartTotalLabel} from '../scripts/optional-delivery.mjs';
import {renderOrderItem} from '../scripts/whatsapp-checkout.mjs';
import {deliveryCoverageMarkup} from '../scripts/delivery-coverage.mjs';
test('cart previous price matches the selected quantity',()=>{
 const ctx=vm.createContext({products:[{id:'p',name:'Colchão',price:100,old:150}],esc:x=>String(x??''),brl:x=>'R$ '+x});
 vm.runInContext(renderOrderItem.toString(),ctx);
 const html=ctx.renderOrderItem('p',2,true);
 assert.match(html,/<span class="old">R\$ 300<\/span>/);
 assert.match(html,/<strong>R\$ 200<\/strong>/);
});
test('checkout removes CEP fields while keeping optional address collapsed and no installment selector',async()=>{
 const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 const s=buildStorefront(source,{supabaseUrl:'https://abcdefghijklmnopqrst.supabase.co',supabasePublishableKey:'sb_publishable_test'});
 const checkout=s.slice(s.indexOf('function checkout()'),s.indexOf('function guideCriteria('));
 const ctx=vm.createContext({subtotal:()=>100,cart:{p:1},products:[{id:'p',name:'Teste',brand:'Inducol',cat:'Colchões',type:'Espuma',size:'Casal',comfort:'Firme',height:25,weight:120,price:100}],shipping:null,esc:x=>x,brl:x=>'R$ '+x,icon:()=>''});
 ctx.deliveryCoverageMarkup=deliveryCoverageMarkup;
 vm.runInContext(renderOrderItem.toString().replace(/^export /,'')+checkout,ctx);const html=vm.runInContext('checkout()',ctx);
 assert.doesNotMatch(html,/delivery-estimate|estimate-cep|id="ship"/,'checkout has no CEP estimator');
 assert.match(html,/<details id="address"[^>]*hidden><summary>/,'optional address fields can be collapsed');
 assert.doesNotMatch(html,/order-installments|name="installments"/,'no installment selector: conditions agreed with seller');
 assert.equal((html.match(/name="cep"/g)||[]).length,0,'checkout has no CEP field');
 for(const name of ['detail','cartpage']){const start=s.indexOf('function '+name+'('),end=s.indexOf('\nfunction ',start+1);assert.equal(s.slice(start,end).includes('id="ship"'),false,name+' has no delivery calculator');}
});
test('delivery without a quote adds no automatic charge; pickup ignores previous quotes',()=>{
 const total={innerHTML:''},delivery={value:'ship'},ctx=vm.createContext({$:id=>id==='#checkouttotal'?total:delivery,shipping:null,subtotal:()=>100,cart:{p:1},products:[{id:'p',price:100}],brl:x=>'R$ '+x});
 vm.runInContext(cartHasConsultPrice.toString()+cartTotalLabel.toString()+updateDeliveryTotal.toString()+';updateDeliveryTotal()',ctx);
 assert.match(total.innerHTML,/Consulte o vendedor/);assert.match(total.innerHTML,/R\$ 100/);assert.doesNotMatch(total.innerHTML,/179/);
 ctx.shipping={cost:29};vm.runInContext('updateDeliveryTotal()',ctx);assert.match(total.innerHTML,/R\$ 100/);assert.doesNotMatch(total.innerHTML,/R\$ 129/);
 delivery.value='pickup';vm.runInContext('updateDeliveryTotal()',ctx);assert.match(total.innerHTML,/Retirada na loja/);assert.match(total.innerHTML,/R\$ 100/);
});

test('delivery coverage is optional and closes when switching back to pickup',()=>{
 const total={innerHTML:''},delivery={value:'ship'},coverage={hidden:true,open:false};
 const nodes={'#checkouttotal':total,'#delivery':delivery,'#delivery-coverage':coverage};
 const ctx=vm.createContext({$:id=>nodes[id]||null,shipping:{cost:60},subtotal:()=>100,cart:{p:1},products:[{id:'p',price:100}],brl:x=>'R$ '+x});
 vm.runInContext(cartHasConsultPrice.toString()+cartTotalLabel.toString()+updateDeliveryTotal.toString()+';updateDeliveryTotal()',ctx);
 assert.equal(coverage.hidden,false);assert.equal(coverage.open,false);
 coverage.open=true;delivery.value='pickup';vm.runInContext('updateDeliveryTotal()',ctx);
 assert.equal(coverage.hidden,true);assert.equal(coverage.open,false);
 delivery.value='ship';vm.runInContext('updateDeliveryTotal()',ctx);
 assert.equal(coverage.hidden,false);assert.equal(coverage.open,false);
 assert.match(total.innerHTML,/Consulte o vendedor/);assert.match(total.innerHTML,/R\$ 100/);assert.doesNotMatch(total.innerHTML,/R\$ 160/);
});

test('pickup disables delivery fields and delivery opens their collapsible section',async()=>{
 const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 const generated=buildStorefront(source,{supabaseUrl:'https://abcdefghijklmnopqrst.supabase.co',supabasePublishableKey:'sb_publishable_test'});
 const start=generated.indexOf("document.addEventListener('change',e=>{let el=e.target;");
 const code=generated.slice(start,generated.indexOf('\n',start));
 const inputs=[{required:true,disabled:false}],address={hidden:false,open:false,querySelectorAll:()=>inputs};let listener;
 vm.runInNewContext(code,{document:{addEventListener(type,fn){listener=fn;}},$:()=>address,updateDeliveryTotal(){}});
 listener({target:{id:'delivery',value:'pickup',dataset:{}}});assert.equal(inputs[0].disabled,true);assert.equal(address.hidden,true);
 listener({target:{id:'delivery',value:'ship',dataset:{}}});assert.equal(inputs[0].disabled,false);assert.equal(inputs[0].required,false);assert.equal(address.open,true);assert.equal(address.hidden,false);
});
