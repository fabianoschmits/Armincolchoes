import test from 'node:test';
import assert from 'node:assert/strict';
import {navigationGroups,navigationMarkup,routeTitle,activeNavigationRoute} from '../admin/workspace-ui.js';

function links(markup){
 return Array.from(markup.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g),match=>({
  href:/\bhref="([^"]*)"/.exec(match[1])?.[1],
  id:/\bid="([^"]*)"/.exec(match[1])?.[1],
  content:match[2]
 }));
}

test('seller navigation keeps catalog, delivery and account tasks without administrator destinations',()=>{
 const hrefs=links(navigationMarkup('seller')).map(link=>link.href);
 assert.deepEqual(hrefs,[
  '#/inicio','#/anuncios','#/estoque','#/marcas','#/categorias','#/familias',
  '#/colecoes','#/entregas','#/perfil','#/senha'
 ]);
 assert.deepEqual(navigationGroups('seller').flatMap(group=>group.items.map(item=>item.route)),[
  'inicio','anuncios','estoque','marcas','categorias','familias','colecoes','entregas','perfil','senha'
 ]);
});

test('administrator navigation exposes administrative destinations with the existing integration IDs',()=>{
 const result=links(navigationMarkup('admin'));
 for(const href of ['#/estatisticas','#/configuracoes','#/equipe','#/logs'])assert.ok(result.some(link=>link.href===href));
 assert.equal(result.find(link=>link.href==='#/equipe')?.id,'team-link');
 assert.equal(result.find(link=>link.href==='#/logs')?.id,'logs-link');
 assert.equal(result.filter(link=>link.href==='#/novo').length,0,'criar anúncio só na página Anúncios, não no menu');
 assert.equal(new Set(result.map(link=>link.href)).size,result.length,'each destination has one navigation entry');
});

test('navigation results can be consumed or modified without changing later roles or links',()=>{
 const groups=navigationGroups('admin');
 groups[1].items[0].route='javascript:alert(1)';
 groups[1].items[0].label='<img src=x onerror=alert(1)>';
 groups[1].items.length=0;
 const fresh=navigationGroups('seller');
 assert.ok(fresh.some(group=>group.items.some(item=>item.route==='anuncios')));
 const markup=navigationMarkup('admin');
 assert.ok(links(markup).some(link=>link.href==='#/anuncios'));
 assert.doesNotMatch(markup,/javascript:|<img\b|onerror=/i);
});

test('unrecognized or hostile roles never produce navigation or interpolate user content',()=>{
 for(const role of [undefined,null,'viewer','ADMIN','admin"><img src=x onerror=alert(1)>',['admin'],{toString:()=> 'admin'}]){
  assert.deepEqual(navigationGroups(role),[]);
  assert.equal(navigationMarkup(role),'');
 }
});

test('all navigation links have decorative SVG icons and fixed internal hash destinations',()=>{
 const result=links(navigationMarkup('admin'));
 for(const link of result){
  assert.match(link.href,/^#\/[a-z-]+$/);
  assert.match(link.content,/<svg\b[^>]*aria-hidden="true"[^>]*focusable="false"/);
  assert.doesNotMatch(link.content,/\p{Emoji_Presentation}/u);
 }
});

test('titles preserve all product lifecycle routes and supported detail routes',()=>{
 for(const [route,title] of [
  ['inicio','Visão geral'],['#/anuncios','Anúncios da loja'],['estoque','Estoque'],
  ['rascunhos','Rascunhos'],['pausados','Pausados'],['sem-estoque','Sem estoque'],['excluidos','Excluídos'],
  ['marcas','Marcas'],['categorias','Categorias'],['familias','Famílias de produtos'],
  ['colecoes','Catálogos personalizados'],['entregas','Entregas e fretes'],['estatisticas','Estatísticas'],
  ['configuracoes','Configurações da loja'],['equipe','Equipe'],['#/equipe/novo','Criar conta de vendedor'],
  ['logs','Logs e auditoria'],['perfil','Editar perfil'],['senha','Trocar senha'],
  ['novo','Novo anúncio'],['#/editar/product%2Fone','Editar anúncio']
 ])assert.equal(routeTitle(route),title,route);
});

test('active navigation follows product status tabs and detail pages without trusting unknown routes',()=>{
 for(const route of ['anuncios','rascunhos','pausados','sem-estoque','excluidos','editar/id'])assert.equal(activeNavigationRoute(route),'anuncios',route);
 assert.equal(activeNavigationRoute('#/equipe/novo'),'equipe');
 assert.equal(activeNavigationRoute('#/novo'),'novo');
 assert.equal(activeNavigationRoute('#/estoque'),'estoque');
 for(const route of ['<script>alert(1)</script>','javascript:alert(1)',null,{toString:()=> 'equipe'}]){
  assert.equal(activeNavigationRoute(route),'');
  assert.equal(routeTitle(route),'Visão geral');
 }
});
