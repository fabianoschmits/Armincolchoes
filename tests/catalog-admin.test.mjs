import test from 'node:test';
import assert from 'node:assert/strict';
import {duplicateProductModel,toProductModel,toProductPayload,hasUnpublishedChanges} from '../admin/product-model.js';
import {validateTaxonomy,validateCollection,validateRegion,validateStoreSettings} from '../admin/commercial-model.js';
import * as commercialModel from '../admin/commercial-model.js';
import {createCommercialController} from '../admin/commercial.js';

test('duplication clears publication, identifiers, stock and offer scheduling while optionally keeping family and reference price',()=>{
 const source={id:'old',name:'Modelo',brand:'Marca',brandId:1,cat:'Colchões',productGroupId:'f34c361e-8b5c-46a2-a1cf-5815562aba80',price:100,old:150,stock:8,sku:'SKU',ean:'EAN',status:'published',listingState:'announced',images:['https://example.test/a.jpg'],history:[{delta:8}],updatedAt:'2026-01-01',publicationSnapshot:{},offerStart:'2026-01-01',offerEnd:'2026-12-01',carouselPosition:1,draftCarouselPosition:1};
 const copy=duplicateProductModel(source,'new',{keepFamily:true,copyPrice:true});
 assert.equal(copy.id,'new');assert.equal(copy.productGroupId,source.productGroupId);assert.equal(copy.price,100);
 for(const field of ['sku','ean','offerStart','offerEnd'])assert.equal(copy[field],'');
 assert.equal(copy.stock,0);assert.equal(copy.old,'');assert.equal(copy.status,'draft');assert.equal(copy.listingState,'draft');assert.equal(copy.updatedAt,null);assert.equal(copy.publicationSnapshot,null);assert.equal(copy.carouselPosition,null);assert.equal(copy.draftCarouselPosition,null);assert.deepEqual(copy.images,[]);assert.deepEqual(copy.history,[]);
 const without=duplicateProductModel(source,'other',{keepFamily:false,copyPrice:false});assert.equal(without.productGroupId,null);assert.equal(without.price,'');assert.equal(source.stock,8);
});
test('family ids roundtrip through persisted model, payload, and publication review',()=>{
 const group='f34c361e-8b5c-46a2-a1cf-5815562aba80';const model=toProductModel({id:'p',name:'Produto',product_group_id:group,product_images:[]});
 assert.equal(model.productGroupId,group);const payload=toProductPayload(model).p_product;assert.equal(payload.product_group_id,group);
 model.publicationSnapshot={product:{...payload,stock:0},images:[]};assert.equal(hasUnpublishedChanges(model),false);model.productGroupId=null;assert.equal(hasUnpublishedChanges(model),true);
});
test('legacy published listings without a family do not acquire a false unpublished change',()=>{
 const model=toProductModel({id:'p',name:'Produto',product_images:[]});
 const product=toProductPayload(model).p_product;delete product.product_group_id;
 model.publicationSnapshot={product:{...product,stock:0},images:[]};
 assert.equal(hasUnpublishedChanges(model),false);
});

test('taxonomy rejects unsafe URLs and empty names; supports explicit inactive status',()=>{
 assert.throws(()=>validateTaxonomy({name:'',active:true},'brand'));
 assert.throws(()=>validateTaxonomy({name:'Marca',website:'javascript:alert(1)'},'brand'));
 assert.throws(()=>validateTaxonomy({name:'Marca',logoUrl:'https://user:pass@example.test/a'},'brand'));
 assert.deepEqual(validateTaxonomy({name:' Marca ',description:' Texto ',website:'https://example.test',active:false},'brand'),{name:'Marca',description:'Texto',website:'https://example.test/',logo_url:null,active:false});
});

test('brand logos preserve safe local assets and reject traversal or alternate local paths',()=>{
 assert.equal(validateTaxonomy({name:'Marca',logo_url:'/marcas/ortobom-logo.svg'},'brand').logo_url,'/marcas/ortobom-logo.svg');
 for(const logo_url of ['/marcas/../logo.svg','/marcas/..','/marcas/%2e%2e/logo.svg','/marcas/nested/logo.svg','//evil.test/marcas/a.svg','/catalogo/a.svg','data:image/svg+xml,test','javascript:alert(1)'])assert.throws(()=>validateTaxonomy({name:'Marca',logo_url},'brand'),{code:'VALIDATION'},logo_url);
 assert.throws(()=>validateTaxonomy({name:'Marca',website:'/marcas/logo.svg'},'brand'),{code:'VALIDATION'});
});

test('collection date inputs expire at the end of the chosen day in Sao Paulo',()=>{
 const now=Date.parse('2026-12-11T12:00:00Z');
 assert.deepEqual(commercialModel.collectionDateLimits(now),{min:'2026-12-11',max:'2027-12-11'});
 assert.equal(commercialModel.collectionLocalDate('2026-12-13T02:59:59.999Z'),'2026-12-12');
 assert.equal(validateCollection({title:'Seleção',expires_at:'2026-12-12'},['p'],now).expires_at,'2026-12-13T02:59:59.999Z');
 assert.equal(validateCollection({title:'Seleção',expires_at:'2027-12-11'},['p'],now).expires_at,'2027-12-12T02:59:59.999Z');
 assert.throws(()=>validateCollection({title:'Seleção',expires_at:'2026-12-10'},['p'],now),{code:'VALIDATION'});
 assert.throws(()=>validateCollection({title:'Seleção',expires_at:'2027-12-12'},['p'],now),{code:'VALIDATION'});
 assert.throws(()=>validateCollection({title:'Seleção',expires_at:'2027-02-30'},['p'],now),{code:'VALIDATION'});
 assert.equal(validateCollection({title:'Seleção',active:false,expires_at:'2026-12-10'},['p'],now).active,false);
});

test('management filters combine accent-insensitive search with active and expired states',()=>{
 const now=Date.parse('2026-12-11T12:00:00Z'),items=[{id:1,name:'Colchões',active:true},{id:2,name:'Colchões antigos',active:false},{id:3,title:'Colchões Natal',active:true,expires_at:'2026-12-10T12:00:00Z'}];
 assert.deepEqual(commercialModel.filterCommercialRecords(items,{query:'colchoes',status:'active'},now).map(item=>item.id),[1]);
 assert.deepEqual(commercialModel.filterCommercialRecords(items,{query:'NATAL',status:'expired'},now).map(item=>item.id),[3]);
 assert.deepEqual(commercialModel.filterCommercialRecords(items,{status:'inactive'},now).map(item=>item.id),[2]);
 assert.equal(items.length,3);
});

test('delivery and store fields match SQL length and numeric boundaries',()=>{
 assert.throws(()=>validateRegion({municipality:'x'.repeat(121)}),{code:'VALIDATION'});
 assert.throws(()=>validateRegion({municipality:'Cidade',position:10001}),{code:'VALIDATION'});
 assert.equal(validateRegion({municipality:'Cidade',urban_price:999999.99,position:10000}).urban_price,999999.99);
 for(const [key,max] of [['address',1000],['hours',1000],['commercial_terms',4000],['surcharge_notice',1000],['pickup_info',2000],['delivery_info',2000]]){
  assert.equal(validateStoreSettings({[key]:'x'.repeat(max)})[key].length,max);
  assert.throws(()=>validateStoreSettings({[key]:'x'.repeat(max+1)}),{code:'VALIDATION'},key);
 }
});
test('collections limit thirty unique product ids and bounded expiration',()=>{
 const ids=Array.from({length:30},(_,i)=>'p'+i);assert.equal(validateCollection({title:'Seleção',expires_at:'2027-01-01',active:true},ids,Date.parse('2026-12-11T12:00:00Z')).title,'Seleção');
 assert.throws(()=>validateCollection({title:'Seleção'},[...ids,'extra']));assert.throws(()=>validateCollection({title:'Seleção'},['p1','p1']));assert.throws(()=>validateCollection({title:'Seleção',expires_at:'bad'},['p1']));
});
test('delivery and store settings use bounded explicit public commercial fields',()=>{
 assert.throws(()=>validateRegion({municipality:'Cidade',urban_price:-1,rural_price:80}));
 const region=validateRegion({municipality:'Cidade',urban_price:60,rural_price:85,active:true,confirmed:false,position:1});assert.equal(region.confirmed,false);assert.equal(region.urban_price,60);
 assert.throws(()=>validateStoreSettings({max_installments:13}));
 const settings=validateStoreSettings({max_installments:12,phone:'(51) 99961-1488',service_role:'never'});assert.equal(settings.phone,'5551999611488');assert.ok(!Object.hasOwn(settings,'service_role'));
});

function commercialFixture(){
 const listeners={},state={markup:'',main:{innerHTML:''},deactivated:[],notifications:[],operations:[]},id='f34c361e-8b5c-46a2-a1cf-5815562aba80';
 const collection={id,title:'Coleção sem publicações',public_token:id,active:true,expires_at:'2027-01-01',catalog_collection_items:[]};
 const original={document:globalThis.document,location:globalThis.location,window:globalThis.window};
 globalThis.document={addEventListener:(name,callback)=>listeners[name]=callback};globalThis.location={hash:'#/colecoes'};globalThis.window={confirm:()=>true};
 const controller=createCommercialController({backend:{async loadCollections(){return [collection];},async loadPublicProducts(){return [];},async deactivateCollection(value){state.deactivated.push(value);collection.active=false;}},getIdentity:()=>({id:'seller',role:'seller'}),getBrands:()=>[{id:7,name:'Inducol',active:true}],getCategories:()=>[],getGroups:()=>[],getCurrentBrandId:()=>7,main:state.main,dialog:{close(){}},showDialog:markup=>state.markup=markup,dialogHead:title=>'<h2>'+title+'</h2>',operation:task=>{const pending=task(()=>true);state.operations.push(pending);return pending;},notify:message=>state.notifications.push(message),reload:async()=>{},onGroupSaved:()=>{},onCollectionsRoute:()=>{}});
 return {controller,state,listeners,id,restore(){for(const [name,value] of Object.entries(original)){if(value===undefined)delete globalThis[name];else globalThis[name]=value;}}};
}

test('creating a family from the editor preselects the product brand and requires it',()=>{
 const fixture=commercialFixture();try{fixture.controller.openGroup(null,true);assert.match(fixture.state.markup,/<select name="brand_id" required>/);assert.match(fixture.state.markup,/<option value="7" selected>Inducol<\/option>/);assert.doesNotMatch(fixture.state.markup,/>Sem marca<\/option>/);}finally{fixture.restore();}
});

test('catalog management can deactivate a collection after all its products leave the showcase',async()=>{
 const fixture=commercialFixture();try{
  await fixture.controller.render('colecoes');assert.match(fixture.state.main.innerHTML,/Desativar catálogo/);
  const button={disabled:false,dataset:{commercialAction:'collection-deactivate',id:fixture.id}};
  fixture.listeners.click({target:{closest:()=>button}});
  assert.match(fixture.state.markup,/commercial-confirm/);
  fixture.listeners.submit({target:{id:'commercial-confirm',reportValidity:()=>true,closest:()=>({})},preventDefault(){}});
  await Promise.all(fixture.state.operations);
  assert.deepEqual(fixture.state.deactivated,[fixture.id]);assert.ok(fixture.state.notifications.includes('Catálogo desativado. O histórico e os produtos vinculados foram preservados.'));
 }finally{fixture.restore();}
});

test('commercial submissions preserve entered values before busy operations disable form controls',async t=>{
 const cases=[
  {route:'marcas',formId:'commercial-taxonomy',action:'taxonomy-new',values:{name:'Marca nova',description:'Descrição da marca',website:'https://example.test',logo_url:'/marcas/logo.svg',active:false},expected:{name:'Marca nova',description:'Descrição da marca',website:'https://example.test',logo_url:'/marcas/logo.svg',active:false}},
  {route:'categorias',formId:'commercial-taxonomy',action:'taxonomy-new',values:{name:'Categoria nova',description:'Descrição da categoria',active:true},expected:{name:'Categoria nova',description:'Descrição da categoria',active:true}},
  {route:'configuracoes',formId:'commercial-settings',values:{phone:'(51) 99999-1234',address:'Endereço preservado',hours:'Segunda a sexta',commercial_terms:'Condições existentes',max_installments:'6',surcharge_notice:'Aviso existente',pickup_info:'Retirada existente',delivery_info:'Entrega existente'},expected:{phone:'(51) 99999-1234',address:'Endereço preservado',hours:'Segunda a sexta',commercial_terms:'Condições existentes',max_installments:'6',surcharge_notice:'Aviso existente',pickup_info:'Retirada existente',delivery_info:'Entrega existente'}}
 ];
 for(const example of cases)await t.test(example.route,async()=>{
  const original={document:globalThis.document,location:globalThis.location,window:globalThis.window,FormData:globalThis.FormData},listeners={},operations=[],saved=[];
  const controls=Object.entries(example.values).map(([name,value])=>({name,value:typeof value==='boolean'?'on':value,type:typeof value==='boolean'?'checkbox':'text',checked:value===true,disabled:false}));
  const elements=Object.assign(controls,Object.fromEntries(controls.map(control=>[control.name,control])));
  const form={id:example.formId,elements,reportValidity:()=>true,closest:()=>example.formId==='commercial-settings'?null:{}};
  // Match browser FormData's successful-control rule: disabled fields and
  // unchecked checkboxes are omitted, while native FormData stores the values.
  globalThis.FormData=class extends original.FormData{constructor(target){super();for(const control of target.elements)if(!control.disabled&&(control.type!=='checkbox'||control.checked))this.append(control.name,control.value);}};
  globalThis.document={addEventListener:(name,handler)=>listeners[name]=handler};globalThis.location={hash:'#/'+example.route};globalThis.window={confirm:()=>true};
  try{
   createCommercialController({backend:{async saveBrand(data){saved.push(structuredClone(data));},async saveCategory(data){saved.push(structuredClone(data));},async saveStoreSettings(data){saved.push(structuredClone(data));},async loadStoreSettings(){return example.values;}},getIdentity:()=>({id:'admin',role:'admin'}),getBrands:()=>[],getCategories:()=>[],getGroups:()=>[],main:{innerHTML:''},dialog:{close(){}},showDialog(){},dialogHead:()=>'',operation:task=>{for(const control of controls)control.disabled=true;const pending=task(()=>true);operations.push(pending);return pending;},notify(){},reload:async()=>{},onGroupSaved(){},onCollectionsRoute(){}});
   if(example.action){const button={dataset:{commercialAction:example.action,kind:example.route}};listeners.click({target:{closest:()=>button}});}
   listeners.submit({target:form,preventDefault(){}});await Promise.all(operations);
   assert.deepEqual(saved,[example.expected]);
  }finally{for(const [name,value] of Object.entries(original)){if(value===undefined)delete globalThis[name];else globalThis[name]=value;}}
 });
});
