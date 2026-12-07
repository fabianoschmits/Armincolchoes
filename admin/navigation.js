// Session-local navigation only. Never store credentials or account forms here.
export function createNavigationMemory(storage, namespace) {
 const key='armin-navigation-v2-'+namespace;
 let records={};
 try {const saved=JSON.parse(storage.getItem(key));if(saved&&typeof saved==='object'&&!Array.isArray(saved))records=saved;}catch{}
 return {
  get(route){return Object.hasOwn(records,route)?structuredClone(records[route]):null;},
  set(route,value){records[route]=structuredClone(value);const keys=Object.keys(records);if(keys.length>100)delete records[keys[0]];try{storage.setItem(key,JSON.stringify(records));}catch{}}
 };
}

// Reapply while images/layout settle; user input always cancels restoration.
export function restoreNavigationPosition(record) {
 const y=Number.isFinite(record?.y)?Math.max(0,record.y):0;
 let stopped=false,frames=0,settled=0;
 const stop=()=>{stopped=true;cleanup();};
 const events=['wheel','touchstart','pointerdown','keydown','focusin'];
 function cleanup(){events.forEach(type=>window.removeEventListener(type,stop,true));}
 events.forEach(type=>window.addEventListener(type,stop,{capture:true,passive:true}));
 function apply(){
  if(stopped)return;
  window.scrollTo({top:y,left:0,behavior:'instant'});
  const pending=Array.from(document.images).some(image=>!image.complete&&image.loading!=='lazy')||document.fonts?.status==='loading';
  settled=pending?0:settled+1;
  if(++frames<90&&settled<3)requestAnimationFrame(apply);else cleanup();
 }
 requestAnimationFrame(apply);
 return stop;
}
