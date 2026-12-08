import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { brandAssetsHtml } from '../scripts/brand-assets.mjs';

for (const page of ['index', 'painel']) {
  test(`${page}.html replaces logo.svg with LogoArmin.png and eletro-armin-texto.png and adds favicon/share tags`, async () => {
    const original = await readFile(new URL(`../site/${page}.html`, import.meta.url), 'utf8');
    const html = brandAssetsHtml(original, { origin: 'https://armincolchoes.vercel.app' });
    assert.equal(html.includes('logo.svg'), false, `${page} must not reference logo.svg`);
    assert.match(html, /src="\/LogoArmin\.png"/);
    assert.match(html, /src="\/eletro-armin-texto\.png"/);
    assert.match(html, /<link rel="icon" type="image\/png" href="\/favicon\.png">/);
    assert.match(html, /<link rel="apple-touch-icon" sizes="180x180" href="\/apple-touch-icon\.png">/);
    assert.match(html, /<meta property="og:image" content="https:\/\/armincolchoes\.vercel\.app\/og-image\.png">/);
    assert.match(html, /<meta name="twitter:image" content="https:\/\/armincolchoes\.vercel\.app\/og-image\.png">/);
    assert.equal(brandAssetsHtml(html, { origin: 'https://armincolchoes.vercel.app' }), html, 'idempotent');
  });
}
