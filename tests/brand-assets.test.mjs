import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { brandAssetsHtml } from '../scripts/brand-assets.mjs';

for (const page of ['index', 'painel']) {
  test(`${page}.html replaces logo.svg with the official brand assets and adds favicon/share tags`, async () => {
    const original = await readFile(new URL(`../site/${page}.html`, import.meta.url), 'utf8');
    const html = brandAssetsHtml(original, { origin: 'https://www.eletroarmincolchoes.com.br' });
    assert.equal(html.includes('logo.svg'), false, `${page} must not reference logo.svg`);
    assert.match(html, /src="\/eletro-armin-texto\.png"/);
    if (page === 'index') {
      // Site público: símbolo A + nome.
      assert.match(html, /src="\/LogoArmin\.png"/);
    } else {
      // Painel dos vendedores: somente o logo com o nome, sem o símbolo A.
      assert.equal(html.includes('LogoArmin.png'), false, 'painel must not show the A symbol');
      assert.match(html, /<a class="brand" href="\/painel"><img class="logo-wordmark" src="\/eletro-armin-texto\.png" alt="Eletro Armin">/);
    }
    assert.match(html, /<link rel="icon" type="image\/png" href="\/favicon\.png">/);
    assert.match(html, /<link rel="apple-touch-icon" sizes="180x180" href="\/apple-touch-icon\.png">/);
    assert.match(html, /<meta property="og:image" content="https:\/\/www\.eletroarmincolchoes\.com\.br\/og-eletro-armin.png">/);
    assert.match(html, /<meta name="twitter:image" content="https:\/\/www\.eletroarmincolchoes\.com\.br\/og-eletro-armin.png">/);
    assert.equal(brandAssetsHtml(html, { origin: 'https://www.eletroarmincolchoes.com.br' }), html, 'idempotent');
  });
}
