import test from 'node:test';
import assert from 'node:assert/strict';
import * as editorState from '../admin/editor-state.js';
const {createEditorDraftMemory, createEditorSectionMemory, revealEditorControl, validateEditorForm}=editorState;

test('unsaved product edits survive panel navigation and disappear after a successful save', () => {
  const drafts=createEditorDraftMemory();
  const saved={id:'p1',name:'Original',images:['/a.jpg']};
  const baseline=JSON.stringify(saved);
  const edited={...saved,name:'Alterado',images:['/b.jpg']};
  drafts.remember(edited,baseline);
  edited.images.push('/later.jpg');
  assert.deepEqual(drafts.get('p1'),{product:{id:'p1',name:'Alterado',images:['/b.jpg']},baseline});
  assert.equal(drafts.hasChanges(),true);
  drafts.remember(saved,baseline);
  assert.equal(drafts.get('p1'),null);
  assert.equal(drafts.hasChanges(),false);
});

test('draft memory clears all private product edits when the staff session ends', () => {
  const drafts=createEditorDraftMemory();
  drafts.remember({id:'p1',name:'Alterado'},JSON.stringify({id:'p1',name:'Original'}));
  drafts.clear();
  assert.equal(drafts.hasChanges(),false);
  assert.equal(drafts.get('p1'),null);
});

test('section expansion is remembered separately for each announcement and staff member', () => {
  const values=new Map();
  const storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
  const sections=createEditorSectionMemory(storage,'staff-a');
  assert.equal(sections.isOpen('p1','info'),true);
  assert.equal(sections.isOpen('p1','prices'),true);
  assert.equal(sections.isOpen('p1','photos'),true);
  assert.equal(sections.isOpen('p1','characteristics'),false);
  assert.equal(sections.isOpen('p1','stock'),true);
  assert.equal(sections.isOpen('p1','seo'),false);
  sections.setOpen('p1','info',false);
  sections.setOpen('p1','photos',true);
  assert.equal(createEditorSectionMemory(storage,'staff-a').isOpen('p1','info'),false);
  assert.equal(createEditorSectionMemory(storage,'staff-a').isOpen('p1','photos'),true);
  assert.equal(sections.isOpen('p2','photos'),true);
  assert.equal(createEditorSectionMemory(storage,'staff-b').isOpen('p1','photos'),true);
});

test('the invalid field is revealed before the browser is asked to focus it', () => {
  const group={open:false};
  const invalid={willValidate:true,validity:{valid:false},closest:()=>group};
  let reports=0;
  const form={elements:[{willValidate:false,validity:{valid:false}},invalid],reportValidity(){reports++;assert.equal(group.open,true);return false;}};
  assert.equal(validateEditorForm(form),false);
  assert.equal(reports,1);
});

test('jumping to an editor control opens its group without changing other groups', () => {
  const group={open:false};
  const other={open:false};
  revealEditorControl({closest:()=>group});
  assert.equal(group.open,true);
  assert.equal(other.open,false);
});

test('editor section jumps address a stable key and focus its disclosure after reordering',()=>{
 const calls=[];
 const photos={open:false,scrollIntoView:options=>calls.push(options.block),querySelector:()=>({focus:()=>calls.push('focus')})};
 const root={querySelector:selector=>selector==='#editor-section-photos'?photos:null};
 assert.equal(typeof editorState.jumpToEditorSection,'function');
 assert.equal(editorState.jumpToEditorSection(root,'photos'),photos);
 assert.equal(photos.open,true);
 assert.deepEqual(calls,['start','focus']);
 assert.equal(editorState.jumpToEditorSection(root,'missing'),null);
});
