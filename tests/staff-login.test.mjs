import test from 'node:test';
import assert from 'node:assert/strict';
import { createStaffLoginHandler, normalizeLoginName } from '../api/staff-login.mjs';

function mockRes() {
  return {
    statusCode: 200,
    headers: { host: 'loja.test', origin: 'https://loja.test' },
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
      rpc:async()=>({data:true,error:null}),
      from: () => ({ select: async () => ({ data: [{ user_id: 'u1', active: true }, { user_id: 'u2', active: true }, { user_id: 'u3', active: true }], error: null }) }),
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
  await handler({ method: 'POST', headers: { host: 'loja.test', origin: 'https://loja.test' }, body: { name: '  ana silva ', password: 'secret123456' } }, okRes);
  assert.equal(okRes.statusCode, 200);
  assert.deepEqual(okRes.body.data, { access_token: 'tok', refresh_token: 'ref' });

  const ambigRes = mockRes();
  await handler({ method: 'POST', headers: { host: 'loja.test', origin: 'https://loja.test' }, body: { name: 'João', password: 'secret123456' } }, ambigRes);
  assert.equal(ambigRes.statusCode, 401);
  assert.equal(ambigRes.body.error.code, 'AMBIGUOUS_NAME');

  const badRes = mockRes();
  await handler({ method: 'POST', headers: { host: 'loja.test', origin: 'https://loja.test' }, body: { name: 'Desconhecido', password: 'secret123456' } }, badRes);
  assert.equal(badRes.statusCode, 401);
  assert.equal(badRes.body.error.code, 'INVALID_CREDENTIALS');
});

function directoryFixture({ staffError = null } = {}) {
  const users = [
    { id: 'active', email: 'ana@armin.test', user_metadata: { full_name: 'Ana Silva' } },
    { id: 'inactive-duplicate', email: 'old-ana@armin.test', user_metadata: { full_name: 'Ana Silva' } },
    { id: 'inactive', email: 'former@armin.test', user_metadata: { full_name: 'Former Seller' } },
    { id: 'customer', email: 'customer@example.test', user_metadata: { full_name: 'External Customer' } }
  ];
  const staff = [
    { user_id: 'active', active: true },
    { user_id: 'inactive-duplicate', active: false },
    { user_id: 'inactive', active: false }
  ];
  const attemptedEmails = [];
  const handler = createStaffLoginHandler({
    env: { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'pub', SUPABASE_SERVICE_ROLE_KEY: 'srv' },
    createClientFn: () => ({
      from(table) {
        assert.equal(table, 'staff');
        return { select: async () => ({ data: staff, error: staffError }) };
      },
      rpc:async()=>({data:true,error:null}),
      auth: {
        admin: { listUsers: async () => ({ data: { users }, error: null }) },
        signInWithPassword: async ({ email }) => {
          attemptedEmails.push(email);
          return { data: { session: { access_token: 'token', refresh_token: 'refresh' } }, error: null };
        }
      }
    })
  });
  async function signIn(name) {
    const res = mockRes();
    await handler({ method: 'POST', headers: { host: 'loja.test', origin: 'https://loja.test' }, body: { name, password: 'valid-password' } }, res);
    return res;
  }
  return { signIn, attemptedEmails };
}

test('inactive staff with a duplicate name do not block an active colleague from name login', async () => {
  const { signIn, attemptedEmails } = directoryFixture();
  const res = await signIn('Ana Silva');
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.data, { access_token: 'token', refresh_token: 'refresh' });
  assert.deepEqual(attemptedEmails, ['ana@armin.test']);
});

test('inactive staff get ACCOUNT_INACTIVE only after the correct password; customers get INVALID_CREDENTIALS', async () => {
  const { signIn, attemptedEmails } = directoryFixture();
  const inactive = await signIn('Former Seller');
  assert.equal(inactive.statusCode, 403);
  assert.equal(inactive.body.error.code, 'ACCOUNT_INACTIVE');
  const customer = await signIn('External Customer');
  assert.equal(customer.statusCode, 401);
  assert.equal(customer.body.error.code, 'INVALID_CREDENTIALS');
  assert.deepEqual(attemptedEmails, ['former@armin.test']);
});

test('name login fails closed when the active staff directory cannot be read', async () => {
  const { signIn, attemptedEmails } = directoryFixture({ staffError: { code: '42501' } });
  const res = await signIn('Ana Silva');
  assert.equal(res.statusCode, 500);
  assert.equal(res.body.error.code, 'NETWORK');
  assert.deepEqual(attemptedEmails, []);
});

test('email login uses the same verified staff directory and persistent throttle',async()=>{
 const {signIn,attemptedEmails}=directoryFixture();
 assert.equal((await signIn('ANA@ARMIN.TEST')).statusCode,200);
 assert.deepEqual(attemptedEmails,['ana@armin.test']);
 let read=false;const handler=createStaffLoginHandler({env:{SUPABASE_URL:'https://example.supabase.co',SUPABASE_PUBLISHABLE_KEY:'pub',SUPABASE_SERVICE_ROLE_KEY:'srv'},consumeLimit:async()=>false,createClientFn:()=>({from(){read=true;throw Error('Must not read while blocked');}})});
 const res=mockRes();await handler({method:'POST',headers:{host:'loja.test',origin:'https://loja.test'},body:{name:'ana@armin.test',password:'existing-password'}},res);
 assert.equal(res.statusCode,429);assert.equal(res.body.error.code,'RATE_LIMITED');assert.equal(read,false);
});


test('name login ignores accents, case and repeated spaces', async () => {
  const { signIn, attemptedEmails } = directoryFixture();
  const res = await signIn('  ANA   silva ');
  assert.equal(res.statusCode, 200);
  assert.deepEqual(attemptedEmails, ['ana@armin.test']);
});

test('normalizeLoginName strips accents and collapses spaces', () => {
  assert.equal(normalizeLoginName('  Cláudia   Fischer '), 'claudia fischer');
  assert.equal(normalizeLoginName('JOÃO'), 'joao');
});
