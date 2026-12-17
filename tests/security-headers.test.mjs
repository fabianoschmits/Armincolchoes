import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('headers de segurança globais e sellers noindex',async()=>{
 const v=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
 const global=v.headers.find(h=>h.source==='/(.*)');
 const map=Object.fromEntries(global.headers.map(h=>[h.key,h.value]));
 assert.match(map['Content-Security-Policy'],/frame-ancestors 'self'/);
 assert.match(map['Content-Security-Policy'],/object-src 'none'/);
 assert.equal(map['X-Frame-Options'],'SAMEORIGIN');
 assert.equal(map['X-Content-Type-Options'],'nosniff');
 assert.ok(v.headers.some(h=>h.source==='/api/sellers'));
});
