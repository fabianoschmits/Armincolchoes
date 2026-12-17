// Kept self-contained so the generated storefront can embed its installer.
export function installPanelAccessibility({root=document,view=root.defaultView||window}={}) {
 const media=view.matchMedia('(max-width:800px)');
 const firstFocusable='a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]';
 let lastOutsideDialog=null;
 const openers=new WeakMap();
 const set=(node,name,value)=>{if(node&&node.getAttribute(name)!==value)node.setAttribute(name,value);};
 const focus=node=>{if(node?.isConnected)node.focus({preventScroll:true});};
 const defer=callback=>view.requestAnimationFrame?view.requestAnimationFrame(callback):(view.queueMicrotask||queueMicrotask)(callback);

 function labelDialog(dialog) {
  const title=dialog.querySelector('h2');
  if(title){if(!title.id)title.id=(dialog.id||'admin-dialog')+'-title';set(dialog,'aria-labelledby',title.id);}
  const description=dialog.querySelector('.head p');
  if(description){if(!description.id)description.id=(dialog.id||'admin-dialog')+'-description';set(dialog,'aria-describedby',description.id);}
  else dialog.removeAttribute('aria-describedby');
 }
 function sync() {
  const side=root.querySelector('#side'),toggle=root.querySelector('#menu');
  if(side&&toggle){
   const expanded=media.matches&&side.classList.contains('open');
   const closed=media.matches&&!expanded;
   if(closed&&side.contains(root.activeElement))focus(toggle);
   if(side.inert!==closed)side.inert=closed;
   if(closed)set(side,'aria-hidden','true');else side.removeAttribute('aria-hidden');
   set(toggle,'aria-expanded',String(expanded));set(toggle,'aria-controls','side');
   set(toggle,'aria-label',expanded?'Fechar menu':'Abrir menu');
  }
  const account=root.querySelector('#account-menu'),accountToggle=root.querySelector('#account-toggle');
  if(account&&accountToggle){
   if(account.hidden&&account.contains(root.activeElement))focus(accountToggle);
   set(accountToggle,'aria-expanded',String(!account.hidden));set(accountToggle,'aria-controls','account-menu');
  }
  for(const dialog of root.querySelectorAll('dialog')){
   labelDialog(dialog);
   if(dialog.open){if(!openers.has(dialog)&&lastOutsideDialog?.isConnected)openers.set(dialog,lastOutsideDialog);}
   else if(openers.has(dialog)){
    const opener=openers.get(dialog);openers.delete(dialog);
    if(root.activeElement===root.body||dialog.contains(root.activeElement))focus(opener);
   }
  }
 }
 function onFocus(event){if(!event.target.closest?.('dialog'))lastOutsideDialog=event.target;}
 function onSkip(event){const link=event.target.closest?.('.skip-link');if(!link||!link.classList?.contains('skip-link'))return;event.preventDefault();const target=root.querySelector(link.getAttribute('href'));if(target){if(!target.hasAttribute('tabindex'))target.tabIndex=-1;target.focus({preventScroll:false});target.scrollIntoView();}}
 function onClick(event){
  onSkip(event);
  const button=event.target.closest?.('#menu,#account-toggle');if(!button)return;
  defer(()=>{
   sync();
   const panel=button.id==='menu'?root.querySelector('#side'):root.querySelector('#account-menu');
   if(panel&&(button.id==='menu'?media.matches&&panel.classList.contains('open'):!panel.hidden))focus(panel.querySelector(firstFocusable));
  });
 }
 function onKey(event){
  if(event.key!=='Escape')return;
  const side=root.querySelector('#side'),account=root.querySelector('#account-menu');
  if(account&&!account.hidden){account.hidden=true;focus(root.querySelector('#account-toggle'));}
  if(media.matches&&side?.classList.contains('open')){side.classList.remove('open');focus(root.querySelector('#menu'));}
  sync();
 }
 const observer=new view.MutationObserver(sync);
 observer.observe(root.body||root,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','open']});
 root.addEventListener('click',onClick,true);root.addEventListener('keydown',onKey,true);root.addEventListener('focusin',onFocus,true);
 media.addEventListener('change',sync);sync();
 return {sync,labelDialog,destroy(){observer.disconnect();media.removeEventListener('change',sync);root.removeEventListener('click',onClick,true);root.removeEventListener('keydown',onKey,true);root.removeEventListener('focusin',onFocus,true);}};
}

export function installStorefrontAccessibility({root=document,view=root.defaultView||window}={}) {
 let opener=null;
 const set=(node,name,value)=>{if(node&&node.getAttribute(name)!==value)node.setAttribute(name,value);};
 const focus=node=>{if(node?.isConnected)node.focus({preventScroll:true});};
 const defer=callback=>view.requestAnimationFrame?view.requestAnimationFrame(callback):(view.queueMicrotask||queueMicrotask)(callback);
 function sync(){
  const panel=root.querySelector('#mobilepanel');if(!panel)return;
  for(const button of root.querySelectorAll('[data-action="menu"],[data-action="search"]')){
   const active=!panel.hidden&&(!panel.dataset?.mode||button.dataset?.action===panel.dataset.mode);
   set(button,'aria-expanded',String(active));set(button,'aria-controls','mobilepanel');
   if(button.dataset?.action==='menu')set(button,'aria-label',active?'Fechar menu':'Abrir menu');
  }
  if(panel.hidden&&panel.contains(root.activeElement))focus(opener);
 }
 function onSkip(event){const link=event.target.closest?.('.skip-link');if(!link||!link.classList?.contains('skip-link'))return;event.preventDefault();const target=root.querySelector(link.getAttribute('href'));if(target){if(!target.hasAttribute('tabindex'))target.tabIndex=-1;target.focus({preventScroll:false});target.scrollIntoView();}}
 function onClick(event){
  onSkip(event);
  const button=event.target.closest?.('[data-action]');if(!button)return;
  const action=button.dataset.action;
  if(action==='menu'||action==='search'){
   opener=button;
   defer(()=>{sync();const panel=root.querySelector('#mobilepanel');if(panel&&!panel.hidden)focus(panel.querySelector('input,a[href],button:not([disabled])'));});
   return;
  }
  if(!['plus','minus','remove','fav','uncompare'].includes(action)||!button.closest('#app'))return;
  const id=button.dataset.id;
  const buttons=[...root.querySelectorAll('#app [data-action]')].filter(node=>node.dataset.action===action);
  const index=buttons.indexOf(button);
  defer(()=>{
   if(button.isConnected||root.activeElement!==root.body)return;
   const enabled=[...root.querySelectorAll('#app [data-action]')].filter(node=>!node.disabled);
   const remaining=enabled.filter(node=>node.dataset.action===action);
   const alternate=['plus','minus'].includes(action)?enabled.find(node=>node.dataset.id===id&&node.dataset.action===(action==='plus'?'minus':'plus')):null;
   const replacement=remaining.find(node=>node.dataset.id===id)||alternate||remaining[Math.min(index,remaining.length-1)];
   if(replacement){focus(replacement);return;}
   const title=root.querySelector('#app h1,#app h2');if(title){title.tabIndex=-1;focus(title);}
  });
 }
 function onKey(event){if(event.key!=='Escape')return;const panel=root.querySelector('#mobilepanel');if(panel&&!panel.hidden){panel.hidden=true;sync();focus(opener);}}
 const observer=new view.MutationObserver(sync);
 const panel=root.querySelector('#mobilepanel');if(panel)observer.observe(panel,{childList:true,attributes:true,attributeFilter:['hidden']});
 root.addEventListener('click',onClick,true);root.addEventListener('keydown',onKey,true);sync();
 return {sync,destroy(){observer.disconnect();root.removeEventListener('click',onClick,true);root.removeEventListener('keydown',onKey,true);}};
}
