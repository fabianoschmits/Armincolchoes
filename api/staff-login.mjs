import { createClient } from '@supabase/supabase-js';
import {consumeRateLimit} from '../server/security.mjs';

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
    if (req.headers.origin) {
      try { if (new URL(req.headers.origin).host !== req.headers.host) return send(403, 'ACCESS_DENIED'); }
      catch { return send(403, 'ACCESS_DENIED'); }
    }
    if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY || !env.SUPABASE_SERVICE_ROLE_KEY) return send(503, 'NETWORK');
    let body;
    try { body = await bodyOf(req); } catch { return send(400, 'VALIDATION'); }
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (name.length < 2 || name.length > 100 || !password || password.length > 72) return send(400, 'VALIDATION');

    try {
      const privileged = createClientFn(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
      if(!await consumeLimit(privileged,req,env,'staff-login',{limit:10,windowSeconds:900,identity:name.toLowerCase()})){
        res.setHeader('Retry-After','900');return send(429,'RATE_LIMITED');
      }
      const staff = await privileged.from('staff').select('user_id').eq('active', true);
      if (staff.error) return send(500, 'NETWORK');
      const activeStaffIds = new Set((staff.data || []).map(member => member.user_id));
      const { data: usersData, error: usersError } = await privileged.auth.admin.listUsers({ perPage: 1000 });
      if (usersError) return send(500, 'NETWORK');
      const normalized = name.toLowerCase();
      const matches = (usersData?.users || []).filter(u =>
        activeStaffIds.has(u.id) &&
        typeof u.email === 'string' &&
        (normalized.includes('@') ? u.email.toLowerCase() === normalized : String(u.user_metadata?.full_name || '').trim().toLowerCase() === normalized)
      );
      if (matches.length === 0) return send(401, 'INVALID_CREDENTIALS');
      if (matches.length > 1) return send(401, 'INVALID_CREDENTIALS');

      const publicClient = createClientFn(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
      const auth = await publicClient.auth.signInWithPassword({ email: matches[0].email, password });
      if (auth.error || !auth.data?.session) return send(401, 'INVALID_CREDENTIALS');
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
