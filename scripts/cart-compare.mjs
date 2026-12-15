// Carrinho (antes "seleção") + fluxo de comparação em página própria.
// O botão Comparar do card/produto só adiciona à lista (sem estado ativo
// grudado); a comparação acontece em #/comparar, com barra flutuante discreta
// de acesso enquanto houver produtos na lista.

function comparebar(){
 let bar=document.getElementById('compare-float');
 const onComparePage=location.hash.startsWith('#/comparar');
 if(!compare.length||onComparePage){if(bar)bar.remove();const inline=$('#comparebar');if(inline)inline.innerHTML='';return;}
 if(!bar){bar=document.createElement('div');bar.id='compare-float';bar.className='compare-float';bar.setAttribute('role','region');bar.setAttribute('aria-label','Produtos para comparar');document.body.append(bar);}
 bar.innerHTML='<span class="compare-float-count"><strong>'+compare.length+'</strong> de 3 para comparar</span>'
  +'<a class="btn small" href="#/comparar">Comparar agora</a>'
  +'<button type="button" class="compare-float-clear" data-action="compare-clear" aria-label="Limpar comparação">Limpar</button>';
 const inline=$('#comparebar');if(inline)inline.innerHTML='';
}
function addToCompare(id){
 if(compare.includes(id)){toast('Este produto já está na comparação. Toque em Comparar agora.');comparebar();return;}
 if(compare.length>=3){toast('Você pode comparar até 3 produtos. Remova um na página Comparar.');return;}
 compare=[...compare,id];save('compare',compare);comparebar();
 toast('Adicionado à comparação ('+compare.length+' de 3)');
}
function comparison(){
 const list=compare.map(id=>products.find(p=>p.id===id)).filter(Boolean);
 const picker=compare.length<3?'<form class="compare-picker" id="compare-picker"><label for="compare-picker-select">Adicionar produto à comparação</label><div class="compare-picker-row"><select id="compare-picker-select"><option value="">Escolha um colchão…</option>'
  +products.filter(p=>!compare.includes(p.id)).map(p=>'<option value="'+p.id+'">'+esc(p.brand)+' '+esc(p.name)+' · '+esc(p.size)+'</option>').join('')
  +'</select><button type="button" class="btn out small" data-action="compare-pick">Adicionar</button></div></form>':'';
 if(!list.length)return '<div class="wrap section"><div class="section-head"><h1>Comparar colchões</h1></div><div class="panel compare-empty"><p>Escolha até 3 colchões para ver as características lado a lado. Toque em <strong>Comparar</strong> em qualquer produto do catálogo ou adicione por aqui:</p>'+picker+'<p style="margin-top:16px"><a class="btn" href="#/catalogo">Explorar o catálogo</a></p></div></div>';
 return '<div class="wrap section"><div class="section-head"><h1>Comparar colchões</h1><button type="button" class="textlink compare-clear" data-action="compare-clear">Limpar comparação</button></div>'
  +'<p style="margin:12px 0 20px">'+list.length+' de 3 produtos. '+(list.length<3?'Adicione outro para comparar lado a lado.':'Remova um produto para trocar por outro.')+'</p>'
  +picker
  +'<div class="scrolltable" tabindex="0" role="region" aria-label="Comparação de produtos, role para ver todos os modelos"><table class="comparetable"><tr><th>Modelo</th>'
  +list.map(p=>'<th>'+img(p.img,p.name)+'<br><a href="#/produto/'+p.id+'">'+esc(p.brand)+' '+esc(p.name)+'</a></th>').join('')+'</tr>'
  +[['Marca','brand'],['Tamanho','size'],['Tecnologia','type'],['Conforto','comfort'],['Altura (cm)','height'],['Peso por pessoa (kg)','weight'],['Preço','price']].map(([label,k])=>'<tr><td>'+label+'</td>'+list.map(p=>'<td>'+(k==='price'?(p.available?(p.priceOnRequest||!(Number(p[k])>1)?'Consultar preço':brl(p[k])):'Indisponível'):esc(p[k]))+'</td>').join('')+'</tr>').join('')
  +'<tr><td></td>'+list.map(p=>'<td>'+(p.available?'<button class="btn small" data-action="add" data-id="'+p.id+'">Adicionar ao carrinho</button>':'<span>Indisponível</span>')+'<button class="remove" data-action="uncompare" data-id="'+p.id+'">Remover da comparação</button></td>').join('')+'</tr></table></div>'
  +'<a class="textlink" href="#/catalogo"><svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#arrow-left"/></svg> Voltar ao catálogo</a></div>';
}

// Carrossel: título/descrição grandes encolhem a fonte até caber na altura
// fixa do slide, sem aumentar o carrossel e sem cortar conteúdo.
function fitHeroText(){
 const copy=document.querySelector('.herocarousel .hero .copy');if(!copy)return;
 if(!fitHeroText.installed){fitHeroText.installed=true;let t;window.addEventListener('resize',()=>{clearTimeout(t);t=setTimeout(fitHeroText,150);});if(document.fonts?.ready)document.fonts.ready.then(()=>fitHeroText());}
 const h1=copy.querySelector('h1'),p=copy.querySelector('p');if(!h1)return;
 h1.style.fontSize='';if(p)p.style.fontSize='';
 const baseH1=parseFloat(getComputedStyle(h1).fontSize),baseP=p?parseFloat(getComputedStyle(p).fontSize):0;
 const fits=()=>copy.scrollHeight<=copy.clientHeight+1&&h1.scrollWidth<=h1.clientWidth+1;
 let scale=1;
 while(!fits()&&scale>0.6){
  scale-=0.04;
  h1.style.fontSize=Math.max(19,baseH1*scale)+'px';
  if(p)p.style.fontSize=Math.max(12,baseP*Math.max(scale,0.8))+'px';
 }
}

export const cartCompareHelpers=[comparebar,addToCompare,comparison,fitHeroText].map(fn=>fn.toString()).join('\n');

const TEXT_REPLACEMENTS=[
 ['Adicionar à seleção','Adicionar ao carrinho'],
 ['Produto adicionado à seleção','Produto adicionado ao carrinho'],
 ['Sua seleção está vazia','Seu carrinho está vazio'],
 ['Minha seleção','Meu carrinho'],
 ['Resumo da seleção','Resumo do carrinho'],
 ['Enviar seleção pelo WhatsApp','Enviar carrinho pelo WhatsApp'],
 ['Sua seleção foi atualizada em outra aba','Seu carrinho foi atualizado em outra aba'],
 ['Sua seleção mudou','Seu carrinho mudou'],
 ["'/carrinho':'Minha seleção'","'/carrinho':'Meu carrinho'"],
 ['<h2>Sua seleção</h2>','<h2>Seu carrinho</h2>'],
];

export function cartCompareSource(source){
 for(const [from,to] of TEXT_REPLACEMENTS)source=source.replaceAll(from,to);
 const must=(anchor,label)=>{if(!source.includes(anchor))throw new Error('Âncora carrinho/comparar sumiu: '+label);};
 // Card: Comparar vira botão pequeno só de ícone, ao lado de Adicionar ao carrinho.
 const checkbox=`+'<label class="checklabel"><input type="checkbox" data-compare="'+p.id+'" '+(compare.includes(p.id)?'checked':'')+'> Comparar</label>`;
 must(checkbox,'checkbox do card');
 const compareIcon=`<button type="button" class="compare-add" data-action="compare-add" data-id="'+p.id+'" title="Comparar" aria-label="Adicionar '+esc(p.name)+' à comparação">'+icon('sliders-horizontal')+'</button></div>`;
 source=source.replace(checkbox,`+'`+compareIcon);
 const cardAdd=`<button class="btn out small" data-action="add" data-id="'+p.id+'">Adicionar ao carrinho</button>`;
 must(cardAdd,'botão adicionar do card');
 source=source.replace(cardAdd,`<div class="card-actions"><button class="btn out small" data-action="add" data-id="'+p.id+'">Adicionar ao carrinho</button>`);
 const cardDetails=`<a class="btn out small" href="#/produto/'+p.id+'">Ver detalhes</a>`;
 must(cardDetails,'ver detalhes do card');
 source=source.replace(cardDetails,`<div class="card-actions"><a class="btn out small" href="#/produto/'+p.id+'">Ver detalhes</a>`);
 // Página do produto: ícone Comparar ao lado de Adicionar ao carrinho.
 const detailAdd=`(p.available?'<button class="btn" data-action="add" data-id="'+p.id+'">Adicionar ao carrinho`;
 must(detailAdd,'botão adicionar do produto');
 source=source.replace(detailAdd,`(p.available?'<div class="detail-actions"><button class="btn" data-action="add" data-id="'+p.id+'">Adicionar ao carrinho`);
 const buy=`</button><button class="btn out" data-action="buy" data-id="'+p.id+'">Tenho interesse</button>`;
 must(buy,'botão Tenho interesse');
 source=source.replace(buy,`</button>`+compareIcon+`<button class="btn out" data-action="buy" data-id="'+p.id+'">Tenho interesse</button>`);
 // Funções comparison/comparebar substituídas pelas novas (helpers injetados).
 source=source.replace(/function comparison\(\)[^\n]*/,'');
 source=source.replace(/function comparebar\(\)[^\n]*/,'');
 // Clique: compare-add / compare-clear / compare-pick; uncompare atualiza barra.
 const uncompare="if(a==='uncompare'){compare=compare.filter(x=>x!==id);save('compare',compare);render(false);return}";
 must(uncompare,'uncompare');
 source=source.replace(uncompare,
  "if(a==='compare-add'){addToCompare(id);return}"
  +"if(a==='compare-clear'){compare=[];save('compare',compare);comparebar();if(location.hash.startsWith('#/comparar'))render(false);toast('Comparação limpa');return}"
  +"if(a==='compare-pick'){const sel=document.getElementById('compare-picker-select');if(sel&&sel.value){addToCompare(sel.value);render(false);}else toast('Escolha um produto para adicionar');return}"
  +"if(a==='uncompare'){compare=compare.filter(x=>x!==id);save('compare',compare);render(false);return}");
 // Change do checkbox antigo sai.
 const change="if(el.dataset.compare){let id=el.dataset.compare;if(el.checked&&compare.length>=3){el.checked=false;toast('Você pode comparar até 3 produtos');return}compare=el.checked?[...new Set([...compare,id])]:compare.filter(x=>x!==id);save('compare',compare);comparebar();if(el.checked&&location.hash.indexOf('/catalogo')<0)toast('Selecionado. Abra Comparar pelo menu.')}";
 must(change,'change data-compare');
 source=source.replace(change,'');
 // Sincronização entre abas: sem checkbox para marcar, só a barra.
 source=source.replace("document.querySelectorAll('[data-compare]').forEach(b=>{b.checked=compare.includes(b.dataset.compare)});",'comparebar();');
 // Ajuste de fonte do carrossel a cada render e a cada troca de slide.
 const renderHook='count();comparebar();updateCartControls();';
 must(renderHook,'render comparebar');
 source=source.replace(renderHook,renderHook+'fitHeroText();');
 const slideHook="b.setAttribute('aria-current',String(j===slideIndex)));scheduleSlide()}";
 must(slideHook,'showSlide');
 source=source.replace(slideHook,"b.setAttribute('aria-current',String(j===slideIndex)));fitHeroText();scheduleSlide()}");
 return source;
}

export const cartCompareStyles=`
.card-actions,.detail-actions{display:flex;gap:6px;align-items:stretch;width:100%;min-width:0;box-sizing:border-box}
.card-actions{margin-top:auto;padding-top:10px}
.detail-actions{margin-top:15px}
.card-actions .btn,.detail-actions .btn{flex:1 1 0;min-width:0;width:auto;margin:0;white-space:nowrap!important;overflow:hidden}
.card-actions .btn{min-height:44px;padding:8px 2px;font-size:clamp(9px,2.7vw,11px);letter-spacing:-.01em}
.detail-actions .btn{min-height:48px}
.compare-add{display:inline-flex;align-items:center;justify-content:center;flex:none;width:42px;min-height:44px;padding:0;background:transparent;border:1px solid var(--line);border-radius:6px;color:var(--navy);font:inherit;cursor:pointer}
.compare-add:hover{border-color:var(--navy)}
.compare-add svg{width:19px;height:19px;flex:none;fill:none;stroke:currentColor}
#toast{z-index:90}
body:has(#compare-float) #toast{bottom:calc(90px + env(safe-area-inset-bottom,0px))}
.compare-float{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:55;display:flex;align-items:center;gap:12px;max-width:calc(100vw - 24px);padding:9px 10px 9px 16px;background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:999px;box-shadow:0 12px 32px rgba(0,0,0,.22);font-size:13px;white-space:nowrap}
.compare-float .btn{min-height:38px}
.compare-float-clear{background:transparent;border:0;color:var(--muted);font:inherit;font-size:13px;font-weight:600;cursor:pointer;padding:8px 6px}
.compare-picker{margin:0 0 20px;padding:14px 16px;border:1px solid var(--line);border-radius:8px;background:var(--paper)}
.compare-picker label{display:block;font-size:13px;font-weight:600;margin-bottom:9px;color:var(--navy)}
.compare-picker-row{display:flex;gap:10px;flex-wrap:wrap}
.compare-picker select{flex:1;min-width:min(260px,100%);min-height:44px;padding:9px 12px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--ink);font:inherit;font-size:16px}
.compare-picker .btn{min-height:44px}
.compare-empty p{line-height:1.6;margin:0 0 16px}
.compare-clear{background:transparent;border:0;cursor:pointer;font:inherit}
html[data-theme="azul-posts"] .compare-float{border-color:#b9d6f2;box-shadow:0 12px 32px rgba(27,47,107,.28)}
html[data-christmas="on"] .compare-float{border-top:3px solid #14532d}
@media(max-width:650px){.compare-add{width:38px;min-height:44px}.compare-float{gap:9px;padding-left:13px;font-size:12px}.compare-float-count strong{font-size:14px}}
`;
