// Skeletons fieis ao painel (pedido Fabiano 16/12): mesma estrutura e
// classes das paginas/cards reais (head, stats, overview-card, listing,
// admin-product, management-row, team-member, audit-event, editor),
// trocando texto/foto por barras .sk. Nada inventado.
const line = (w = 'sk-w70', extra = '') => '<span class="sk sk-line ' + w + (extra ? ' ' + extra : '') + '" aria-hidden="true"></span>';
const head = (title, desc, create = false) =>
  '<div class="head"><div><h1>' + title + '</h1><p>' + desc + '</p></div>' +
  (create ? '<span class="btn sk-btn" aria-hidden="true"></span>' : '') + '</div>';

export function skeletonAdminCard(stock = false) {
  if (stock) {
    return '<article class="admin-product management-product stock-product" aria-hidden="true">' +
      '<div class="admin-photo stock-photo"><div class="sk sk-fill"></div></div>' +
      '<div class="admin-product-body stock-body"><small class="product-meta">' + line('sk-w40') + '</small>' +
      '<strong class="product-name">' + line('sk-w90') + line('sk-w60') + '</strong>' +
      '<small class="stock-sku">' + line('sk-w40') + '</small>' +
      '<div class="admin-price">' + line('sk-w50', 'sk-line-lg') + '</div>' +
      '<div class="stockline"><span>' + line('sk-w70') + '</span></div>' +
      '<div class="card-actions stock-actions"><span class="btn small sk-btn"></span></div></div></article>';
  }
  return '<article class="admin-product management-product" aria-hidden="true">' +
    '<div class="admin-photo card-carousel"><div class="sk sk-fill"></div></div>' +
    '<div class="admin-product-body"><small class="product-meta">' + line('sk-w40') + '</small>' +
    '<strong class="product-name">' + line('sk-w90') + line('sk-w60') + '</strong>' +
    '<small class="stock-sku">' + line('sk-w40') + '</small>' +
    '<div class="admin-price">' + line('sk-w50', 'sk-line-lg') + '</div>' +
    '<div class="stockline"><span>' + line('sk-w60') + '</span><small>' + line('sk-w40') + '</small></div>' +
    '<div class="card-actions"><span class="btn small sk-btn"></span><span class="btn out small sk-btn"></span></div>' +
    '<details class="card-more-actions"><summary>Mais ações</summary></details></div></article>';
}

export function skeletonAdsList(route = 'anuncios', title = 'Anúncios da loja') {
  const stock = route === 'estoque';
  return head(title, stock ? 'Registre vendas e reposições.' : 'Gerencie seus anúncios e prepare novos produtos.', route === 'anuncios') +
    '<section class="listing"><div class="listheading"><h2>' + (stock ? 'Produtos em estoque' : 'Anúncios') + '</h2></div>' +
    '<form class="tools filters-collapsible" aria-hidden="true"><label class="filter-search"><span>Pesquisar</span><div class="sk sk-field"></div></label>' +
    '<span class="btn out filters-toggle sk-btn"></span></form>' +
    '<div class="admin-grid' + (stock ? ' admin-stock-list' : '') + '">' +
    Array.from({ length: 8 }, () => skeletonAdminCard(stock)).join('') + '</div></section>';
}

export function skeletonOverview() {
  const stats = ['Anunciados', 'Rascunhos', 'Pausados', 'Sem estoque', 'Excluídos']
    .map(label => '<span class="stat statbutton"><small>' + label + '</small><strong>' + line('sk-w40', 'sk-line-lg') + '</strong></span>').join('');
  const groups = ['Catálogo', 'Divulgação', 'Gestão da loja', 'Minha conta'].map(label =>
    '<section class="overview-group"><h2>' + label + '</h2><div class="overview-grid">' +
    Array.from({ length: 4 }, () => '<span class="overview-card" aria-hidden="true"><strong>' + line('sk-w60') + '</strong><span>' + line('sk-w90') + '</span><small>' + line('sk-w40') + '</small></span>').join('') +
    '</div></section>').join('');
  return head('Visão geral', 'Panorama da loja. Cada seção cuida das suas próprias opções.') +
    '<div class="stats lifecycle-stats overview-stats">' + stats + '</div>' + groups;
}

export function skeletonManagement(title) {
  const rows = Array.from({ length: 6 }, () =>
    '<div class="management-row" aria-hidden="true"><div class="management-row-main"><strong>' + line('sk-w50') +
    '</strong><p>' + line('sk-w90') + '</p><div class="management-row-meta"><small>' + line('sk-w40') + '</small></div></div>' +
    '<div class="management-row-actions"><span class="btn out small sk-btn"></span></div></div>').join('');
  return '<section class="management-page">' + head(title, '') +
    '<form class="management-toolbar" aria-hidden="true"><label class="field"><span>Pesquisar</span><div class="sk sk-field"></div></label>' +
    '<span class="btn sk-btn"></span></form>' +
    '<div class="management-list">' + rows + '</div></section>';
}

export function skeletonStats() {
  const metrics = Array.from({ length: 4 }, () =>
    '<div aria-hidden="true"><dt>' + line('sk-w70') + '</dt><dd class="metric-value">' + line('sk-w40', 'sk-line-lg') + '</dd></div>').join('');
  const charts = Array.from({ length: 2 }, () =>
    '<section class="management-chart" aria-hidden="true"><h2>' + line('sk-w50') + '</h2>' +
    Array.from({ length: 5 }, () => '<p>' + line('sk-w90') + '</p>').join('') + '</section>').join('');
  return '<section class="management-page">' + head('Estatísticas', 'Acompanhe o interesse dos visitantes nos produtos e catálogos.') +
    '<form class="management-toolbar" aria-hidden="true"><label class="field"><span>Período</span><div class="sk sk-field"></div></label>' +
    '<span class="btn out sk-btn"></span></form>' +
    '<dl class="metrics-summary stats-cards">' + metrics + '</dl>' +
    '<div class="management-charts">' + charts + '</div></section>';
}

export function skeletonSettings() {
  const fields = Array.from({ length: 4 }, (_, i) =>
    '<label class="field' + (i % 2 ? ' full' : '') + '" aria-hidden="true"><span>' + line('sk-w40') + '</span><div class="sk sk-field"></div></label>').join('');
  return '<section class="management-page">' + head('Configurações da loja', 'Informações de contato e condições exibidas na loja.') +
    '<form class="form settings-layout"><fieldset class="settings-fields" disabled><div class="fields">' + fields + '</div></fieldset>' +
    '<div class="admin-dialog-actions settings-actions"><span class="btn sk-btn" aria-hidden="true"></span></div></form></section>';
}

export function skeletonTeam() {
  return Array.from({ length: 3 }, () =>
    '<article class="team-member" aria-hidden="true"><div class="team-member-details"><strong>' + line('sk-w50') +
    '</strong><p>' + line('sk-w60') + '</p><div class="team-badges"><span class="pill">' + line('sk-w40') + '</span>' +
    '<span class="pill">' + line('sk-w40') + '</span></div><p>' + line('sk-w60') + '</p></div>' +
    '<span class="btn out small sk-btn"></span></article>').join('');
}

export function skeletonAudit() {
  return '<div class="audit-events">' + Array.from({ length: 4 }, () =>
    '<article class="card audit-event" aria-hidden="true"><div class="audit-event-head"><div><strong>' + line('sk-w50') +
    '</strong><p>' + line('sk-w70') + '</p></div><time>' + line('sk-w40') + '</time></div><p>' + line('sk-w60') + '</p></article>').join('') + '</div>';
}

export function skeletonEditor() {
  const sections = ['Informações do anúncio', 'Fotos do produto', 'Preços e ofertas', 'Estoque', 'Características', 'Variações', 'Destaque no carrossel']
    .map(title => '<details class="card editor-section" aria-hidden="true"><summary><span class="editor-section-label"><strong>' + title +
      '</strong><small>' + line('sk-w60') + '</small></span></summary></details>').join('');
  return '<div class="head editor-heading"><div><h1>Editar anúncio</h1><p>Prepare as informações, fotos, preço e estoque. Revise antes de publicar na loja.</p></div></div>' +
    '<div class="editor"><form class="form">' + sections + '</form>' +
    '<div class="sidepreview"><div class="card"><h2>Prévia do anúncio</h2>' + skeletonAdminCard(false) + '</div></div></div>';
}

const listTitles = {
  anuncios: 'Anúncios da loja', rascunhos: 'Rascunhos', pausados: 'Pausados',
  'sem-estoque': 'Sem estoque', excluidos: 'Excluídos', estoque: 'Estoque',
};
const managementTitles = {
  marcas: 'Marcas', categorias: 'Categorias', familias: 'Famílias de produtos',
  colecoes: 'Catálogos personalizados', entregas: 'Entregas e fretes',
};

export function panelSkeleton(route, message) {
  const status = '<p class="sk-status" role="status">' + (message || 'Carregando…') + '</p>';
  if (!route || route === 'inicio') return status + skeletonOverview();
  if (listTitles[route]) return status + skeletonAdsList(route, listTitles[route]);
  if (route === 'editar' || route === 'novo') return status + skeletonEditor();
  if (route === 'estatisticas') return status + skeletonStats();
  if (route === 'configuracoes' || route === 'vitrine') return status + skeletonSettings();
  if (route === 'equipe') return status + head('Equipe', 'Consulte os contatos e gerencie quem pode acessar o painel.', true) +
    '<section class="card team-directory"><div class="listheading"><h2>Contas da equipe</h2></div>' + skeletonTeam() + '</section>';
  if (route === 'logs') return status + head('Logs e auditoria', 'Alterações no catálogo, configurações e registros de conexão da equipe.') + skeletonAudit();
  if (managementTitles[route]) return status + skeletonManagement(managementTitles[route]);
  return status + skeletonOverview();
}
