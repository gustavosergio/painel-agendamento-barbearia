import { randomUUID } from 'node:crypto';
import { bookingDetails, fail, parseDay, slots } from '../agenda.mjs';
import { connect, store } from '../agenda-store.mjs';

const cookieName = 'tf_admin';
const authUrl = () => process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const authKey = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

async function auth(path, init = {}, token) {
  if (!authUrl() || !authKey() || !process.env.ADMIN_USER_ID) fail(503, 'Painel ainda não configurado.');
  return fetch(new URL('/auth/v1/' + path, authUrl()), {
    ...init, headers: { apikey: authKey(), 'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    cache: 'no-store', signal: AbortSignal.timeout(8000)
  });
}

function cookie(token, maxAge) {
  return cookieName + '=' + token + '; Path=/api/admin; HttpOnly; SameSite=Strict; Secure; Max-Age=' + maxAge;
}

async function requireAdmin(request) {
  const token = request.headers.get('cookie')?.split(';').map(value => value.trim())
    .find(value => value.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  if (!token) fail(401, 'Entre para acessar o painel.');
  const response = await auth('user', {}, token);
  if (!response.ok) fail(response.status >= 500 ? 503 : 401, 'Sessão indisponível. Entre novamente.');
  if ((await response.json()).id !== process.env.ADMIN_USER_ID) fail(403, 'Conta sem acesso ao painel.');
}

function slot(day, time) {
  parseDay(day);
  if (!slots.includes(time)) fail(400, 'Escolha um intervalo de 30 minutos.');
}

async function update(body) {
  const sql = await connect();
  if (body.action === 'create') {
    slot(body.day, body.time);
    const code = await store.reserve(bookingDetails(body), 'confirmed');
    if (!code) fail(409, 'Horário ocupado ou bloqueado.');
    return;
  }
  if (body.action === 'block') {
    parseDay(body.day);
    const start = slots.indexOf(body.start);
    const end = body.end === '24:00' ? slots.length : slots.indexOf(body.end);
    if (start < 0 || end <= start) fail(400, 'Informe um intervalo válido de 30 minutos.');
    const rows = slots.slice(start, end).map(time => ({
      day: body.day, time, name: String(body.reason || 'Bloqueio').trim().slice(0,90),
      service: '', phone: '', status: 'blocked', block_group: null
    }));
    const group = randomUUID();
    await sql`INSERT INTO tf_agenda.bookings ${sql(rows.map(row => ({...row, block_group: group})))}`;
    return;
  }
  if (typeof body.id !== 'string' || !/^[a-f0-9-]{36}$/i.test(body.id)) fail(400, 'Código inválido.');
  let rows;
  if (body.action === 'move') {
    slot(body.day, body.time);
    rows = await sql`UPDATE tf_agenda.bookings SET day=${body.day}, time=${body.time}
      WHERE id=${body.id} AND status IN ('pending','confirmed') RETURNING id`;
  } else if (body.action === 'unblock') {
    rows = await sql`UPDATE tf_agenda.bookings SET status='cancelled'
      WHERE block_group=${body.id} AND status='blocked' RETURNING id`;
  } else if (body.action === 'status' && ['confirmed','completed','no_show','cancelled'].includes(body.status)) {
    rows = await sql`UPDATE tf_agenda.bookings SET status=${body.status}
      WHERE id=${body.id} AND (
        (status='pending' AND ${body.status} IN ('confirmed','cancelled'))
        OR (status='confirmed' AND ${body.status} IN ('completed','no_show','cancelled'))
      ) RETURNING id`;
  } else fail(400, 'Ação inválida.');
  if (!rows.length) fail(409, 'Atendimento alterado ou indisponível.');
}

export default {
  async fetch(request) {
    const reply = (data, status = 200, headers = {}) => Response.json(data, {
      status, headers: { 'Cache-Control': 'no-store', ...headers }
    });
    try {
      if (request.method === 'POST') {
        if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) fail(415, 'Envie dados em JSON.');
        let body;
        try { body = await request.json(); } catch { fail(400, 'Dados inválidos.'); }
        if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Dados inválidos.');
        if (body.action === 'logout') return reply({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
        if (body.action === 'login') {
          const username = process.env.ADMIN_USERNAME?.trim().toLowerCase();
          const email = process.env.ADMIN_LOGIN_EMAIL?.trim();
          if (!username || !email) fail(503, 'Painel ainda não configurado.');
          if (typeof body.username !== 'string' || body.username.trim().toLowerCase() !== username ||
              typeof body.password !== 'string' || !body.password) {
            fail(401, 'Não foi possível entrar. Confira suas credenciais.');
          }
          const response = await auth('token?grant_type=password', {
            method: 'POST', body: JSON.stringify({ email, password: body.password })
          });
          if (!response.ok) fail(response.status === 429 ? 429 : response.status >= 500 ? 503 : 401, 'Não foi possível entrar. Confira suas credenciais.');
          const session = await response.json();
          if (session.user?.id !== process.env.ADMIN_USER_ID) fail(403, 'Conta sem acesso ao painel.');
          return reply({ ok: true }, 200, { 'Set-Cookie': cookie(session.access_token, session.expires_in) });
        }
        await requireAdmin(request);
        await update(body);
        return reply({ ok: true });
      }
      if (request.method !== 'GET') fail(405, 'Método inválido.');
      await requireAdmin(request);
      const params = new URL(request.url).searchParams;
      const start = params.get('start');
      const end = params.get('end');
      const days = (parseDay(end) - parseDay(start)) / 86400000;
      if (days < 0 || days > 31) fail(400, 'Escolha um período de até 32 dias.');
      const sql = await connect();
      const rows = await sql`SELECT id,day,time,name,phone,service,status,block_group FROM tf_agenda.bookings
        WHERE day BETWEEN ${start} AND ${end} ORDER BY day,time,created_at`;
      const latest = await sql`SELECT id FROM tf_agenda.bookings WHERE source='site' ORDER BY created_at DESC,id DESC LIMIT 1`;
      return reply({ rows, latest: latest[0]?.id ?? null });
    } catch (error) {
      if (error.code === '23505') return reply({ error: 'Horário ocupado, bloqueado ou telefone com reserva ativa.' }, 409);
      if (!error.status) console.error('Falha no painel:', error.code || error.name);
      return reply({ error: error.status ? error.message : 'Não foi possível concluir a operação.' }, error.status || 500);
    }
  }
};
