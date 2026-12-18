import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { navigationGroups, navigationMarkup, activeNavigationRoute } from '../admin/workspace-ui.js';
import { listingActions, actionLabels, listingLabels } from '../admin/listing-state.js';

test('Produtos da loja reúne todos os estados dos anúncios', () => {
  const group = navigationGroups('seller').find(item => item.id === 'produtos');
  assert.equal(group.label, 'Produtos da loja');
  assert.deepEqual(group.items.map(item => item.label),
    ['Anunciados', 'Rascunhos', 'Arquivados', 'Sem estoque', 'Excluídos']);
  assert.equal(listingLabels.paused, 'Arquivados');
  const catalog = navigationGroups('seller').find(item => item.id === 'catalogo');
  assert.equal(catalog.label, 'Catálogo e estoque');
  assert.deepEqual(catalog.items.map(item => item.label),
    ['Estoque', 'Marcas', 'Categorias', 'Famílias de produtos']);
});

test('categorias começam retraídas e expandem pelo estado salvo', () => {
  const collapsed = navigationMarkup('seller');
  assert.match(collapsed, /data-nav-group="produtos" aria-expanded="false"/);
  assert.match(collapsed, /id="workspace-nav-produtos-list" hidden/);
  const expanded = navigationMarkup('seller', ['produtos', 'conta']);
  assert.match(expanded, /data-nav-group="produtos" aria-expanded="true"/);
  assert.doesNotMatch(expanded, /id="workspace-nav-produtos-list" hidden/);
  assert.match(expanded, /data-nav-group="catalogo" aria-expanded="false"/);
});

test('estado expandido é salvo por usuário e reaplicado', async () => {
  const source = await readFile(new URL('../admin/painel-admin.js', import.meta.url), 'utf8');
  assert.match(source, /localStorage\.setItem\(key,JSON\.stringify\(\[\.\.\.expanded\]\)\)/);
  assert.match(source, /navigationMarkup\(identity\.role,expandedNavGroups\(\)\)/);
  assert.match(source, /button\.dataset\.navGroup/);
});

test('rota de cada estado destaca o item certo do menu', () => {
  assert.equal(activeNavigationRoute('#/excluidos'), 'excluidos');
  assert.equal(activeNavigationRoute('#/pausados'), 'pausados');
  assert.equal(activeNavigationRoute('#/editar/123'), 'anuncios');
});

test('excluídos: engrenagem só recuperar para rascunhos e deletar por completo', async () => {
  assert.deepEqual(listingActions('deleted', true), ['restore', 'remove']);
  assert.deepEqual(listingActions('deleted', false), ['restore']);
  assert.equal(actionLabels.restore, 'Recuperar para rascunhos');
  assert.equal(actionLabels.remove, 'Deletar por completo');
  const source = await readFile(new URL('../admin/painel-admin.js', import.meta.url), 'utf8');
  assert.match(source, /const gearOptions=p\.deletedAt\?\(canManageProducts\(\)\?actions:''\)/);
  assert.match(source, /excluídos por completo do site/);
  assert.match(source, /Sim, excluir por completo do site/);
});
