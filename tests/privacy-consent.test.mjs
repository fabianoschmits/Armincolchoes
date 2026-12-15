import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {CONSENT_VERSION,consentRecord,consentAllows,saveConsent,legalPage,privacyMarkup} from '../scripts/public-commercial.mjs';
import {createCatalogEventsHandler} from '../api/catalog-events.mjs';

function consentContext(initial={}){
 const data=new Map(Object.entries(initial));
 const ctx=vm.createContext({
  catalogEventTimes:new Map(),
  localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},
  cart:{a:1},favs:['a'],compare:[],
 });
 ctx.store=(k,d)=>{try{return JSON.parse(data.get('armin-'+k))??d}catch{return d}};
 ctx.save=(k,v)=>data.set('armin-'+k,JSON.stringify(v));
 vm.runInContext('const CONSENT_VERSION='+JSON.stringify(CONSENT_VERSION)+';'+[consentRecord,consentAllows,saveConsent].map(fn=>fn.toString()).join('\n'),ctx);
 return {ctx,data};
}

test('consent defaults to necessary only and records version, date and choices',()=>{
 const {ctx,data}=consentContext();
 assert.equal(ctx.consentRecord(),null);
 assert.equal(ctx.consentAllows('necessary'),true);
 assert.equal(ctx.consentAllows('functional'),false);
 assert.equal(ctx.consentAllows('statistics'),false);
 const record=ctx.saveConsent({functional:true,statistics:false});
 assert.equal(record.version,CONSENT_VERSION);
 assert.ok(Date.parse(record.decidedAt)>0);
 assert.equal(JSON.parse(data.get('armin-consent')).statistics,false);
 assert.equal(ctx.consentAllows('functional'),true);
 assert.equal(ctx.consentAllows('statistics'),false);
});

test('refusing functional clears saved favorites/selection and legacy analytics consent migrates',()=>{
 const {ctx,data}=consentContext({'armin-cart':'{"a":1}','armin-favs':'["a"]'});
 ctx.saveConsent({functional:false,statistics:false});
 assert.equal(data.has('armin-cart'),false);
 assert.equal(data.has('armin-favs'),false);
 const legacy=consentContext({'armin-analytics-consent':'true'});
 assert.equal(legacy.ctx.consentAllows('statistics'),true);
});

test('legal pages are complete, honest about no online sales and invent no marketing cookies',()=>{
 for(const kind of ['privacidade','cookies','termos']){
  const html=legalPage(kind);
  assert.match(html,/Eletro Armin/);
  assert.match(html,/15 de dezembro de 2026/);
 }
 assert.match(legalPage('privacidade'),/art\. 18 da LGPD/);
 assert.match(legalPage('privacidade'),/ANPD/);
 assert.match(legalPage('cookies'),/Não usamos cookies de publicidade ou marketing/);
 assert.match(legalPage('cookies'),/90 dias/);
 assert.match(legalPage('termos'),/Não há compra, pagamento ou reserva pelo site/);
});

test('footer and popup expose accept, refuse, customize and legal links',async()=>{
 const index=await readFile(new URL('../site/index.html',import.meta.url),'utf8');
 for(const href of ['#/privacidade','#/cookies','#/termos'])assert.ok(index.includes(href),href);
 assert.match(index,/data-consent-open>Privacidade e cookies</);
 const source=await readFile(new URL('../scripts/public-commercial.mjs',import.meta.url),'utf8');
 for(const label of ['Aceitar','Recusar','Ver mais','Salvar escolhas','Necessários','Funcionais','Estatísticos'])assert.ok(source.includes(label),label);
 globalThis.store=()=>null;assert.match(privacyMarkup(),/data-consent-open/);delete globalThis.store;
});

test('catalog events API accepts page views only for known sections',async()=>{
 const written=[];
 const handler=createCatalogEventsHandler({env:{SUPABASE_URL:'https://x.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'k'},consumeLimit:async()=>true,createClientFn:()=>({rpc:async(name,args)=>{written.push([name,args]);return{error:null};}})});
 const call=async body=>{
  const res={statusCode:200,setHeader(){},end(){}};
  await handler({method:'POST',headers:{host:'loja.test',origin:'https://loja.test'},body},res);
  return res.statusCode;
 };
 const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 assert.equal(await call({consent:true,type:'page_view',event_id:id,page:'inicio'}),204);
 assert.equal(written[0][1].p_event.page,'inicio');
 assert.equal(await call({consent:true,type:'page_view',event_id:id,page:'https://evil.example'}),400);
 assert.equal(await call({consent:true,type:'search',event_id:id,page:'busca',term:'segredo'}),400);
});
