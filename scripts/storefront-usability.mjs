import {deliveryCoverageStyles} from './delivery-coverage.mjs';
import {cartCompareStyles} from './cart-compare.mjs';
import {mustReplace} from './anchors.mjs';

function cleanCart(){
 const previous=JSON.stringify(cart),entries=cart&&typeof cart==='object'&&!Array.isArray(cart)?Object.entries(cart):[];
 cart=Object.fromEntries(entries.filter(([id,n])=>products.some(p=>p.id===id&&p.available)&&Number.isSafeInteger(Number(n))&&Number(n)>0).map(([id,n])=>[id,Math.min(99,Number(n))]));
 if(JSON.stringify(cart)!==previous)save('cart',cart);
}
function add(id){
 if(!products.find(p=>p.id===id)?.available){toast('Produto indisponível');return false;}
 const quantity=Object.hasOwn(cart,id)?Number(cart[id])||0:0;
 if(quantity>=99){toast('Limite de 99 unidades por produto. Para quantidades maiores, fale com o vendedor.');return false;}
 Object.defineProperty(cart,id,{value:quantity+1,writable:true,enumerable:true,configurable:true});
 save('cart',cart);count();toast('Produto adicionado à seleção');if(typeof trackCatalogEvent==='function')trackCatalogEvent('selection_add',{product_id:id});return true;
}
function updateCartControls(){
 document.querySelectorAll('[data-action="plus"]').forEach(button=>{button.disabled=(Number(cart[button.dataset.id])||0)>=99;});
}
function installStorefrontUsability(){
 document.addEventListener('click',event=>{
  const link=event.target.closest('a[href^="#/catalogo"]');if(!link||!/^Limpar (tudo|filtros)$/.test(link.textContent.trim()))return;
  save('filter-draft',null);navigationMemory.set(link.getAttribute('href'),{y:0,forms:{}});
  if(link.getAttribute('href')===routeKey()){event.preventDefault();render(false);document.querySelector('#filters input[name="q"]')?.focus({preventScroll:true});}
 },true);
}
export function storefrontUsabilitySource(source){
 source=mustReplace(source,/function cleanCart\(\)[^\n]*/,cleanCart.toString()+'cleanCart();','cleanCart()');
 source=mustReplace(source,/function add\(id\)[^\n]*/,add.toString(),'add()');
 source=mustReplace(source,"if(a==='plus')cart[id]++;if(a==='minus')cart[id]--;", "if(['plus','minus','remove'].includes(a)&&!Object.hasOwn(cart,id))return;if(a==='plus'){if(Number(cart[id])>=99){toast('Limite de 99 unidades por produto.');return}cart[id]=Number(cart[id])+1}if(a==='minus')cart[id]=Number(cart[id])-1;",'plus/minus/remove');
 source=mustReplace(source,"$('#mobilepanel').hidden=true;count();comparebar();","$('#mobilepanel').hidden=true;storefrontA11y.sync();count();comparebar();updateCartControls();",'render: a11y e controles');
 source=mustReplace(source,"let p=$('#mobilepanel');p.hidden=!p.hidden;p.innerHTML=","let p=$('#mobilepanel');p.hidden=p.dataset.mode===a?!p.hidden:false;p.dataset.mode=a;p.innerHTML=",'menu mobile');
 source=mustReplace(source,"options(['Espuma','Molas ensacadas','Molas'],q.get('type'))","options([...new Set(['Espuma','Molas ensacadas','Molas',...products.map(p=>publicText(p.type)).filter(Boolean)])],q.get('type'))",'opções de tecnologia');
 source=mustReplace(source,"options(['Macio','Intermediário','Firme'],q.get('comfort'))","options([...new Set(['Macio','Intermediário','Firme',...products.map(p=>publicText(p.comfort)).filter(Boolean)])],q.get('comfort'))",'opções de conforto');
 source=mustReplace(source,"list.sort((a,b)=>a.price-b.price)","list.sort((a,b)=>Number(b.available)-Number(a.available)||a.price-b.price)",'ordenar menor preço');
 source=mustReplace(source,"list.sort((a,b)=>b.price-a.price)","list.sort((a,b)=>Number(b.available)-Number(a.available)||b.price-a.price)",'ordenar maior preço');
 source=mustReplace(source,'<div class="install">ou ','<div class="install">','install do produto');
 source=mustReplace(source,'<div class="scrolltable"><table class="comparetable">','<div class="scrolltable" tabindex="0" role="region" aria-label="Comparação de produtos, role para ver todos os modelos"><table class="comparetable">','tabela comparativa acessível');
 return source;
}
export const usabilityHelpers=[updateCartControls,installStorefrontUsability].map(fn=>fn.toString()).join('\n');
const commercialStyles=`
.product-variations{margin:16px 0}.variation-color-group{margin:10px 0}.variation-color-name{display:block;font-size:13px;font-weight:700;margin:10px 0 2px}.product-variations .variation-color-group .chips{margin:6px 0 10px}.product-variations .chips{flex-wrap:wrap}.product-variations .chip{white-space:normal;line-height:1.4}.family-link{display:inline-block;margin:2px 0 10px;font-size:12px}.product-share{margin-top:18px;border:1px solid var(--line);border-radius:6px;padding:10px 12px}.product-share summary{cursor:pointer;font-size:14px;font-weight:600;min-height:28px}.share-actions{display:flex;gap:12px 16px;align-items:center;flex-wrap:wrap;padding-top:12px}.share-actions button{min-height:40px}.privacy-options{margin-top:28px;padding-top:24px;border-top:1px solid var(--line)}.privacy-options p{font-size:14px;line-height:1.65;margin:12px 0}.privacy-options .checklabel{align-items:flex-start;line-height:1.5}.delivery-status{display:block;font-size:11px;font-weight:400;color:var(--muted);margin-top:3px}.section-head h1{overflow-wrap:anywhere}.section-head>[data-collection-add]{flex-shrink:0}
@media(max-width:650px){.section-head:has([data-collection-add]){align-items:flex-start;flex-direction:column;gap:14px}.share-actions{gap:10px 16px}.share-actions .btn{width:100%}.product-variations .chip{min-height:40px;display:inline-flex;align-items:center}}
`;
export function storefrontUsabilityHtml(html){
 if(html.includes('id="armin-usability"'))return html;
 return html.replace('</head>',`<style id="armin-usability">
${deliveryCoverageStyles}
${commercialStyles}
${cartCompareStyles}
.cartrow{display:grid;grid-template-columns:1fr;gap:12px;align-items:start;padding:18px 0;border-bottom:1px solid var(--line)}.cartrow>div{min-width:0}.cart-item-top{display:grid;grid-template-columns:88px 1fr;gap:14px;align-items:start}.order-item .cart-item-top{grid-template-columns:64px 1fr;gap:12px}.cart-thumb{width:100%;aspect-ratio:1.2;background:var(--sand);border-radius:6px;overflow:hidden;border:1px solid var(--line);display:grid;place-items:center}.cart-thumb img{width:100%;height:100%;object-fit:contain;mix-blend-mode:multiply}.cart-item-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;min-width:0}.cart-item-title{min-width:0;flex:1}.cart-item-eyebrow{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#82694e;margin-bottom:3px}.cart-item-title h3{font-size:17px;line-height:1.3;overflow-wrap:anywhere}.order-item .cart-item-title h3{font-size:15px}.order-qty{color:var(--navy);font-weight:700}.cart-item-price{text-align:right;flex-shrink:0;display:grid;gap:2px;justify-items:end}.cart-item-price strong{font-size:16px;color:var(--navy);white-space:nowrap}.cart-item-price small{font-size:12px;color:var(--muted);white-space:nowrap}.cart-item-details{display:grid;gap:10px;min-width:0}.cart-product-details summary{min-height:44px;cursor:pointer;padding:10px 0;font-size:13px;color:var(--navy);font-weight:600}.cart-product-details[open] summary{margin-bottom:8px}.cart-product-details .cart-notes{margin-top:10px}.cart-specs{margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:8px 14px;padding:12px 14px;background:var(--bg);border:1px solid var(--line);border-radius:6px}.order-item .cart-specs{grid-template-columns:repeat(2,minmax(0,1fr));padding:10px 12px;gap:8px 12px}.cart-specs>div{min-width:0}.cart-specs dt{font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin-bottom:2px}.cart-specs dd{margin:0;font-size:13px;font-weight:600;color:var(--ink);overflow-wrap:anywhere}.cart-notes{margin:0;display:grid;gap:8px;padding:10px 14px;background:#faf6ee;border:1px solid var(--line);border-radius:6px}.cart-notes .item-note{min-width:0}.cart-notes dt{font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#82694e;margin-bottom:2px}.cart-notes dd{margin:0;font-size:12px;line-height:1.5;color:var(--ink);white-space:pre-line;overflow-wrap:anywhere}.qty{display:inline-flex;align-items:center;flex-wrap:wrap;gap:8px 10px;margin-top:2px}.qty-value{min-width:22px;text-align:center;font-weight:600}.qty button{flex-shrink:0;color:var(--ink)}.qty button .ui-icon{width:15px;height:15px;stroke:currentColor}.qty .remove{width:auto;min-width:max-content;height:30px;min-height:30px;padding:0 14px;white-space:nowrap;border:1px solid var(--line);background:var(--bg);color:var(--red);text-decoration:none;font-size:13px;font-weight:600;line-height:1.2;border-radius:4px}.qty .remove:hover{background:var(--bg);border-color:var(--line)}.scrolltable:focus-visible{outline:2px solid var(--navy);outline-offset:4px}#checkout>p{margin:14px 0;line-height:1.6}#checkouttotal{margin-top:16px}.layout2>*{min-width:0}#checkout #whatsapp-order-result{overflow-wrap:anywhere}.checkout-options{margin:14px 0;border:1px solid var(--line);border-radius:6px;padding:12px}.checkout-options summary{cursor:pointer;font-weight:600;min-height:28px}.checkout-options p{margin:8px 0 12px;font-size:13px;line-height:1.5}.checkout-review{margin-top:22px;padding-top:20px;border-top:1px solid var(--line)}.checkout-review:empty{display:none;margin:0;padding:0;border:0}.checkout-review:focus{outline:none}.checkout-review:focus-visible{outline:2px solid var(--navy);outline-offset:5px}
@media(max-width:650px){.product .btn,.detail .btn,.layout2 .btn{min-height:44px;white-space:normal}.qty button{min-height:40px;min-width:40px}.qty .remove{width:auto;min-width:max-content;min-height:40px;padding:8px 14px;font-size:13px}.product .checklabel{min-height:36px}.product .fav{width:32px;height:32px}.gallery-dots button{min-width:32px;min-height:32px}.basicsearch{flex-wrap:wrap}.catalogsearch{flex-basis:100%}.basicsearch>.btn{flex:1;min-height:44px}.sort{align-items:center;gap:12px}.cartrow{grid-template-columns:1fr;gap:10px}.cart-item-top{grid-template-columns:64px 1fr;gap:10px}.cart-item-head{flex-direction:column;gap:6px}.cart-item-price{text-align:left;justify-items:start}.cart-specs{grid-template-columns:repeat(2,minmax(0,1fr));padding:10px;gap:8px 10px}.cartrow h3{font-size:15px;overflow-wrap:anywhere}.layout2 h1{font-size:32px}.checkout-review .btn{width:100%}}
</style></head>`);
}
