import test from 'node:test';
import assert from 'node:assert/strict';
import { createNavigationMemory } from '../admin/navigation.js';

test('navigation remembers independent routes and isolates staff accounts', () => {
 const values = new Map();
 const storage = {getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
 const first=createNavigationMemory(storage,'staff-a');
 first.set('#/anuncios',{y:840,page:3,query:'Queen',brand:'Inducol'});
 first.set('#/estoque',{y:220,page:1});
 assert.deepEqual(createNavigationMemory(storage,'staff-a').get('#/anuncios'),{y:840,page:3,query:'Queen',brand:'Inducol'});
 assert.equal(createNavigationMemory(storage,'staff-b').get('#/anuncios'),null);
 const copy=first.get('#/anuncios'); copy.page=10;
 assert.equal(first.get('#/anuncios').page,3);
});
test('unavailable or malformed session storage does not break navigation', () => {
 const memory=createNavigationMemory({getItem:()=>'{',setItem:()=>{throw Error();}},'test');
 assert.equal(memory.get('#/'),null);
 assert.doesNotThrow(()=>memory.set('#/',{y:200}));
 assert.equal(memory.get('#/').y,200);
});

test('scroll restoration settles and yields immediately to user focus', async () => {
 const {restoreNavigationPosition}=await import('../admin/navigation.js');
 const saved={window:globalThis.window,document:globalThis.document,raf:globalThis.requestAnimationFrame};
 const frames=[],listeners=new Map(),positions=[];
 globalThis.window={scrollTo:position=>positions.push(position.top),addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener:type=>listeners.delete(type)};
 globalThis.document={images:[],fonts:{status:'loaded'}};
 globalThis.requestAnimationFrame=fn=>frames.push(fn);
 try{
  restoreNavigationPosition({y:840});frames.shift()();assert.deepEqual(positions,[840]);
  listeners.get('focusin')();while(frames.length)frames.shift()();assert.deepEqual(positions,[840]);
  restoreNavigationPosition({y:200});while(frames.length)frames.shift()();assert.equal(positions.at(-1),200);assert.equal(listeners.size,0);
 }finally{globalThis.window=saved.window;globalThis.document=saved.document;globalThis.requestAnimationFrame=saved.raf;}
});

test('storefront: new navigation goes to top, browser back restores scroll',async()=>{
 const {readFile}=await import('node:fs/promises');
 const storefront=await readFile(new URL('../scripts/storefront.mjs',import.meta.url),'utf8');
 // Entradas marcadas = Voltar/Avancar (restaura); entrada nova sem marca = topo.
 assert.match(storefront,/history\.state&&history\.state\.arminNav/);
 assert.match(storefront,/render\(!restore\)/);
 assert.match(storefront,/if\(restore\)restoreNavigation\(\);else\{visibleRoute=routeKey\(\);window\.scrollTo\(0,0\)\}/);
 assert.match(storefront,/markHistoryEntry\(\)/);
});
