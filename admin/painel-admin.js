import {navigationMarkup,activeNavigationRoute,navigationGroups} from './workspace-ui.js';
import { createAdminBackend } from './backend.js';
import {createCommercialController} from './commercial.js';
import {formatPhoneInput} from '../scripts/whatsapp-order.mjs';
import {parseMoney,formatMoneyInput} from './money.js';
import {toProductPayload,previewProductRow,hasUnpublishedChanges} from './product-model.js';
import {createAuditController} from './audit.js';
import { createPageSelection } from './selection.js';
import {listingSection,matchesListingSection,listingLabels,listingActions,actionLabels,matchesProductSearch} from './listing-state.js';
import { createNavigationMemory, restoreNavigationPosition } from './navigation.js';
import {createEditorSectionMemory,revealEditorControl,validateEditorForm,jumpToEditorSection} from './editor-state.js';
import {installPanelAccessibility} from './interactions.js';
import {panelSkeleton,skeletonTeam} from './skeletons.js';

const $ = selector => document.querySelector(selector);
const main = $('#main');
const dialog = $('#preview');
const panelA11y=installPanelAccessibility();
const sizes = window.ARMIN_CATALOG?.sizes || {};
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = value => Number.isFinite(Number(value))&&Number(value)>1?Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }):'Consultar preço';
const norm = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const clone = value => structuredClone(value);
document.addEventListener('input',event=>{
 const input=event.target;if(!input.matches('input[name="phone"]'))return;
 const position=input.selectionStart??input.value.length,digitCount=input.value.slice(0,position).replace(/\D/g,'').length,atEnd=position===input.value.length;
 input.value=formatPhoneInput(input.value);
 let cursor=input.value.length;if(!atEnd){let seen=0;for(let i=0;i<input.value.length;i++){if(/\d/.test(input.value[i]))seen++;if(seen===digitCount){cursor=i+1;break;}}}
 input.setSelectionRange(cursor,cursor);
});
const selection = createPageSelection();
let backend,audit,commercial;
let editorBaseline='',pendingPublication=null,sessionSync=false;
let identity = null;
let products = [];
let brands = [];
let categories = [];
let groups = [];
let current = null;
let route = 'inicio';
let page = 1;
let query = '';
let brand = '';
let status = '';
let selectedStat = 'all';
let photoIndex = 0;
let timer;
let mutationBusy = false;
let authBusy = false;
let dataReady = false;
let loadError = null;
let epoch = 0;
let pendingDelete = [];
let selecting=false,pendingTransition=null,undoTransition=null,pendingConfirmAction=null,stockSort='stock-asc',lastListRoute='';
let identityRefresh = false;
let teamMembers = [];
let visibleHash='',stopRestore=()=>{};
let approvedEditorHash='';
let newEditorId='';
let pendingEditorExit=null,editorExitReturnFocus=null;
try{history.scrollRestoration='manual';}catch{}
const listRoutes=new Set(['inicio','anuncios','estoque','rascunhos','pausados','sem-estoque','excluidos']);
const routeSections={anuncios:'announced-all',rascunhos:'draft',pausados:'paused','sem-estoque':'zero',excluidos:'deleted'};
const currentSection=()=>routeSections[route]||selectedStat;
const navigation=()=>createNavigationMemory(sessionStorage,'staff-'+identity.id);
const editorSections=()=>createEditorSectionMemory(sessionStorage,identity.id);
function editorHasChanges(){
 if(!current||!canManageProducts()||!editorBaseline)return false;
 if($('#editorform'))syncForm();
 return JSON.stringify(current)!==editorBaseline;
}
function openEditorExitDialog(exit){
 pendingEditorExit=exit;
 editorExitReturnFocus=document.activeElement;
 showDialog(dialogHead(exit?.signOut?'Sair da conta?':'Sair da edição?')+'<form id="editorexitform" class="form"><p>Este anúncio tem alterações não salvas. Salve para manter as alterações ou saia sem salvar para descartá-las.</p>'+errorBox('editorexiterror')+'<div class="admin-dialog-actions editor-exit-actions"><button class="btn" type="button" data-editor-exit-save>Salvar e sair</button><button class="btn admin-danger" type="button" data-editor-exit-discard>Sair sem salvar</button><button class="btn out" type="button" data-editor-exit-cancel>Cancelar</button></div></form>');
}
function confirmEditorNavigation(targetHash){
 if(!editorHasChanges())return true;
 openEditorExitDialog({targetHash});
 return false;
}
async function completeEditorExit(exit){
 pendingEditorExit=null;editorExitReturnFocus=null;
 if(exit?.duplicateId){openDuplicate(exit.duplicateId);return;}
 if(dialog.open)dialog.close();
 if(exit?.signOut){await signOut(true);return;}
 const targetHash=exit?.targetHash||'#/anuncios';
 approvedEditorHash=targetHash;
 if(location.hash===targetHash)render();else location.hash=targetHash;
}
function cancelEditorExit(){
 const returnFocus=editorExitReturnFocus;
 pendingEditorExit=null;editorExitReturnFocus=null;
 if(dialog.open)dialog.close();
 returnFocus?.focus?.({preventScroll:true});
}
function discardEditorExit(){
 const exit=pendingEditorExit;if(!exit)return;
 if(current&&current.id===newEditorId)newEditorId='';
 if(exit.duplicateId&&current){current=find(current.id)||current;renderEditor();}
 void completeEditorExit(exit);
}
async function saveEditorAndExit(button){
 const exit=pendingEditorExit;if(!exit||mutationBusy)return;
 const form=$('#editorform');if(!form)return;
 syncForm();
 if(!validateEditorForm(form)){pendingEditorExit=null;if(dialog.open)dialog.close();validateEditorForm(form);return;}
 clearError('#editorexiterror');
 const wasAnnounced=current.listingState==='announced';
 const label=button?.textContent;
 if(button)button.textContent='Salvando…';
 let saved=false;
 await operation(async isActive=>{saved=Boolean(await persistCurrent(isActive));},'#editorexiterror');
 if(!saved){if(button?.isConnected&&label)button.textContent=label;return;}
 notify(wasAnnounced?'Anúncio salvo e loja atualizada.':'Rascunho salvo.');
 await completeEditorExit(exit);
}
function rememberPage(){if(!identity||!visibleHash||visibleHash!==(location.hash||'#/inicio'))return;navigation().set(visibleHash,{y:window.scrollY,page,query,brand,status,selectedStat});}
function closeMenus(){document.querySelectorAll('.card-gear[open]').forEach(menu=>menu.removeAttribute('open')); $('#side').classList.remove('open');$('#menu').setAttribute('aria-expanded','false');const menu=$('#account-menu');if(menu)menu.hidden=true;$('#account-toggle')?.setAttribute('aria-expanded','false');panelA11y.sync();}
function returnToList(){const origin=identity&&navigation().get('editor-origin');const target=origin?.hash||'#/anuncios';history.replaceState(null,'',target);render();}
document.addEventListener('click',event=>{const a=event.target.closest('a[href^="#/"]');if(!a||mutationBusy||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||a.target==='_blank')return;if(a.hash!==location.hash){if(a.hash!==approvedEditorHash&&!confirmEditorNavigation(a.hash)){event.preventDefault();event.stopImmediatePropagation();return;}approvedEditorHash=a.hash;}rememberPage();if(identity&&listRoutes.has(route)&&/^#\/(editar|novo)(\/|$)/.test(a.getAttribute('href')))navigation().set('editor-origin',{hash:location.hash||'#/inicio'});},true);
window.addEventListener('scroll',()=>{if(!mutationBusy)rememberPage();},{passive:true});
window.addEventListener('pagehide',rememberPage);
window.addEventListener('beforeunload',event=>{if(editorHasChanges()){event.preventDefault();event.returnValue='';}});
document.addEventListener('click',event=>{const gearSummary=event.target.closest('.card-gear>summary');document.querySelectorAll('.card-gear[open]').forEach(menu=>{if(!gearSummary||menu!==gearSummary.parentElement)menu.removeAttribute('open');});if(event.target.closest('.card-gear-list a,.card-gear-list button'))event.target.closest('.card-gear')?.removeAttribute('open');if(!event.target.closest('#side,#menu')){$('#side').classList.remove('open');$('#menu').setAttribute('aria-expanded','false');}if(!event.target.closest('#admin-account,#account-toggle')){const menu=$('#account-menu');if(menu)menu.hidden=true;$('#account-toggle')?.setAttribute('aria-expanded','false');}});
document.addEventListener('click',event=>{const helpBtn=event.target.closest('[data-field-help]');if(helpBtn){event.preventDefault();event.stopPropagation();showFieldHelp(helpBtn);}},true);
document.addEventListener('keydown',event=>{if(event.key==='Escape'){closeFieldHelp();const accountOpen=$('#account-menu')&&!$('#account-menu').hidden;closeMenus();if(accountOpen)$('#account-toggle')?.focus();}});


const isAdmin = () => identity?.role === 'admin';
const canManageProducts = () => ['admin','seller'].includes(identity?.role);
const activeProducts = () => products.filter(p => !p.deletedAt&&!p.catalogRemovedAt);
const find = id => { const p = activeProducts().find(item => item.id === id); return p ? clone(p) : null; };
const brandNames = () => brands.filter(b=>b.active!==false||b.name===current?.brand).map(b => b.name);
const categoryNames = () => categories.length ? categories.filter(c=>c.active!==false||c.name===current?.cat).map(c => c.name) : ['Colchões', 'Camas box', 'Bases', 'Acessórios'];

function notify(message, isError = false, duration = isError ? 10000 : 3500) {
  const toast = $('#toast');
  // Toast precisa aparecer tambem com modal aberto: entra na camada do dialog.
  if (dialog.open && toast.parentElement !== dialog) dialog.append(toast);
  else if (!dialog.open && toast.parentElement === dialog) document.body.append(toast);
  toast.textContent = message;
  toast.classList.add('show');
  toast.classList.toggle('error', isError);
  toast.setAttribute('role', isError ? 'alert' : 'status');
  clearTimeout(timer);
  timer = setTimeout(() => toast.classList.remove('show'), duration);
}
const FIELD_HELP={
 old:'Preço anterior: é o valor mais alto de antes da oferta. Se ele for maior que o preço de venda, o anúncio mostra esse valor riscado ao lado do preço atual. Deixe vazio se não houver oferta.',
 offerStart:'Iniciar oferta programada: escolha a data em que a oferta começa a aparecer no anúncio. Antes dessa data, o preço anterior não é destacado como oferta. Deixe vazio para a oferta valer imediatamente.',
 offerEnd:'Encerrar oferta programada: escolha a data em que a oferta deixa de aparecer no anúncio. Deixe vazio para manter a oferta sem data de encerramento.',
 installments:'Número de parcelas: vem no padrão do site, 10x sem juros e bloqueado. Toque em Editar dentro do campo só se este anúncio tiver menos parcelas.',
 interestFree:'Sem juros: o cliente paga o preço dividido nas parcelas, sem acréscimo pelo parcelamento divulgado.',
 salePrice:'Preço de venda: é o valor atual que o cliente vê e paga pelo produto. Se deixar vazio ou zero, o anúncio mostra Consultar preço.',
 code:'Código: é o código interno da loja para identificar este produto. Ele ajuda a encontrar o anúncio na pesquisa e não é o código de barras.',
 ean:'Código de barras / EAN: é o número do código de barras do fabricante, quando houver. Se não souber, deixe vazio; o código interno da loja vai no campo Código.',
 description:'Descrição comercial: texto que apresenta o produto ao cliente. Escreva os benefícios e informações importantes, sem repetir preço ou estoque.',
 technology:'Tecnologia: é o tipo de construção do colchão, como espuma, molas ensacadas ou híbrido. Escolha a opção que corresponde ao produto real.',
 density:'Densidade: indica a firmeza e a qualidade da espuma, quando o fabricante informa esse dado. Se não houver essa informação, deixe vazio.',
 measures:'Medidas: confira largura, comprimento e altura reais do produto em centímetros. Elas ajudam o cliente a saber se o tamanho cabe no quarto e na base.',
 supportedWeight:'Peso suportado por pessoa: é o limite indicado pelo fabricante para cada pessoa, não o peso do colchão. Se não souber, deixe vazio.',
 warranty:'Garantia: informe o prazo e as condições oferecidas pela loja ou pelo fabricante, do jeito que o cliente pode consultar depois.',
 materials:'Materiais: descreva os materiais principais do produto, como tecido, espuma e tipo de mola, quando essas informações forem conhecidas.',
 features:'Diferenciais: liste os pontos fortes deste modelo, um por linha se preferir. Evite promessas que a loja não possa comprovar.',
 family:'Família do produto: agrupa tamanhos ou versões do mesmo modelo. Cada anúncio continua com preço, fotos e estoque próprios.',
 variations:'Variações: ligam versões do mesmo modelo, como tamanhos diferentes, para o cliente encontrar as opções relacionadas.',
 carousel:'Carrossel principal: é a faixa de destaques da página inicial da loja. Use apenas para produtos que a loja quer destacar.',
 carouselPosition:'Posição no carrossel: define a ordem em que o produto aparece nos destaques da página inicial. Posições menores aparecem antes.',
 photoCover:'Foto de capa: é a primeira foto do anúncio e a imagem que aparece nas listas da loja. Escolha a foto mais clara do produto.',
 photoUrl:'Foto por endereço: cole o endereço completo de uma imagem já publicada na internet. Confira se a foto é realmente deste produto.',
 minimumStock:'Estoque mínimo: quando a quantidade chegar neste número ou ficar abaixo dele, o painel avisa para repor. Ele não altera o estoque sozinho.',
 stockMovement:'Movimentação de estoque: registre venda ou retirada quando sair produto e reposição ou entrada quando chegar produto. Isso mantém o histórico correto.',
 stockQuantity:'Quantidade: informe quantas unidades entraram ou saíram nesta movimentação, sempre um número maior que zero.',
 stockNote:'Observação: anote o motivo da movimentação, como venda presencial ou chegada de mercadoria, para a equipe entender depois.',
 duplicateFamily:'Manter a família do produto: a cópia continua ligada aos outros tamanhos ou versões do mesmo modelo.',
 duplicatePrice:'Copiar o preço como referência: a cópia começa com o mesmo preço do anúncio original, mas você pode alterar antes de publicar.',
 unpublished:'Alterações não publicadas: o anúncio foi editado no painel, mas a loja ainda mostra a versão anterior. Salve e publique para atualizar.',
 draft:'Rascunhos: anúncios guardados no painel que ainda não aparecem para os clientes na loja.',
 archived:'Arquivados: anúncios retirados da loja sem serem excluídos. Eles podem voltar depois, quando a loja quiser anunciar novamente.',
 deleted:'Excluídos: anúncios removidos da loja que ainda podem ser recuperados para rascunhos. Deletar por completo apaga para sempre.',
 outOfStock:'Sem estoque: anúncios publicados cuja quantidade chegou a zero. Eles não devem ser vendidos até haver reposição.',
 createCatalog:'Criar catálogo: monta uma seleção com os produtos marcados para compartilhar um link com o cliente. São até 30 produtos publicados.',
 selectAll:'Todos desta página: marca somente os produtos visíveis nesta página, não todos os anúncios da loja.',
 statusFilter:'Status: filtra os anúncios pela situação do estoque, para encontrar rapidamente os disponíveis ou os sem estoque.',
 role:'Papel da conta: vendedor gerencia anúncios e estoque; administrador também gerencia equipe, configurações, TV e estatísticas.',
 activeAccount:'Conta ativa: quando desligada, a pessoa não consegue entrar no painel. Os anúncios e o histórico dela continuam guardados.',
 salesContact:'Contato de venda: marcado, a pessoa aparece para o cliente escolher no carrinho e recebe a solicitação no WhatsApp, mesmo sendo administradora.',
 temporaryPassword:'Senha temporária: é a primeira senha da pessoa. Ela deve trocar depois pelo menu da conta e não deve compartilhar com ninguém.',
 commercialWhatsapp:'WhatsApp comercial: é o número que recebe as solicitações dos clientes pelo site. Informe com DDD e confira antes de salvar.',
 permission:'Permissão: mostra o nível de acesso da sua conta. Vendedor gerencia produtos e estoque; administrador também gerencia a loja e a equipe.',
 officialSite:'Site oficial: endereço da marca na internet, usado apenas como referência no cadastro. Não é o endereço da loja.',
 brandLogo:'Logo: endereço da imagem da marca. Use uma imagem oficial e legível; se não tiver, deixe vazio.',
 catalogValidity:'Validade do catálogo: até esta data o link compartilhado continua abrindo para o cliente. Depois, ele deixa de funcionar.',
 catalogOrder:'Ordem dos produtos: define a sequência em que os produtos aparecem no catálogo compartilhado com o cliente.',
 catalogActive:'Catálogo ativo: quando desligado, o link não deve ser usado para atendimento, mesmo que já tenha sido compartilhado.',
 deliveryRegion:'Cidade ou região de entrega: área atendida pela loja para entregar. Só regiões confirmadas devem aparecer para o cliente.',
 freight:'Frete: valor estimado da entrega para aquela cidade ou região. O valor final deve ser confirmado no atendimento.',
 deliveryTime:'Prazo de entrega: tempo estimado para entregar depois da compra confirmada. Não prometa um prazo que a loja não consiga cumprir.',
 deliveryConfirmed:'Região confirmada: só marque quando a loja tiver certeza de que atende o local e de que o frete está correto.',
 pickup:'Retirada na loja: explica como o cliente retira o produto, onde fica a loja e se precisa combinar antes.',
 installmentsLimit:'Parcelamento sem juros: é o máximo de parcelas divulgado no site. O padrão da loja é 10x sem juros; alterar aqui muda cards, produto, carrinho, WhatsApp e TV.',
 paymentTerms:'Condições comerciais: regras de pagamento e parcelamento mostradas ao cliente. Mantenha iguais às condições reais da loja.',
 mainTheme:'Tema principal: define as cores gerais do site. Tema clássico é o visual padrão da loja; Tema azul usa as cores dos posts.',
 celebrationTheme:'Tema comemorativo: decoração temporária sobre o tema principal, como Natal. Ele não muda produtos, preços ou funcionamento da loja.',
 themeBackground:'Fundo do tema: escolha se o fundo fica fixo ou muda suavemente. Isso é só aparência e não altera o conteúdo.',
 tvMode:'Produtos da TV: escolha se a vitrine mostra só conjuntos completos, todos os produtos do site ou apenas os anúncios selecionados.',
 tvTime:'Tempo por anúncio: quantos segundos cada produto fica na TV antes de passar para o próximo.',
 tvPhrases:'Frases entre os anúncios: mensagens da loja que aparecem de vez em quando na TV, sem foto nem preço.',
 tvFrequency:'Frequência das frases: de quantos em quantos anúncios, mais ou menos, uma frase da loja aparece na TV.',
 tvDuration:'Duração da frase: quantos segundos a frase fica na tela antes de voltar aos produtos.',
 tvTheme:'Tema da TV: define as cores da vitrine. O tema comemorativo adiciona a decoração da época, como Natal.',
 statsPeriod:'Período: intervalo usado para contar visitas e interesses. Mudar o período não apaga nem altera os dados.',
 statsVisits:'Visitas às páginas: quantas vezes as páginas da loja foram abertas por visitantes que aceitaram as estatísticas.',
 statsSearches:'Buscas realizadas: quantas pesquisas os clientes fizeram no site. O painel não mostra o que cada pessoa pesquisou.',
 statsViews:'Visualizações de produtos: quantas vezes as páginas dos produtos foram abertas no período escolhido.',
 statsFavorites:'Adições aos favoritos: quantas vezes clientes marcaram produtos como favoritos. Indica interesse, não venda.',
 statsCart:'Adições ao carrinho: quantas vezes produtos entraram na seleção do cliente. Indica interesse, não confirma compra.',
 statsContacts:'Contatos iniciados: cliques para chamar a loja, como no WhatsApp. Não confirma que a mensagem foi enviada nem que houve venda.',
 statsShares:'Compartilhamentos: quantas vezes produtos ou catálogos foram compartilhados pelo site.',
 statsCatalogs:'Acessos a catálogos: quantas vezes os links de catálogos personalizados foram abertos.',
 auditLog:'Logs e auditoria: histórico de ações importantes no painel, para saber quem alterou o quê e quando.',
 auditAction:'Ação: tipo de alteração registrada, como criar, editar, publicar, arquivar ou excluir.',
 auditUser:'Usuário: pessoa da equipe responsável pela ação registrada no histórico.',
 storeHours:'Horário de funcionamento: horários mostrados ao cliente para atendimento e retirada. Mantenha atualizados em feriados e datas especiais.'
};
const FIELD_HELP_RULES=[
 ['old',/^preco anterior/],['offerStart',/^iniciar oferta programada/],['offerEnd',/^encerrar oferta programada/],
 ['salePrice',/^preco de venda/],['installments',/^numero de parcelas/],['interestFree',/^sem juros/],['code',/^codigo$/],['ean',/codigo de barras|ean/],['description',/^descricao comercial/],['technology',/^tecnologia$/],
 ['density',/^densidade/],['measures',/^(largura|comprimento|altura) \(cm\)/],['supportedWeight',/peso suportado/],
 ['warranty',/^garantia/],['materials',/^materiais/],['features',/^diferenciais/],['family',/familia do produto/],
 ['variations',/^variacoes$/],['carouselPosition',/posicao.*carrossel|posicao [0-9]/],['carousel',/carrossel principal|destaque no carrossel|exibir.*carrossel/],
 ['photoCover',/fotos do produto|foto de capa/],['photoUrl',/foto por endereco|adicionar foto por endereco/],
 ['minimumStock',/estoque minimo/],['stockMovement',/tipo de movimentacao|movimentacao de estoque|registrar venda ou reposicao/],
 ['stockQuantity',/^quantidade$/],['stockNote',/^observacao/],['duplicateFamily',/manter a familia/],['duplicatePrice',/copiar o preco/],
 ['unpublished',/alteracoes nao publicadas/],['draft',/^rascunhos?$/],['archived',/^arquivados?$/],['deleted',/^excluidos?$/],
 ['outOfStock',/^sem estoque$/],['createCatalog',/criar catalogo/],['selectAll',/todos desta pagina/],['statusFilter',/^status$/],
 ['role',/papel da conta/],['activeAccount',/^conta ativa/],['salesContact',/contato de venda/],['temporaryPassword',/senha temporaria/],
 ['commercialWhatsapp',/whatsapp comercial/],['permission',/^permissao$/],['officialSite',/site oficial/],['brandLogo',/^logo/],
 ['catalogValidity',/validade.*catalogo|validade$/],['catalogOrder',/ordem.*produtos|ordem.*catalogo/],['catalogActive',/catalogo ativo|^ativo$/],
 ['deliveryRegion',/cidade.*regiao|regiao de entrega|^cidade$|^regiao$/],['freight',/^frete|valor.*frete|tarifa/],
 ['deliveryTime',/prazo.*entrega/],['deliveryConfirmed',/regiao confirmada|confirmada.*entrega/],['pickup',/retirada na loja/],
 ['installmentsLimit',/parcelamento sem juros|maximo de parcelas/],['paymentTerms',/condicoes comerciais/],
 ['mainTheme',/tema principal/],['celebrationTheme',/tema comemorativo/],['themeBackground',/fundo.*tema|fundo fixo|fundo variando/],
 ['tvMode',/produtos da tv|todos os produtos do site|todos os conjuntos|anuncios selecionados/],['tvTime',/tempo por anuncio|segundos por anuncio/],
 ['tvPhrases',/frases entre os anuncios/],['tvFrequency',/frequencia.*frases|a cada quantos anuncios/],['tvDuration',/duracao da frase/],
 ['tvTheme',/tema da tv/],['statsPeriod',/^periodo$|ultimos [0-9]+ dias/],['statsVisits',/visitas as paginas|visitas por dia|paginas mais visitadas/],
 ['statsSearches',/buscas realizadas/],['statsViews',/visualizacoes de produtos|produtos mais visualizados/],
 ['statsFavorites',/adicoes aos favoritos|favoritos/],['statsCart',/adicoes ao carrinho/],['statsContacts',/contatos iniciados|contatos por vendedor/],
 ['statsShares',/^compartilhamentos$/],['statsCatalogs',/acessos a catalogos/],['auditLog',/logs e auditoria/],
 ['auditAction',/^acao$/],['auditUser',/^usuario$/],['storeHours',/horario de funcionamento|^horarios?$/]
];
function fieldHelpButton(key,label){
 return '<button type="button" class="field-help" data-field-help="'+key+'" aria-label="Explicar '+esc(label)+'" title="O que é isto?">i</button>';
}
function helpOwnText(element){
 let text='';
 const walk=node=>{
  if(node.nodeType===3){text+=' '+node.textContent;return;}
  if(node.nodeType!==1||['INPUT','SELECT','TEXTAREA','BUTTON','OPTION','SCRIPT','STYLE'].includes(node.tagName)||node.classList.contains('field-help'))return;
  [...node.childNodes].forEach(walk);
 };
 [...element.childNodes].forEach(walk);
 return text.replace(/\s+/g,' ').trim();
}
function decorateHelpIcons(root=document){
 // Ajuda só onde o vendedor faz uma ação (campo/opção), nunca em títulos ou
 // textos de leitura. Exceção pedida: o estado no rodapé dos cards excluídos.
 const targets=root.querySelectorAll('label,.admin-product .stockline small');
 targets.forEach(element=>{
  if(element.closest('#side,.card-gear,.field-help-toast,[data-help-decorated]')||element.querySelector('.field-help'))return;
  const label=helpOwnText(element);
  if(!label||label.length>90)return;
  const normalized=norm(label);
  const rule=FIELD_HELP_RULES.find(([,pattern])=>pattern.test(normalized));
  if(!rule)return;
  const [key]=rule;
  const deletedCard=key==='deleted'&&element.matches('.admin-product .stockline small');
  const actionable=element.tagName==='LABEL'&&(element.querySelector('input,select,textarea')||(element.htmlFor&&document.getElementById(element.htmlFor)));
  if(!deletedCard&&!actionable)return;
  // Uma explicação por tela/modal: se a mesma ajuda já aparece neste escopo
  // (inclusive ícone fixo no HTML), não repetir nos demais locais iguais.
  if(!deletedCard){
   const scope=element.closest('dialog')||document;
   const existing=[...scope.querySelectorAll('[data-field-help="'+key+'"]')];
   if(existing.some(icon=>scope!==document||!icon.closest('dialog')))return;
  }
  if(element.dataset.helpDecorated===key)return;
  const button=document.createElement('button');
  button.type='button';button.className='field-help';button.dataset.fieldHelp=key;
  button.setAttribute('aria-label','Explicar '+label);button.title='O que é isto?';button.textContent='i';
  const labelSpan=element.querySelector(':scope > .field-label');
  const control=element.querySelector(':scope > input,:scope > select,:scope > textarea,:scope > .stepper,:scope > .field-with-action,:scope > .installments-field');
  if(labelSpan)labelSpan.append(button);
  else if(element.tagName==='LABEL'&&control&&!element.classList.contains('check')){
   const wrap=document.createElement('span');wrap.className='field-label';
   [...element.childNodes].forEach(node=>{if(node!==control&&!(node.nodeType===1&&node.matches('input,select,textarea,.stepper,.field-with-action,.installments-field,small')))wrap.append(node);});
   wrap.append(button);element.insertBefore(wrap,control);
  }
  else element.append(button);
  element.dataset.helpDecorated=key;
 });
}
let helpDecorateTimer=null;
function scheduleHelpDecoration(){
 clearTimeout(helpDecorateTimer);
 helpDecorateTimer=setTimeout(()=>decorateHelpIcons(document),40);
}
new MutationObserver(mutations=>{
 if(mutations.some(mutation=>[...mutation.addedNodes].some(node=>node.nodeType===1&&!node.classList?.contains('field-help')&&!node.classList?.contains('field-help-toast'))))scheduleHelpDecoration();
}).observe(document.body,{childList:true,subtree:true});
scheduleHelpDecoration();
let fieldHelpToast=null,fieldHelpTimer=null;
function closeFieldHelp(){
 if(fieldHelpToast)fieldHelpToast.remove();
 fieldHelpToast=null;
 clearTimeout(fieldHelpTimer);
}
function showFieldHelp(button){
 closeFieldHelp();
 const toast=document.createElement('div');
 toast.className='field-help-toast';
 toast.setAttribute('role','status');
 toast.textContent=FIELD_HELP[button.dataset.fieldHelp]||'';
 (dialog.open?dialog:document.body).append(toast);
 fieldHelpToast=toast;
 const rect=button.getBoundingClientRect();
 const width=Math.min(320,window.innerWidth-24);
 toast.style.width=width+'px';
 const height=toast.offsetHeight;
 let left=rect.right+10;
 if(left+width>window.innerWidth-12&&rect.left-width-10>=12){left=rect.left-width-10;toast.classList.add('left');}
 else if(left+width>window.innerWidth-12){left=Math.max(12,window.innerWidth-width-12);toast.classList.add('below');}
 let top=toast.classList.contains('below')?rect.bottom+10:rect.top+rect.height/2-height/2;
 top=Math.max(12,Math.min(top,window.innerHeight-height-12));
 toast.style.left=left+'px';
 toast.style.top=top+'px';
 fieldHelpTimer=setTimeout(closeFieldHelp,9000);
}
function errorMessage(error) {
  if (error?.code === 'CONFLICT' || /conflito|outro usu[aá]rio|alterado por|concorr[eê]ncia/i.test(error?.message || '')) {
    return 'Este anúncio foi alterado em outra sessão. Suas alterações foram mantidas. Recarregue os dados antes de salvar novamente.';
  }
  return error?.message || 'Não foi possível concluir a operação. Verifique sua conexão e tente novamente.';
}

function showError(target, error) {
  const element = typeof target === 'string' ? $(target) : target;
  const message = errorMessage(error);
  if (!element) { notify(message, true); return; }
  const conflict = error?.code === 'CONFLICT' || /conflito|outro usu[aá]rio|alterado por|concorr[eê]ncia/i.test(error?.message || '');
  element.innerHTML = '<p>' + esc(message) + '</p>' + (conflict && current ? '<button type="button" class="btn out small" data-reload-current>Recarregar anúncio</button>' : '') + (error?.code === 'NETWORK' && element.id === 'moveerror' ? '<button type="button" class="btn out small" data-refresh-stock>Recarregar estoque</button>' : '');
  element.hidden = false;
  element.focus();
}

function errorBox(id) { return '<div id="' + id + '" class="admin-error" role="alert" tabindex="-1" hidden></div>'; }
function clearError(id) { const el = $(id); if (el) { el.hidden = true; el.replaceChildren(); } }

function expandedNavGroups(){
 const key='armin-nav-expanded-'+identity.id;
 try{
  const saved=localStorage.getItem(key);
  if(saved!==null)return JSON.parse(saved).filter(id=>navigationGroups(identity.role).some(group=>group.id===id));
 }catch{}
 const active=activeNavigationRoute(location.hash||'#/inicio');
 const group=navigationGroups(identity.role).find(item=>item.items.some(link=>link.route===active));
 const initial=group&&group.label?[group.id]:[];
 try{localStorage.setItem(key,JSON.stringify(initial));}catch{}
 return initial;
}
function toggleNavGroup(id){
 const key='armin-nav-expanded-'+identity.id;
 const expanded=new Set(expandedNavGroups());
 if(expanded.has(id))expanded.delete(id);else expanded.add(id);
 try{localStorage.setItem(key,JSON.stringify([...expanded]));}catch{}
 const open=expanded.has(id);
 const button=document.querySelector('[data-nav-group="'+CSS.escape(id)+'"]');
 const list=document.getElementById('workspace-nav-'+id+'-list');
 if(button)button.setAttribute('aria-expanded',String(open));
 if(list)list.hidden=!open;
}
function syncWorkspaceNavigation(){
 const active=activeNavigationRoute(location.hash||'#/inicio');
 document.querySelectorAll('#side nav a').forEach(link=>{
  const selected=link.dataset.navRoute===active;
  link.classList.toggle('active',selected);
  if(selected)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
 });
}

let feedbackBadgeCount=0,feedbackBadgeLoading=false;
function paintFeedbackBadge(){
 document.querySelectorAll('[data-feedback-badge]').forEach(badge=>{
  badge.hidden=!feedbackBadgeCount;
  badge.textContent=feedbackBadgeCount>99?'99+':String(feedbackBadgeCount);
  badge.setAttribute('aria-label',feedbackBadgeCount+(feedbackBadgeCount===1?' nova avaliação':' novas avaliações'));
 });
 const link=document.querySelector('[data-nav-route="avaliacoes"]');
 if(link)link.setAttribute('aria-label','Avaliações dos clientes'+(feedbackBadgeCount?', '+feedbackBadgeCount+(feedbackBadgeCount===1?' nova':' novas'):''));
}
function feedbackSeenKey(){return identity?'armin-feedback-seen-'+identity.id:'';}
async function refreshFeedbackBadge(){
 if(!identity||!backend?.countNewFeedback||feedbackBadgeLoading)return;
 feedbackBadgeLoading=true;
 try{
  let since='';try{since=localStorage.getItem(feedbackSeenKey())||'';}catch{}
  feedbackBadgeCount=await backend.countNewFeedback(since||undefined);paintFeedbackBadge();
 }
 catch{/* aviso nao pode travar o painel */}
 finally{feedbackBadgeLoading=false;}
}
function updateShell() {
  const accountWasOpen=Boolean(identity&&$('#account-menu')&&!$('#account-menu').hidden);
  $('#side nav').hidden = !identity;
  const nav=$('#side nav');
  nav.innerHTML=identity?navigationMarkup(identity.role,expandedNavGroups()):'';
  syncWorkspaceNavigation();paintFeedbackBadge();void refreshFeedbackBadge();
  const menuButton=$('#menu');
  if(menuButton)menuButton.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
  const bottom = $('#side .sidebottom p');
  if (bottom) bottom.innerHTML = identity ? 'Gestão de anúncios<br>Acesso autenticado' : 'Gestão da loja<br>Acesso restrito';
  const footer = document.querySelector('.workspace > footer');
  if (footer) footer.textContent = 'Eletro Armin · Gestão de anúncios · Catálogo e equipe · Orçamentos pelo WhatsApp';
  let account = $('#admin-account');
  if (!account) {
    account = document.createElement('div');
    account.id = 'admin-account';
    account.className = 'admin-account';
    document.querySelector('.workspace > header').append(account);
  }
  account.innerHTML = identity ? '<span class="admin-identity">'+esc(identity.fullName||identity.email)+'</span><div id="account-menu" class="account-menu" hidden><strong>'+esc(identity.fullName||identity.email)+'</strong><small>'+esc(identity.email)+'</small><small>'+(isAdmin()?'Administrador':'Vendedor')+'</small><a href="#/perfil">Editar perfil</a><a href="#/senha">Trocar senha</a><a href="#/anuncios">Anúncios da loja</a>'+(isAdmin()?'<a href="#/logs">Logs e auditoria</a><a href="#/equipe">Gerenciar equipe e permissões</a><a href="#/equipe/novo">Criar conta de vendedor</a>':'')+'<button type="button" data-signout>Sair da conta</button></div>' : '';
  account.hidden = !identity;
  if($('#account-menu'))$('#account-menu').hidden=!accountWasOpen;
  let avatar = $('.workspace > header .avatar');
  if(avatar && avatar.tagName!=='BUTTON'){const button=document.createElement('button');button.className=avatar.className;avatar.replaceWith(button);avatar=button;}
  if(avatar){avatar.id='account-toggle';avatar.type='button';avatar.hidden=!identity;avatar.setAttribute('aria-label','Abrir opções da conta');avatar.setAttribute('aria-controls','account-menu');avatar.setAttribute('aria-expanded',String(accountWasOpen));avatar.textContent=identity?(identity.fullName||identity.email).split(/\s+/).slice(0,2).map(v=>v[0]).join('').toUpperCase():'';}

}

function clearSession(message = '') {
  audit?.clear();commercial?.clear();
  editorBaseline='';approvedEditorHash='';newEditorId='';pendingEditorExit=null;editorExitReturnFocus=null;
  epoch++;
  identity = null;
  products = [];
  teamMembers = [];
  brands = [];categories=[];groups=[];
  current = null;
  dataReady = false;
  loadError = null;
  pendingDelete = [];
  selection.setContext('signed-out-' + epoch, []);
  if (dialog.open) dialog.close();
  updateShell();
  renderLogin(message);
}

function renderLogin(message = '') {
  $('#crumb').textContent = 'Entrar';
  main.innerHTML = '<section class="card admin-login"><div class="sectionhead"><h1>Acesse o painel</h1><p>Entre com seu nome ou e-mail da Eletro Armin.</p></div><form id="loginform" class="form"><label class="field">Nome ou e-mail<input type="text" name="email" required autocomplete="username" autocapitalize="none" placeholder="Seu nome ou e-mail"></label><label class="field password-field">Senha<input type="password" name="password" required autocomplete="current-password"><button type="button" class="password-toggle" data-toggle-password aria-label="Mostrar senha">Mostrar</button></label>' + errorBox('loginerror') + '<button type="submit" class="btn" data-login-submit>Entrar</button><p class="login-status" data-login-status role="status" aria-live="polite" hidden></p></form></section>';
  if (message) showError('#loginerror', new Error(message));
}

function renderLoading(message = 'Carregando anúncios…') {
  const route=(location.hash||'#/inicio').replace(/^#\//,'').split('/')[0];
  main.innerHTML = panelSkeleton(route, message);
  main.setAttribute('aria-busy', 'true');
}

function renderLoadError(error) {
  loadError = error;
  main.removeAttribute('aria-busy');
  main.innerHTML = '<section class="card"><h1>Não foi possível carregar o painel</h1>' + errorBox('loaderror') + '<button type="button" class="btn" data-retry-load>Tentar novamente</button></section>';
  showError('#loaderror', error);
}

async function loadData() {
  const requestEpoch = epoch;
  const data = await backend.load({includeDeleted:true});
  if (requestEpoch !== epoch || !identity) return false;
  products = data.products;
  brands = data.brands;
  categories = data.categories || [];
  groups = data.groups || [];
  dataReady = true;
  loadError = null;
  return true;
}

async function authenticateAndLoad() {
  if (authBusy) return;
  authBusy = true;
  loadError = null;
  renderLoading('Verificando acesso…');
  try {
    const user = await backend.getIdentity();
    if (!user) { clearSession(); return; }
    identity = user;
    epoch++;
    products = [];
    brands = [];
    current = null;
    dataReady = false;
    updateShell();
    renderLoading();
    if (await loadData()) {render();void touchStaffSession();}
  } catch (error) {
    if (error?.code === 'AUTH_REQUIRED' || error?.code === 'ACCESS_DENIED') clearSession(errorMessage(error));
    else if (identity) renderLoadError(error);
    else { clearSession(); showError('#loginerror', error); }
  } finally {
    authBusy = false;
    main.removeAttribute('aria-busy');
  }
}

function blank() {
  return { id: crypto.randomUUID(), name: '', brand: '', productGroupId: null, cat: 'Colchões', type: '', size: '', comfort: '', sku: '', ean: '', description: '', features: '', materials: '', density: '', width: '', length: '', height: '', weight: '', color: '', warranty: '', price: '', old: '', stock: 0, minimum: 1, installments: 10, interestFree: true, featured: false, offerStart: '', offerEnd: '', carouselPosition: null, draftCarouselPosition: null, images: [], history: [], status: 'draft', updatedAt: null };
}

function groupOptions(){
 const brandId=brands.find(b=>b.name===current?.brand)?.id;
 return '<option value="">Sem família</option>'+groups.filter(g=>!g.brand_id||String(g.brand_id)===String(brandId)||g.id===current?.productGroupId).map(g=>'<option value="'+esc(g.id)+'" '+(g.id===current?.productGroupId?'selected':'')+'>'+esc(g.name)+'</option>').join('');
}
function openDuplicate(id){
 const source=products.find(p=>p.id===id&&!p.deletedAt);if(!source)return;
 showDialog(dialogHead('Duplicar anúncio',source.name)+'<form id="duplicateform" data-id="'+esc(id)+'" class="form"><p>Será criado um rascunho com estoque zero, sem código, EAN, promoção ou publicação. As fotos privadas serão copiadas para o novo anúncio.</p><label class="check"><input type="checkbox" name="keepFamily" checked> Manter a família do produto</label><label class="check"><input type="checkbox" name="copyPrice" checked> Copiar o preço como referência</label><p>A cópia utiliza a última versão salva do anúncio.</p>'+errorBox('duplicateerror')+'<div class="admin-dialog-actions"><button class="btn out" type="button" data-close>Cancelar</button><button class="btn" type="submit">Criar rascunho duplicado</button></div></form>');
}
async function duplicateCurrent(form){
 const source=products.find(p=>p.id===form.dataset.id);if(!source)return;
 await operation(async active=>{const copy=await backend.duplicateProduct(source,{keepFamily:form.elements.keepFamily.checked,copyPrice:form.elements.copyPrice.checked});if(!active())return;updateCache(copy);dialog.close();current=null;history.replaceState(null,'','#/editar/'+encodeURIComponent(copy.id));render();notify('Rascunho duplicado. Confira os dados antes de publicar.');},'#duplicateerror');
}

function safeImg(ref) {
  const value = backend?.imageUrl(ref) || ref;
  return typeof value === 'string' && (/^https:\/\//i.test(value) || /^\/[a-z0-9/_-]+\.(svg|png|jpe?g|webp)(\?.*)?$/i.test(value)) ? value : '/fallback.svg';
}

function pic(ref, alt) { return '<img src="' + esc(safeImg(ref)) + '" alt="' + esc(alt || 'Produto') + '" onerror="this.onerror=null;this.src=\'/fallback.svg\'">'; }
function opts(values, value, placeholder = 'Selecione') { return '<option value="">' + esc(placeholder) + '</option>' + [...new Set([...values, ...(value ? [value] : [])])].map(v => '<option value="' + esc(v) + '" ' + (v === value ? 'selected' : '') + '>' + esc(v) + '</option>').join(''); }
function pill(p) {const state=listingSection(p);return '<span class="pill '+(state==='zero'?'zero':'')+'">'+esc(state==='announced'?'Anunciado':listingLabels[state]||'Indisponível')+'</span>';}
function heading(title, description, showCreate=false) { return '<div class="head"><div><h1>' + title + '</h1><p>' + description + '</p></div>' + (showCreate&&canManageProducts() ? '<a href="#/novo" class="btn">+ Novo anúncio</a>' : '') + '</div>'; }
function statusMatches(p,value){return matchesListingSection(p,value);}

const statRoutes={'announced-all':'anuncios',draft:'rascunhos',paused:'pausados',zero:'sem-estoque',deleted:'excluidos'};
function statCards(){
 return '<div class="stats lifecycle-stats overview-stats" role="group" aria-label="Panorama dos anúncios">'+['announced-all','draft','paused','zero','deleted'].map(key=>'<a class="stat statbutton" href="#/'+statRoutes[key]+'" aria-label="'+listingLabels[key]+': ver seção"><small>'+listingLabels[key]+'</small><strong>'+products.filter(p=>statusMatches(p,key)).length+'</strong></a>').join('')+'</div>';
}
const overviewDescriptions={anuncios:'Criar, editar e publicar anúncios',estoque:'Vendas, reposições e quantidades',marcas:'Marcas dos produtos',categorias:'Categorias da loja',familias:'Modelos, tamanhos e versões',carrossel:'Slides e destaques da página inicial',colecoes:'Links de catálogos para clientes',avaliacoes:'O que os clientes contaram',entregas:'Cidades e tarifas de entrega',estatisticas:'Interesse dos visitantes',configuracoes:'Loja, condições e temas',vitrine:'Anúncios da TV da vitrine',equipe:'Contas e permissões',logs:'Histórico de ações',perfil:'Seu nome e WhatsApp',senha:'Senha da sua conta'};
function overviewCount(route){
 if(route==='anuncios')return products.filter(p=>statusMatches(p,'announced-all')).length+' anúncio(s)';
 if(route==='estoque'){const low=activeProducts().filter(p=>Number(p.stock||0)<=Number(p.minimum||0)).length;return low?low+' para repor':'Estoque em dia';}
 if(route==='marcas')return brands.length+' marca(s)';
 if(route==='categorias')return categories.length+' categoria(s)';
 if(route==='familias')return groups.length+' família(s)';
 return '';
}
function overviewPage(){
 const groupsHtml=navigationGroups(identity.role).filter(group=>group.id!=='inicio').map(group=>({...group,items:group.items.filter(item=>item.overview!==false)})).filter(group=>group.items.length).map(group=>'<section class="overview-group"><h2>'+esc(group.label)+'</h2><div class="overview-grid">'+group.items.map(item=>{const count=overviewCount(item.route);return '<a class="overview-card" href="#/'+item.route+'"><strong>'+esc(item.label)+'</strong><span>'+esc(overviewDescriptions[item.route]||'')+'</span>'+(count?'<small>'+esc(count)+'</small>':'')+'</a>';}).join('')+'</div></section>').join('');
 return heading('Visão geral','Panorama da loja. Cada seção cuida das suas próprias opções.')+'<div id="stats">'+statCards()+'</div>'+groupsHtml;
}
function cardCarousel(p){
 const imgs=(p.images||[]).filter(Boolean);
 const slides=(imgs.length?imgs:[null]).map(ref=>'<div class="card-slide" draggable="false">'+pic(ref,p.name)+'</div>').join('');
 const nav=imgs.length>1?'<button type="button" class="card-photo-nav prev" data-card-photo="-1" aria-label="Foto anterior">‹</button><button type="button" class="card-photo-nav next" data-card-photo="1" aria-label="Próxima foto">›</button><span class="card-photo-count" data-card-photo-count>1/'+imgs.length+'</span>':'';
 return '<div class="admin-photo card-carousel"><div class="card-track" data-card-track data-index="0">'+slides+'</div><span class="cardstatus">'+pill(p)+'</span>'+nav+'</div>';
}
function productSizeLabel(p){
 const standard={'Infantil':'70 × 150 cm','Solteiro':'88 × 188 cm','Casal':'138 × 188 cm','Queen':'158 × 198 cm','King':'193 × 203 cm'};
 const width=Number(p.width),length=Number(p.length);
 const measures=width>0?(length>0?width+' × '+length+' cm':width+' cm de largura'):(standard[p.size]||'');
 return [p.size||'Sem tamanho',measures].filter(Boolean).join(' · ');
}
function cardGearMenu(name,options){
 if(!options)return '';
 return '<details class="card-gear"><summary aria-label="Opções de '+name+'" title="Opções"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="6.2"/><circle cx="12" cy="12" r="3.1"/><path d="M12 2.9v2.9M12 18.2v2.9M2.9 12h2.9M18.2 12h2.9M5.6 5.6l2 2M16.4 16.4l2 2M18.4 5.6l-2 2M7.6 16.4l-2 2"/></svg></summary><div class="card-gear-list" aria-label="Opções do anúncio">'+options+'</div></details>';
}
function productCard(p){
  const id=esc(p.id),href='#/editar/'+encodeURIComponent(p.id),state=listingSection(p);
  const stockView=route==='estoque';
 const actions=listingActions(state,isAdmin()).map(action=>'<button type="button" class="btn out small" data-transition="'+action+'" data-target-id="'+id+'">'+actionLabels[action]+'</button>').join('');
 const extra=(!p.deletedAt?'<button type="button" class="btn out small" data-duplicate="'+id+'">Duplicar anúncio</button>':'')+(['announced','zero'].includes(state)?'<button type="button" class="btn out small" data-share-product="'+id+'">Compartilhar produto</button>':'')+(!p.deletedAt&&!stockView?'<button type="button" class="btn out small stock-action" data-move="'+id+'">Ajustar estoque</button>':'')+(canManageProducts()?actions:'');
 const name=esc(p.name||'Sem título');
 const quickPrice=canManageProducts()&&!p.deletedAt?'<button type="button" class="card-quick-edit" data-quick-price="'+id+'" aria-label="Editar preço e oferta de '+name+'">editar</button>':'';
 const quickEdit=section=>canManageProducts()&&!p.deletedAt?'<button type="button" class="card-quick-edit" data-quick-section="'+section+'" data-quick-id="'+id+'" aria-label="Editar '+({size:'tamanho',code:'código',stock:'estoque'}[section])+' de '+name+'">editar</button>':'';
 const lowStock=Number(p.stock||0)<=Number(p.minimum||0);
 if(stockView){
  // Estoque e so estoque: sem editar/previa/mais acoes de anuncio (isso fica em Anuncios da loja).
  const stockState=Number(p.stock||0)>0?'Disponível':'Sem estoque';
  return '<article class="admin-product management-product stock-product">'+cardGearMenu(name,!p.deletedAt?'<button type="button" class="btn out small stock-action" data-move="'+id+'">Ajustar estoque</button>':'')+'<div class="admin-photo stock-photo">'+pic(p.images?.[0],p.name)+'</div><div class="admin-product-body stock-body"><small class="product-meta">'+esc(p.brand||'Sem marca')+'</small><strong class="product-name">'+name+'</strong><small class="product-size">Tamanho: '+esc(productSizeLabel(p))+quickEdit('size')+'</small><small class="stock-sku">Código: '+esc(p.sku||'Não informado')+quickEdit('code')+'</small><div class="admin-price">'+money(p.price)+quickPrice+'</div><div class="stockline"><span>Estoque: <strong>'+Number(p.stock||0)+'</strong> un. · Mínimo '+Number(p.minimum||0)+quickEdit('stock')+'</span><span class="pill '+(Number(p.stock||0)>0?'':'zero')+'">'+stockState+'</span>'+(lowStock?'<small class="stock-replenish">Repor estoque</small>':'')+'</div>'+'</div></article>';
 }
 const gearOptions=p.deletedAt?(canManageProducts()?actions:''):('<a class="btn small" href="'+href+'">Editar</a><button type="button" class="btn out small" data-view="'+id+'">Prévia</button>'+extra);
 return '<article class="admin-product management-product">'+(canManageProducts()&&selecting?'<label class="admin-select"><input type="checkbox" data-select-id="'+id+'" aria-label="Selecionar '+name+'"></label>':'')+cardGearMenu(name,gearOptions)+cardCarousel(p)+'<div class="admin-product-body"><small class="product-meta">'+esc(p.brand||'Sem marca')+'</small>'+'<strong class="product-name">'+name+'</strong>'+'<small class="product-size">Tamanho: '+esc(productSizeLabel(p))+quickEdit('size')+'</small><small class="stock-sku">Código: '+esc(p.sku||'Não informado')+quickEdit('code')+'</small><div class="admin-price">'+money(p.price)+quickPrice+'</div><div class="stockline"><span>Estoque: <strong>'+Number(p.stock||0)+'</strong>'+(stockView?' un. · Mínimo '+Number(p.minimum||0):'')+quickEdit('stock')+'</span><small>'+listingLabels[state]+(stockView&&lowStock?' · Repor estoque':'')+(['announced','zero'].includes(state)&&hasUnpublishedChanges(p,brands)?' · Alterações não publicadas':'')+'</small></div></div></article>';
}

function listPage() {
  const title=route==='estoque'?'Estoque':listingLabels[routeSections[route]]||'Visão geral';
  return heading(route==='anuncios'?'Anúncios da loja':title, route === 'estoque' ? 'Registre vendas e reposições.' : 'Gerencie seus anúncios e prepare novos produtos.', route==='anuncios') + '<section class="listing"><div class="listheading"><h2 id="list-title">Anúncios</h2><small id="list-count"></small></div><form class="tools filters-collapsible" id="listfilters"><label class="filter-search"><span>Pesquisar</span><input id="query" type="search" placeholder="Nome, marca ou código" value="' + esc(query) + '"></label><button type="button" class="btn out filters-toggle" data-filters-toggle aria-expanded="' + Boolean(brand||status) + '" aria-controls="listfilters-advanced" aria-label="Filtros" title="Filtros"><span class="filters-chevron" aria-hidden="true">▾</span>' + ((brand?1:0)+(status?1:0)?'<span class="filters-count" aria-hidden="true">'+((brand?1:0)+(status?1:0))+'</span>':'') + '</button><div id="listfilters-advanced" class="filters-advanced"' + (brand||status?'':' hidden inert') + '><label><span>Marca</span><select id="brandfilter">' + opts(brandNames(), brand, 'Todas as marcas') + '</select></label><label><span>Status</span><select id="statusfilter">' + opts(['Disponível', 'Sem estoque'], status, 'Todos os status') + '</select></label><div class="filterbuttons"><button class="btn" type="submit">Aplicar</button><button class="btn out" type="button" data-reset-filters>Limpar</button></div></div></form>' + errorBox('listerror') + '<div id="results"></div></section>';
}

function updateSelectionUI() {
  const state = selection.snapshot();
  const master = $('#select-page');
  if (master) { master.checked = state.checked; master.indeterminate = state.indeterminate; }
  document.querySelectorAll('[data-select-id]').forEach(input => { input.checked = state.ids.includes(input.dataset.selectId); });
  const counter = $('#selection-count');
  if (counter) counter.textContent = state.count + (state.count === 1 ? ' selecionado' : ' selecionados');
  document.querySelectorAll('[data-bulk-transition]').forEach(button=>button.disabled=!state.count);
}

function updateList() {
  const el = $('#results');
  if (!el) return;
  const active=currentSection();
  const groupName=p=>groups.find(g=>String(g.id)===String(p.productGroupId))?.name||'';
  const list = products.filter(p => statusMatches(p, active) && matchesProductSearch(p, query, groupName(p)) && (!brand || p.brand === brand) && (!status || (status === 'Disponível' ? p.stock > 0 : !p.stock)));
  const titles=listingLabels;
  $('#list-title').textContent = route==='estoque'?'Produtos em estoque':titles[active];
  if(route!=='estoque')list.sort((a,b)=>Number(!(Number(a.price)>1))-Number(!(Number(b.price)>1))||String(a.brand||'').localeCompare(String(b.brand||''),'pt-BR')||String(a.name||'').localeCompare(String(b.name||''),'pt-BR')||String(a.size||'').localeCompare(String(b.size||''),'pt-BR')||String(a.sku||'').localeCompare(String(b.sku||''),'pt-BR'));
  if(route==='estoque')list.sort((a,b)=>stockSort==='name'?String(a.name||'').localeCompare(String(b.name||''),'pt-BR'):stockSort==='stock-desc'?Number(b.stock||0)-Number(a.stock||0):Number(a.stock||0)-Number(b.stock||0));
  $('#list-count').textContent = list.length + (list.length===1?' produto':' produtos');
  const pages = Math.max(1, Math.ceil(list.length / 24));
  page = Math.max(1, Math.min(page, pages));
  const visible = list.slice((page - 1) * 24, page * 24);
  selection.setContext(JSON.stringify([route, active, page, query, brand, status]), visible.map(p => p.id));
  const allowed=active==='all'?['pause','draft','delete']:listingActions(active,isAdmin());
  const bulk=route!=='estoque'&&canManageProducts()&&visible.length?(selecting?'<div class="admin-bulk is-selecting"><div class="bulk-head"><span id="selection-count" class="bulk-count" role="status">0 selecionados</span><label class="check bulk-select-all"><input type="checkbox" id="select-page"><span>Todos desta página</span></label></div><div class="bulk-actions">'+allowed.map(action=>'<button class="btn out small bulk-action" type="button" data-bulk-transition="'+action+'" disabled>'+actionLabels[action]+'</button>').join('')+(['announced','zero','announced-all'].includes(active)?'<button class="btn small bulk-action bulk-action-primary" type="button" data-selection-collection>Criar catálogo</button>':'')+'</div><div class="bulk-foot"><button class="btn out small bulk-cancel" type="button" data-toggle-selection>Cancelar seleção</button></div></div>':'<div class="admin-bulk"><button class="btn out small bulk-start" type="button" data-toggle-selection>Selecionar</button></div>'):'';
  el.innerHTML = bulk + (active==='deleted'&&!isAdmin()?'<p class="notice">A exclusão permanente é feita por um administrador da loja.</p>':'') + (list.length ? '<div class="admin-grid'+(route==='estoque'?' admin-stock-list':'')+'">' + visible.map(productCard).join('') + '</div>' : '<div class="card empty"><h3>Nenhum produto encontrado</h3><p>'+(route==='estoque'?'Ajuste os filtros para ver outros produtos.':'Ajuste os filtros ou cadastre um novo anúncio.')+'</p></div>') + '<div class="pages"><small>Página ' + page + ' de ' + pages + '</small><div><button class="btn out small" data-page="-1" ' + (page === 1 ? 'disabled' : '') + '>Anterior</button> <button class="btn out small" data-page="1" ' + (page === pages ? 'disabled' : '') + '>Próxima</button></div></div>';
  const statsEl = $('#stats');
  if (statsEl) statsEl.innerHTML = statCards();
  updateSelectionUI();
  rememberPage();
}

function field(key, label, kind = 'text', values = [], full = false) {
  let value = current[key] ?? '';
  const disabled = canManageProducts() ? '' : ' disabled';
  if(['price','old'].includes(key))return '<label class="field" for="editor-'+key+'">'+label+'<input id="editor-'+key+'" name="'+key+'" type="text" inputmode="decimal" data-money autocomplete="off" value="'+esc(formatMoneyInput(value))+'"'+disabled+'></label>';
  if (kind === 'date' && value) value = String(value).slice(0, 10);
  const attributes=' id="editor-'+key+'" name="'+key+'"';
  return '<label class="field ' + (full ? 'full' : '') + '" for="editor-'+key+'">' + label + (kind === 'select' ? '<select'+attributes+disabled+'>' + opts(values, value) + '</select>' : kind === 'textarea' ? '<textarea'+attributes+disabled+'>' + esc(value) + '</textarea>' : '<input'+attributes+' type="' + kind + '" value="' + esc(value) + '"' + disabled + (kind === 'number' ? ' min="' + (['minimum'].includes(key) ? '0' : ['installments'].includes(key) ? '1' : '0.01') + '" step="' + (['minimum', 'installments'].includes(key) ? '1' : 'any') + '"' + (key === 'installments' ? ' max="24"' : '') : '') + '>') + '</label>';
}

function section(key,title,description,content,fields=true){
  const priority=['info','photos','prices','stock'].includes(key)?'primary':'secondary';
  return '<details id="editor-section-'+key+'" class="card editor-section editor-section-'+priority+'" data-editor-section="'+key+'" '+(editorSections().isOpen(current.id,key)?'open':'')+'><summary><span class="editor-section-label"><strong>'+title+'</strong><small data-editor-summary="'+key+'">'+esc(description)+'</small></span><span class="editor-section-icon" aria-hidden="true">+</span></summary><div class="editor-section-content '+(fields?'fields':'')+'">'+content+'</div></details>';
}

function priceOfferFields(product,prefix){
 const disabled=canManageProducts()?'':' disabled';
 const date=value=>value?String(value).slice(0,10):'';
 return '<label class="field" for="'+prefix+'-price">Preço de venda (R$)<input id="'+prefix+'-price" name="price" type="text" inputmode="decimal" data-money autocomplete="off" value="'+esc(formatMoneyInput(product.price))+'"'+disabled+'></label>'
 +'<label class="field" for="'+prefix+'-old"><span class="field-label">Preço anterior (R$)'+fieldHelpButton('old','preço anterior')+'</span><input id="'+prefix+'-old" name="old" type="text" inputmode="decimal" data-money autocomplete="off" value="'+esc(formatMoneyInput(product.old))+'" placeholder="Opcional"'+disabled+'></label>'
 +'<div class="field"><label for="'+prefix+'-installments">Número de parcelas</label><div class="installments-field"><input id="'+prefix+'-installments" name="installments" type="number" inputmode="numeric" min="1" max="10" step="1" value="10" readonly'+disabled+'><button type="button" class="installments-edit" data-unlock-installments aria-label="Editar número de parcelas"'+disabled+'>Editar</button></div><small class="field-note">Padrão do site: 10x sem juros, bloqueado. Toque em Editar para alterar neste anúncio.</small></div>'
 +'<label class="check price-interest-free"><input type="checkbox" name="interestFree" checked disabled> Sem juros <small>(padrão do site)</small></label>'
 +'<label class="field" for="'+prefix+'-offerStart"><span class="field-label">Iniciar oferta programada'+fieldHelpButton('offerStart','iniciar oferta programada')+'</span><input id="'+prefix+'-offerStart" name="offerStart" type="date" value="'+esc(date(product.offerStart))+'"'+disabled+'></label>'
 +'<label class="field" for="'+prefix+'-offerEnd"><span class="field-label">Encerrar oferta programada'+fieldHelpButton('offerEnd','encerrar oferta programada')+'</span><input id="'+prefix+'-offerEnd" name="offerEnd" type="date" value="'+esc(date(product.offerEnd))+'"'+disabled+'></label>';
}
function openQuickPrice(id){
 if(!canManageProducts())return;
 const product=find(id);
 if(!product)return;
 showDialog(dialogHead('Preço e oferta',product.name||'Sem título')+'<form id="quickpriceform" data-id="'+esc(product.id)+'" class="form" novalidate><div class="fields">'+priceOfferFields(product,'quick')+'</div>'+errorBox('quickpriceerror')+'<div class="admin-dialog-actions"><button class="btn out" type="button" data-close>Cancelar</button><button class="btn" type="submit">Salvar preço e oferta</button></div></form>');
}
async function saveQuickPrice(form){
 const product=find(form.dataset.id);
 if(!product||!canManageProducts())return;
 clearError('#quickpriceerror');
 await operation(async isActive=>{
  const draft=clone(product);
  draft.price=parseMoney(form.elements.price.value)??'';
  draft.old=parseMoney(form.elements.old.value)??'';
  draft.installments=Number(form.elements.installments.value);
  draft.interestFree=true;
  draft.offerStart=form.elements.offerStart.value||'';
  draft.offerEnd=form.elements.offerEnd.value||'';
  if(draft.price!==''&&(!Number.isFinite(Number(draft.price))||Number(draft.price)<=0))throw new Error('Informe um preço maior que zero ou deixe o campo vazio.');
  if(Number(draft.old)>0&&!Number(draft.price))throw new Error('Informe o preço de venda para usar o preço anterior.');
  if(Number(draft.old)>0&&Number(draft.old)<=Number(draft.price))throw new Error('O preço anterior precisa ser maior que o preço de venda.');
  if(!Number.isInteger(draft.installments)||draft.installments<1||draft.installments>10)throw new Error('O número de parcelas deve ficar entre 1 e 10, o padrão do site.');
  if(draft.offerStart&&draft.offerEnd&&draft.offerEnd<=draft.offerStart)throw new Error('A data de encerramento precisa ser depois da data de início da oferta.');
  const wasAnnounced=draft.listingState==='announced';
  const saved=await backend.saveListing(draft);
  if(!isActive())return;
  updateCache(saved);
  dialog.close();
  if(listRoutes.has(route))updateList();
  notify(wasAnnounced?'Preço e oferta salvos e loja atualizada.':'Preço e oferta salvos.');
 },'#quickpriceerror');
}

function quickSectionFields(product,section){
 const disabled=canManageProducts()?'':' disabled';
 if(section==='size'){
  const options=[...new Set([...Object.keys(sizes),product.size].filter(Boolean))];
  const measure=(key,label)=>'<label class="field" for="quick-'+key+'">'+label+'<input id="quick-'+key+'" name="'+key+'" type="number" inputmode="decimal" min="0.01" max="1000" step="any" value="'+esc(product[key]??'')+'"'+disabled+'></label>';
  return '<label class="field full" for="quick-size">Tamanho<select id="quick-size" name="size"'+disabled+'>'+opts(options,product.size||'')+'</select></label>'+measure('width','Largura (cm)')+measure('length','Comprimento (cm)')+measure('height','Altura (cm)')+'<p class="field full field-note">Confira as medidas reais deste tamanho. Para base king em duas peças, mantenha a largura cadastrada por peça quando for assim que a loja controla o produto.</p>';
 }
 if(section==='code'){
  return '<label class="field full" for="quick-sku"><span class="field-label">Código'+fieldHelpButton('code','código')+'</span><input id="quick-sku" name="sku" type="text" maxlength="80" value="'+esc(product.sku||'')+'" placeholder="Código interno da loja"'+disabled+'></label>'
  +'<label class="field full" for="quick-ean"><span class="field-label">Código de barras / EAN'+fieldHelpButton('ean','código de barras / EAN')+'</span><input id="quick-ean" name="ean" type="text" inputmode="numeric" maxlength="30" value="'+esc(product.ean||'')+'" placeholder="Opcional"'+disabled+'></label>';
 }
 return '<label class="field" for="quick-stock">Quantidade disponível<input id="quick-stock" name="stock" type="number" inputmode="numeric" min="0" max="1000000" step="1" required value="'+Number(product.stock||0)+'"'+disabled+'></label>'
 +'<label class="field" for="quick-minimum"><span class="field-label">Estoque mínimo'+fieldHelpButton('minimumStock','estoque mínimo')+'</span><input id="quick-minimum" name="minimum" type="number" inputmode="numeric" min="0" max="1000000" step="1" required value="'+Number(product.minimum||0)+'"'+disabled+'></label>'
 +'<p class="field full field-note">Para registrar venda, retirada ou reposição com observação e histórico, use “Ajustar estoque” na engrenagem do card.</p>';
}
function openQuickSection(id,section){
 if(!canManageProducts()||!['size','code','stock'].includes(section))return;
 const product=find(id);
 if(!product||product.deletedAt)return;
 const titles={size:'Tamanho e medidas',code:'Código',stock:'Estoque'};
 const saves={size:'Salvar tamanho',code:'Salvar código',stock:'Salvar estoque'};
 showDialog(dialogHead(titles[section],product.name||'Sem título')+'<form id="quicksectionform" data-id="'+esc(product.id)+'" data-section="'+section+'" class="form" novalidate><div class="fields">'+quickSectionFields(product,section)+'</div>'+errorBox('quicksectionerror')+'<div class="admin-dialog-actions"><button class="btn out" type="button" data-close>Cancelar</button><button class="btn" type="submit">'+saves[section]+'</button></div></form>');
}
async function saveQuickSection(form){
 const product=find(form.dataset.id),section=form.dataset.section;
 if(!product||!canManageProducts())return;
 clearError('#quicksectionerror');
 await operation(async isActive=>{
  const draft=clone(product);
  if(section==='size'){
   draft.size=form.elements.size.value;
   for(const key of ['width','length','height']){
    const raw=form.elements[key].value.trim();
    draft[key]=raw===''? '' : Number(raw);
    if(raw!==''&&(!Number.isFinite(draft[key])||draft[key]<=0||draft[key]>1000))throw new Error('Informe medidas maiores que zero, em centímetros, ou deixe o campo vazio.');
   }
  }else if(section==='code'){
   draft.sku=form.elements.sku.value.trim();
   draft.ean=form.elements.ean.value.trim();
   if(draft.sku&&products.some(item=>item.id!==draft.id&&norm(item.sku)===norm(draft.sku)))throw new Error('Já existe outro anúncio com este código. Confira o código interno da loja.');
   if(draft.ean&&!/^[0-9 -]+$/.test(draft.ean))throw new Error('O código de barras / EAN deve conter somente números.');
  }else if(section==='stock'){
   draft.stock=Number(form.elements.stock.value);
   draft.minimum=Number(form.elements.minimum.value);
   if(!Number.isInteger(draft.stock)||draft.stock<0||draft.stock>1000000)throw new Error('Informe uma quantidade de estoque inteira, de 0 em diante.');
   if(!Number.isInteger(draft.minimum)||draft.minimum<0||draft.minimum>1000000)throw new Error('Informe um estoque mínimo inteiro, de 0 em diante.');
  }else return;
  const wasAnnounced=draft.listingState==='announced';
  const saved=await backend.saveListing(draft);
  if(!isActive())return;
  updateCache(saved);
  dialog.close();
  if(listRoutes.has(route))updateList();
  const labels={size:'Tamanho e medidas salvos',code:'Código salvo',stock:'Estoque salvo'};
  notify(labels[section]+(wasAnnounced?' e loja atualizada.':'.'));
 },'#quicksectionerror');
}

function editor() {
  const saved = Boolean(current.updatedAt);
  const disabled = canManageProducts() ? '' : ' disabled';
  const info=section('info','Informações do anúncio','Identificação e categorias.',
    field('name','Nome do produto','text',[],true)+
    '<div class="field taxonomy-picker">'+field('brand','Marca','select',brandNames())+(canManageProducts()?'<button type="button" class="btn out small" data-open-brand-modal>+ Cadastrar marca</button>':'')+'</div>'+
    '<div class="field taxonomy-picker">'+field('cat','Categoria','select',categoryNames())+(canManageProducts()?'<button type="button" class="btn out small" data-open-category-modal>+ Cadastrar categoria</button>':'')+'</div>'+
    field('sku','Código')+field('ean','Código de barras / EAN')+field('description','Descrição comercial','textarea',[],true));
  const characteristics=section('characteristics','Características','Tamanho, tecnologia e materiais.',
    field('size','Tamanho','select',Object.keys(sizes))+field('type','Tecnologia','select',['Espuma','Molas ensacadas','Molas','Híbrido','Látex'])+field('comfort','Conforto','select',['Macio','Intermediário','Firme'])+field('density','Densidade')+field('width','Largura (cm)','number')+field('length','Comprimento (cm)','number')+field('height','Altura (cm)','number')+field('weight','Peso suportado por pessoa (kg)','number')+field('color','Cor / acabamento')+field('warranty','Garantia')+field('materials','Materiais','textarea',[],true)+field('features','Diferenciais','textarea',[],true));
  const prices=section('prices','Preços e ofertas','Preço, parcelamento e período de oferta.',priceOfferFields(current,'editor'));
  const stock=section('stock','Estoque','Quantidade visível somente à equipe da loja.',
    '<label class="field" for="editor-stock">Quantidade disponível<input id="editor-stock" name="stock" type="number" inputmode="numeric" value="'+Number(current.stock||0)+'" min="0" max="1000000" step="1" required'+disabled+'></label>'+field('minimum','Estoque mínimo','number')+'<div class="field full" id="stocknote"></div><div class="stock-editor-actions full"><p data-stock-move-note>'+(saved?'Para registrar uma saída ou entrada com observação, use uma movimentação de estoque.':'Para movimentar com observação, salve o rascunho primeiro.')+'</p><button type="button" class="btn out" data-editor-stock-move data-move="'+esc(current.id)+'"'+(!saved?' disabled':disabled)+'>Registrar venda ou reposição</button></div><details class="stock-history full"><summary>Histórico recente de estoque</summary><div id="history"></div></details>');
  const photos=section('photos','Fotos do produto','A primeira imagem é a capa.',
    '<p>Adicione até 6 fotos. A primeira é a capa que aparecerá na loja.</p><div id="photos"></div>'+(canManageProducts()?'<label class="upload" for="upload">Adicionar fotos<input type="file" id="upload" accept="image/png,image/jpeg,image/webp" multiple><small>JPEG, PNG ou WebP · até 20 MiB por arquivo</small></label><details class="photo-url-disclosure"><summary>Adicionar foto por endereço</summary><div class="urlrow"><input id="photo-url" type="url" maxlength="2048" placeholder="https://..." aria-label="URL da imagem"><button class="btn out" type="button" id="add-url">Adicionar URL</button></div></details>':''),false);
  const variations=section('variations','Variações','Vincule versões do mesmo modelo a uma família.', '<label class="field full" for="product-group-select">Família do produto<select name="productGroupId" id="product-group-select" data-brand-id="'+esc(brands.find(item=>item.name===current.brand)?.id??'')+'"'+disabled+'>'+groupOptions()+'</select></label><p class="field full">Cada tamanho mantém fotos, preço, estoque e histórico próprios. A vinculação só aparece na loja depois de publicar o anúncio.</p><div class="field full"><button class="btn out small" type="button" data-create-group'+disabled+'>Criar família</button></div>');
  const carousel=section('carousel','Destaque no carrossel','Posição e prévia no carrossel principal.',
    '<div id="carousel-editor-panel">'+carouselHighlightMarkup()+'</div>',false);
  const actions=canManageProducts()?'<div class="editor-actionbar"><span id="editor-save-state" role="status"></span><div class="editor-actions"><button class="btn out" type="button" data-save>'+(current.listingState==='announced'?'Salvar e atualizar a loja':'Salvar rascunho')+'</button><button class="btn" type="button" data-publish>Revisar e publicar</button></div></div>':'';
  return '<div class="head editor-heading"><div><a href="#/anuncios">← Voltar aos anúncios</a><h1>'+(canManageProducts()?saved?'Editar anúncio':'Novo anúncio':'Consultar anúncio')+'</h1><p>Prepare as informações, fotos, preço e estoque. Revise antes de publicar na loja.</p></div>'+(saved?pill(current):'<span class="pill">Novo rascunho</span>')+'</div>'+errorBox('editorerror')+'<div class="editor"><form id="editorform" class="form" novalidate><nav class="editor-jump" aria-label="Seções do anúncio">'+[['info','Informações'],['photos','Fotos'],['prices','Preços'],['stock','Estoque'],['characteristics','Características'],['variations','Variações'],['carousel','Carrossel']].map(([key,label])=>'<button type="button" data-jump="'+key+'" aria-controls="editor-section-'+key+'">'+label+'</button>').join('')+'</nav>'+info+photos+prices+stock+characteristics+variations+carousel+'</form><div class="sidepreview"><div class="card"><h2>Prévia do anúncio</h2><div id="livepreview"></div><button class="btn out editor-full-preview" type="button" data-editor-preview>Abrir prévia completa</button></div><div class="card publication-note"><h3>Rascunho e publicação</h3><p>'+(current.listingState==='announced'?'Este anúncio já está na loja: salvar atualiza a página principal na hora, inclusive as fotos removidas.':'Salvar guarda seu trabalho no painel. Para atualizar a loja, confira a prévia e use “Revisar e publicar”.')+'</p></div>'+(canManageProducts()&&saved?'<div class="card editor-other-actions"><h3>Outras ações</h3><button type="button" class="btn out" data-duplicate="'+esc(current.id)+'">Duplicar anúncio</button>'+(['announced','zero'].includes(listingSection(current))?'<button class="btn out" type="button" data-share-product="'+esc(current.id)+'">Compartilhar produto</button>':'')+'<button type="button" class="btn out admin-delete-button" data-delete-id="'+esc(current.id)+'">Mover para excluídos</button></div>':'')+'</div></div>'+actions;
}

function previewMarkup(p, index = 0) {
  const images = p.images || [];
  const available = Number(p.stock) > 0;
  const old=(!p.offerStart||Date.parse(p.offerStart)<=Date.now())&&(!p.offerEnd||Date.parse(p.offerEnd)>Date.now())?Number(p.old):0;
  return '<div class="previewpic">' + pic(images[index] || images[0], p.name) + (images.length > 1 ? '<div class="dots">' + images.map((_, n) => '<button type="button" data-preview-index="' + n + '" aria-label="Foto ' + (n + 1) + '" class="' + (index === n ? 'active' : '') + '"></button>').join('') + '</div>' : '') + '</div><div class="previewinfo"><small>' + esc(p.brand) + ' · ' + esc(p.size) + '</small><strong>' + esc(p.name || 'Nome do produto') + '</strong>' + (available ? (Number(p.price)>1 && old > Number(p.price) ? '<div class="old">' + money(old) + '</div>' : '') + '<div class="price">' + money(p.price) + '</div>'+''+'<button class="btn" disabled>Adicionar à seleção</button>' : '<strong style="color:#78664f">Indisponível</strong><small>Aguarde a reposição</small><button class="btn out" disabled>Produto indisponível</button>') + '</div>';
}

function syncForm() {
  const form = $('#editorform');
  if (!form || !current || !canManageProducts()) return;
  for (const el of form.elements) {
    if (!el.name || el.name === 'carouselSlot') continue;
    if(el.name==='productGroupId'){current.productGroupId=el.value||null;continue;}
    if(el.hasAttribute('data-money')){try{current[el.name]=parseMoney(el.value)??'';el.setCustomValidity('');}catch(error){current[el.name]=el.value;el.setCustomValidity(error.message);}continue;}
    current[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? el.value === '' ? '' : Number(el.value) : el.value;
  }
}

let carouselPreviewMode='desktop';
function carouselSlots(){
  return products.filter(p=>!p.deletedAt&&Number.isInteger(p.carouselPosition)&&p.carouselPosition>=1).sort((a,b)=>a.carouselPosition-b.carouselPosition);
}
function carouselPreviewHtml(p){
  const activeOld=Number(p.price)>1&&(!p.offerStart||Date.parse(p.offerStart)<=Date.now())&&(!p.offerEnd||Date.parse(p.offerEnd)>Date.now())&&Number(p.old)>Number(p.price)?Number(p.old):0;
  const hasPrice=Number(p.price)>1;
  return '<div class="carousel-preview-stage '+(carouselPreviewMode==='mobile'?'is-mobile':'is-desktop')+'">'
    +'<div class="carousel-preview-hero">'
    +'<div class="carousel-preview-copy">'
    +'<div class="carousel-preview-eyebrow">'+(activeOld?'Oferta especial':'Destaque')+'</div>'
    +'<strong>'+esc(p.name||'Nome do produto')+'</strong>'
    +'<div class="carousel-preview-line"></div>'
    +(activeOld?'<div class="carousel-preview-old">'+money(activeOld)+'</div>':'')
    +'<div class="carousel-preview-price">'+money(p.price)+'</div>'
    +'<p>'+esc(p.size||'Tamanho')+' · '+esc(p.type||'Tecnologia')+'<br>'+''+'</p>'
    +'<span class="btn small">'+(activeOld?'Conhecer oferta':'Conhecer destaque')+'</span>'
    +'</div>'
    +'<div class="carousel-preview-photo">'+pic(p.images?.[0],p.name)+'</div>'
    +'</div></div>';
}
function carouselHighlightMarkup(){
  if(!current)return '';
  const disabled=canManageProducts()?'':' disabled';
  const slots=carouselSlots();
  const maxPos=slots.reduce((m,s)=>Math.max(m,s.carouselPosition),0);
  const nextPos=maxPos+1;
  const selected=current.draftCarouselPosition?Number(current.draftCarouselPosition):null;
  const list=slots.map(item=>{
    const isSelf=item.id===current.id;
    const checked=selected===item.carouselPosition;
    return '<label class="carousel-slot-option'+(checked?' selected':'')+'">'
      +'<input type="radio" name="carouselSlot" value="'+item.carouselPosition+'" '+(checked?'checked':'')+disabled+' data-occupant-id="'+esc(item.id)+'" data-occupant-name="'+esc(item.name)+'">'
      +pic(item.images?.[0],item.name)
      +'<span><strong>Posição '+(item.carouselPosition+1)+'</strong><small>'+esc(item.name)+(isSelf?' (este produto)':'')+'</small></span>'
      +'</label>';
  }).join('');
  const newSelected=selected===nextPos||(selected&&!slots.some(s=>s.carouselPosition===selected));
  const customPos=newSelected&&selected?selected:nextPos;
  return '<p>Alterações no carrossel entram na vitrine somente após <strong>Revisar e publicar</strong>. Salvar rascunho não altera a loja.</p>'
    +'<label class="check"><input type="checkbox" id="carousel-enabled" '+(selected?'checked':'')+disabled+'> Exibir este produto no carrossel principal</label>'
    +'<div class="carousel-slots">'
    +'<div class="carousel-slot-fixed"><strong>Posição 1 · Institucional Eletro Armin</strong><small>Fixa e protegida (8s)</small></div>'
    +(selected?'<div class="carousel-slot-list">'+list
      +'<label class="carousel-slot-option'+(newSelected?' selected':'')+'"><input type="radio" name="carouselSlot" value="'+customPos+'" '+(newSelected?'checked':'')+disabled+'><span class="carousel-slot-new">+</span><span><strong>Posição '+(customPos+1)+' (nova ao final)</strong><small>Adicionar novo slide ao carrossel</small></span></label>'
      +'</div>':'')
    +'</div>'
    +'<div class="carousel-preview-box">'
    +'<div class="carousel-preview-head"><strong>Prévia no carrossel</strong><div class="carousel-preview-modes"><button type="button" class="btn small '+(carouselPreviewMode==='desktop'?'':'out')+'" data-carousel-mode="desktop">Desktop</button><button type="button" class="btn small '+(carouselPreviewMode==='mobile'?'':'out')+'" data-carousel-mode="mobile">Celular</button></div></div>'
    +carouselPreviewHtml(current)
    +'</div>';
}
function refreshCarouselEditor(){
  const panel=$('#carousel-editor-panel');
  if(panel)panel.innerHTML=carouselHighlightMarkup();
  updatePublishState();
  updateEditorSummaries();
}

function updatePreview() {
  if (!current) return;
  const groupSelect=$('#product-group-select');
  if(groupSelect){
    const brandId=brands.find(item=>item.name===current.brand)?.id;
    const family=groups.find(item=>item.id===current.productGroupId);
    const invalidFamily=Boolean(current.productGroupId&&(!family||String(family.brand_id)!==String(brandId)));
    if(invalidFamily)current.productGroupId=null;
    if(invalidFamily||groupSelect.dataset?.brandId!==String(brandId??'')){
      groupSelect.innerHTML=groupOptions();
      if(groupSelect.dataset)groupSelect.dataset.brandId=String(brandId??'');
    }
  }
  const preview = $('#livepreview');
  if (preview) preview.innerHTML = previewMarkup(current, Math.min(photoIndex, Math.max(0, current.images.length - 1)));
  const carouselPreview = $('#carousel-editor-panel .carousel-preview-stage');
  if (carouselPreview) carouselPreview.outerHTML = carouselPreviewHtml(current);
  const note = $('#stocknote');
  if (note) note.innerHTML = Number(current.stock) > 0 ? '<span class="pill">Disponível para venda</span>' : '<span class="pill zero">Sem estoque · preço oculto na prévia</span>';
  updatePublishState();
  updateEditorSummaries();
  const history = $('#history');
  if (history) history.innerHTML = '<small>Movimentações de estoque</small>' + (current.history || []).slice(0, 6).map(m => '<div>' + esc(m.reason) + ' · ' + esc(m.delta > 0 ? '+' + m.delta : m.delta) + ' un. · ' + esc(new Date(m.date).toLocaleString('pt-BR')) + '</div>').join('');
}

function updateEditorSummaries(){
  if(!current)return;
  const summaries={
    info:[current.name||'Nome do produto',current.brand,current.cat].filter(Boolean).join(' · '),
    characteristics:[current.size,current.type,current.comfort].filter(Boolean).join(' · ')||'Tamanho, tecnologia e materiais',
    prices:money(current.price)+' · '+(Number(current.installments)>=1&&Number(current.installments)<=10?Number(current.installments):10)+'x sem juros',
    stock:Number(current.stock||0)+' un. disponíveis · Mínimo '+Number(current.minimum||0),
    photos:current.images.length+' de 6 fotos'+(current.images.length?' · Primeira foto como capa':' · Adicione a foto de capa'),
    variations:groups.find(item=>item.id===current.productGroupId)?.name||'Sem família',
    carousel:current.draftCarouselPosition?'Posição '+(Number(current.draftCarouselPosition)+1)+' (após institucional)':'Não exibido no carrossel'
  };
  document.querySelectorAll('[data-editor-summary]').forEach(el=>el.textContent=summaries[el.dataset.editorSummary]);
  const state=$('#editor-save-state');
  if(state){const changed=JSON.stringify(current)!==editorBaseline;state.textContent=changed?'Alterações não salvas':!current.updatedAt?'Novo rascunho':current.listingState==='announced'&&!hasUnpublishedChanges(current,brands)?'Versão publicada':'Rascunho salvo';state.classList.toggle('has-changes',changed);}
}

function showPhotos() {
  const photos = $('#photos');
  if (!photos || !current) return;
  photos.innerHTML = '<div class="photo-grid">' + current.images.map((ref, i) => '<div class="photo">' + pic(ref, 'Foto ' + (i + 1)) + '<small>' + (i === 0 ? 'Capa' : 'Foto ' + (i + 1)) + '</small>' + (canManageProducts() ? '<div class="photo-actions">' + (i ? '<button type="button" data-photo-cover="' + i + '">Capa</button><button type="button" data-photo-up="' + i + '">←</button>' : '') + (i < current.images.length - 1 ? '<button type="button" data-photo-down="' + i + '">→</button>' : '') + '<button type="button" data-photo-remove="' + i + '">Remover</button></div>' : '') + '</div>').join('') + '</div>';
  updatePreview();
}

function renderEditor(preserveBaseline=false) { if(!preserveBaseline||!editorBaseline)editorBaseline=JSON.stringify(current); main.innerHTML = editor(); showPhotos();const back=main.querySelector('a[href="#/anuncios"]');if(back)back.href=navigation().get('editor-origin')?.hash||'#/anuncios'; }


const feedbackRoleNames={vendedor:'Vendedor interno',vendedor_interno:'Vendedor interno',motorista:'Motorista de entregas',ajudante:'Ajudante de entregas',ajudante_interno:'Ajudante interno da loja'};
function renderFeedbackPeople(people){
  const list=$('#feedback-people-list');if(!list)return;
  list.innerHTML=(people||[]).map(person=>'<article class="team-member"><div class="team-member-details"><strong>'+esc(person.name)+'</strong><div class="team-badges"><span class="pill team-role">'+esc(feedbackRoleNames[person.role]||person.role)+'</span><span class="pill team-status'+(!person.active?' zero':'')+'">'+(person.active?'Recebendo avaliações':'Desativado')+'</span><span class="pill">Sem acesso ao painel</span></div></div><div class="teamactions feedback-person-actions"><button class="btn out small" type="button" data-feedback-person-edit="'+esc(person.id)+'" data-active="'+person.active+'" data-name="'+esc(person.name)+'" data-role="'+esc(person.role)+'" data-sort="'+Number(person.sort_order||0)+'">Editar</button><button class="btn out small" type="button" data-feedback-person-toggle="'+esc(person.id)+'" data-active="'+person.active+'" data-name="'+esc(person.name)+'" data-role="'+esc(person.role)+'" data-sort="'+Number(person.sort_order||0)+'">'+(person.active?'Desativar':'Reativar')+'</button><button class="btn out small admin-delete-button" type="button" data-feedback-person-delete="'+esc(person.id)+'" data-name="'+esc(person.name)+'">Excluir</button></div></article>').join('')||'<p>Nenhum perfil só de feedback ainda. Toque em “Adicionar colaborador” para cadastrar vendedores internos, ajudantes internos da loja, o motorista e o ajudante de entregas.</p>';
}
function resetFeedbackPersonForm(){
  const form=$('#feedbackperson');if(form){form.reset();delete form.dataset.editingId;delete form.dataset.active;delete form.dataset.sort;const submit=form.querySelector('button[type="submit"]');if(submit)submit.textContent='Criar perfil de feedback';}
  const addBox=$('#feedback-people-add');if(addBox){addBox.open=false;const summary=addBox.querySelector('summary');if(summary)summary.textContent='Adicionar colaborador';}
}
async function saveFeedbackPersonForm(form){
  if(!isAdmin()||!form.reportValidity())return;
  const data=new FormData(form);
  const editingId=form.dataset.editingId||'';
  await operation(async isActive=>{
    await backend.saveFeedbackPerson(editingId
      ? {id:editingId,name:String(data.get('name')),role:String(data.get('role')),active:form.dataset.active==='true',sort_order:Number(form.dataset.sort||0)}
      : {name:String(data.get('name')),role:String(data.get('role')),active:true,sort_order:0});
    if(!isActive())return;
    resetFeedbackPersonForm();
    notify(editingId?'Colaborador atualizado. As avaliações antigas mantêm o nome e a função do dia.':'Perfil de feedback criado. Já aparece para o cliente escolher.');
    renderFeedbackPeople(await backend.loadFeedbackPeople());
  },'#feedbackpeopleerror');
}
async function renderTeam() {
  const requestEpoch=epoch;
  if(!isAdmin()){main.innerHTML='<section class="card"><h1>Acesso restrito</h1><p>Somente administradores podem gerenciar a equipe.</p></section>';return;}
  const creating=location.hash==='#/equipe/novo';
  main.innerHTML='<div class="head"><div>'+(creating?'<a href="#/equipe">← Equipe</a>':'')+'<h1>'+(creating?'Adicionar vendedor':'Equipe')+'</h1><p>'+(creating?'Crie o acesso de uma pessoa à equipe da loja.':'Consulte os contatos e gerencie quem pode acessar o painel.')+'</p></div>'+(!creating?'<a class="btn" href="#/equipe/novo">+ Adicionar vendedor</a>':'')+'</div>'+(creating?'<section class="card team-create-card"><h2>Dados de acesso</h2><form id="teamcreate" class="form"><div class="fields"><label class="field full">Nome completo<input name="name" autocomplete="name" minlength="2" maxlength="100" required></label><label class="field">E-mail do vendedor<input name="email" type="email" autocomplete="email" maxlength="254" required></label><label class="field">WhatsApp comercial com DDD (opcional)<input name="phone" type="tel" autocomplete="tel" maxlength="30" placeholder="(51) 99999-9999"></label><label class="field full">Senha temporária<input name="password" type="password" autocomplete="new-password" minlength="10" maxlength="72" required></label></div><p>Vendedores podem gerenciar anúncios, fotos e estoque. Apenas administradores gerenciam a equipe.</p><p>A pessoa poderá trocar a senha pelo menu da conta. Sem WhatsApp cadastrado, deverá completar o perfil no primeiro acesso.</p>'+errorBox('teamerror')+'<div class="form-actions"><a class="btn out" href="#/equipe">Cancelar</a><button class="btn" type="submit">Criar conta de vendedor</button></div></form></section>':'<section class="card team-directory"><div class="listheading"><h2>Contas da equipe</h2><small id="team-count"></small></div>'+errorBox('teamloaderror')+'<div id="team-list" aria-live="polite"><p>Carregando equipe…</p></div></section>'+(creating?'':'<section class="card team-directory" style="margin-top:16px"><div class="listheading"><h2>Perfis só de feedback</h2><small>sem acesso ao painel</small></div><p>Vendedor interno, ajudante interno da loja, motorista de entregas e ajudante de entregas: aparecem para o cliente escolher em “Como foi pra você?” e recebem avaliações, mas <strong>não têm login nem acesso ao painel</strong>. Desativar um perfil não apaga o histórico de avaliações dele. Vendedores com conta no painel já aparecem para o cliente quando estão marcados como contato de venda.</p>'+errorBox('feedbackpeopleerror')+'<div id="feedback-people-list" aria-live="polite"><p>Carregando perfis…</p></div><details class="commercial-disclosure feedback-people-add" id="feedback-people-add"><summary>Adicionar colaborador</summary><form id="feedbackperson" class="form"><div class="fields"><label class="field">Nome<input name="name" maxlength="100" required placeholder="Ex.: Carlos"></label><label class="field">Função<select name="role"><option value="vendedor_interno">Vendedor interno</option><option value="motorista">Motorista de entregas</option><option value="ajudante">Ajudante de entregas</option><option value="ajudante_interno">Ajudante interno da loja</option></select></label></div><div class="form-actions"><button class="btn out" type="button" data-feedback-person-cancel>Cancelar</button><button class="btn" type="submit">Criar perfil de feedback</button></div></form></details></section>'));
  try{
    const members=await backend.loadTeam();
    if(requestEpoch!==epoch||route!=='equipe'||!isAdmin())return;
    teamMembers=members||[];
    const list=$('#team-list');
    if(list)list.innerHTML=teamMembers.map(member=>'<article class="team-member"><div class="team-member-details"><strong>'+esc(member.full_name||member.email)+(member.user_id===identity.id?' <small>(você)</small>':'')+'</strong><p>'+esc(member.email)+'</p><div class="team-badges"><span class="pill team-role">'+(member.role==='admin'?'Administrador':'Vendedor')+'</span><span class="pill team-status'+(!member.active?' zero':'')+'">'+(member.active?'Conta ativa':'Conta inativa')+'</span>'+(member.sales_contact?'<span class="pill team-sales">Contato de venda</span>':'')+'</div><p>WhatsApp: '+esc(member.phone?formatPhoneInput(member.phone):'Aguardando cadastro')+'</p></div><button class="btn out small" type="button" data-team-id="'+esc(member.user_id)+'">Gerenciar conta</button></article>').join('')||'<p>Nenhuma conta cadastrada.</p>';
    const count=$('#team-count');if(count)count.textContent=teamMembers.filter(member=>member.active).length+' ativas · '+teamMembers.length+' no total';
    if(!creating){try{const people=await backend.loadFeedbackPeople();if(requestEpoch===epoch&&route==='equipe')renderFeedbackPeople(people);}catch(error){const el=$('#feedback-people-list');if(el)el.innerHTML='<p>Não foi possível carregar os perfis de feedback.</p>';}}
  }catch(error){if(requestEpoch===epoch&&route==='equipe'){if(['AUTH_REQUIRED','ACCESS_DENIED'].includes(error.code))clearSession(errorMessage(error));else{const list=$('#team-list');if(list)list.innerHTML='<p>Não foi possível carregar a equipe.</p><button class="btn out" type="button" data-team-retry>Tentar novamente</button>';showError(creating?'#teamerror':'#teamloaderror',error);}}}
}

async function createTeamAccount(form) {
  if(!isAdmin()||!form.reportValidity())return;
  const data=new FormData(form);
  const fullName=String(data.get('name')||'').trim();
  const normalized=fullName.toLowerCase();
  const create=async confirmedIsActive=>{
   const task=async isActive=>{
    await backend.createStaff({name:String(data.get('name')),email:String(data.get('email')),password:String(data.get('password')),phone:String(data.get('phone'))});
    if(!isActive())return;
    form.elements.password.value='';if(dialog.open)dialog.close();notify('Conta de vendedor criada.');location.hash='/equipe';
   };
   // A confirmação já roda dentro de operation(); chamar operation() de novo
   // retornaria na hora por mutationBusy e a conta nunca seria criada.
   if(confirmedIsActive)await task(confirmedIsActive);
   else await operation(task,'#teamerror');
  };
  if(normalized&&teamMembers.some(m=>m.active&&String(m.full_name||'').trim().toLowerCase()===normalized)){
    openConfirmAction({title:'Nome já existe na equipe',description:'Já existe uma conta ativa com o nome "'+fullName+'". Se dois vendedores tiverem o mesmo nome, não será possível entrar apenas pelo nome (será necessário usar o e-mail). Deseja criar mesmo assim?',actionLabel:'Criar mesmo assim',danger:false,errorTarget:'#confirmerror',run:async isActive=>{await create(isActive);}});
    return;
  }
  await create();
}
function openTeamAccess(id) {
  if(!isAdmin())return;
  const member=teamMembers.find(p=>p.user_id===id);if(!member)return;
  const self=String(id).toLowerCase()===String(identity.id).toLowerCase(),protectedAccess=self?' disabled aria-describedby="self-access-note"':'';
  showDialog(dialogHead('Gerenciar conta',member.full_name||member.email)+'<form id="teamaccess" data-id="'+esc(id)+'" class="form"><p class="settings-lock-note" data-team-lock-note>Dados protegidos contra alteração acidental. Toque em “Editar” para liberar os campos.</p><fieldset class="settings-fields" data-team-fields disabled><div class="fields"><label class="field full">Nome completo<input name="fullName" type="text" minlength="2" maxlength="100" value="'+esc(member.full_name||'')+'" required></label><label class="field full">WhatsApp comercial com DDD (opcional)<input name="phone" type="tel" maxlength="30" value="'+esc(formatPhoneInput(member.phone))+'"></label></div><p>Deixe o WhatsApp vazio para manter o número atual.</p><div class="fields"><label class="field">Papel da conta<select name="role"'+protectedAccess+'><option value="seller" '+(member.role==='seller'?'selected':'')+'>Vendedor</option><option value="admin" '+(member.role==='admin'?'selected':'')+'>Administrador</option></select></label><label class="check"><input type="checkbox" name="active" '+(member.active?'checked':'')+protectedAccess+'> Conta ativa</label><label class="check"><input type="checkbox" name="salesContact" '+(member.sales_contact?'checked':'')+'> Aparecer como contato de venda para os clientes</label></div><p>Marcado, a pessoa aparece na escolha de vendedor do carrinho e recebe as solicitações no WhatsApp — mesmo sendo administradora. Desmarcado, não aparece para os clientes.</p>'+(self?'<p class="notice" id="self-access-note">Sua própria permissão de administrador e seu acesso ficam protegidos. Você pode atualizar seu nome, WhatsApp e senha.</p>':'<p>Administradores também podem criar contas e gerenciar acessos. As alterações serão aplicadas ao salvar.</p>')+'<details id="team-password-box" class="checkout-options"><summary>Alterar senha</summary><label class="field">Nova senha<input name="password" type="password" minlength="10" maxlength="72" autocomplete="new-password" placeholder="Digite a nova senha"></label></details></fieldset>'+errorBox('teamaccesserror')+'<div class="admin-dialog-actions"><button class="btn out" type="button" data-close>Fechar</button><button class="btn" type="button" data-team-edit>Editar</button><button class="btn out" type="button" data-team-cancel-edit hidden>Cancelar edição</button><button class="btn" type="submit" data-team-save hidden>Salvar conta</button></div>'+(!self?'<div class="team-danger-zone" data-team-danger hidden><button type="button" class="btn out admin-delete-button" data-delete-staff="'+esc(id)+'">Desativar conta</button></div>':'')+'</form>');
}
async function saveTeamAccess(form) {
  if(!isAdmin()||!form.reportValidity())return;
  const self=String(form.dataset.id).toLowerCase()===String(identity.id).toLowerCase();
  const member=(typeof teamMembers!=='undefined'?teamMembers:[]).find(p=>p.user_id===form.dataset.id);
  const payload={userId:form.dataset.id,fullName:form.elements.fullName?.value?.trim()||'',role:self?'admin':form.elements.role.value,active:self?true:form.elements.active.checked,phone:form.elements.phone.value,salesContact:!!form.elements.salesContact?.checked,password:form.elements.password?.value||''};
  const save=async confirmedIsActive=>{
   const task=async isActive=>{
    await backend.updateStaff(payload);
    if(!isActive())return;if(dialog.open)dialog.close();notify('Acesso atualizado. Papel: '+(payload.role==='admin'?'Administrador':'Vendedor')+'.');await renderTeam();
   };
   // A confirmação já roda dentro de operation(); chamar operation() de novo
   // retornaria na hora por mutationBusy e o papel nunca seria alterado.
   if(confirmedIsActive)await task(confirmedIsActive);
   else await operation(task,'#teamaccesserror');
  };
  const roleChanged=member&&!self&&payload.role!==member.role;
  const deactivating=member&&member.active&&!payload.active;
  if(roleChanged||deactivating){
   const parts=[];if(roleChanged)parts.push('mudar o papel para '+(payload.role==='admin'?'Administrador':'Vendedor'));if(deactivating)parts.push('desativar a conta (a pessoa perde o acesso ao painel)');
   openConfirmAction({title:'Confirmar alteração de acesso',description:'Você vai '+parts.join(' e ')+' de "'+(member.full_name||member.email)+'". Confirmar?',actionLabel:'Confirmar e salvar',danger:deactivating,run:async isActive=>{await save(isActive);}});
   return;
  }
  await save();
}

function brandCatalogRows() {
  if (!brands.length) return '<p>Nenhuma marca cadastrada.</p>';
  return '<div class="teamlist">' + brands.map(b => '<article class="teamitem"><div><strong>' + esc(b.name) + '</strong><small>' + esc(b.website || 'Sem site informado') + (b.logo_url ? ' · Logo configurada' : '') + '</small></div><div class="teamactions"><button type="button" class="btn out small admin-delete-button" data-delete-brand="' + Number(b.id) + '">Excluir</button></div></article>').join('') + '</div>';
}

function categoryCatalogRows() {
  if (!categories.length) return '<p>Nenhuma categoria cadastrada.</p>';
  return '<div class="teamlist">' + categories.map(c => '<article class="teamitem"><div><strong>' + esc(c.name) + '</strong><small>' + esc(c.description || 'Sem descrição') + '</small></div><div class="teamactions"><button type="button" class="btn out small admin-delete-button" data-delete-category="' + Number(c.id) + '">Excluir</button></div></article>').join('') + '</div>';
}

function taxonomyFields(kind){
  const brand=kind==='brand';
  return '<label class="field">Nome da '+(brand?'marca':'categoria')+'<input name="name" type="text" maxlength="100" required placeholder="'+(brand?'Ex.: Gazin, Inducol':'Ex.: Travesseiros, Protetores')+'"></label>'+
    (brand?'<label class="field">Site oficial (opcional)<input name="website" type="url" maxlength="2048" placeholder="https://..."><small>Use um endereço HTTPS, sem usuário ou senha.</small></label><label class="field">Logo (opcional)<input name="logoUrl" type="text" maxlength="2048" placeholder="https://... ou /marcas/logo.svg"><small>Endereço HTTPS ou arquivo da pasta /marcas/.</small></label>':'')+
    '<label class="field">Descrição (opcional)<textarea name="description" maxlength="2000" placeholder="Breve descrição da '+(brand?'marca':'categoria')+'"></textarea></label>';
}

function brandsPage() {
  return '<div class="head"><div><h1>Marcas</h1><p>Cadastre novas marcas de colchões e gerencie as opções disponíveis nos anúncios.</p></div></div>' +
    '<section class="card"><h2>Cadastrar nova marca</h2><form id="brandcreate" class="form">' +
    taxonomyFields('brand') +
    errorBox('branderror') +
    '<button class="btn" type="submit">Cadastrar marca</button></form></section>' +
    '<section class="card" style="margin-top:20px"><h2>Marcas cadastradas</h2><div id="brand-catalog-list">' + brandCatalogRows() + '</div></section>';
}

function categoriesPage() {
  return '<div class="head"><div><h1>Categorias</h1><p>Cadastre categorias de produtos como Colchões, Camas box, Bases e Acessórios.</p></div></div>' +
    '<section class="card"><h2>Cadastrar nova categoria</h2><form id="categorycreate" class="form">' +
    taxonomyFields('category') +
    errorBox('categoryerror') +
    '<button class="btn" type="submit">Cadastrar categoria</button></form></section>' +
    '<section class="card" style="margin-top:20px"><h2>Categorias cadastradas</h2><div id="category-catalog-list">' + categoryCatalogRows() + '</div></section>';
}

function openBrandCatalogModal() {
  showDialog(dialogHead('Cadastrar marca', 'A nova marca será selecionada neste anúncio.') +
    '<form id="brandcreate" class="form" data-modal-catalog="brand">' +
    taxonomyFields('brand') +
    errorBox('branderror') +
    '<div class="admin-dialog-actions"><button class="btn out" type="button" data-close>Fechar</button><button class="btn" type="submit">Cadastrar marca</button></div>' +
    '</form>' +
    '<details class="taxonomy-existing"><summary>Consultar marcas cadastradas</summary><div id="brand-catalog-list">' + brandCatalogRows() + '</div></details>');
}

function openCategoryCatalogModal() {
  showDialog(dialogHead('Cadastrar categoria', 'A nova categoria será selecionada neste anúncio.') +
    '<form id="categorycreate" class="form" data-modal-catalog="category">' +
    taxonomyFields('category') +
    errorBox('categoryerror') +
    '<div class="admin-dialog-actions"><button class="btn out" type="button" data-close>Fechar</button><button class="btn" type="submit">Cadastrar categoria</button></div>' +
    '</form>' +
    '<details class="taxonomy-existing"><summary>Consultar categorias cadastradas</summary><div id="category-catalog-list">' + categoryCatalogRows() + '</div></details>');
}

function syncEditorSelect(name, values, selectedValue) {
  const select = $('#editorform')?.elements.namedItem(name);
  if (!select) return;
  const nextVal = selectedValue && values.includes(selectedValue) ? selectedValue : select.value;
  select.innerHTML = opts(values, nextVal);
  if (current) current[name] = select.value;
  syncForm();
  updatePreview();
}

function render() {
  main.removeAttribute('aria-busy');
  if (!identity) { renderLogin(); return; }
  if (!dataReady) { if (loadError) renderLoadError(loadError); else renderLoading(); return; }
  const parts = (location.hash.slice(2) || 'inicio').split('/');
  stopRestore();closeMenus();
  route = parts[0];selecting=false;visibleHash=location.hash||'#/inicio';
  syncWorkspaceNavigation();
  if(!identity.phone&&!['perfil','senha'].includes(route)){location.replace('#/perfil');return;}
  const remembered=navigation().get(visibleHash);
  if(listRoutes.has(route)){const returning=lastListRoute===route||['editar','novo'].includes(lastListRoute);page=returning?remembered?.page||1:1;query=returning?remembered?.query||'':'';brand=returning?remembered?.brand||'':'';status=returning?remembered?.status||'':'';selectedStat=remembered?.selectedStat||'all';}
  lastListRoute=route;
  if(route==='logs'){current=null;$('#crumb').textContent='Logs e auditoria';syncWorkspaceNavigation();if(isAdmin())void audit.render(()=>{stopRestore=restoreNavigationPosition(remembered);});else main.innerHTML='<section class="card"><h1>Acesso restrito</h1><p>Somente administradores podem consultar a auditoria.</p></section>';return;}
  if(route==='perfil'||route==='senha'){current=null;$('#crumb').textContent=route==='perfil'?'Editar perfil':'Trocar senha';main.innerHTML=route==='perfil'?profilePage():passwordPage();stopRestore=restoreNavigationPosition(remembered);return;}

  if(route==='equipe'){ current=null;$('#crumb').textContent='Equipe';syncWorkspaceNavigation();void renderTeam();stopRestore=restoreNavigationPosition(remembered);return; }
  if(commercial?.handles(route)){current=null;$('#crumb').textContent=route==='configuracoes'?({loja:'Configurações · Loja',condicoes:'Configurações · Condições comerciais',entrega:'Configurações · Retirada e entrega',temas:'Configurações · Aparência e temas',tv:'Propagandas de Vitrine'})[parts[1]]||'Configurações da loja':({'marcas':'Marcas','categorias':'Categorias','familias':'Famílias de produtos','carrossel':'Carrossel da página inicial','avaliacoes':'Avaliações dos clientes','colecoes':'Catálogos personalizados','entregas':'Entregas e fretes','estatisticas':'Estatísticas','vitrine':'Propagandas de Vitrine'})[route];syncWorkspaceNavigation();void commercial.render(route);stopRestore=restoreNavigationPosition(remembered);return;}
  if(route==='marcas'){ current=null;$('#crumb').textContent='Marcas';syncWorkspaceNavigation();main.innerHTML=brandsPage();stopRestore=restoreNavigationPosition(remembered);return; }
  if(route==='categorias'){ current=null;$('#crumb').textContent='Categorias';syncWorkspaceNavigation();main.innerHTML=categoriesPage();stopRestore=restoreNavigationPosition(remembered);return; }
  current = route === 'novo' && canManageProducts() ? blank() : route === 'editar' ? find(decodeURIComponent(parts[1] || '')) : null;
  if(current&&route==='novo')newEditorId=current.id;
  photoIndex = 0;
  $('#crumb').textContent = listingLabels[routeSections[route]]||({ inicio: 'Visão geral', anuncios: 'Anúncios', estoque: 'Estoque', rascunhos: 'Rascunhos', novo: 'Novo anúncio', editar: 'Editar anúncio' })[route] || 'Visão geral';
  syncWorkspaceNavigation();
  if (current) renderEditor();
  else if (route === 'editar' || route === 'novo') main.innerHTML = '<section class="card empty"><h1>' + (route === 'novo' ? 'Acesso restrito' : 'Anúncio não encontrado') + '</h1><p>' + (route === 'novo' ? 'Somente administradores podem criar anúncios.' : 'O anúncio pode ter sido excluído ou não estar disponível para sua conta.') + '</p><a class="btn" href="#/anuncios">Voltar aos anúncios</a></section>';
  else if (route === 'inicio') { main.innerHTML = overviewPage(); }
  else { main.innerHTML = listPage(); updateList(); }
  $('#side').classList.remove('open');
  stopRestore=restoreNavigationPosition(remembered);
}

function updateCache(product) {
  const index = products.findIndex(p => p.id === product.id);
  if (index < 0) products.push(clone(product));
  else products[index] = clone(product);
}

async function operation(task, errorTarget) {
  if (mutationBusy || !identity) return false;
  mutationBusy = true;
  const requestEpoch = epoch;
  const controls = new Map([...document.querySelectorAll('#main button, #main input, #main select, #main textarea, #preview button, #preview input, #preview select, #preview textarea, #admin-account button')].map(el => [el, el.disabled]));
  for (const el of controls.keys()) el.disabled = true;
  main.setAttribute('aria-busy', 'true');
  dialog.setAttribute('aria-busy', 'true');
  try {
    await task(() => requestEpoch === epoch && Boolean(identity));
    return requestEpoch === epoch && Boolean(identity);
  } catch (error) {
    if (requestEpoch === epoch && identity) {
      if (error?.code === 'AUTH_REQUIRED' || error?.code === 'ACCESS_DENIED') clearSession(errorMessage(error));
      else showError(errorTarget, error);
    }
    return false;
  } finally {
    mutationBusy = false;
    for (const [el, disabled] of controls) if (el.isConnected) el.disabled = disabled;
    main.removeAttribute('aria-busy');
    dialog.removeAttribute('aria-busy');
    updatePublishState();
  }
}

async function persistCurrent(isActive) {
  if (!current || !canManageProducts()) throw new Error('Sua conta não pode editar anúncios.');
  const draft = clone(current);
  if (draft.price !== '' && draft.price != null && (!Number.isFinite(Number(draft.price)) || Number(draft.price) <= 0)) throw new Error('Informe um preço maior que zero ou deixe o campo vazio.');
  if (Number(draft.old) > 0 && Number(draft.old) <= Number(draft.price)) throw new Error('O preço anterior precisa ser maior que o preço de venda.');
  const saved = await backend.saveListing(draft);
  if (!isActive()) return null;
  updateCache(saved);
  if (current?.id === draft.id) current = clone(saved);
  editorBaseline=JSON.stringify(saved);if(newEditorId===saved.id)newEditorId='';
  if (route === 'novo' && current?.id === saved.id) {
    history.replaceState(null, '', '#/editar/' + encodeURIComponent(saved.id));
    route = 'editar';
    $('#crumb').textContent = 'Editar anúncio';
  }
  return saved;
}

async function saveCurrent() {
  if (!current || !canManageProducts()) return;
  const form = $('#editorform');
  if (!validateEditorForm(form)) return;
  syncForm();
  clearError('#editorerror');
  await operation(async isActive => {
    const wasAnnounced=current.listingState==='announced';
    if (!await persistCurrent(isActive)) return;
    returnToList();
    notify(wasAnnounced?'Anúncio salvo e loja atualizada.':'Rascunho salvo.');
  }, '#editorerror');
}

function showDialog(markup) {
  pendingDelete = [];
  dialog.innerHTML = markup;
  panelA11y.labelDialog(dialog);
  if (!dialog.open) dialog.showModal();
}

function dialogHead(title, description = '') { return '<div class="head"><div><h2>' + title + '</h2>' + (description ? '<p>' + esc(description) + '</p>' : '') + '</div><button type="button" class="btn out small dialog-close" data-close aria-label="Fechar">✕</button></div>'; }
function openConfirmAction({title,description,actionLabel,run,errorTarget='#confirmerror',danger=true}){pendingConfirmAction={run,errorTarget};showDialog(dialogHead(title)+'<form id="confirmform" class="form"><p>'+esc(description)+'</p>'+errorBox('confirmerror')+'<div class="admin-dialog-actions"><button class="btn out" type="button" data-close>Cancelar</button><button class="btn'+(danger?' admin-danger':'')+'" type="submit">'+esc(actionLabel)+'</button></div></form>');}

async function openMove(id) {
  if (!identity) return;
  const fromEditor = current?.id === id;
  if (current?.id === id) {
    syncForm();
    if (!current.updatedAt) {
      if (!validateEditorForm($('#editorform'))) return;
      const saved = await operation(async isActive => { if (await persistCurrent(isActive)) { if (current?.id === id) renderEditor(); notify('Rascunho criado. Registre a movimentação.'); } }, '#editorerror');
      if (!saved) return;
    }
  }
  if (fromEditor && current?.id !== id) return;
  const p = current?.id === id ? current : find(id);
  if (!p) return;
  const initialPrice = Number(p.price) > 0 ? formatMoneyInput(p.price) : (Number(p.old) > 0 ? formatMoneyInput(p.old) : '');
  showDialog(dialogHead('Ajustar estoque', p.name || 'Novo produto') + '<form id="moveform" data-id="' + esc(id) + '" data-stock="' + Number(p.stock || 0) + '"><div class="movement-summary"><span>Estoque atual <strong>' + Number(p.stock || 0) + '</strong></span><span>Após ajuste <strong id="nextstock">' + Number(p.stock || 0) + '</strong></span></div><div class="fields"><label class="field full">Tipo de movimentação<select name="kind"><option value="sale">Venda / retirada</option><option value="in" ' + (!p.stock ? 'selected' : '') + '>Reposição / entrada</option></select></label><label class="field full">Quantidade<div class="stepper"><button type="button" data-qty-step="-1" aria-label="Diminuir quantidade">−</button><input type="number" name="qty" min="1" step="1" inputmode="numeric" value="1" required><button type="button" data-qty-step="1" aria-label="Aumentar quantidade">+</button></div></label><label class="field full" id="reprice">Novo preço de venda (R$)<input type="text" name="price" value="' + esc(initialPrice) + '" data-money inputmode="decimal" placeholder="Informe o preço"></label><label class="field full">Observação (opcional)<input name="reason" maxlength="300" placeholder="Ex.: Venda presencial"></label></div><p id="movehint" class="movehint"></p>' + errorBox('moveerror') + '<button class="btn applymove" type="submit">Aplicar</button></form>');
  updateMove();
}

function updateMove() {
  const form = $('#moveform');
  if (!form) return;
  const stock = Number(form.dataset.stock);
  const qty = Number(form.elements.qty.value);
  const sale = form.elements.kind.value === 'sale';
  const next = stock + (sale ? -qty : qty);
  const valid = Number.isInteger(qty) && qty > 0 && next >= 0;
  $('#nextstock').textContent = valid ? next : '—';
  const reprice = stock === 0 && next > 0 && !sale;
  $('#reprice').hidden = !reprice;
  form.elements.price.disabled = !reprice;
  form.elements.price.required = reprice;
  $('#movehint').textContent = !valid ? 'Informe uma quantidade válida para o estoque atual.' : next === 0 ? 'Ao aplicar, o anúncio ficará indisponível e o preço será ocultado na prévia.' : 'O estoque só será alterado ao clicar em Aplicar.';
  form.querySelector('button[type="submit"]').disabled = !valid || form.dataset.uncertain === 'true';
}

async function applyMove(form) {
  const data = new FormData(form);
  const id = form.dataset.id;
  const qty = Number(data.get('qty'));
  const sale = data.get('kind') === 'sale';
  if (!Number.isInteger(qty) || qty < 1) return;
  const delta = sale ? -qty : qty;
  const price = data.get('price') ? parseMoney(data.get('price')) : null;
  const reason = String(data.get('reason') || (sale ? 'Venda / retirada' : 'Reposição'));
  syncForm();
  clearError('#moveerror');
  await operation(async isActive => {
    if (current?.id === id && canManageProducts() && !await persistCurrent(isActive)) return;
    // A failed/ambiguous request is never retried automatically: stock may already have changed.
    let updated;
    try { updated = await backend.adjustStock(id, delta, reason, price); }
    catch (error) { if (error?.code === 'NETWORK') form.dataset.uncertain = 'true'; throw error; }
    if (!isActive()) return;
    updateCache(updated);
    dialog.close();
    if (current?.id === id) { current = clone(updated); renderEditor(); }
    else updateList();
    notify('Movimentação registrada.');
  }, '#moveerror');
  if (form.isConnected && form.dataset.uncertain === 'true') updateMove();
}

async function refreshStock() {
  const id = $('#moveform')?.dataset.id;
  if (!id) return;
  clearError('#moveerror');
  await operation(async isActive => {
    if (!await loadData() || !isActive()) return;
    dialog.close();
    if (current?.id === id) { current = find(id); if (current) renderEditor(); else render(); }
    else updateList();
    notify('Estoque recarregado. Confira o saldo e o histórico antes de registrar outra movimentação.');
  }, '#moveerror');
}

function openPreview(product){showDialog(dialogHead('Prévia completa',product.name)+'<iframe id="publication-preview" title="Prévia completa do produto" src="/?preview=1"></iframe><div class="admin-dialog-actions"><button class="btn out" type="button" data-close>Fechar prévia</button></div>');sendProductPreview(product);}
function sendProductPreview(product){const frame=$('#publication-preview');const snapshot=previewProductRow(clone(product),ref=>backend.imageUrl(ref));frame.addEventListener('load',()=>frame.contentWindow.postMessage({type:'armin-product-preview',product:snapshot},location.origin),{once:true});}
function openTransition(targets,action,bulk=false){
 if(!canManageProducts()||!targets.length)return;
 const valid=targets.every(p=>listingActions(listingSection(p),isAdmin()).includes(action));
 if(!valid){showError('#listerror',new Error('A seleção contém anúncios incompatíveis com esta ação. Escolha anúncios do mesmo estado.'));return;}
 pendingTransition={targets:targets.map(p=>({id:p.id,updatedAt:p.updatedAt})),action,bulk};
 const note={pause:'Os anúncios sairão da vitrine e ficarão em Arquivados. Estoque e dados serão preservados.',draft:'Os anúncios sairão da vitrine e ficarão privados em Rascunhos. Para anunciar novamente, revise e publique cada produto.',delete:'Os anúncios sairão da vitrine e ficarão em Excluídos, onde poderão ser restaurados.',restore:'Os anúncios serão recuperados para Rascunhos, privados. Revise cada produto antes de publicar novamente.',remove:'Atenção: os anúncios serão excluídos por completo do site, para sempre, junto com as fotos do banco de dados. Não há como recuperar depois.'}[action];
 showDialog(dialogHead(actionLabels[action])+'<form id="transitionform"><p>'+targets.length+' anúncio(s) selecionado(s).</p><ul class="admin-delete-list">'+targets.map(p=>'<li>'+esc(p.name||'Sem título')+'</li>').join('')+'</ul><p>'+note+'</p>'+(bulk?'<p>Depois de confirmar, você terá <strong>8 segundos</strong> para desfazer no canto inferior esquerdo da tela.</p>':'')+errorBox('transitionerror')+'<div class="admin-dialog-actions"><button class="btn out" type="button" data-close>Cancelar</button><button class="btn'+(action==='remove'?' admin-danger':'')+'" type="submit">'+(action==='remove'?'Sim, excluir por completo do site':'Confirmar: '+actionLabels[action].toLowerCase())+'</button></div></form>');
}
async function executeTransition(pending){await operation(async isActive=>{const result=await backend.transitionListings(pending.targets,pending.action);if(!isActive())return;const data=await backend.load({includeDeleted:true});if(!isActive())return;products=data.products;brands=data.brands;selecting=false;selection.setContext('transition-'+Date.now(),[]);pendingTransition=null;dialog.close();if(current){approvedEditorHash='#/anuncios';location.hash='/anuncios';}else updateList();notify(pending.action==='remove'?(result?.photosFailed?'Anúncios apagados, mas algumas fotos não puderam ser removidas do armazenamento.':'Anúncios e fotos apagados permanentemente.'):'Estado dos anúncios atualizado.');},'#transitionerror');}
function hideUndoBar(){document.querySelector('#undo-bar')?.remove();}
function cancelUndoTransitionSilent(){if(!undoTransition)return;clearTimeout(undoTransition.timeout);clearInterval(undoTransition.interval);undoTransition=null;hideUndoBar();}
function cancelUndoTransition(){if(!undoTransition)return;const pending=undoTransition.pending;cancelUndoTransitionSilent();const done={pause:'Arquivamento',draft:'Mudança para rascunho',delete:'Mudança para excluídos',restore:'Recuperação para rascunhos',remove:'Exclusão por completo'}[pending.action]||actionLabels[pending.action];notify(done+' de '+pending.targets.length+' anúncio(s) desfeito. Nada foi alterado.');}
function scheduleBulkTransition(pending){
 cancelUndoTransitionSilent();
 const seconds=8;let remaining=seconds;
 const bar=document.createElement('div');bar.id='undo-bar';bar.className='undo-bar';bar.setAttribute('role','status');
 bar.innerHTML='<span>'+esc(actionLabels[pending.action])+' · '+pending.targets.length+' anúncio(s) em <strong data-undo-count>'+remaining+'s</strong></span><button type="button" class="undo-btn" data-undo-transition>Desfazer</button>';
 document.body.append(bar);
 const interval=setInterval(()=>{remaining-=1;const el=bar.querySelector('[data-undo-count]');if(el)el.textContent=Math.max(0,remaining)+'s';if(remaining<=0)clearInterval(interval);},1000);
 const timeout=setTimeout(()=>{clearInterval(interval);undoTransition=null;hideUndoBar();void executeTransition(pending);},seconds*1000);
 undoTransition={pending,timeout,interval};
}
async function confirmTransition(){if(!pendingTransition)return;const pending=pendingTransition;pendingTransition=null;if(pending.bulk){dialog.close();scheduleBulkTransition(pending);return;}await executeTransition(pending);}


function openDelete(targets) {
  if (!canManageProducts() || !targets.length) return;
  showDialog(dialogHead('Excluir anúncios') + '<form id="deleteform"><p>Excluir ' + targets.length + (targets.length === 1 ? ' anúncio selecionado?' : ' anúncios selecionados?') + '</p><ul class="admin-delete-list">' + targets.map(p => '<li>' + esc(p.name || 'Sem título') + '</li>').join('') + '</ul><p>Os anúncios sairão das listas de gestão. O histórico será preservado.</p>' + errorBox('deleteerror') + '<div class="admin-dialog-actions"><button class="btn out" type="button" data-close>Cancelar</button><button class="btn admin-danger" type="submit">Excluir</button></div></form>');
  pendingDelete = targets.map(p => ({ id: p.id, name: p.name }));
}

async function confirmDelete() {
  if (!canManageProducts() || !pendingDelete.length) return;
  const ids = pendingDelete.map(p => p.id);
  clearError('#deleteerror');
  await operation(async isActive => {
    const deleted = await backend.deleteProducts(ids);
    if (!isActive()) return;
    const acknowledged = deleted.filter(id => ids.includes(id));
    products = products.filter(p => !acknowledged.includes(p.id));
    selection.remove(acknowledged);
    dialog.close();
    pendingDelete = [];
    if (current && acknowledged.includes(current.id)) { approvedEditorHash='#/anuncios'; location.hash = '/anuncios'; }
    else updateList();
    notify(acknowledged.length + (acknowledged.length === 1 ? ' anúncio excluído.' : ' anúncios excluídos.'));
  }, '#deleteerror');
}

function profilePage(){
 const firstAccess=!identity.phone;
 return '<div class="head"><div><h1>'+(firstAccess?'Complete seu perfil':'Meu perfil')+'</h1><p>Seu contato comercial para receber solicitações dos clientes.</p></div></div><section class="card profile-card"><div class="profile-intro">'+(firstAccess?'<p class="notice">No primeiro acesso, cadastre seu WhatsApp com DDD para continuar no painel.</p>':'<p class="settings-lock-note">Dados protegidos contra alteração acidental. Use “Editar” ao lado do dado que deseja atualizar.</p>')+'</div><form id="profileform" class="form"><div class="fields"><label class="field full" for="profile-name">Nome completo<div class="field-with-action"><input id="profile-name" name="fullName" autocomplete="name" minlength="2" maxlength="100" value="'+esc(identity.fullName)+'"'+(!identity.fullName?'':' readonly')+' required>'+(!identity.fullName?'':'<button type="button" class="btn out small" data-unlock-profile="fullName">Editar</button>')+'</div></label><label class="field full" for="profile-phone">WhatsApp comercial com DDD<div class="field-with-action"><input id="profile-phone" name="phone" type="tel" autocomplete="tel" maxlength="30" placeholder="(51) 99999-9999" value="'+esc(formatPhoneInput(identity.phone))+'"'+(firstAccess?'':' readonly')+' required>'+(firstAccess?'':'<button type="button" class="btn out small" data-unlock-profile="phone">Editar</button>')+'</div></label><label class="field">E-mail<input value="'+esc(identity.email)+'" readonly></label><label class="field">Permissão<input value="'+(isAdmin()?'Administrador':'Vendedor')+'" readonly></label></div>'+errorBox('profileerror')+'<div class="form-actions"><button class="btn" type="submit">'+(firstAccess?'Salvar e acessar o painel':'Salvar perfil')+'</button></div></form></section>';
}
function passwordPage(){return '<div class="head"><h1>Trocar senha</h1></div><section class="card"><form id="passwordform" class="form"><label class="field">Senha atual<input type="password" name="currentPassword" autocomplete="current-password" required></label><label class="field">Nova senha<input type="password" name="newPassword" autocomplete="new-password" minlength="10" maxlength="72" required></label><label class="field">Confirme a nova senha<input type="password" name="confirmPassword" autocomplete="new-password" minlength="10" maxlength="72" required></label>'+errorBox('passworderror')+'<button class="btn" type="submit">Salvar nova senha</button></form></section>';}
async function saveProfile(form){if(!form.reportValidity())return;const firstAccess=!identity.phone;clearError('#profileerror');await operation(async isActive=>{const updated=await backend.updateProfile({fullName:form.elements.fullName.value,phone:form.elements.phone.value});if(!isActive())return;identity=updated;updateShell();notify('Perfil atualizado.');if(firstAccess)location.hash='/inicio';},'#profileerror');}
function openPassword() {
  showDialog(dialogHead('Trocar senha') + '<form id="passwordform" class="form"><label class="field">Senha atual<input type="password" name="currentPassword" autocomplete="current-password" required></label><label class="field">Nova senha<input type="password" name="newPassword" autocomplete="new-password" minlength="10" maxlength="72" required></label><label class="field">Confirme a nova senha<input type="password" name="confirmPassword" autocomplete="new-password" minlength="10" maxlength="72" required></label>' + errorBox('passworderror') + '<button type="submit" class="btn">Salvar nova senha</button></form>');
}

async function changePassword(form) {
  const data = new FormData(form);
  if (data.get('newPassword') !== data.get('confirmPassword')) { showError('#passworderror', new Error('A confirmação precisa ser igual à nova senha.')); return; }
  clearError('#passworderror');
  await operation(async isActive => {
    await backend.changePassword(String(data.get('currentPassword')), String(data.get('newPassword')));
    if (!isActive()) return;
    form.reset();
    dialog.close();
    notify('Senha atualizada.');
  }, '#passworderror');
}

async function compressImageFile(file) {
  try {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
      const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;
      ctx.drawImage(img, 0, 0, w, h);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.84))
        || await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.86));
      if (!blob || blob.size >= file.size) return file;
      const ext = blob.type === 'image/webp' ? '.webp' : '.jpg';
      const base = (file.name || 'imagem').replace(/\.[^.]+$/, '');
      return new File([blob], base + ext, { type: blob.type, lastModified: Date.now() });
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return file;
  }
}

async function uploadFiles(input) {
  if (!canManageProducts() || !current) return;
  const productId = current.id;
  const files = Array.from(input.files || []);
  const limit = 6 - current.images.length;
  if (files.length > limit) { showError('#editorerror', new Error('O anúncio pode ter até seis imagens. Selecione menos arquivos.')); input.value = ''; return; }
  if (files.some(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024)) { showError('#editorerror', new Error('Use imagens JPEG, PNG ou WebP de até 20 MiB.')); input.value = ''; return; }
  if (!files.length || !validateEditorForm($('#editorform'))) return;
  syncForm();
  clearError('#editorerror');
  await operation(async isActive => {
    if (!current.updatedAt && !await persistCurrent(isActive)) return;
    if (current?.id !== productId) return;
    for (const rawFile of files) {
      const file = await compressImageFile(rawFile);
      if (!isActive() || current?.id !== productId) return;
      const ref = await backend.uploadImage(productId, file);
      if (!isActive() || current?.id !== productId) return;
      current.images.push(ref);
    }
    showPhotos();
    notify('Fotos carregadas. Salve o rascunho para concluir.');
  }, '#editorerror');
  if (input.isConnected) input.value = '';
  showPhotos();
}

async function login(form) {
  if (authBusy) return;
  const data = new FormData(form);
  authBusy = true;
  loadError = null;
  const button = form.querySelector('[data-login-submit]') || form.querySelector('button[type="submit"]');
  const status = form.querySelector('[data-login-status]');
  const controls = [...form.querySelectorAll('input, button')];
  controls.forEach(control => { control.disabled = true; });
  form.setAttribute('aria-busy', 'true');
  if (button) button.innerHTML = '<span class="login-spinner" aria-hidden="true"></span>Entrando…';
  if (status) { status.textContent = 'Entrando… conferindo suas credenciais.'; status.hidden = false; }
  clearError('#loginerror');
  try {
    identity = await backend.signIn(String(data.get('email')).trim(), String(data.get('password')));
    if (!identity) throw new Error('Sua conta não tem acesso ao painel.');
    epoch++;
    form.elements.password.value = '';
    updateShell();
    renderLoading();
    if (await loadData()) render();
  } catch (error) {
    if (error?.code === 'AUTH_REQUIRED' || error?.code === 'ACCESS_DENIED') {
      if (identity) clearSession(errorMessage(error));
      else { form.elements.password.value = ''; showError('#loginerror', error.code === 'AUTH_REQUIRED' ? new Error('Credenciais erradas: nome ou senha incorretos. Confira os dados e tente novamente.') : error); }
    }
    else if (identity) renderLoadError(error);
    else { form.elements.password.value = ''; showError('#loginerror', error); }
  } finally { authBusy = false; if (form.isConnected) { controls.forEach(control => { control.disabled = false; }); form.removeAttribute('aria-busy'); if (button) button.textContent = 'Entrar'; if (status) status.hidden = true; } main.removeAttribute('aria-busy'); }
}

async function signOut(confirmed=false) {
  if (authBusy || mutationBusy) return;
  if(!confirmed&&editorHasChanges()){openEditorExitDialog({signOut:true});return;}
  authBusy = true;
  let failed = false;
  try { try{await backend.touchSession(true);}catch{} await backend.signOut(); }
  catch { failed = true; }
  finally {
    clearSession();
    authBusy = false;
    if (failed) showError('#loginerror', new Error('Você saiu deste navegador. Não foi possível confirmar o encerramento no servidor.'));
  }
}

async function reloadCurrent() {
  if (!current) return;
  const id = current.id;
  await operation(async isActive => {
    if (!await loadData() || !isActive()) return;
    dialog.close();
    current = find(id);
    if (current) renderEditor();
    else { location.hash = '/anuncios'; notify('Anúncio não encontrado.'); }
  }, '#reloaderror');
}

function resetFilters() { selecting=false;query = ''; brand = ''; status = ''; page = 1; selection.setContext('reset-' + Date.now(), []); const form = $('#listfilters'); if (form) {form.reset();$('#query').value='';$('#brandfilter').value='';$('#statusfilter').value='';} }

document.addEventListener('submit', event => {
  const form = event.target;
  if (!['loginform', 'editorform', 'listfilters', 'moveform', 'deleteform', 'passwordform', 'reloadform','teamcreate','teamaccess','feedbackperson','profileform','publishform','transitionform','brandcreate','categorycreate','duplicateform','confirmform','quickpriceform','quicksectionform'].includes(form.id)) return;
  event.preventDefault();
  if (mutationBusy || (form.id !== 'loginform' && !identity)) return;
  if(form.id==='confirmform'){const pending=pendingConfirmAction;if(pending)void operation(async isActive=>{await pending.run(isActive);if(isActive())pendingConfirmAction=null;},pending.errorTarget);return;}
  if(form.id==='duplicateform'){void duplicateCurrent(form);return;}
  if(form.id==='quickpriceform'){void saveQuickPrice(form);return;}
  if(form.id==='quicksectionform'){void saveQuickSection(form);return;}
  if(form.id==='transitionform'){void confirmTransition();return;}
  if (form.id === 'publishform') { void publishCurrent(); return; }
  if (form.id === 'profileform') { void saveProfile(form); return; }
  if (form.id === 'loginform') { void login(form); return; }
  if (form.id === 'editorform') { void saveCurrent(); return; }
  if (form.id === 'moveform') { void applyMove(form); return; }
  if (form.id === 'deleteform') { void confirmDelete(); return; }
  if (form.id === 'passwordform') { void changePassword(form); return; }
  if (form.id === 'reloadform') { void reloadCurrent(); return; }
  if (form.id === 'teamcreate') { void createTeamAccount(form); return; }
  if (form.id === 'feedbackperson') { void saveFeedbackPersonForm(form); return; }
  if (form.id === 'brandcreate') {
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    const website = String(fd.get('website') || '').trim();
    const logoUrl = String(fd.get('logoUrl') || '').trim();
    const description = String(fd.get('description') || '').trim();
    void operation(async isActive => {
      const result = await backend.createBrand({ name, website, logoUrl, description });
      if (!isActive()) return;
      brands = result.brands;
      form.reset();
      const list = $('#brand-catalog-list'); if (list) list.innerHTML = brandCatalogRows();
      syncEditorSelect('brand', brandNames(), result.brand?.name);
      if(form.dataset.modalCatalog)dialog.close();
      notify('Marca cadastrada.');
    }, '#branderror').then(success=>{if(success&&form.dataset.modalCatalog)$('#editor-brand')?.focus();});
    return;
  }
  if (form.id === 'categorycreate') {
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    const description = String(fd.get('description') || '').trim();
    void operation(async isActive => {
      const result = await backend.createCategory({ name, description });
      if (!isActive()) return;
      categories = result.categories;
      form.reset();
      const list = $('#category-catalog-list'); if (list) list.innerHTML = categoryCatalogRows();
      syncEditorSelect('cat', categoryNames(), result.category?.name);
      if(form.dataset.modalCatalog)dialog.close();
      notify('Categoria cadastrada.');
    }, '#categoryerror').then(success=>{if(success&&form.dataset.modalCatalog)$('#editor-cat')?.focus();});
    return;
  }
  if (form.id === 'teamaccess') { void saveTeamAccess(form); return; }
  selecting=false;query = $('#query').value.trim(); brand = $('#brandfilter').value; status = $('#statusfilter').value; page = 1;
  selection.setContext('filters-' + Date.now(), []);
  updateList();
});

let searchTimer;
document.addEventListener('input', event => {
  if(event.target.id==='query'){clearTimeout(searchTimer);const value=event.target.value;searchTimer=setTimeout(()=>{selecting=false;query=value.trim();page=1;selection.setContext('search-'+Date.now(),[]);updateList();},150);return;}
  if(event.target.matches('input[data-money]')){try{parseMoney(event.target.value);event.target.setCustomValidity('');}catch(error){event.target.setCustomValidity(error.message);}}
  if (event.target.closest('#editorform') && event.target.name) { syncForm(); updatePreview(); }
  if (event.target.closest('#moveform') && !mutationBusy) updateMove();
});

document.addEventListener('change', event => {
  const target = event.target;
  if (mutationBusy) return;
  if (target.dataset.selectId && canManageProducts()) { selection.toggle(target.dataset.selectId, target.checked); updateSelectionUI(); return; }
  if (target.id === 'select-page' && canManageProducts()) { selection.togglePage(target.checked); updateSelectionUI(); return; }
  if (target.closest('#editorform') && target.name) { syncForm(); updatePreview(); }
  if (target.closest('#moveform')) updateMove();
  if(target.id==='brandfilter'||target.id==='statusfilter'){selecting=false;query=$('#query')?.value.trim()||'';brand=$('#brandfilter').value;status=$('#statusfilter').value;page=1;updateList();return;}
  if (target.id === 'stocksort') { stockSort=target.value;page=1;updateList();return; }
  if (target.id === 'upload') void uploadFiles(target);
});

/* Foto do card nao trava a rolagem da pagina (Fabiano 17/12): gesto
   vertical sempre rola a pagina (touch-action:pan-y no CSS); so gesto
   claramente horizontal vira swipe entre fotos. Sem arrastar/selecionar
   a imagem com o mouse. Clique simples continua abrindo a edicao. */
function setCardPhoto(track,index,animate=true){
 const total=track.children.length;if(!total)return;
 const next=Math.min(total-1,Math.max(0,index));
 track.dataset.index=String(next);
 track.style.transition=animate?'transform .28s ease':'none';
 track.style.transform='translateX('+(-next*100)+'%)';
 const c=track.closest('.card-carousel')?.querySelector('[data-card-photo-count]');
 if(c)c.textContent=(next+1)+'/'+total;
}
let cardSwipe=null;
document.addEventListener('dragstart',event=>{if(event.target.closest?.('[data-card-track]'))event.preventDefault();});
document.addEventListener('pointerdown',event=>{
 const track=event.target.closest?.('[data-card-track]');
 if(!track||track.children.length<2||!event.isPrimary||(event.pointerType==='mouse'&&event.button!==0))return;
 cardSwipe={track,id:event.pointerId,x:event.clientX,y:event.clientY,lock:null,index:Number(track.dataset.index||0)};
});
document.addEventListener('pointermove',event=>{
 const s=cardSwipe;if(!s||event.pointerId!==s.id)return;
 const dx=event.clientX-s.x,dy=event.clientY-s.y;
 if(!s.lock){
  if(Math.max(Math.abs(dx),Math.abs(dy))<10)return;
  /* Horizontal so quando claramente lateral; senao e rolagem da pagina. */
  s.lock=Math.abs(dx)>Math.abs(dy)*1.4?'x':'y';
  if(s.lock==='y'){cardSwipe=null;return;}
  try{s.track.setPointerCapture(event.pointerId);}catch{}
  s.track.classList.add('dragging');s.track.style.transition='none';
 }
 event.preventDefault();
 const width=s.track.clientWidth||1,total=s.track.children.length;
 let offset=dx;
 if((s.index===0&&dx>0)||(s.index===total-1&&dx<0))offset=dx/3;
 s.track.style.transform='translateX(calc('+(-s.index*100)+'% + '+offset+'px))';
 s.dx=dx;
},{passive:false});
function endCardSwipe(event){
 const s=cardSwipe;if(!s||event.pointerId!==s.id)return;cardSwipe=null;
 s.track.classList.remove('dragging');
 if(s.lock!=='x')return;
 const width=s.track.clientWidth||1,threshold=Math.min(64,Math.max(36,width*0.16));
 const next=s.dx<=-threshold?s.index+1:s.dx>=threshold?s.index-1:s.index;
 setCardPhoto(s.track,next);
 /* O clique que fecha o swipe nao abre a edicao. */
 s.track.dataset.suppressClick=String(Date.now()+350);
}
document.addEventListener('pointerup',endCardSwipe);
document.addEventListener('pointercancel',endCardSwipe);
document.addEventListener('click', event => {
  const photoNav=event.target.closest('[data-card-photo]');
  if(photoNav){event.preventDefault();const track=photoNav.closest('.card-carousel')?.querySelector('[data-card-track]');if(track)setCardPhoto(track,Number(track.dataset.index||0)+Number(photoNav.dataset.cardPhoto));return;}
  const swipeTrack=event.target.closest?.('[data-card-track]');
  if(swipeTrack&&Number(swipeTrack.dataset.suppressClick||0)>Date.now()){event.preventDefault();event.stopPropagation();return;}
  if (mutationBusy && event.target.closest('a[href^="#"]')) { event.preventDefault(); return; }
  const deleteStaffBtn=event.target.closest('[data-delete-staff]');
  if(deleteStaffBtn&&isAdmin()){
    const staffId=deleteStaffBtn.dataset.deleteStaff;
    const member=teamMembers.find(m=>m.user_id===staffId);
    openConfirmAction({title:'Desativar conta',description:'Desativar a conta de "'+(member?.full_name||member?.email||'vendedor')+'"? O histórico será preservado e a conta poderá ser reativada.',actionLabel:'Desativar conta',errorTarget:'#confirmerror',run:async isActive=>{await backend.deleteStaff(staffId);if(!isActive())return;dialog.close();notify('Conta desativada. Histórico preservado.');await renderTeam();}});
    return;
  }
  const openBrandBtn=event.target.closest('[data-open-brand-modal]');
  if(openBrandBtn){openBrandCatalogModal();return;}
  const openCategoryBtn=event.target.closest('[data-open-category-modal]');
  if(openCategoryBtn){openCategoryCatalogModal();return;}
  const deleteBrandBtn=event.target.closest('[data-delete-brand]');
  if(deleteBrandBtn){
    const brandId=Number(deleteBrandBtn.dataset.deleteBrand);
    const item=brands.find(b=>Number(b.id)===brandId);
    openConfirmAction({title:'Excluir marca',description:'Excluir a marca "'+(item?.name||'')+'"? Anúncios vinculados impedem a exclusão.',actionLabel:'Excluir marca',run:async isActive=>{const result=await backend.deleteBrand(brandId);if(!isActive())return;brands=result.brands;dialog.close();syncEditorSelect('brand',brandNames());notify('Marca excluída.');}});
    return;
  }
  const deleteCategoryBtn=event.target.closest('[data-delete-category]');
  if(deleteCategoryBtn){
    const categoryId=Number(deleteCategoryBtn.dataset.deleteCategory);
    const item=categories.find(c=>Number(c.id)===categoryId);
    openConfirmAction({title:'Excluir categoria',description:'Excluir a categoria "'+(item?.name||'')+'"? Anúncios vinculados impedem a exclusão.',actionLabel:'Excluir categoria',run:async isActive=>{const result=await backend.deleteCategory(categoryId);if(!isActive())return;categories=result.categories;dialog.close();syncEditorSelect('cat',categoryNames());notify('Categoria excluída.');}});
    return;
  }
  const filtersToggle=event.target.closest('[data-filters-toggle]');
  if(filtersToggle){const panel=document.getElementById('listfilters-advanced');if(panel){const open=filtersToggle.getAttribute('aria-expanded')!=='true';filtersToggle.setAttribute('aria-expanded',String(open));panel.hidden=!open;panel.inert=!open;}return;}
  const teamEditBtn=event.target.closest('[data-team-edit]');
  if(teamEditBtn){const form=teamEditBtn.closest('#teamaccess');if(form){form.querySelector('[data-team-fields]').disabled=false;form.querySelector('[data-team-lock-note]').textContent='Editando esta conta. Salve para aplicar ou cancele a edição para descartar.';teamEditBtn.hidden=true;form.querySelector('[data-team-cancel-edit]').hidden=false;form.querySelector('[data-team-save]').hidden=false;const danger=form.querySelector('[data-team-danger]');if(danger)danger.hidden=false;}return;}
  const teamCancelBtn=event.target.closest('[data-team-cancel-edit]');
  if(teamCancelBtn){openTeamAccess(teamCancelBtn.closest('#teamaccess')?.dataset.id);return;}
  const unlockBtn=event.target.closest('[data-unlock-profile]');
  if(unlockBtn){
    const input=$('#profileform')?.elements.namedItem(unlockBtn.dataset.unlockProfile);
    if(input){input.readOnly=false;unlockBtn.disabled=true;unlockBtn.textContent='Editando';}
    return;
  }
  const modeBtn=event.target.closest('[data-carousel-mode]');
  if(modeBtn){carouselPreviewMode=modeBtn.dataset.carouselMode;refreshCarouselEditor();return;}
  const togglePassword=event.target.closest('[data-toggle-password]');
  if(togglePassword){const input=togglePassword.closest('.password-field')?.querySelector('input');if(input){const show=input.type==='password';input.type=show?'text':'password';togglePassword.textContent=show?'Ocultar':'Mostrar';togglePassword.setAttribute('aria-label',show?'Ocultar senha':'Mostrar senha');input.focus();}return;}
  if(fieldHelpToast&&!event.target.closest('.field-help-toast,[data-field-help]'))closeFieldHelp();
  const helpBtn=event.target.closest('[data-field-help]');
  if(helpBtn){event.preventDefault();showFieldHelp(helpBtn);return;}
  const unlockInstallmentsBtn=event.target.closest('[data-unlock-installments]');
  if(unlockInstallmentsBtn&&!unlockInstallmentsBtn.disabled&&!mutationBusy){
    const input=unlockInstallmentsBtn.closest('.installments-field')?.querySelector('input[name="installments"]');
    if(input){
      if(input.readOnly){input.readOnly=false;unlockInstallmentsBtn.textContent='Padrão';unlockInstallmentsBtn.setAttribute('aria-label','Voltar ao padrão do site, 10 parcelas');input.focus();input.select();}
      else{input.value='10';input.readOnly=true;unlockInstallmentsBtn.textContent='Editar';unlockInstallmentsBtn.setAttribute('aria-label','Editar número de parcelas');if(input.closest('#editorform')){syncForm();updatePreview();}}
    }
    return;
  }
  const quickPriceBtn=event.target.closest('[data-quick-price]');
  if(quickPriceBtn&&!mutationBusy){openQuickPrice(quickPriceBtn.dataset.quickPrice);return;}
  const quickSectionBtn=event.target.closest('[data-quick-section]');
  if(quickSectionBtn&&!mutationBusy){openQuickSection(quickSectionBtn.dataset.quickId,quickSectionBtn.dataset.quickSection);return;}
  const button = event.target.closest('button');
  if (!button || button.disabled || mutationBusy) return;
  if(button.dataset.navGroup){toggleNavGroup(button.dataset.navGroup);return;}
  if (button.id === 'menu') { const open=$('#side').classList.toggle('open');button.setAttribute('aria-expanded',String(open));return; }
  if(button.id==='account-toggle'){const menu=$('#account-menu');if(menu){menu.hidden=!menu.hidden;button.setAttribute('aria-expanded',String(!menu.hidden));}return;}
  if (button.hasAttribute('data-editor-exit-cancel')) { cancelEditorExit(); return; }
  if (button.hasAttribute('data-editor-exit-discard')) { discardEditorExit(); return; }
  if (button.hasAttribute('data-editor-exit-save')) { void saveEditorAndExit(button); return; }
  if (button.hasAttribute('data-close')) { dialog.close(); pendingDelete = []; return; }
  if (button.hasAttribute('data-retry-load')) { void authenticateAndLoad(); return; }
  if (!identity) return;
  if(button.dataset.duplicate){if(current?.id===button.dataset.duplicate&&editorHasChanges())openEditorExitDialog({duplicateId:button.dataset.duplicate});else openDuplicate(button.dataset.duplicate);return;}
  if(button.dataset.shareProduct){void commercial.openShare(button.dataset.shareProduct);return;}
  if(button.hasAttribute('data-create-group')){syncForm();commercial.openGroup(null,true);return;}
  if(button.hasAttribute('data-selection-collection')){const ids=selection.snapshot().ids;if(!ids.length){notify('Selecione ao menos um produto publicado.');return;}if(ids.length>30){notify('Selecione até 30 produtos.');return;}void commercial.createFromSelection(ids);return;}
  if (button.hasAttribute('data-signout')) { void signOut(); return; }
  if (button.hasAttribute('data-password')) { openPassword(); return; }
  if (button.hasAttribute('data-team-retry')) { void renderTeam(); return; }
  if (button.hasAttribute('data-feedback-person-cancel')) { resetFeedbackPersonForm(); return; }
  if (button.dataset.feedbackPersonEdit) { const form=$('#feedbackperson'),addBox=$('#feedback-people-add'); if(form&&addBox){form.dataset.editingId=button.dataset.feedbackPersonEdit;form.dataset.active=button.dataset.active;form.dataset.sort=button.dataset.sort||'0';form.elements.name.value=button.dataset.name||'';form.elements.role.value=button.dataset.role==='vendedor'?'vendedor_interno':(button.dataset.role||'vendedor_interno');const submit=form.querySelector('button[type="submit"]');if(submit)submit.textContent='Salvar alterações';const summary=addBox.querySelector('summary');if(summary)summary.textContent='Editar colaborador';addBox.open=true;addBox.scrollIntoView({block:'start',behavior:'smooth'});form.elements.name.focus();} return; }
  if (button.dataset.feedbackPersonDelete) { const personId=button.dataset.feedbackPersonDelete,personName=button.dataset.name||'colaborador';openConfirmAction({title:'Excluir colaborador',description:'Excluir "'+personName+'" dos colaboradores da avaliação? Ele sai desta lista e deixa de aparecer para o cliente escolher. As avaliações que ele já recebeu continuam na página da equipe, com o nome e a função gravados. Para só pausar sem excluir, use Desativar.',actionLabel:'Excluir colaborador',run:async isActive=>{await backend.deleteFeedbackPerson(personId);if(!isActive())return;dialog.close();const form=$('#feedbackperson');if(form&&form.dataset.editingId===personId)resetFeedbackPersonForm();notify('Colaborador excluído. As avaliações recebidas foram mantidas.');renderFeedbackPeople(await backend.loadFeedbackPeople());}});return; }
  if (button.dataset.feedbackPersonToggle) { const personId=button.dataset.feedbackPersonToggle,wasActive=button.dataset.active==='true';void operation(async isActive=>{await backend.saveFeedbackPerson({id:personId,name:button.dataset.name,role:button.dataset.role,active:!wasActive,sort_order:Number(button.dataset.sort||0)});if(!isActive())return;notify(wasActive?'Perfil desativado. O histórico de avaliações foi mantido.':'Perfil reativado e recebendo avaliações.');renderFeedbackPeople(await backend.loadFeedbackPeople());},'#feedbackpeopleerror');return; }
  if (button.dataset.teamId) { openTeamAccess(button.dataset.teamId); return; }
  if (button.hasAttribute('data-publish')) { openPublication(); return; }
  if (button.hasAttribute('data-save')) { void saveCurrent(); return; }
  if(button.hasAttribute('data-toggle-selection')){selecting=!selecting;selection.setContext('mode-'+Date.now(),[]);updateList();return;}
  if(button.hasAttribute('data-undo-transition')){cancelUndoTransition();return;}
  if(button.dataset.bulkTransition){const ids=new Set(selection.snapshot().ids);openTransition(products.filter(p=>ids.has(p.id)),button.dataset.bulkTransition,true);return;}
  if(button.dataset.transition){const p=products.find(p=>p.id===button.dataset.targetId);if(p)openTransition([p],button.dataset.transition);return;}
  if (button.dataset.stat) {
    const next = button.dataset.stat;
    resetFilters();
    selectedStat = next;
    const destination={announced:'anuncios',draft:'rascunhos',paused:'pausados',zero:'sem-estoque',deleted:'excluidos'}[next];if(destination){if(route===destination)updateList();else location.hash='/'+destination;return;}
    updateList(); return;
  }
  if (button.hasAttribute('data-reset-filters')) { resetFilters(); updateList(); return; }
  if (button.dataset.page) { selecting=false;page += Number(button.dataset.page); updateList();$('#list-title')?.scrollIntoView({block:'start',behavior:'instant'});return; }
  if(button.hasAttribute('data-editor-preview')){syncForm();try{if(validateEditorForm($('#editorform')))openPreview(current);}catch(error){showError('#editorerror',error);}return;}
  if (button.dataset.view) { const product = products.find(p=>p.id===button.dataset.view); if (product) openPreview(product); return; }
  if (button.dataset.move) { void openMove(button.dataset.move); return; }
  if (button.hasAttribute('data-refresh-stock')) { void refreshStock(); return; }
  if (button.hasAttribute('data-delete-selected')) { openDelete(selection.confirmation(activeProducts())); return; }
  if (button.dataset.deleteId) { const p=find(button.dataset.deleteId);if(p)openTransition([p],'delete');return; }
  if (button.hasAttribute('data-reload-current')) { showDialog(dialogHead('Recarregar anúncio') + '<form id="reloadform"><p>Descartar as alterações deste formulário e carregar a versão atual do banco?</p>' + errorBox('reloaderror') + '<div class="admin-dialog-actions"><button type="button" class="btn out" data-close>Cancelar</button><button type="submit" class="btn">Recarregar</button></div></form>'); return; }
  if (button.dataset.qtyStep) { const input = $('#moveform')?.elements.qty; if (input) { input.value = Math.max(1, Number(input.value || 1) + Number(button.dataset.qtyStep)); updateMove(); } return; }
  if (button.dataset.jump !== undefined) { jumpToEditorSection(document,button.dataset.jump);return; }
  if (button.dataset.previewIndex !== undefined) { const index = Number(button.dataset.previewIndex); const modal = button.closest('#modalpic'); if (modal) { const p = find(modal.dataset.id); if (p) modal.innerHTML = previewMarkup(p, index); } else { photoIndex = index; updatePreview(); } return; }
  if (!canManageProducts() || !current) return;
  if (button.id === 'add-url') {
    const value = $('#photo-url').value.trim();
    try { if (new URL(value).protocol !== 'https:') throw new Error(); } catch { showError('#editorerror', new Error('Informe uma URL HTTPS válida.')); return; }
    if (current.images.length >= 6) { showError('#editorerror', new Error('O anúncio pode ter até seis imagens.')); return; }
    current.images.push(value); $('#photo-url').value = ''; showPhotos(); return;
  }
  const images = current.images;
  if (button.dataset.photoRemove !== undefined) images.splice(Number(button.dataset.photoRemove), 1);
  else if (button.dataset.photoCover !== undefined) images.unshift(images.splice(Number(button.dataset.photoCover), 1)[0]);
  else if (button.dataset.photoUp !== undefined) { const i = Number(button.dataset.photoUp); if (i > 0 && i < images.length) [images[i - 1], images[i]] = [images[i], images[i - 1]]; }
  else if (button.dataset.photoDown !== undefined) { const i = Number(button.dataset.photoDown); if (i >= 0 && i < images.length - 1) [images[i + 1], images[i]] = [images[i], images[i + 1]]; }
  else return;
  photoIndex = 0; showPhotos();
});

dialog.addEventListener('cancel', event => { if (mutationBusy) event.preventDefault(); else { pendingDelete = []; pendingEditorExit=null; editorExitReturnFocus=null; } });
dialog.addEventListener('close',()=>{pendingEditorExit=null;editorExitReturnFocus=null;});
document.addEventListener('change',event=>{
  if(!current||!canManageProducts())return;
  if(event.target.id==='carousel-enabled'){
    if(event.target.checked){
      const slots=carouselSlots();
      const nextPos=slots.reduce((m,s)=>Math.max(m,s.carouselPosition),0)+1;
      current.draftCarouselPosition=current.carouselPosition||nextPos;
    }else{
      current.draftCarouselPosition=null;
    }
    refreshCarouselEditor();
    return;
  }
  if(event.target.name==='carouselSlot'){
    const pos=Number(event.target.value);
    const occupantId=event.target.dataset.occupantId;
    const occupantName=event.target.dataset.occupantName;
    if(occupantId&&occupantId!==current.id){
      refreshCarouselEditor();
      openConfirmAction({title:'Substituir destaque?',description:'A posição '+(pos+1)+' já é ocupada por "'+occupantName+'". Deseja substituir este destaque ao publicar?',actionLabel:'Substituir destaque',danger:false,run:async()=>{current.draftCarouselPosition=pos;dialog.close();refreshCarouselEditor();}});
      return;
    }
    current.draftCarouselPosition=pos;
    refreshCarouselEditor();
  }
});
document.addEventListener('toggle',event=>{const group=event.target;if(!identity||!current||!group.matches?.('#editorform > details.editor-section'))return;editorSections().setOpen(current.id,group.dataset.editorSection,group.open);},true);
document.addEventListener('invalid',event=>{if(event.target.closest('#editorform'))revealEditorControl(event.target);},true);
window.addEventListener('hashchange', () => {const target=location.hash;if(mutationBusy||(target!==approvedEditorHash&&!confirmEditorNavigation(target))){history.replaceState(null,'',visibleHash||'#/inicio');return;}approvedEditorHash='';if(dialog.open)dialog.close();selection.setContext('route-'+location.hash,[]);render();});
function refreshIdentity() {
  if (!identity || authBusy || mutationBusy || identityRefresh) return;
  identityRefresh = true;
  const requestEpoch = epoch;
  void backend.getIdentity().then(user => {
    if (requestEpoch !== epoch) return;
    if (!user) { clearSession('Sua sessão terminou. Entre novamente.'); return; }
    if (user.id !== identity.id) { clearSession(); void authenticateAndLoad(); return; }
    const changedRole = identity.role !== user.role;
    if (changedRole) syncForm();
    identity = user;
    updateShell();
    if (changedRole) { if (current) renderEditor(true); else render(); }
  }).catch(error => {
    if (requestEpoch === epoch && ['AUTH_REQUIRED', 'ACCESS_DENIED'].includes(error?.code)) clearSession(errorMessage(error));
    // Transient network errors do not discard a form. RLS still controls every operation.
  }).finally(() => { identityRefresh = false; });
}
window.addEventListener('focus', refreshIdentity);

updateShell();
try {
  backend = createAdminBackend(window.ARMIN_ADMIN_CONFIG);
  audit=createAuditController({backend,getIdentity:()=>identity,main});
  commercial=createCommercialController({backend,getIdentity:()=>identity,getBusy:()=>mutationBusy,getProducts:()=>products,getBrands:()=>brands,getCategories:()=>categories,getGroups:()=>groups,getCurrentBrandId:()=>brands.find(item=>item.name===current?.brand)?.id??null,main,dialog,showDialog,dialogHead,operation,notify,reload:loadData,onGroupSaved:id=>{if(current){current.productGroupId=id;renderEditor(true);updatePreview();}},onCollectionsRoute:()=>{route='colecoes';current=null;visibleHash='#/colecoes';history.replaceState(null,'',visibleHash);$('#crumb').textContent='Catálogos personalizados';syncWorkspaceNavigation();}});
  backend.subscribe(event => {
    if (event === 'SIGNED_OUT') clearSession('Sua sessão terminou. Entre novamente.');
    else if (['SIGNED_IN', 'TOKEN_REFRESHED', 'USER_UPDATED'].includes(event)) refreshIdentity();
  });
  void authenticateAndLoad();
} catch (error) {
  main.innerHTML = '<section class="card"><h1>Painel indisponível</h1>' + errorBox('configerror') + '</section>';
  showError('#configerror', error);
}

function updatePublishState(){
 if(!current)return;
 const movement=$('[data-editor-stock-move]'),note=$('[data-stock-move-note]');
 if(movement)movement.disabled=!canManageProducts()||mutationBusy||!current.updatedAt;
 if(note)note.textContent=current.updatedAt?'Para registrar uma saída ou entrada com observação, use uma movimentação de estoque.':'Para movimentar com observação, salve o rascunho primeiro.';
 const button=$('[data-publish]');if(!button)return;
 const pending=hasUnpublishedChanges(current,brands);
 button.disabled=!canManageProducts()||mutationBusy||(current.listingState==='announced'&&!pending&&JSON.stringify(current)===editorBaseline);
}
function publicationDiffSummary(model){
  const snap=model.publicationSnapshot;
  if(!snap?.product)return '<div class="publication-diff"><strong>Primeira publicação</strong><p>Este anúncio ainda não está ativo na loja.</p></div>';
  const labels={name:'Nome',brand_id:'Marca',product_group_id:'Família',category:'Categoria',sku:'Código',ean:'Código de barras / EAN',technology:'Tecnologia',size:'Tamanho',comfort:'Conforto',price:'Preço',old_price:'Preço anterior',stock:'Estoque',minimum_stock:'Estoque mínimo',installments:'Parcelas',interest_free:'Sem juros',description:'Descrição',features:'Diferenciais',materials:'Materiais',density:'Densidade',width_cm:'Largura',length_cm:'Comprimento',height_cm:'Altura',weight_per_person_kg:'Suporte',color:'Cor',warranty:'Garantia',offer_start:'Início da oferta',offer_end:'Fim da oferta',featured:'Destaque',source_url:'Origem / referência'};
  const fmt=(k,v)=>v==null||v===''?'—':k==='brand_id'?(brands.find(b=>String(b.id)===String(v))?.name||v):['price','old_price'].includes(k)?money(v):typeof v==='boolean'?(v?'Sim':'Não'):String(v);
  const payload=toProductPayload(model,brands).p_product;
  const rows=[];
  for(const [k,label] of Object.entries(labels)){
    const before=snap.product[k]??null,after=k==='stock'?model.stock:(payload[k]??null);
    const same=['offer_start','offer_end'].includes(k)&&before&&after?Date.parse(before)===Date.parse(after):JSON.stringify(before)===JSON.stringify(after);
    if(!same)rows.push([label,fmt(k,before),fmt(k,after)]);
  }
  if(JSON.stringify(snap.images||[])!==JSON.stringify(model.images||[]))rows.push(['Fotos',(snap.images||[]).length+' foto(s)',(model.images||[]).length+' foto(s)']);
  if((model.carouselPosition??null)!==(model.draftCarouselPosition??null))rows.push(['Carrossel',model.carouselPosition?'Posição '+(model.carouselPosition+1):'Não exibido',model.draftCarouselPosition?'Posição '+(model.draftCarouselPosition+1):'Não exibido']);
  if(!rows.length)return '<div class="publication-diff"><strong>Nenhuma alteração pendente</strong><p>Os dados conferem com o anúncio ativo na loja.</p></div>';
  return '<div class="publication-diff"><strong>Alterações em relação ao anúncio ativo ('+rows.length+')</strong><div class="audit-table"><table><thead><tr><th>Campo</th><th>Ativo na loja</th><th>Novo valor</th></tr></thead><tbody>'+rows.map(([f,b,a])=>'<tr><th>'+esc(f)+'</th><td>'+esc(b)+'</td><td class="diff-new">'+esc(a)+'</td></tr>').join('')+'</tbody></table></div></div>';
}
function openPublication(){
  if(!current||!canManageProducts())return;
  syncForm();if(!validateEditorForm($('#editorform')))return;clearError('#editorerror');
  try{
    const missing=!current.name.trim()?['name','Seção Informações: informe o nome do produto para publicar.']:!current.brand?['brand','Seção Informações: selecione uma marca para publicar.']:!Number.isFinite(Number(current.price))||Number(current.price)<=0?['price','Seção Preços: informe um preço maior que zero para publicar.']:!current.images.length?['upload','Seção Fotos: adicione ao menos uma foto para publicar.']:null;
    if(missing)throw Object.assign(new Error(missing[1]),{field:missing[0]});
    toProductPayload(current,brands);
    if(!Number.isSafeInteger(current.stock)||current.stock<0)throw Object.assign(new Error('Seção Estoque: informe uma quantidade inteira de estoque.'),{field:'stock'});
    pendingPublication=clone(current);
    showDialog(dialogHead('Revisar anúncio antes de publicar','Confira as alterações e a página completa antes de atualizar a loja.')+'<form id="publishform">'+publicationDiffSummary(pendingPublication)+'<iframe id="publication-preview" title="Prévia completa do produto" src="/?preview=1"></iframe>'+errorBox('publisherror')+'<div class="admin-dialog-actions"><button class="btn out" type="button" data-close>Voltar à edição</button><button class="btn" type="submit">Publicar agora</button></div></form>');
    sendProductPreview(pendingPublication);
  }catch(error){
    showError('#editorerror',error);
    const control=error.field==='upload'?$('#upload'):error.field?$('#editorform [name="'+error.field+'"]'):null;
    if(control){revealEditorControl(control);control.scrollIntoView({block:'center',behavior:'instant'});control.focus({preventScroll:true});}
  }
}
async function publishCurrent(){if(!pendingPublication||!canManageProducts())return;await operation(async isActive=>{const product=await backend.saveListing(pendingPublication,{publish:true});if(!isActive())return;updateCache(product);current=clone(product);editorBaseline=JSON.stringify(product);if(newEditorId===product.id)newEditorId='';pendingPublication=null;dialog.close();returnToList();notify('Anúncio publicado na loja.');},'#publisherror');}
document.addEventListener('focusout',event=>{const field=event.target;if(!field.matches('input[data-money]'))return;try{field.value=formatMoneyInput(field.value);field.setCustomValidity('');if(field.closest('#editorform')){syncForm();updatePreview();}}catch(error){field.setCustomValidity(error.message);}});
async function touchStaffSession(){if(!identity||!dataReady||authBusy||sessionSync||!navigator.onLine)return;sessionSync=true;try{await backend.touchSession(false);}catch{/* Connection gaps are shown as unconfirmed sessions, never invented logout times. */}finally{sessionSync=false;}}
setInterval(()=>void touchStaffSession(),60000);setInterval(()=>{if(!document.hidden)void refreshFeedbackBadge();},60000);document.addEventListener('armin:feedback-changed',event=>{
 if(event.detail?.seen&&identity){
  try{localStorage.setItem(feedbackSeenKey(),new Date().toISOString());}catch{}
  feedbackBadgeCount=0;paintFeedbackBadge();return;
 }
 void refreshFeedbackBadge();
});window.addEventListener('focus',()=>void refreshFeedbackBadge());document.addEventListener('visibilitychange',()=>{if(!document.hidden)void touchStaffSession();});window.addEventListener('focus',()=>void touchStaffSession());
