import test from 'node:test';import assert from 'node:assert';import fs from 'node:fs';
const js=fs.readFileSync(new URL('../admin/painel-admin.js',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../admin/painel-admin.css',import.meta.url),'utf8');
test('botao expandir pequeno ao lado da busca',()=>{assert.match(js,/aria-label="Filtros"/);assert.match(css,/\.filters-toggle\{[^}]*width:46px/);assert.doesNotMatch(js,/>Filtros' \+/);});
test('filtros avancados largura total',()=>{assert.match(css,/\.tools \.filters-advanced\{grid-column:1\/-1/);});
