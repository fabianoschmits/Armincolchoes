// Commercial visibility is independent of the legacy draft status of showcase demos.
export function listingSection(product){
 if(product.catalogRemovedAt)return 'removed';
 if(product.deletedAt)return 'deleted';
 const state=product.listingState??(product.status==='published'?'announced':'draft');
 return state==='announced'?(Number(product.stock)>0?'announced':'zero'):state;
}
export function matchesListingSection(product,value){
 if(value==='all')return !product.deletedAt&&!product.catalogRemovedAt;
 if(value==='announced-all')return ['announced','zero'].includes(listingSection(product));
 return listingSection(product)===value;
}
export const listingLabels={all:'Todos os anúncios',announced:'Anunciados','announced-all':'Anunciados',draft:'Rascunhos',paused:'Arquivados',zero:'Sem estoque',deleted:'Excluídos'};
export const actionLabels={pause:'Arquivar',draft:'Mover para rascunho',delete:'Mover para excluídos',restore:'Recuperar para rascunhos',remove:'Deletar por completo'};
export function listingActions(section,isAdmin=false){return section==='deleted'?(isAdmin?['restore','remove']:['restore']):['announced','zero','announced-all'].includes(section)?['pause','draft','delete']:section==='paused'?['draft','delete']:section==='draft'?['delete']:[];}

export function normalizeSearch(value){return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
export function matchesProductSearch(product,query,groupName=''){
 const terms=normalizeSearch(query).split(/[^a-z0-9]+/).filter(Boolean);
 if(!terms.length)return true;
 const haystack=normalizeSearch([product.name,product.brand,product.size,product.color,product.sku,product.id,groupName,product.cat,product.category].join(' '));
 return terms.every(term=>haystack.includes(term));
}
