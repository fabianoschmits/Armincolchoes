import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {normalizePhone,createWhatsAppOrder,buildWhatsAppMessage,formatPhoneInput} from '../scripts/whatsapp-order.mjs';
import vm from 'node:vm';
import {prepareWhatsAppOrder,renderOrderItem,whatsappHelpers} from '../scripts/whatsapp-checkout.mjs';
import {deliveryCoverageHelpers} from '../scripts/delivery-coverage.mjs';
import {buildStorefront} from '../scripts/storefront.mjs';

test('commercial phones accept Brazilian formatting and reject incomplete or unsafe destinations',()=>{
 assert.equal(normalizePhone('(51) 99999-1234'),'5551999991234');
 assert.equal(normalizePhone('+55 (51) 99999-1234'),'5551999991234');
 assert.equal(normalizePhone('51999991234'),'5551999991234');
 for(const phone of ['', '123', '00000000000','https://evil.test/51999991234','+1 222 333 4444'])assert.throws(()=>normalizePhone(phone));
});
const item={id:'wellness',name:'Wellness & Pocket',brand:'Castor',size:'Casal',width:138,length:188,price:1599,available:true};
const input={phone:'51999991234',name:'Maria',sellerName:'Fabiano Schmits',items:[{product:item,quantity:2}],payment:'card',installments:10,delivery:'ship',cep:'95800-000',city:'Venâncio Aires',address:'Rua A, 20'};
test('phone input masks progressive typing and stored international numbers without losing digits',()=>{
 for(const [value,want] of [['',''],['5','(5'],['51','(51)'],['519','(51) 9'],['51999611488','(51) 99961-1488'],['5551999611488','(51) 99961-1488'],['5137411802','(51) 3741-1802']])assert.equal(formatPhoneInput(value),want);
});
test('WhatsApp message includes products, quantities, delivery and payment agreed with seller without installment values',()=>{
 const url=new URL(createWhatsAppOrder(input));
 assert.equal(url.origin,'https://wa.me');assert.equal(url.pathname,'/5551999991234');
 const text=url.searchParams.get('text');
 for(const value of ['Olá! Fabiano Schmits\nSou Maria.','2 × Wellness & Pocket','Castor','138 × 188','R$ 1.599,00','R$ 3.198,00','parcelamento em até 10x sem juros, a confirmar com o vendedor','95800-000','Rua A, 20'])assert.ok(text.includes(value),value);
 assert.doesNotMatch(text,/R\$.*159,90|acréscimo/,'sem valor de parcela nem acrescimo');
});
test('card shows the 10x sem juros ceiling without installment values, Pix none; malformed order inputs cannot open WhatsApp',()=>{
 const text=new URL(createWhatsAppOrder({...input,installments:6,delivery:'pickup'})).searchParams.get('text');
 assert.match(text,/parcelamento em até 10x sem juros/);assert.doesNotMatch(text,/6x|acréscimo|Rua A/);
 const pix=new URL(createWhatsAppOrder({...input,payment:'pix',installments:10})).searchParams.get('text');
 assert.match(pix,/Pix/);assert.doesNotMatch(pix,/10x|sem juros|acréscimo/);
 for(const bad of [{installments:0},{installments:13},{installments:1.5},{items:[]},{items:[{product:{...item,available:false},quantity:1}]},{items:[{product:item,quantity:0}]},{payment:'other'}])assert.throws(()=>createWhatsAppOrder({...input,...bad}));
});

test('sending an order revalidates seller and catalog, skips message review and opens WhatsApp directly',async()=>{
 const button={disabled:false},result={textContent:'',innerHTML:''},cart={wellness:2};
 let sellers=[{id:'s1',phone:'5551999991234',name:'Vendedor'}],navigated=null;
 const form={isConnected:true,reportValidity:()=>true};
 const ctx=vm.createContext({$:id=>id==='#prepare-order'?button:result,readSellerDirectory:async()=>sellers,loadCatalog:async()=>[{...item,price:1700}],FormData:class{get(key){return {seller:'s1',name:'Cliente',payment:'card',installments:'12',delivery:'pickup'}[key]||'';}},createWhatsAppOrder,buildWhatsAppMessage,fetch:async()=>({ok:true,json:async()=>({data:{url:'https://wa.me/5551999991234?text='+encodeURIComponent(buildWhatsAppMessage({sellerName:'Vendedor',name:'Cliente',items:[{product:{...item,price:1700},quantity:2}],payment:'card',delivery:'pickup'}))}})}),cart,shipping:{cep:'95800000'},location:{assign(url){navigated=url;}},URL,AbortSignal,esc:x=>x});
 vm.runInContext(prepareWhatsAppOrder.toString(),ctx);await vm.runInContext('prepareWhatsAppOrder(form)',vm.createContext({...ctx,form}));
 assert.ok(navigated&&navigated.startsWith('https://wa.me/5551999991234?text='),'opens WhatsApp directly without review step');
 const text=new URL(navigated).searchParams.get('text');
 assert.match(text,/3\.400/);assert.match(text,/parcelamento em até 10x sem juros/);assert.doesNotMatch(text,/95800000/);
 assert.doesNotMatch(result.innerHTML,/Revise sua mensagem/);
 assert.deepEqual(cart,{wellness:2});assert.equal(button.disabled,false);
 sellers=[];result.innerHTML='';navigated=null;await ctx.prepareWhatsAppOrder(form);assert.equal(navigated,null);assert.equal(result.innerHTML,'');assert.match(result.textContent,/indisponível/);assert.equal(button.disabled,false);
});

test('checkout restores personal fields only from the current page memory without CEP',()=>{
 const fields=Object.fromEntries(['name','seller','delivery','city','address','payment','installments'].map(name=>[name,{value:''}]));
 const form={elements:{namedItem:name=>fields[name]}};
 const ctx=vm.createContext({document:{addEventListener(){}},applyFields(form,values){for(const [name,value] of Object.entries(values))if(form.elements.namedItem(name))form.elements.namedItem(name).value=value;}});
 vm.runInContext(whatsappHelpers,ctx);
 assert.equal(typeof ctx.rememberCheckoutForm,'function');
 fields.name.value='Maria';fields.address.value='Rua A, 20';fields.payment.value='card';
 ctx.rememberCheckoutForm(form);for(const field of Object.values(fields))field.value='';ctx.restoreCheckoutForm(form);
 assert.equal(fields.name.value,'Maria');assert.equal(fields.address.value,'Rua A, 20');assert.equal(fields.payment.value,'card');
 fields.seller.value='saved-seller';ctx.rememberCheckoutForm(form);fields.seller.value='';fields.seller.disabled=true;ctx.rememberCheckoutForm(form);fields.seller.disabled=false;ctx.restoreCheckoutForm(form);
 assert.equal(fields.seller.value,'saved-seller','loading seller options must not erase the previous choice');
 const fresh=vm.createContext({document:{addEventListener(){}},applyFields:ctx.applyFields});vm.runInContext(whatsappHelpers,fresh);
 fields.name.value='';fresh.restoreCheckoutForm(form);assert.equal(fields.name.value,'','a new page does not recover private fields');
});

test('invalid optional delivery fields expand so they can be corrected',()=>{
 const listeners=new Map(),section={open:false};
 const ctx=vm.createContext({document:{addEventListener(type,listener){listeners.set(type,listener);}}});vm.runInContext(whatsappHelpers,ctx);
 assert.equal(typeof listeners.get('invalid'),'function');listeners.get('invalid')({target:{closest:()=>section}});assert.equal(section.open,true);
});

for(const change of ['form','cart'])test('a pending WhatsApp send discards changed '+change+' data',async()=>{
 let release,navigated=null;const pending=new Promise(resolve=>release=resolve),cart={wellness:1};
 const values={seller:'s1',name:'Maria',payment:'pix',installments:'1',delivery:'pickup'};
 const button={disabled:false},result={textContent:'',innerHTML:''},form={isConnected:true,reportValidity:()=>true};
 const ctx=vm.createContext({$:id=>id==='#prepare-order'?button:result,readSellerDirectory:()=>pending,loadCatalog:async()=>[item],FormData:class{get(key){return values[key]||'';}},createWhatsAppOrder,buildWhatsAppMessage,fetch:async()=>({ok:false}),cart,location:{assign(url){navigated=url;}},URL,esc:x=>x});
 vm.runInContext(prepareWhatsAppOrder.toString(),ctx);const task=ctx.prepareWhatsAppOrder(form);
 if(change==='form')values.name='Outra pessoa';else cart.wellness=2;
 release([{id:'s1',phone:'5551999991234',name:'Vendedor'}]);await task;
 assert.equal(navigated,null,'no stale WhatsApp link is opened');assert.equal(result.innerHTML,'');assert.match(result.textContent,/mudou|alterado/i);assert.equal(button.disabled,false);
});

test('checkout shows updated copy, no CEP, no review step and full product details matching the cart',async()=>{
 const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 const generated=buildStorefront(source,{supabaseUrl:'https://abcdefghijklmnopqrst.supabase.co',supabasePublishableKey:'sb_publishable_test'});
 const fullProduct={...item,cat:'Colchões',type:'Molas ensacadas',comfort:'Intermediário',height:34,weight:130,density:'D33',color:'Branco e Bege',warranty:'12 meses',description:'Conforto avançado',features:'Pillow top duplo',materials:'Malha belga',img:'/fallback.svg'};
 const ctx=vm.createContext({subtotal:()=>3198,cart:{wellness:2},products:[fullProduct],sizes:{Casal:'138 × 188'},esc:x=>x,brl:v=>'R$ '+v.toFixed(2),icon:()=>'',img:(src,alt)=>'<img src="'+src+'" alt="'+alt+'">',cartSummary:()=>'<div>Resumo</div>'});
 const cartStart=generated.indexOf('function cartpage('),cartEnd=generated.indexOf('\nfunction checkout(',cartStart);
 const checkStart=generated.indexOf('function checkout('),checkEnd=generated.indexOf('\nfunction guideCriteria(',checkStart);
 vm.runInContext(deliveryCoverageHelpers+'\n'+renderOrderItem.toString().replace(/^export /,'')+'\n'+generated.slice(cartStart,cartEnd)+'\n'+generated.slice(checkStart,checkEnd),ctx);
 const cartHtml=vm.runInContext('cartpage()',ctx);
 const checkoutHtml=vm.runInContext('checkout()',ctx);
 assert.ok(checkoutHtml.includes('Escolha o vendedor e sua preferência de pagamento para solicitar um orçamento.'));
 assert.doesNotMatch(checkoutHtml,/Você revisará a mensagem|Revisar pedido|CEP|cep/);
 for(const detail of ['Castor','Colchões','Casal · 138 × 188 cm','Molas ensacadas','Intermediário','34 cm','130 kg por pessoa','D33','Branco e Bege','12 meses','Conforto avançado','Pillow top duplo','Malha belga']){
  assert.ok(cartHtml.includes(detail),'cart shows '+detail);
  assert.ok(checkoutHtml.includes(detail),'checkout order summary shows '+detail);
 }
 assert.match(generated,/document\.getElementById\('checkout'\)\|\|document\.activeElement\?\.matches\?\.\('input,select,textarea'\)/,'focus refresh ignores checkout and active form fields');
});

test('seller loading failure offers an inline retry that can recover without discarding the form',async()=>{
 let failed=true,applied=0;const select={value:'',innerHTML:'',disabled:false},button={disabled:true},status={textContent:'',innerHTML:''};
 const form={isConnected:true,elements:{seller:select}};
 const ctx=vm.createContext({applyStoreSettings(){applied++;},document:{addEventListener(){}},$:id=>({'#checkout':form,'#prepare-order':button,'#seller-status':status}[id]),fetch:async()=>{if(failed)throw Error('offline');return {ok:true,json:async()=>({data:[{id:'12345678-1234-1234-1234-123456789abc',name:'Ana'}]})};},arminConfig:{supabaseUrl:'https://example.test',supabasePublishableKey:'public-test'},AbortSignal,store:()=>({}),esc:x=>x});
 vm.runInContext(whatsappHelpers,ctx);await ctx.loadSellerOptions();
 assert.match(status.innerHTML,/data-retry-sellers/);assert.equal(button.disabled,true);assert.equal(applied,1,'dynamic fallback honors the current commercial phone');
 failed=false;await ctx.loadSellerOptions();assert.equal(applied,2);assert.equal(select.value,'12345678-1234-1234-1234-123456789abc');assert.equal(button.disabled,false);
});

test('a slower seller directory response cannot overwrite the latest retry',async()=>{
 const pending=[],select={value:'',innerHTML:'',disabled:false},button={disabled:true},status={textContent:'',innerHTML:''},form={isConnected:true,elements:{seller:select}};
 const ctx=vm.createContext({document:{addEventListener(){}},$:id=>({'#checkout':form,'#prepare-order':button,'#seller-status':status}[id]),fetch:()=>new Promise(resolve=>pending.push(resolve)),arminConfig:{supabaseUrl:'https://example.test',supabasePublishableKey:'public-test'},AbortSignal,store:()=>({}),esc:x=>x});
 vm.runInContext(whatsappHelpers,ctx);const first=ctx.loadSellerOptions(),second=ctx.loadSellerOptions();
 const response=name=>({ok:true,json:async()=>({data:[{id:'12345678-1234-1234-1234-123456789abc',name}]})});
 pending[1](response('Atual'));await second;pending[0](response('Antigo'));await first;
 assert.match(select.innerHTML,/Atual/);assert.doesNotMatch(select.innerHTML,/Antigo/);
});

test('a cart update in another tab invalidates the status and refreshes checkout product details',()=>{
 const listeners=new Map(),tasks=[],items={innerHTML:''},result={innerHTML:'<a>Old link</a>',textContent:'',replaceChildren(){this.innerHTML='';}},form={elements:{seller:{disabled:false}},isConnected:true};
 const cart={wellness:1},button={disabled:false};let totals=0;
 const ctx=vm.createContext({document:{addEventListener(){}},window:{addEventListener(type,fn){listeners.set(type,fn);}},queueMicrotask:fn=>tasks.push(fn),$:id=>({'#checkout':form,'#whatsapp-order-result':result,'#checkout-items':items,'#prepare-order':button}[id]),cart,products:[item],esc:x=>x,updateDeliveryTotal(){totals++;}});
 vm.runInContext(whatsappHelpers,ctx);assert.equal(typeof listeners.get('storage'),'function');
 listeners.get('storage')({key:'armin-cart'});cart.wellness=2;for(const task of tasks)task();
 assert.equal(result.innerHTML,'');assert.match(result.textContent,/atualizado|Confira/);assert.match(items.innerHTML,/2 ×.*Wellness/);assert.match(items.innerHTML,/Castor/);assert.match(items.innerHTML,/138 × 188 cm/);assert.equal(totals,1);
 delete cart.wellness;ctx.syncCheckoutCart();assert.equal(button.disabled,true);
 cart.wellness=1;ctx.syncCheckoutCart();assert.equal(button.disabled,false,'refilling the cart allows the customer to continue');
});
