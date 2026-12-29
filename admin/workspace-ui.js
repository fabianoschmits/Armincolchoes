// Pure presentation helpers. Navigation destinations and labels are allowlisted here.
const GROUPS = [
 {id:'inicio',label:'',items:[
  {route:'inicio',label:'Início',icon:'house'}
 ]},
 {id:'produtos',label:'Produtos da loja',items:[
  {route:'anuncios',label:'Anunciados',icon:'store',overview:false},
  {route:'rascunhos',label:'Rascunhos',icon:'file',overview:false},
  {route:'pausados',label:'Arquivados',icon:'archive',overview:false},
  {route:'sem-estoque',label:'Sem estoque',icon:'package-x',overview:false},
  {route:'excluidos',label:'Excluídos',icon:'trash',overview:false}
 ]},
 {id:'catalogo',label:'Catálogo e estoque',items:[
  {route:'estoque',label:'Estoque',icon:'boxes'},
  {route:'marcas',label:'Marcas',icon:'tag'},
  {route:'categorias',label:'Categorias',icon:'grid'},
  {route:'familias',label:'Famílias de produtos',icon:'layers'}
 ]},
 {id:'divulgacao',label:'Divulgação',items:[
  {route:'carrossel',label:'Carrossel da página inicial',icon:'gallery'},
  {route:'colecoes',label:'Catálogos personalizados',icon:'book-open'},
  {route:'vitrine',label:'Propagandas de Vitrine',icon:'tv',adminOnly:true}
 ]},
 {id:'gestao',label:'Gestão da loja',items:[
  {route:'avaliacoes',label:'Avaliações dos clientes',icon:'star'},
  {route:'entregas',label:'Entregas e fretes',icon:'truck'},
  {route:'estatisticas',label:'Estatísticas',icon:'chart',adminOnly:true},
  {route:'configuracoes',label:'Configurações da loja',icon:'settings',adminOnly:true},
  {route:'equipe',label:'Equipe',icon:'users',id:'team-link',adminOnly:true},
  {route:'logs',label:'Logs e auditoria',icon:'logs',id:'logs-link',adminOnly:true}
 ]},
 {id:'conta',label:'Minha conta',items:[
  {route:'perfil',label:'Editar perfil',icon:'user'},
  {route:'senha',label:'Trocar senha',icon:'key'}
 ]}
];

const TITLES = {
 inicio:'Visão geral',anuncios:'Anúncios da loja',estoque:'Estoque',
 rascunhos:'Rascunhos',pausados:'Arquivados','sem-estoque':'Sem estoque',excluidos:'Excluídos',
 marcas:'Marcas',categorias:'Categorias',familias:'Famílias de produtos',
 carrossel:'Carrossel da página inicial',avaliacoes:'Avaliações dos clientes',colecoes:'Catálogos personalizados',entregas:'Entregas e fretes',estatisticas:'Estatísticas',
 configuracoes:'Configurações da loja',vitrine:'Propagandas de Vitrine',equipe:'Equipe',logs:'Logs e auditoria',
 perfil:'Editar perfil',senha:'Trocar senha',novo:'Novo anúncio',editar:'Editar anúncio'
};

/*
 * Lucide SVG icons: https://github.com/lucide-icons/lucide/tree/main/icons
 * ISC License
 * Copyright (c) 2026 Lucide Icons and Contributors
 * Permission to use, copy, modify, and/or distribute this software for any
 * purpose with or without fee is hereby granted, provided that the above
 * copyright notice and this permission notice appear in all copies.
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
 * WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
 * MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
 * ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
 * WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
 * ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
 * OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
 *
 * The plus icon is derived from Feather under the MIT License.
 * Copyright (c) 2013-present Cole Bemis
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
const ICONS = {
 house:'<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
 store:'<path d="M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5"/><path d="M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244"/><path d="M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"/>',
 boxes:'<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><polyline points="3.29 7 12 12 20.71 7"/><path d="m7.5 4.27 9 5.15"/>',
 tag:'<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
 grid:'<path d="M12 3v18"/><path d="M3 12h18"/><rect x="3" y="3" width="18" height="18" rx="2"/>',
 layers:'<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
 'book-open':'<path d="M12 5v16"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/>',
 truck:'<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
 chart:'<path d="M5 21v-6"/><path d="M12 21V3"/><path d="M19 21V9"/>',
 settings:'<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
 users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
 logs:'<path d="M3 5h1"/><path d="M3 12h1"/><path d="M3 19h1"/><path d="M8 5h1"/><path d="M8 12h1"/><path d="M8 19h1"/><path d="M13 5h8"/><path d="M13 12h8"/><path d="M13 19h8"/>',
 user:'<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
 key:'<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>',
 plus:'<path d="M5 12h14"/><path d="M12 5v14"/>',
 file:'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
 archive:'<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
 'package-x':'<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m14.5 9.5-5 5"/><path d="m9.5 9.5 5 5"/>',
 trash:'<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>',
 gallery:'<rect x="2" y="3" width="20" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
 star:'<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.123 2.123 0 0 0 1.597-1.16z"/>',
 tv:'<rect x="2" y="7" width="20" height="15" rx="2"/><polyline points="17 2 12 7 7 2"/>'
};

const escapeHtml = value => String(value).replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));

function iconMarkup(name){
 return '<svg class="workspace-icon" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+ICONS[name]+'</svg>';
}

/** Returns independent navigation data for a recognized staff role. */
export function navigationGroups(role){
 if(role!=='admin'&&role!=='seller')return [];
 return GROUPS.map(group=>({
  id:group.id,label:group.label,
  items:group.items.filter(item=>!item.adminOnly||role==='admin').map(({adminOnly,...item})=>({...item}))
 }));
}

function linkMarkup(item){
 const badge=item.route==='avaliacoes'?'<span class="workspace-nav-badge" data-feedback-badge hidden aria-label="Novas avaliações"></span>':'';
 return '<a class="workspace-nav-link" href="#/'+escapeHtml(item.route)+'" data-nav-route="'+escapeHtml(item.route)+'"'+(item.id?' id="'+escapeHtml(item.id)+'"':'')+'>'+iconMarkup(item.icon)+'<span class="workspace-nav-label">'+escapeHtml(item.label)+'</span>'+badge+'</a>';
}

/** HTML for the existing sidebar nav; categories start retracted unless expandedGroups says otherwise. */
export function navigationMarkup(role,expandedGroups=[]){
 const groups=navigationGroups(role);
 if(!groups.length)return '';
 const expanded=new Set(expandedGroups);
 return groups.map(group=>{
  if(!group.label)return '<div class="workspace-nav-group workspace-nav-home"><div class="workspace-nav-list">'+group.items.map(linkMarkup).join('')+'</div></div>';
  const headingId='workspace-nav-'+group.id;
  const listId=headingId+'-list';
  const open=expanded.has(group.id);
  return '<section class="workspace-nav-group" aria-labelledby="'+escapeHtml(headingId)+'"><h2 class="workspace-nav-heading" id="'+escapeHtml(headingId)+'"><button type="button" class="workspace-nav-toggle" data-nav-group="'+escapeHtml(group.id)+'" aria-expanded="'+open+'" aria-controls="'+escapeHtml(listId)+'"><span>'+escapeHtml(group.label)+'</span><svg class="workspace-nav-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></h2><div class="workspace-nav-list" id="'+escapeHtml(listId)+'"'+(open?'':' hidden')+'>'+group.items.map(linkMarkup).join('')+'</div></section>';
 }).join('');
}

function routeParts(route){
 if(typeof route!=='string')return [];
 return route.trim().replace(/^#?\//,'').split(/[/?#]/);
}

/** Plain text for textContent, accepting a route name, hash, or detail subroute. */
export function routeTitle(route){
 const [key,detail]=routeParts(route);
 if(key==='equipe'&&detail==='novo')return 'Criar conta de vendedor';
 if(key==='configuracoes')return {loja:'Configurações · Loja',condicoes:'Configurações · Condições comerciais',entrega:'Configurações · Retirada e entrega',temas:'Configurações · Aparência e temas',tv:'Propagandas de Vitrine'}[detail]||TITLES.configuracoes;
 return Object.hasOwn(TITLES,key)?TITLES[key]:TITLES.inicio;
}

/** Product lifecycle tabs and editor details belong to the catalog navigation item. */
export function activeNavigationRoute(route){
 const [key]=routeParts(route);
 if(key==='editar')return 'anuncios';
 return Object.hasOwn(TITLES,key)?key:'';
}
