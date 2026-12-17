import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { effectiveInstallments, paymentPlanLabel, paymentTermsLabel, cartPaymentLabel } from '../scripts/payment-plan.mjs';
import { buildStorefront } from '../scripts/storefront.mjs';
import { buildWhatsAppMessage } from '../scripts/whatsapp-order.mjs';
import { installmentLabel, productSlug, renderSeoRoute } from '../scripts/seo.mjs';

const appSource = await readFile(new URL('../site/app.js', import.meta.url), 'utf8');

test('fonte única 10x sem juros: parcela legada do anúncio não reduz, só teto da loja', () => {
  assert.equal(effectiveInstallments({}, undefined), 10);
  assert.equal(effectiveInstallments({ installments: 6 }, undefined), 10, 'ignora parcela legada do anúncio');
  assert.equal(effectiveInstallments({ installments: 5 }, 10), 10, 'respeita o teto da loja');
  assert.equal(effectiveInstallments({ installments: 10 }, 6), 6, 'loja pode reduzir');
  assert.equal(effectiveInstallments({ installments: 0 }, 99), 10, 'inválido volta ao padrão');
  assert.match(paymentPlanLabel({ price: 2000, available: true }), /ou 10x de R\$\s200,00 sem juros/);
  assert.match(paymentPlanLabel({ price: 2000, available: true, installments: 5, interest_free: false }), /ou 10x de R\$\s200,00 sem juros/);
  assert.match(paymentPlanLabel({ price: 2000, available: true, interestFree: false }), /10x de .* sem juros/);
  assert.equal(paymentPlanLabel({ price: 2000, available: false }), '', 'indisponível sem parcela');
  assert.equal(paymentPlanLabel({ price: 0, available: true, priceOnRequest: true }), '', 'consultar preço sem parcela');
  assert.equal(paymentTermsLabel(), 'até 10x sem juros');
  assert.equal(paymentTermsLabel(6), 'até 6x sem juros');
  assert.match(cartPaymentLabel([{ product: { price: 1000, installments: 10 } }, { product: { price: 500, installments: 5, interest_free: false } }]), /até 10x sem juros/);
  assert.match(cartPaymentLabel([{ product: { price: 1000, interestFree: false } }]), /até 10x sem juros/);
});

test('WhatsApp divulga o parcelamento da fonte única', () => {
  const item = { name: 'Modelo', brand: 'Gazin', size: 'Queen', available: true, price: 2000, installments: 10, interestFree: true };
  const text = buildWhatsAppMessage({ name: 'Maria', items: [{ product: item, quantity: 1 }], payment: 'card', delivery: 'pickup', maxInstallments: 10 });
  assert.match(text, /Cartão — parcelamento em até 10x sem juros, a confirmar com o vendedor/);
  const legacy = buildWhatsAppMessage({ name: 'Maria', items: [{ product: { ...item, installments: 5, interestFree: false }, quantity: 1 }], payment: 'card', delivery: 'pickup', maxInstallments: 10 });
  assert.match(legacy, /até 10x sem juros/);
});

test('checkout: trocar pagamento não quebra (sem #order-installments morto)', async () => {
  const generated = buildStorefront(appSource, null);
  assert.doesNotMatch(generated, /order-installments/);
  const start = generated.indexOf("document.addEventListener('change',event=>{const form=event.target.closest('#checkout')");
  assert.ok(start >= 0, 'listener do checkout existe');
  const code = generated.slice(start, generated.indexOf('\n', start));
  let listener; const result = { replaceChildren() { this.cleared = true; } }; let totals = 0;
  vm.runInNewContext(code, {
    document: { addEventListener: (type, fn) => { listener = fn; } },
    $: () => result,
    updateDeliveryTotal: () => { totals++; },
  });
  const form = {};
  listener({ target: { id: 'order-payment', value: 'card', closest: () => form } });
  assert.equal(result.cleared, true);
  assert.equal(totals, 1);
});

function guideContext(products) {
  const start = appSource.indexOf('function guideMatches');
  const end = appSource.indexOf('let quizState', start);
  const ctx = vm.createContext({ products, URLSearchParams, publicText: (v) => String(v ?? '') });
  vm.runInContext(appSource.slice(start, end), ctx);
  return ctx;
}

test('quiz sem orçamento exclui indisponíveis; base permitida pelo tipo não sai por conforto/tecnologia', () => {
  const products = [
    { id: 'colchao', cat: 'Colchões', size: 'Queen', comfort: 'Firme', type: 'Espuma', brand: 'Gazin', available: true, price: 2000 },
    { id: 'indisponivel', cat: 'Colchões', size: 'Queen', comfort: 'Firme', type: 'Espuma', brand: 'Gazin', available: false, price: 2000 },
    { id: 'base', cat: 'Bases', size: 'Queen', comfort: '', type: '', brand: 'Gazin', available: true, price: 800 },
    { id: 'consultar', cat: 'Colchões', size: 'Queen', comfort: 'Firme', type: 'Espuma', brand: 'Gazin', available: true, price: 0 },
  ];
  const ctx = guideContext(products);
  const ids = (params) => vm.runInContext(`guideMatches(new URLSearchParams(${JSON.stringify(params)})).map(p=>p.id)`, ctx);
  assert.deepEqual(ids(''), ['colchao', 'base', 'consultar'], 'sem orçamento: indisponível fora');
  assert.deepEqual(ids('comfort=Firme&type=Espuma'), ['colchao', 'base', 'consultar'], 'base sem conforto/tecnologia aplicável permanece');
  assert.deepEqual(ids('cat=Bases&comfort=Firme'), ['base'], 'tipo Bases permite a base');
  assert.deepEqual(ids('cat=Colch%C3%B5es'), ['colchao', 'consultar'], 'tipo Colchões exclui a base');
  assert.deepEqual(ids('max=3000'), ['colchao', 'base'], 'com orçamento: consultar preço fora, indisponível fora');
});

test('busca encontra SKU, cor, medida 158x198 e descrição; filtro de preço mantém Consultar preço', () => {
  const products = [
    { id: 'a', name: 'Opala', brand: 'Gazin', type: 'Molas', size: 'Queen', cat: 'Camas box', comfort: 'Firme', sku: '21932', color: 'Cinza Grafite', description: 'Pillow top de espuma viscoelástica', width: 158, length: 198, available: true, price: 2000, old: 0 },
    { id: 'b', name: 'Lazzari', brand: 'Gazin', type: 'Espuma', size: 'Casal', cat: 'Colchões', comfort: 'Macio', sku: '11111', color: 'Branco', description: 'Espuma D33', width: 138, length: 188, available: true, price: 0, old: 0 },
  ];
  let listed = [];
  const ctx = vm.createContext({
    products, URLSearchParams,
    sizes: { Solteiro: '88 × 188', Casal: '138 × 188', Queen: '158 × 198', King: '193 × 203' },
    publicText: (v) => String(v ?? ''),
    publicBrands: [{ name: 'Gazin' }],
    publicCategories: ['Camas box', 'Colchões'],
    bread: () => '', icon: () => '', options: () => '', esc: (v) => String(v ?? ''), enc: encodeURIComponent,
    grid: (list) => { listed = list.map((p) => p.id); return ''; },
  });
  const start = appSource.indexOf('function normalize');
  const end = appSource.indexOf('function detail', start);
  vm.runInContext(appSource.slice(start, end), ctx);
  const search = (q) => { ctx.catalog(new URLSearchParams(q)); return listed; };
  assert.deepEqual(search('q=21932'), ['a'], 'SKU');
  assert.deepEqual(search('q=grafite'), ['a'], 'cor');
  assert.deepEqual(search('q=158x198'), ['a'], 'medida sem espaços');
  assert.deepEqual(search('q=158%20x%20198'), ['a'], 'medida com espaços');
  assert.deepEqual(search('q=158%C3%97198'), ['a'], 'medida com ×');
  assert.deepEqual(search('q=viscoelastica'), ['a'], 'descrição sem acento');
  assert.deepEqual(search('max=100'), ['b'], 'decisão do Fabiano: filtro de preço mostra Consultar preço');
});

test('SEO rotula indisponível e respeita parcelas do anúncio', () => {
  const base = { id: '1', sku: '9', brand: 'Gazin', name: 'Opala', size: 'Queen', cat: 'Camas box', price: 2000, img: '/c.svg', images: [] };
  assert.match(installmentLabel({ ...base, available: true, installments: 5, interest_free: false }), /ou 10x de .* sem juros/, 'SEO ignora 5x legado');
  assert.equal(installmentLabel({ ...base, available: false }), '');
  const page = renderSeoRoute('produto', productSlug(base), [{ ...base, available: false }]).body;
  assert.match(page, /Produto indisponível no momento/);
  assert.doesNotMatch(page, /10x de/);
  const catalog = renderSeoRoute('catalogo', '', [{ ...base, available: false }]).body;
  assert.match(catalog, /Indisponível no momento/);
});

test('TV divulga sem juros pela fonte única e refresh de aba preserva estado', async () => {
  const tv = await readFile(new URL('../site/tv.html', import.meta.url), 'utf8');
  assert.match(tv, /ARMIN_PAYMENT_PLAN\.label\(p,tvSettings\.max_installments\)/);
  assert.match(tv, /installments:r\.installments,interestFree:r\.interest_free!==false/);
  const build = await readFile(new URL('../scripts/build.mjs', import.meta.url), 'utf8');
  assert.match(build, /ARMIN_PAYMENT_PLAN=\{label:paymentPlanLabel\}/);
  const generated = buildStorefront(appSource, null);
  assert.match(generated, /signature===catalogSignature\)return/, 'sem mudança não re-renderiza');
  assert.match(generated, /openDetails/);
  assert.match(generated, /galleryIndexes/);
  assert.match(generated, /homeInfiniteShown/);
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  assert.match(readme, /10x sem juros/);
  assert.doesNotMatch(readme, /limitado a 12|Acima de seis parcelas/);
});
