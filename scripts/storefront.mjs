import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import path from 'node:path';
import { publicAdminConfig } from './admin-config.mjs';
import { createNavigationMemory, restoreNavigationPosition } from '../admin/navigation.js';

function navigationSource(source){
 const setup=`const createNavigationMemory=${createNavigationMemory.toString()};
const restoreNavigationPosition=${restoreNavigationPosition.toString()};
const navigationMemory=createNavigationMemory(sessionStorage,'shop');
let visibleRoute=routeKey(),stopNavigationRestore=()=>{};
function rememberNavigation(){if(visibleRoute!==routeKey())return;const forms={};for(const id of ['filters','guide','header-search']){const form=document.getElementById(id);if(form)forms[id]=Object.fromEntries(new FormData(form));}navigationMemory.set(visibleRoute,{y:window.scrollY,forms});}
function restoreNavigation(){stopNavigationRestore();visibleRoute=routeKey();const record=navigationMemory.get(visibleRoute);for(const [id,values] of Object.entries(record?.forms||{}))applyFields(document.getElementById(id),values);stopNavigationRestore=restoreNavigationPosition(record);}
document.addEventListener('click',event=>{if(event.target.closest('a[href^="#"]'))rememberNavigation();},true);
window.addEventListener('pagehide',rememberNavigation);
window.addEventListener('scroll',()=>{if(visibleRoute===routeKey())rememberNavigation();},{passive:true});
const menuStyle=document.createElement('style');menuStyle.textContent='button[data-action="menu"]{border:0;background:transparent;box-shadow:none}';document.head.append(menuStyle);
function closeShopMenu(){const panel=document.getElementById('mobilepanel');if(panel)panel.hidden=true;document.querySelector('[data-action="menu"]')?.setAttribute('aria-expanded','false');}
document.addEventListener('click',event=>{if(!event.target.closest('#mobilepanel,[data-action="menu"],[data-action="search"]'))closeShopMenu();});
document.addEventListener('keydown',event=>{if(event.key==='Escape'){const panel=document.getElementById('mobilepanel');if(panel&&!panel.hidden){closeShopMenu();document.querySelector('[data-action="menu"]')?.focus();}}});
document.addEventListener('click',event=>{const button=event.target.closest('[data-action="menu"]');if(button){const open=!document.getElementById('mobilepanel').hidden;button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');}});
`;
 source=source.replace("function persistPosition(){writeSession('scroll-position',{route:routeKey(),y:window.scrollY})}","function persistPosition(){rememberNavigation()}");
 source=source.replace("const savedPosition=readSession('scroll-position',null);",setup);
 source=source.replace("window.addEventListener('hashchange',()=>render());render(false);","window.addEventListener('hashchange',()=>{stopNavigationRestore();render(!navigationMemory.get(routeKey()));restoreNavigation()});render(false);restoreNavigation();");
 source=source.replace(/if\(savedPosition\?\.route===routeKey\(\).*?;\r?\n/,'');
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
  if(/^\/(?:catalogo\/[A-Za-z0-9_-]+\.svg|fallback\.svg)$/.test(value)) return value;
  try {const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?text(url.href):null;}catch{return null;}
 };
 return rows.map(row=>{
  if(!/^[A-Za-z0-9_-]{1,100}$/.test(row.id??'') || typeof row.name!=='string' || !row.name.trim()) throw new Error('Produto inválido.');
  const available=row.available===true && Number.isFinite(Number(row.price)) && Number(row.price)>0;
  const p={id:row.id,available,price:available?Number(row.price):0,old:available&&Number(row.old)>Number(row.price)?Number(row.old):0};
  for(const key of ['name','brand','cat','type','size','comfort','description','features','materials','density','color','warranty']) p[key]=text(row[key]);
  p.height=Number(row.height_cm)>0?Number(row.height_cm):'A confirmar';
  p.weight=Number(row.weight_per_person_kg)>0?Number(row.weight_per_person_kg):'A confirmar';
  p.img=image(row.img)||'/fallback.svg';
  p.images=(Array.isArray(row.images)?row.images:[]).map(image).filter(Boolean);
  if(!p.images.length)p.images=[p.img];
  return p;
 });
}

export function buildStorefront(source,config) {
 if(!config)return source;
 if(!source.includes('function galleryMarkup') || !source.includes('let cart=store'))throw new Error('Entrada da vitrine original mudou.');
 const safe=storefrontConfig({ARMIN_STOREFRONT_BACKEND:'supabase-demo',SUPABASE_URL:config.supabaseUrl,SUPABASE_PUBLISHABLE_KEY:config.supabasePublishableKey});
 const setup=`
const arminConfig=${JSON.stringify(safe).replace(/</g,'\\u003c')};
const normalizeCatalog=${normalizeCatalog.toString()};
const arminOrder=new Map(products.map((p,i)=>[p.id,i]));
async function loadCatalog(){
 const response=await fetch(arminConfig.supabaseUrl+'/rest/v1/catalog_demo?select=*&limit=1000',{headers:{apikey:arminConfig.supabasePublishableKey},cache: 'no-store',signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw new Error('Catálogo indisponível');
 return normalizeCatalog(await response.json()).sort((a,b)=>(arminOrder.get(a.id)??1000)-(arminOrder.get(b.id)??1000));
}
try{products.splice(0,products.length,...await loadCatalog());}
catch{app.innerHTML='<section class="wrap section"><div class="panel"><h1>Catálogo temporariamente indisponível</h1><p>Tente novamente em instantes.</p><button class="btn" id="catalog-retry">Tentar novamente</button></div></section>';document.querySelector('#catalog-retry').addEventListener('click',()=>location.reload());return;}
`;
 const body=navigationSource(source).replace('function galleryMarkup',setup+'\nfunction galleryMarkup')
  .replace('list.map(card)','list.filter(Boolean).map(card)')
  .replace('offerHero(products[slideIndex-1])','(products[slideIndex-1]?.available?offerHero(products[slideIndex-1]):originalHero())');
 return `(async()=>{\n${body}\nlet catalogRefreshing=false;\nwindow.addEventListener('focus',async()=>{if(catalogRefreshing)return;catalogRefreshing=true;try{const rows=await loadCatalog();rememberNavigation();products.splice(0,products.length,...rows);cleanCart();render(false);restoreNavigation();initCarousel();}catch{/* Keep the last successful public response until retry. */}finally{catalogRefreshing=false;}});\n})();\n`;
}
