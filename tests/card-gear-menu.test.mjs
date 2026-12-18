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
 // Icone simetrico e alinhado: circulos em 12,12, dentes a cada 45 graus
 assert.match(painel,/<circle cx="12" cy="12" r="6\.2"\/><circle cx="12" cy="12" r="3\.1"\/>/);
 assert.match(painel,/M12 2\.9v2\.9M12 18\.2v2\.9M2\.9 12h2\.9M18\.2 12h2\.9M5\.6 5\.6l2 2M16\.4 16\.4l2 2M18\.4 5\.6l-2 2M7\.6 16\.4l-2 2/);
 assert.doesNotMatch(painel,/M19\.4 13a7\.5/);
 assert.match(css,/\.card-gear>summary svg\{[^}]*display:block;width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1\.9;/);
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
