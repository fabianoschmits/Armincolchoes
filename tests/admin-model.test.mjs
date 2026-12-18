import test from 'node:test';
import assert from 'node:assert/strict';
import { toProductModel, toProductPayload } from '../admin/product-model.js';

const brands = [{ id: 7, name: 'Inducol', active: true }];

test('database rows keep blank optional numbers, brand names and canonical ordered photos', () => {
  const product = toProductModel({
    id: 'p1', name: 'Produto', brand_id: 7, category: 'Colchões', technology: 'Espuma',
    price: '1290.50', old_price: null, width_cm: null, stock: 0, minimum_stock: 2,
    installments: 10, interest_free: false, featured: true, is_demo: true, status: 'draft',
    offer_start: '2026-12-08T00:00:00+00:00', offer_end: null,
    updated_at: '2026-12-07T13:14:15.123456+00:00',
    product_images: [{ position: 2, url: 'storage://armin-drafts/p1/photo.webp' }, { position: 0, url: '/catalogo/linha-0.svg' }],
    stock_movements: [{ delta: -1, reason: 'Venda', created_at: '2026-12-06T12:00:00Z' }, { delta: 2, reason: 'Reposição', created_at: '2026-12-07T12:00:00Z' }]
  }, brands);
  assert.equal(product.brand, 'Inducol');
  assert.equal(product.cat, 'Colchões');
  assert.equal(product.type, 'Espuma');
  assert.equal(product.price, 1290.5);
  assert.equal(product.old, '');
  assert.equal(product.width, '');
  assert.equal(product.sku, '');
  assert.equal(product.offerStart, '2026-12-08');
  assert.equal(product.offerEnd, '');
  assert.equal(product.updatedAt, '2026-12-07T13:14:15.123456+00:00');
  assert.equal(product.interestFree, false);
  assert.equal(product.isDemo, true);
  assert.deepEqual(product.images, ['/catalogo/linha-0.svg', 'storage://armin-drafts/p1/photo.webp']);
  assert.deepEqual(product.history.map(h => [h.delta, h.reason, h.date]), [[2, 'Reposição', '2026-12-07T12:00:00Z'], [-1, 'Venda', '2026-12-06T12:00:00Z']]);
});

test('save payload only sends commercial fields and preserves the concurrency token', () => {
  const payload = toProductPayload({
    id: 'p1', name: 'Produto', brand: 'Inducol', cat: 'Colchões', price: '99.90', old: '',
    sku: '  ', width: '', minimum: '0', installments: '12', interestFree: false,
    offerStart: '2026-12-08', offerEnd: '2026-12-09',
    images: ['storage://armin-drafts/p1/a.png', 'https://example.test/photo.jpg'],
    updatedAt: '2026-12-07T13:14:15.123456+00:00', stock: 200,
    status: 'published', isDemo: false, deletedAt: '2026-12-07', deleted_by: 'attacker', role: 'admin'
  }, brands);
  assert.equal(payload.p_product.brand_id, 7);
  assert.equal(payload.p_product.price, 99.9);
  assert.equal(payload.p_product.old_price, null);
  assert.equal(payload.p_product.sku, null);
  assert.equal(payload.p_product.width_cm, null);
  assert.equal(payload.p_product.minimum_stock, 0);
  assert.equal(payload.p_product.interest_free, false);
  assert.equal(payload.p_product.offer_start, '2026-12-08T00:00:00.000Z');
  assert.equal(payload.p_product.offer_end, '2026-12-09T00:00:00.000Z');
  assert.equal(payload.p_expected_updated_at, '2026-12-07T13:14:15.123456+00:00');
  assert.deepEqual(payload.p_images, ['storage://armin-drafts/p1/a.png', 'https://example.test/photo.jpg']);
  for (const protectedField of ['stock', 'status', 'is_demo', 'deleted_at', 'deleted_by', 'role', 'updated_at']) {
    assert.equal(Object.hasOwn(payload.p_product, protectedField), false, protectedField);
  }
  assert.equal(toProductPayload({ id: 'new' }, brands).p_expected_updated_at, null);
});

test('invalid numbers, dates, unknown brands and signed photo URLs do not become a write payload', () => {
  for (const patch of [{ price: 'abc' }, { installments: 0 }, { width: -3 }, { offerStart: '2026-02-31' }, { brand: 'Desconhecida' }, { images: ['https://project.supabase.co/storage/v1/object/sign/armin-drafts/p1/a.png?token=secret'] }]) {
    assert.throws(() => toProductPayload({ id: 'p1', ...patch }, brands), error => error.code === 'VALIDATION');
  }
});

test('full publication preview respects the same offer window as the public catalog',async()=>{
 const {previewProductRow}=await import('../admin/product-model.js');
 const model={id:'p1',brand:'Inducol',brandId:7,price:1599.9,old:1999.9,stock:2,images:['/fallback.svg'],offerStart:'2026-12-08',offerEnd:'2026-12-10'};
 assert.equal(previewProductRow(model,undefined,Date.parse('2026-12-07T12:00:00Z')).old,null);
 assert.equal(previewProductRow(model,undefined,Date.parse('2026-12-09T12:00:00Z')).old,1999.9);
 assert.equal(previewProductRow(model,undefined,Date.parse('2026-12-10T00:00:00Z')).old,null);
});

test('published revision becomes pending when commercial fields, stock or photos change',async()=>{
 const {hasUnpublishedChanges}=await import('../admin/product-model.js');
 const model={id:'p1',brand:'Inducol',brandId:7,price:1599.9,stock:2,images:['/fallback.svg']};
 const payload=toProductPayload(model,brands).p_product;
 model.publicationSnapshot={product:{...payload,stock:2},images:['/fallback.svg']};
 assert.equal(hasUnpublishedChanges(model,brands),false);
 assert.equal(hasUnpublishedChanges({...model,price:'1.699,90'},brands),true);
 assert.equal(hasUnpublishedChanges({...model,stock:3},brands),true);
 assert.equal(hasUnpublishedChanges({...model,images:['/catalogo/linha-0.svg']},brands),true);
 // Snapshot antigo sem campos criados depois: ausente = vazio, sem falso positivo.
 const legacy={...payload,stock:2};delete legacy.ean;delete legacy.warranty;delete legacy.materials;delete legacy.weight_per_person_kg;delete legacy.draft_carousel_position;
 assert.equal(hasUnpublishedChanges({...model,publicationSnapshot:{product:legacy,images:['/fallback.svg']}},brands),false);
 assert.equal(hasUnpublishedChanges({...model,ean:'789',publicationSnapshot:{product:legacy,images:['/fallback.svg']}},brands),true);
});
