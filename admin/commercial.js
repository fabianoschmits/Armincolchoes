import {createPageSelection} from './selection.js';
import {parseMoney,formatMoneyInput} from './money.js';
import {formatPhoneInput} from '../scripts/whatsapp-order.mjs';
import {productShareData,shareProductPhoto} from './share.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const currency=value=>value==null?'Consulte o vendedor':Number(value).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const labels={marcas:'Marcas',categorias:'Categorias',familias:'Famílias de produtos',colecoes:'Catálogos personalizados',entregas:'Entregas e fretes',estatisticas:'Estatísticas',configuracoes:'Configurações da loja'};
const adminRoutes=new Set(['estatisticas','configuracoes']);
const field=(name,label,value='',type='text',extra='')=>'<label class="field">'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';
const area=(name,label,value='')=>'<label class="field full">'+label+'<textarea name="'+name+'" maxlength="4000">'+esc(value)+'</textarea></label>';
const check=(name,label,value)=>'<label class="check"><input type="checkbox" name="'+name+'" '+(value?'checked':'')+'> '+label+'</label>';
const formData=form=>Object.fromEntries(new FormData(form));
const errorBox='<div id="commercialerror" class="admin-error" role="alert" tabindex="-1" hidden></div>';
const pageError=errorBox.replace('id="commercialerror"','id="commercialpageerror"');

export function createCommercialController({backend,getIdentity,getBusy=()=>false,getProducts,getBrands,getCategories,getGroups,getCurrentBrandId=()=>null,main,dialog,showDialog,dialogHead,operation,notify,reload,onGroupSaved,onCollectionsRoute}){
 let request=0,route='',rows=[],regions=[],groups=[],publicProducts=[],settings={},editing=null,ordered=[],search='',statsDays=30,shareProduct=null;
 const collectionSelection=createPageSelection();
 const isAdmin=()=>getIdentity()?.role==='admin';
 const current=()=>Boolean(getIdentity())&&location.hash.split('/')[1]===route;
 const confirm=message=>window.confirm(message);
 const heading=(title,description,button='')=>'<div class="head"><div><h1>'+esc(title)+'</h1><p>'+esc(description)+'</p></div>'+button+'</div>';
 const button=(text,attrs='',primary=false)=>'<button type="button" class="btn '+(primary?'':'out ')+'small" '+attrs+'>'+text+'</button>';
 function actionsButton(text,action,id){return button(text,'data-commercial-action="'+action+'" data-id="'+esc(id)+'"');}
 function records(items,content){return items.length?'<div class="commercial-records">'+items.map(content).join('')+'</div>':'<section class="card empty">Nenhum registro encontrado.</section>';}
 function taxonomyPage(kind){
  const brands=kind==='marcas',items=brands?getBrands():getCategories();
  return heading(labels[kind],brands?'Marcas disponíveis no catálogo. Marcas inativas deixam de aparecer na loja.':'Categorias disponíveis no catálogo. Renomeações preservam os anúncios vinculados.',button(brands?'Cadastrar marca':'Cadastrar categoria','data-commercial-action="taxonomy-new" data-kind="'+kind+'"',true))+pageError+records(items,item=>'<article class="team-member"><div><strong>'+esc(item.name)+'</strong><p>'+esc(item.description||'Sem descrição')+'</p><small>'+(item.active?'Ativa':'Inativa')+(brands&&item.website?' · '+esc(item.website):'')+'</small></div><div class="commercial-actions">'+actionsButton('Editar','taxonomy-edit',item.id)+actionsButton('Excluir','taxonomy-delete',item.id)+'</div></article>');
 }
 function openTaxonomy(kind,id){
  const brand=kind==='marcas',item=(brand?getBrands():getCategories()).find(row=>String(row.id)===String(id))||{};editing={kind,id:item.id};
  showDialog(dialogHead(item.id?'Editar '+(brand?'marca':'categoria'):'Cadastrar '+(brand?'marca':'categoria'))+'<form id="commercial-taxonomy" class="form">'+field('name','Nome',item.name,'text','required maxlength="100"')+area('description','Descrição',item.description)+(brand?field('website','Site oficial (opcional)',item.website,'url','placeholder="https://..." maxlength="2000"')+field('logo_url','Logotipo público (URL HTTPS)',item.logo_url,'url','placeholder="https://..." maxlength="2000"'):'')+check('active','Ativa no catálogo',item.active!==false)+'<p>Produtos vinculados e versões publicadas são protegidos contra exclusões. Alterações só serão aplicadas ao salvar.</p>'+errorBox+'<div class="admin-dialog-actions">'+button('Cancelar','data-close')+'<button class="btn" type="submit">Salvar</button></div></form>');
 }
 function familyPage(){
  return heading(labels.familias,'Agrupe versões do mesmo modelo sem alterar preço, estoque ou histórico de cada anúncio.',button('Criar família','data-commercial-action="group-new"',true))+pageError+records(groups,item=>'<article class="team-member"><div><strong>'+esc(item.name)+'</strong><p>'+esc(getBrands().find(b=>String(b.id)===String(item.brand_id))?.name||'Sem marca')+'</p></div>'+actionsButton('Editar','group-edit',item.id)+'</article>');
 }
 function openGroup(id,fromEditor=false){
  const item=(fromEditor?getGroups():groups).find(row=>String(row.id)===String(id))||{};editing={id:item.id,fromEditor};
  const brandId=item.brand_id??(fromEditor?getCurrentBrandId():null);
  showDialog(dialogHead(item.id?'Editar família':'Criar família','A vinculação de anúncios é manual. Cada variação mantém seus próprios dados.')+'<form id="commercial-group" class="form">'+field('name','Nome da família',item.name,'text','required maxlength="150"')+'<label class="field">Marca<select name="brand_id" required><option value="">Selecione uma marca ativa</option>'+getBrands().filter(b=>b.active!==false).map(b=>'<option value="'+Number(b.id)+'" '+(String(b.id)===String(brandId)?'selected':'')+'>'+esc(b.name)+'</option>').join('')+'</select></label>'+errorBox+'<div class="admin-dialog-actions">'+button('Cancelar','data-close')+'<button class="btn" type="submit">Salvar família</button></div></form>');
 }
 function collectionPage(){
  return heading(labels.colecoes,'Seleções de até 30 produtos publicados. Preços e disponibilidade acompanham a loja.',button('Novo catálogo','data-commercial-action="collection-new"',true))+pageError+records(rows,item=>'<article class="team-member"><div><strong>'+esc(item.title)+'</strong><p>'+((item.catalog_collection_items||[]).length)+' produto(s) · '+(item.active&&Date.parse(item.expires_at)>Date.now()?'Ativo':'Inativo ou expirado')+'</p><small>Validade: '+esc(new Date(item.expires_at).toLocaleDateString('pt-BR'))+'</small></div><div class="commercial-actions">'+actionsButton('Editar','collection-edit',item.id)+'<a class="btn out small" href="/#/colecao/'+esc(item.public_token)+'" target="_blank" rel="noopener">Abrir</a>'+actionsButton('Compartilhar','collection-share',item.id)+(item.active?actionsButton('Desativar catálogo','collection-deactivate',item.id):'')+'</div></article>');
 }
 function openCollection(id,initialIds=[]){
  const item=rows.find(row=>row.id===id)||{};editing={id:item.id};search='';
  ordered=item.id?[...(item.catalog_collection_items||[])].sort((a,b)=>a.position-b.position).map(row=>row.product_id):initialIds.slice(0,30);
  // A removed publication is never selectable; already linked withdrawn items are shown only as a count.
  const publicIds=publicProducts.map(p=>p.id);ordered=ordered.filter(id=>publicIds.includes(id));
  collectionSelection.setContext('collection-'+(id||'new')+'-'+Date.now(),publicIds);for(const id of ordered)collectionSelection.toggle(id,true);
  const expires=item.expires_at?new Date(item.expires_at).toISOString().slice(0,10):new Date(Date.now()+30*86400000).toISOString().slice(0,10);
  showDialog(dialogHead(item.id?'Editar catálogo':'Novo catálogo personalizado','Escolha e organize os produtos que deseja apresentar.')+'<form id="commercial-collection" class="form">'+field('title','Título',item.title,'text','required maxlength="150"')+field('expires_at','Válido até',expires,'date','required')+check('active','Link ativo',item.active!==false)+'<label class="field">Buscar produto<input id="collection-search" type="search" placeholder="Nome, marca ou tamanho"></label><div id="collection-picklist"></div><details class="commercial-disclosure" open><summary>Ordem dos produtos selecionados <span id="collection-count"></span></summary><div id="collection-order"></div></details>'+errorBox+'<div class="admin-dialog-actions">'+button('Cancelar','data-close')+'<button class="btn" type="submit">Salvar e gerar link</button></div></form>');renderCollectionChoice();
 }
 function renderCollectionChoice(){
  const selected=new Set(ordered);const target=dialog.querySelector('#collection-picklist');if(!target)return;
  const visible=publicProducts.filter(p=>[p.name,p.brand,p.size].join(' ').toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')));
  target.innerHTML='<div class="collection-picklist">'+visible.map(p=>'<label class="collection-choice"><input type="checkbox" data-collection-product="'+esc(p.id)+'" '+(selected.has(p.id)?'checked':'')+'><span><strong>'+esc(p.name)+'</strong><small>'+esc([p.brand,p.size].filter(Boolean).join(' · '))+' · '+(p.available?currency(p.price):'Indisponível')+'</small></span></label>').join('')+'</div>';
  dialog.querySelector('#collection-count').textContent='('+ordered.length+'/30)';
  dialog.querySelector('#collection-order').innerHTML=ordered.map((id,index)=>{const p=publicProducts.find(row=>row.id===id);return '<div class="collection-order-row"><span>'+(index+1)+'. '+esc(p?.name||id)+' <small>'+esc(p?.size)+'</small></span><div>'+button('Subir','data-commercial-action="collection-up" data-id="'+esc(id)+'" aria-label="Mover '+esc(p?.name)+' para cima" '+(index===0?'disabled':''))+button('Descer','data-commercial-action="collection-down" data-id="'+esc(id)+'" aria-label="Mover '+esc(p?.name)+' para baixo" '+(index===ordered.length-1?'disabled':''))+button('Remover','data-commercial-action="collection-remove" data-id="'+esc(id)+'"')+'</div></div>';}).join('')||'<p>Nenhum produto selecionado.</p>';
 }
 function deliveryPage(){
  return heading(labels.entregas,'Atendimento com caminhão próprio. Valores estimados são apresentados separadamente dos produtos.',isAdmin()?button('Adicionar cidade','data-commercial-action="region-new"',true):'')+pageError+'<p>Somente administradores podem alterar atendimento e confirmar tarifas. Valores não confirmados são sugestões.</p><div class="audit-table"><table><thead><tr><th>Cidade</th><th>Área urbana</th><th>Interior</th><th>Situação</th>'+(isAdmin()?'<th>Ações</th>':'')+'</tr></thead><tbody>'+regions.map(r=>'<tr><th>'+esc(r.municipality)+(r.notes?'<small class="commercial-note">'+esc(r.notes)+'</small>':'')+'</th><td>'+currency(r.urban_price)+'</td><td>'+currency(r.rural_price)+'</td><td>'+(r.active?'Ativa':'Inativa')+' · '+(r.confirmed?'Confirmada':'Sugerida')+'</td>'+(isAdmin()?'<td>'+actionsButton('Editar','region-edit',r.id)+'</td>':'')+'</tr>').join('')+'</tbody></table></div>';
 }
 function openRegion(id){
  if(!isAdmin())return;const item=regions.find(row=>row.id===id)||{};editing={id:item.id};
  showDialog(dialogHead(item.id?'Editar atendimento':'Adicionar cidade')+'<form id="commercial-region" class="form">'+field('municipality','Cidade',item.municipality,'text','required maxlength="150"')+field('ibge_code','Código IBGE (opcional)',item.ibge_code,'text','inputmode="numeric" pattern="[0-9]{7}" maxlength="7"')+field('urban_price','Área urbana (R$)',formatMoneyInput(item.urban_price),'text','inputmode="decimal" data-money')+field('rural_price','Interior (R$)',formatMoneyInput(item.rural_price),'text','inputmode="decimal" data-money')+field('position','Ordem na tabela',item.position??regions.length,'number','min="0" step="1"')+area('notes','Observações',item.notes)+check('active','Atender esta cidade',item.active!==false)+check('confirmed','Tarifas confirmadas pela administração',item.confirmed===true)+errorBox+'<div class="admin-dialog-actions">'+button('Cancelar','data-close')+'<button class="btn" type="submit">Salvar região</button></div></form>');
 }
 function settingsPage(){
  return heading(labels.configuracoes,'Informações comerciais públicas. Nenhum pagamento é processado pelo catálogo.')+'<section class="card"><form id="commercial-settings" class="form">'+field('phone','Telefone comercial com DDD',formatPhoneInput(settings.phone),'tel','maxlength="30"')+area('address','Endereço',settings.address)+area('hours','Horários de funcionamento',settings.hours)+'<details class="commercial-disclosure" open><summary>Condições comerciais</summary>'+area('commercial_terms','Condições',settings.commercial_terms)+field('max_installments','Máximo de parcelas divulgado',settings.max_installments??12,'number','min="1" max="12" step="1" required')+area('surcharge_notice','Aviso sobre possíveis acréscimos',settings.surcharge_notice)+'</details><details class="commercial-disclosure"><summary>Retirada e entrega</summary>'+area('pickup_info','Informações de retirada',settings.pickup_info)+area('delivery_info','Informações de entrega',settings.delivery_info)+'</details>'+pageError+'<button class="btn" type="submit">Salvar configurações</button></form></section>';
 }
 function chart(items,label,value){
  const max=Math.max(1,...items.map(row=>Number(row[value])||0));return items.length?'<ol class="interest-bars">'+items.slice(0,10).map(item=>'<li><span>'+esc(item[label]||'Não informado')+'</span><strong>'+Number(item[value]||0)+'</strong><meter min="0" max="'+max+'" value="'+Number(item[value]||0)+'">'+Number(item[value]||0)+'</meter></li>').join('')+'</ol>':'<p>Ainda não há registros neste período.</p>';
 }
 function statsPage(data){
  const totals=data.totals||{},events={product_view:'Visualizações de produtos',favorite_add:'Adições aos favoritos',selection_add:'Adições à seleção',whatsapp_contact:'Contatos iniciados',product_share:'Compartilhamentos',collection_view:'Acessos a catálogos'};
  const products=data.products||[];
  return heading(labels.estatisticas,'Indicadores de interesse autorizados pelos visitantes. Cliques no WhatsApp não confirmam mensagens, vendas ou faturamento.')+'<form id="commercial-stats" class="commercial-actions"><label class="field">Período<select name="days">'+[7,30,90].map(days=>'<option value="'+days+'" '+(statsDays===days?'selected':'')+'>'+days+' dias</option>').join('')+'</select></label><button class="btn out" type="submit">Atualizar</button></form><div class="stats interest-totals">'+Object.entries(events).map(([key,label])=>'<div class="stat"><small>'+label+'</small><strong>'+Number(totals[key]||0)+'</strong></div>').join('')+'</div><div class="commercial-charts"><section class="card"><h2>Produtos mais visualizados</h2>'+chart([...products].sort((a,b)=>b.views-a.views),'name','views')+'</section><section class="card"><h2>Favoritos</h2>'+chart([...products].sort((a,b)=>b.favorites-a.favorites),'name','favorites')+'</section><section class="card"><h2>Adicionados à seleção</h2>'+chart([...products].sort((a,b)=>b.selections-a.selections),'name','selections')+'</section><section class="card"><h2>Compartilhamentos</h2>'+chart([...products].sort((a,b)=>b.shares-a.shares),'name','shares')+'</section><section class="card"><h2>Interesse por marca</h2>'+chart(data.brands||[],'name','count')+'</section><section class="card"><h2>Interesse por tamanho</h2>'+chart(data.sizes||[],'name','count')+'</section><section class="card"><h2>Contatos iniciados por vendedor</h2>'+chart(data.sellers||[],'name','contacts')+'</section><section class="card"><h2>Acessos aos catálogos</h2>'+chart(data.collections||[],'title','views')+'</section></div><p class="audit-note">Eventos brutos têm retenção limitada. Preferências de privacidade são respeitadas. Prévias administrativas não são contabilizadas.</p>';
 }
 async function render(next){
  route=next;const serial=++request,userId=getIdentity()?.id;
  if(adminRoutes.has(route)&&!isAdmin()){main.innerHTML='<section class="card"><h1>Acesso restrito</h1><p>Esta seção é exclusiva dos administradores.</p></section>';return;}
  main.innerHTML='<section class="card" role="status">Carregando '+esc(labels[route])+'…</section>';
  try{
   let html='';
   if(route==='marcas'||route==='categorias')html=taxonomyPage(route);
   if(route==='familias'){groups=await backend.loadGroups();html=familyPage();}
   if(route==='colecoes'){[rows,publicProducts]=await Promise.all([backend.loadCollections(),backend.loadPublicProducts()]);html=collectionPage();}
   if(route==='entregas'){regions=await backend.loadDeliveryRegions();html=deliveryPage();}
   if(route==='configuracoes'){settings=await backend.loadStoreSettings();html=settingsPage();}
   if(route==='estatisticas')html=statsPage(await backend.loadStatistics(statsDays));
   if(serial===request&&current()&&getIdentity()?.id===userId)main.innerHTML=html;
  }catch(error){if(serial===request&&current())main.innerHTML=heading(labels[route],'')+'<div class="admin-error" role="alert">'+esc(error.message)+'</div>'+button('Tentar novamente','data-commercial-action="retry"');}
 }
 async function openShare(id){
  try{const products=await backend.loadPublicProducts();shareProduct=products.find(p=>p.id===id);if(!shareProduct)throw new Error('Este anúncio não está publicado na loja.');const data=productShareData(shareProduct);
   showDialog(dialogHead('Compartilhar produto',data.text)+'<div class="commercial-actions">'+(navigator.share?button('Compartilhar','data-commercial-action="native-share"',true):'')+'<a class="btn out" href="https://wa.me/?text='+encodeURIComponent(data.text+'\n'+data.url)+'" target="_blank" rel="noopener">WhatsApp</a>'+button('Copiar link','data-commercial-action="copy-product"')+(navigator.canShare?button('Compartilhar fotografia','data-commercial-action="photo-share"'):'')+'</div><label class="field">Link direto<input readonly value="'+esc(data.url)+'" aria-label="Link direto do produto"></label><p>A imagem na prévia depende do suporte do aplicativo utilizado.</p>'+errorBox);
  }catch(error){notify(error.message);}
 }
 async function collectionShare(item){
  const url=new URL('/#/colecao/'+item.public_token,location.origin).href;
  showDialog(dialogHead('Compartilhar catálogo',item.title)+'<label class="field">Link do catálogo<input readonly value="'+esc(url)+'" id="collection-share-link"></label><div class="commercial-actions"><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent(item.title+'\n'+url)+'">Compartilhar pelo WhatsApp</a>'+button('Copiar link','data-commercial-action="copy-collection"')+'</div>'+errorBox);
 }
 async function copyLink(value){try{await navigator.clipboard.writeText(value);notify('Link copiado.');}catch{notify('Selecione o campo do link e copie pelo navegador.');dialog.querySelector('input[readonly]')?.select();}}
 document.addEventListener('submit',event=>{
  const form=event.target;if(!form.id?.startsWith('commercial-'))return;event.preventDefault();if(!getIdentity()||getBusy()||!form.reportValidity())return;
  if(form.id==='commercial-stats'){statsDays=Number(form.elements.days.value);void render(route);return;}
  void operation(async active=>{
   const data=formData(form);
   if(form.id==='commercial-taxonomy'){data.active=form.elements.active.checked;if(editing.id)data.id=editing.id;await backend[editing.kind==='marcas'?'saveBrand':'saveCategory'](data);if(!active())return;await reload();dialog.close();await render(route);notify('Cadastro atualizado.');}
   if(form.id==='commercial-group'){if(editing.id)data.id=editing.id;const id=await backend.saveGroup(data);if(!active())return;await reload();dialog.close();if(editing.fromEditor)onGroupSaved(id);else await render(route);notify('Família salva.');}
   if(form.id==='commercial-collection'){data.active=form.elements.active.checked;if(editing.id)data.id=editing.id;data.expires_at=data.expires_at+'T23:59:59.999Z';const id=await backend.saveCollection(data,ordered);if(!active())return;dialog.close();onCollectionsRoute();await render('colecoes');const item=rows.find(row=>row.id===id);if(item)await collectionShare(item);notify('Catálogo salvo.');}
   if(form.id==='commercial-region'){if(editing.id)data.id=editing.id;for(const key of ['urban_price','rural_price'])data[key]=parseMoney(data[key]);data.active=form.elements.active.checked;data.confirmed=form.elements.confirmed.checked;await backend.saveDeliveryRegion(data);if(!active())return;dialog.close();await render(route);notify('Região atualizada.');}
   if(form.id==='commercial-settings'){await backend.saveStoreSettings(data);if(!active())return;await render(route);notify('Configurações salvas.');}
  },form.closest('dialog')?'#commercialerror':'#commercialpageerror');
 });
 document.addEventListener('input',event=>{if(event.target.id==='collection-search'){search=event.target.value;renderCollectionChoice();}});
 document.addEventListener('change',event=>{const id=event.target.dataset.collectionProduct;if(!id||!getIdentity())return;if(event.target.checked&&ordered.length>=30){event.target.checked=false;notify('O catálogo pode ter até 30 produtos.');return;}collectionSelection.toggle(id,event.target.checked);const selected=new Set(collectionSelection.snapshot().ids);ordered=ordered.filter(id=>selected.has(id));for(const next of selected)if(!ordered.includes(next))ordered.push(next);renderCollectionChoice();});
 document.addEventListener('click',event=>{
  const b=event.target.closest('[data-commercial-action]');if(!b||b.disabled||!getIdentity()||getBusy())return;const action=b.dataset.commercialAction,id=b.dataset.id;
  if(action==='retry'){void render(route);return;}
  if(action==='taxonomy-new'||action==='taxonomy-edit'){openTaxonomy(b.dataset.kind||route,id);return;}
  if(action==='taxonomy-delete'){if(!confirm('Excluir este cadastro? Anúncios e publicações vinculados impedem a exclusão.'))return;void operation(async active=>{await backend[route==='marcas'?'deleteBrand':'deleteCategory'](id);if(active()){await reload();await render(route);notify('Cadastro excluído.');}},'#commercialpageerror');return;}
  if(action==='group-new'||action==='group-edit'){openGroup(id);return;}
  if(action==='collection-new'||action==='collection-edit'){openCollection(id);return;}
  if(action==='collection-share'){const item=rows.find(row=>row.id===id);if(item)void collectionShare(item);return;}
  if(action==='collection-deactivate'){
   if(!rows.some(row=>row.id===id&&row.active)||!confirm('Desativar este catálogo? O link deixará de abrir. O histórico e os produtos vinculados serão preservados.'))return;
   void operation(async active=>{await backend.deactivateCollection(id);if(!active())return;await render('colecoes');notify('Catálogo desativado. O histórico e os produtos vinculados foram preservados.');},'#commercialpageerror');return;
  }
  if(action==='collection-up'||action==='collection-down'){const i=ordered.indexOf(id),j=i+(action==='collection-up'?-1:1);if(i>=0&&j>=0&&j<ordered.length)[ordered[i],ordered[j]]=[ordered[j],ordered[i]];renderCollectionChoice();return;}
  if(action==='collection-remove'){ordered=ordered.filter(value=>value!==id);collectionSelection.toggle(id,false);renderCollectionChoice();return;}
  if(action==='region-new'||action==='region-edit'){openRegion(id);return;}
  if(action==='copy-collection'){void copyLink(dialog.querySelector('#collection-share-link').value);return;}
  if(action==='copy-product'&&shareProduct){void copyLink(productShareData(shareProduct).url);return;}
  if(action==='native-share'&&shareProduct){void navigator.share(productShareData(shareProduct)).catch(error=>{if(error.name!=='AbortError')notify('Não foi possível compartilhar. Use o link ou o WhatsApp.');});return;}
  if(action==='photo-share'&&shareProduct){void shareProductPhoto(shareProduct,productShareData(shareProduct)).catch(error=>{if(error.name!=='AbortError')notify(error.message);});}
 });
 return {handles:next=>Object.hasOwn(labels,next),render,openGroup,openShare,async createFromSelection(ids){[rows,publicProducts]=await Promise.all([backend.loadCollections(),backend.loadPublicProducts()]);openCollection(null,ids);},clear(){request++;route='';rows=[];regions=[];groups=[];publicProducts=[];settings={};ordered=[];shareProduct=null;}};
}
