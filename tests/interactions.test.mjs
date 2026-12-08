import test from 'node:test';
import assert from 'node:assert/strict';
import {installPanelAccessibility,installStorefrontAccessibility} from '../admin/interactions.js';

function element(doc, extra={}) {
 const attrs=new Map();
 return {ownerDocument:doc,isConnected:true,hidden:false,inert:false,children:[],classList:{contains(){return false;},remove(){}},
  getAttribute:key=>attrs.get(key)??null,setAttribute:(key,value)=>attrs.set(key,String(value)),removeAttribute:key=>attrs.delete(key),
  contains(target){return this===target||this.children.includes(target);},querySelector(){return null;},querySelectorAll(){return [];},
  focus(){doc.activeElement=this;},...extra};
}
function fixture(){
 const listeners=new Map(),mediaListeners=new Map(),nodes=new Map();
 const doc={body:{},activeElement:null,querySelector:key=>nodes.get(key)||null,querySelectorAll:key=>key==='dialog'?[...nodes.values()].filter(n=>n.tagName==='DIALOG'):[],
  addEventListener:(name,callback)=>listeners.set(name,callback),removeEventListener:()=>{}};
 const media={matches:true,addEventListener:(name,callback)=>mediaListeners.set(name,callback),removeEventListener(){}};
 const view={matchMedia:()=>media,MutationObserver:class{observe(){}disconnect(){}},queueMicrotask};
 return {doc,view,nodes,media,listeners,mediaListeners};
}

// Removing mobile inert would expose offscreen navigation to keyboard users.
test('closed mobile drawer is inert and becomes reachable at desktop width',()=>{
 const f=fixture(),side=element(f.doc),toggle=element(f.doc);f.nodes.set('#side',side);f.nodes.set('#menu',toggle);
 const installed=installPanelAccessibility({root:f.doc,view:f.view});
 assert.equal(side.inert,true);assert.equal(side.getAttribute('aria-hidden'),'true');assert.equal(toggle.getAttribute('aria-expanded'),'false');
 f.media.matches=false;f.mediaListeners.get('change')();
 assert.equal(side.inert,false);assert.equal(side.getAttribute('aria-hidden'),null);
 installed.destroy();
});

// Omitting labelledby makes the dialog's visible title unavailable as its name.
test('modal receives the visible heading as its accessible name',()=>{
 const f=fixture(),title=element(f.doc,{id:'',textContent:'Ajustar estoque'});
 const dialog=element(f.doc,{id:'preview',tagName:'DIALOG',querySelector:selector=>selector==='h2'?title:null});f.nodes.set('#preview',dialog);
 const installed=installPanelAccessibility({root:f.doc,view:f.view});
 assert.equal(title.id,'preview-title');assert.equal(dialog.getAttribute('aria-labelledby'),'preview-title');
 installed.destroy();
});

// Setting expanded only on the menu leaves the search opener stale.
test('storefront menu and search both reflect the shared panel state',()=>{
 const f=fixture(),panel=element(f.doc,{id:'mobilepanel',hidden:true}),menu=element(f.doc),search=element(f.doc);
 f.nodes.set('#mobilepanel',panel);f.doc.querySelectorAll=selector=>selector==='[data-action="menu"],[data-action="search"]'?[menu,search]:[];
 const installed=installStorefrontAccessibility({root:f.doc,view:f.view});
 assert.equal(menu.getAttribute('aria-expanded'),'false');assert.equal(search.getAttribute('aria-controls'),'mobilepanel');
 panel.hidden=false;installed.sync();
 assert.equal(menu.getAttribute('aria-expanded'),'true');assert.equal(search.getAttribute('aria-expanded'),'true');
 installed.destroy();
});

test('opening account actions moves focus to the first action',async()=>{
 const f=fixture(),toggle=element(f.doc,{id:'account-toggle'}),link=element(f.doc);
 const menu=element(f.doc,{hidden:true,children:[link],querySelector:()=>link});
 f.nodes.set('#account-menu',menu);f.nodes.set('#account-toggle',toggle);
 const installed=installPanelAccessibility({root:f.doc,view:f.view});
 f.doc.activeElement=toggle;f.listeners.get('click')({target:{closest:()=>toggle}});
 menu.hidden=false;await Promise.resolve();
 assert.equal(f.doc.activeElement,link);
 installed.destroy();
});

test('Escape closes the mobile drawer and restores its trigger focus',()=>{
 const f=fixture();let open=true;
 const link=element(f.doc),side=element(f.doc,{children:[link],classList:{contains:()=>open,remove(){open=false;}}}),toggle=element(f.doc);
 f.nodes.set('#side',side);f.nodes.set('#menu',toggle);
 const installed=installPanelAccessibility({root:f.doc,view:f.view});f.doc.activeElement=link;
 f.listeners.get('keydown')({key:'Escape'});
 assert.equal(open,false);assert.equal(f.doc.activeElement,toggle);assert.equal(side.inert,true);
 installed.destroy();
});

test('quantity redraw returns focus to the same cart item action',async()=>{
 const f=fixture(),app={};let buttons=[];
 const previous=element(f.doc,{dataset:{action:'plus',id:'mattress'},closest:()=>app});
 const replacement=element(f.doc,{dataset:{action:'plus',id:'mattress'}});buttons=[previous];
 f.doc.querySelectorAll=selector=>selector==='#app [data-action]'?buttons:[];
 const installed=installStorefrontAccessibility({root:f.doc,view:f.view});f.doc.activeElement=previous;
 f.listeners.get('click')({target:{closest:()=>previous}});
 previous.isConnected=false;buttons=[replacement];f.doc.activeElement=f.doc.body;await Promise.resolve();
 assert.equal(f.doc.activeElement,replacement);
 installed.destroy();
});

test('cart focus restoration waits for the redraw after the capture microtask checkpoint',async()=>{
 const f=fixture(),frames=[];f.view.requestAnimationFrame=callback=>frames.push(callback);
 const app={},previous=element(f.doc,{dataset:{action:'plus',id:'mattress'},closest:()=>app});
 const replacement=element(f.doc,{dataset:{action:'plus',id:'mattress'}});let current=previous;
 f.doc.querySelectorAll=selector=>selector==='#app [data-action]'?[current]:[];
 const installed=installStorefrontAccessibility({root:f.doc,view:f.view});f.doc.activeElement=previous;
 f.listeners.get('click')({target:{closest:()=>previous}});await Promise.resolve();
 previous.isConnected=false;current=replacement;f.doc.activeElement=f.doc.body;
 frames.forEach(callback=>callback());
 assert.equal(f.doc.activeElement,replacement);
 installed.destroy();
});

test('reaching the quantity limit focuses minus when the new plus is disabled',async()=>{
 const f=fixture(),app={};let buttons=[];
 const previous=element(f.doc,{dataset:{action:'plus',id:'mattress'},closest:()=>app});
 const plus=element(f.doc,{dataset:{action:'plus',id:'mattress'},disabled:true,focus(){}});
 const minus=element(f.doc,{dataset:{action:'minus',id:'mattress'}});buttons=[previous];
 f.doc.querySelectorAll=selector=>selector==='#app [data-action]'?buttons:[];
 const installed=installStorefrontAccessibility({root:f.doc,view:f.view});f.doc.activeElement=previous;
 f.listeners.get('click')({target:{closest:()=>previous}});
 previous.isConnected=false;buttons=[minus,plus];f.doc.activeElement=f.doc.body;await Promise.resolve();
 assert.equal(f.doc.activeElement,minus);
 installed.destroy();
});
