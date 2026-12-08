import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import path from 'node:path';

export function publicAdminConfig(env = {}) {
  const mode = env.ARMIN_ADMIN_BACKEND || 'demo';
  if (!['demo', 'supabase'].includes(mode)) throw new Error('ARMIN_ADMIN_BACKEND: modo inválido.');
  if (mode === 'demo') return { adminMode: 'demo' };
  let url;
  try { url = new URL(env.SUPABASE_URL); } catch { throw new Error('URL Supabase ausente ou inválida.'); }
  if (url.protocol !== 'https:' || !/^[a-z]{20}\.supabase\.co$/.test(url.hostname) || url.username || url.password || url.port || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('URL Supabase inválida para o painel.');
  }
  if (env.SUPABASE_PROJECT_REF && env.SUPABASE_PROJECT_REF !== url.hostname.split('.')[0]) throw new Error('URL e ref do projeto Supabase não correspondem.');
  const key = env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || '';
  let publicKey = /^sb_publishable_[A-Za-z0-9_-]+$/.test(key);
  if (!publicKey && key.split('.').length === 3) {
    try { publicKey = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role === 'anon'; } catch { /* Invalid key is rejected below. */ }
  }
  if (!publicKey) throw new Error('Use somente uma chave pública publishable ou anon no painel.');
  return { adminMode: 'supabase', supabaseUrl: url.origin, supabasePublishableKey: key };
}

export async function loadAdminConfig(root, processEnv = process.env) {
  let local = {};
  try { local = parseEnv(await readFile(path.join(root, '.env'), 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  return publicAdminConfig({ ...local, ...processEnv });
}

export function publicConfigScript(config) {
  // Serialize only the public allowlist, even if a caller supplies extra fields.
  const safe = config.adminMode === 'supabase'
    ? publicAdminConfig({ ARMIN_ADMIN_BACKEND: 'supabase', SUPABASE_URL: config.supabaseUrl, SUPABASE_PUBLISHABLE_KEY: config.supabasePublishableKey })
    : { adminMode: 'demo' };
  return `window.ARMIN_ADMIN_CONFIG=${JSON.stringify(safe).replace(/</g, '\\u003c')};\n`;
}

export function injectAdminHtml(html, config) {
  if (config.adminMode !== 'supabase') return html;
  const entry = /<script src="\/painel\.js(?:\?[^"]*)?" defer><\/script>/;
  if (!entry.test(html)) throw new Error('Ponto de entrada do painel original não encontrado.');
  return html.replace('Ambiente demonstrativo<br>Sem publicação real','Gestão da loja<br>Acesso restrito').replace('Eletro Armin · Dados demonstrativos locais · Nenhuma alteração é publicada na loja.','Eletro Armin · Gestão de anúncios e equipe').replace('</head>', '<link rel="stylesheet" href="/painel-admin.css"></head>')
    .replace(entry, '<script src="/admin-config.js" defer></script><script src="/painel-admin.js" defer></script>');
}
