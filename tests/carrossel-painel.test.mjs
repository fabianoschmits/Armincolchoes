import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { navigationGroups, routeTitle } from '../admin/workspace-ui.js';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('carrossel fica em Divulgacao para vendedor e admin', () => {
  for (const role of ['seller', 'admin']) {
    const group = navigationGroups(role).find(g => g.id === 'divulgacao');
    assert.ok(group.items.some(i => i.route === 'carrossel'), role);
  }
  assert.equal(routeTitle('carrossel'), 'Carrossel da página inicial');
});

test('painel adiciona publicado, cria exclusivo, edita padrao e preve clicando', async () => {
  const commercial = await read('admin/commercial.js');
  for (const text of ['Adicionar anúncio publicado','Criar slide exclusivo','Como está no site',
    'Toque no slide para editar','Salvar carrossel','carousel-add-product','carousel-new',
    'carousel-edit','carousel-remove','staff_save_home_carousel'.replace('staff_save_home_carousel','saveHomeCarousel')])
    assert.ok(commercial.includes(text), text);
  const backend = await read('admin/backend.js');
  assert.match(backend, /staff_save_home_carousel/);
  assert.match(backend, /loadHomeCarousel/);
});

test('site monta slides salvos e migration valida equipe e publicados', async () => {
  const app = await read('site/app.js');
  assert.match(app, /home_carousel_slides/);
  assert.match(app, /after_products/);
  const sql = await read('supabase/migrations/20261222000100_carrossel_painel.sql');
  assert.match(sql, /is_staff\(\)/);
  assert.match(sql, /listing_state='announced'/);
  assert.match(sql, /home_carousel_slides/);
});

test('slide nao-anuncio aceita foto personalizada enviada pela equipe', async () => {
  const commercial = await read('admin/commercial.js');
  for (const text of ['Subir foto personalizada','data-carousel-photo-upload','uploadCarouselImage','Foto personalizada enviada'])
    assert.ok(commercial.includes(text), text);
  const backend = await read('admin/backend.js');
  assert.match(backend, /uploadCarouselImage/);
  assert.match(backend, /armin-products/);
  assert.match(backend, /carrossel\//);
  const sql = await read('supabase/migrations/20261222000200_carrossel_foto_personalizada.sql');
  assert.match(sql, /armin-products/);
  assert.match(sql, /is_staff\(\)/);
  assert.match(sql, /carrossel\//);
});

test('salvar carrossel nao usa DELETE sem WHERE (safeupdate da API)', async () => {
  const sql = await read('supabase/migrations/20261222000300_carrossel_salvar_delete_where.sql');
  assert.match(sql, /delete from public\.carousel_highlights where true;/);
  assert.doesNotMatch(sql, /delete from public\.carousel_highlights;/);
});

test('slide novo abre vazio com exemplos em placeholder, nao valores', async () => {
  const commercial = await read('admin/commercial.js');
  assert.match(commercial, /action==='carousel-new'.*eyebrow:'',title:'',text:'',button_label:'',button_url:''/);
  assert.doesNotMatch(commercial, /title:'Título do novo slide'/);
  for (const text of ['placeholder="Ex.: Novidade na Eletro Armin"',
    'placeholder="Ex.: Ofertas de Natal na loja"',
    'placeholder="Ex.: Escreva aqui o que o cliente precisa saber."',
    'placeholder="Ex.: Ver colchões"','Os textos em cinza são só exemplos'])
    assert.ok(commercial.includes(text), text);
  // cancelar nao adiciona: so entra na lista ao aplicar
  assert.match(commercial, /pendingCarouselSlide=\{key:'slide-'\+slide\.id/);
  assert.match(commercial, /if\(!existing\)\{carouselItems\.push\(item\);pendingCarouselSlide=null;\}/);
});
