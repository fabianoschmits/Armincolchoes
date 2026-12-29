import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { navigationGroups, routeTitle } from '../admin/workspace-ui.js';
import { validateFeedback, createFeedbackHandler } from '../api/feedback.mjs';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('avaliacoes no menu para vendedor e admin, nao so admin', () => {
  for (const role of ['seller', 'admin']) {
    const items = navigationGroups(role).flatMap(g => g.items);
    assert.ok(items.some(i => i.route === 'avaliacoes'), role);
  }
  assert.equal(routeTitle('avaliacoes'), 'Avaliações dos clientes');
});

test('validacao do envio: nota, motivos, pessoa opcional e consentimento', () => {
  assert.equal(validateFeedback({ rating: 3 }), null);
  assert.equal(validateFeedback({ rating: 5, reasons: ['Inventado'] }), null);
  assert.equal(validateFeedback({ rating: 5, person_key: 'profile:xyz' }), null);
  const semPessoa = validateFeedback({ rating: 5, reasons: ['Atendimento', 'Atendimento'] });
  assert.equal(semPessoa.person_key, '');
  assert.deepEqual(semPessoa.reasons, ['Atendimento']);
  const semConsentimento = validateFeedback({ rating: 1, customer_phone: '51999990000', contact_consent: false });
  assert.equal(semConsentimento.customer_phone, '');
  const comConsentimento = validateFeedback({ rating: 2, customer_phone: '(51) 99999-0000', contact_consent: true, source: 'entrega' });
  assert.equal(comConsentimento.customer_phone, '(51) 99999-0000');
  assert.equal(comConsentimento.source, 'entrega');
  const anonimo = validateFeedback({ rating: 4, anonymous: true, customer_name: 'Maria', customer_phone: '51999990000', contact_consent: true });
  assert.equal(anonimo.customer_name, '');
  assert.equal(anonimo.customer_phone, '');
  assert.equal(anonimo.contact_consent, false);
  assert.equal(validateFeedback({ rating: 5, website: 'http://spam.example' }), null, 'honeypot preenchido e recusado');
});

test('api lista pessoas e envia avaliacao pela funcao do banco', async () => {
  const calls = [];
  const client = { rpc: async (name, args) => {
    calls.push([name, args]);
    if (name === 'feedback_people_public') return { data: [
      { key: 'staff:fb6d7312-3d7a-4209-8403-808199144327', name: 'Claudia Fischer', role: 'vendedor', sort_order: 0 },
      { key: 'profile:fb6d7312-3d7a-4209-8403-808199144328', name: 'Interno', role: 'vendedor_interno', sort_order: 10 },
      { key: 'profile:fb6d7312-3d7a-4209-8403-808199144329', name: 'Ajudante Loja', role: 'ajudante_interno', sort_order: 11 },
      { key: 'lixo', name: 'X', role: 'vendedor' }
    ] };
    return { data: 'uuid' };
  } };
  const handler = createFeedbackHandler({
    env: { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' },
    createClientFn: () => client,
    consumeLimit: async () => true,
    consumeBucket: async () => true
  });
  const run = async (method, body) => {
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(text) { this.text = text; } };
    await handler({ method, headers: { origin: 'https://loja.example', host: 'loja.example' }, body }, res);
    return res;
  };
  const list = await run('GET');
  assert.equal(list.statusCode, 200);
  assert.equal(JSON.parse(list.text).data.people.length, 3);
  const sent = await run('POST', { rating: 5, reasons: ['Entrega'] });
  assert.equal(sent.statusCode, 201);
  assert.equal(calls[1][0], 'submit_customer_feedback');
  const bad = await run('POST', { rating: 3 });
  assert.equal(bad.statusCode, 400);
});

test('pagina do cliente: carinha, motivos, pessoa opcional, google igual', async () => {
  const page = await read('site/como-foi.html');
  for (const text of ['Como foi', 'melhorar o atendimento', 'Quem te atendeu?',
    'Só a loja', 'Avaliar também no Google', 'independente da nota',
    '/api/feedback', 'Motorista de entregas', 'Ajudante de entregas',
    'Vendedor interno', 'Ajudante interno da loja',
    'Quero avaliar anonimamente', 'sem nome e sem telefone'])
    assert.ok(page.includes(text), text);
  assert.ok(!/prêmio|premio|raspadinha/i.test(page), 'sem premio nem raspadinha');
  const home = await read('site/index.html');
  assert.ok(home.includes('href="/como-foi"'), 'link no rodape');
});

test('painel ve todas, trata retorno e cadastra perfil so de feedback', async () => {
  const commercial = await read('admin/commercial.js');
  for (const text of ['feedbackPage', 'Precisam de retorno', 'Assumir retorno',
    'feedback-filter', 'melhorar o atendimento, não para punir',
    'feedback-customer', 'Avaliação anônima', 'retorno autorizado',
    'Material para imprimir e colocar no balcão', 'feedback-material',
    '/api/feedback-material?file=plaquinha', '/api/feedback-material?file=cartao',
    '/api/feedback-material?file=pdf', '100% / tamanho real'])
    assert.ok(commercial.includes(text), text);
  assert.ok(!commercial.includes('feedback-material" open'), 'material comeca retraido');
  const painelAdmin = await read('admin/painel-admin.js');
  assert.ok(!painelAdmin.includes('feedback-people-add" open'), 'cadastro de colaborador comeca retraido');
  const css = await read('admin/painel-admin.css');
  assert.match(css, /\.feedback-item\{[^}]*border-left:5px solid var\(--navy\)[^}]*background:var\(--paper\)/);
  assert.match(css, /\.feedback-item\.low\{border-left-color:var\(--red\)\}/);
  const api = await read('api/feedback.mjs');
  for (const text of ['feedback-submit-day', 'feedback-target', 'feedback-duplicate', 'limit:3,windowSeconds:3600'])
    assert.ok(api.includes(text), text);
  const painel = await read('admin/painel-admin.js');
  for (const text of ['Perfis só de feedback', 'não têm login nem acesso ao painel',
    'Motorista de entregas', 'Ajudante de entregas', 'feedbackperson',
    'value="vendedor_interno">Vendedor interno', 'value="ajudante_interno">Ajudante interno da loja',
    'Adicionar colaborador', 'feedback-people-add', 'data-feedback-person-cancel',
    'data-feedback-person-edit', 'data-feedback-person-delete', 'data-feedback-person-toggle',
    'Editar colaborador', 'Salvar alterações', 'Excluir colaborador',
    'As avaliações que ele já recebeu continuam na página da equipe'])
    assert.ok(painel.includes(text), text);
  const backend = await read('admin/backend.js');
  for (const text of ['loadFeedback', 'staff_update_feedback', 'admin_save_feedback_person', 'admin_delete_feedback_person', 'deleteFeedbackPerson'])
    assert.ok(backend.includes(text), text);
});

test('migration: rls equipe ve tudo, publico nao le, perfil sem login', async () => {
  const sql = await read('supabase/migrations/20261228000100_feedback_clientes.sql');
  assert.match(sql, /customer_feedback_staff_read[\s\S]*is_staff\(\)/);
  assert.match(sql, /revoke all on public\.feedback_people, public\.customer_feedback from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.submit_customer_feedback\(jsonb\) to service_role/);
  assert.match(sql, /sales_contact/);
  assert.match(sql, /'motorista','ajudante'/);
  const funcoes = await read('supabase/migrations/20261228000200_feedback_funcoes_internas.sql');
  for (const role of ['vendedor_interno', 'ajudante_interno'])
    assert.ok(funcoes.includes("'" + role + "'"), role);
  assert.match(funcoes, /feedback_people_role_check/);
  assert.match(funcoes, /customer_feedback_person_role_check/);
  assert.ok(!/grant select on public\.customer_feedback to anon/.test(sql));
  const excluir = await read('supabase/migrations/20261228000300_feedback_excluir_colaborador.sql');
  assert.match(excluir, /admin_delete_feedback_person/);
  assert.match(excluir, /is_admin\(\)/);
  assert.match(excluir, /delete from public\.feedback_people/);
  assert.match(excluir, /person_kind='profile' and staff_user_id is null/);
  assert.ok(!/delete from public\.customer_feedback/.test(excluir), 'excluir colaborador nao apaga avaliacoes');
});

test('avaliacoes publicas: autoriza marcada, publica automatico, equipe retira, badge reseta ao ver', async () => {
  const pub = validateFeedback({ rating: 5, publish_consent: true });
  assert.equal(pub.publish_consent, true);
  assert.equal(validateFeedback({ rating: 5 }).publish_consent, false);
  assert.equal(validateFeedback({ rating: 5, publish_consent: 'sim' }), null);
  const page = await read('site/como-foi.html');
  assert.ok(page.includes('id="publish" checked'), 'opcao de publicar ja marcada');
  assert.ok(page.includes('Autorizo publicar minha avaliação no site'));
  assert.ok(page.includes('Meu telefone nunca aparece'));
  assert.ok(!/retirar do site|equipe pode retirar/i.test(page), 'cliente nao e informado da retirada');
  const home = await read('site/app.js');
  for (const text of ['Quem comprou, conta como foi', 'publicReviewsSection', '/api/feedback?public=1&limit=3', 'Avaliar meu atendimento', '#/avaliacoes', 'reviewsPage', '/api/feedback?public=1&limit=100', "path==='/avaliacoes'?reviewsPage()", 'loadAllPublicReviews'])
    assert.ok(home.includes(text), text);
  const reviews = await read('site/avaliacoes.html');
  for (const text of ['Avaliações dos clientes', '/#/avaliacoes'])
    assert.ok(reviews.includes(text), text);
  const index = await read('site/index.html');
  assert.ok(index.includes('href="#/avaliacoes"'), 'rodape abre avaliacoes dentro do site');
  assert.ok(!home.includes('href="/avaliacoes"'), 'sem link para pagina fora do site');
  const commercial = await read('admin/commercial.js');
  for (const text of ['Retirar do site', 'Publicar no site', 'Publicada no site', 'Cliente não autorizou publicar', "detail:{seen:true}"])
    assert.ok(commercial.includes(text), text);
  const backend = await read('admin/backend.js');
  for (const text of ['staff_set_feedback_published', 'setFeedbackPublished', 'countNewFeedback', "eq('status','nova')"])
    assert.ok(backend.includes(text), text);
  const painel = await read('admin/painel-admin.js');
  for (const text of ['data-feedback-badge', 'refreshFeedbackBadge', 'armin-feedback-seen-', 'feedbackBadgeCount=0'])
    assert.ok(painel.includes(text), text);
  const nav = await read('admin/workspace-ui.js');
  assert.ok(nav.includes('data-feedback-badge'), 'badge ao lado do item do menu');
  const sql = await read('supabase/migrations/20261228000400_feedback_publicas.sql');
  for (const text of ['publish_consent', 'published_at', 'feedback_public_list', 'staff_set_feedback_published',
    "case when v_publish then now() end", 'Cliente da Eletro Armin', 'is_staff()'])
    assert.ok(sql.includes(text), text);
  assert.ok(!/customer_phone/.test(sql.split('feedback_public_list')[1].split('staff_set_feedback_published')[0].replace(/--.*$/gm, '')), 'lista publica sem telefone');
});

test('seguranca da criacao: limite 500, sem script/link, sem extrair dados', async () => {
  assert.equal(validateFeedback({ rating: 5, comment: 'a'.repeat(501) }), null);
  assert.ok(validateFeedback({ rating: 5, comment: 'a'.repeat(500) }));
  const limpo = validateFeedback({ rating: 5, comment: '<script>alert(1)</script> Muito bom', customer_name: '<b>Maria</b> Silva' });
  assert.ok(!/[<>]/.test(limpo.comment + limpo.customer_name));
  assert.equal(validateFeedback({ rating: 5, comment: 'veja https://spam.example' }), null);
  const page = await read('site/como-foi.html');
  assert.ok(page.includes('maxlength="500"') && page.includes('0/500 caracteres'));
  const api = await read('api/feedback.mjs');
  assert.ok(api.includes("feedback-public") && api.includes('limit:120'));
  assert.ok(!api.includes('customer_phone:item'), 'api publica nao devolve telefone');
});
