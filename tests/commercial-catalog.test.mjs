import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {normalizeCatalog} from '../scripts/storefront.mjs';
import {publicText,groupedProducts,variationMarkup,variationSelectedLabel,productShareData,trackCatalogEvent,consentRecord,consentAllows,saveConsent,legalPage,CONSENT_VERSION,collectionPage,loadPublicCollection,loadCommercialMetadata,safePublicUrl,applyStoreSettings} from '../scripts/public-commercial.mjs';
import {deliveryEstimate,normalizeDeliveryRegions} from '../scripts/delivery-coverage.mjs';
import {createWhatsAppOrder,formatPhoneInput} from '../scripts/whatsapp-order.mjs';

test('guide values stay independent of product counts and all combined criteria exclude unavailable zero prices',async()=>{
 const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 const fn=name=>{const start=source.indexOf('function '+name+'('),end=source.indexOf('\nfunction ',start+1);return source.slice(start,end);};
 const values={brand:'Marca & Filhos',cat:'Colchões',size:'Queen',comfort:'Firme',type:'Molas',max:'2000'};
 const selected={id:'a',...values,brand:'Marca &amp; Filhos',price:1599,available:true};
 const ctx=vm.createContext({products:[selected,{...selected,id:'b',available:false,price:0},{...selected,id:'c',comfort:'Macio'}],URLSearchParams,publicText,esc:x=>String(x??'').replaceAll('&','&amp;').replaceAll('"','&quot;')});
 vm.runInContext(fn('options')+'\n'+fn('guideMatches'),ctx);
 const html=ctx.options(['Marca & Filhos','Uma "marca"'],values.brand);
 assert.match(html,/value="Marca &amp; Filhos" selected/);assert.match(html,/value="Uma &quot;marca&quot;"/);
 assert.deepEqual(Array.from(ctx.guideMatches(new URLSearchParams(values)),p=>p.id),['a']);
 assert.equal(ctx.guideMatches(new URLSearchParams({max:'100'})).length,0);
});

test('grouping requires explicit family ids and a variation link retains the independent product id',()=>{
 const rows=[{id:'a',groupId:'g',size:'Casal',available:true},{id:'b',groupId:'g',size:'Queen',available:true},{id:'c',name:'Mesmo nome'},{id:'d',name:'Mesmo nome'}];
 assert.deepEqual(groupedProducts(rows).map(p=>p.id),['a','c','d']);
 const ctx=vm.createContext({products:rows,enc:encodeURIComponent});vm.runInContext(variationMarkup.toString(),ctx);
 const html=ctx.variationMarkup(rows[0]);assert.match(html,/#\/produto\/b/);assert.match(html,/aria-current="page"/);
});
test('same size variations are differentiated by color or height and sorted by size',()=>{
 const rows=[
  {id:'casal-preto',groupId:'g',size:'Casal',width:138,length:188,color:'Preto floral',height:32,available:true},
  {id:'solteiro-marrom',groupId:'g',size:'Solteiro',width:88,length:188,color:'Marrom / bege floral',height:32,available:true},
  {id:'casal-marrom',groupId:'g',size:'Casal',width:138,length:188,color:'Marrom / bege floral',height:32,available:true},
  {id:'solteiro-preto',groupId:'g',size:'Solteiro',width:88,length:188,color:'Preto floral',height:32,available:true}];
 const ctx=vm.createContext({products:rows,enc:encodeURIComponent,esc:x=>String(x??'')});vm.runInContext(variationMarkup.toString(),ctx);
 const html=ctx.variationMarkup(rows[0]);
 assert.match(html,/Cor: Preto floral/);assert.match(html,/Cor: Marrom \/ bege floral/);assert.doesNotMatch(html,/Solteiro · 88 × 188 cm · Marrom/);
 assert.match(html,/Casal · 138 × 188 cm</);
 assert.ok(html.indexOf('Cor: Marrom')<html.indexOf('Cor: Preto floral'),'fixed color order, selected color does not move first');const htmlMarrom=ctx.variationMarkup(rows[2]);assert.ok(htmlMarrom.indexOf('Cor: Marrom')<htmlMarrom.indexOf('Cor: Preto floral'),'same fixed color order when marrom is selected');assert.ok(html.indexOf('Solteiro')<html.indexOf('Casal'),'solteiro before casal');
 const baby=[{id:'a',groupId:'h',size:'Infantil',width:60,length:130,height:10,available:true},{id:'b',groupId:'h',size:'Infantil',width:60,length:130,height:12,available:true}];
 const ctx2=vm.createContext({products:baby,enc:encodeURIComponent,esc:x=>String(x??'')});vm.runInContext(variationMarkup.toString(),ctx2);
 assert.match(ctx2.variationMarkup(baby[0]),/Altura 10 cm/);assert.match(ctx2.variationMarkup(baby[0]),/Altura 12 cm/);
 globalThis.products=rows;globalThis.productDimensions=p=>p.width+' × '+p.length;
 try{assert.equal(variationSelectedLabel(rows[0]),'Casal · 138 × 188 cm · Preto floral');}finally{delete globalThis.products;delete globalThis.productDimensions;}
});
test('a grouped family prefers its available matching variation without changing family order',()=>{
 const rows=[{id:'first',groupId:'g',available:false},{id:'single',available:true},{id:'second',groupId:'g',available:true},{id:'third',groupId:'g',available:true},{id:'last',groupId:'h',available:false}];
 assert.deepEqual(groupedProducts(rows).map(p=>p.id),['second','single','last']);
 assert.deepEqual(groupedProducts(rows.filter(p=>p.id!=='second'&&p.id!=='third')).map(p=>p.id),['first','single','last'],'grouping cannot introduce variants that did not match the active filters');
});

test('normalization retains public family fields and suppresses expired or future discounts',()=>{
 const row={id:'p',name:'Modelo',available:true,price:100,old:200,product_group_id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',group_name:'Linha'};
 assert.equal(normalizeCatalog([{...row,offer_ends_at:'2020-01-01'}])[0].old,0);
 assert.equal(normalizeCatalog([{...row,offer_starts_at:'2099-01-01'}])[0].old,0);
 const p=normalizeCatalog([row])[0];assert.equal(p.groupId,row.product_group_id);assert.equal(p.groupName,'Linha');assert.equal(p.old,200);
});

test('missing tariffs remain unknown while an explicit zero tariff remains a valid quote',()=>{
 const rows=normalizeDeliveryRegions([{municipality:'Sem tarifa',urban_price:null,rural_price:85},{municipality:'Grátis',urban_price:0,rural_price:0}]);
 assert.equal(deliveryEstimate('Sem tarifa','urban',rows),null);
 assert.equal(deliveryEstimate('Sem tarifa','rural',rows).price,85);
 assert.equal(deliveryEstimate('Grátis','urban',rows).price,0);
});

test('share text uses the friendly public URL and omits unavailable product prices',()=>{
 const row={id:'p',name:'Linha &amp; Conforto',brand:'Marca',size:'Casal',available:false,price:100};
 let data=productShareData(row,'https://armincolchoes.vercel.app');assert.equal(data.url,'https://armincolchoes.vercel.app/p/p');assert.match(data.text,/Linha & Conforto/);assert.doesNotMatch(data.text,/R\$/);
 data=productShareData({...row,available:true},'https://armincolchoes.vercel.app');assert.match(data.text,/100,00/);
});

test('freight uses city and urban/rural values separately, unknown regions are not free delivery',()=>{
 const rows=normalizeDeliveryRegions([{municipality:'Venâncio Aires',urban_price:60,rural_price:85,confirmed:true},{municipality:'Lajeado',urban_price:120,rural_price:145,confirmed:false}]);
 assert.equal(deliveryEstimate('venancio aires','rural',rows).price,85);assert.equal(deliveryEstimate('Lajeado','urban',rows).confirmed,false);assert.equal(deliveryEstimate('Outra cidade','urban',rows),null);
 const base={phone:'51999991234',items:[{product:{name:'Modelo',available:true,price:100,brand:'Marca',size:'Casal'},quantity:1}],payment:'pix',delivery:'ship',city:'Lajeado',area:'rural',freight:deliveryEstimate('Lajeado','rural',rows)};
 const text=new URL(createWhatsAppOrder(base)).searchParams.get('text');
 assert.match(text,/orçamento/);assert.match(text,/produtos: R\$\s100,00/);assert.match(text,/Frete estimado \(interior\): R\$\s145,00/);assert.doesNotMatch(text,/245,00/);assert.match(text,/não confirma compra nem reserva/);
 const pickup=new URL(createWhatsAppOrder({...base,delivery:'pickup'})).searchParams.get('text');assert.match(pickup,/sem cobrança/);assert.doesNotMatch(pickup,/145,00/);
});

test('optional analytics require consent, honor privacy signals and previews, and deduplicate interest',async()=>{
 const sent=[];let consent=false;
 const ctx=vm.createContext({previewMode:false,arminConfig:{},catalogEventTimes:new Map(),store:()=>consent,navigator:{},crypto:{randomUUID:()=> 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'},fetch:async(url,options)=>{sent.push(JSON.parse(options.body));}});
 vm.runInContext('const CONSENT_VERSION='+JSON.stringify(CONSENT_VERSION)+';'+[consentRecord,consentAllows,trackCatalogEvent].map(fn=>fn.toString()).join('\n'),ctx);ctx.trackCatalogEvent('product_view',{product_id:'a'});assert.equal(sent.length,0);
 consent=true;ctx.previewMode=true;ctx.trackCatalogEvent('product_view',{product_id:'a'});assert.equal(sent.length,0);
 ctx.previewMode=false;ctx.navigator.globalPrivacyControl=true;ctx.trackCatalogEvent('product_view',{product_id:'a'});assert.equal(sent.length,0);
 ctx.navigator.globalPrivacyControl=false;ctx.trackCatalogEvent('product_view',{product_id:'a'});ctx.trackCatalogEvent('product_view',{product_id:'a'});assert.equal(sent.length,1);assert.equal(sent[0].consent,true);assert.deepEqual(Object.keys(sent[0]).sort(),['consent','event_id','product_id','type']);
});

test('public collection refresh uses only the token RPC and does not expose private customer or seller fields',async()=>{
 const urls=[],events=[];let response={title:'Para você',products:[{id:'p',name:'Modelo',available:true,price:100,private_field:'never'}]};
 const ctx=vm.createContext({publicCollections:new Map(),publicCollectionPending:new Set(),arminConfig:{supabaseUrl:'https://public.test',supabasePublishableKey:'public'},fetch:async(url,options)=>{urls.push([url,JSON.parse(options.body)]);return {ok:true,json:async()=>response};},AbortSignal,normalizeCatalog,products:[],location:{hash:'#/colecao/abcdefghijklmnopqrst'},render(){},trackCatalogEvent:(...args)=>events.push(args)});
 vm.runInContext(loadPublicCollection.toString(),ctx);await ctx.loadPublicCollection('abcdefghijklmnopqrst');
 assert.equal(urls[0][0],'https://public.test/rest/v1/rpc/public_catalog_collection');assert.deepEqual(urls[0][1],{p_token:'abcdefghijklmnopqrst'});assert.equal(ctx.products[0].private_field,undefined);assert.equal(events[0][0],'collection_view');
 response=null;ctx.publicCollections.clear();await ctx.loadPublicCollection('abcdefghijklmnopqrst');assert.equal(ctx.publicCollections.get('abcdefghijklmnopqrst').error,true);
});

test('collections preserve chosen variations and omit withdrawn products and expired links',async()=>{
 const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8'),start=source.indexOf('function grid('),end=source.indexOf('\nfunction ',start+1);
 const a={id:'a',name:'Casal',groupId:'same',available:true},b={id:'b',name:'Queen',groupId:'same',available:true};
 const record={title:'Minha coleção',products:[a,b,{id:'withdrawn',available:true}]};const token='abcdefghijklmnopqrst';
 const ctx=vm.createContext({publicCollections:new Map([[token,record]]),products:[a,b],groupedProducts,esc:x=>x,bread:()=>'',empty:()=>'<p>Indisponível</p>',card:p=>'<article>'+p.id+'</article>'});
 vm.runInContext(source.slice(start,end)+'\n'+collectionPage.toString(),ctx);
 const html=ctx.collectionPage(token);assert.match(html,/<article>a<\/article><article>b<\/article>/);assert.doesNotMatch(html,/withdrawn/);
 record.expiresAt=Date.now()-100;assert.equal(ctx.collectionPage(token),'<p>Indisponível</p>');
});

test('commercial metadata reads active public entities and validates external brand URLs',async()=>{
 const urls=[];const responses=[[{name:'Nova & marca',website:'javascript:alert(1)',logo_url:'https://example.com/logo.png'}],[{name:'Acessórios'}],[{municipality:'Lajeado',urban_price:120,rural_price:145,confirmed:false}],[{phone:'(51) 3741-1802',max_installments:6,address:'Endereço existente',private_token:'never'}]];
 const ctx=vm.createContext({arminConfig:{supabaseUrl:'https://public.test',supabasePublishableKey:'public'},fetch:async url=>{urls.push(url);return {ok:true,json:async()=>responses.shift()};},AbortSignal,safePublicUrl,URL,brandLogos:{},publicBrands:[],publicCategories:[],deliveryRegions:[],normalizeDeliveryRegions,storeSettings:{max_installments:9}});
 vm.runInContext(loadCommercialMetadata.toString(),ctx);await ctx.loadCommercialMetadata();
 assert.match(urls[0],/brands.*active=eq.true/);assert.match(urls[1],/categories.*active=eq.true/);assert.match(urls[2],/delivery_regions_public/);assert.match(urls[3],/store_settings_public/);
 assert.equal(ctx.publicBrands[0].website,'');assert.equal(ctx.publicBrands[0].logo,'https://example.com/logo.png');assert.equal(ctx.publicCategories[0],'Acessórios');assert.equal(ctx.storeSettings.max_installments,6);assert.equal(ctx.storeSettings.private_token,undefined);
});
test('cleared public settings remove stale values and hide the phone until a valid number is configured again',async()=>{
 const settings={phone:'555137411802',address:'Endereço antigo',hours:'Horário antigo',commercial_terms:'Condições antigas',max_installments:10};
 const cleared={phone:null,address:null,hours:null,commercial_terms:null,surcharge_notice:null,pickup_info:null,delivery_info:null,max_installments:10};
 let fails=false;const ctx=vm.createContext({arminConfig:{supabaseUrl:'https://public.test',supabasePublishableKey:'public'},fetch:async url=>{if(fails)throw Error('offline');return {ok:true,json:async()=>url.includes('store_settings_public')?[cleared]:[]};},AbortSignal,safePublicUrl,URL,brandLogos:{},publicBrands:[],publicCategories:[],deliveryRegions:[],normalizeDeliveryRegions,storeSettings:settings});
 vm.runInContext(loadCommercialMetadata.toString(),ctx);await ctx.loadCommercialMetadata();
 for(const name of ['phone','address','hours','commercial_terms','surcharge_notice','pickup_info','delivery_info'])assert.equal(settings[name],'',name+' honors explicit null');
 const phoneLink={href:'tel:+555137411802',hidden:false,textContent:'(51) 3741-1802',dataset:{storePhone:''}},address={dataset:{storeField:'address'},textContent:'Endereço antigo'};
 ctx.document={querySelectorAll:selector=>selector==='[data-store-field]'?[address]:[phoneLink]};ctx.formatPhoneInput=formatPhoneInput;
 vm.runInContext(applyStoreSettings.toString(),ctx);ctx.applyStoreSettings();assert.equal(phoneLink.hidden,true);assert.equal(address.textContent,'');
 settings.phone='5551999991234';ctx.applyStoreSettings();assert.equal(phoneLink.hidden,false);assert.equal(phoneLink.href,'tel:+5551999991234');assert.equal(phoneLink.textContent,'(51) 99999-1234');
 fails=true;await ctx.loadCommercialMetadata();assert.equal(settings.phone,'5551999991234','network failure keeps the last successful setting');
});

test('serialized commercial helpers apply the blue theme without ReferenceError',async()=>{
 const {commercialHelpers}=await import('../scripts/public-commercial.mjs');
 const root={dataset:{},classList:{add(){},remove(){}}};
 const storage={};
 const ctx=vm.createContext({console,setInterval:()=>1,clearInterval(){},setTimeout:()=>0,
  localStorage:{setItem:(k,v)=>{storage[k]=v;},getItem:k=>storage[k]??null},
  document:{documentElement:root,hidden:false,querySelector:()=>null,addEventListener(){},querySelectorAll:()=>[]},
  window:{matchMedia:()=>({matches:true}),addEventListener(){}},
  storeSettings:{theme:'azul-posts',theme_background:'variando'}});
 vm.runInContext(commercialHelpers,ctx);
 vm.runInContext('applyStoreTheme()',ctx);
 assert.equal(root.dataset.theme,'azul-posts');
 assert.ok(['pontos','tijolinhos','ondas','marca','rabisco'].includes(root.dataset.bg));
 assert.equal(JSON.parse(storage['armin-theme']).theme,'azul-posts');
 ctx.storeSettings.theme='atual';
 vm.runInContext('applyStoreTheme()',ctx);
 assert.equal(root.dataset.theme,undefined);
 assert.equal(JSON.parse(storage['armin-theme']).theme,'atual');
});
