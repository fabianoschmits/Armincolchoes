import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {validateStoreSettings} from '../admin/commercial-model.js';

test('christmas overlay validates in store settings model, default off',()=>{
 assert.equal(validateStoreSettings({max_installments:12}).theme_christmas,false);
 assert.equal(validateStoreSettings({max_installments:12,theme_christmas:'ligado'}).theme_christmas,true);
 assert.equal(validateStoreSettings({max_installments:12,theme_christmas:true}).theme_christmas,true);
 assert.equal(validateStoreSettings({max_installments:12,theme_christmas:'desligado'}).theme_christmas,false);
 assert.equal(validateStoreSettings({max_installments:12,theme_christmas:'sim'}).theme_christmas,false);
});

test('serialized helpers toggle christmas overlay over both base themes',async()=>{
 const {commercialHelpers}=await import('../scripts/public-commercial.mjs');
 const root={dataset:{},classList:{add(){},remove(){}}};
 const storage={};
 const ctx=vm.createContext({console,setInterval:()=>1,clearInterval(){},setTimeout:()=>0,
  localStorage:{setItem:(k,v)=>{storage[k]=v;},getItem:k=>storage[k]??null},
  document:{documentElement:root,hidden:false,querySelector:()=>null,addEventListener(){},querySelectorAll:()=>[]},
  window:{matchMedia:()=>({matches:true}),addEventListener(){}}, 
  storeSettings:{theme:'atual',theme_background:'variando',theme_christmas:true}});
 vm.runInContext(commercialHelpers,ctx);
 vm.runInContext('applyStoreTheme()',ctx);
 assert.equal(root.dataset.theme,undefined);
 assert.equal(root.dataset.christmas,'on');
 assert.equal(JSON.parse(storage['armin-theme']).christmas,true);
 ctx.storeSettings.theme='azul-posts';
 vm.runInContext('applyStoreTheme()',ctx);
 assert.equal(root.dataset.theme,'azul-posts');
 assert.equal(root.dataset.christmas,'on');
 ctx.storeSettings.theme_christmas=false;
 vm.runInContext('applyStoreTheme()',ctx);
 assert.equal(root.dataset.christmas,undefined);
 assert.equal(JSON.parse(storage['armin-theme']).christmas,false);
});

test('christmas decorations, admin selector, anti-flash and migration are present',async()=>{
 const [css,index,admin,migration]=await Promise.all([
  readFile(new URL('../site/style.css',import.meta.url),'utf8'),
  readFile(new URL('../site/index.html',import.meta.url),'utf8'),
  readFile(new URL('../admin/commercial.js',import.meta.url),'utf8'),
  readFile(new URL('../supabase/migrations/20261215000200_store_theme_christmas.sql',import.meta.url),'utf8')]);
 assert.match(css,/html\[data-christmas="on"\] \.topline:after/);
 assert.match(css,/html\[data-christmas="on"\] \.logo:before/);
 assert.match(css,/html\[data-christmas="on"\] body:after/);
 assert.match(css,/prefers-reduced-motion:reduce\)\{\s*html\[data-christmas="on"\]/);
 assert.match(css,/pointer-events:none/);
 assert.match(index,/t\.christmas===true/);
 assert.match(admin,/Tema de Natal \(sobreposto\)/);
 assert.match(admin,/name="theme_christmas"/);
 assert.match(migration,/theme_christmas boolean not null default false/);
 assert.match(migration,/theme,theme_background,theme_christmas/);
});

test('christmas decorations reach cards, titles, banners and footer without blocking',async()=>{
 const css=await readFile(new URL('../site/style.css',import.meta.url),'utf8');
 for(const sel of ['.product figure{box-shadow','.product figure:before','.product figure:after','.product .tag{','.section-head h2:before','.section-head h2:after','.hero:before','.feature:before','.heritage:before','.sizebox','.detail-image{box-shadow','footer h2:after'])
  assert.ok(css.includes('html[data-christmas="on"] '+sel),sel);
 // Decorations never intercept touches and twinkle stops with reduced motion.
 assert.match(css,/\.product figure:before\{[^}]*pointer-events:none/);
 assert.match(css,/prefers-reduced-motion:reduce\)\{\s*html\[data-christmas="on"\][^}]*\.product figure:before[^}]*animation:none/);
});
