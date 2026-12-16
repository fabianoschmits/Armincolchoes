import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateSeo, productJsonLd, productSlug, priceLabel, FAQ } from '../scripts/seo.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('produto sem preço não inventa oferta e mostra Consultar preço', () => {
  const p = { id: 'real-1', sku: '1', brand: 'Gazin', name: 'Lazzari', size: 'King', price: 1, available: true };
  assert.equal(priceLabel(p), 'Consultar preço');
  assert.equal(productJsonLd(p).offers, undefined);
});

test('produto com preço gera Offer BRL com disponibilidade real', () => {
  const p = { id: 'real-2', sku: '2', brand: 'Anjos', name: 'Orthosono D33', size: 'Casal', price: 999.9, available: true, img: '/x.svg' };
  const ld = productJsonLd(p);
  assert.equal(ld.offers.price, '999.90');
  assert.equal(ld.offers.priceCurrency, 'BRL');
  assert.match(ld.offers.availability, /InStock/);
  assert.equal(productSlug(p), 'anjos-orthosono-d33-casal-2');
});

test('FAQ não promete parcelamento, frete nem prazo', () => {
  const text = FAQ.flat().join(' ').toLowerCase();
  assert.doesNotMatch(text, /12x|sem juros|frete grátis|entrega em \d/);
});

test('build SEO gera páginas, sitemap e robots a partir do snapshot', async () => {
  const dist = await mkdtemp(path.join(os.tmpdir(), 'armin-seo-'));
  const result = await generateSeo({ root, dist, env: {} });
  assert.ok(result.products >= 90, `produtos: ${result.products}`);
  const robots = await readFile(path.join(dist, 'robots.txt'), 'utf8');
  assert.match(robots, /Sitemap: https:\/\/armincolchoes\.vercel\.app\/sitemap\.xml/);
  assert.match(robots, /Disallow: \/painel/);
  const sitemap = await readFile(path.join(dist, 'sitemap.xml'), 'utf8');
  assert.equal((sitemap.match(/<url>/g) || []).length, result.urls);
  assert.doesNotMatch(sitemap, /painel|#/);
  const products = await readdir(path.join(dist, 'produto'));
  assert.equal(products.length, result.products);
  const faq = await readFile(path.join(dist, 'perguntas-frequentes.html'), 'utf8');
  assert.match(faq, /FAQPage/);
  const catalog = await readFile(path.join(dist, 'catalogo-completo.html'), 'utf8');
  assert.match(catalog, /\/produto\//);
  assert.doesNotMatch(catalog, /Crediário|entrada \+/);
});

test('home pública é indexável e painel continua noindex', async () => {
  const index = await readFile(path.join(root, 'site/index.html'), 'utf8');
  assert.doesNotMatch(index, /noindex/);
  assert.match(index, /application\/ld\+json/);
  assert.match(index, /rel="canonical"/);
  const painel = await readFile(path.join(root, 'site/painel.html'), 'utf8');
  assert.match(painel, /noindex/);
  const vercel = JSON.parse(await readFile(path.join(root, 'vercel.json'), 'utf8'));
  assert.ok(!vercel.headers.some((h) => h.source === '/(.*)'));
});
