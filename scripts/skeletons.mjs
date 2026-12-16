// Skeletons fieis ao layout real da vitrine (pedido Fabiano 16/12): cada
// placeholder usa as mesmas classes/estrutura do que vai aparecer
// (hero, benefits, sizes, feature, section, grid, product card, detail,
// brandtile), so trocando texto/foto por barras .sk. Nada inventado.
export const skeletonHelpers = `
function skLine(w,extra){return '<span class="sk sk-line '+(w||'sk-w70')+(extra?' '+extra:'')+'" aria-hidden="true"></span>'}
function skeletonCard(){return '<article class="product sk-card" aria-hidden="true"><figure><div class="sk sk-fill"></div></figure><div class="body"><div class="meta">'+skLine('sk-w40')+'</div><h3>'+skLine('sk-w90')+skLine('sk-w60')+'</h3><div class="price-slot"></div><div class="price">'+skLine('sk-w50','sk-line-lg')+'</div><div class="install">'+skLine('sk-w70')+'</div><div class="btn out small sk-btn" aria-hidden="true"></div><label class="checklabel">'+skLine('sk-w40')+'</label></div></article>'}
function skeletonGrid(n){return '<div class="grid" aria-hidden="true">'+Array.from({length:n||8},skeletonCard).join('')+'</div>'}
function skeletonSection(title,n){return '<section class="wrap section"><div class="section-head"><h2>'+title+'</h2></div>'+skeletonGrid(n||4)+'</section>'}
function skeletonBrandTiles(n){return '<div class="brandgrid brandtrack" aria-hidden="true">'+Array.from({length:n||6},()=>'<div class="brandtile"><div class="brandart"><div class="sk sk-fill"></div></div><span>'+skLine('sk-w50')+'</span></div>').join('')+'</div>'}
function skeletonHome(){return '<div class="herocarousel" aria-label="Destaques da loja"><div class="hero-stage"><section class="hero"><div class="copy"><div class="eyebrow">O conforto que você merece</div><h1>Sono de qualidade transforma o seu dia.</h1><div class="redline"></div><p>Colchões que combinam tecnologia, conforto e durabilidade.</p><span class="btn sk-btn" aria-hidden="true"></span></div><div class="hero-photo"><div class="sk sk-fill" aria-hidden="true"></div><div class="anniv"><strong>40</strong> anos<small>DESDE 1986</small></div></div></section></div></div>'
 +'<div class="wrap benefits">'+['Mais conforto para o seu sono','Diversos modelos e tecnologias','Marcas reconhecidas'].map(t=>'<div class="benefit"><span>'+t+'</span></div>').join('')+'</div>'
 +'<section class="wrap section"><div class="section-head"><h2>Escolha por tamanho</h2></div><div class="sizes">'+Object.entries(sizes).map(([s,d])=>'<span class="sizebox"><strong>'+s+'</strong><small>'+d+' cm</small></span>').join('')+'</div></section>'
 +'<section class="wrap feature"><div class="sk sk-fill sk-feature" aria-hidden="true"></div><div class="copy"><div class="eyebrow desktop">Conheça nossa seleção</div><h2>Qualidade e durabilidade para o seu descanso.</h2><div class="redline"></div><span class="btn out sk-btn" aria-hidden="true"></span></div></section>'
 +skeletonSection('Novidades',4)
 +'<section class="heritage"><div class="wrap"><div class="num">40</div><div><h2>Uma história de confiança.</h2><p>Desde 1986, fazendo parte da vida das famílias de Venâncio Aires.</p></div></div></section>'
 +'<section class="wrap section brandsection"><div class="section-head"><h2>Marcas para o seu descanso</h2></div>'+skeletonBrandTiles(6)+'</section>'
 +skeletonSection('Mais conforto para sua casa',8)}
function skeletonCatalog(){return '<div class="wrap catalogpage"><div class="bread">Início / Catálogo</div><div class="catalogintro"><div class="eyebrow">O descanso começa aqui</div><h1>Encontre seu colchão</h1><p>Escolha o modelo que combina com você.</p></div><section class="searchzone" aria-hidden="true"><div class="basicsearch"><div class="sk sk-field"></div><div class="sk sk-field sk-field-btn"></div></div></section>'+skeletonGrid(8)+'</div>'}
function skeletonDetail(){return '<div class="wrap"><div class="bread">Início / '+skLine('sk-w30')+'</div><div class="detail"><div class="detail-image"><div class="sk sk-fill sk-detail" aria-hidden="true"></div></div><div><div class="eyebrow">'+skLine('sk-w40')+'</div><h1>'+skLine('sk-w90','sk-line-xl')+skLine('sk-w60','sk-line-xl')+'</h1><p>'+skLine('sk-w90')+skLine('sk-w70')+'</p><div class="price">'+skLine('sk-w50','sk-line-lg')+'</div><div class="redline"></div><strong>Tamanho selecionado</strong><div class="chips"><span class="chip selected">'+skLine('sk-w50')+'</span></div><span class="btn sk-btn" aria-hidden="true"></span> <span class="btn out sk-btn" aria-hidden="true"></span></div></div><h2>Detalhes do produto</h2><div class="specs" aria-hidden="true">'+Array.from({length:6},()=>'<div><small>'+skLine('sk-w50')+'</small><strong>'+skLine('sk-w70')+'</strong></div>').join('')+'</div></div>'+skeletonSection('Você também pode gostar',4)}
function skeletonBrands(){return '<div class="wrap"><div class="bread">Início / Marcas</div><div class="catalogintro"><h1>Marcas de colchões</h1><p>Explore a seleção de diferentes fabricantes.</p></div></div><section class="wrap section brandsection"><div class="section-head"><h2>Escolha sua marca</h2></div>'+skeletonBrandTiles(6)+'</section>'+skeletonSection('Destaques de cada marca',4)}
function skeletonPanelPage(title){return '<div class="wrap section"><div class="section-head"><h1>'+title+'</h1></div><div class="layout2"><div class="panel" aria-hidden="true">'+skLine('sk-w60','sk-line-lg')+skLine('sk-w90')+skLine('sk-w90')+skLine('sk-w70')+'<div class="sk sk-field"></div><div class="sk sk-field"></div><span class="btn sk-btn"></span></div><div class="panel" aria-hidden="true">'+skLine('sk-w50','sk-line-lg')+skLine('sk-w90')+skLine('sk-w70')+skLine('sk-w90')+'</div></div></div>'}
function routeSkeleton(hash){const path=String(hash||'').replace(/^#/,'').split('?')[0]||'/';
 const status='<p class="sk-status" role="status">Carregando…</p>';
 if(path==='/'||path==='')return status+skeletonHome();
 if(path==='/catalogo')return status+skeletonCatalog();
 if(path.startsWith('/produto/'))return status+skeletonDetail();
 if(path==='/marcas')return status+skeletonBrands();
 if(path.startsWith('/colecao/'))return status+'<section class="wrap section"><div class="section-head"><h1>Catálogo personalizado</h1></div>'+skeletonGrid(8)+'</section>';
 if(path==='/guia')return status+skeletonPanelPage('Encontre seu colchão');
 if(path==='/carrinho'||path==='/checkout')return status+skeletonPanelPage('Meu carrinho');
 if(path==='/favoritos'||path==='/comparar')return status+skeletonSection(path==='/favoritos'?'Meus favoritos':'Comparar colchões',4);
 return status+skeletonPanelPage('Eletro Armin');}
`;
