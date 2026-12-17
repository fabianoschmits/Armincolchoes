import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildStorefront} from '../scripts/storefront.mjs';
import {groupedProducts} from '../scripts/public-commercial.mjs';
import {createWhatsAppOrder} from '../scripts/whatsapp-order.mjs';

test('10x sem juros unico: sem entrada+parcelas no gerado',async()=>{
 const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 const generated=buildStorefront(source,{supabaseUrl:'https://abcdefghijklmnopqrst.supabase.co',supabasePublishableKey:'sb_publishable_test'});
 assert.match(generated,/function paymentPlan\(p\)\{return paymentPlanLabel\(p,typeof storeSettings==='undefined'\?undefined:storeSettings\.max_installments\)\}/,'fonte unica payment-plan com teto da loja');
 assert.doesNotMatch(generated,/price\/10|order-installments/,'sem 10x hardcoded nem painel de parcelas morto');
 assert.doesNotMatch(generated,/credi[aá]rio|entrada \+|paymentTerms\|\|/i);
 for(const file of ['../scripts/whatsapp-checkout.mjs','../scripts/whatsapp-order.mjs','../admin/painel-admin.js']){
  const text=await readFile(new URL(file,import.meta.url),'utf8');
  assert.doesNotMatch(text,/credi[aá]rio|entrada \+/i,file);
 }
 const order=new URL(createWhatsAppOrder({phone:'51999991234',items:[{product:{id:'x',name:'Modelo',brand:'Gazin',size:'Casal',available:true,price:100},quantity:1}],payment:'card',delivery:'pickup'})).searchParams.get('text');
 assert.doesNotMatch(order,/credi[aá]rio/i);
 const sql=await readFile(new URL('../supabase/migrations/20261215000900_sem_crediario.sql',import.meta.url),'utf8');
 assert.match(sql,/set payment_terms = null/);
});

test('consultar preco sempre por ultimo, ordem escolhida preservada entre precificados',async()=>{
 const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 const generated=buildStorefront(source,{supabaseUrl:'https://abcdefghijklmnopqrst.supabase.co',supabasePublishableKey:'sb_publishable_test'});
 assert.match(generated,/function priceLast\(list\)/);
 assert.match(generated,/list=priceLast\(preferComplete\?completeFirst\(list\):list\);return list\.length/,'grid (catalogo, busca, home, quiz, marcas) particiona');
 assert.match(generated,/Number\(\!\(Number\(a\.price\)>1\)\)-Number\(\!\(Number\(b\.price\)>1\)\)\|\|a\.carouselPosition-b\.carouselPosition/,'carrossel');
 assert.match(generated,/p\.size\+' · '\+productDimensions\(p\)\+' cm/,'medidas no card');
 assert.match(generated,/priceLast\(completeFirst\(products\.filter\(p=>!arminOrder\.has\(p\.id\)\)/,'novidades');
 // familia: representante com preco vence o consultar preco
 const fam=groupedProducts([
  {id:'a',groupId:'g1',available:true,price:0,priceOnRequest:true},
  {id:'b',groupId:'g1',available:true,price:900},
  {id:'c',groupId:null,available:true,price:0,priceOnRequest:true},
 ]);
 assert.deepEqual(fam.map(p=>p.id),['b','c']);
 // painel anuncios: consultar preco por ultimo
 const painel=await readFile(new URL('../admin/painel-admin.js',import.meta.url),'utf8');
 assert.match(painel,/if\(route!=='estoque'\)list\.sort\(\(a,b\)=>Number\(\!\(Number\(a\.price\)>1\)\)-Number\(\!\(Number\(b\.price\)>1\)\)/);
});
