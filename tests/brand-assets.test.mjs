import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { brandAssetsHtml } from '../scripts/brand-assets.mjs';

for (const page of ['index', 'painel']) {
  test(`${page}.html replaces logo.svg with the official brand assets and adds favicon/share tags`, async () => {
    const original = await readFile(new URL(`../site/${page}.html`, import.meta.url), 'utf8');
    const html = brandAssetsHtml(original, { origin: 'https://www.eletroarmincolchoes.com.br' });
    assert.equal(html.includes('logo.svg'), false, `${page} must not reference logo.svg`);
    assert.equal(html.includes('eletro-armin-texto.png'), false, 'old wordmark must not be used');
    assert.equal(html.includes('LogoArmin.png'), false, 'old symbol must not be used');
    if (page === 'index') {
      // Site público: logo oficial horizontal no cabeçalho e vertical no rodapé.
      assert.match(html, /<img class="logo-horizontal" src="\/eletro-armin-logo-horizontal\.svg"/);
      assert.match(html, /<img class="footer-logo" src="\/eletro-armin-logo-vertical\.svg"/);
    } else {
      // Painel dos vendedores: logo oficial vertical.
      assert.match(html, /<a class="brand" href="\/painel"><img class="logo-vertical" src="\/eletro-armin-logo-vertical\.svg"/);
    }
    assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="\/favicon\.svg\?v=2">/);
    assert.match(html, /<link rel="apple-touch-icon" sizes="180x180" href="data:image\/png;base64,/);
    assert.match(html, /<meta property="og:image" content="https:\/\/www\.eletroarmincolchoes\.com\.br\/og-eletro-armin.png">/);
    assert.match(html, /<meta name="twitter:image" content="https:\/\/www\.eletroarmincolchoes\.com\.br\/og-eletro-armin.png">/);
    assert.equal(brandAssetsHtml(html, { origin: 'https://www.eletroarmincolchoes.com.br' }), html, 'idempotent');
  });
}
