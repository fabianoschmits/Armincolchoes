import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {parseMoney} from '../admin/money.js';
import {hasUnpublishedChanges,toProductModel,toProductPayload} from '../admin/product-model.js';
import {createEditorDraftMemory} from '../admin/editor-state.js';

const source=await readFile(new URL('../admin/painel-admin.js',import.meta.url),'utf8');
function functionSource(name){
  const start=source.indexOf('function '+name+'(');
  assert.notEqual(start,-1,'production helper '+name+' exists');
  const end=source.indexOf('\n}',start);
  const firstLineEnd=source.indexOf('\n',start);
  return source.slice(start,source.slice(start,firstLineEnd).endsWith('}')?firstLineEnd:end+2);
}

function input(name,value,type='text'){
  return {name,value,type,hasAttribute:()=>false};
}

function select(name,value){
  return {...input(name,value,'select-one'),set innerHTML(html){
    this.options=html;
    this.value=/value="([^"]*)" selected/.exec(html)?.[1]??'';
  }};
}

function editorContext(){
  const brands=[{id:1,name:'Castor'},{id:2,name:'Nova marca'}];
  const current=toProductModel({id:'p1',name:'Colchão original',brand_id:1,category:'Colchões',stock:2,price:100,listing_state:'announced',status:'published',updated_at:'2026-12-08T12:00:00Z',product_images:[{position:0,url:'/fallback.svg'}]},brands);
  current.publicationSnapshot={product:{...toProductPayload(current,brands).p_product,stock:2},images:['/fallback.svg']};
  const fields=[input('name',current.name),select('brand',current.brand),select('cat',current.cat),input('description','Texto ainda não salvo')];
  fields.namedItem=name=>fields.find(field=>field.name===name);
  const form={elements:fields};
  const publish={disabled:true};
  const saveState={textContent:'',classList:{toggle(){}}};
  const summary={dataset:{editorSummary:'info'},textContent:''};
  const nodes={'#editorform':form,'[data-publish]':publish,'#editor-save-state':saveState};
  const context=vm.createContext({current,brands,groups:[],mutationBusy:false,editorBaseline:JSON.stringify(current),editorDrafts:createEditorDraftMemory(),parseMoney,hasUnpublishedChanges,canManageProducts:()=>true,$:selector=>nodes[selector]??null,document:{querySelectorAll:()=>[summary]},money:value=>'R$ '+value});
  vm.runInContext(source.split('\n').find(line=>line.startsWith('const esc =')),context);
  for(const name of ['opts','groupOptions','syncForm','syncEditorSelect','updatePreview','updatePublishState','updateEditorSummaries','refreshCarouselEditor','rememberEditorDraft','editorHasChanges','confirmEditorNavigation'])vm.runInContext(functionSource(name),context);
  return {context,current,fields,form,publish,saveState,summary,nodes};
}

for(const [field,values,created] of [['brand',['Castor','Nova marca'],'Nova marca'],['cat',['Colchões','Travesseiros'],'Travesseiros']]){
  test('a newly created '+field+' becomes selectable without losing editor text',()=>{
    const {context,current,fields,saveState,summary}=editorContext();
    fields.namedItem('name').value='Nome em edição';
    context.syncEditorSelect(field,values,created);
    assert.equal(fields.namedItem(field).value,created);
    assert.equal(current[field],created);
    assert.equal(current.name,'Nome em edição');
    assert.equal(current.description,'Texto ainda não salvo');
    assert.match(summary.textContent,/Nome em edição/);
    assert.ok(summary.textContent.includes(created));
    assert.equal(saveState.textContent,'Alterações não salvas');
  });
}

test('changing only a carousel highlight enables publication and updates the save state',()=>{
  const {context,current,publish,saveState}=editorContext();
  context.updatePublishState();
  assert.equal(publish.disabled,true,'an unchanged published product starts disabled');
  current.draftCarouselPosition=1;
  assert.doesNotThrow(()=>context.refreshCarouselEditor());
  assert.equal(publish.disabled,false,'the changed carousel can be reviewed and published');
  assert.equal(saveState.textContent,'Alterações não salvas');
});

test('leaving an unchanged carousel product does not create a draft or ask to discard changes',()=>{
  const {context,current,fields}=editorContext();
  fields.namedItem('description').value=current.description;
  current.carouselPosition=1;
  current.draftCarouselPosition=1;
  context.editorBaseline=JSON.stringify(current);
  fields.push({...input('carouselSlot','1','radio'),checked:true},{...input('carouselSlot','2','radio'),checked:false});
  let confirmations=0;
  context.window={confirm(){confirmations++;return false;}};
  assert.equal(context.confirmEditorNavigation(),true,'the unchanged product can be left freely');
  assert.equal(confirmations,0);
  assert.equal(context.editorDrafts.hasChanges(),false);
  assert.equal(Object.hasOwn(current,'carouselSlot'),false,'slot controls are not product fields');
  assert.equal(current.draftCarouselPosition,1);
});

test('changing the brand immediately refreshes matching families and clears incompatible linkage',()=>{
 const {context,current,fields,nodes}=editorContext();
 const first='f34c361e-8b5c-46a2-a1cf-5815562aba80',second='fa4c361e-8b5c-46a2-a1cf-5815562aba81';
 context.groups=[{id:first,name:'Família Castor',brand_id:1},{id:second,name:'Família nova',brand_id:2}];
 const group=select('productGroupId',first);nodes['#product-group-select']=group;fields.push(group);current.productGroupId=first;
 fields.namedItem('brand').value='Nova marca';context.syncForm();context.updatePreview();
 assert.equal(current.productGroupId,null);assert.equal(group.value,'');assert.match(group.options,/Família nova/);assert.doesNotMatch(group.options,/Família Castor/);
 assert.equal(current.description,'Texto ainda não salvo');
});

test('the variations disclosure shows the family name or an explicit no-family summary',()=>{
 const {context,current,summary}=editorContext();summary.dataset.editorSummary='variations';
 context.updateEditorSummaries();assert.equal(summary.textContent,'Sem família');
 context.groups=[{id:'group',name:'Wellness Pocket',brand_id:1}];current.productGroupId='group';context.updateEditorSummaries();assert.equal(summary.textContent,'Wellness Pocket');
});
