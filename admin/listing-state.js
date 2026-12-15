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
export const listingLabels={all:'Todos os anúncios',announced:'Anunciados','announced-all':'Anunciados',draft:'Rascunhos',paused:'Pausados',zero:'Sem estoque',deleted:'Excluídos'};
export const actionLabels={pause:'Pausar',draft:'Mover para rascunho',delete:'Mover para excluídos',restore:'Restaurar como rascunho',remove:'Remover da lixeira'};
export function listingActions(section){return section==='deleted'?['restore','remove']:['announced','zero','announced-all'].includes(section)?['pause','draft','delete']:section==='paused'?['draft','delete']:section==='draft'?['delete']:[];}
