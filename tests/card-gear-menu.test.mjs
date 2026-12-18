import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const painel=await readFile(new URL('../admin/painel-admin.js',import.meta.url),'utf8');
const css=await readFile(new URL('../admin/painel-admin.css',import.meta.url),'utf8');
test('cards de anuncios e estoque usam engrenagem no canto superior direito',()=>{
 assert.match(painel,/function cardGearMenu\(name,options\)/);
 assert.match(painel,/aria-label="Opções de /);
 assert.match(painel,/const gearOptions=.*Editar.*Prévia.*\+extra/s);
 assert.match(painel,/stock-product">'\+cardGearMenu\(name,.*Ajustar estoque/s);
 assert.doesNotMatch(painel,/card-actions|card-more-actions|Mais ações/);
 assert.match(css,/\.card-gear\{position:absolute;top:4px;right:4px;z-index:40\}/);
 // Engrenagem e setas de foto: circulo meio transparente estilo favorito (Fabiano 2026-12-18)
 assert.match(css,/\.card-gear>summary\{[^}]*border:0;[^}]*background:transparent;color:#fff;/);
 assert.match(css,/\.card-gear>summary:before\{[^}]*inset:6px;border-radius:50%;background:rgba\(24,46,70,\.20\);backdrop-filter:blur\(2px\)/);
 assert.match(css,/\.card-photo-nav\{[^}]*border:0;background:transparent;color:#fff;/);
 assert.match(css,/\.card-photo-nav:before\{[^}]*inset:6px;border-radius:50%;background:rgba\(24,46,70,\.20\);backdrop-filter:blur\(2px\)/);
 assert.doesNotMatch(css,/\.card-gear>summary\{[^}]*rgba\(255,255,255,\.94\)/);
 assert.doesNotMatch(css,/\.card-photo-nav\{[^}]*rgba\(255,255,255,\.92\)/);
 assert.match(css,/\.card-gear-list\{position:absolute;top:calc\(100% \+ 8px\);right:0;z-index:41;/);
 // Menu por cima do card, sem corte na parte de baixo (Fabiano 2026-12-18)
 assert.match(css,/\.admin-product:has\(\.card-gear\)\{overflow:visible\}/);
 assert.match(css,/\.admin-product:has\(\.card-gear\[open\]\)\{z-index:30\}/);
 assert.match(css,/\.admin-product:has\(\.card-gear\) \.admin-select\{right:62px\}/);
});
test('menu da engrenagem fecha fora, ao escolher e com Escape',()=>{
 assert.match(painel,/closest\('\.card-gear>summary'\)/);
 assert.match(painel,/closest\('\.card-gear-list a,\.card-gear-list button'\)/);
 assert.match(painel,/function closeMenus\(\)\{document\.querySelectorAll\('\.card-gear\[open\]'\)/);
});
