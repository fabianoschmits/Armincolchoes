// Only disclosure states are persisted; unsaved product edits are never kept temporarily.
export function createEditorSectionMemory(storage,staffId){
  const key='armin-editor-sections-v1-'+staffId;
  let records={};
  try{const saved=JSON.parse(storage.getItem(key));if(saved&&typeof saved==='object'&&!Array.isArray(saved))records=saved;}catch{}
  return {
    isOpen(productId,section){return typeof records[productId]?.[section]==='boolean'?records[productId][section]:['info','photos','prices','stock'].includes(section);},
    setOpen(productId,section,open){
      const states=Object.hasOwn(records,productId)&&typeof records[productId]==='object'?records[productId]:{};
      records[productId]={...states,[section]:Boolean(open)};
      const ids=Object.keys(records);if(ids.length>100)delete records[ids[0]];
      try{storage.setItem(key,JSON.stringify(records));}catch{}
    }
  };
}

export function revealEditorControl(control){
  const section=control?.closest('details.editor-section');
  if(section)section.open=true;
  return section;
}

export function jumpToEditorSection(root,sectionKey){
  if(!/^[a-z-]+$/.test(sectionKey))return null;
  const section=root.querySelector('#editor-section-'+sectionKey);
  if(!section)return null;
  section.open=true;
  section.scrollIntoView({behavior:'instant',block:'start'});
  section.querySelector('summary')?.focus({preventScroll:true});
  return section;
}

export function validateEditorForm(form){
  if(!form)return false;
  const invalid=Array.from(form.elements).find(control=>control.willValidate&&!control.validity.valid);
  if(invalid)revealEditorControl(invalid);
  return form.reportValidity();
}
