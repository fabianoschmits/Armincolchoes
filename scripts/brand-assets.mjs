export function brandAssetsHtml(html, { origin = 'https://armincolchoes.vercel.app' } = {}) {
  let output = html;
  const baseOrigin = String(origin).replace(/\/+$/, '');
  const headTags = [
    '<link rel="icon" type="image/png" href="/favicon.png">',
    '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Eletro Armin">',
    '<meta property="og:title" content="Eletro Armin Colchões | Desde 1986">',
    '<meta property="og:description" content="Colchões e camas box com qualidade, conforto e atendimento direto pelo WhatsApp em Venâncio Aires.">',
    `<meta property="og:image" content="${baseOrigin}/og-image.png">`,
    '<meta property="og:image:type" content="image/png">',
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta property="og:image:alt" content="Eletro Armin — desde 1986">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="Eletro Armin Colchões | Desde 1986">',
    '<meta name="twitter:description" content="Colchões e camas box com qualidade, conforto e atendimento direto pelo WhatsApp em Venâncio Aires.">',
    `<meta name="twitter:image" content="${baseOrigin}/og-image.png">`,
    `<style id="armin-brand">
.logo{display:flex;align-items:center;gap:0;width:auto!important;flex-shrink:0}
.logo .logo-mark{display:block;width:118px;height:52px;object-fit:cover;object-position:50% 51%;flex-shrink:0}
.logo .logo-wordmark{display:block;width:auto;height:52px;max-height:none;object-fit:contain;flex-shrink:0}
.brand-logos{display:flex;align-items:center;gap:0;width:100%;max-width:180px}
.brand-logos .logo-mark{display:block;width:88px;height:40px;max-width:none;object-fit:cover;object-position:50% 51%;flex-shrink:0}
.brand-logos .logo-wordmark{display:block;width:auto;height:40px;max-width:92px;object-fit:contain;flex-shrink:0}
@media(max-width:650px){.logo{width:auto!important;max-width:170px}.logo .logo-mark{width:84px;height:38px}.logo .logo-wordmark{height:38px;max-height:none}}
</style>`
  ].join('');

  if (!output.includes('id="armin-brand"')) {
    output = output.replace('</head>', headTags + '</head>');
  }

  output = output
    .replace(/<img src="\/logo\.svg(?:\?[^"]*)?"[^>]*alt="Eletro Armin — desde 1986"[^>]*>/, '<img class="logo-mark" src="/LogoArmin.png" alt=""><img class="logo-wordmark" src="/eletro-armin-texto.png" alt="Eletro Armin — desde 1986">')
    .replace(/<img src="\/logo\.svg(?:\?[^"]*)?"[^>]*alt="Eletro Armin"[^>]*>/, '<span class="brand-logos"><img class="logo-mark" src="/LogoArmin.png" alt=""><img class="logo-wordmark" src="/eletro-armin-texto.png" alt="Eletro Armin"></span>');

  return output;
}
