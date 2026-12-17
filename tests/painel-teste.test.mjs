import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../admin-test/app.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../site/painel-teste.html', import.meta.url), 'utf8');
const assets = await readFile(new URL('../scripts/admin-assets.mjs', import.meta.url), 'utf8');

test('painel teste cobre todas as áreas reais', () => {
  for (const route of ['inicio','anuncios','estoque','marcas','categorias','familias','colecoes','vitrine','entregas','estatisticas','configuracoes','equipe','logs','perfil','senha'])
    assert.match(app, new RegExp(`'${route}'`));
});

test('painel teste usa backend real e build próprio', () => {
  assert.match(app, /createAdminBackend/);
  assert.match(html, /painel-teste\.js/);
  assert.match(html, /noindex/);
  assert.match(assets, /admin-test\/app\.js/);
});

test('painel teste segue o tema principal do site, sem Natal', async () => {
  const css = await readFile(new URL('../admin-test/app.css', import.meta.url), 'utf8');
  assert.match(app, /dataset\.siteTheme=theme==='azul-posts'\?'azul':'padrao'/);
  assert.match(app, /store_settings_public\?select=theme/);
  assert.doesNotMatch(app, /applySiteTheme\([^)]*celebration/);
  assert.match(css, /html\[data-site-theme="azul"\]/);
  assert.match(css, /html\[data-site-theme="padrao"\]/);
});
