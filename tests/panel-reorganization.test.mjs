import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createCommercialController} from '../admin/commercial.js';
import {routeTitle,activeNavigationRoute} from '../admin/workspace-ui.js';

const settings={phone:'5137411802',address:'Rua Osvaldo Aranha 555',hours:'Seg a sex',commercial_terms:'Condições',max_installments:10,surcharge_notice:'',pickup_info:'Retirada',delivery_info:'Entrega',theme:'atual',theme_background:'fixo',theme_celebration:'natal'};

function controller(role='admin'){
 const main={innerHTML:'',querySelector:()=>null};
 const ctl=createCommercialController({backend:{async loadStoreSettings(){return {...settings};},async saveStoreSettings(){}},getIdentity:()=>({id:'u1',role}),getBrands:()=>[{id:1,name:'Castor',active:true}],getCategories:()=>[],getGroups:()=>[],main,dialog:{close(){}},showDialog(){},dialogHead:()=>'',operation:task=>task(()=>true),notify(){},reload:async()=>{},onGroupSaved(){},onCollectionsRoute(){}});
 return {ctl,main};
}
async function withDom(hash,fn){
 const original={document:globalThis.document,location:globalThis.location};
 globalThis.document={addEventListener(){}};globalThis.location={hash};
 try{await fn();}finally{for(const [k,v] of Object.entries(original)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}}
}

test('settings render as locked subpages with subnavigation',async()=>{
 await withDom('#/configuracoes/temas',async()=>{
  const {ctl,main}=controller();await ctl.render('configuracoes');
  for(const key of ['loja','condicoes','entrega','temas'])assert.match(main.innerHTML,new RegExp('#/configuracoes/'+key));
  assert.match(main.innerHTML,/data-settings-fields disabled/);
  assert.match(main.innerHTML,/data-commercial-action="settings-edit">Editar/);
  assert.match(main.innerHTML,/data-settings-save hidden/);
  assert.match(main.innerHTML,/data-theme-preview/);
  assert.doesNotMatch(main.innerHTML,/name="commercial_terms"/);
 });
 await withDom('#/configuracoes/loja',async()=>{
  const {ctl,main}=controller();await ctl.render('configuracoes');
  assert.match(main.innerHTML,/name="address"/);
  assert.doesNotMatch(main.innerHTML,/name="theme"/);
 });
});

test('settings remain admin-only for sellers',async()=>{
 await withDom('#/configuracoes/loja',async()=>{
  const {ctl,main}=controller('seller');await ctl.render('configuracoes');
  assert.match(main.innerHTML,/Acesso restrito/);
 });
});

test('management filters start retracted behind a toggle',async()=>{
 await withDom('#/marcas',async()=>{
  const {ctl,main}=controller();await ctl.render('marcas');
  assert.match(main.innerHTML,/data-commercial-action="filters-toggle" aria-expanded="false"/);
  assert.match(main.innerHTML,/id="commercial-filters-advanced" class="filters-advanced" hidden inert/);
 });
});

test('settings subpage titles and active navigation',()=>{
 assert.equal(routeTitle('#/configuracoes/temas'),'Configurações · Aparência e temas');
 assert.equal(activeNavigationRoute('#/configuracoes/loja'),'configuracoes');
});

test('panel source: no native confirm, locked team dialog, retracted list filters',async()=>{
 const painel=await readFile(new URL('../admin/painel-admin.js',import.meta.url),'utf8');
 const commercial=await readFile(new URL('../admin/commercial.js',import.meta.url),'utf8');
 assert.doesNotMatch(painel,/window\.confirm/);
 assert.doesNotMatch(commercial,/window\.confirm/);
 assert.match(painel,/data-team-fields disabled/);
 assert.match(painel,/data-team-edit/);
 assert.match(painel,/Confirmar alteração de acesso/);
 assert.match(painel,/data-filters-toggle/);
 assert.match(painel,/id="listfilters-advanced"/);
 assert.match(commercial,/Aplicar tema em todo o site\?/);
});

import {navigationMarkup} from '../admin/workspace-ui.js';
test('menu has no new-ad action and overview owns the stat cards',async()=>{
 for(const role of ['admin','seller'])assert.doesNotMatch(navigationMarkup(role),/Novo anúncio|#\/novo/);
 const painel=await readFile(new URL('../admin/painel-admin.js',import.meta.url),'utf8');
 assert.match(painel,/route === 'inicio'\) \{ main\.innerHTML = overviewPage\(\)/);
 assert.match(painel,/route==='anuncios'\) \+/);
 const listPage=painel.slice(painel.indexOf('function listPage()'),painel.indexOf('function updateSelectionUI()'));
 assert.doesNotMatch(listPage,/statCards/);
 assert.match(listPage,/route==='anuncios'\)/);
});

test('mobile panel drawer starts at the top without empty space',async()=>{
 const css=await readFile(new URL('../admin/painel-admin.css',import.meta.url),'utf8');
 const mobile=css.slice(css.indexOf('#side{padding-top:calc(16px'));
 assert.match(mobile,/#side\{padding-top:calc\(16px \+ env\(safe-area-inset-top\)\)\}/);
 assert.match(mobile,/#side \.brand\{margin:0 12px 12px/);
});

test('estoque: card so de estoque, selo fora da foto e sem acoes de anuncio',async()=>{
 const painel=await readFile(new URL('../admin/painel-admin.js',import.meta.url),'utf8');
 const css=await readFile(new URL('../admin/painel-admin.css',import.meta.url),'utf8');
 const stockCard=painel.slice(painel.indexOf('if(stockView){'),painel.indexOf("return '<article class=\"admin-product management-product\">'"));
 assert.match(stockCard,/Ajustar estoque/);
 assert.doesNotMatch(stockCard,/Editar|Prévia|Mais ações|cardstatus|#\/editar\//);
 assert.match(painel,/const bulk=route!=='estoque'/);
 assert.match(painel,/Produtos em estoque/);
 assert.match(css,/\.stock-product\{display:grid;grid-template-columns:168px/);
 assert.match(css,/\.stock-product \.stock-photo img\{[^}]*object-fit:contain/);
});

test('painel sem zoom ao digitar no celular, pinca manual preservada',async()=>{
 const css=await readFile(new URL('../admin/painel-admin.css',import.meta.url),'utf8');
 assert.match(css,/html\{touch-action:manipulation\}/);
 assert.match(css,/@media\(max-width:800px\)\{\s*input:not\(\[type=checkbox\]\):not\(\[type=radio\]\),select,textarea\{font-size:16px\}/);
 assert.doesNotMatch(css,/user-scalable|maximum-scale/);
});
