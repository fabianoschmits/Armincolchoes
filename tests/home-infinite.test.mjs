import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildStorefront} from '../scripts/storefront.mjs';

test('home carrega todos os modelos aos poucos ao descer',async()=>{
 const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 const generated=buildStorefront(source,{supabaseUrl:'https://abcdefghijklmnopqrst.supabase.co',supabasePublishableKey:'sb_publishable_test'});
 // secao antiga (um produto por marca) saiu da home
 assert.doesNotMatch(generated,/section\('Mais conforto para sua casa',publicBrands/);
 assert.match(generated,/homeInfiniteSection\(\)/);
 // todos os produtos, conjuntos primeiro e consultar preco por ultimo
 assert.match(generated,/function homeInfiniteList\(\)\{return priceLast\(completeFirst\(products\.filter\(Boolean\)\)\)\}/);
 // lotes de 12 com IntersectionObserver e botao de reserva
 assert.match(generated,/const HOME_INFINITE_BATCH=12;/);
 assert.match(generated,/new IntersectionObserver/);
 assert.match(generated,/rootMargin:'800px 0px'/);
 assert.match(generated,/home-infinite-sentinel/);
 assert.match(generated,/Carregar mais modelos/);
 assert.match(generated,/Você viu todos os /);
});
