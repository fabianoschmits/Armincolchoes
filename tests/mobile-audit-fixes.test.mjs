import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { buildStorefront } from '../scripts/storefront.mjs';
import { commercialHelpers } from '../scripts/public-commercial.mjs';

const read = name => readFile(new URL('../' + name, import.meta.url), 'utf8');

test('mobile audit fixes stay in the generated storefront', async () => {
  const [source, css, html] = await Promise.all([read('site/app.js'), read('site/style.css'), read('site/index.html')]);
  const generated = buildStorefront(source, { supabaseUrl: 'https://abcdefghijklmnopqrst.supabase.co', supabasePublishableKey: 'sb_publishable_test' });
  new vm.Script(generated);
  // Favoritos vazio com mensagem propria, sem falar de filtros.
  assert.match(generated, /Nenhum favorito ainda/);
  // Quiz do guia: uma pergunta por vez; controles retraidos com rotulos curtos no seletor mobile.
  assert.match(generated, /data-quiz-answer/);
  assert.match(generated, /anyShort:'Qualquer'/);
  // Painel de filtros so reabre na mesma rota em que foi aberto.
  assert.match(generated, /filter-open-route/);
  // Botao do vendedor no menu desktop e mobile.
  assert.match(html, /staff-manage-link" href="\/painel#\/anuncios">Gerenciar anúncios/);
  assert.match(generated, /staff-manage-link" href="\/painel#\/anuncios">Gerenciar anúncios/);
  assert.match(generated, /syncStaffManageLink/);
  // CSS: hero empilhado, comparacao sem rolagem horizontal, hover sem grudar no toque.
  assert.match(css, /@media\(hover:none\)\{\.nav a:hover:after\{display:none\}/);
  assert.match(css, /\.comparetable\{min-width:0;table-layout:fixed\}/);
  assert.match(css, /\.hero\{grid-template-columns:1fr;height:auto/);
  // Tema azul com as fontes do tema original.
  assert.match(css, /html\[data-theme="azul-posts"\]\{--serif:'Playfair Display',Georgia,serif;--sans:'DM Sans',Arial,sans-serif\}/);
  assert.match(css, /html\[data-theme="azul-posts"\] h1,html\[data-theme="azul-posts"\] h2\{font-family:var\(--serif\);font-weight:500;text-transform:none/);
});

function staffContext({ session, staffRows, refreshOk = true }) {
  const storage = {};
  if (session) storage['sb-abcdefghijklmnopqrst-auth-token'] = JSON.stringify(session);
  const root = { dataset: {} };
  const calls = [];
  const ctx = vm.createContext({
    console, URL, AbortSignal,
    localStorage: { getItem: k => storage[k] ?? null, setItem: (k, v) => { storage[k] = v; } },
    document: { documentElement: root },
    arminConfig: { supabaseUrl: 'https://abcdefghijklmnopqrst.supabase.co', supabasePublishableKey: 'sb_publishable_test' },
    fetch: async url => {
      calls.push(url);
      if (url.includes('/auth/v1/token')) return { ok: refreshOk, json: async () => ({ access_token: 'novo', refresh_token: 'r2', expires_at: Date.now() / 1000 + 3600 }) };
      return { ok: true, json: async () => staffRows };
    }
  });
  vm.runInContext(commercialHelpers, ctx);
  return { ctx, root, storage, calls };
}

test('Gerenciar anuncios aparece so para equipe ativa logada', async () => {
  const future = Date.now() / 1000 + 3600;
  let env = staffContext({ session: null, staffRows: [] });
  await vm.runInContext('syncStaffManageLink()', env.ctx);
  assert.equal(env.root.dataset.staff, undefined);
  assert.equal(env.calls.length, 0, 'deslogado nem consulta o servidor');

  env = staffContext({ session: { access_token: 't', expires_at: future }, staffRows: [{ role: 'seller', active: true }] });
  await vm.runInContext('syncStaffManageLink()', env.ctx);
  assert.equal(env.root.dataset.staff, 'active');

  env = staffContext({ session: { access_token: 't', expires_at: future }, staffRows: [{ role: 'seller', active: false }] });
  await vm.runInContext('syncStaffManageLink()', env.ctx);
  assert.equal(env.root.dataset.staff, undefined, 'inativo nao ve o botao');

  env = staffContext({ session: { access_token: 't', expires_at: future }, staffRows: [] });
  await vm.runInContext('syncStaffManageLink()', env.ctx);
  assert.equal(env.root.dataset.staff, undefined, 'conta sem papel de equipe nao ve o botao');
});

test('sessao expirada do vendedor e renovada antes de validar', async () => {
  const env = staffContext({
    session: { access_token: 'velho', refresh_token: 'r1', expires_at: Date.now() / 1000 - 10 },
    staffRows: [{ role: 'admin', active: true }]
  });
  await vm.runInContext('syncStaffManageLink()', env.ctx);
  assert.equal(env.root.dataset.staff, 'active');
  assert.ok(env.calls[0].includes('/auth/v1/token?grant_type=refresh_token'));
  assert.equal(JSON.parse(env.storage['sb-abcdefghijklmnopqrst-auth-token']).access_token, 'novo');
});

test('menu mobile e gaveta compacta: largura da palavra mais longa, nao a tela toda', async () => {
  const css = await readFile(new URL('../site/style.css', import.meta.url), 'utf8');
  assert.match(css, /#mobilepanel\[data-mode="menu"\]\{right:auto;width:fit-content;max-width:min\(80vw,300px\)/);
  assert.match(css, /#mobilepanel\[data-mode="menu"\] a\{white-space:nowrap;padding:13px 2px\}/);
});
