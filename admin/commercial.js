import {createPageSelection} from './selection.js';
import {parseMoney,formatMoneyInput} from './money.js';
import {formatPhoneInput} from '../scripts/whatsapp-order.mjs';
import {productShareData,shareProductPhoto} from './share.js';
import {collectionLocalDate,collectionDateLimits,filterCommercialRecords} from './commercial-model.js';
import {panelSkeleton} from './skeletons.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const currency=value=>value==null?'Consulte o vendedor':Number(value).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const productCurrency=value=>Number(value)>1?currency(value):'Consultar preço';
const labels={avaliacoes:'Avaliações dos clientes',carrossel:'Carrossel da página inicial',marcas:'Marcas',categorias:'Categorias',familias:'Famílias de produtos',colecoes:'Catálogos personalizados',entregas:'Entregas e fretes',estatisticas:'Estatísticas',configuracoes:'Configurações da loja',vitrine:'Propagandas de Vitrine'};
const adminRoutes=new Set(['estatisticas','configuracoes','vitrine']);
const field=(name,label,value='',type='text',extra='')=>'<label class="field">'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';
const area=(name,label,value='',max=2000,extra='')=>'<label class="field full">'+label+'<textarea name="'+name+'" maxlength="'+max+'" '+extra+'>'+esc(value)+'</textarea></label>';
const check=(name,label,value)=>'<label class="check"><input type="checkbox" name="'+name+'" '+(value?'checked':'')+'> '+label+'</label>';
const formSection=(title,content,description='')=>'<fieldset class="form-section"><legend>'+title+'</legend>'+(description?'<p class="form-help">'+description+'</p>':'')+'<div class="fields">'+content+'</div></fieldset>';
const formData=form=>Object.fromEntries(new FormData(form));
const errorBox='<div id="commercialerror" class="admin-error" role="alert" tabindex="-1" hidden></div>';
const pageError=errorBox.replace('id="commercialerror"','id="commercialpageerror"');

const themePreview=s=>{const theme=s.theme==='azul-posts'?'azul-posts':'atual',bg=s.theme_background==='fixo'?'fixo':'variando',cel=(s.theme_celebration||(s.theme_christmas?'natal':'nenhum'))==='natal'?'natal':'nenhum';
 return '<div class="field full theme-preview-wrap"><span>Prévia</span><div class="theme-preview" data-theme-preview data-theme="'+theme+'" data-bg="'+bg+'" data-celebration="'+cel+'" aria-label="Prévia de como a loja vai ficar com os temas escolhidos">'
 +'<div class="tp-topline">40 anos de tradição em Venâncio Aires</div>'
 +'<div class="tp-header"><span class="tp-logo"><img src="/LogoArmin.png" alt=""><img src="/eletro-armin-texto.png" alt="Eletro Armin"></span><span class="tp-nav">Colchões&nbsp;&nbsp;Camas Box&nbsp;&nbsp;Ofertas</span></div>'
 +'<div class="tp-body"><p class="tp-eyebrow">Ofertas da semana</p><h3 class="tp-title">Durma bem, acorde melhor</h3>'
 +'<article class="tp-card"><span class="tp-tag">Oferta</span><div class="tp-photo" aria-hidden="true"><span class="tp-mattress"></span></div>'
 +'<p class="tp-meta">Molas ensacadas · Casal</p><h4>Colchão Conforto Premium</h4>'
 +'<p class="tp-old">R$ 2.890,00</p><p class="tp-price">R$ 2.290,00</p><p class="tp-install">Ou 10x de R$ 229,00 sem juros</p>'
 +'<span class="tp-button">Adicionar à seleção</span></article></div>'
 +'<div class="tp-footer">Eletro Armin · Venâncio Aires/RS</div></div>'
 +'<small class="form-help">Miniatura ao vivo: muda com as opções acima, sem salvar nada.</small></div>';};
export function createCommercialController({backend,getIdentity,getBusy=()=>false,getProducts=()=>[],getBrands,getCategories,getGroups,getCurrentBrandId=()=>null,main,dialog,showDialog,dialogHead,operation,notify,reload,onGroupSaved,onCollectionsRoute}){
 let request=0,route='',rows=[],regions=[],groups=[],publicProducts=[],settings={},editing=null,ordered=[],search='',statsDays=30,statsTab='resumo',statsData=null,shareProduct=null,pendingConfirm=null,tvOrdered=[],tvSearch='',tvMessages=[],tvMessagesExpanded=false,feedbackRows=[],feedbackFilter='all';
 const filters={};
 const collectionSelection=createPageSelection();
 const isAdmin=()=>getIdentity()?.role==='admin';
 const current=()=>Boolean(getIdentity())&&location.hash.split('/')[1]===route;
 const heading=(title,description,button='')=>'<div class="head management-heading"><div><h1>'+esc(title)+'</h1><p>'+esc(description)+'</p></div>'+button+'</div>';
 const button=(text,attrs='',primary=false)=>'<button type="button" class="btn '+(primary?'':'out ')+'small" '+attrs+'>'+text+'</button>';
 function actionsButton(text,action,id){return button(text,'data-commercial-action="'+action+'" data-id="'+esc(id)+'"');}
 const state=()=>filters[route]??(filters[route]={query:'',status:'all'});
 const statusBadge=(active,label)=>'<span class="management-status" data-status="'+(active?'active':'inactive')+'">'+esc(label||(active?'Ativa':'Inativa'))+'</span>';
 const moreActions=(name,content)=>'<details class="management-more"><summary aria-label="Mais ações para '+esc(name)+'">Mais ações</summary><div class="management-more-menu">'+content+'</div></details>';
 function openConfirm({title,description,actionLabel,run:task,success,danger=true}){
  pendingConfirm={task,success};
  showDialog(dialogHead(title)+'<form id="commercial-confirm" class="form"><p>'+esc(description)+'</p>'+errorBox+'<div class="admin-dialog-actions">'+button('Cancelar','data-close')+'<button class="btn'+(danger?' admin-danger':'')+'" type="submit">'+esc(actionLabel)+'</button></div></form>');
 }
 const row=(content,actions)=>'<article class="management-row"><div class="management-row-main">'+content+'</div><div class="management-row-actions">'+actions+'</div></article>';
 function linkedCount(kind,item){return getProducts().filter(product=>{
  const published=product.publicationSnapshot?.product||{};
  if(kind==='marcas')return String(product.brandId)===String(item.id)||product.brand===item.name||String(published.brand_id)===String(item.id);
  if(kind==='categorias')return product.cat===item.name||published.category===item.name;
  return product.productGroupId===item.id||published.product_group_id===item.id;
 }).length;}
 function records(items,content){return items.length?'<div class="commercial-records management-list">'+items.map(content).join('')+'</div>':'<div class="management-empty"><strong>Nenhum registro encontrado</strong><p>Altere a busca ou o filtro para ver outros registros.</p></div>';}
 function listItems(){
  if(route==='marcas')return getBrands();if(route==='categorias')return getCategories();
  if(route==='familias')return groups.map(item=>({...item,brand_name:getBrands().find(brand=>String(brand.id)===String(item.brand_id))?.name||'Sem marca'}));
  if(route==='colecoes')return rows;if(route==='entregas')return regions;return [];
 }
 function itemMarkup(item){
  if(route==='marcas'||route==='categorias')return row('<div class="management-row-title"><strong>'+esc(item.name)+'</strong>'+statusBadge(item.active!==false)+'</div>'+(item.description?'<p>'+esc(item.description)+'</p>':'')+'<div class="management-row-meta"><span>'+linkedCount(route,item)+' anúncio(s) vinculado(s)</span>'+(route==='marcas'&&item.website?'<span>'+esc(item.website)+'</span>':'')+'</div>',actionsButton('Editar','taxonomy-edit',item.id)+moreActions(item.name,actionsButton('Excluir','taxonomy-delete',item.id)));
  if(route==='familias'){const brand=getBrands().find(brand=>String(brand.id)===String(item.brand_id));return row('<strong>'+esc(item.name)+'</strong><div class="management-row-meta"><span>'+esc(item.brand_name)+'</span><span>'+linkedCount(route,item)+' anúncio(s) vinculado(s)</span>'+(brand?.active===false?statusBadge(false,'Marca inativa'):'')+'</div>',actionsButton('Editar','group-edit',item.id)+moreActions(item.name,actionsButton('Excluir família','group-delete',item.id)));}
  if(route==='colecoes'){
   const active=item.active&&Date.parse(item.expires_at)>Date.now(),count=(item.catalog_collection_items||[]).length,publicIds=new Set(publicProducts.map(product=>product.id)),published=(item.catalog_collection_items||[]).filter(product=>publicIds.has(product.product_id)).length;
   return row('<div class="management-row-title"><strong>'+esc(item.title)+'</strong>'+statusBadge(active,item.active?(active?'Ativo':'Expirado'):'Inativo')+'</div><div class="management-row-meta"><span>'+count+' produto(s) vinculado(s) · '+published+' publicado(s)</span><span>Até '+esc(new Date(item.expires_at).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}))+'</span></div>',actionsButton('Editar','collection-edit',item.id)+moreActions(item.title,'<a class="btn out small" href="/#/colecao/'+esc(item.public_token)+'" target="_blank" rel="noopener">Abrir catálogo</a>'+actionsButton('Compartilhar','collection-share',item.id)+(item.active?actionsButton('Desativar catálogo','collection-deactivate',item.id):'')+actionsButton('Excluir catálogo','collection-delete',item.id)));
  }
  return row('<div class="management-row-title"><strong>'+esc(item.municipality)+'</strong>'+statusBadge(item.active!==false)+(item.confirmed?'<span class="management-row-meta">Tarifas confirmadas</span>':'<span class="management-row-meta">Tarifas sugeridas</span>')+'</div>'+(item.notes?'<p>'+esc(item.notes)+'</p>':'')+'<dl class="delivery-prices"><div><dt>Área urbana</dt><dd>'+currency(item.urban_price)+'</dd></div><div><dt>Interior</dt><dd>'+currency(item.rural_price)+'</dd></div></dl>',isAdmin()?actionsButton('Editar','region-edit',item.id)+moreActions(item.municipality,actionsButton('Excluir cidade','region-delete',item.id)):'');
 }
 function resultsMarkup(){const all=listItems(),visible=filterCommercialRecords(all,state());return '<p class="management-summary" id="commercial-record-count" role="status">'+visible.length+' de '+all.length+' '+(all.length===1?'registro':'registros')+'</p>'+records(visible,itemMarkup);}
 function toolbar(statusOptions,placeholder){const active=state().status!=='all';return '<form id="commercial-filters" class="management-toolbar filters-collapsible"><label class="field management-search">Buscar<input type="search" name="query" data-management-search placeholder="'+placeholder+'" value="'+esc(state().query)+'"></label><button type="button" class="btn out filters-toggle" data-commercial-action="filters-toggle" aria-expanded="'+active+'" aria-controls="commercial-filters-advanced">Filtros'+(active?' (1)':'')+' <span class="filters-chevron" aria-hidden="true">▾</span></button><div id="commercial-filters-advanced" class="filters-advanced"'+(active?'':' hidden inert')+'>'+(statusOptions.length?'<label class="field">Situação<select name="status" data-management-status>'+[['all','Todas'],...statusOptions].map(([value,label])=>'<option value="'+value+'" '+(state().status===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label>':'')+'<button type="submit" class="btn out">Buscar</button>'+button('Limpar','data-commercial-action="filters-reset"')+'</div></form>';}
 function listPage(title,description,action,statusOptions,placeholder,note=''){return '<section class="management-page" data-management-route="'+route+'">'+heading(title,description,action)+pageError+toolbar(statusOptions,placeholder)+(note?'<p class="form-help">'+note+'</p>':'')+'<div id="commercial-results">'+resultsMarkup()+'</div></section>';}
 function refreshList(){const target=main.querySelector('#commercial-results');if(target)target.innerHTML=resultsMarkup();}
 function taxonomyPage(kind){
  const brands=kind==='marcas';
  return listPage(labels[kind],brands?'Organize as marcas dos anúncios da loja.':'Organize os produtos sem perder os anúncios vinculados.',button(brands?'Cadastrar marca':'Cadastrar categoria','data-commercial-action="taxonomy-new" data-kind="'+kind+'"',true),[['active','Ativas'],['inactive','Inativas']],'Nome ou descrição','Cadastros inativos saem da loja. A contagem considera os anúncios carregados, incluindo rascunhos e lixeira.');
 }
 function openTaxonomy(kind,id){
  const brand=kind==='marcas',item=(brand?getBrands():getCategories()).find(row=>String(row.id)===String(id))||{};editing={kind,id:item.id};
  showDialog(dialogHead(item.id?'Editar '+(brand?'marca':'categoria'):'Cadastrar '+(brand?'marca':'categoria'))+'<form id="commercial-taxonomy" class="form">'+formSection('Identificação',field('name',brand?'Nome da marca':'Nome da categoria',item.name,'text','required maxlength="100" autocomplete="off"')+area('description','Descrição (opcional)',item.description),'Use um nome fácil de identificar ao cadastrar anúncios.')+(brand?formSection('Presença da marca',field('website','Site oficial (opcional)',item.website,'url','placeholder="https://..." maxlength="2048"')+field('logo_url','Logotipo (opcional)',item.logo_url,'text','inputmode="url" placeholder="https://... ou /marcas/arquivo.svg" maxlength="2048"'),'O logotipo aceita uma URL HTTPS pública ou um arquivo existente em /marcas/.'):'')+check('active','Ativa na loja',item.active!==false)+'<p class="form-help">Renomeações preservam os vínculos. Cadastros usados por anúncios salvos ou publicados não podem ser excluídos.</p>'+errorBox+'<div class="admin-dialog-actions">'+button('Cancelar','data-close')+'<button class="btn" type="submit">Salvar '+(brand?'marca':'categoria')+'</button></div></form>');
 }
 function familyPage(){
  return listPage(labels.familias,'Reúna os tamanhos e versões de um mesmo modelo.',button('Criar família','data-commercial-action="group-new"',true),[],'Nome da família ou marca','Cada anúncio mantém seu preço, estoque, fotos e histórico. A vinculação é feita na edição do anúncio.');
 }
 function openGroup(id,fromEditor=false){
  const item=(fromEditor?getGroups():groups).find(row=>String(row.id)===String(id))||{};editing={id:item.id,fromEditor};
  const brandId=item.brand_id??(fromEditor?getCurrentBrandId():null);
  const activeBrands=getBrands().filter(brand=>brand.active!==false);
  showDialog(dialogHead(item.id?'Editar família':'Criar família','Agrupe versões do mesmo modelo e da mesma marca.')+'<form id="commercial-group" class="form">'+formSection('Dados da família',field('name','Nome da família',item.name,'text','required maxlength="150"')+'<label class="field">Marca<select name="brand_id" required><option value="">Selecione uma marca ativa</option>'+activeBrands.map(b=>'<option value="'+Number(b.id)+'" '+(String(b.id)===String(brandId)?'selected':'')+'>'+esc(b.name)+'</option>').join('')+'</select></label>')+'<p class="form-help">'+(activeBrands.length?'Anúncios vinculados preservam seus dados. Uma família com anúncios deve manter a mesma marca.':'Cadastre ou ative uma marca antes de criar a família.')+'</p>'+errorBox+'<div class="admin-dialog-actions">'+button('Cancelar','data-close')+'<button class="btn" type="submit">Salvar família</button></div></form>');
 }
 function collectionPage(){
  return listPage(labels.colecoes,'Selecione até 30 produtos publicados e envie um único link.',button('Novo catálogo','data-commercial-action="collection-new"',true),[['active','Ativos'],['inactive','Inativos'],['expired','Expirados']],'Título do catálogo','Catálogos de toda a equipe: todos podem ver e editar. Preços e disponibilidade acompanham a loja.');
 }
 function openCollection(id,initialIds=[]){
  const item=rows.find(row=>row.id===id)||{};editing={id:item.id};search='';
  ordered=item.id?[...(item.catalog_collection_items||[])].sort((a,b)=>a.position-b.position).map(row=>row.product_id):initialIds.slice(0,30);
  // A removed publication is never selectable; already linked withdrawn items are shown only as a count.
  const publicIds=publicProducts.map(p=>p.id),originalCount=ordered.length;ordered=ordered.filter(id=>publicIds.includes(id));
  collectionSelection.setContext('collection-'+(id||'new')+'-'+Date.now(),publicIds);for(const id of ordered)collectionSelection.toggle(id,true);
  const expires=collectionLocalDate(item.expires_at||Date.now()+30*86400000),limits=collectionDateLimits();
  showDialog(dialogHead(item.id?'Editar catálogo':'Novo catálogo personalizado','Escolha e organize os produtos que deseja apresentar.')+'<form id="commercial-collection" class="form">'+formSection('Link do catálogo',field('title','Título do catálogo',item.title,'text','required maxlength="150"')+field('expires_at','Válido até',expires,'date','required '+(item.active!==false?'min="'+limits.min+'" ':'')+'max="'+limits.max+'"')+check('active','Link ativo',item.active!==false),'O link vale até o final do dia escolhido, no horário de São Paulo. Limite de 366 dias.')+formSection('Escolher produtos','<label class="field full">Buscar produto<input id="collection-search" type="search" placeholder="Nome, marca ou tamanho"></label><div class="field full" id="collection-picklist"></div>','Selecione de 1 a 30 anúncios publicados. Produtos retirados da loja deixam de aparecer no link.')+(originalCount>ordered.length?'<p class="form-help">'+(originalCount-ordered.length)+' produto(s) vinculado(s) saíram da loja e não podem ser selecionados. Ao salvar, serão removidos desta seleção.</p>':'')+'<details class="commercial-disclosure" open><summary>Ordem dos produtos <span id="collection-count"></span></summary><div id="collection-order"></div></details>'+errorBox+'<div class="admin-dialog-actions">'+button('Cancelar','data-close')+'<button class="btn" type="submit">Salvar e gerar link</button></div></form>');renderCollectionChoice();
 }
 function renderCollectionChoice(){
  const selected=new Set(ordered);const target=dialog.querySelector('#collection-picklist');if(!target)return;
  const visible=publicProducts.filter(p=>[p.name,p.brand,p.size].join(' ').toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')));
  target.innerHTML='<div class="collection-picklist">'+(visible.map(p=>'<label class="collection-choice"><input type="checkbox" data-collection-product="'+esc(p.id)+'" '+(selected.has(p.id)?'checked':'')+'><span><strong>'+esc(p.name)+'</strong><small>'+esc([p.brand,p.size].filter(Boolean).join(' · '))+' · '+(p.available?productCurrency(p.price):'Indisponível')+'</small></span></label>').join('')||'<p class="management-empty">Nenhum produto publicado encontrado.</p>')+'</div>';
  dialog.querySelector('#collection-count').textContent='('+ordered.length+'/30)';
  dialog.querySelector('#collection-order').innerHTML=ordered.map((id,index)=>{const p=publicProducts.find(row=>row.id===id);return '<div class="collection-order-row"><span>'+(index+1)+'. '+esc(p?.name||id)+' <small>'+esc(p?.size)+'</small></span><div>'+button('Subir','data-commercial-action="collection-up" data-id="'+esc(id)+'" aria-label="Mover '+esc(p?.name)+' para cima" '+(index===0?'disabled':''))+button('Descer','data-commercial-action="collection-down" data-id="'+esc(id)+'" aria-label="Mover '+esc(p?.name)+' para baixo" '+(index===ordered.length-1?'disabled':''))+button('Remover','data-commercial-action="collection-remove" data-id="'+esc(id)+'"')+'</div></div>';}).join('')||'<p>Nenhum produto selecionado.</p>';
 }

 // Avaliacoes de clientes ("Como foi pra voce?"): toda a equipe ativa ve
 // todas. Feedback e para melhorar o atendimento, nao para punir.
 const feedbackRoleLabel={vendedor:'Vendedor(a)',vendedor_interno:'Vendedor interno',motorista:'Motorista de entregas',ajudante:'Ajudante de entregas',ajudante_interno:'Ajudante interno da loja'};
 const feedbackStatusLabel={nova:'Nova',vista:'Vista',resolvida:'Resolvida'};
 function feedbackVisible(){
  return feedbackRows.filter(item=>{
   if(feedbackFilter==='all')return true;
   if(feedbackFilter==='loja')return !item.person_kind;
   if(feedbackFilter==='baixa')return item.rating<=2&&item.status!=='resolvida';
   if(feedbackFilter==='vendedor')return ['vendedor','vendedor_interno'].includes(item.person_role);
   if(feedbackFilter==='nova')return item.status==='nova';
   if(feedbackFilter==='resolvida')return item.status==='resolvida';
   if(feedbackFilter==='publicada')return Boolean(item.published_at);
   return item.person_role===feedbackFilter;
  });
 }
 function feedbackItem(item){
  const low=item.rating<=2;
  const when=new Date(item.created_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
  const who=item.person_name?esc(item.person_name)+' · '+esc(feedbackRoleLabel[item.person_role]||item.person_role||''):'Só a loja';
  const customer=item.customer_name||(item.contact_consent&&item.customer_phone)
   ?'<div class="feedback-customer"><strong>'+esc(item.customer_name||'Cliente')+'</strong>'
    +(item.contact_consent&&item.customer_phone?'<span>'+esc(item.customer_phone)+' · retorno autorizado</span>':'<span>Sem telefone para retorno</span>')+'</div>'
   :'<div class="feedback-customer"><strong>Avaliação anônima</strong><span>Cliente não deixou nome nem telefone</span></div>';
  const publishAction=item.published_at?button('Retirar do site','data-commercial-action="feedback-publish" data-published="false" data-id="'+esc(item.id)+'"')
   :(item.publish_consent?button('Publicar no site','data-commercial-action="feedback-publish" data-published="true" data-id="'+esc(item.id)+'"'):'');
  const actions=publishAction+(item.status==='nova'?actionsButton('Marcar vista','feedback-status',item.id).replace('data-id=','data-status="vista" data-id='):'')
   +(item.status!=='resolvida'?button('Assumir retorno','data-commercial-action="feedback-assign" data-id="'+esc(item.id)+'"')+button('Resolver','data-commercial-action="feedback-status" data-status="resolvida" data-id="'+esc(item.id)+'"',true)
     :button('Reabrir','data-commercial-action="feedback-status" data-status="vista" data-id="'+esc(item.id)+'"'));
  return '<article class="feedback-item'+(low?' low':'')+'"><div class="feedback-head"><strong aria-label="Nota '+item.rating+' de 5">'+'★'.repeat(item.rating)+'☆'.repeat(5-item.rating)+'</strong><span class="management-status" data-status="'+(item.status==='resolvida'?'active':'inactive')+'">'+esc(feedbackStatusLabel[item.status]||item.status)+'</span><span class="management-status" data-status="'+(item.published_at?'active':'inactive')+'">'+(item.published_at?'Publicada no site':item.publish_consent?'Fora do site':'Cliente não autorizou publicar')+'</span></div>'
   +'<div class="management-row-meta"><span>'+who+'</span><span>'+esc(when)+'</span>'+((item.reasons||[]).length?'<span>'+esc(item.reasons.join(', '))+'</span>':'')+'</div>'
   +customer
   +(item.comment?'<p>'+esc(item.comment)+'</p>':'<p class="form-help">Sem comentário.</p>')
   +'<div class="feedback-actions">'+actions+'</div></article>';
 }
 function feedbackPage(){
  const today=new Date().toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'});
  const last30=feedbackRows.filter(item=>Date.now()-Date.parse(item.created_at)<=30*864e5);
  const average=last30.length?(last30.reduce((sum,item)=>sum+item.rating,0)/last30.length).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1}):'—';
  const novasHoje=feedbackRows.filter(item=>new Date(item.created_at).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})===today).length;
  const retorno=feedbackRows.filter(item=>item.rating<=2&&item.status!=='resolvida').length;
  const filters=[['all','Todas'],['loja','Só a loja'],['vendedor','Vendedores'],['motorista','Motorista'],['ajudante','Ajudante de entregas'],['ajudante_interno','Ajudante interno'],['baixa','Precisam de retorno'],['nova','Novas'],['resolvida','Resolvidas'],['publicada','Publicadas no site']];
  const visible=feedbackVisible();
  return '<section class="management-page" data-management-route="avaliacoes">'
   +heading(labels.avaliacoes,'O que os clientes contaram em “Como foi pra você?”. Toda a equipe vê todas as avaliações — feedback é para melhorar o atendimento, não para punir.',button('Atualizar','data-commercial-action="feedback-reload"'))
   +pageError
   +'<details class="commercial-disclosure feedback-material"><summary>Material para imprimir e colocar no balcão</summary>'
   +'<p>É assim que o cliente chega na avaliação: ele aponta a câmera do celular para o QR Code, toca nas respostas em uns 20 segundos e a avaliação cai aqui nesta página, para toda a equipe ver. Não tem prêmio nem formulário — é só para melhorar o atendimento.</p>'
   +'<p><strong>Plaquinha:</strong> imprima, corte no meio pela linha tracejada e deixe uma no balcão e outra no caixa, na altura da mão do cliente. <strong>Cartão:</strong> corte nas linhas tracejadas e mande um junto da nota em cada entrega — é assim que o motorista e o ajudante também recebem avaliação.</p>'
   +'<p>Imprima em <strong>100% / tamanho real</strong>, sem “ajustar à página”, para o QR Code ficar grande e fácil de ler. Se puder, use papel mais firme na plaquinha.</p>'
   +'<p class="feedback-material-say">Fala curta da equipe, sem pressão: “Se puder, conta pra gente como foi — é rapidinho, uns 20 segundos, e ajuda a melhorar nosso atendimento.”</p>'
   +'<div class="feedback-material-grid">'
   +'<figure><img src="/api/feedback-material?file=plaquinha" alt="Plaquinha do balcão com QR Code da avaliação" loading="lazy"><figcaption>Plaquinha do balcão e do caixa</figcaption><a class="btn small out" href="/api/feedback-material?file=plaquinha&download=1" download>Baixar imagem da plaquinha</a></figure>'
   +'<figure><img src="/api/feedback-material?file=cartao" alt="Cartão de entrega com QR Code da avaliação" loading="lazy"><figcaption>Cartão para ir junto da nota na entrega</figcaption><a class="btn small out" href="/api/feedback-material?file=cartao&download=1" download>Baixar imagem do cartão</a></figure>'
   +'</div>'
   +'<p><a class="btn" href="/api/feedback-material?file=pdf&download=1" download>Baixar o PDF completo para imprimir</a></p>'
   +'<p class="form-help">O PDF já vem pronto: página 1 com 2 plaquinhas, página 2 com 8 cartões de entrega. Dá para imprimir na loja ou mandar para a gráfica.</p>'
   +'</details>'
   +'<div class="feedback-kpis"><div class="feedback-kpi"><b>'+average+'</b><span>nota média (30 dias)</span></div><div class="feedback-kpi"><b>'+feedbackRows.length+'</b><span>avaliações</span></div><div class="feedback-kpi"><b>'+novasHoje+'</b><span>novas hoje</span></div><div class="feedback-kpi"><b>'+retorno+'</b><span>precisam de retorno</span></div></div>'
   +'<div class="feedback-filters" role="group" aria-label="Filtrar avaliações">'+filters.map(([key,label])=>'<button type="button" class="btn small '+(feedbackFilter===key?'':'out ')+'" data-commercial-action="feedback-filter" data-id="'+key+'" aria-pressed="'+(feedbackFilter===key)+'">'+label+'</button>').join('')+'</div>'
   +'<p class="management-summary" role="status">'+visible.length+' de '+feedbackRows.length+' avaliações</p>'
   +(visible.length?'<div class="feedback-list">'+visible.map(feedbackItem).join('')+'</div>'
     :'<div class="management-empty"><strong>Nenhuma avaliação aqui ainda</strong><p>Compartilhe o link <strong>eletroarmincolchoes.com.br/como-foi</strong> no balcão, na entrega e no WhatsApp pós-venda. É rapidinho para o cliente e ajuda a melhorar o atendimento.</p></div>')
   +'</section>';
 }
 function deliveryPage(){
  return listPage(labels.entregas,'Consulte o atendimento e as tarifas por cidade.',isAdmin()?button('Adicionar cidade','data-commercial-action="region-new"',true):'',[['active','Ativas'],['inactive','Inativas'],['confirmed','Tarifas confirmadas'],['suggested','Tarifas sugeridas']],'Cidade ou observação',isAdmin()?'Confirme as tarifas antes de divulgá-las. O frete é apresentado separadamente do preço dos produtos.':'Consulta de atendimento. Somente administradores alteram cidades e confirmam tarifas; os demais valores são sugestões.');
 }
 function openRegion(id){
  if(!isAdmin())return;const item=regions.find(row=>row.id===id)||{};editing={id:item.id};
  showDialog(dialogHead(item.id?'Editar atendimento':'Adicionar cidade')+'<form id="commercial-region" class="form">'+formSection('Cidade e atendimento',field('municipality','Cidade',item.municipality,'text','required maxlength="120"')+field('ibge_code','Código IBGE (opcional)',item.ibge_code,'text','inputmode="numeric" pattern="[0-9]{7}" maxlength="7"')+field('position','Ordem de exibição',item.position??regions.length,'number','min="0" max="10000" step="1" required')+check('active','Atender esta cidade',item.active!==false))+formSection('Tarifas de entrega',field('urban_price','Área urbana (R$)',formatMoneyInput(item.urban_price),'text','inputmode="decimal" data-money')+field('rural_price','Interior (R$)',formatMoneyInput(item.rural_price),'text','inputmode="decimal" data-money')+check('confirmed','Tarifas confirmadas pela administração',item.confirmed===true),'Deixe vazio quando o valor não for conhecido. Use 0,00 somente para frete gratuito.')+area('notes','Observações (opcional)',item.notes)+errorBox+'<div class="admin-dialog-actions">'+button('Cancelar','data-close')+'<button class="btn" type="submit">Salvar atendimento</button></div></form>');
 }
 const settingsSections=[['loja','Loja'],['condicoes','Condições comerciais'],['entrega','Retirada e entrega'],['temas','Aparência e temas']];
 let settingsSection='loja';
 function settingsNav(){return '<nav class="settings-subnav" aria-label="Seções das configurações">'+settingsSections.map(([key,label])=>'<a href="#/configuracoes/'+key+'"'+(settingsSection===key?' class="active" aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>';}

 const tvProducts=()=>publicProducts.filter(p=>p.cat==='Camas box'&&p.available);
 function tvPicker(){const selected=new Set(tvOrdered);const visible=tvProducts().filter(p=>[p.name,p.brand,p.size].join(' ').toLocaleLowerCase('pt-BR').includes(tvSearch.toLocaleLowerCase('pt-BR')));
  return '<div class="collection-picklist">'+(visible.map(p=>'<label class="collection-choice"><input type="checkbox" data-tv-product="'+esc(p.id)+'" '+(selected.has(p.id)?'checked':'')+'><span><strong>'+esc(p.name)+'</strong><small>'+esc([p.brand,p.size].filter(Boolean).join(' · '))+' · '+productCurrency(p.price)+'</small></span></label>').join('')||'<p class="management-empty">Nenhum conjunto completo publicado encontrado.</p>')+'</div>';}
 function tvOrder(){return tvOrdered.map((id,index)=>{const p=publicProducts.find(row=>row.id===id);return '<div class="collection-order-row"><span>'+(index+1)+'. '+esc(p?.name||id)+' <small>'+esc([p?.brand,p?.size].filter(Boolean).join(' · '))+'</small></span><div>'+button('Subir','data-commercial-action="tv-up" data-id="'+esc(id)+'" '+(index===0?'disabled':''))+button('Descer','data-commercial-action="tv-down" data-id="'+esc(id)+'" '+(index===tvOrdered.length-1?'disabled':''))+button('Remover','data-commercial-action="tv-remove" data-id="'+esc(id)+'"')+'</div></div>';}).join('')||'<p>Nenhum anúncio selecionado: a TV mostra todos os conjuntos.</p>';}
 const tvMessageDefaults=[{eyebrow:'Desde 1986',title:'A qualidade é o nosso melhor produto.',support:'Quatro décadas de dedicação em Venâncio Aires.',active:true,celebration:'sempre'},{eyebrow:'Natal, Doce Lar',title:'O melhor do Natal é a casa cheia de vida!',support:'Conte com todas as nossas opções.',active:true,celebration:'natal'}];
 function normalizeTvMessages(list){return (Array.isArray(list)?list:[]).filter(m=>m&&typeof m==='object').map(m=>({eyebrow:String(m.eyebrow||''),title:String(m.title||''),support:String(m.support||''),active:m.active!==false,celebration:m.celebration==='natal'?'natal':'sempre'}));}
 function syncTvMessages(){const form=main.querySelector('#commercial-settings');if(!form)return tvMessages;
  const rows=form.querySelectorAll('[data-tv-message-row]');if(!rows.length)return tvMessages;
  const edited=[...rows].map(row=>({eyebrow:row.querySelector('[data-tv-message-field="eyebrow"]').value,title:row.querySelector('[data-tv-message-field="title"]').value,support:row.querySelector('[data-tv-message-field="support"]').value,active:row.querySelector('[data-tv-message-field="active"]').checked,celebration:row.querySelector('[data-tv-message-field="celebration"]').value}));
  tvMessages=tvMessagesExpanded||edited.length>=tvMessages.length?edited:edited.concat(tvMessages.slice(edited.length));
  return tvMessages;}
 function tvMessageRows(){const visible=tvMessagesExpanded?tvMessages:tvMessages.slice(0,1);return visible.map((m,index)=>'<article class="tv-message-card" data-tv-message-row>'
  +'<div class="tv-message-head"><strong>Frase '+(index+1)+'</strong>'+statusBadge(m.active,m.active?'Ativa':'Inativa')+(m.celebration==='natal'?'<span class="management-row-meta">Só no Natal</span>':'')
  +'<span class="tv-message-actions">'+button('Excluir','data-commercial-action="tv-message-delete" data-id="'+index+'" aria-label="Excluir frase '+(index+1)+'"')+'</span></div>'
  +'<div class="fields">'
  +'<label class="field">Chamada (linha pequena)<input data-tv-message-field="eyebrow" maxlength="60" value="'+esc(m.eyebrow)+'" placeholder="Ex.: Desde 1986"></label>'
  +'<label class="field">Quando aparece<select data-tv-message-field="celebration">'+[['sempre','Sempre'],['natal','Só com tema Natal']].map(([value,label])=>'<option value="'+value+'" '+(m.celebration===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'
  +'<label class="field full">Frase principal<input data-tv-message-field="title" maxlength="160" required value="'+esc(m.title)+'" placeholder="Ex.: A qualidade é o nosso melhor produto."></label>'
  +'<label class="field full">Texto de apoio<input data-tv-message-field="support" maxlength="200" value="'+esc(m.support)+'" placeholder="Ex.: Quatro décadas de dedicação em Venâncio Aires."></label>'
  +'<label class="check"><input type="checkbox" data-tv-message-field="active" '+(m.active?'checked':'')+'> Frase ativa na TV</label>'
  +'</div></article>').join('')||'<p class="management-empty">Nenhuma frase cadastrada: a TV mostra só anúncios. Toque em “Nova frase” para criar.</p>';}
 function tvMessagesSection(){const active=tvMessages.filter(m=>m.active).length;
  return '<div class="field full tv-messages"><div class="tv-messages-head"><div><h3>Frases entre os anúncios</h3><p class="form-help">Mensagens elegantes da loja que aparecem de vez em quando, para não ser só anúncio. Edite, desative ou exclua as que já existem e crie novas. <span id="tv-messages-count">'+active+' ativa(s) de '+tvMessages.length+'.</span></p></div>'
  +button('+ Nova frase','data-commercial-action="tv-message-new"',true)+'</div>'
  +'<div class="fields">'
  +field('tv_message_every','Aparecer a cada quantos anúncios, mais ou menos',settings.tv_message_every??5,'number','min="1" max="30" step="1" required')
  +field('tv_message_seconds','Tempo de cada frase na tela (segundos)',settings.tv_message_seconds??7,'number','min="3" max="30" step="1" required')
  +'</div><p class="form-help">A frequência varia um pouco para não ficar repetitivo: com 5, a frase entra depois de 4 a 6 anúncios. Sem nenhuma frase ativa, a TV mostra só anúncios.</p>'
  +'<div id="tv-message-list" class="tv-message-list">'+tvMessageRows()+'</div>'+(tvMessages.length>1?button(tvMessagesExpanded?'Mostrar só a primeira frase':'Mostrar todas as frases ('+tvMessages.length+')','data-commercial-action="tv-messages-toggle" aria-expanded="'+tvMessagesExpanded+'"'):'')+'</div>';}
 function refreshTvMessages(){const list=main.querySelector('#tv-message-list');if(list)list.innerHTML=tvMessageRows();const toggle=main.querySelector('[data-commercial-action="tv-messages-toggle"]');if(toggle){toggle.textContent=tvMessagesExpanded?'Mostrar só a primeira frase':'Mostrar todas as frases ('+tvMessages.length+')';toggle.setAttribute('aria-expanded',String(tvMessagesExpanded));toggle.hidden=tvMessages.length<=1;}
  const count=main.querySelector('#tv-messages-count');if(count)count.textContent=tvMessages.filter(m=>m.active).length+' ativa(s) de '+tvMessages.length+'.';sendTvPreview();}
 function tvDraft(){const form=main.querySelector('#commercial-settings');const value=(name,fallback)=>form?.elements?.[name]?.value??fallback;
  return{tv_theme:value('tv_theme',settings.tv_theme||'azul'),tv_celebration:value('tv_celebration',settings.tv_celebration||'nenhum'),tv_mode:value('tv_mode',settings.tv_mode||'todos'),tv_seconds:Number(value('tv_seconds',settings.tv_seconds??9))||9,tv_product_ids:[...tvOrdered],tv_messages:normalizeTvMessages(syncTvMessages()),tv_message_seconds:Number(value('tv_message_seconds',settings.tv_message_seconds??7))||7,tv_message_every:Number(value('tv_message_every',settings.tv_message_every??5))||5};}
 function sendTvPreview(){const frame=main.querySelector('#tv-preview-frame');if(!frame?.contentWindow)return;const draft=tvDraft();
  frame.contentWindow.postMessage({type:'armin-tv-preview',settings:draft},location.origin);
  const note=main.querySelector('#tv-preview-note');if(note)note.textContent=draft.tv_mode==='selecionados'?(tvOrdered.length?tvOrdered.length+' anúncio(s) selecionado(s), na ordem abaixo.':'Nenhum selecionado: a TV mostra todos os conjuntos.'):draft.tv_mode==='todos-produtos'?'Todos os produtos do site, em ordem aleatória.':'Todos os conjuntos completos com foto.';}
 function tvPreview(){setTimeout(sendTvPreview,350);setTimeout(sendTvPreview,1200);
  return '<div class="field full tv-preview-wrap"><span>Prévia da TV</span><div class="tv-preview"><iframe id="tv-preview-frame" src="/tv?preview=1" title="Miniatura da página da TV da vitrine" loading="lazy"></iframe></div><small class="form-help">Miniatura ao vivo da página /tv: muda com tema, comemorativo, seleção, ordem e tempo nas opções abaixo, antes de salvar. <span id="tv-preview-note"></span></small></div>';}
 function refreshTv(){const pick=main.querySelector('#tv-picklist');if(pick)pick.innerHTML=tvPicker();const order=main.querySelector('#tv-order');if(order)order.innerHTML=tvOrder();const count=main.querySelector('#tv-count');if(count)count.textContent='('+tvOrdered.length+' selecionado(s))';sendTvPreview();}
 function settingsFields(){
  if(settingsSection==='tv'){const mode=['selecionados','todos-produtos'].includes(settings.tv_mode)?settings.tv_mode:'todos';
   return formSection('Propagandas de Vitrine',tvPreview()+'<label class="field">Tema da TV<select name="tv_theme">'+[['padrao','Tema clássico'],['azul','Tema azul']].map(([value,label])=>'<option value="'+value+'" '+((settings.tv_theme||'azul')===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label><label class="field">Tema comemorativo na TV (sobreposto)<select name="tv_celebration">'+[['nenhum','Nenhum'],['natal','Natal']].map(([value,label])=>'<option value="'+value+'" '+((settings.tv_celebration||'nenhum')===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label><label class="field">O que aparece na TV<select name="tv_mode">'+[['todos','Todos os conjuntos completos (padrão)'],['todos-produtos','Todos os produtos do site'],['selecionados','Só os anúncios selecionados abaixo']].map(([value,label])=>'<option value="'+value+'" '+(mode===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+field('tv_seconds','Tempo de cada anúncio (segundos)',settings.tv_seconds??9,'number','min="4" max="60" step="1" required')+'<div class="field full" data-tv-picker'+(mode==='selecionados'?'':' hidden')+'><label class="field full">Buscar conjunto<input id="tv-search" type="search" placeholder="Nome, marca ou tamanho"></label><div id="tv-picklist">'+tvPicker()+'</div><details class="commercial-disclosure" open><summary>Ordem na TV <span id="tv-count">('+tvOrdered.length+' selecionado(s))</span></summary><div id="tv-order">'+tvOrder()+'</div></details></div>'+tvMessagesSection()+'<p class="form-help">A página da TV é <strong>/tv</strong> (sem link no site): abra na televisão e toque em “Tela cheia”. Preço e promoção acompanham o painel sozinhos, sem recarregar. Para mostrar um anúncio só, selecione apenas ele.</p>','Escolha os conjuntos completos que passam na televisão da vitrine. Salvar aplica na TV em até um minuto.');}
  if(settingsSection==='condicoes')return formSection('Condições comerciais',area('commercial_terms','Condições',settings.commercial_terms,4000)+field('max_installments','Parcelamento sem juros — máximo de parcelas (até 10x)',Math.min(10,settings.max_installments??10),'number','min="1" max="10" step="1" required')+'<p class="form-help">Vale para todo o site: cards, produto, carrinho, WhatsApp e TV. Hoje a loja divulga 10x sem juros.</p>'+area('surcharge_notice','Aviso sobre possíveis acréscimos',settings.surcharge_notice,1000),'O catálogo apresenta condições e encaminha solicitações pelo WhatsApp.');
  if(settingsSection==='entrega')return formSection('Retirada e entrega',area('pickup_info','Informações de retirada',settings.pickup_info)+area('delivery_info','Informações de entrega',settings.delivery_info));
  if(settingsSection==='temas')return formSection('Tema do site','<label class="field">Tema principal<select name="theme">'+[['atual','Tema clássico'],['azul-posts','Tema azul']].map(([value,label])=>'<option value="'+value+'" '+((settings.theme||'atual')===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label><label class="field" data-theme-background-field'+((settings.theme||'atual')==='azul-posts'?'':' hidden')+'>Fundo do tema azul<select name="theme_background">'+[['variando','Variando sutilmente'],['fixo','Fixo (pontos)']].map(([value,label])=>'<option value="'+value+'" '+((settings.theme_background||'variando')===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label><label class="field">Tema comemorativo (sobreposto)<select name="theme_celebration">'+[['nenhum','Sem tema comemorativo'],['natal','Natal']].map(([value,label])=>'<option value="'+value+'" '+((((settings.theme_celebration||(settings.theme_christmas?'natal':'nenhum'))))===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+themePreview(settings),'Tema principal muda a cara da loja. Tema comemorativo entra por cima dele, sem trocar o principal. Salvar aplica na hora em todo o site.');
  return formSection('Contato e funcionamento',field('phone','Telefone comercial com DDD (opcional)',formatPhoneInput(settings.phone),'tel','maxlength="30" autocomplete="tel"')+area('address','Endereço',settings.address,1000)+area('hours','Horários de funcionamento',settings.hours,1000),'Preencha os dados que os clientes devem encontrar no catálogo.');
 }
 function settingsPage(){
  return '<section class="management-page">'+(settingsSection==='tv'?heading(labels.vitrine,'Anúncios que passam na televisão da vitrine da loja.'):heading(labels.configuracoes,'Informações de contato e condições exibidas na loja.')+settingsNav())+'<form id="commercial-settings" class="form settings-layout" data-settings-section="'+settingsSection+'"><p class="settings-lock-note" data-settings-lock-note>Dados protegidos contra alteração acidental. Toque em “Editar” para liberar os campos desta seção.</p><fieldset class="settings-fields" data-settings-fields disabled>'+settingsFields()+'</fieldset>'+pageError+'<div class="admin-dialog-actions settings-actions"><button type="button" class="btn" data-commercial-action="settings-edit">Editar</button><button type="button" class="btn out" data-commercial-action="settings-cancel" hidden>Cancelar</button><button class="btn" type="submit" data-settings-save hidden>Salvar</button></div></form></section>';
 }
 function chart(items,label,value){
  const max=Math.max(1,...items.map(row=>Number(row[value])||0));return items.length?'<ol class="interest-bars">'+items.slice(0,10).map(item=>'<li><span>'+esc(item[label]||'Não informado')+'</span><strong>'+Number(item[value]||0)+'</strong><meter min="0" max="'+max+'" value="'+Number(item[value]||0)+'">'+Number(item[value]||0)+'</meter></li>').join('')+'</ol>':'<p>Ainda não há registros neste período.</p>';
 }
 function statsPage(data){
  const totals=data.totals||{},events={page_view:'Visitas às páginas',search:'Buscas realizadas',product_view:'Visualizações de produtos',favorite_add:'Adições aos favoritos',selection_add:'Adições ao carrinho',whatsapp_contact:'Contatos iniciados',product_share:'Compartilhamentos',collection_view:'Acessos a catálogos'};
  const products=data.products||[];
  const daily=(data.daily||[]).map(row=>({name:row.date.split('-').reverse().join('/'),count:Number(row.visits||0)}));
  const positive=(items,value)=>items.filter(item=>Number(item[value])>0);
  const byProduct=value=>positive([...products].sort((a,b)=>Number(b[value]||0)-Number(a[value]||0)),value);
  const chartSections={
   daily:['Visitas por dia',daily,'name','count'],
   pages:['Páginas mais visitadas',positive(data.pages||[],'count'),'name','count'],
   viewed:['Produtos mais visualizados',byProduct('views'),'name','views'],
   favorites:['Favoritos',byProduct('favorites'),'name','favorites'],
   selections:['Adicionados ao carrinho',byProduct('selections'),'name','selections'],
   shares:['Compartilhamentos',byProduct('shares'),'name','shares'],
   brands:['Interesse por marca',positive(data.brands||[],'count'),'name','count'],
   sizes:['Interesse por tamanho',positive(data.sizes||[],'count'),'name','count'],
   sellers:['Contatos iniciados por vendedor',positive(data.sellers||[],'contacts'),'name','contacts'],
   collections:['Acessos aos catálogos',positive(data.collections||[],'views'),'title','views']};
  const tabs=[
   ['resumo','Resumo',['page_view','product_view','selection_add','whatsapp_contact'],['daily','viewed']],
   ['visitas','Visitas',['page_view','search','collection_view'],['daily','pages','collections']],
   ['produtos','Produtos',['product_view','favorite_add','selection_add','product_share'],['viewed','favorites','selections','shares']],
   ['interesse','Interesse',['search','favorite_add'],['brands','sizes']],
   ['contatos','Contatos',['whatsapp_contact','collection_view','product_share'],['sellers','collections','shares']]];
  const active=tabs.find(tab=>tab[0]===statsTab)||tabs[0];
  const cards='<dl class="metrics-summary stats-cards">'+active[2].map(key=>'<div><dt>'+events[key]+'</dt><dd class="metric-value">'+Number(totals[key]||0).toLocaleString('pt-BR')+'</dd></div>').join('')+'</dl>';
  const charts='<div class="management-charts stats-charts">'+active[3].map(key=>{const [title,items,label,value]=chartSections[key];return '<section class="management-chart"><h2>'+title+'</h2>'+chart(items,label,value)+'</section>';}).join('')+'</div>';
  const tabNav='<nav class="stats-tabs" role="tablist" aria-label="Categorias das estatísticas">'+tabs.map(([key,label])=>'<button type="button" role="tab" aria-selected="'+(key===active[0])+'" class="'+(key===active[0]?'active':'')+'" data-commercial-action="stats-tab" data-id="'+key+'">'+label+'</button>').join('')+'</nav>';
  const empty=(data.totals&&Object.values(data.totals).some(value=>Number(value)>0))?'':'<p class="form-help stats-note"><strong>Ainda não há registros neste período.</strong> As estatísticas só contam visitantes que aceitam os cookies estatísticos no aviso de privacidade do site; por isso os números tendem a ser menores que o total de visitas.</p>';
  return '<section class="management-page stats-page">'+heading(labels.estatisticas,'Acompanhe o interesse dos visitantes nos produtos e catálogos.')+tabNav+'<form id="commercial-stats" class="management-toolbar stats-toolbar"><label class="field">Período<select name="days">'+[7,30,90].map(days=>'<option value="'+days+'" '+(statsDays===days?'selected':'')+'>'+days+' dias</option>').join('')+'</select></label><button class="btn out" type="submit">Atualizar</button></form>'+empty+cards+charts+'<p class="audit-note">Cliques no WhatsApp indicam interesse, sem confirmar envio de mensagens, vendas ou faturamento. Os indicadores respeitam o consentimento e as preferências de privacidade dos visitantes; prévias administrativas não são contabilizadas e eventos brutos têm retenção limitada.</p></section>';
 }
 // ---- Carrossel da pagina inicial (Divulgacao) ----
 // Slides fixos/exclusivos vem de store_settings.home_carousel_slides;
 // anuncios vem de carousel_position (catalog_showcase). A lista unificada
 // abaixo e a ordem que o cliente ve; salvar grava os dois lados juntos.
 let carouselItems=[],carouselPreviewIndex=0,carouselDirty=false,carouselSearch='',pendingCarouselSlide=null;
 const carouselKindLabel={principal:'Slide principal (padrão)',redes:'Redes sociais (padrão)',exclusivo:'Slide exclusivo',produto:'Anúncio publicado'};
 const carouselDefaults=[
  {id:'principal',kind:'principal',active:true,after_products:0,eyebrow:'O conforto que você merece',title:'Sono de qualidade transforma o seu dia.',text:'Colchões que combinam tecnologia, conforto e durabilidade.',button_label:'Conhecer colchões',button_url:'#/catalogo',button2_label:'',button2_url:'',image_url:'',seconds:8,show_anniv:true},
  {id:'redes',kind:'redes',active:true,after_products:2,eyebrow:'Siga a Eletro Armin',title:'Novidades e ofertas toda semana.',text:'Acompanhe promoções, lançamentos e dicas da loja no Instagram e no Facebook.',button_label:'@eletroarmin',button_url:'https://www.instagram.com/eletroarmin/',button2_label:'Facebook',button2_url:'https://www.facebook.com/eletroarmin/',image_url:'',seconds:7,show_anniv:true}];
 function buildCarouselItems(fixedSlides){
  const fixed=(Array.isArray(fixedSlides)&&fixedSlides.length?fixedSlides:carouselDefaults)
   .filter(s=>s&&['principal','redes','exclusivo'].includes(s.kind))
   .map(s=>({key:'slide-'+s.id,kind:s.kind,slide:{...s}}));
  for(const def of carouselDefaults)if(!fixed.some(item=>item.kind===def.kind))fixed.push({key:'slide-'+def.id,kind:def.kind,slide:{...def}});
  const offers=publicProducts.filter(p=>Number.isInteger(p.carousel_position)&&p.carousel_position>=1)
   .sort((a,b)=>a.carousel_position-b.carousel_position)
   .map(p=>({key:'produto-'+p.id,kind:'produto',productId:p.id}));
  const items=[];
  for(let i=0;i<=offers.length;i++){
   for(const item of fixed)if(Math.min(offers.length,Math.max(0,Number(item.slide.after_products)||0))===i)items.push(item);
   if(i<offers.length)items.push(offers[i]);
  }
  return items;
 }
 const carouselProduct=item=>publicProducts.find(p=>p.id===item.productId);
 function carouselItemTitle(item){return item.kind==='produto'?(carouselProduct(item)?.name||'Anúncio'):item.slide.title;}
 function carouselItemImage(item){return item.kind==='produto'?(carouselProduct(item)?.img||'/fallback.svg'):(item.slide.image_url||'/home/hero.svg');}
 function carouselPreviewSlide(item){
  if(item.kind==='produto'){const p=carouselProduct(item);if(!p)return '<div class="hc-preview-copy"><h3>Anúncio não encontrado</h3></div>';
   const offer=Number(p.old)>Number(p.price)&&Number(p.price)>1;
   return '<div class="hc-preview-copy"><span class="hc-preview-eyebrow">'+(offer?'Oferta especial':'Destaque')+(p.brand?' · '+esc(p.brand):'')+'</span><h3>'+esc(p.name)+'</h3><span class="hc-preview-line"></span><p>'+esc(p.description||'')+'</p>'
    +(offer?'<span class="hc-preview-old">De '+productCurrency(p.old)+'</span>':'')
    +'<strong class="hc-preview-price">'+productCurrency(p.price)+'</strong>'
    +(Number(p.price)>1?'<span class="hc-preview-install">ou 10x de '+currency(Number(p.price)/10)+' sem juros</span>':'')
    +'<span class="hc-preview-btn">'+(offer?'Conhecer oferta':'Conhecer destaque')+' →</span>'
    +(!p.available?'<small class="hc-preview-warn">Sem estoque no momento: não aparece no site até repor.</small>':'')+'</div>'
    +'<div class="hc-preview-photo"><img src="'+esc(p.img||'/fallback.svg')+'" alt=""><span class="hc-preview-anniv"><strong>40</strong> anos<small>DESDE 1986</small></span></div>';}
  const s=item.slide;
  const btn=(label,url,alt)=>label&&url?'<span class="hc-preview-btn'+(alt?' alt':'')+'">'+esc(label)+'</span>':'';
  return '<div class="hc-preview-copy">'+(s.eyebrow?'<span class="hc-preview-eyebrow">'+esc(s.eyebrow)+'</span>':'')
   +'<h3>'+esc(s.title)+'</h3><span class="hc-preview-line"></span>'+(s.text?'<p>'+esc(s.text)+'</p>':'')
   +'<span class="hc-preview-actions">'+btn(s.button_label,s.button_url)+btn(s.button2_label,s.button2_url,true)+'</span></div>'
   +'<div class="hc-preview-photo"><img src="'+esc(s.image_url||'/home/hero.svg')+'" alt="">'
   +(s.show_anniv!==false?'<span class="hc-preview-anniv"><strong>40</strong> anos<small>DESDE 1986</small></span>':'')+'</div>';
 }
 function carouselPage(){
  const visible=carouselItems.filter(item=>item.kind==='produto'||item.slide.active!==false);
  if(carouselPreviewIndex>=visible.length)carouselPreviewIndex=Math.max(0,visible.length-1);
  const previewItem=visible[carouselPreviewIndex];
  const rowsHtml=carouselItems.map((item,index)=>{
   const hidden=item.kind!=='produto'&&item.slide.active===false;
   const sub=item.kind==='produto'?[carouselProduct(item)?.brand,carouselProduct(item)?.size,carouselProduct(item)?.available?productCurrency(carouselProduct(item)?.price):'Sem estoque'].filter(Boolean).join(' · ')
    :carouselKindLabel[item.kind]+(hidden?' · oculto no site':'');
   return '<article class="hc-row'+(hidden?' is-hidden':'')+'">'
    +'<button type="button" class="hc-row-main" data-commercial-action="hc-preview" data-id="'+esc(item.key)+'" aria-label="Ver na prévia: '+esc(carouselItemTitle(item))+'">'
    +'<img src="'+esc(carouselItemImage(item))+'" alt="" loading="lazy"><span><strong>'+(index+1)+'. '+esc(carouselItemTitle(item))+'</strong><small>'+esc(sub)+'</small></span></button>'
    +'<div class="hc-row-actions">'
    +button('↑','data-commercial-action="carousel-up" data-id="'+esc(item.key)+'" aria-label="Mover para cima" '+(index===0?'disabled':''))
    +button('↓','data-commercial-action="carousel-down" data-id="'+esc(item.key)+'" aria-label="Mover para baixo" '+(index===carouselItems.length-1?'disabled':''))
    +button('Editar','data-commercial-action="carousel-edit" data-id="'+esc(item.key)+'"')
    +(item.kind==='principal'||item.kind==='redes'
      ?button(hidden?'Mostrar':'Ocultar','data-commercial-action="carousel-toggle" data-id="'+esc(item.key)+'"')
      :button('Remover','data-commercial-action="carousel-remove" data-id="'+esc(item.key)+'"'))
    +'</div></article>';}).join('');
  return '<section class="management-page carousel-page">'
   +heading(labels.carrossel,'Slides que passam na página inicial da loja, na ordem abaixo. Toque em um slide da prévia para editar.',
     '<div class="hc-head-actions">'+button('+ Adicionar anúncio publicado','data-commercial-action="carousel-add-product"',true)
     +button('+ Criar slide exclusivo','data-commercial-action="carousel-new"')+'</div>')
   +'<div class="card hc-list-card"><div class="listheading"><h2>Ordem no carrossel</h2><small>'+visible.length+' slide(s) visível(is)'+(carouselDirty?' · alterações não salvas':'')+'</small></div>'
   +'<div class="hc-rows">'+rowsHtml+'</div>'
   +'<p class="form-help">Os slides padrão (principal e redes sociais) podem ser editados e ocultados, mas não excluídos. Anúncio removido aqui continua publicado na loja, só sai do carrossel.</p></div>'
   +'<div class="card hc-preview-card"><div class="listheading"><h2>Como está no site</h2><small>Toque no slide para editar</small></div>'
   +(previewItem?'<button type="button" class="hc-preview" data-commercial-action="carousel-edit" data-id="'+esc(previewItem.key)+'" aria-label="Editar slide: '+esc(carouselItemTitle(previewItem))+'">'+carouselPreviewSlide(previewItem)+'</button>'
     +'<div class="hc-preview-nav"><button type="button" class="btn out small" data-commercial-action="carousel-prev" aria-label="Slide anterior">‹ Anterior</button>'
     +'<span class="hc-preview-dots">'+visible.map((item,i)=>'<button type="button" data-commercial-action="carousel-dot" data-id="'+i+'" aria-label="Slide '+(i+1)+': '+esc(carouselItemTitle(item))+'" aria-current="'+(i===carouselPreviewIndex)+'"></button>').join('')+'</span>'
     +'<button type="button" class="btn out small" data-commercial-action="carousel-next" aria-label="Próximo slide">Próximo ›</button></div>'
     :'<p class="management-empty">Nenhum slide visível. Mostre um slide padrão ou adicione um anúncio.</p>')
   +'</div>'+pageError
   +'<div class="admin-dialog-actions hc-savebar">'
   +'<span class="hc-dirty" role="status">'+(carouselDirty?'Alterações não salvas':'Tudo salvo')+'</span>'
   +button('Cancelar','data-commercial-action="carousel-cancel" '+(carouselDirty?'':'disabled'))
   +'<button type="button" class="btn" data-commercial-action="carousel-save" '+(carouselDirty?'':'disabled')+'>Salvar carrossel</button></div>'
   +'</section>';
 }
 function markCarouselDirtyPreview(item){const visible=carouselItems.filter(row=>row.kind==='produto'||row.slide.active!==false);const index=visible.findIndex(row=>row.key===item.key);if(index>=0){carouselPreviewIndex=index;refreshCarousel();}}
 function refreshCarousel(){if(route==='carrossel')main.innerHTML=carouselPage();}
 function markCarouselDirty(previewKey){
  carouselDirty=true;
  const visible=carouselItems.filter(item=>item.kind==='produto'||item.slide.active!==false);
  const index=visible.findIndex(item=>item.key===previewKey);
  if(index>=0)carouselPreviewIndex=index;
  refreshCarousel();
 }
 function openCarouselProductPicker(){
  carouselSearch='';
  showDialog(dialogHead('Adicionar anúncio ao carrossel','Somente anúncios publicados na loja. Toque para adicionar no fim da lista.')
   +'<div class="form"><label class="field full">Buscar anúncio<input id="carousel-search" type="search" placeholder="Nome, marca, código ou tamanho"></label>'
   +'<div id="hc-picklist"></div>'+errorBox
   +'<div class="admin-dialog-actions">'+button('Fechar','data-close')+'</div></div>');
  renderCarouselPicker();
 }
 function renderCarouselPicker(){
  const target=dialog.querySelector('#hc-picklist');if(!target)return;
  const inCarousel=new Set(carouselItems.filter(i=>i.kind==='produto').map(i=>i.productId));
  const term=carouselSearch.toLocaleLowerCase('pt-BR');
  const visible=publicProducts.filter(p=>!inCarousel.has(p.id)
   &&[p.name,p.brand,p.sku,p.size].join(' ').toLocaleLowerCase('pt-BR').includes(term)).slice(0,60);
  target.innerHTML='<div class="collection-picklist hc-picklist">'
   +(visible.map(p=>'<button type="button" class="hc-choice" data-commercial-action="carousel-pick" data-id="'+esc(p.id)+'">'
     +'<img src="'+esc(p.img||'/fallback.svg')+'" alt="" loading="lazy"><span><strong>'+esc(p.name)+'</strong><small>'
     +esc([p.brand,p.size,p.sku?'Código '+p.sku:''].filter(Boolean).join(' · '))+' · '
     +(p.available?productCurrency(p.price):'Sem estoque')+'</small></span><span class="hc-choice-add">Adicionar</span></button>').join('')
     ||'<p class="management-empty">Nenhum anúncio publicado fora do carrossel com essa busca.</p>')+'</div>';
 }
 function openCarouselSlideEditor(item,isNew=false){
  const s=item.slide;
  const destinations=[['#/catalogo','Catálogo de colchões'],['#/catalogo?oferta=1','Ofertas'],['#/catalogo?cat=Camas%20Box','Camas box'],
   ['https://www.instagram.com/eletroarmin/','Instagram da loja'],['https://www.facebook.com/eletroarmin/','Facebook da loja'],
   ['https://wa.me/5551993458009','WhatsApp da loja']];
  const destOptions=value=>'<option value="">Sem botão</option>'+destinations.map(([url,label])=>'<option value="'+esc(url)+'" '+(value===url?'selected':'')+'>'+esc(label)+'</option>').join('')
   +(value&&!destinations.some(([url])=>url===value)?'<option value="'+esc(value)+'" selected>Destino atual</option>':'');
  const photoOptions='<option value="">Foto padrão da loja</option>'+publicProducts.filter(p=>p.img).slice(0,94)
   .map(p=>'<option value="'+esc(p.img)+'" '+(s.image_url===p.img?'selected':'')+'>Foto: '+esc(p.name)+'</option>').join('')
   +(s.image_url&&!publicProducts.some(p=>p.img===s.image_url)?'<option value="'+esc(s.image_url)+'" selected>Foto atual</option>':'');
  showDialog(dialogHead(isNew?'Criar slide exclusivo':'Editar '+(item.kind==='exclusivo'?'slide exclusivo':carouselKindLabel[item.kind].toLocaleLowerCase('pt-BR')),isNew?'Os textos em cinza são só exemplos: toque no campo e escreva o que vai aparecer no carrossel.':'O texto aparece no carrossel da página inicial do jeito que está aqui.')
   +'<form id="commercial-carousel-slide" class="form" data-key="'+esc(item.key)+'">'
   +formSection('Texto do slide',
     field('eyebrow','Chamada pequena (acima do título)',s.eyebrow,'text','maxlength="60" placeholder="Ex.: Novidade na Eletro Armin"')
     +field('title','Título',s.title,'text','required maxlength="120" placeholder="Ex.: Ofertas de Natal na loja"')
     +area('text','Texto abaixo do título',s.text,300,'placeholder="Ex.: Escreva aqui o que o cliente precisa saber."'))
   +formSection('Botões e foto',
     field('button_label','Texto do botão',s.button_label,'text','maxlength="40" placeholder="Ex.: Ver colchões"')
     +'<label class="field">Destino do botão<select name="button_url">'+destOptions(s.button_url)+'</select></label>'
     +field('button2_label','Texto do segundo botão (opcional)',s.button2_label,'text','maxlength="40" placeholder="Ex.: Falar no WhatsApp"')
     +'<label class="field">Destino do segundo botão<select name="button2_url">'+destOptions(s.button2_url)+'</select></label>'
     +'<div class="field full hc-photo-field"><span>Foto do slide</span>'
     +'<img class="hc-photo-preview" data-carousel-photo-preview src="'+esc(s.image_url||'/home/hero.svg')+'" alt="Foto atual do slide">'
     +'<label class="upload hc-photo-upload">Subir foto personalizada<input type="file" data-carousel-photo-upload accept="image/png,image/jpeg,image/webp"><small>JPEG, PNG ou WebP · até 8 MiB. A foto enviada passa a ser a foto deste slide.</small></label>'
     +'<small class="form-help" data-carousel-photo-status role="status"></small></div>'
     +'<label class="field full">Ou usar foto de um anúncio<select name="image_url">'+photoOptions+'</select></label>'
     +field('image_url_custom','Ou endereço de outra foto (opcional)','','url','maxlength="500" placeholder="https://…"'))
   +formSection('Exibição',
     field('seconds','Tempo na tela (segundos)',s.seconds??7,'number','min="3" max="20" step="1" required')
     +check('active','Slide visível no site',s.active!==false)
     +check('show_anniv','Mostrar selo “40 anos” sobre a foto',s.show_anniv!==false))
   +errorBox+'<div class="admin-dialog-actions">'+button('Cancelar','data-close')
   +'<button class="btn" type="submit">Aplicar no carrossel</button></div></form>');
 }
 function openCarouselProductEditor(item){
  const p=carouselProduct(item);if(!p)return;
  showDialog(dialogHead('Anúncio no carrossel',p.name)
   +'<div class="form"><div class="hc-preview hc-preview-static">'+carouselPreviewSlide(item)+'</div>'
   +'<p class="form-help">Preço, foto e descrição vêm do anúncio publicado. Para mudar, edite o anúncio; para tirar do carrossel, remova aqui (o anúncio continua na loja).</p>'
   +errorBox+'<div class="admin-dialog-actions">'+button('Fechar','data-close')
   +button('Remover do carrossel','data-commercial-action="carousel-remove" data-id="'+esc(item.key)+'"')
   +'<a class="btn" href="#/editar/'+esc(p.id)+'">Editar anúncio</a></div></div>');
 }
 async function saveCarousel(){
  const slides=[];let productsBefore=0;const productIds=[];
  for(const item of carouselItems){
   if(item.kind==='produto'){productIds.push(item.productId);productsBefore++;}
   else slides.push({...item.slide,after_products:productsBefore});
  }
  await backend.saveHomeCarousel(slides,productIds);
  carouselDirty=false;
 }
 async function render(next){
  route=next;const serial=++request,userId=getIdentity()?.id;
  if(adminRoutes.has(route)&&!isAdmin()){main.innerHTML='<section class="card"><h1>Acesso restrito</h1><p>Esta seção é exclusiva dos administradores.</p></section>';return;}
  if(!['marcas','categorias'].includes(route)){main.innerHTML=panelSkeleton(route,'Carregando '+labels[route]+'…');main.setAttribute?.('aria-busy','true');}
  try{
   let html='';
   if(route==='marcas'||route==='categorias')html=taxonomyPage(route);
   if(route==='familias'){groups=await backend.loadGroups();html=familyPage();}
   if(route==='carrossel'){const [fixed,products]=await Promise.all([backend.loadHomeCarousel(),backend.loadPublicProducts()]);publicProducts=products;carouselItems=buildCarouselItems(fixed);carouselPreviewIndex=0;carouselDirty=false;html=carouselPage();}
   if(route==='colecoes'){[rows,publicProducts]=await Promise.all([backend.loadCollections(),backend.loadPublicProducts()]);html=collectionPage();}
   if(route==='entregas'){regions=await backend.loadDeliveryRegions();html=deliveryPage();}
   if(route==='configuracoes'||route==='vitrine'){const sub=location.hash.split('/')[2];settingsSection=route==='vitrine'||sub==='tv'?'tv':(settingsSections.some(([key])=>key===sub)?sub:'loja');settings=await backend.loadStoreSettings();if(settingsSection==='tv'){publicProducts=await backend.loadPublicProducts();const ids=new Set(tvProducts().map(p=>p.id));tvOrdered=(Array.isArray(settings.tv_product_ids)?settings.tv_product_ids:[]).filter(id=>ids.has(id));tvSearch='';tvMessages=normalizeTvMessages(settings.tv_messages);if(!tvMessages.length&&!Array.isArray(settings.tv_messages))tvMessages=normalizeTvMessages(tvMessageDefaults);}html=settingsPage();}
   if(route==='avaliacoes'){feedbackRows=await backend.loadFeedback();document.dispatchEvent(new CustomEvent('armin:feedback-changed',{detail:{seen:true}}));html=feedbackPage();}
   if(route==='estatisticas'){if(!statsData)statsData=await backend.loadStatistics(statsDays);html=statsPage(statsData);}
   if(serial===request&&current()&&getIdentity()?.id===userId)main.innerHTML=html;
  }catch(error){if(serial===request&&current())main.innerHTML=heading(labels[route],'')+'<div class="admin-error" role="alert">'+esc(error.message)+'</div>'+button('Tentar novamente','data-commercial-action="retry"');}
 }
 async function openShare(id){
  try{const products=await backend.loadPublicProducts();shareProduct=products.find(p=>p.id===id);if(!shareProduct)throw new Error('Este anúncio não está publicado na loja.');const data=productShareData(shareProduct);
   showDialog(dialogHead('Compartilhar produto',data.text)+'<div class="commercial-actions">'+(navigator.share?button('Compartilhar','data-commercial-action="native-share"',true):'')+'<a class="btn out" href="https://wa.me/?text='+encodeURIComponent(data.text+'\n'+data.url)+'" target="_blank" rel="noopener">WhatsApp</a>'+button('Copiar link','data-commercial-action="copy-product"')+(navigator.canShare?button('Compartilhar fotografia','data-commercial-action="photo-share"'):'')+'</div><label class="field">Link direto<input readonly value="'+esc(data.url)+'" aria-label="Link direto do produto"></label><p>A imagem na prévia depende do suporte do aplicativo utilizado.</p>'+errorBox);
  }catch(error){notify(error.message,true);}
 }
 async function collectionShare(item){
  const url=new URL('/#/colecao/'+item.public_token,'https://www.eletroarmincolchoes.com.br').href;
  showDialog(dialogHead('Compartilhar catálogo',item.title)+'<label class="field">Link do catálogo<input readonly value="'+esc(url)+'" id="collection-share-link"></label><div class="commercial-actions"><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent(item.title+'\n'+url)+'">Compartilhar pelo WhatsApp</a>'+button('Copiar link','data-commercial-action="copy-collection"')+'</div>'+errorBox);
 }
 async function copyLink(value){try{await navigator.clipboard.writeText(value);notify('Link copiado.');}catch{notify('Selecione o campo do link e copie pelo navegador.');dialog.querySelector('input[readonly]')?.select();}}
 document.addEventListener('submit',event=>{
  const form=event.target;if(!form.id?.startsWith('commercial-'))return;event.preventDefault();if(!getIdentity()||getBusy()||!form.reportValidity())return;
  if(form.id==='commercial-filters'){const data=formData(form);filters[route]={query:String(data.query||''),status:String(data.status||'all')};refreshList();return;}
  if(form.id==='commercial-stats'){statsDays=Number(form.elements.days.value);statsData=null;void render(route);return;}
  if(form.id==='commercial-confirm'){const pending=pendingConfirm;if(!pending)return;void operation(async active=>{await pending.task();if(!active())return;pendingConfirm=null;dialog.close();await pending.success();},'#commercialerror');return;}
  if(form.id==='commercial-settings'&&['temas','condicoes'].includes(form.dataset?.settingsSection)){
   const data={...settings,...formData(form)},section=form.dataset?.settingsSection;
   openConfirm({title:section==='temas'?'Aplicar tema em todo o site?':'Salvar condições comerciais?',description:section==='temas'?'O tema escolhido vale para todo o site assim que salvar.':'As condições comerciais são exibidas para os clientes em todo o site.',actionLabel:'Salvar e aplicar',danger:false,run:()=>backend.saveStoreSettings(data),success:async()=>{await render(route);notify('Configurações salvas.');}});
   return;
  }
  // operation() disables controls before running its task; snapshot successful
  // controls and explicit checkbox values while the form is still enabled.
  const data=formData(form);
  for(const name of ['active','confirmed'])if(form.elements[name]?.type==='checkbox')data[name]=form.elements[name].checked;
  if(form.id==='commercial-carousel-slide'){
   const existing=carouselItems.find(row=>row.key===form.dataset.key);
   const item=existing||pendingCarouselSlide;if(!item||item.key!==form.dataset.key)return;
   if(String(data.button_label||'').trim()&&!String(data.button_url||'')){notify('Escolha o destino do botão ou apague o texto dele.',true);form.elements.button_url.focus();return;}
   if(String(data.button2_label||'').trim()&&!String(data.button2_url||'')){notify('Escolha o destino do segundo botão ou apague o texto dele.',true);form.elements.button2_url.focus();return;}
   item.slide={...item.slide,eyebrow:String(data.eyebrow||'').trim(),title:String(data.title||'').trim(),
    text:String(data.text||'').trim(),button_label:String(data.button_label||'').trim(),button_url:String(data.button_url||''),
    button2_label:String(data.button2_label||'').trim(),button2_url:String(data.button2_url||''),
    image_url:String(data.image_url_custom||'').trim()||String(data.image_url||''),
    seconds:Math.min(20,Math.max(3,Number(data.seconds)||7)),
    active:form.elements.active.checked,show_anniv:form.elements.show_anniv.checked};
   if(!existing){carouselItems.push(item);pendingCarouselSlide=null;}
   dialog.close();markCarouselDirty(item.key);notify(existing?'Slide atualizado na prévia. Salve o carrossel para publicar.':'Slide criado na prévia. Salve o carrossel para publicar.');return;
  }
  void operation(async active=>{
   if(form.id==='commercial-taxonomy'){if(editing.id)data.id=editing.id;await backend[editing.kind==='marcas'?'saveBrand':'saveCategory'](data);if(!active())return;await reload();dialog.close();await render(route);notify('Cadastro atualizado.');}
   if(form.id==='commercial-group'){if(editing.id)data.id=editing.id;const id=await backend.saveGroup(data);if(!active())return;await reload();dialog.close();if(editing.fromEditor)onGroupSaved(id);else await render(route);notify('Família salva.');}
   if(form.id==='commercial-collection'){if(editing.id)data.id=editing.id;const id=await backend.saveCollection(data,ordered);if(!active())return;dialog.close();onCollectionsRoute();await render('colecoes');const item=rows.find(row=>row.id===id);if(item)await collectionShare(item);notify('Catálogo salvo.');}
   if(form.id==='commercial-region'){if(editing.id)data.id=editing.id;for(const key of ['urban_price','rural_price'])data[key]=parseMoney(data[key]);await backend.saveDeliveryRegion(data);if(!active())return;dialog.close();await render(route);notify('Região atualizada.');}
   if(form.id==='commercial-settings'){if(form.dataset?.settingsSection==='tv'){data.tv_product_ids=[...tvOrdered];data.tv_messages=normalizeTvMessages(syncTvMessages());}await backend.saveStoreSettings({...settings,...data});if(!active())return;await render(route);notify('Configurações salvas.');}
  },form.closest('dialog')?'#commercialerror':'#commercialpageerror');
 });
 window.addEventListener('message',event=>{if(event.origin===location.origin&&event.data?.type==='armin-tv-preview-ready')sendTvPreview();});
 document.addEventListener('input',event=>{if(!getIdentity()||getBusy())return;if(event.target.dataset?.managementSearch!==undefined){state().query=event.target.value;refreshList();}if(event.target.id==='collection-search'){search=event.target.value;renderCollectionChoice();}if(event.target.id==='carousel-search'){carouselSearch=event.target.value;renderCarouselPicker();}if(event.target.id==='tv-search'){tvSearch=event.target.value;refreshTv();}if(['tv_seconds','tv_message_seconds','tv_message_every'].includes(event.target.name)||event.target.dataset?.tvMessageField!==undefined)sendTvPreview();});
 document.addEventListener('change',event=>{
  if(!getIdentity()||getBusy())return;
  if(['theme','theme_background','theme_celebration'].includes(event.target.name)&&event.target.form?.id==='commercial-settings'){const form=event.target.form,field=form.querySelector('[data-theme-background-field]');if(field)field.hidden=form.elements.theme.value!=='azul-posts';const preview=form.querySelector('[data-theme-preview]');if(preview){preview.dataset.theme=form.elements.theme.value;preview.dataset.bg=form.elements.theme_background.value;preview.dataset.celebration=form.elements.theme_celebration.value;}return;}
  if(event.target.dataset?.managementStatus!==undefined){state().status=event.target.value;refreshList();return;}
  if(event.target.name==='active'&&event.target.form?.id==='commercial-collection'){const input=event.target.form.elements.expires_at;if(event.target.checked)input.min=collectionDateLimits().min;else input.removeAttribute('min');return;}
  if(['tv_mode','tv_theme','tv_celebration','tv_seconds','tv_message_seconds','tv_message_every'].includes(event.target.name)||event.target.dataset?.tvMessageField!==undefined&&event.target.form?.id==='commercial-settings'){if(event.target.name==='tv_mode'){const picker=event.target.form.querySelector('[data-tv-picker]');if(picker)picker.hidden=event.target.value!=='selecionados';}sendTvPreview();return;}
  const tvId=event.target.dataset?.tvProduct;
  if(tvId){if(event.target.checked){if(!tvOrdered.includes(tvId))tvOrdered.push(tvId);}else tvOrdered=tvOrdered.filter(value=>value!==tvId);refreshTv();return;}
  if(event.target.dataset?.carouselPhotoUpload!==undefined){
   const file=event.target.files?.[0];if(!file)return;
   const form=event.target.form,status=form?.querySelector('[data-carousel-photo-status]'),preview=form?.querySelector('[data-carousel-photo-preview]'),submit=form?.querySelector('[type="submit"]');
   if(status)status.textContent='Enviando foto…';if(submit)submit.disabled=true;
   void backend.uploadCarouselImage(file).then(url=>{
    const select=form.elements.image_url;let option=[...select.options].find(o=>o.value===url);
    if(!option){option=new Option('Foto personalizada enviada',url);select.append(option);}
    select.value=url;form.elements.image_url_custom.value='';
    if(preview)preview.src=url;
    if(status)status.textContent='Foto enviada. Toque em “Aplicar no carrossel” e depois salve o carrossel.';
   }).catch(error=>{if(status)status.textContent='';notify(error.message||'Não foi possível enviar a foto.',true);})
    .finally(()=>{if(submit)submit.disabled=false;event.target.value='';});
   return;
  }
  if(event.target.name==='image_url'&&event.target.form?.id==='commercial-carousel-slide'){
   const preview=event.target.form.querySelector('[data-carousel-photo-preview]');
   if(preview)preview.src=event.target.value||'/home/hero.svg';return;
  }
  const id=event.target.dataset?.collectionProduct;if(!id)return;if(event.target.checked&&ordered.length>=30){event.target.checked=false;notify('O catálogo pode ter até 30 produtos.');return;}collectionSelection.toggle(id,event.target.checked);const selected=new Set(collectionSelection.snapshot().ids);ordered=ordered.filter(id=>selected.has(id));for(const next of selected)if(!ordered.includes(next))ordered.push(next);renderCollectionChoice();
 });
 document.addEventListener('click',event=>{
  const b=event.target.closest('[data-commercial-action]');if(!b||b.disabled||!getIdentity()||getBusy())return;const action=b.dataset.commercialAction,id=b.dataset.id;

  if(action==='feedback-filter'){feedbackFilter=id;main.innerHTML=feedbackPage();return;}
  if(action==='feedback-reload'){void render('avaliacoes');return;}
  if(action==='feedback-publish'){
   const published=b.dataset.published==='true';
   void operation(async active=>{await backend.setFeedbackPublished(id,published);if(!active())return;feedbackRows=await backend.loadFeedback();document.dispatchEvent(new CustomEvent('armin:feedback-changed'));main.innerHTML=feedbackPage();notify(published?'Avaliação publicada no site.':'Avaliação retirada do site. Ela continua aqui para a equipe.');},'#commercialpageerror');
   return;
  }
  if(action==='feedback-status'||action==='feedback-assign'){
   const status=action==='feedback-assign'?'vista':b.dataset.status;
   void operation(async active=>{await backend.updateFeedback(id,status,action==='feedback-assign');if(!active())return;feedbackRows=await backend.loadFeedback();document.dispatchEvent(new CustomEvent('armin:feedback-changed'));main.innerHTML=feedbackPage();notify(action==='feedback-assign'?'Retorno assumido por você.':status==='resolvida'?'Avaliação resolvida. Obrigado por cuidar do cliente.':'Avaliação marcada como vista.');},'#commercialpageerror');
   return;
  }
  if(action==='filters-toggle'){const panel=main.querySelector('#commercial-filters-advanced');if(panel){const open=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',String(open));panel.hidden=!open;panel.inert=!open;}return;}
  if(action==='settings-edit'||action==='settings-cancel'){
   const form=main.querySelector('#commercial-settings');if(!form)return;
   if(action==='settings-cancel'){void render(route);return;}
   form.querySelector('[data-settings-fields]').disabled=false;
   form.querySelector('[data-settings-lock-note]').textContent='Editando esta seção. Salve para aplicar ou cancele para descartar.';
   b.hidden=true;form.querySelector('[data-commercial-action="settings-cancel"]').hidden=false;form.querySelector('[data-settings-save]').hidden=false;
   return;
  }
  if(action==='filters-reset'){filters[route]={query:'',status:'all'};const form=main.querySelector('#commercial-filters');if(form){form.elements.query.value='';if(form.elements.status)form.elements.status.value='all';}refreshList();return;}
  if(action==='stats-tab'){statsTab=id;if(statsData&&route==='estatisticas')main.innerHTML=statsPage(statsData);return;}
  if(action==='retry'){statsData=null;void render(route);return;}
  if(action==='taxonomy-new'||action==='taxonomy-edit'){openTaxonomy(b.dataset.kind||route,id);return;}
  if(action==='taxonomy-delete'){const item=(route==='marcas'?getBrands():getCategories()).find(row=>String(row.id)===String(id));const linked=item?linkedCount(route,item):0;openConfirm({title:'Excluir '+(route==='marcas'?'marca':'categoria'),description:'Excluir "'+(item?.name||'este cadastro')+'"? '+(linked?linked+' anúncio(s) vinculado(s) impedem a exclusão: altere e publique esses anúncios antes.':'Nenhum anúncio está vinculado. Esta ação não pode ser desfeita.'),actionLabel:'Excluir',run:()=>backend[route==='marcas'?'deleteBrand':'deleteCategory'](id),success:async()=>{await reload();await render(route);notify('Cadastro excluído.');}});return;}
  if(action==='group-delete'){const item=groups.find(row=>row.id===id);const linked=item?linkedCount('familias',item):0;openConfirm({title:'Excluir família',description:'Excluir a família "'+(item?.name||'')+'"? '+(linked?linked+' anúncio(s) vinculado(s) impedem a exclusão: desvincule e publique esses anúncios antes.':'Nenhum anúncio está vinculado. Esta ação não pode ser desfeita.'),actionLabel:'Excluir família',run:()=>backend.deleteGroup(id),success:async()=>{await reload();await render('familias');notify('Família excluída.');}});return;}
  if(action==='collection-delete'){const item=rows.find(row=>row.id===id);openConfirm({title:'Excluir catálogo',description:'Excluir o catálogo "'+(item?.title||'')+'"? O link deixará de abrir e os produtos vinculados serão desvinculados. Esta ação não pode ser desfeita.',actionLabel:'Excluir catálogo',run:()=>backend.deleteCollection(id),success:async()=>{await render('colecoes');notify('Catálogo excluído.');}});return;}
  if(action==='region-delete'){const item=regions.find(row=>row.id===id);openConfirm({title:'Excluir cidade',description:'Excluir o atendimento de "'+(item?.municipality||'')+'"? A cidade sairá das opções de entrega. Esta ação não pode ser desfeita.',actionLabel:'Excluir cidade',run:()=>backend.deleteDeliveryRegion(id),success:async()=>{await render('entregas');notify('Cidade excluída.');}});return;}
  if(action==='group-new'||action==='group-edit'){openGroup(id);return;}
  if(action==='collection-new'||action==='collection-edit'){openCollection(id);return;}
  if(action==='collection-share'){const item=rows.find(row=>row.id===id);if(item)void collectionShare(item);return;}
  if(action==='collection-deactivate'){
   const item=rows.find(row=>row.id===id&&row.active);if(!item)return;
   openConfirm({title:'Desativar catálogo',description:'Desativar o catálogo "'+item.title+'"? O link deixará de abrir. O histórico e os produtos vinculados serão preservados.',actionLabel:'Desativar catálogo',run:()=>backend.deactivateCollection(id),success:async()=>{await render('colecoes');notify('Catálogo desativado. O histórico e os produtos vinculados foram preservados.');}});return;
  }
  if(action==='collection-up'||action==='collection-down'){const i=ordered.indexOf(id),j=i+(action==='collection-up'?-1:1);if(i>=0&&j>=0&&j<ordered.length)[ordered[i],ordered[j]]=[ordered[j],ordered[i]];renderCollectionChoice();return;}
  if(action==='tv-up'||action==='tv-down'){const i=tvOrdered.indexOf(id),j=i+(action==='tv-up'?-1:1);if(i>=0&&j>=0&&j<tvOrdered.length)[tvOrdered[i],tvOrdered[j]]=[tvOrdered[j],tvOrdered[i]];refreshTv();return;}
  if(action==='tv-remove'){tvOrdered=tvOrdered.filter(value=>value!==id);refreshTv();return;}
  if(action==='tv-messages-toggle'){syncTvMessages();tvMessagesExpanded=!tvMessagesExpanded;refreshTvMessages();return;}
  if(action==='tv-message-new'){syncTvMessages();tvMessagesExpanded=true;if(tvMessages.length>=30){notify('A TV aceita até 30 frases.');return;}tvMessages.push({eyebrow:'',title:'',support:'',active:true,celebration:'sempre'});refreshTvMessages();main.querySelectorAll('[data-tv-message-field="title"]')[tvMessages.length-1]?.focus();return;}
  if(action==='tv-message-delete'){syncTvMessages();tvMessages.splice(Number(id),1);refreshTvMessages();return;}
  if(action.startsWith('carousel-')){
   const index=carouselItems.findIndex(item=>item.key===id),item=carouselItems[index];
   if(action==='carousel-add-product'){openCarouselProductPicker();return;}
   if(action==='carousel-pick'){carouselItems.push({key:'produto-'+id,kind:'produto',productId:id});dialog.close();markCarouselDirty('produto-'+id);notify('Anúncio adicionado ao fim do carrossel. Salve para publicar.');return;}
   if(action==='carousel-new'){const slide={id:'exclusivo-'+Date.now().toString(36),kind:'exclusivo',active:true,after_products:0,eyebrow:'',title:'',text:'',button_label:'',button_url:'',button2_label:'',button2_url:'',image_url:'',seconds:7,show_anniv:true};pendingCarouselSlide={key:'slide-'+slide.id,kind:'exclusivo',slide};openCarouselSlideEditor(pendingCarouselSlide,true);return;}
   if(action==='hc-preview'&&item){markCarouselDirtyPreview(item);return;}
   if(action==='carousel-prev'||action==='carousel-next'||action==='carousel-dot'){
    const visible=carouselItems.filter(row=>row.kind==='produto'||row.slide.active!==false);
    carouselPreviewIndex=action==='carousel-dot'?Number(id):(carouselPreviewIndex+(action==='carousel-next'?1:-1)+visible.length)%Math.max(1,visible.length);
    refreshCarousel();return;}
   if(action==='carousel-up'||action==='carousel-down'){const j=index+(action==='carousel-up'?-1:1);if(index>=0&&j>=0&&j<carouselItems.length){[carouselItems[index],carouselItems[j]]=[carouselItems[j],carouselItems[index]];markCarouselDirty(id);}return;}
   if(action==='carousel-toggle'&&item){item.slide.active=item.slide.active===false;markCarouselDirty(id);return;}
   if(action==='carousel-remove'&&item){carouselItems.splice(index,1);dialog.close();markCarouselDirty(carouselItems[Math.min(index,carouselItems.length-1)]?.key);notify('Removido do carrossel. Salve para publicar.');return;}
   if(action==='carousel-edit'&&item){if(item.kind==='produto')openCarouselProductEditor(item);else openCarouselSlideEditor(item);return;}
   if(action==='carousel-cancel'){void render('carrossel');return;}
   if(action==='carousel-save'){void operation(async active=>{await saveCarousel();if(!active())return;await reload();refreshCarousel();notify('Carrossel publicado na página inicial.');},'#commercialpageerror');return;}
   return;
  }
  if(action==='collection-remove'){ordered=ordered.filter(value=>value!==id);collectionSelection.toggle(id,false);renderCollectionChoice();return;}
  if(action==='region-new'||action==='region-edit'){openRegion(id);return;}
  if(action==='copy-collection'){void copyLink(dialog.querySelector('#collection-share-link').value);return;}
  if(action==='copy-product'&&shareProduct){void copyLink(productShareData(shareProduct).url);return;}
  if(action==='native-share'&&shareProduct){void navigator.share(productShareData(shareProduct)).catch(error=>{if(error.name!=='AbortError')notify('Não foi possível compartilhar. Use o link ou o WhatsApp.');});return;}
  if(action==='photo-share'&&shareProduct){void shareProductPhoto(shareProduct,productShareData(shareProduct)).catch(error=>{if(error.name!=='AbortError')notify(error.message,true);});}
 });
 return {handles:next=>Object.hasOwn(labels,next),render,openGroup,openShare,async createFromSelection(ids){[rows,publicProducts]=await Promise.all([backend.loadCollections(),backend.loadPublicProducts()]);openCollection(null,ids);},clear(){request++;pendingConfirm=null;route='';rows=[];regions=[];groups=[];publicProducts=[];settings={};ordered=[];feedbackRows=[];feedbackFilter='all';carouselItems=[];carouselDirty=false;pendingCarouselSlide=null;shareProduct=null;for(const key of Object.keys(filters))delete filters[key];}};
}
