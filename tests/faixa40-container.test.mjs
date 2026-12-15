import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('faixa 40 anos e rodape alinhados ao container, sem full-bleed no desktop',async()=>{
 const css=await readFile(new URL('../site/style.css',import.meta.url),'utf8');
 assert.match(css,/@media\(min-width:651px\)\{\s*\.heritage,footer\{width:min\(1280px,calc\(100% - 88px\)\);margin-left:auto;margin-right:auto;border-radius:10px\}/);
 assert.match(css,/@media\(min-width:651px\) and \(max-width:900px\)\{\s*\.heritage,footer\{width:calc\(100% - 40px\)\}/);
 const html=await readFile(new URL('../site/index.html',import.meta.url),'utf8');
 assert.match(html,/style\.css\?v=51/);
});
