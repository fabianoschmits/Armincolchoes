import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {validateStoreSettings} from '../admin/commercial-model.js';

test('christmas overlay validates in store settings model, default off',()=>{
 assert.equal(validateStoreSettings({max_installments:10}).theme_christmas,false);
 assert.equal(validateStoreSettings({max_installments:10,theme_christmas:'ligado'}).theme_christmas,true);
 assert.equal(validateStoreSettings({max_installments:10,theme_christmas:true}).theme_christmas,true);
 assert.equal(validateStoreSettings({max_installments:10,theme_christmas:'desligado'}).theme_christmas,false);
 assert.equal(validateStoreSettings({max_installments:10,theme_christmas:'sim'}).theme_christmas,false);
 // Tema comemorativo extensivel: padrao nenhum, natal sobreposto.
 assert.equal(validateStoreSettings({max_installments:10}).theme_celebration,'nenhum');
 assert.equal(validateStoreSettings({max_installments:10,theme_celebration:'natal'}).theme_celebration,'natal');
 assert.equal(validateStoreSettings({max_installments:10,theme_celebration:'natal'}).theme_christmas,true);
 assert.equal(validateStoreSettings({max_installments:10,theme_celebration:'nenhum',theme_christmas:true}).theme_christmas,false);
 assert.equal(validateStoreSettings({max_installments:10,theme_celebration:'pascoa'}).theme_celebration,'nenhum');
 assert.equal(validateStoreSettings({max_installments:10,theme_christmas:true}).theme_celebration,'natal');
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
 assert.match(admin,/\['atual','Tema clássico'\],\['azul-posts','Tema azul'\]/);
 assert.match(admin,/Tema comemorativo \(sobreposto\)/);
 assert.match(admin,/name="theme_celebration"/);
 assert.match(admin,/Sem tema comemorativo/);
 assert.doesNotMatch(admin,/Instagram|requintado|cores do site/);
 assert.match(admin,/\[\['padrao','Tema clássico'\],\['azul','Tema azul'\]\]/);
 assert.match(migration,/theme_celebration text not null default 'nenhum'/);
 assert.match(migration,/check\(theme_celebration in \('nenhum','natal'\)\)/);
 assert.match(migration,/theme_celebration=case when theme_christmas then 'natal' else 'nenhum' end/);
});

test('christmas decorations reach cards, titles, banners and footer without blocking',async()=>{
 const css=await readFile(new URL('../site/style.css',import.meta.url),'utf8');
 for(const sel of ['.product figure{box-shadow','.product figure:before','.product .tag{','.sizebox','.detail-image{box-shadow','footer h2:after'])
  assert.ok(css.includes('html[data-christmas="on"] '+sel),sel);
 // Decorations never intercept touches and twinkle stops with reduced motion.
 assert.match(css,/\.product figure:before\{[^}]*pointer-events:none/);
 assert.match(css,/\.product figure:before\{[^}]*pisca\.svg/);
 assert.match(css,/prefers-reduced-motion:reduce\)\{\s*html\[data-christmas="on"\] body:after,html\[data-christmas=\"on\"\]:after\{animation:none\}/);
});

test('christmas v2: garland/lights overlay library, wreath assets and MIT attribution',async()=>{
 const [css,index,helpers,vendor,license]=await Promise.all([
  readFile(new URL('../site/style.css',import.meta.url),'utf8'),
  readFile(new URL('../site/index.html',import.meta.url),'utf8'),
  readFile(new URL('../scripts/public-commercial.mjs',import.meta.url),'utf8'),
  readFile(new URL('../site/natal/christmas-lights.js',import.meta.url),'utf8'),
  readFile(new URL('../site/natal/LICENSE-christmas-lights.txt',import.meta.url),'utf8')]);
 // Real string lights + wreath + garland assets, not dots. No sprig anywhere.
 for(const asset of ['/natal/pisca.svg','data:image/webp;base64,'])
  assert.ok(css.includes(asset),asset);
 // Overlay library loaded only when the admin turns Christmas on.
 assert.match(helpers,/syncChristmasOverlay/);
 assert.match(helpers,/christmas-lights\.js\?v=2/);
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

test('topline lives inside the header and the whole block sticks at top:0',async()=>{
 const [css,index]=await Promise.all([
  readFile(new URL('../site/style.css',import.meta.url),'utf8'),
  readFile(new URL('../site/index.html',import.meta.url),'utf8')]);
 // Single sticky block: phrase + logo + nav, no gap for content to leak over.
 assert.match(index,/<header><div class="topline">40 anos de tradição/);
 assert.match(css,/header\{position:sticky;top:0;z-index:21\}/);
 assert.doesNotMatch(css,/\.topline\{position:sticky/);
 assert.doesNotMatch(css,/header\{top:var\(--topline-h\)\}/);
 // Slimmer green bar + smaller cord on mobile, breathing room under the cord.
 assert.match(css,/html\[data-christmas="on"\] \.topline\{padding-top:4px;padding-bottom:11px\}/);
 assert.match(css,/html\[data-christmas="on"\] \.topline:after\{height:22px;bottom:-7px/);
 assert.match(css,/html\[data-christmas="on"\] \.header\{height:64px;padding-top:10px\}/);
 // Compact mobile header: nav options closer to the logo.
 assert.match(css,/\.header\{height:56px\}/);
 assert.match(css,/\.nav a\{padding:4px 0 9px\}/);
 assert.match(css,/html\[data-christmas="on"\] #mobilepanel\{top:130px/);
});

test('individual bulbs twinkle inside pisca.svg, never the whole cord as a block',async()=>{
 const [css,pisca]=await Promise.all([
  readFile(new URL('../site/style.css',import.meta.url),'utf8'),
  readFile(new URL('../site/natal/pisca.svg',import.meta.url),'utf8')]);
 // Per-bulb SMIL with varied durations/delays = real string lights.
 const anims=[...pisca.matchAll(/<animate attributeName="opacity"[^>]*dur="([\d.]+)s" begin="([\d.]+)s"/g)];
 assert.ok(anims.length>=20,'bulbs '+anims.length);
 assert.ok(new Set(anims.map(a=>a[1]+'/'+a[2])).size>=8,'varied rhythms');
 // No whole-cord block blinking anywhere: only per-bulb random twinkle.
 assert.doesNotMatch(css,/@keyframes pisca-pisca/);
 assert.doesNotMatch(css,/animation:pisca-pisca/);
 // Section titles get the light cord edge to edge underneath (no garland).
 assert.match(css,/html\[data-christmas="on"\] \.section-head\{position:relative;padding-bottom:36px\}/);
 assert.match(css,/html\[data-christmas="on"\] \.section-head:after\{[^}]*left:0;right:0;[^}]*background:url\(\/natal\/pisca\.svg\) repeat-x/);
 assert.doesNotMatch(css,/\.section-head:after\{[^}]*festao/);
 // Snow is transform-only (composited) and pauses when the tab is hidden.
 assert.match(css,/@keyframes armin-snow-far\{0%\{transform:translate3d/);
 assert.match(css,/@keyframes armin-snow-near\{0%\{transform:translate3d/);
 assert.doesNotMatch(css,/armin-snow[^}]*background-position/);
 assert.match(css,/html\.anim-paused\[data-christmas="on"\] body:after,html\.anim-paused\[data-christmas=\"on\"\]:after\{animation-play-state:paused\}/);
});

test('section titles: light cord under the name, no garland bar and no sprig',async()=>{
 const css=await readFile(new URL('../site/style.css',import.meta.url),'utf8');
 assert.match(css,/\.section-head:after\{[^}]*pisca\.svg/);
 assert.doesNotMatch(css,/\.section-head:after\{[^}]*festao\.svg/);
 assert.doesNotMatch(css,/\.section-head h2:before/);
 assert.doesNotMatch(css,/\.section-head h2\{position:relative;padding-left/);
 assert.doesNotMatch(css,/ramo\.svg/);
 assert.doesNotMatch(css,/\.product figure:after/);
});

test('favorite button keeps the same position in every theme, Christmas included',async()=>{
 const css=await readFile(new URL('../site/style.css',import.meta.url),'utf8');
 // Base position on the card photo (desktop and mobile).
 assert.match(css,/\.product figure \.fav\{top:4px;right:4px/);
 assert.match(css,/@media\(max-width:650px\)\{\n \.product figure \.fav\{width:34px;height:34px;top:3px;right:3px\}/);
 // No theme overlay may move it: no Christmas (or blue-theme) rule for .fav.
 assert.doesNotMatch(css,/html\[data-christmas="on"\][^{]*\.fav[^{]*\{[^}]*top:/);
 assert.doesNotMatch(css,/html\[data-theme="azul-posts"\][^{]*\.fav[^{]*\{[^}]*top:/);
});
