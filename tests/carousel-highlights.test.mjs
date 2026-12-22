import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { buildStorefront, normalizeCatalog } from '../scripts/storefront.mjs';
import { toProductModel, toProductPayload, hasUnpublishedChanges } from '../admin/product-model.js';

const config = { supabaseUrl: 'https://abcdefghijklmnopqrst.supabase.co', supabasePublishableKey: 'sb_publishable_test' };

test('product model maps carouselPosition and draftCarouselPosition without SEO fields', () => {
  const row = {
    id: 'p1', name: 'Colchão Teste', brand_id: 1, category: 'Colchões',
    stock: 3, price: 1500, carousel_highlights: { position: 2 }, draft_carousel_position: 1,
    published_snapshot: { product: { id: 'p1', name: 'Colchão Teste', brand_id: 1, category: 'Colchões', minimum_stock: 1, installments: 10, interest_free: true, featured: false, price: 1500, stock: 3 }, images: [] }
  };
  const model = toProductModel(row, [{ id: 1, name: 'Inducol' }]);
  assert.equal(model.carouselPosition, 2);
  assert.equal(model.draftCarouselPosition, 1);
  assert.equal(model.metaTitle, undefined);
  assert.equal(model.metaDescription, undefined);
  assert.equal(hasUnpublishedChanges(model, [{ id: 1, name: 'Inducol' }]), true, 'draft carousel change is unpublished');

  const payload = toProductPayload(model, [{ id: 1, name: 'Inducol' }]);
  assert.equal(payload.p_product.draft_carousel_position, 1);
  assert.equal('meta_title' in payload.p_product, false);
  assert.equal('meta_description' in payload.p_product, false);
});

test('normalizeCatalog parses carousel_position and storefront carousel renders ordered highlights without false offers', async () => {
  const rows = normalizeCatalog([
    { id: 'a', name: 'Segundo', brand: 'Inducol', cat: 'Colchões', type: 'Espuma', size: 'Casal', available: true, price: 1200, old: 0, carousel_position: 2, img: '/fallback.svg' },
    { id: 'b', name: 'Primeiro', brand: 'Herval', cat: 'Colchões', type: 'Molas', size: 'Queen', available: true, price: 2000, old: 2500, carousel_position: 1, img: '/fallback.svg' },
    { id: 'c', name: 'Indisponível', brand: 'Ortobom', cat: 'Colchões', type: 'Espuma', size: 'King', available: false, price: 0, carousel_position: 3, img: '/fallback.svg' }
  ]);
  assert.equal(rows[0].carouselPosition, 2);
  assert.equal(rows[1].carouselPosition, 1);

  const source = await readFile(new URL('../site/app.js', import.meta.url), 'utf8');
  const generated = buildStorefront(source, config);
  const start = generated.indexOf('const defaultCarouselSlides=');
  const end = generated.indexOf('\nfunction home(', start);
  const ctx = vm.createContext({
    products: rows,
    storeSettings: {},
    sizes: {Solteiro:'88 × 188',Casal:'138 × 188',Queen:'158 × 198',King:'193 × 203'},
    productDimensions: p => ({Solteiro:'88 × 188',Casal:'138 × 188',Queen:'158 × 198',King:'193 × 203'})[p.size],
    icon: n => '<svg data-icon="'+n+'"></svg>',
    hero: '/hero.jpg',
    esc: x => x,
    brl: v => 'R$ ' + v,
    img: (s, a) => `<img src="${s}" alt="${a}">`,
    paymentPlan: () => 'ou 10x sem juros',
    priceLabel: p => p.priceOnRequest||!(p.price>1)?'Consultar preço':'R$ '+p.price
  });
  vm.runInContext(generated.slice(start, end), ctx);

  const html = ctx.carouselHTML();
  assert.match(html, /aria-label="Sono de qualidade transforma o seu dia\."/);
  assert.match(html, /aria-label="Primeiro"/);
  assert.match(html, /aria-label="Segundo"/);
  assert.doesNotMatch(html, /Indisponível/);

  const normalHighlight = ctx.offerHero(rows[0]);
  assert.match(normalHighlight, /Destaque/);
  assert.doesNotMatch(normalHighlight, /Oferta especial|class="old"/);

  const offerHighlight = ctx.offerHero(rows[1]);
  assert.match(offerHighlight, /Oferta especial/);
  assert.match(offerHighlight, /class="old"/);
});
