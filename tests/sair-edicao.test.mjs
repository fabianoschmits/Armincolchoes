import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source=await readFile(new URL('../admin/painel-admin.js',import.meta.url),'utf8');
const css=await readFile(new URL('../admin/painel-admin.css',import.meta.url),'utf8');

function functionSource(name){
  let start=source.indexOf('function '+name+'(');
  assert.notEqual(start,-1,'production helper '+name+' exists');
  if(source.slice(start-6,start)==='async ')start-=6;
  const end=source.indexOf('\n}',start);
  return source.slice(start,end+2);
}

function exitContext(){
  const saved={id:'p1',name:'Original',listingState:'announced',images:[]};
  const current=structuredClone(saved);
  const field={name:'name',value:'Alterado'};
  const form={elements:[field]};
  const calls={persist:0,notify:[],render:0,signOut:0,duplicate:[],validate:0,focus:0};
  const dialog={open:false,close(){this.open=false;}};
  const returnFocus={focus(){calls.focus++;}};
  const context=vm.createContext({
    current,
    editorBaseline:JSON.stringify(saved),
    pendingEditorExit:null,
    editorExitReturnFocus:null,
    approvedEditorHash:'',
    newEditorId:'',
    mutationBusy:false,
    dialog,
    document:{activeElement:returnFocus},
    location:{hash:'#/editar/p1'},
    canManageProducts:()=>true,
    $:selector=>selector==='#editorform'?form:null,
    syncForm(){current.name=field.value;},
    dialogHead:title=>'<h2>'+title+'</h2>',
    errorBox:id=>'<div id="'+id+'"></div>',
    showDialog(markup){context.markup=markup;dialog.open=true;},
    validateEditorForm(){calls.validate++;return true;},
    clearError(){},
    operation:async task=>{
      try{await task(()=>true);return true;}catch{return false;}
    },
    persistCurrent:async()=>{calls.persist++;context.editorBaseline=JSON.stringify(current);return structuredClone(current);},
    notify:message=>calls.notify.push(message),
    render(){calls.render++;},
    signOut:async()=>{calls.signOut++;},
    openDuplicate:id=>calls.duplicate.push(id),
    find:()=>structuredClone(saved),
    renderEditor(){context.current=structuredClone(saved);context.editorBaseline=JSON.stringify(saved);}
  });
  vm.runInContext(source.split('\n').find(line=>line.startsWith('const esc =')),context);
  for(const name of ['editorHasChanges','openEditorExitDialog','confirmEditorNavigation','completeEditorExit','cancelEditorExit','discardEditorExit','saveEditorAndExit']){
    vm.runInContext(functionSource(name),context);
  }
  return {context,current,field,calls,dialog,saved};
}

test('sair com alterações pergunta salvar, sair sem salvar ou cancelar, sem guardar temporariamente',()=>{
  const {context,dialog}=exitContext();
  assert.equal(context.confirmEditorNavigation('#/anuncios'),false);
  assert.equal(dialog.open,true);
  assert.match(context.markup,/Salvar e sair/);
  assert.match(context.markup,/Sair sem salvar/);
  assert.match(context.markup,/Cancelar/);
  assert.match(context.markup,/descartá-las/);
  assert.doesNotMatch(source,/retomá-las|editorDrafts|rememberEditorDraft|createEditorDraftMemory/);
  assert.match(css,/editor-exit-actions/);
});

test('cancelar fecha o modal e mantém a edição exatamente como estava',()=>{
  const {context,current,field,calls,dialog}=exitContext();
  context.confirmEditorNavigation('#/anuncios');
  context.cancelEditorExit();
  assert.equal(dialog.open,false);
  assert.equal(context.pendingEditorExit,null);
  assert.equal(current.name,'Alterado');
  assert.equal(field.value,'Alterado');
  assert.equal(context.location.hash,'#/editar/p1');
  assert.equal(calls.persist,0);
  assert.equal(calls.focus,1);
});

test('sair sem salvar descarta e navega sem persistir',()=>{
  const {context,calls,dialog}=exitContext();
  context.confirmEditorNavigation('#/anuncios');
  context.discardEditorExit();
  assert.equal(dialog.open,false);
  assert.equal(context.location.hash,'#/anuncios');
  assert.equal(context.approvedEditorHash,'#/anuncios');
  assert.equal(calls.persist,0);
});

test('salvar e sair persiste antes de navegar',async()=>{
  const {context,calls,dialog}=exitContext();
  context.confirmEditorNavigation('#/anuncios');
  const button={textContent:'Salvar e sair',isConnected:true};
  await context.saveEditorAndExit(button);
  assert.equal(calls.persist,1);
  assert.equal(button.textContent,'Salvando…');
  assert.equal(dialog.open,false);
  assert.equal(context.location.hash,'#/anuncios');
  assert.deepEqual(calls.notify,['Anúncio salvo e loja atualizada.']);
});

test('erro ao salvar mantém o modal e a edição para escolher de novo',async()=>{
  const {context,calls,dialog}=exitContext();
  context.persistCurrent=async()=>{calls.persist++;throw new Error('Falha ao salvar');};
  context.confirmEditorNavigation('#/anuncios');
  const button={textContent:'Salvar e sair',isConnected:true};
  await context.saveEditorAndExit(button);
  assert.equal(calls.persist,1);
  assert.equal(dialog.open,true);
  assert.equal(context.pendingEditorExit.targetHash,'#/anuncios');
  assert.equal(button.textContent,'Salvar e sair');
  assert.equal(context.location.hash,'#/editar/p1');
});

test('formulário inválido volta para a edição sem salvar nem sair',async()=>{
  const {context,calls,dialog}=exitContext();
  context.validateEditorForm=()=>{calls.validate++;return false;};
  context.confirmEditorNavigation('#/anuncios');
  await context.saveEditorAndExit({textContent:'Salvar e sair',isConnected:true});
  assert.equal(calls.validate,2);
  assert.equal(calls.persist,0);
  assert.equal(dialog.open,false);
  assert.equal(context.pendingEditorExit,null);
  assert.equal(context.location.hash,'#/editar/p1');
});

test('sair da conta com alterações usa salvar ou sair sem salvar',async()=>{
  const {context,calls}=exitContext();
  context.openEditorExitDialog({signOut:true});
  assert.match(context.markup,/Sair da conta\?/);
  context.discardEditorExit();
  await Promise.resolve();
  assert.equal(calls.signOut,1);
  assert.equal(calls.persist,0);
});
