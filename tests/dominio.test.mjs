import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ORIGIN, renderSitemap, storeJsonLd } from '../scripts/seo.mjs';
import ogHandler from '../api/og-eletro-armin.mjs';

test('dominio canonico e o www novo em SEO, sitemap e JSON-LD', () => {
  assert.equal(ORIGIN, 'https://www.eletroarmincolchoes.com.br');
  assert.match(renderSitemap([]), /https:\/\/www\.eletroarmincolchoes\.com\.br\//);
  const ld = storeJsonLd();
  assert.equal(ld.url, 'https://www.eletroarmincolchoes.com.br/');
  assert.match(ld.logo, /eletro-armin-logo-horizontal\.svg$/);
  assert.match(ld.image, /og-eletro-armin\.png$/);
});

test('miniatura de compartilhamento responde PNG 1200x630 com o logo oficial', () => {
  const headers = {};
  let body;
  ogHandler({ method: 'GET' }, {
    setHeader: (k, v) => { headers[k] = v; },
    end: (b) => { body = b; },
  });
  assert.equal(headers['Content-Type'], 'image/png');
  assert.equal(body.subarray(1, 4).toString(), 'PNG');
  assert.equal(body.readUInt32BE(16), 1200);
  assert.equal(body.readUInt32BE(20), 630);
});

test('llms.txt e index apontam para o dominio novo', async () => {
  for (const file of ['site/llms.txt', 'site/index.html']) {
    const text = await readFile(new URL('../' + file, import.meta.url), 'utf8');
    assert.doesNotMatch(text, /armincolchoes\.vercel\.app/);
    assert.match(text, /www\.eletroarmincolchoes\.com\.br/);
  }
});
