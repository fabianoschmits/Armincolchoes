import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateSeo, productJsonLd, productSlug, priceLabel, renderSeoRoute, FAQ, safeJsonLd } from '../scripts/seo.mjs';
import { createSeoHandler } from '../api/seo.mjs';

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

test('FAQ promete só 10x sem juros, sem frete nem prazo', () => {
  const text = FAQ.flat().join(' ').toLowerCase();
  assert.match(text, /10x sem juros/);
  assert.doesNotMatch(text, /12x|entrada \+|frete grátis|entrega em \d/);
});

test('build SEO gera só robots; páginas são dinâmicas', async () => {
  const dist = await mkdtemp(path.join(os.tmpdir(), 'armin-seo-'));
  const result = await generateSeo({ root, dist, env: {} });
  assert.ok(result.products >= 90, `produtos: ${result.products}`);
  const robots = await readFile(path.join(dist, 'robots.txt'), 'utf8');
  assert.match(robots, /Sitemap: https:\/\/www.eletroarmincolchoes.com.br\/sitemap\.xml/);
  assert.match(robots, /Disallow: \/painel/);
  // Nenhum arquivo estático pode sombrear as rotas dinâmicas.
  const files = await readdir(dist);
  assert.deepEqual(files.sort(), ['robots.txt']);
  const vercel = JSON.parse(await readFile(path.join(root, 'vercel.json'), 'utf8'));
  for (const source of ['/produto/:slug', '/marca/:slug', '/categoria/:slug', '/catalogo-completo', '/perguntas-frequentes', '/sitemap.xml', '/colchoes-venancio-aires']) {
    assert.ok(vercel.rewrites.some((r) => r.source === source && r.destination.startsWith('/api/seo')), source);
  }
  assert.ok(!vercel.headers.some((h) => h.source === '/api/(.*)'), 'api/seo não pode herdar noindex');
});

const liveProducts = [
  { id: 'real-2', sku: '2', brand: 'Anjos', name: 'Orthosono D33', size: 'Casal', cat: 'Colchões', price: 999.9, available: true, img: '/a.svg', images: ['/a.svg', '/b.svg'] },
  { id: 'real-3', sku: '3', brand: 'Gazin', name: 'Opala', size: 'Queen', cat: 'Camas box', price: 2000, available: true, img: '/c.svg', images: [] },
];

test('rota dinâmica reflete preço e fotos do banco ao vivo', () => {
  const { status, body } = renderSeoRoute('produto', 'anjos-orthosono-d33-casal-2', liveProducts);
  assert.equal(status, 200);
  assert.match(body, /999,90/);
  assert.match(body, /"price":"999.90"/);
  assert.match(body, /\/b\.svg/);
  const edited = [{ ...liveProducts[0], price: 1234.56, images: ['/nova.svg'], img: '/nova.svg' }, liveProducts[1]];
  const after = renderSeoRoute('produto', 'anjos-orthosono-d33-casal-2', edited);
  assert.match(after.body, /1\.234,56/);
  assert.doesNotMatch(after.body, /\/b\.svg/);
});

test('produto excluído responde 404 e some do sitemap', () => {
  const gone = renderSeoRoute('produto', 'anjos-orthosono-d33-casal-2', [liveProducts[1]]);
  assert.equal(gone.status, 404);
  assert.match(gone.body, /noindex/);
  const sitemap = renderSeoRoute('sitemap', '', [liveProducts[1]]);
  assert.equal(sitemap.status, 200);
  assert.doesNotMatch(sitemap.body, /orthosono/);
  assert.match(sitemap.body, /gazin-opala-queen-3/);
  assert.equal(renderSeoRoute('marca', 'anjos', [liveProducts[1]]).status, 404);
  assert.equal(renderSeoRoute('catalogo', '', liveProducts).status, 200);
  assert.match(renderSeoRoute('faq', '', liveProducts).body, /FAQPage/);
});

test('handler dinâmico: 503 sem banco, nunca catálogo velho', async () => {
  const run = async (handler, url) => {
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(body) { this.body = body; } };
    await handler({ method: 'GET', url, query: Object.fromEntries(new URL(url, 'http://x').searchParams) }, res);
    return res;
  };
  const ok = createSeoHandler({ fetchCatalogFn: async () => liveProducts });
  const page = await run(ok, '/api/seo?type=produto&slug=anjos-orthosono-d33-casal-2');
  assert.equal(page.statusCode, 200);
  assert.match(page.headers['Cache-Control'], /s-maxage=60/);
  const missing = await run(ok, '/api/seo?type=produto&slug=nao-existe-9');
  assert.equal(missing.statusCode, 404);
  const down = createSeoHandler({ fetchCatalogFn: async () => { throw new Error('down'); } });
  const res503 = await run(down, '/api/seo?type=sitemap');
  assert.equal(res503.statusCode, 503);
  assert.equal(res503.headers['Cache-Control'], 'no-store');
});

test('home pública é indexável e painel continua noindex', async () => {
  const index = await readFile(path.join(root, 'site/index.html'), 'utf8');
  assert.doesNotMatch(index, /noindex/);
  assert.match(index, /application\/ld\+json/);
  assert.match(index, /rel="canonical"/);
  const painel = await readFile(path.join(root, 'site/painel.html'), 'utf8');
  assert.match(painel, /noindex/);
  const vercel = JSON.parse(await readFile(path.join(root, 'vercel.json'), 'utf8'));
  assert.ok(!vercel.headers.filter(h=>h.source==='/(.*)').some(h=>h.headers.some(x=>x.key==='X-Robots-Tag')));
});

test('medida ausente nunca vira null na página do produto', () => {
  const semComprimento = { id: 'real-20631', sku: '20631', brand: 'King Koil', name: 'Base Box Victória A-19', size: 'Queen', cat: 'Bases', price: 1985, available: true, width_cm: 158, length_cm: null, height_cm: 19, img: '/x.svg', images: [] };
  const pagina = renderSeoRoute('produto', 'king-koil-base-box-victoria-a-19-queen-20631', [semComprimento]);
  assert.equal(pagina.status, 200);
  assert.doesNotMatch(pagina.body, /× null|null ×/);
  const completa = renderSeoRoute('produto', 'king-koil-base-box-victoria-a-19-queen-20631', [{ ...semComprimento, length_cm: 198 }]);
  assert.match(completa.body, /158 × 198 × 19 cm/);
  const semAltura = renderSeoRoute('produto', 'king-koil-base-box-victoria-a-19-queen-20631', [{ ...semComprimento, length_cm: 198, height_cm: null }]);
  assert.match(semAltura.body, /158 × 198 cm/);
  assert.doesNotMatch(semAltura.body, /× null|null ×/);
});

test('JSON-LD escapa </script> e U+2028 sem perder o dado',()=>{
 const payload='</script><script>alert(1)</script>\u2028&<>';
 const out=safeJsonLd({name:payload});
 assert.doesNotMatch(out,/<\/script><script>alert/);
 assert.equal(JSON.parse(out).name,payload);
 const p={id:'x1',sku:'9',brand:'Gazin',name:payload,size:'King',price:100,available:true,description:payload};
 const {body}=renderSeoRoute('produto',productSlug(p),[p]);
 assert.doesNotMatch(body,/<\/script><script>alert/);
});

test('página local de colchões em Venâncio Aires', () => {
  const { status, body } = renderSeoRoute('local', '', liveProducts);
  assert.equal(status, 200);
  assert.match(body, /Loja de colchões em Venâncio Aires/);
  assert.match(body, /FurnitureStore/);
  assert.match(body, /95800-000/);
});
