import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { publicAdminConfig, injectAdminHtml, publicConfigScript } from '../scripts/admin-config.mjs';

const allowed = {
  ARMIN_ADMIN_BACKEND: 'supabase',
  SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example_public_key',
};

test('demo leaves original panel HTML byte-for-byte and exposes no configured credentials', async () => {
  const html = await readFile(new URL('../site/painel.html', import.meta.url), 'utf8');
  const config = publicAdminConfig({ ...allowed, ARMIN_ADMIN_BACKEND: 'demo', SUPABASE_ACCESS_TOKEN: 'private-token' });
  assert.deepEqual(config, { adminMode: 'demo' });
  assert.equal(injectAdminHtml(html, config), html);
});

test('remote configuration uses an explicit allowlist and injects one controller', async () => {
  const config = publicAdminConfig({ ...allowed, SUPABASE_ACCESS_TOKEN: 'private-token', SUPABASE_DB_PASSWORD: 'private-password', SUPABASE_SERVICE_ROLE_KEY: 'private-service' });
  assert.deepEqual(config, { adminMode: 'supabase', supabaseUrl: allowed.SUPABASE_URL, supabasePublishableKey: allowed.SUPABASE_PUBLISHABLE_KEY });
  const html = injectAdminHtml(await readFile(new URL('../site/painel.html', import.meta.url), 'utf8'), config);
  assert.equal((html.match(/src="\/painel-admin.js"/g) || []).length, 1);
  assert.equal(html.includes('src="/painel.js?'), false);
  assert.ok(html.includes('href="/painel-admin.css"'));
  assert.ok(html.indexOf('src="/admin-config.js"') < html.indexOf('src="/painel-admin.js"'));
  assert.equal(publicConfigScript(config).includes('private-'), false);
});

test('a service key or privileged JWT cannot be embedded as a public browser key', () => {
  const jwt = role => ['e30', Buffer.from(JSON.stringify({ role })).toString('base64url'), 'signature'].join('.');
  assert.throws(() => publicAdminConfig({ ...allowed, SUPABASE_PUBLISHABLE_KEY: 'sb_secret_never_public' }), /pública|publishable/i);
  assert.throws(() => publicAdminConfig({ ...allowed, SUPABASE_PUBLISHABLE_KEY: jwt('service_role') }), /pública|anon/i);
  assert.equal(publicAdminConfig({ ...allowed, SUPABASE_PUBLISHABLE_KEY: '', SUPABASE_ANON_KEY: jwt('anon') }).supabasePublishableKey, jwt('anon'));
});

test('remote mode fails closed for missing credentials, unsafe URLs or conflicting project references', () => {
  assert.throws(() => publicAdminConfig({ ARMIN_ADMIN_BACKEND: 'supabase' }), /URL|configuração/i);
  assert.throws(() => publicAdminConfig({ ...allowed, SUPABASE_URL: 'https://user:password@example.com' }), /URL/i);
  assert.throws(() => publicAdminConfig({ ...allowed, SUPABASE_PROJECT_REF: 'zyxwvutsrqponmlkjihg' }), /projeto|ref/i);
  assert.throws(() => publicAdminConfig({ ...allowed, ARMIN_ADMIN_BACKEND: 'supabse' }), /modo|BACKEND/i);
});

test('remote HTML is never silently served as demo when the expected entry point changes', () => {
  assert.throws(() => injectAdminHtml('<html><head></head><body></body></html>', publicAdminConfig(allowed)), /painel|entrada/i);
});
