import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const js = readFileSync(new URL('../admin/painel-admin.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../admin/painel-admin.css', import.meta.url), 'utf8');

test('opções de seleção em cards pequenos organizados', () => {
  assert.match(js, /admin-bulk is-selecting/);
  assert.match(js, /bulk-actions/);
  assert.match(js, /bulk-action-primary[^>]*>Criar catálogo/);
  assert.match(js, /Todos desta página/);
  assert.doesNotMatch(js, /Selecionar todos desta página/);
  assert.match(css, /\.bulk-actions\{display:grid/);
  assert.match(css, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css, /\.admin-bulk \.bulk-action\{[^}]*min-height:44px/);
});
