import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { buildStorefront, normalizeCatalog, storefrontConfig } from '../scripts/storefront.mjs';

test('storefront is opt-in and only accepts the public Supabase configuration', () => {
 assert.equal(storefrontConfig({}),null);
 assert.throws(()=>storefrontConfig({ARMIN_STOREFRONT_BACKEND:'invalid'}));
 assert.throws(()=>storefrontConfig({ARMIN_STOREFRONT_BACKEND:'supabase-demo',SUPABASE_URL:'https://abcdefghijklmnopqrst.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_secret_never_public'}));
});
test('public catalog normalization excludes internal fields and rejects unsafe markup and image URLs', () => {
 const rows=normalizeCatalog([{id:'test',name:'<img src=x onerror=alert(1)>',brand:'Inducol',cat:'Colchões',size:'Casal',available:false,price:null,old:999,img:'javascript:alert(1)',images:['https://example.com/a" onerror="bad.png','storage://armin-drafts/private.png'],stock:99,sku:'private',deleted_by:'private'}]);
 assert.equal(rows[0].price,0);
 assert.equal(rows[0].old,0);
 assert.equal(rows[0].stock,undefined);
 assert.equal(rows[0].sku,'private'); // código de referência é público a pedido da loja
 assert.ok(!rows[0].name.includes('<'));
 assert.ok(rows[0].images.every(url=>!url.includes('"')&&!url.startsWith('storage:')));
 assert.equal(rows[0].img,'/fallback.svg');
 assert.throws(()=>normalizeCatalog([{id:'unsafe"',name:'bad'}]));
 assert.deepEqual(normalizeCatalog([]),[]);
});
test('generated storefront preserves source mode and requires a live catalog before rendering', async () => {
 const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 const snapshot=buildStorefront(source,null);new vm.Script(snapshot);
 assert.match(snapshot,/const arminConfig=null/);assert.match(snapshot,/if\(!arminConfig\)return products.slice\(\)/);
 const config={supabaseUrl:'https://abcdefghijklmnopqrst.supabase.co',supabasePublishableKey:'sb_publishable_test'};
 const generated=buildStorefront(source,config);
 new vm.Script(generated);
 assert.ok(generated.includes('/rest/v1/catalog_showcase'));
 assert.ok(generated.includes("cache:'default'"));assert.ok(!generated.includes("catalog_showcase?select=*&limit=1000',"+'{headers:{apikey:arminConfig.supabasePublishableKey},cache: \'no-store\''));
 assert.ok(generated.includes('products.splice'));
 assert.ok(!generated.includes('PRIVATE_KEY'));
 assert.throws(()=>buildStorefront(source.replace('function galleryMarkup','function changedGallery'),config));
});

test('an open admin preview cannot read or erase the customer cart during storage synchronization',async()=>{
 const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 const generated=buildStorefront(source,{supabaseUrl:'https://abcdefghijklmnopqrst.supabase.co',supabasePublishableKey:'sb_publishable_test'});
 const storage=generated.slice(generated.indexOf('function store('),generated.indexOf('let cart=store('));
 const cleanup=generated.slice(generated.indexOf('function cleanCart('),generated.indexOf('function icon('));
 let writes=0;const saved=new Map([['armin-cart',JSON.stringify({wellness:1})],['armin-favs',JSON.stringify(['wellness'])]]);
 const context=vm.createContext({previewMode:true,consentAllows:()=>true,localStorage:{getItem:k=>saved.get(k)??null,setItem(k,v){writes++;saved.set(k,v);}}});
 vm.runInContext(storage+"let products=[];let cart=store('cart',{});"+cleanup+"cart=store('cart',{});cleanCart();save('cart',{});save('favs',[]);",context);
 assert.equal(saved.get('armin-cart'),JSON.stringify({wellness:1}));
 assert.equal(saved.get('armin-favs'),JSON.stringify(['wellness']));
 assert.equal(writes,0);
 context.previewMode=false;
 assert.equal(vm.runInContext("store('cart',{}).wellness",context),1);
 vm.runInContext("save('cart',{wellness:2})",context);
 assert.equal(JSON.parse(saved.get('armin-cart')).wellness,2);
});

test('storefront presents a cart while preserving compatible cart routes',async()=>{
 const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 const generated=buildStorefront(source,{supabaseUrl:'https://abcdefghijklmnopqrst.supabase.co',supabasePublishableKey:'sb_publishable_test'});
 assert.equal(/sacola|Adicionar à seleção|Minha seleção|Comprar agora|Finalizar compra/.test(generated),false);
 assert.match(generated,/Adicionar ao carrinho/);
 assert.match(generated,/Seu carrinho está vazio/);
 assert.match(generated,/#\/carrinho/);assert.match(generated,/Solicitar orçamento/);
});
