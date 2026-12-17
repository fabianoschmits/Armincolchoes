export function brandAssetsHtml(html, { origin = 'https://www.eletroarmincolchoes.com.br' } = {}) {
  let output = html;
  const baseOrigin = String(origin).replace(/\/+$/, '');
  const headTags = [
    '<link rel="icon" type="image/png" href="/favicon.png">',
    '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Eletro Armin">',
    '<meta property="og:title" content="Eletro Armin Colchões | Desde 1986">',
    '<meta property="og:description" content="A qualidade é o nosso melhor produto. Colchões e camas box em Venâncio Aires/RS, desde 1986.">',
    `<meta property="og:url" content="${baseOrigin}/">`,
    '<meta property="og:locale" content="pt_BR">',
    `<meta property="og:image" content="${baseOrigin}/og-eletro-armin.png">`,
    '<meta property="og:image:type" content="image/png">',
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta property="og:image:alt" content="Eletro Armin — A qualidade é o nosso melhor produto">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="Eletro Armin Colchões | Desde 1986">',
    '<meta name="twitter:description" content="A qualidade é o nosso melhor produto. Colchões e camas box em Venâncio Aires/RS, desde 1986.">',
    `<meta name="twitter:image" content="${baseOrigin}/og-eletro-armin.png">`,
    `<style id="armin-brand">
.logo{display:flex;align-items:center;gap:0;width:auto!important;flex-shrink:0}
.logo .logo-mark{display:block;width:118px;height:52px;object-fit:cover;object-position:50% 51%;flex-shrink:0}
.logo .logo-wordmark{display:block;width:auto;height:52px;max-height:none;object-fit:contain;flex-shrink:0}
.brand .logo-wordmark{display:block;width:170px;max-width:100%;height:auto;object-fit:contain}
@media(max-width:650px){.logo{width:auto!important;max-width:170px}.logo .logo-mark{width:84px;height:38px}.logo .logo-wordmark{height:38px;max-height:none}}
</style>`
  ].join('');

  if (!output.includes('id="armin-brand"')) {
    output = output.replace('</head>', headTags + '</head>');
  }

  output = output
    .replace(/<img src="\/logo\.svg(?:\?[^"]*)?"[^>]*alt="Eletro Armin — desde 1986"[^>]*>/, '<img class="logo-mark" src="/LogoArmin.png" alt=""><img class="logo-wordmark" src="/eletro-armin-texto.png" alt="Eletro Armin — desde 1986">')
    .replace(/<img src="\/logo\.svg(?:\?[^"]*)?"[^>]*alt="Eletro Armin"[^>]*>/, '<img class="logo-wordmark" src="/eletro-armin-texto.png" alt="Eletro Armin">');

  return output;
}
