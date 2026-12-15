import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('carrossel desktop alinhado ao container do conteudo, sem full-bleed',async()=>{
 const css=await readFile(new URL('../site/style.css',import.meta.url),'utf8');
 // mesma largura do .wrap em telas largas
 assert.match(css,/@media\(min-width:651px\)\{\s*\.herocarousel\{width:min\(1280px,calc\(100% - 88px\)\);margin:18px auto 0/);
 assert.match(css,/@media\(min-width:651px\) and \(max-width:900px\)\{\s*\.herocarousel\{width:calc\(100% - 40px\)\}/);
 const html=await readFile(new URL('../site/index.html',import.meta.url),'utf8');
 assert.match(html,/style\.css\?v=50/);
});
