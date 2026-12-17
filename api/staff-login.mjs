import { createClient } from '@supabase/supabase-js';
import {consumeRateLimit,sameOrigin} from '../server/security.mjs';

// Nome de login sem diferenciar maiusculas/minusculas, acentos nem espacos
// repetidos nas pontas ou no meio ("  Claudia   Fischer " == "claudia fischer").
export function normalizeLoginName(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

async function bodyOf(req) {
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) return req.body;
  let text = '';
  if (typeof req.body === 'string') text = req.body;
  else for await (const chunk of req) { text += chunk.toString(); if (Buffer.byteLength(text) > 16384) throw new Error('body'); }
  if (Buffer.byteLength(text) > 16384) throw new Error('body');
  const body = JSON.parse(text);
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('body');
  return body;
}

export function createStaffLoginHandler({ env = process.env, createClientFn = createClient, consumeLimit = consumeRateLimit } = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const send = (status, code, data) => {
      const payload = code ? { error: { code } } : { data };
      if (typeof res.status === 'function') return res.status(status).json(payload);
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(payload));
    };
    if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(405, 'VALIDATION'); }
    if (!sameOrigin(req, { required: true })) return send(403, 'ACCESS_DENIED');
    if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY || !env.SUPABASE_SERVICE_ROLE_KEY) return send(503, 'NETWORK');
    let body;
    try { body = await bodyOf(req); } catch { return send(400, 'VALIDATION'); }
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (name.length < 2 || name.length > 100 || !password || password.length > 72) return send(400, 'VALIDATION');

    try {
      const privileged = createClientFn(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
      if(!await consumeLimit(privileged,req,env,'staff-login',{limit:10,windowSeconds:900,identity:normalizeLoginName(name)})){
        res.setHeader('Retry-After','900');return send(429,'RATE_LIMITED');
      }
      const staff = await privileged.from('staff').select('user_id,active');
      if (staff.error) return send(500, 'NETWORK');
      const staffById = new Map((staff.data || []).map(member => [member.user_id, member.active === true]));
      const normalized = normalizeLoginName(name);
      // Page through Auth users (1000/page) so staff beyond the first page can
      // still sign in; stop early once ambiguity is already proven. The cap
      // fails closed instead of scanning forever.
      const matches = [];
      for (let page = 1; page <= 50; page++) {
        const { data: usersData, error: usersError } = await privileged.auth.admin.listUsers({ page, perPage: 1000 });
        if (usersError) return send(500, 'NETWORK');
        const users = usersData?.users || [];
        for (const u of users) {
          if (staffById.has(u.id) && typeof u.email === 'string' &&
            (normalized.includes('@') ? normalizeLoginName(u.email) === normalized : normalizeLoginName(u.user_metadata?.full_name) === normalized)) matches.push(u);
        }
        if (matches.filter(u => staffById.get(u.id)).length > 1) break;
        if (users.length < 1000) break;
        if (page === 50) return send(500, 'NETWORK');
      }
      // Conta inativa com nome duplicado nao bloqueia colega ativo homonimo.
      const activeMatches = matches.filter(u => staffById.get(u.id));
      if (activeMatches.length > 1) return send(401, 'AMBIGUOUS_NAME');
      const match = activeMatches[0] || (matches.length === 1 ? matches[0] : null);
      if (!match) return send(401, 'INVALID_CREDENTIALS');

      const publicClient = createClientFn(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
      const auth = await publicClient.auth.signInWithPassword({ email: match.email, password });
      if (auth.error || !auth.data?.session) return send(401, 'INVALID_CREDENTIALS');
      // Inatividade so e revelada depois da senha correta, sem vazar a
      // existencia da conta para quem nao sabe a senha.
      if (!staffById.get(match.id)) return send(403, 'ACCOUNT_INACTIVE');
      return send(200, null, {
        access_token: auth.data.session.access_token,
        refresh_token: auth.data.session.refresh_token
      });
    } catch {
      return send(500, 'NETWORK');
    }
  };
}

export default createStaffLoginHandler();
