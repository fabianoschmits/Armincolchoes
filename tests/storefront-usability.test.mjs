import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFile} from 'node:fs/promises';
import {buildStorefront} from '../scripts/storefront.mjs';
import {storefrontUsabilityHtml} from '../scripts/storefront-usability.mjs';

const config={supabaseUrl:'https://abcdefghijklmnopqrst.supabase.co',supabasePublishableKey:'sb_publishable_test'};
const generated=async()=>buildStorefront(await readFile(new URL('../site/app.js',import.meta.url),'utf8'),config);
test('cart input cannot retain malformed quantities or exceed the WhatsApp quantity limit',async()=>{
 const source=await generated(),start=source.indexOf('function cleanCart()'),end=source.indexOf('function icon(',start);
 const saved=[],ctx=vm.createContext({cart:{a:150,b:'2',c:-1,d:1.5,missing:3},products:[{id:'a',available:true},{id:'b',available:true},{id:'c',available:true},{id:'d',available:true}],save:(...args)=>saved.push(args)});
 vm.runInContext(source.slice(start,end),ctx);
 assert.equal(JSON.stringify(ctx.cart),'{"a":99,"b":2}');
});
test('adding at the quantity limit keeps the cart valid and tells the customer what to do',async()=>{
 const source=await generated(),start=source.indexOf('function add(id)'),end=source.indexOf('function card(',start),messages=[];
 const ctx=vm.createContext({cart:{a:99},products:[{id:'a',available:true}],save(){},count(){},toast:message=>messages.push(message)});
 vm.runInContext(source.slice(start,end),ctx);ctx.add('a');assert.equal(ctx.cart.a,99);assert.match(messages.join(' '),/99/);
});
test('catalog includes staff-managed categories and technologies in filter options',async()=>{
 const source=await generated(),start=source.indexOf('function catalog(q)'),end=source.indexOf('function detail(',start);
 const ctx=vm.createContext({products:[{name:'Base',brand:'Marca',type:'Híbrido',size:'Casal',cat:'Bases',comfort:'Extra firme',available:true,price:100}],publicBrands:[{name:'Marca'}],publicCategories:['Bases'],publicText:x=>x,normalize:x=>String(x),sizes:{Casal:'138 × 188'},bread:()=>'',options:arr=>arr.join('|'),esc:x=>x??'',enc:encodeURIComponent,icon:()=>'',grid:()=>''});
 vm.runInContext(source.slice(start,end),ctx);const html=ctx.catalog(new URLSearchParams());assert.match(html,/Híbrido/);assert.match(html,/Bases/);assert.match(html,/Extra firme/);
});
test('custom technology and comfort filter values decode public display fields before option escaping',async()=>{
 const source=await generated(),start=source.indexOf('function catalog(q)'),end=source.indexOf('function detail(',start),optionsStart=source.indexOf('function options('),optionsEnd=source.indexOf('\nfunction normalize(',optionsStart);
 const publicText=value=>String(value).replaceAll('&amp;','&');
 const ctx=vm.createContext({products:[{name:'Modelo',brand:'Marca',type:'Molas &amp; espuma',size:'Casal',cat:'Colchões',comfort:'Firme &amp; macio',available:true,price:100}],publicBrands:[{name:'Marca'}],publicCategories:['Colchões'],publicText,normalize:x=>String(x),sizes:{Casal:'138 × 188'},bread:()=>'',esc:x=>String(x??'').replaceAll('&','&amp;').replaceAll('"','&quot;'),enc:encodeURIComponent,icon:()=>'',grid:()=>''});
 vm.runInContext(source.slice(optionsStart,optionsEnd)+'\n'+source.slice(start,end),ctx);const html=ctx.catalog(new URLSearchParams());
 assert.match(html,/value="Molas &amp; espuma"/);assert.match(html,/value="Firme &amp; macio"/);assert.doesNotMatch(html,/&amp;amp;/);
});
test('usability styles size the cart remove button to fit its label and style cart detail grids',async()=>{
 const index=await readFile(new URL('../site/index.html',import.meta.url),'utf8');
 const html=storefrontUsabilityHtml(index);
 assert.match(html,/\.qty \.remove\{[^}]*width:auto;min-width:max-content;[^}]*white-space:nowrap/);
 assert.match(html,/\.qty \.remove\{[^}]*border:1px solid var\(--line\);background:var\(--bg\);color:var\(--red\)/);
 assert.match(html,/\.cart-specs\{[^}]*display:grid/);
});
