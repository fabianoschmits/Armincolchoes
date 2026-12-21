import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import path from 'node:path';
import { publicAdminConfig } from './admin-config.mjs';
import { createNavigationMemory, restoreNavigationPosition } from '../admin/navigation.js';
import {optionalDeliverySource,deliveryHelpers} from './optional-delivery.mjs';
import {whatsappCheckoutSource,whatsappHelpers} from './whatsapp-checkout.mjs';
import {storefrontUsabilitySource,usabilityHelpers} from './storefront-usability.mjs';
import {installStorefrontAccessibility} from '../admin/interactions.js';
import {commercialHelpers} from './public-commercial.mjs';
import {cartCompareSource,cartCompareHelpers} from './cart-compare.mjs';
import {skeletonHelpers} from './skeletons.mjs';
import {mustReplace,mustReplaceAll,assertNoResidue} from './anchors.mjs';
import {DEFAULT_INSTALLMENTS,effectiveInstallments,interestFree,paymentPlanLabel,paymentTermsLabel} from './payment-plan.mjs';

function navigationSource(source){
 const setup=`const createNavigationMemory=${createNavigationMemory.toString()};
const restoreNavigationPosition=${restoreNavigationPosition.toString()};
const navigationMemory=createNavigationMemory(sessionStorage,'shop');
let visibleRoute=routeKey(),stopNavigationRestore=()=>{},navSeq=0;
function markHistoryEntry(){try{history.replaceState({arminNav:++navSeq},'')}catch{}}
function rememberNavigation(){if(visibleRoute!==routeKey())return;const forms={};for(const id of ['filters','header-search']){const form=document.getElementById(id);if(form)forms[id]=Object.fromEntries(new FormData(form));}navigationMemory.set(visibleRoute,{y:window.scrollY,forms});}
function restoreNavigation(){stopNavigationRestore();visibleRoute=routeKey();const record=navigationMemory.get(visibleRoute);for(const [id,values] of Object.entries(record?.forms||{}))applyFields(document.getElementById(id),values);stopNavigationRestore=restoreNavigationPosition(record);}
document.addEventListener('click',event=>{const link=event.target.closest('a[href^="#/"]');if(!link)return;rememberNavigation();if(link.getAttribute('href')===routeKey())window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});},true);
window.addEventListener('pagehide',rememberNavigation);
window.addEventListener('scroll',()=>{if(visibleRoute===routeKey())rememberNavigation();},{passive:true});
const menuStyle=document.createElement('style');menuStyle.textContent='button[data-action="menu"]{border:0;background:transparent;box-shadow:none}';document.head.append(menuStyle);
function closeShopMenu(){const panel=document.getElementById('mobilepanel');if(panel)panel.hidden=true;storefrontA11y.sync();document.querySelector('[data-action="menu"]')?.setAttribute('aria-expanded','false');}
document.addEventListener('click',event=>{if(!event.target.closest('#mobilepanel,[data-action="menu"],[data-action="search"]'))closeShopMenu();});
document.addEventListener('keydown',event=>{if(event.key==='Escape'){const panel=document.getElementById('mobilepanel');if(panel&&!panel.hidden){closeShopMenu();document.querySelector('[data-action="menu"]')?.focus();}}});
document.addEventListener('click',event=>{const button=event.target.closest('[data-action="menu"]');if(button){const open=!document.getElementById('mobilepanel').hidden;button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');}});
`;
 source=mustReplace(source,"function persistPosition(){writeSession('scroll-position',{route:routeKey(),y:window.scrollY})}","function persistPosition(){rememberNavigation()}",'persistPosition()');
 source=mustReplace(source,"const savedPosition=readSession('scroll-position',null);",setup,'savedPosition');
 source=mustReplace(source,"window.addEventListener('hashchange',()=>render());render(false);","window.addEventListener('hashchange',()=>{const restore=Boolean(history.state&&history.state.arminNav);stopNavigationRestore();render(!restore);if(restore)restoreNavigation();else{visibleRoute=routeKey();window.scrollTo(0,0)}markHistoryEntry()});render(false);restoreNavigation();markHistoryEntry();",'hashchange inicial');
 source=mustReplace(source,/if\(savedPosition\?\.route===routeKey\(\).*?;\r?\n/,'','restauração antiga de scroll');
 return source;
}

export function storefrontConfig(env = {}) {
 const mode=env.ARMIN_STOREFRONT_BACKEND || 'snapshot';
 if(mode==='snapshot') return null;
 if(mode!=='supabase-demo') throw new Error('ARMIN_STOREFRONT_BACKEND inválido.');
 const config=publicAdminConfig({...env,ARMIN_ADMIN_BACKEND:'supabase'});
 return {supabaseUrl:config.supabaseUrl,supabasePublishableKey:config.supabasePublishableKey};
}
export async function loadStorefrontConfig(root, processEnv=process.env) {
 let local={};
 try {local=parseEnv(await readFile(path.join(root,'.env'),'utf8'));} catch(error){if(error.code!=='ENOENT') throw error;}
 return storefrontConfig({...local,...processEnv});
}

// The legacy renderer has several direct innerHTML interpolations. Encode only
// the explicit display fields, validate IDs and URLs, and discard private data.
export function normalizeCatalog(rows) {
 if(!Array.isArray(rows) || rows.length>1000) throw new Error('Catálogo inválido.');
 const text=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const image=value=>{
  if(typeof value!=='string') return null;
  if(/^\/api\/product-image\?product=[A-Za-z0-9_-]{1,100}&v=[0-9a-f-]{36}&image=[0-5]$/i.test(value))return text(value);
  if(/^\/(?:produtos-reais\/[a-z0-9/_-]+\.svg|fallback\.svg|home\/[a-z-]+\.jpg)$/.test(value)) return value;
  try {const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?text(url.href):null;}catch{return null;}
 };
 return rows.map(row=>{
  if(!/^[A-Za-z0-9_-]{1,100}$/.test(row.id??'') || typeof row.name!=='string' || !row.name.trim()) throw new Error('Produto inválido.');
  const rawPrice=Number(row.price);
  const available=row.available===true;
  const priceOnRequest=available && !(Number.isFinite(rawPrice) && rawPrice>1);
  const now=Date.now(),starts=Date.parse(row.offer_starts_at||row.offer_start),ends=Date.parse(row.offer_ends_at||row.offer_end);
  const validOffer=(!Number.isFinite(starts)||starts<=now)&&(!Number.isFinite(ends)||ends>=now);
  const p={id:row.id,available,priceOnRequest,sku:text(row.sku),price:available&&!priceOnRequest?rawPrice:0,old:available&&!priceOnRequest&&validOffer&&Number(row.old)>rawPrice?Number(row.old):0};
  p.paymentTerms=text(row.payment_terms);p.groupId=/^[0-9a-f-]{36}$/i.test(row.product_group_id||'')?row.product_group_id:null;p.groupName=text(row.group_name);
  for(const key of ['name','brand','cat','type','size','comfort','description','features','materials','density','color','warranty']) p[key]=text(row[key]);
  p.width=Number(row.width_cm)||null;p.length=Number(row.length_cm)||null;p.installments=Number.isInteger(Number(row.installments))&&Number(row.installments)>0&&Number(row.installments)<=24?Number(row.installments):10;p.interestFree=row.interest_free!==false;p.featured=row.featured===true;p.carouselPosition=Number.isInteger(Number(row.carousel_position))&&Number(row.carousel_position)>=1?Number(row.carousel_position):null;p.publishedAt=Number.isFinite(Date.parse(row.published_at))?row.published_at:null;
  p.height=Number(row.height_cm)>0?Number(row.height_cm):'A confirmar';
  p.weight=Number(row.weight_per_person_kg)>0?Number(row.weight_per_person_kg):'A confirmar';
  p.img=image(row.img)||'/fallback.svg';
  p.images=(Array.isArray(row.images)?row.images:[]).map(image).filter(Boolean);
  if(!p.images.length)p.images=[p.img];
  return p;
 });
}

// Conjuntos completos (categoria Camas box) abrem as listagens por
// preferencia da loja, antes de so colchoes ou so bases.
export function isCompleteSet(p){return !!p&&p.cat==='Camas box'}
export function completeFirst(list){const complete=[],rest=[];for(const p of list||[])(isCompleteSet(p)?complete:rest).push(p);return complete.concat(rest)}

export function buildStorefront(source,config) {
 if(!source.includes('function galleryMarkup') || !source.includes('let cart=store'))throw new Error('Entrada da vitrine original mudou.');
 const safe=config?storefrontConfig({ARMIN_STOREFRONT_BACKEND:'supabase-demo',SUPABASE_URL:config.supabaseUrl,SUPABASE_PUBLISHABLE_KEY:config.supabasePublishableKey}):null;
 const setup=`
const arminConfig=${JSON.stringify(safe).replace(/</g,'\\u003c')};
const normalizeCatalog=${normalizeCatalog.toString()};
const arminOrder=new Map(products.map((p,i)=>[p.id,i]));
async function loadCatalog(){
 if(!arminConfig)return products.slice();
 let response;try{response=await fetch(arminConfig.supabaseUrl+'/rest/v1/catalog_showcase?select=*&limit=1000',{headers:{apikey:arminConfig.supabasePublishableKey},cache:'default',signal:AbortSignal.timeout(12000)});}catch(error){try{const cached=JSON.parse(localStorage.getItem('armin-catalog-cache')||'null');if(cached&&Array.isArray(cached.rows)&&cached.rows.length)return normalizeCatalog(cached.rows).sort((a,b)=>Number(!(Number(a.price)>1))-Number(!(Number(b.price)>1))||Number(!isCompleteSet(a))-Number(!isCompleteSet(b))||Number(b.featured)-Number(a.featured)||(arminOrder.get(a.id)??-1)-(arminOrder.get(b.id)??-1)||(Date.parse(b.publishedAt)||0)-(Date.parse(a.publishedAt)||0));}catch{}throw error;}
 if(!response.ok)throw new Error('Catálogo indisponível');
 const rows=await response.json();try{localStorage.setItem('armin-catalog-cache',JSON.stringify({savedAt:Date.now(),rows}))}catch{}
 return normalizeCatalog(rows).sort((a,b)=>Number(!(Number(a.price)>1))-Number(!(Number(b.price)>1))||Number(!isCompleteSet(a))-Number(!isCompleteSet(b))||Number(b.featured)-Number(a.featured)||(arminOrder.get(a.id)??-1)-(arminOrder.get(b.id)??-1)||(Date.parse(b.publishedAt)||0)-(Date.parse(a.publishedAt)||0));
}
const previewMode=new URLSearchParams(location.search).get('preview')==='1'&&window.parent!==window;
if(previewMode){products.splice(0);const style=document.createElement('style');style.textContent='.topline,body>header,body>footer,.bread,#app>.section,.detail [data-action="add"],.detail [data-action="buy"],.detail .chips a{display:none!important}.wrap{width:calc(100% - 32px)}';document.head.append(style);document.addEventListener('click',event=>{if(event.target.closest('a'))event.preventDefault();},true);document.addEventListener('submit',event=>event.preventDefault(),true);window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='armin-product-preview')return;try{const p=normalizeCatalog([event.data.product])[0];products.splice(0,products.length,p);history.replaceState(null,'','#/produto/'+p.id);render(false);document.querySelectorAll('[data-action="add"],[data-action="buy"]').forEach(button=>button.disabled=true);}catch{}});}
try{if(!previewMode){if(arminConfig){publicBrands=[];publicCategories=[];app.setAttribute('aria-busy','true');app.innerHTML=routeSkeleton(location.hash);}products.splice(0,products.length,...await loadCatalog());try{await loadCommercialMetadata();}catch{/* Settings/tema nao derrubam o catalogo. */}app.removeAttribute('aria-busy');}}
catch{app.removeAttribute('aria-busy');app.innerHTML='<section class="wrap section"><div class="panel"><h1>Catálogo temporariamente indisponível</h1><p>Tente novamente em instantes.</p><button class="btn" id="catalog-retry">Tentar novamente</button></div></section>';document.querySelector('#catalog-retry').addEventListener('click',()=>location.reload());return;}
`;
 let body=navigationSource(cartCompareSource(storefrontUsabilitySource(whatsappCheckoutSource(optionalDeliverySource(source)))));
 body=mustReplace(body,'function galleryMarkup',setup+'\nfunction galleryMarkup','galleryMarkup (setup do catálogo)');
 body=mustReplace(body,'function store(k,d){try{','function store(k,d){if(previewMode)return d;try{','store() na preview');
 body=mustReplace(body,'function save(k,v){try{','function save(k,v){if(previewMode)return;try{','save() na preview');
 body=mustReplace(body,/<section class="care-sources">[\s\S]*?<\/section>/,section=>section.replace(/<a\b[\s\S]*?<\/a>/g,'').replace('Referências e orientações dos fabricantes','Orientações dos fabricantes'),'fontes da página de cuidados');
 body=mustReplace(body,'list.map(card)','list.filter(Boolean).map(card)','grid sem itens vazios');
 body=mustReplace(body,"path==='/ajuda'?help():","path==='/privacidade'?legalPage('privacidade'):path==='/cookies'?legalPage('cookies'):path==='/termos'?legalPage('termos'):path==='/ajuda'?help():",'rotas legais');
 body=mustReplace(body,"function save(k,v){if(previewMode)return;try{","function save(k,v){if(previewMode)return;if(['cart','favs','compare','checkout-draft','filter-draft','filter-open','filter-open-route','guide-draft','guide-results-visible','guide-quiz','search-draft','orders','care-checks'].includes(k)&&!(typeof consentAllows==='function'&&consentAllows('functional')))return;try{",'save() com consentimento');
 body=mustReplace(body,"function store(k,d){if(previewMode)return d;try{","function store(k,d){if(previewMode)return d;if(['cart','favs','compare','checkout-draft','filter-draft','filter-open','filter-open-route','guide-draft','guide-results-visible','guide-quiz','search-draft','orders','care-checks'].includes(k)&&!(typeof consentAllows==='function'&&consentAllows('functional')))return d;try{",'store() com consentimento');
 body=mustReplace(body,"section('Novidades',products.slice(0,4))","section('Novidades',priceLast(completeFirst(products.filter(p=>!arminOrder.has(p.id)).sort((a,b)=>(Date.parse(b.publishedAt)||0)-(Date.parse(a.publishedAt)||0)).concat(products.filter(p=>arminOrder.has(p.id))))).slice(0,4))",'Novidades');
 body=mustReplaceAll(body,"10x de '+brl(p.price/10)+' sem juros","'+paymentPlan(p)+'",'parcelas no card');
 body=mustReplaceAll(body,"10x de '+brl(p.price/10)+'","'+paymentPlan(p,false)+'",'parcelas sem juros');
 body=mustReplaceAll(body,'sizes[p.size]','productDimensions(p)','medidas do produto');
 body=mustReplace(body,'Uma seleção pensada para conforto e sustentação. ',"'+(p.description||'Uma seleção pensada para conforto e sustentação.')+'",'descrição do produto');
 body=mustReplace(body,"['Garantia','Consulte a loja']","['Marca',p.brand],['Categoria',p.cat],['Densidade',p.density||'A confirmar'],['Cor',p.color||'A confirmar'],['Garantia',p.warranty||'Consulte a loja']",'especificações do produto');
 body=mustReplace(body,"+'</div></div>'+section('Você também pode gostar'","+'</div>'+productContent(p)+'</div>'+section('Você também pode gostar'",'conteúdo do produto');
 body=mustReplace(body,"<div class=\"meta\">'+p.type+' · '+p.size+'</div>","<div class=\"meta\">'+p.size+' · '+productDimensions(p)+' cm</div>",'meta do card');
 body=mustReplace(body,"<span class=\"chip selected\">'+p.size+' · '+productDimensions(p)+' cm</span>","<span class=\"chip selected\">'+variationSelectedLabel(p)+'</span>",'tamanho selecionado com cor');
 body=mustReplace(body,"'+(p.groupId&&products.filter(item=>item.groupId===p.groupId).length>1?'<a class=\"textlink family-link\"","'+cardDetails(p)+(p.groupId&&products.filter(item=>item.groupId===p.groupId).length>1?'<a class=\"textlink family-link\"",'descricao e detalhes do card');
 body=mustReplace(body,'function grid(list,group=true){if(group)list=groupedProducts(list);','function grid(list,group=true,preferComplete=true){if(group)list=groupedProducts(list);list=priceLast(preferComplete?completeFirst(list):list);','grid conjuntos primeiro');
 body=mustReplace(body,"id=\"comparebar\"></div>'+grid(list)+'</div>","id=\"comparebar\"></div>'+grid(list,true,!q.get('sort'))+'</div>",'comparar: grid');
 body=mustReplace(body,'.sort((a,b)=>a.carouselPosition-b.carouselPosition)','.sort((a,b)=>Number(!(Number(a.price)>1))-Number(!(Number(b.price)>1))||a.carouselPosition-b.carouselPosition)','carrossel consultar por último');
 body=mustReplaceAll(body,"'<div class=\"price\">'+brl(p.price)+'","'<div class=\"price\">'+priceLabel(p)+'",'preço no card');
 body=mustReplaceAll(body,"'<div class=\"offerprice\">'+brl(p.price)+'","'<div class=\"offerprice\">'+priceLabel(p)+'",'preço de oferta');
 body=mustReplace(body,"['Marca',p.brand]","['Código de referência',p.sku||'A confirmar'],['Marca',p.brand]",'código de referência');
 body=mustReplace(body,"section('Mais conforto para sua casa',publicBrands.slice(1).map(b=>products.find(p=>publicText(p.brand)===b.name)).filter(Boolean))","homeInfiniteSection()",'home: mais conforto infinito');
 const productHelpers=`const DEFAULT_INSTALLMENTS=${DEFAULT_INSTALLMENTS};${effectiveInstallments.toString()}${interestFree.toString()}${paymentPlanLabel.toString()}${paymentTermsLabel.toString()}${skeletonHelpers}${isCompleteSet.toString()}${completeFirst.toString()}document.addEventListener('click',event=>{const button=event.target.closest('[data-card-more]');if(!button)return;const details=button.previousElementSibling;if(!details)return;const open=details.classList.toggle('expanded');button.textContent=open?'Ver menos':'Ver mais';button.setAttribute('aria-expanded',String(open))});function priceLabel(p){return p&&!p.priceOnRequest&&Number(p.price)>1?brl(p.price):'Consultar preço'}function paymentPlan(p){return paymentPlanLabel(p,typeof storeSettings==='undefined'?undefined:storeSettings.max_installments)}function priceLast(list){const priced=[],rest=[];for(const p of list||[])(p&&Number(p.price)>1?priced:rest).push(p);return priced.concat(rest)}function productDimensions(p){return p.width&&p.length?p.width+' × '+p.length:(sizes[p.size]||'A confirmar')}function cardDetails(p){const clean=v=>{const s=String(v??'').trim();return /^(a confirmar|consulte( a loja)?|a consultar)$/i.test(s)?'':s};const desc=clean(p.description);const parts=[];const add=(label,value)=>{const s=clean(value);if(s)parts.push(label?label+': '+s:s)};add('Conforto',p.comfort);add('',p.type);if(Number(p.height)>0)add('Altura',Number(p.height)+' cm');add('Cor',p.color);add('Densidade',p.density);add('Garantia',p.warranty);if(Number(p.weight)>0)add('Peso por pessoa',Number(p.weight)+' kg');add('',p.features);add('',p.materials);if(!desc&&!parts.length)return '<div class="card-details" aria-hidden="true"></div>';const lines=Math.min(12,(desc?Math.ceil(desc.length/32):0)+parts.reduce((sum,part)=>sum+Math.ceil(part.length/30),0));return '<div class="card-details lines-'+lines+'">'+(desc?'<p class="card-desc">'+desc+'</p>':'')+(parts.length?'<p class="card-specs">'+parts.map(part=>'<span class="card-spec">'+part+'</span>').join('')+'</p>':'')+'</div>'+(lines>5?'<button type="button" class="card-more" data-card-more aria-expanded="false">Ver mais</button>':'')}
function productContent(p){return [['Diferenciais',p.features],['Materiais',p.materials]].filter(([,value])=>value).map(([title,value])=>'<section class="section"><h2>'+title+'</h2><p style="white-space:pre-line">'+value+'</p></section>').join('')}
const HOME_INFINITE_BATCH=12;let homeInfiniteShown=HOME_INFINITE_BATCH;
function homeInfiniteList(){return priceLast(completeFirst(products.filter(Boolean)))}
function homeInfiniteSection(){const list=homeInfiniteList(),first=list.slice(0,Math.max(HOME_INFINITE_BATCH,Math.min(homeInfiniteShown,list.length)));homeInfiniteShown=first.length;queueMicrotask(setupHomeInfinite);return '<section class="wrap section" id="home-mais-conforto"><div class="section-head"><h2>Mais conforto para sua casa</h2><a href="#/catalogo">Ver todos '+icon('arrow-right')+'</a></div>'+(first.length?'<div class="grid" id="home-infinite-grid">'+first.map(card).join('')+'</div>':empty('Nenhum produto encontrado','Tente alterar os filtros.','#/catalogo','Ver todos os produtos'))+(list.length>first.length?'<div id="home-infinite-sentinel" aria-hidden="true" style="height:1px"></div><p id="home-infinite-status" role="status" style="text-align:center;margin-top:22px">Mostrando '+first.length+' de '+list.length+' modelos</p><div style="text-align:center;margin-top:12px"><button type="button" class="btn out" id="home-infinite-more">Carregar mais modelos</button></div>':'')+'</section>'}
function setupHomeInfinite(){const sentinel=document.getElementById('home-infinite-sentinel'),gridEl=document.getElementById('home-infinite-grid'),status=document.getElementById('home-infinite-status'),more=document.getElementById('home-infinite-more');if(!sentinel||!gridEl||sentinel.dataset.ready)return;sentinel.dataset.ready='1';const list=homeInfiniteList();let shown=Math.min(Math.max(HOME_INFINITE_BATCH,homeInfiniteShown),list.length),observer=null;const finish=()=>{if(observer)observer.disconnect();sentinel.remove();if(more)more.remove();if(status)status.textContent='Você viu todos os '+list.length+' modelos'};const loadMore=()=>{if(!document.body.contains(gridEl)){if(observer)observer.disconnect();return}const next=list.slice(shown,shown+HOME_INFINITE_BATCH);if(!next.length){finish();return}gridEl.insertAdjacentHTML('beforeend',next.map(card).join(''));shown+=next.length;homeInfiniteShown=shown;if(shown>=list.length)finish();else if(status)status.textContent='Mostrando '+shown+' de '+list.length+' modelos'};if(more)more.addEventListener('click',loadMore);if('IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))loadMore()},{rootMargin:'800px 0px'});observer.observe(sentinel)}else{while(shown<list.length)loadMore()}}`;
 return assertNoResidue(`(async()=>{
${productHelpers}
${deliveryHelpers}
${whatsappHelpers}
${usabilityHelpers}
${commercialHelpers}
${cartCompareHelpers}
${installStorefrontAccessibility.toString()}
const storefrontA11y=installStorefrontAccessibility();
${body}
installStorefrontUsability();
installCommercialCatalog();
let catalogRefreshing=false;
let catalogSignature=null;
function currentCatalogSignature(rows){try{return JSON.stringify([rows,publicBrands,publicCategories,deliveryRegions,storeSettings])}catch{return null}}
catalogSignature=currentCatalogSignature(products);
async function refreshCatalog(){if(previewMode||catalogRefreshing||document.hidden||document.getElementById('checkout')||document.activeElement?.matches?.('input,select,textarea'))return;catalogRefreshing=true;try{const rows=await loadCatalog();await loadCommercialMetadata();const signature=currentCatalogSignature(rows);if(signature&&signature===catalogSignature)return;catalogSignature=signature;const openDetails=[...app.querySelectorAll('details')].map(el=>el.open);const galleryIndexes=new Map([...app.querySelectorAll('.product-gallery')].map(el=>[el.dataset.gallery,galleryStates.get(el)?.index||0]));const quizControlsOpen=Boolean(app.querySelector('.quiz-controls.open'));const active=document.activeElement&&app.contains(document.activeElement)?document.activeElement:null;const focusSelector=active?.id?'#'+CSS.escape(active.id):active?.dataset?.action?'[data-action="'+active.dataset.action+'"]'+(active.dataset.id?'[data-id="'+CSS.escape(active.dataset.id)+'"]':''):null;rememberNavigation();products.splice(0,products.length,...rows);publicCollections.clear();cleanCart();render(false);restoreNavigation();initCarousel();setupProductGalleries();const details=[...app.querySelectorAll('details')];if(details.length===openDetails.length)details.forEach((el,i)=>{el.open=openDetails[i]});for(const el of app.querySelectorAll('.product-gallery')){const index=galleryIndexes.get(el.dataset.gallery);if(index)gallerySelect(el,index)}if(quizControlsOpen){const toggle=app.querySelector('[data-quiz-controls]');if(toggle&&toggle.getAttribute('aria-expanded')!=='true')toggle.click()}if(focusSelector)app.querySelector(focusSelector)?.focus({preventScroll:true});}catch{/* Keep the last successful public response until retry. */}finally{catalogRefreshing=false;}}
window.addEventListener('focus',refreshCatalog);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCatalog();});
window.addEventListener('pageshow',event=>{if(event.persisted)refreshCatalog();});
})();
`,'vitrine gerada');
}
