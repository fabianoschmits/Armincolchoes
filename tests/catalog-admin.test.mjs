import test from 'node:test';
import assert from 'node:assert/strict';
import {duplicateProductModel,toProductModel,toProductPayload,hasUnpublishedChanges} from '../admin/product-model.js';
import {validateTaxonomy,validateCollection,validateRegion,validateStoreSettings} from '../admin/commercial-model.js';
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
test('collections limit thirty unique product ids and bounded expiration',()=>{
 const ids=Array.from({length:30},(_,i)=>'p'+i);assert.equal(validateCollection({title:'Seleção',expires_at:'2027-01-01',active:true},ids).title,'Seleção');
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
 const controller=createCommercialController({backend:{async loadCollections(){return [collection];},async loadPublicProducts(){return [];},async deactivateCollection(value){state.deactivated.push(value);collection.active=false;}},getIdentity:()=>({id:'seller',role:'seller'}),getBrands:()=>[{id:7,name:'Inducol',active:true}],getCategories:()=>[],getGroups:()=>[],getCurrentBrandId:()=>7,main:state.main,dialog:{},showDialog:markup=>state.markup=markup,dialogHead:title=>'<h2>'+title+'</h2>',operation:task=>{const pending=task(()=>true);state.operations.push(pending);return pending;},notify:message=>state.notifications.push(message),reload:async()=>{},onGroupSaved:()=>{},onCollectionsRoute:()=>{}});
 return {controller,state,listeners,id,restore(){for(const [name,value] of Object.entries(original)){if(value===undefined)delete globalThis[name];else globalThis[name]=value;}}};
}

test('creating a family from the editor preselects the product brand and requires it',()=>{
 const fixture=commercialFixture();try{fixture.controller.openGroup(null,true);assert.match(fixture.state.markup,/<select name="brand_id" required>/);assert.match(fixture.state.markup,/<option value="7" selected>Inducol<\/option>/);assert.doesNotMatch(fixture.state.markup,/>Sem marca<\/option>/);}finally{fixture.restore();}
});

test('catalog management can deactivate a collection after all its products leave the showcase',async()=>{
 const fixture=commercialFixture();try{
  await fixture.controller.render('colecoes');assert.match(fixture.state.main.innerHTML,/Desativar catálogo/);
  const button={disabled:false,dataset:{commercialAction:'collection-deactivate',id:fixture.id}};
  fixture.listeners.click({target:{closest:()=>button}});await Promise.all(fixture.state.operations);
  assert.deepEqual(fixture.state.deactivated,[fixture.id]);assert.ok(fixture.state.notifications.includes('Catálogo desativado. O histórico e os produtos vinculados foram preservados.'));
 }finally{fixture.restore();}
});
