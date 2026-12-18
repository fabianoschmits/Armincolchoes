import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {parseMoney,formatMoneyInput} from '../admin/money.js';
import {hasUnpublishedChanges,toProductModel,toProductPayload} from '../admin/product-model.js';
import {createEditorDraftMemory} from '../admin/editor-state.js';

const source=await readFile(new URL('../admin/painel-admin.js',import.meta.url),'utf8');
function functionSource(name){
  let start=source.indexOf('function '+name+'(');
  assert.notEqual(start,-1,'production helper '+name+' exists');
  if(source.slice(start-6,start)==='async ')start-=6;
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

test('a family created for another brand is cleared from both the model and the cached selector',()=>{
 const {context,current,fields,nodes}=editorContext();
 context.groups=[{id:'other-brand-family',name:'Família de outra marca',brand_id:2}];
 const group=select('productGroupId','other-brand-family');group.dataset={brandId:'1'};
 nodes['#product-group-select']=group;fields.push(group);current.productGroupId=group.value;
 context.updatePreview();
 assert.equal(current.productGroupId,null);
 assert.equal(group.value,'','the visible selector must not restore an incompatible family on save');
 context.syncForm();assert.equal(current.productGroupId,null);
});

test('publication review exposes changes to identifiers, minimum stock and retained commercial metadata',()=>{
 const {context,current}=editorContext();
 context.toProductPayload=toProductPayload;
 vm.runInContext(functionSource('publicationDiffSummary'),context);
 const patches=[['sku','NOVO-SKU','SKU'],['ean','7890123456789','EAN'],['minimum',4,'Estoque mínimo'],['featured',true,'Destaque'],['sourceUrl','https://example.test/ficha','Origem']];
 for(const [key,value,label] of patches){
  const edited={...current,[key]:value};
  assert.equal(hasUnpublishedChanges(edited,context.brands),true);
  const review=context.publicationDiffSummary(edited);
  assert.match(review,new RegExp(label));
  assert.doesNotMatch(review,/Nenhuma alteração pendente/);
 }
});

test('first access accepts a missing commercial phone without an unlock step',()=>{
 const context=vm.createContext({identity:{id:'seller',role:'seller',fullName:'Pessoa',email:'p@example.test',phone:''},isAdmin:()=>false,formatPhoneInput:value=>value||'',errorBox:()=>''});
 vm.runInContext(source.split('\n').find(line=>line.startsWith('const esc =')),context);
 vm.runInContext(functionSource('profilePage'),context);
 const first=context.profilePage();
 const phone=/<input\b[^>]*name="phone"[^>]*>/.exec(first)?.[0];
 assert.ok(phone);
 assert.doesNotMatch(phone,/\breadonly\b/);
 assert.match(phone,/\brequired\b/);
 assert.match(first,/primeiro acesso|Complete seu perfil/i);
 context.identity.phone='5551999991234';
 assert.match(/<input\b[^>]*name="phone"[^>]*>/.exec(context.profilePage())[0],/\breadonly\b/);
});

test('the current admin can edit contact details while their role and access remain protected',()=>{
 let markup='';
 const member={user_id:'self',full_name:'Admin',email:'a@example.test',role:'admin',active:true,phone:''};
 const context=vm.createContext({identity:{id:'self',role:'admin'},teamMembers:[member,{...member,user_id:'other'}],isAdmin:()=>true,formatPhoneInput:value=>value||'',errorBox:()=>'',dialogHead:()=>'',showDialog:value=>markup=value});
 vm.runInContext(source.split('\n').find(line=>line.startsWith('const esc =')),context);
 vm.runInContext(functionSource('openTeamAccess'),context);
 context.openTeamAccess('self');
 assert.match(/<select\b[^>]*name="role"[^>]*>/.exec(markup)[0],/\bdisabled\b/);
 assert.match(/<input\b[^>]*name="active"[^>]*>/.exec(markup)[0],/\bdisabled\b/);
 assert.match(markup,/própri[ao].*(permiss|acesso)|permiss.*própri[ao]/i);
 assert.doesNotMatch(markup,/data-delete-staff/);
 context.openTeamAccess('other');
 assert.doesNotMatch(/<select\b[^>]*name="role"[^>]*>/.exec(markup)[0],/\bdisabled\b/);
 assert.match(markup,/data-delete-staff="other"/);
});

test('saving the current admin never submits a self-demotion from form state',async()=>{
 let payload;
 const context=vm.createContext({identity:{id:'self',role:'admin'},isAdmin:()=>true,backend:{updateStaff:async value=>payload=value},operation:async task=>task(()=>true),dialog:{close(){}},notify(){},renderTeam:async()=>{}});
 vm.runInContext(functionSource('saveTeamAccess'),context);
 await context.saveTeamAccess({reportValidity:()=>true,dataset:{id:'self'},elements:{fullName:{value:' Admin '},role:{value:'seller'},active:{checked:false},phone:{value:''},password:{value:''}}});
 assert.equal(payload.role,'admin');
 assert.equal(payload.active,true);
 assert.equal(payload.fullName,'Admin');
});

test('stock management offers adjustment in the gear menu',()=>{
 const context=vm.createContext({route:'estoque',routeSections:{},listingLabels:{all:'Todos os anúncios'},canManageProducts:()=>true,heading:(title,description)=>'<h1>'+title+'</h1><p>'+description+'</p>',query:'',brand:'',status:'',brandNames:()=>[],opts:()=>'',errorBox:()=>''});
 vm.runInContext(source.split('\n').find(line=>line.startsWith('const esc =')),context);
 vm.runInContext(functionSource('listPage'),context);
 assert.match(context.listPage(),/<h1>Estoque<\/h1>/);
 const {context:cards,current}=editorContext();
 Object.assign(cards,{route:'estoque',listingSection:()=> 'announced',listingActions:()=>['pause'],isAdmin:()=>true,actionLabels:{pause:'Pausar'},listingLabels:{announced:'Anunciados'},safeImg:value=>value,pic:()=>'',pill:()=>'',selecting:false});
 vm.runInContext(functionSource('cardGearMenu'),cards);vm.runInContext(functionSource('productCard'),cards);
 const markup=cards.productCard(current);
 assert.match(markup,/class="card-gear"/);assert.match(markup,/aria-label="Opções de /);assert.match(markup,/data-move="p1"/);assert.doesNotMatch(markup,/card-actions|Mais ações/);
});

test('quick taxonomy creation accepts backend limits and internal brand logo references',()=>{
 let markup='';
 const context=vm.createContext({showDialog:value=>markup=value,dialogHead:()=>'',errorBox:()=>'',brandCatalogRows:()=>'',categoryCatalogRows:()=>''});
 for(const name of ['taxonomyFields','openBrandCatalogModal','openCategoryCatalogModal']){
  if(name==='taxonomyFields'&&!source.includes('function taxonomyFields('))continue;
  vm.runInContext(functionSource(name),context);
 }
 context.openBrandCatalogModal();
 assert.match(/<input\b[^>]*name="name"[^>]*>/.exec(markup)[0],/maxlength="100"/);
 assert.match(/<input\b[^>]*name="website"[^>]*>/.exec(markup)[0],/maxlength="2048"/);
 const logo=/<input\b[^>]*name="logoUrl"[^>]*>/.exec(markup)[0];
 assert.match(logo,/type="text"/);
 assert.match(logo,/maxlength="2048"/);
 assert.match(markup,/\/marcas\//);
 context.openCategoryCatalogModal();
 assert.match(markup,/name="description"[^>]*maxlength="2000"/);
});

test('editor keeps every product control once and associates the brand and category text with their selects',()=>{
 const {context,current}=editorContext();
 Object.assign(context,{formatMoneyInput,brandNames:()=>['Castor'],categoryNames:()=>['Colchões'],editorSections:()=>({isOpen:()=>true}),sizes:{Casal:{}},errorBox:()=>'',carouselHighlightMarkup:()=>'',listingSection:()=> 'announced',pill:()=>''});
 for(const name of ['field','section','editor'])vm.runInContext(functionSource(name),context);
 const markup=context.editor();
 for(const name of ['name','brand','cat','sku','ean','description','size','type','comfort','density','width','length','height','weight','color','warranty','materials','features','price','old','installments','offerStart','offerEnd','interestFree','stock','minimum','productGroupId']){
  assert.equal((markup.match(new RegExp('name="'+name+'"','g'))||[]).length,1,name+' remains editable exactly once');
 }
 for(const [key,label] of [['brand','Marca'],['cat','Categoria']]){
  const control=/<select[^>]*name="PLACEHOLDER"[^>]*>/.source.replace('PLACEHOLDER',key);
  const id=/\bid="([^"]+)"/.exec(new RegExp(control).exec(markup)[0])?.[1];
  assert.ok(id,key+' has a stable id');
  assert.match(markup,new RegExp('<label[^>]*for="'+id+'"[^>]*>'+label+'<'));
 }
 assert.equal(current.publicationSnapshot.product.stock,2,'rendering does not replace retained metadata');
});

test('saving the required first-access contact returns to the panel only after a confirmed save',async()=>{
 let active=true;
 const location={hash:'#/perfil'};
 const context=vm.createContext({identity:{id:'seller',phone:''},location,clearError(){},backend:{updateProfile:async()=>({id:'seller',phone:'5551999991234'})},operation:async task=>task(()=>active),updateShell(){},notify(){}});
 vm.runInContext(functionSource('saveProfile'),context);
 const form={reportValidity:()=>true,elements:{fullName:{value:'Pessoa'},phone:{value:'(51) 99999-1234'}}};
 active=false;await context.saveProfile(form);assert.equal(location.hash,'#/perfil');
 active=true;await context.saveProfile(form);assert.equal(location.hash,'/inicio');
});

test('editing text preserves the family selector and carousel position controls',()=>{
 const {context,nodes}=editorContext();let familyReplacements=0,slotReplacements=0,previewUpdates=0;
 nodes['#product-group-select']={dataset:{brandId:'1'},set innerHTML(_html){familyReplacements++;}};
 nodes['#carousel-editor-panel']={set innerHTML(_html){slotReplacements++;}};
 nodes['#carousel-editor-panel .carousel-preview-stage']={set outerHTML(_html){previewUpdates++;}};
 context.carouselPreviewHtml=()=>'<div>Updated preview</div>';
 context.carouselHighlightMarkup=()=>'<div>All carousel controls</div>';
 context.updatePreview();
 assert.equal(familyReplacements,0,'typing must not replace a focused family selector');
 assert.equal(slotReplacements,0,'the input event must not detach a radio before its change event');
 assert.equal(previewUpdates,1);
});

test('new stock movements remain unavailable until the initial draft is saved',()=>{
 const {context,current,nodes}=editorContext();
 const move={disabled:false},note={textContent:''};
 nodes['[data-editor-stock-move]']=move;nodes['[data-stock-move-note]']=note;
 current.updatedAt=null;context.updatePublishState();
 assert.equal(move.disabled,true);
 assert.match(note.textContent,/salve o rascunho primeiro/i);
 current.updatedAt='2026-12-11T12:00:00Z';context.updatePublishState();
 assert.equal(move.disabled,false);
 assert.doesNotMatch(note.textContent,/salve o rascunho primeiro/i);
});

test('lifecycle cards live only on the overview and link to their sections',()=>{
 const sections={anuncios:'announced',rascunhos:'draft',pausados:'paused','sem-estoque':'zero',excluidos:'deleted'};
 const labels={announced:'Anunciados',draft:'Rascunhos',paused:'Pausados',zero:'Sem estoque',deleted:'Excluídos'};
 const context=vm.createContext({route:'anuncios',routeSections:sections,listingLabels:labels,heading:()=>'',query:'',brand:'',status:'',brandNames:()=>[],opts:()=>'',errorBox:()=>'',currentSection:()=>sections[context.route],products:[],statusMatches:()=>true});
 vm.runInContext(source.split('\n').find(line=>line.startsWith('const esc =')),context);
 vm.runInContext(source.split('\n').find(line=>line.startsWith('const statRoutes=')),context);
 for(const name of ['statCards','listPage'])vm.runInContext(functionSource(name),context);
 const cards=context.statCards();
 for(const route of Object.keys(sections))assert.match(cards,new RegExp('href="#/'+route+'"'),'overview links to '+route);
 for(const route of Object.keys(sections)){
  context.route=route;const markup=context.listPage();
  assert.doesNotMatch(markup,/lifecycle-stats|overview-stats/,route+' does not repeat the overview cards');
 }
});
