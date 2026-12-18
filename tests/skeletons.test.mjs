import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildStorefront } from '../scripts/storefront.mjs';
import { panelSkeleton, skeletonAdminCard } from '../admin/skeletons.js';

test('vitrine mostra skeleton fiel a rota enquanto o catalogo carrega', async () => {
  const source = await readFile(new URL('../site/app.js', import.meta.url), 'utf8');
  const generated = buildStorefront(source, { supabaseUrl: 'https://abcdefghijklmnopqrst.supabase.co', supabasePublishableKey: 'sb_publishable_test' });
  assert.match(generated, /app\.innerHTML=routeSkeleton\(location\.hash\)/);
  // card skeleton usa a mesma estrutura do card real
  assert.match(generated, /article class="product sk-card"/);
  assert.match(generated, /function skeletonHome\(\)/);
  assert.match(generated, /Mais conforto para sua casa/);
  assert.match(generated, /function skeletonCatalog\(\)/);
  assert.match(generated, /function skeletonDetail\(\)/);
  // lote da home e local/instantaneo: sem skeleton nem atraso artificial
  assert.doesNotMatch(generated, /next\.map\(skeletonCard\)/);
});

test('painel: skeleton por rota espelha cards e paginas reais', () => {
  const ads = panelSkeleton('anuncios');
  assert.match(ads, /Anúncios da loja/);
  assert.match(ads, /admin-grid/);
  assert.match(ads, /admin-product management-product/);
  assert.match(ads, /card-gear/);assert.doesNotMatch(ads, /card-actions|card-more-actions|Mais ações/);
  assert.match(panelSkeleton('estoque'), /admin-stock-list/);
  assert.match(panelSkeleton('inicio'), /lifecycle-stats/);
  assert.match(panelSkeleton('inicio'), /overview-card/);
  assert.match(panelSkeleton('marcas'), /management-row/);
  assert.match(panelSkeleton('estatisticas'), /metrics-summary/);
  assert.match(panelSkeleton('configuracoes'), /settings-fields/);
  assert.match(panelSkeleton('equipe'), /team-member/);
  assert.match(panelSkeleton('logs'), /audit-event/);
  assert.match(panelSkeleton('editar'), /editor-section/);
  assert.match(skeletonAdminCard(true), /stock-product/);
});
