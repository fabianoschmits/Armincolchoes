export function createEditorDraftMemory(){
  const drafts=new Map();
  return {
    remember(product,baseline){
      if(!product?.id)return;
      if(JSON.stringify(product)===baseline)drafts.delete(product.id);
      else drafts.set(product.id,{product:structuredClone(product),baseline});
    },
    get(id){return drafts.has(id)?structuredClone(drafts.get(id)):null;},
    remove(id){drafts.delete(id);},
    hasChanges(){return drafts.size>0;},
    clear(){drafts.clear();}
  };
}

// Only disclosure states are persisted. Product edits live in memory above.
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
