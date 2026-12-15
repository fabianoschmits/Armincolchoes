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
 // Tema comemorativo extensivel: padrao nenhum, natal sobreposto.
 assert.equal(validateStoreSettings({max_installments:12}).theme_celebration,'nenhum');
 assert.equal(validateStoreSettings({max_installments:12,theme_celebration:'natal'}).theme_celebration,'natal');
 assert.equal(validateStoreSettings({max_installments:12,theme_celebration:'natal'}).theme_christmas,true);
 assert.equal(validateStoreSettings({max_installments:12,theme_celebration:'nenhum',theme_christmas:true}).theme_christmas,false);
 assert.equal(validateStoreSettings({max_installments:12,theme_celebration:'pascoa'}).theme_celebration,'nenhum');
 assert.equal(validateStoreSettings({max_installments:12,theme_christmas:true}).theme_celebration,'natal');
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
 assert.equal(root.dataset.celebration,'natal');
 ctx.storeSettings.theme='azul-posts';
 vm.runInContext('applyStoreTheme()',ctx);
 assert.equal(root.dataset.theme,'azul-posts');
 assert.equal(root.dataset.christmas,'on');
 ctx.storeSettings.theme_celebration='nenhum';ctx.storeSettings.theme_christmas=false;
 vm.runInContext('applyStoreTheme()',ctx);
 assert.equal(root.dataset.christmas,undefined);
 assert.equal(JSON.parse(storage['armin-theme']).christmas,false);
});

test('christmas decorations, admin selector, anti-flash and migration are present',async()=>{
 const [css,index,admin,migration]=await Promise.all([
  readFile(new URL('../site/style.css',import.meta.url),'utf8'),
  readFile(new URL('../site/index.html',import.meta.url),'utf8'),
  readFile(new URL('../admin/commercial.js',import.meta.url),'utf8'),
  readFile(new URL('../supabase/migrations/20261215000300_store_theme_celebration.sql',import.meta.url),'utf8')]);
 assert.match(css,/html\[data-christmas="on"\] \.topline:after/);
 assert.match(css,/html\[data-christmas="on"\] \.logo:before/);
 assert.match(css,/html\[data-christmas="on"\] body:after/);
 assert.match(css,/prefers-reduced-motion:reduce\)\{\s*html\[data-christmas="on"\]/);
 assert.match(css,/pointer-events:none/);
 assert.match(index,/t\.christmas===true/);
 assert.match(admin,/Tema principal/);
 assert.match(admin,/\['atual','Padrão'\],\['azul-posts','Tema azul'\]/);
 assert.match(admin,/Tema comemorativo \(sobreposto\)/);
 assert.match(admin,/name="theme_celebration"/);
 assert.match(admin,/Padrão — sem tema comemorativo/);
 assert.doesNotMatch(admin,/Instagram/);
 assert.match(migration,/theme_celebration text not null default 'nenhum'/);
 assert.match(migration,/check\(theme_celebration in \('nenhum','natal'\)\)/);
 assert.match(migration,/theme_celebration=case when theme_christmas then 'natal' else 'nenhum' end/);
});

test('christmas decorations reach cards, titles, banners and footer without blocking',async()=>{
 const css=await readFile(new URL('../site/style.css',import.meta.url),'utf8');
 for(const sel of ['.product figure{box-shadow','.product figure:before','.product figure:after','.product .tag{','.section-head h2:before','.section-head h2:after','.sizebox','.detail-image{box-shadow','footer h2:after'])
  assert.ok(css.includes('html[data-christmas="on"] '+sel),sel);
 // Decorations never intercept touches and twinkle stops with reduced motion.
 assert.match(css,/\.product figure:before\{[^}]*pointer-events:none/);
 assert.match(css,/\.product figure:before\{[^}]*pisca\.svg/);
 assert.match(css,/prefers-reduced-motion:reduce\)\{\s*html\[data-christmas="on"\] body:after\{animation:none\}/);
});

test('christmas v2: garland/lights overlay library, wreath assets and MIT attribution',async()=>{
 const [css,index,helpers,vendor,license]=await Promise.all([
  readFile(new URL('../site/style.css',import.meta.url),'utf8'),
  readFile(new URL('../site/index.html',import.meta.url),'utf8'),
  readFile(new URL('../scripts/public-commercial.mjs',import.meta.url),'utf8'),
  readFile(new URL('../site/natal/christmas-lights.js',import.meta.url),'utf8'),
  readFile(new URL('../site/natal/LICENSE-christmas-lights.txt',import.meta.url),'utf8')]);
 // Real string lights + wreath + sprig assets, not dots.
 for(const asset of ['/natal/pisca.svg','/natal/guirlanda.svg','/natal/ramo.svg','/natal/festao.svg'])
  assert.ok(css.includes(asset),asset);
 // Overlay library loaded only when the admin turns Christmas on.
 assert.match(helpers,/syncChristmasOverlay/);
 assert.match(helpers,/christmas-lights\.js\?v=1/);
 assert.match(helpers,/cl-garland/);
 assert.match(helpers,/cl-swags/);
 assert.match(helpers,/ChristmasLights\?\.destroy/);
 assert.doesNotMatch(index,/christmas-lights\.js/);
 // MIT attribution preserved in vendor file and license copy.
 assert.match(vendor,/MIT License/);
 assert.match(vendor,/ZachrissonDev\/christmas-lights/);
 assert.match(license,/Copyright \(c\) 2026 czachrisson/);
 assert.match(license,/MIT License/);
});

test('admin theme preview card reflects principal, blue background and celebration live',async()=>{
 const [admin,css]=await Promise.all([
  readFile(new URL('../admin/commercial.js',import.meta.url),'utf8'),
  readFile(new URL('../admin/painel-admin.css',import.meta.url),'utf8')]);
 assert.match(admin,/data-theme-preview/);
 assert.match(admin,/Miniatura ao vivo: muda com as opções acima, sem salvar nada/);
 assert.match(admin,/preview\.dataset\.theme=form\.elements\.theme\.value/);
 assert.match(admin,/preview\.dataset\.bg=form\.elements\.theme_background\.value/);
 assert.match(admin,/preview\.dataset\.celebration=form\.elements\.theme_celebration\.value/);
 assert.match(admin,/tp-price">R\$ 2\.290,00/);
 assert.match(css,/\.theme-preview\[data-theme="azul-posts"\]\[data-bg="fixo"\]/);
 assert.match(css,/\.theme-preview\[data-theme="azul-posts"\]\[data-bg="variando"\]/);
 assert.match(css,/\.theme-preview\[data-celebration="natal"\] \.tp-card:before\{[^}]*pisca\.svg/);
 assert.match(css,/\.theme-preview\[data-celebration="natal"\] \.tp-logo:after\{[^}]*guirlanda\.svg/);
});
