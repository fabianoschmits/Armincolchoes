import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildStorefront,completeFirst,isCompleteSet} from '../scripts/storefront.mjs';

test('conjuntos completos abrem as listagens, consultar preco continua por ultimo',async()=>{
 const list=[
  {id:'base',cat:'Bases',price:400},
  {id:'colchao',cat:'Colchões',price:900},
  {id:'conjunto-consultar',cat:'Camas box',price:0},
  {id:'conjunto',cat:'Camas box',price:2000},
  {id:'capa',cat:'Acessórios',price:210},
 ];
 assert.equal(isCompleteSet(list[3]),true);
 assert.equal(isCompleteSet(list[4]),false);
 // ordem padrao da grade: conjuntos primeiro, depois os demais,
 // e quem e consultar preco fecha a lista
 const priceLast=l=>{const priced=[],rest=[];for(const p of l)(Number(p.price)>1?priced:rest).push(p);return priced.concat(rest)};
 assert.deepEqual(priceLast(completeFirst(list)).map(p=>p.id),
  ['conjunto','base','colchao','capa','conjunto-consultar']);

 const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 const generated=buildStorefront(source,{supabaseUrl:'https://abcdefghijklmnopqrst.supabase.co',supabasePublishableKey:'sb_publishable_test'});
 // catalogo padrao ja nasce com conjuntos primeiro
 assert.match(generated,/Number\(!isCompleteSet\(a\)\)-Number\(!isCompleteSet\(b\)\)/);
 // grade prefere conjuntos, mas a ordenacao por preco escolhida
 // pelo visitante nao e atropelada
 assert.match(generated,/function grid\(list,group=true,preferComplete=true\)\{if\(group\)list=groupedProducts\(list\);list=priceLast\(preferComplete\?completeFirst\(list\):list\);/);
 assert.match(generated,/grid\(list,true,!q\.get\('sort'\)\)/);
 // colecao personalizada mantem a ordem montada pelo vendedor
 assert.match(generated,/grid\(list,false,false\)/);
 // paginas estaticas de catalogo seguem a mesma preferencia
 const seo=await readFile(new URL('../scripts/seo.mjs',import.meta.url),'utf8');
 assert.match(seo,/\(a\.cat === 'Camas box' \? 0 : 1\) - \(b\.cat === 'Camas box' \? 0 : 1\)/);
});
