import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const js=readFileSync(new URL('../admin/commercial.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../admin/painel-admin.css',import.meta.url),'utf8');
test('estatisticas em abas com resumo inicial e todas as categorias',()=>{
  for(const label of ['Resumo','Visitas','Produtos','Interesse','Contatos'])assert.match(js,new RegExp("'"+label+"'"));
  assert.match(js,/statsTab='resumo'/);
  assert.match(js,/data-commercial-action="stats-tab"/);
  for(const chart of ['daily','pages','viewed','favorites','selections','shares','brands','sizes','sellers','collections'])assert.match(js,new RegExp(chart+':'));
});
test('cards de estatisticas compactos no celular e desktop',()=>{
  assert.match(css,/\.stats-cards\{grid-template-columns:repeat\(auto-fit,minmax\(160px,1fr\)\)\}/);
  assert.ok(css.indexOf('@media(max-width:800px){\n .stats-page')<css.lastIndexOf('.stats-cards{grid-template-columns:repeat(2'));
  assert.match(css,/\.stats-tabs\{display:flex;[^}]*overflow-x:auto/);
});
