import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizePhone,createWhatsAppOrder,formatPhoneInput} from '../scripts/whatsapp-order.mjs';
import vm from 'node:vm';
import {prepareWhatsAppOrder,includeDeliveryCep} from '../scripts/whatsapp-checkout.mjs';

test('commercial phones accept Brazilian formatting and reject incomplete or unsafe destinations',()=>{
 assert.equal(normalizePhone('(51) 99999-1234'),'5551999991234');
 assert.equal(normalizePhone('+55 (51) 99999-1234'),'5551999991234');
 assert.equal(normalizePhone('51999991234'),'5551999991234');
 for(const phone of ['', '123', '00000000000','https://evil.test/51999991234','+1 222 333 4444'])assert.throws(()=>normalizePhone(phone));
});
const item={id:'wellness',name:'Wellness & Pocket',brand:'Castor',size:'Casal',width:138,length:188,price:1599,available:true};
const input={phone:'51999991234',name:'Maria',items:[{product:item,quantity:2}],payment:'card',installments:12,delivery:'ship',cep:'95800-000',city:'Venâncio Aires',address:'Rua A, 20'};
test('phone input masks progressive typing and stored international numbers without losing digits',()=>{
 for(const [value,want] of [['',''],['5','(5'],['51','(51)'],['519','(51) 9'],['51999611488','(51) 99961-1488'],['5551999611488','(51) 99961-1488'],['5137411802','(51) 3741-1802']])assert.equal(formatPhoneInput(value),want);
});
test('WhatsApp message includes products, quantities, delivery and requested installments without inventing interest',()=>{
 const url=new URL(createWhatsAppOrder(input));
 assert.equal(url.origin,'https://wa.me');assert.equal(url.pathname,'/5551999991234');
 const text=url.searchParams.get('text');
 for(const value of ['Maria','2 × Wellness & Pocket','Castor','138 × 188','R$ 1.599,00','R$ 3.198,00','12x','acréscimo','95800-000','Rua A, 20'])assert.ok(text.includes(value),value);
 assert.doesNotMatch(text,/sem juros|R\$.*266/);
});
test('six installments and Pix do not carry an invented surcharge; malformed order inputs cannot open WhatsApp',()=>{
 const text=new URL(createWhatsAppOrder({...input,installments:6,delivery:'pickup'})).searchParams.get('text');
 assert.match(text,/6x/);assert.doesNotMatch(text,/acréscimo|Rua A/);
 const pix=new URL(createWhatsAppOrder({...input,payment:'pix',installments:12})).searchParams.get('text');
 assert.match(pix,/Pix/);assert.doesNotMatch(pix,/12x|acréscimo/);
 for(const bad of [{installments:0},{installments:13},{installments:1.5},{items:[]},{items:[{product:{...item,available:false},quantity:1}]},{items:[{product:item,quantity:0}]},{payment:'other'}])assert.throws(()=>createWhatsAppOrder({...input,...bad}));
});

test('preparing a message revalidates seller and catalog, keeps the cart and rejects an inactive destination',async()=>{
 const button={disabled:false},result={textContent:'',innerHTML:''},cart={wellness:2};
 let sellers=[{id:'s1',phone:'5551999991234',name:'Vendedor'}];
 const form={isConnected:true,reportValidity:()=>true};
 const ctx=vm.createContext({$:id=>id==='#prepare-order'?button:result,readSellerDirectory:async()=>sellers,loadCatalog:async()=>[{...item,price:1700}],FormData:class{get(key){return {seller:'s1',name:'Cliente',payment:'card',installments:'12',delivery:'pickup'}[key]||'';}},createWhatsAppOrder,cart,shipping:null,URL,esc:x=>x});
 vm.runInContext(prepareWhatsAppOrder.toString(),ctx);await vm.runInContext('prepareWhatsAppOrder(form)',vm.createContext({...ctx,form}));
 assert.match(result.innerHTML,/3.400/);assert.match(result.innerHTML,/12x/);assert.match(result.innerHTML,/wa.me\/5551999991234/);assert.deepEqual(cart,{wellness:2});assert.equal(button.disabled,false);
 sellers=[];result.innerHTML='';await ctx.prepareWhatsAppOrder(form);assert.equal(result.innerHTML,'');assert.match(result.textContent,/indisponível/);assert.equal(button.disabled,false);
});
test('including a different CEP clears the prepared WhatsApp link and switches the order to delivery',()=>{
 const message={innerHTML:'old link',replaceChildren(){this.innerHTML='';}},delivery={value:'pickup',dispatchEvent(){}},form={elements:{delivery,cep:{value:'11111-111'}}},status={textContent:''};
 const ctx=vm.createContext({$:id=>({'#checkout':form,'#whatsapp-order-result':message,'#shipresult':status}[id]),shipping:null,save(){},Event:class{}});
 vm.runInContext(includeDeliveryCep.toString()+";includeDeliveryCep('95800-000')",ctx);
 assert.equal(message.innerHTML,'');assert.equal(delivery.value,'ship');assert.equal(form.elements.cep.value,'95800000');assert.equal(ctx.shipping.cep,'95800000');
});
