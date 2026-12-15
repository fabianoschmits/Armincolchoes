import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = name => readFile(new URL('../' + name, import.meta.url), 'utf8');

test('auditoria do painel: modais, menu e cortes mobile', async () => {
  const [css, painel, commercial, backend, migration] = await Promise.all([
    read('admin/painel-admin.css'), read('admin/painel-admin.js'),
    read('admin/commercial.js'), read('admin/backend.js'),
    read('supabase/migrations/20261215000100_panel_delete_actions.sql')
  ]);
  // Fechar como X no canto, nunca 100% sobre o titulo.
  assert.match(painel, /dialog-close" data-close aria-label="Fechar">✕/);
  assert.match(css, /dialog \.head>button\{width:auto!important;flex:0 0 auto/);
  assert.match(css, /dialog \.head>div\{flex:1 1 auto;min-width:0\}/);
  // Menu lateral acima do header, sem topo cortado e sem gaveta invisivel focavel.
  assert.match(css, /#side\{top:0;height:100dvh;max-height:100dvh;z-index:60;padding-top:84px;visibility:hidden/);
  assert.match(css, /#toast\{z-index:30/);
  // Cortes: selects em largura total e indicador de rolagem nas fileiras.
  assert.match(css, /\.tools\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(css, /\.audit-filters\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(css, /\.lifecycle-stats,\.editor-jump\{mask-image:linear-gradient/);
  assert.match(css, /\.management-row-actions\{justify-content:flex-start\}/);
  // Excluir/desativar com modal padrao, sem confirm nativo no comercial.
  assert.doesNotMatch(commercial, /window\.confirm/);
  for (const action of ['taxonomy-delete', 'group-delete', 'collection-delete', 'collection-deactivate', 'region-delete']) {
    assert.match(commercial, new RegExp(action));
  }
  assert.match(commercial, /openConfirm\(\{title:'Excluir família'/);
  assert.match(backend, /staff_delete_product_group/);
  assert.match(backend, /staff_delete_collection/);
  assert.match(backend, /admin_delete_delivery_region/);
  assert.match(migration, /is_staff\(\)/);
  assert.match(migration, /is_admin\(\)/);
  // Busca nao persiste entre rotas, concordancia e melhorias simples.
  assert.match(painel, /lastListRoute===route/);
  assert.match(painel, /list\.length===1\?' produto':' produtos'/);
  assert.match(painel, /data-toggle-password/);
  assert.match(painel, /stockSort='stock-asc'/);
  assert.match(painel, /Seção Fotos: adicione ao menos uma foto/);
  assert.match(commercial, /anúncio\(s\) vinculado\(s\)/);
});
