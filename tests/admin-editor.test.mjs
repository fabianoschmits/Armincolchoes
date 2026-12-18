import test from 'node:test';
import assert from 'node:assert/strict';
import * as editorState from '../admin/editor-state.js';
const {createEditorSectionMemory, revealEditorControl, validateEditorForm}=editorState;

test('unsaved product edits are not kept in temporary editor memory', () => {
  assert.equal('createEditorDraftMemory' in editorState,false);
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
