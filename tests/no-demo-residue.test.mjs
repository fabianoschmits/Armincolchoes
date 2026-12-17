import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { buildStorefront } from '../scripts/storefront.mjs';
import { mustReplace, assertNoResidue, BANNED_RESIDUE } from '../scripts/anchors.mjs';
import { assertProductionConfig, isProductionEnv } from '../scripts/production-config.mjs';
import { injectAdminHtml, publicAdminConfig } from '../scripts/admin-config.mjs';

const config = { supabaseUrl: 'https://abcdefghijklmnopqrst.supabase.co', supabasePublishableKey: 'sb_publishable_test' };

test('fonte da vitrine sem produtos fake/demo, sem entrega simulada e sem hotlink da home', async () => {
  const source = await readFile(new URL('../site/app.js', import.meta.url), 'utf8');
  assertNoResidue(source, 'site/app.js');
  assert.match(source, /const products=\[\];/);
  for (const image of ['hero.svg', 'feature.svg', 'guia.svg']) {
    assert.ok(source.includes('/home/' + image), image);
    await access(new URL('../site/home/' + image, import.meta.url));
  }
});

test('vitrine gerada (com e sem Supabase) não carrega resíduo demo/simulado', async () => {
  const source = await readFile(new URL('../site/app.js', import.meta.url), 'utf8');
  for (const generated of [buildStorefront(source, config), buildStorefront(source, null)]) {
    for (const banned of BANNED_RESIDUE) assert.ok(!generated.includes(banned), banned);
    assert.ok(generated.includes('/home/hero.svg'));
  }
});

test('painel demo apagado: sem painel-data, painel.js nem SVGs do catálogo demo', async () => {
  for (const gone of ['../site/painel-data.js', '../site/painel.js', '../site/catalogo/linha-0.svg']) {
    await assert.rejects(access(new URL(gone, import.meta.url)), gone);
  }
  const html = await readFile(new URL('../site/painel.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /demonstrativ|painel-data|painel\.js/);
  const injected = injectAdminHtml(html, publicAdminConfig({
    ARMIN_ADMIN_BACKEND: 'supabase',
    SUPABASE_URL: config.supabaseUrl,
    SUPABASE_PUBLISHABLE_KEY: config.supabasePublishableKey,
  }));
  assert.equal((injected.match(/src="\/painel-admin.js"/g) || []).length, 1);
  assert.ok(injected.indexOf('src="/admin-config.js"') < injected.indexOf('src="/painel-admin.js"'));
  assert.throws(() => injectAdminHtml('<html></html>', publicAdminConfig({
    ARMIN_ADMIN_BACKEND: 'supabase',
    SUPABASE_URL: config.supabaseUrl,
    SUPABASE_PUBLISHABLE_KEY: config.supabasePublishableKey,
  })), /painel|entrada/i);
});

test('âncora do build que some faz o build falhar, não publicar o antigo', () => {
  assert.equal(mustReplace('abc', 'b', 'x', 'teste'), 'axc');
  assert.throws(() => mustReplace('abc', 'zzz', 'x', 'âncora sumida'), /Âncora do build não encontrada: âncora sumida/);
  assert.throws(() => assertNoResidue('Entrega simulada: R$ 29'), /Resíduo proibido/);
});

test('build de produção sem configuração Supabase falha fechado', () => {
  assert.equal(isProductionEnv({ VERCEL_ENV: 'production' }), true);
  assert.equal(isProductionEnv({ NODE_ENV: 'production' }), true);
  assert.equal(isProductionEnv({ VERCEL_ENV: 'preview' }), false);
  assert.equal(isProductionEnv({}), false);
  const admin = { adminMode: 'supabase' };
  assert.throws(() => assertProductionConfig({ VERCEL_ENV: 'production' }, { admin: { adminMode: 'demo' }, storefront: null }), /sem configuração Supabase/);
  assert.throws(() => assertProductionConfig({ VERCEL_ENV: 'production' }, { admin, storefront: null }), /vitrine Supabase/);
  assert.throws(() => assertProductionConfig({ NODE_ENV: 'production' }, { admin: { adminMode: 'demo' }, storefront: config }), /painel Supabase/);
  assert.doesNotThrow(() => assertProductionConfig({ VERCEL_ENV: 'production' }, { admin, storefront: config }));
  assert.doesNotThrow(() => assertProductionConfig({}, { admin: { adminMode: 'demo' }, storefront: null }));
});
