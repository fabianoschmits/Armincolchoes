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
  // Cancelar fica bem embaixo, depois das opções de seleção
  assert.ok(js.indexOf('bulk-actions') < js.indexOf('bulk-foot'), 'cancelar depois das ações');
  assert.match(js, /bulk-foot"><button[^>]*bulk-cancel[^>]*>Cancelar seleção/);
  assert.match(css, /\.bulk-foot\{display:flex\}/);
  assert.match(css, /\.admin-bulk \.bulk-cancel\{width:100%/);
  // Confirmar ação em massa + desfazer no canto inferior esquerdo por segundos
  assert.match(js, /8 segundos/);
  assert.match(js, /scheduleBulkTransition/);
  assert.match(js, /data-undo-transition>Desfazer/);
  assert.match(js, /cancelUndoTransition/);
  // Ao desfazer, a mensagem diz o que foi feito, sem falar "ação em massa"
  assert.doesNotMatch(js, /Ação em massa desfeita/);
  assert.match(js, /Arquivamento/);
  assert.match(js, /anúncio\(s\) desfeito\. Nada foi alterado\./);
  assert.match(css, /\.undo-bar\{position:fixed;left:16px;bottom:/);
});
