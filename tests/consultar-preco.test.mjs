import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {normalizeCatalog,buildStorefront} from '../scripts/storefront.mjs';
import {createWhatsAppOrder} from '../scripts/whatsapp-order.mjs';
import {productShareData} from '../scripts/public-commercial.mjs';

const row=(price)=>({id:'p'+String(price).replace(/\W/g,''),name:'Modelo',brand:'Gazin',size:'Casal',available:true,price,old:999,img:'/fallback.svg',images:['/fallback.svg']});

test('zero, missing and symbolic prices become Consultar preço, never R$ 0,00',async()=>{
 for(const price of [0,null,undefined,'',1]){
  const [p]=normalizeCatalog([row(price)]);
  assert.equal(p.available,true,String(price));
  assert.equal(p.priceOnRequest,true,String(price));
  assert.equal(p.price,0,String(price));
  assert.equal(p.old,0,String(price));
 }
 const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 const generated=buildStorefront(source,{supabaseUrl:'https://abcdefghijklmnopqrst.supabase.co',supabasePublishableKey:'sb_publishable_test'});
 assert.match(generated,/function priceLabel\(p\)\{return p&&!p\.priceOnRequest&&Number\(p\.price\)>1\?brl\(p\.price\):'Consultar preço'\}/);
 assert.doesNotMatch(generated,/Valor a combinar|'A combinar'/);
 assert.equal((generated.match(/brl\(p\.price\)/g)||[]).length,1,'only priceLabel formats a product price');
 assert.match(generated,/class="price">'\+priceLabel\(p\)/);
 assert.match(generated,/class="offerprice">'\+priceLabel\(p\)/);
 assert.match(generated,/function cartTotalLabel\(\)\{const total=subtotal\(\);if\(!\(total>0\)\)return 'Consultar preço'/);
 assert.match(generated,/if\(!Object\.keys\(cart\)\.length\)return cartpage\(\)/,'checkout opens with only consult-price items');
});

test('WhatsApp and share text say Consultar preço without a zero total',()=>{
 const product={id:'x',name:'Modelo',brand:'Gazin',size:'Casal',available:true,price:0,priceOnRequest:true};
 const text=new URL(createWhatsAppOrder({phone:'51999991234',items:[{product,quantity:2}],payment:'pix',delivery:'pickup'})).searchParams.get('text');
 assert.match(text,/Consultar preço/);
 assert.match(text,/Valor estimado dos produtos: Consultar preço/);
 assert.doesNotMatch(text,/R\$\s*0,00|Valor a combinar/);
 assert.match(productShareData(product,'https://armincolchoes.vercel.app').text,/Consultar preço/);
 const mixed=new URL(createWhatsAppOrder({phone:'51999991234',items:[{product,quantity:1},{product:{...product,id:'y',price:100,priceOnRequest:false},quantity:1}],payment:'pix',delivery:'pickup'})).searchParams.get('text');
 assert.match(mixed,/Valor estimado dos produtos: R\$\s*100,00 \+ consultar preço/);
});

test('admin previews and collection picker do not render zero prices',async()=>{
 for(const file of ['../admin/painel-admin.js','../admin/commercial.js','../admin/share.js','../api/share-product.mjs','../site/painel.js']){
  const source=await readFile(new URL(file,import.meta.url),'utf8');
  assert.match(source,/Consultar preço/,file);
  assert.doesNotMatch(source,/Preço a definir/,file);
 }
});
