import test from 'node:test';
import assert from 'node:assert/strict';
import { createStaffLoginHandler } from '../api/staff-login.mjs';

function mockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) { this.headers[k] = v; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
    end(text) { this.body = JSON.parse(text); }
  };
}

test('staff-login resolves active staff full_name case-insensitively and rejects ambiguous or invalid names', async () => {
  const users = [
    { id: 'u1', email: 'ana@armin.test', user_metadata: { full_name: 'Ana Silva' } },
    { id: 'u2', email: 'joao1@armin.test', user_metadata: { full_name: 'João' } },
    { id: 'u3', email: 'joao2@armin.test', user_metadata: { full_name: 'João' } }
  ];
  const handler = createStaffLoginHandler({
    env: { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'pub', SUPABASE_SERVICE_ROLE_KEY: 'srv' },
    createClientFn: () => ({
      from: () => ({ select: () => ({ eq: async () => ({ data: [{ user_id: 'u1' }, { user_id: 'u2' }, { user_id: 'u3' }], error: null }) }) }),
      auth: {
        admin: { listUsers: async () => ({ data: { users }, error: null }) },
        signInWithPassword: async ({ email, password }) =>
          email === 'ana@armin.test' && password === 'secret123456'
            ? { data: { session: { access_token: 'tok', refresh_token: 'ref' } }, error: null }
            : { data: null, error: { message: 'Invalid' } }
      }
    })
  });

  const okRes = mockRes();
  await handler({ method: 'POST', headers: {}, body: { name: '  ana silva ', password: 'secret123456' } }, okRes);
  assert.equal(okRes.statusCode, 200);
  assert.deepEqual(okRes.body.data, { access_token: 'tok', refresh_token: 'ref' });

  const ambigRes = mockRes();
  await handler({ method: 'POST', headers: {}, body: { name: 'João', password: 'secret123456' } }, ambigRes);
  assert.equal(ambigRes.statusCode, 409);
  assert.equal(ambigRes.body.error.code, 'AMBIGUOUS_NAME');

  const badRes = mockRes();
  await handler({ method: 'POST', headers: {}, body: { name: 'Desconhecido', password: 'secret123456' } }, badRes);
  assert.equal(badRes.statusCode, 401);
  assert.equal(badRes.body.error.code, 'INVALID_CREDENTIALS');
});
