// SEO/IA: páginas legíveis por robôs e IAs servidas dinamicamente por
// api/seo.mjs, lendo o catálogo real (Supabase catalog_showcase) ao vivo a
// cada requisição — edição/exclusão no painel reflete sem deploy. O build
// só gera o robots.txt; o snapshot scripts/seo-catalog.json serve apenas
// para testes locais do gerador.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { paymentPlanLabel, paymentTermsLabel } from './payment-plan.mjs';

export const ORIGIN = 'https://www.eletroarmincolchoes.com.br';
export const STORE = {
  name: 'Eletro Armin Colchões',
  legalName: 'Eletro Armin Comércio Ltda.',
  slogan: 'A qualidade é o nosso melhor produto',
  foundingDate: '1986',
  phone: '+55-51-3741-1802',
  whatsapp: '5551993458009',
  address: { street: 'Rua Osvaldo Aranha, 555 — Centro', city: 'Venâncio Aires', region: 'RS', postalCode: '95800-000', country: 'BR' },
  geo: { latitude: -29.60501, longitude: -52.192138 },
  maps: 'https://www.google.com/maps/search/?api=1&query=Eletro+Armin+Rua+Osvaldo+Aranha+555+Ven%C3%A2ncio+Aires+RS',
  instagram: 'https://www.instagram.com/eletroarmin/',
  facebook: 'https://www.facebook.com/eletroarmin/',
  brands: ['Anjos', 'Gazin', 'Inducol', 'King Koil', 'Pikolin', 'Probom'],
};

export const FAQ = [
  ['Onde comprar colchão em Venâncio Aires?', 'Na Eletro Armin, loja de colchões na Rua Osvaldo Aranha, 555 — Centro, em Venâncio Aires/RS, desde 1986. Veja o catálogo online, peça pelo WhatsApp (51) 99345-8009 ou venha experimentar na loja.'],
  ['Qual loja de colchões tem em Venâncio Aires?', 'A Eletro Armin é uma loja física de colchões, camas box e bases em Venâncio Aires/RS, com catálogo online das marcas Anjos, Gazin, Inducol, King Koil, Pikolin e Probom e parcelamento em até 10x sem juros nos produtos com preço publicado.'],
  ['Onde fica a Eletro Armin?', 'A loja física fica na Rua Osvaldo Aranha, 555 — Centro, em Venâncio Aires/RS. Telefone (51) 3741-1802 e WhatsApp (51) 99345-8009.'],
  ['Posso comprar pelo site?', 'O site é o catálogo online da loja: você escolhe os produtos, adiciona ao carrinho e envia pelo WhatsApp para solicitar um orçamento a um vendedor. Não há pagamento pelo site. Também é possível comprar pessoalmente na loja física.'],
  ['Quais marcas a Eletro Armin trabalha?', 'O catálogo atual tem colchões, camas box, bases e acessórios das marcas Anjos, Gazin, Inducol, King Koil, Pikolin e Probom.'],
  ['Quais tamanhos de colchão vocês têm?', 'Solteiro (88 × 188 cm), Casal (138 × 188 cm), Queen (158 × 198 cm) e King (193 × 203 cm), conforme o modelo. As medidas exatas, incluindo a altura, aparecem na página de cada produto.'],
  ['O preço do site é o preço final?', 'Os preços do catálogo são referência e estão sujeitos à confirmação do vendedor, assim como a disponibilidade em estoque. Produtos exibidos como "Consultar preço" ainda não têm preço publicado: solicite o valor pelo WhatsApp, telefone ou na loja.'],
  ['Quais são as condições de pagamento?', 'Os produtos podem ser parcelados em '+paymentTermsLabel()+'. O valor final e a forma de pagamento são confirmados com o vendedor pelo WhatsApp, telefone ou na loja.'],
  ['Vocês entregam? Qual é o prazo e o frete?', 'Entrega, retirada, prazos e valores são combinados com o vendedor no momento do orçamento, conforme a cidade e o produto.'],
  ['Como escolho o colchão certo para mim?', 'Use o questionário "Encontre seu colchão" no site, que indica modelos compatíveis pelo tamanho, conforto, tecnologia, tipo, marca e orçamento. Você também pode comparar até 3 modelos lado a lado ou falar com um vendedor pelo WhatsApp.'],
  ['Como cuido do meu colchão?', 'Gire o colchão trocando a posição da cabeça com a dos pés conforme o manual, use protetor adequado, mantenha o quarto arejado e use uma base firme e compatível. Veja a página de Boas práticas no site para o guia completo.'],
];

export const slugify = (value) => String(value ?? '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export const productSlug = (p) => slugify([p.brand, p.name, p.size, p.sku || p.id].filter(Boolean).join(' '));
export const hasPrice = (p) => Number.isFinite(Number(p.price)) && Number(p.price) > 1;
export const priceLabel = (p) => hasPrice(p)
  ? Number(p.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  : 'Consultar preço';
// Fonte única (payment-plan): respeita parcelas/sem-juros do anúncio,
// com teto padrão da loja; indisponível não divulga parcela.
export const installmentLabel = (p, storeMax) => paymentPlanLabel(p, storeMax);
export const isUnavailable = (p) => p?.available === false;
const cleanDesc = (v) => String(v ?? '').replace(/\s*Valor a combinar com o vendedor\.?/gi, '').replace(/Crediário:[^.]*\.?/gi, '').trim();
export const safeJsonLd=(value)=>JSON.stringify(value).replace(/[<>&\u2028\u2029]/g,(c)=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Medidas só com largura e comprimento reais; altura entra quando existe.
// Nunca interpolar medida ausente (ex.: "158 × null × 19 cm").
const measures = (p) => Number(p.width_cm) > 0 && Number(p.length_cm) > 0
  ? `${p.width_cm} × ${p.length_cm}${Number(p.height_cm) > 0 ? ` × ${p.height_cm}` : ''} cm` : null;
const waLink = (text) => `https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent(text)}`;
export const productImages = (p) => [...new Set([p.img, ...(Array.isArray(p.images) ? p.images : [])]
  .filter((v) => typeof v === 'string' && v))];
const absUrl = (v) => (v.startsWith('/') ? ORIGIN + v : v);
// og:image must be raster (WhatsApp/Facebook ignore SVG). Product photos are
// SVG wrappers around a JPEG: /api/og-product extracts the embedded raster.
const isRaster = (v) => /^\/api\/product-image\?/.test(v) || /\.(?:jpe?g|png|webp)(?:\?|$)/i.test(v);
export const ogImage = (p) => {
  const images = productImages(p);
  const raster = images.find(isRaster);
  if (raster) return absUrl(raster);
  if (images.some((v) => /^\/(?:produtos-reais\/|catalogo\/)[a-z0-9/_-]+\.svg$/i.test(v))) return `${ORIGIN}/api/og-product?id=${encodeURIComponent(p.id)}`;
  return `${ORIGIN}/og-eletro-armin.png`;
};
const absImg = ogImage;

export function storeJsonLd() {
  return {
    '@type': ['Store', 'FurnitureStore'],
    description: 'Loja de colchões, camas box e bases em Venâncio Aires/RS desde 1986. Catálogo online e atendimento pelo WhatsApp ou na loja física.',
    '@id': `${ORIGIN}/#loja`,
    name: STORE.name,
    legalName: STORE.legalName,
    slogan: STORE.slogan,
    foundingDate: STORE.foundingDate,
    url: `${ORIGIN}/`,
    logo: `${ORIGIN}/eletro-armin-logo-horizontal.svg`,
    image: `${ORIGIN}/og-eletro-armin.png`,
    telephone: STORE.phone,
    address: {
      '@type': 'PostalAddress',
      streetAddress: STORE.address.street,
      addressLocality: STORE.address.city,
      addressRegion: STORE.address.region,
      postalCode: STORE.address.postalCode,
      addressCountry: STORE.address.country,
    },
    geo: { '@type': 'GeoCoordinates', latitude: STORE.geo.latitude, longitude: STORE.geo.longitude },
    hasMap: STORE.maps,
    areaServed: { '@type': 'City', name: 'Venâncio Aires' },
    currenciesAccepted: 'BRL',
    paymentAccepted: 'Cartão de crédito em até 10x sem juros, Pix e dinheiro (condições confirmadas com o vendedor)',
    sameAs: [STORE.instagram, STORE.facebook],
    brand: STORE.brands.map((name) => ({ '@type': 'Brand', name })),
    contactPoint: { '@type': 'ContactPoint', telephone: STORE.phone, contactType: 'sales', areaServed: 'BR', availableLanguage: 'pt-BR' },
  };
}

export function faqJsonLd() {
  return {
    '@type': 'FAQPage',
    mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
}

export function productJsonLd(p) {
  const url = `${ORIGIN}/produto/${productSlug(p)}`;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: [p.brand, p.name, p.size].filter(Boolean).join(' '),
    description: cleanDesc(p.description) || `${p.name} da ${p.brand} na Eletro Armin, em Venâncio Aires/RS.`,
    image: [...new Set([ogImage(p), ...productImages(p).map(absUrl)])],
    url,
    sku: p.sku || undefined,
    category: p.cat || undefined,
    brand: { '@type': 'Brand', name: p.brand },
    ...(p.color ? { color: p.color } : {}),
  };
  if (hasPrice(p)) {
    ld.offers = {
      '@type': 'Offer',
      url,
      priceCurrency: 'BRL',
      price: Number(p.price).toFixed(2),
      availability: p.available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      seller: { '@id': `${ORIGIN}/#loja` },
    };
  }
  return ld;
}

const CSS = `*{box-sizing:border-box}body{margin:0;font-family:'DM Sans',system-ui,sans-serif;background:#faf7f0;color:#24304d;line-height:1.55}
a{color:#0b4da2}header{background:#fff;border-bottom:1px solid #e7dfd2;padding:14px 20px}
header a{font-family:Georgia,serif;font-size:22px;color:#1b2f6b;text-decoration:none;font-weight:700}
nav.crumbs{max-width:1080px;margin:14px auto 0;padding:0 20px;font-size:13px;color:#6b7280}
main{max-width:1080px;margin:0 auto;padding:18px 20px 40px}h1{font-family:Georgia,serif;color:#1b2f6b;line-height:1.15}
.price{font-size:30px;font-weight:800;color:#1b2f6b}.note{color:#6b7280;font-size:14px}
.cta{display:inline-block;background:#1b2f6b;color:#fff;padding:13px 22px;border-radius:10px;text-decoration:none;font-weight:700;margin:8px 8px 8px 0}
.cta.wa{background:#0e743c}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:16px}
.card{background:#fff;border:1px solid #e7dfd2;border-radius:14px;padding:14px}.card img{width:100%;height:170px;object-fit:cover;border-radius:10px;background:#f1eadd}.card h3{margin:10px 0 4px;font-size:16px}.card .price{font-size:19px}
table{border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden}td,th{padding:9px 14px;border-bottom:1px solid #eee5d5;text-align:left}
.hero img{max-width:640px;width:100%;border-radius:16px}.gallery{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0}.gallery img{width:180px;height:140px;object-fit:cover;border-radius:12px;background:#f1eadd}footer{background:#1b2f6b;color:#dbe4f5;padding:26px 20px;margin-top:30px}
footer a{color:#fff}.social{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.social a{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 14px;border:1px solid #ffffff40;border-radius:999px;text-decoration:none;font-weight:600}.social svg{width:19px;height:19px}.wrap{max-width:1080px;margin:0 auto}details{background:#fff;border:1px solid #e7dfd2;border-radius:12px;padding:14px 18px;margin:10px 0}
summary{font-weight:700;color:#1b2f6b;cursor:pointer}`;

function page({ title, description, canonical, jsonLd, crumbs, body, ogType = 'website', image = `${ORIGIN}/og-eletro-armin.png` }) {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}"><meta name="robots" content="index,follow">
<meta property="og:type" content="${ogType}"><meta property="og:site_name" content="Eletro Armin">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}"><meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${esc(image)}">
<link rel="icon" type="image/svg+xml" href="/favicon.svg?v=2"><style>${CSS}</style>
<script type="application/ld+json">${safeJsonLd(jsonLd)}</script></head>
<body><header><a href="/"><img src="/eletro-armin-logo-horizontal.svg" alt="Eletro Armin — A qualidade é o nosso melhor produto" style="height:56px;width:auto;max-width:82vw;object-fit:contain;vertical-align:middle"></a> <span class="note">desde 1986 · Venâncio Aires/RS</span></header>
${crumbs ? `<nav class="crumbs">${crumbs}</nav>` : ''}
<main>${body}</main>
<footer><div class="wrap"><p><strong>Eletro Armin</strong> — ${esc(STORE.slogan)}.<br>
${esc(STORE.address.street)}, ${esc(STORE.address.city)}/${esc(STORE.address.region)} ·
<a href="tel:+555137411802">(51) 3741-1802</a> · <a href="${waLink('Olá! Vim pelo site da Eletro Armin.')}">WhatsApp (51) 99345-8009</a></p>
<p class="social"><a href="${STORE.instagram}" target="_blank" rel="noopener noreferrer" aria-label="Instagram da Eletro Armin (@eletroarmin)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor" stroke="none"/></svg><span>@eletroarmin</span></a><a href="${STORE.facebook}" target="_blank" rel="noopener noreferrer" aria-label="Facebook da Eletro Armin"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 8.5V6.8c0-.8.5-1 1-1h2.5V2.5H14c-2.5 0-3.5 1.8-3.5 4v2H8v3.5h2.5v9.5H14V12h2.6l.4-3.5H14Z"/></svg><span>Facebook</span></a></p>
<p><a href="/colchoes-venancio-aires">Colchões em Venâncio Aires</a> · <a href="/catalogo-completo">Catálogo completo</a> · <a href="/perguntas-frequentes">Perguntas frequentes</a> · <a href="/#/catalogo">Catálogo interativo</a> · <a href="/#/cuidados">Boas práticas</a></p>
<p class="note">Catálogo online da loja física. Preços e disponibilidade sujeitos à confirmação do vendedor.</p></div></footer>
</body></html>`;
}

const card = (p) => `<article class="card"><a href="/produto/${productSlug(p)}"><img src="${esc(p.img || '/og-eletro-armin.png')}" alt="${esc([p.brand, p.name, p.size].filter(Boolean).join(' '))}" loading="lazy"></a>
<h3><a href="/produto/${productSlug(p)}">${esc(p.brand)} ${esc(p.name)}</a></h3>
<p class="note">${esc([p.size, measures(p)].filter(Boolean).join(' · '))}</p>
<p class="price">${priceLabel(p)}</p>${isUnavailable(p) ? '<p class="note"><strong>Indisponível no momento</strong> — consulte a loja sobre reposição.</p>' : installmentLabel(p) ? `<p class="note">${installmentLabel(p)}</p>` : ''}</article>`;

const sortProducts = (list) => [...list].sort((a, b) =>
  (hasPrice(a) ? 0 : 1) - (hasPrice(b) ? 0 : 1) ||
  (a.cat === 'Camas box' ? 0 : 1) - (b.cat === 'Camas box' ? 0 : 1) ||
  String(a.brand).localeCompare(String(b.brand), 'pt-BR') ||
  String(a.name).localeCompare(String(b.name), 'pt-BR'));


const CATALOG_SELECT = 'id,name,brand,cat,size,comfort,description,width_cm,length_cm,height_cm,color,available,price,old,img,images,sku,installments,interest_free';

// Busca ao vivo no Supabase. Lança erro se não conseguir: a página dinâmica
// responde 503 em vez de servir catálogo velho (produto excluído não pode
// continuar no ar por fallback).
export async function fetchCatalogLive(env = process.env, fetchFn = fetch) {
  const url = env.SUPABASE_URL, key = env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Supabase não configurado');
  const res = await fetchFn(`${url}/rest/v1/catalog_showcase?select=${CATALOG_SELECT}&order=brand.asc,name.asc`,
    { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!res.ok) throw new Error(`Supabase respondeu ${res.status}`);
  const rows = await res.json();
  if (!Array.isArray(rows)) throw new Error('Catálogo inválido');
  return sortProducts(rows);
}

export async function fetchCatalog(root, env = process.env) {
  try {
    return { products: await fetchCatalogLive(env), source: 'supabase' };
  } catch (e) { console.warn('SEO: falha ao buscar catálogo, usando snapshot.', e.message); }
  const snapshot = JSON.parse(await readFile(path.join(root, 'scripts/seo-catalog.json'), 'utf8'));
  return { products: sortProducts(snapshot), source: 'snapshot' };
}

export function renderProductPage(p, sorted) {
  const slug = productSlug(p);
  const title = `${p.brand} ${p.name}${p.size ? ` ${p.size}` : ''} | Eletro Armin Venâncio Aires`;
  const desc = `${p.brand} ${p.name}${p.size ? ` tamanho ${p.size}` : ''}${measures(p) ? ` (${measures(p)})` : ''} na Eletro Armin, Venâncio Aires/RS. ${isUnavailable(p) ? 'Produto indisponível no momento: consulte a loja sobre reposição.' : hasPrice(p) ? `${priceLabel(p)} de referência, ${installmentLabel(p)}.` : 'Consulte o preço com o vendedor.'} Peça pelo WhatsApp (51) 99345-8009.`;
  const specs = [['Marca', p.brand], ['Categoria', p.cat], ['Tamanho', p.size], ['Medidas', measures(p)],
    ['Conforto', p.comfort], ['Cor', p.color], ['Código de referência', p.sku]]
    .filter(([, v]) => v).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
  const related = sorted.filter((o) => o.brand === p.brand && o.id !== p.id).slice(0, 4);
  const images = productImages(p);
  return page({
    title, description: desc, canonical: `${ORIGIN}/produto/${slug}`, ogType: 'product',
    image: absImg(p), jsonLd: productJsonLd(p),
    crumbs: `<a href="/">Início</a> › <a href="/catalogo-completo">Catálogo</a> › <a href="/marca/${slugify(p.brand)}">${esc(p.brand)}</a> › ${esc(p.name)}`,
    body: `<h1>${esc(p.brand)} ${esc(p.name)}${p.size ? ` — ${esc(p.size)}` : ''}</h1>
<div class="hero"><img src="${esc(images[0] || '/og-eletro-armin.png')}" alt="${esc(title)}"></div>
${images.length > 1 ? `<div class="gallery">${images.slice(1).map((src) => `<img src="${esc(src)}" alt="${esc(title)}" loading="lazy">`).join('')}</div>` : ''}
<p class="price">${priceLabel(p)}</p>
${isUnavailable(p) ? '<p class="note"><strong>Produto indisponível no momento.</strong> Este modelo permanece no catálogo: consulte a loja sobre reposição.</p>' : installmentLabel(p) ? `<p class="note">${installmentLabel(p)}</p>` : ''}
<p class="note">${hasPrice(p) ? 'Preço de referência do catálogo, sujeito à confirmação do vendedor.' : 'Este produto ainda não tem preço publicado: consulte o valor com o vendedor.'} Disponibilidade em estoque a confirmar.</p>
<p>${esc(cleanDesc(p.description))}</p>
<table>${specs}</table>
<p><a class="cta wa" href="${waLink(`Olá! Tenho interesse no ${p.brand} ${p.name}${p.size ? ` ${p.size}` : ''}${p.sku ? ` (cód. ${p.sku})` : ''} que vi no site.`)}">Pedir pelo WhatsApp</a>
<a class="cta" href="/#/produto/${encodeURIComponent(p.id)}">Ver no catálogo interativo</a></p>
${related.length ? `<h2>Outros modelos ${esc(p.brand)}</h2><div class="grid">${related.map(card).join('')}</div>` : ''}`,
  });
}

const groupBy = (sorted, key) => {
  const map = new Map();
  for (const p of sorted) {
    const value = p[key];
    if (!value) continue;
    if (!map.has(value)) map.set(value, []);
    map.get(value).push(p);
  }
  return map;
};

export function renderLocalPage(sorted) {
  const byBrand = groupBy(sorted, 'brand'), byCat = groupBy(sorted, 'cat');
  const featured = sorted.filter((p) => p.available !== false).slice(0, 12);
  return page({
    title: 'Loja de colchões em Venâncio Aires | Eletro Armin',
    description: 'Eletro Armin: loja de colchões, camas box e bases em Venâncio Aires/RS desde 1986. Anjos, Gazin, Inducol, King Koil, Pikolin e Probom em até 10x sem juros. Rua Osvaldo Aranha, 555 — Centro.',
    canonical: `${ORIGIN}/colchoes-venancio-aires`,
    jsonLd: { '@context': 'https://schema.org', '@graph': [storeJsonLd(), faqJsonLd()] },
    crumbs: `<a href="/">Início</a> › Colchões em Venâncio Aires`,
    body: `<h1>Loja de colchões em Venâncio Aires</h1>
<p>A <strong>Eletro Armin</strong> é a loja de colchões da Rua Osvaldo Aranha, 555 — Centro, em Venâncio Aires/RS, desde 1986. São ${sorted.length} produtos no catálogo online: colchões, camas box, bases e acessórios para você escolher, experimentar na loja e decidir com calma.</p>
<p>Marcas: ${[...byBrand.keys()].map((b) => `<a href="/marca/${slugify(b)}">${esc(b)}</a>`).join(' · ')}</p>
<p>Categorias: ${[...byCat.keys()].map((c) => `<a href="/categoria/${slugify(c)}">${esc(c)}</a>`).join(' · ')}</p>
<p>Parcelamento em até <strong>10x sem juros</strong> nos produtos com preço publicado. A compra é concluída com um vendedor, pelo WhatsApp ou pessoalmente na loja — não há pagamento pelo site.</p>
<p><a class="cta wa" href="${waLink('Olá! Procuro um colchão em Venâncio Aires e vim pelo site da Eletro Armin.')}">Pedir pelo WhatsApp</a> <a class="cta" href="${STORE.maps}">Como chegar à loja</a></p>
<h2>Colchões e camas box em destaque</h2><div class="grid">${featured.map(card).join('')}</div>
<p><a href="/catalogo-completo">Ver o catálogo completo</a> · <a href="/perguntas-frequentes">Perguntas frequentes</a></p>`,
  });
}

export function renderBrandPage(brand, list) {
  return page({
    title: `Colchões ${brand} em Venâncio Aires | Eletro Armin`,
    description: `Modelos ${brand} do catálogo da Eletro Armin em Venâncio Aires/RS: ${list.length} produtos com tamanhos e preços de referência. Peça pelo WhatsApp (51) 99345-8009.`,
    canonical: `${ORIGIN}/marca/${slugify(brand)}`,
    jsonLd: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: `Colchões ${brand}`, url: `${ORIGIN}/marca/${slugify(brand)}`, isPartOf: { '@id': `${ORIGIN}/#loja` } },
    crumbs: `<a href="/">Início</a> › <a href="/catalogo-completo">Catálogo</a> › ${esc(brand)}`,
    body: `<h1>Colchões e camas ${esc(brand)}</h1><p>${list.length} produtos ${esc(brand)} no catálogo da Eletro Armin, em Venâncio Aires/RS. Preços de referência, sujeitos à confirmação do vendedor.</p><div class="grid">${list.map(card).join('')}</div>`,
  });
}

export function renderCategoryPage(cat, list) {
  return page({
    title: `${cat} em Venâncio Aires | Eletro Armin`,
    description: `${cat} no catálogo da Eletro Armin em Venâncio Aires/RS: ${list.length} produtos das marcas ${STORE.brands.join(', ')}. Peça pelo WhatsApp (51) 99345-8009.`,
    canonical: `${ORIGIN}/categoria/${slugify(cat)}`,
    jsonLd: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: cat, url: `${ORIGIN}/categoria/${slugify(cat)}`, isPartOf: { '@id': `${ORIGIN}/#loja` } },
    crumbs: `<a href="/">Início</a> › <a href="/catalogo-completo">Catálogo</a> › ${esc(cat)}`,
    body: `<h1>${esc(cat)}</h1><p>${list.length} produtos nesta categoria. Preços de referência, sujeitos à confirmação do vendedor.</p><div class="grid">${list.map(card).join('')}</div>`,
  });
}

export function renderCatalogPage(sorted) {
  const byBrand = groupBy(sorted, 'brand'), byCat = groupBy(sorted, 'cat');
  return page({
    title: 'Catálogo completo de colchões | Eletro Armin Venâncio Aires',
    description: `Todos os ${sorted.length} produtos do catálogo da Eletro Armin em Venâncio Aires/RS: colchões, camas box, bases e acessórios ${STORE.brands.join(', ')}.`,
    canonical: `${ORIGIN}/catalogo-completo`,
    jsonLd: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Catálogo completo', url: `${ORIGIN}/catalogo-completo`, isPartOf: { '@id': `${ORIGIN}/#loja` } },
    crumbs: `<a href="/">Início</a> › Catálogo completo`,
    body: `<h1>Catálogo completo</h1><p>${sorted.length} produtos · marcas: ${[...byBrand.keys()].map((b) => `<a href="/marca/${slugify(b)}">${esc(b)}</a>`).join(' · ')}</p>
<p>Categorias: ${[...byCat.keys()].map((c) => `<a href="/categoria/${slugify(c)}">${esc(c)}</a>`).join(' · ')}</p>
<div class="grid">${sorted.map(card).join('')}</div>`,
  });
}

export function renderFaqPage() {
  return page({
    title: 'Perguntas frequentes | Eletro Armin Colchões',
    description: 'Onde fica a Eletro Armin, como comprar pelo WhatsApp, marcas, tamanhos, preços, pagamento, entrega e cuidados com o colchão.',
    canonical: `${ORIGIN}/perguntas-frequentes`,
    jsonLd: { '@context': 'https://schema.org', ...faqJsonLd() },
    crumbs: `<a href="/">Início</a> › Perguntas frequentes`,
    body: `<h1>Perguntas frequentes</h1>${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
<p><a class="cta wa" href="${waLink('Olá! Vim pelo site da Eletro Armin e quero atendimento.')}">Falar com um vendedor</a></p>`,
  });
}

export function catalogUrls(sorted) {
  const urls = [`${ORIGIN}/`, `${ORIGIN}/colchoes-venancio-aires`, `${ORIGIN}/catalogo-completo`, `${ORIGIN}/perguntas-frequentes`];
  for (const p of sorted) urls.push(`${ORIGIN}/produto/${productSlug(p)}`);
  for (const brand of groupBy(sorted, 'brand').keys()) urls.push(`${ORIGIN}/marca/${slugify(brand)}`);
  for (const cat of groupBy(sorted, 'cat').keys()) urls.push(`${ORIGIN}/categoria/${slugify(cat)}`);
  return urls;
}

export function renderSitemap(sorted) {
  const today = new Date().toISOString().slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    catalogUrls(sorted).map((u) => `<url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join('\n') + '\n</urlset>\n';
}

export function renderNotFoundPage() {
  return `<!doctype html>\n<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n<title>Página não encontrada | Eletro Armin</title><meta name="robots" content="noindex,nofollow"><style>${CSS}</style></head>\n<body><header><a href="/">Eletro Armin Colchões</a></header><main><h1>Página não encontrada</h1>\n<p>Este produto ou página não está mais no catálogo.</p>\n<p><a class="cta" href="/catalogo-completo">Ver o catálogo completo</a></p></main></body></html>`;
}

// Resolve uma rota SEO dinâmica contra o catálogo ao vivo.
// Retorna { status, contentType, body }.
export function renderSeoRoute(type, slug, sorted) {
  const html = (body, status = 200) => ({ status, contentType: 'text/html; charset=utf-8', body });
  if (type === 'produto') {
    const p = sorted.find((item) => productSlug(item) === slug);
    return p ? html(renderProductPage(p, sorted)) : html(renderNotFoundPage(), 404);
  }
  if (type === 'marca') {
    const entry = [...groupBy(sorted, 'brand')].find(([brand]) => slugify(brand) === slug);
    return entry ? html(renderBrandPage(entry[0], entry[1])) : html(renderNotFoundPage(), 404);
  }
  if (type === 'categoria') {
    const entry = [...groupBy(sorted, 'cat')].find(([cat]) => slugify(cat) === slug);
    return entry ? html(renderCategoryPage(entry[0], entry[1])) : html(renderNotFoundPage(), 404);
  }
  if (type === 'local') return html(renderLocalPage(sorted));
  if (type === 'catalogo') return html(renderCatalogPage(sorted));
  if (type === 'faq') return html(renderFaqPage());
  if (type === 'sitemap') return { status: 200, contentType: 'application/xml; charset=utf-8', body: renderSitemap(sorted) };
  return html(renderNotFoundPage(), 404);
}

// Build: só o robots.txt é estático. Produto/marca/categoria/catálogo/FAQ/
// sitemap são servidos por api/seo.mjs lendo o banco ao vivo (rewrites no
// vercel.json), então nenhum arquivo estático pode sombrear essas rotas.
export async function generateSeo({ root, dist, env = process.env } = {}) {
  const { products, source } = await fetchCatalog(root, env);
  await mkdir(dist, { recursive: true });
  await writeFile(path.join(dist, 'robots.txt'),
    `User-agent: *\nAllow: /\nDisallow: /painel\nDisallow: /api/\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
  return { products: products.length, urls: catalogUrls(products).length, source };
}
