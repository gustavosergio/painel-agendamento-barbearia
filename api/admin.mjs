import { randomUUID } from 'node:crypto';
import { available, bookingDetails, fail, parseDay, services, slots, validateManualSchedule } from '../server/agenda.mjs';
import { connect, store } from '../server/agenda-store.mjs';

const cookieName = 'tf_admin';
const authUrl = () => process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const authKey = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const adminAccounts = () => [
  { id: process.env.ADMIN_USER_ID, username: process.env.ADMIN_USERNAME?.trim().toLowerCase(), email: process.env.ADMIN_LOGIN_EMAIL?.trim() },
  { id: process.env.JONAS_ADMIN_USER_ID, username: 'jonas', email: process.env.JONAS_ADMIN_EMAIL?.trim() },
].filter(account => account.id && account.username && account.email);

async function auth(path, init = {}, token) {
  if (!authUrl() || !authKey()) fail(503, 'Painel ainda não configurado.');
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
  const user = await response.json();
  const account = adminAccounts().find(item => item.id === user.id);
  if (!account) fail(403, 'Conta sem acesso ao painel.');
  return account;
}

async function passwordSession(account, password, message, authFailure = 401) {
  const response = await auth('token?grant_type=password', {
    method: 'POST', body: JSON.stringify({ email: account.email, password })
  });
  if (!response.ok) fail(response.status === 429 ? 429 : response.status >= 500 ? 503 : authFailure, message);
  const session = await response.json();
  if (session.user?.id !== account.id) fail(403, 'Conta sem acesso ao painel.');
  return session;
}

function slot(day, time) {
  parseDay(day);
  if (!slots.includes(time)) fail(400, 'Escolha um intervalo de 30 minutos.');
}

async function update(body, account) {
  const sql = await connect();
  if (body.action === 'avatar') {
    if (body.avatar === null) {
      await sql`DELETE FROM tf_agenda.admin_profiles WHERE user_id=${account.id}`;
    } else {
      const avatar = body.avatar;
      if (typeof avatar !== 'string' || avatar.length > 180000 ||
          !/^data:image\/jpeg;base64,\/9j\/[a-z0-9+/]+={0,2}$/i.test(avatar)) {
        fail(400, 'Envie uma foto JPEG válida.');
      }
      await sql`INSERT INTO tf_agenda.admin_profiles (user_id,avatar)
        VALUES (${account.id},${avatar}) ON CONFLICT (user_id) DO UPDATE SET avatar=EXCLUDED.avatar`;
    }
    return;
  }
  if (body.action === 'create') {
    slot(body.day, body.time);
    const booking = bookingDetails(body, { optionalPhone: true });
    validateManualSchedule(booking.day, booking.time, booking.service);
    const code = await store.reserve(booking, 'confirmed');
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
    const [booking] = await sql`SELECT service FROM tf_agenda.bookings WHERE id=${body.id} AND status IN ('pending','confirmed')`;
    if (!booking) fail(409, 'Atendimento alterado ou indisponível.');
    if (services.some(service => service.retired && service.name === booking.service)) fail(400, 'Este serviço não aceita remarcações.');
    validateManualSchedule(body.day, body.time, booking.service);
    rows = await sql`UPDATE tf_agenda.bookings SET day=${body.day}, time=${body.time}
      WHERE id=${body.id} AND status IN ('pending','confirmed') RETURNING id`;
  } else if (body.action === 'unblock') {
    rows = await sql`UPDATE tf_agenda.bookings SET status='cancelled'
      WHERE block_group=${body.id} AND status='blocked' RETURNING id`;
  } else if (body.action === 'status' && body.status === 'completed') {
    rows = await sql.begin(async transaction => {
      const [booking] = await transaction`SELECT service,price_cents FROM tf_agenda.bookings
        WHERE id=${body.id} AND status IN ('pending','confirmed') FOR UPDATE`;
      if (!booking) return [];
      const price = services.find(service => service.name === booking.service)?.price;
      const received = booking.price_cents ?? (price == null ? null : Math.round(price * 100));
      if (received == null) fail(409, 'Este serviço não tem valor cadastrado.');
      return transaction`UPDATE tf_agenda.bookings SET status='completed',received_cents=${received}
        WHERE id=${body.id} RETURNING id`;
    });
  } else if (body.action === 'status' && ['confirmed','no_show','cancelled'].includes(body.status)) {
    rows = await sql`UPDATE tf_agenda.bookings SET status=${body.status}
      WHERE id=${body.id} AND (
        (status='pending' AND ${body.status} IN ('confirmed','cancelled'))
        OR (status='confirmed' AND ${body.status} IN ('no_show','cancelled'))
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
        const raw = await request.text();
        if (raw.length > 185000) fail(413, 'Dados grandes demais.');
        try { body = JSON.parse(raw); } catch { fail(400, 'Dados inválidos.'); }
        if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Dados inválidos.');
        if (body.action === 'logout') return reply({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
        if (body.action === 'login') {
          const accounts = adminAccounts();
          if (!accounts.length) fail(503, 'Painel ainda não configurado.');
          const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
          const account = accounts.find(item => item.username === username);
          if (!account || typeof body.password !== 'string' || !body.password) {
            fail(401, 'Não foi possível entrar. Confira suas credenciais.');
          }
          const session = await passwordSession(account, body.password, 'Não foi possível entrar. Confira suas credenciais.');
          return reply({ ok: true }, 200, { 'Set-Cookie': cookie(session.access_token, session.expires_in) });
        }
        const account = await requireAdmin(request);
        if (body.action === 'password') {
          const { currentPassword, password, confirmation } = body;
          if (typeof currentPassword !== 'string' || !currentPassword || typeof password !== 'string' ||
              [...password].length < 8 || Buffer.byteLength(password) > 72 ||
              !/\p{L}/u.test(password) || !/\p{Nd}/u.test(password) || !/[\p{P}\p{S}]/u.test(password)) {
            fail(400, 'Use pelo menos 8 caracteres, com letra, número e caractere especial. O limite é de 72 bytes.');
          }
          if (password !== confirmation) fail(400, 'As novas senhas digitadas precisam ser iguais.');
          const session = await passwordSession(account, currentPassword, 'Não foi possível validar a senha atual.', 400);
          const response = await auth('user', { method: 'PUT', body: JSON.stringify({ password }) }, session.access_token);
          if (!response.ok) fail(response.status === 429 ? 429 : response.status >= 500 ? 503 : 400,
            'Não foi possível alterar a senha. Escolha uma senha diferente e tente novamente.');
          return reply({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
        }
        await update(body, account);
        return reply({ ok: true });
      }
      if (request.method !== 'GET') fail(405, 'Método inválido.');
      const account = await requireAdmin(request);
      const params = new URL(request.url).searchParams;
      if (params.has('slots')) {
        return reply(await available(params.get('slots'), store, params.get('service'), { admin: true }));
      }
      if (params.get('avatar') === '1') {
        const sql = await connect();
        const [profile] = await sql`SELECT avatar FROM tf_agenda.admin_profiles WHERE user_id=${account.id}`;
        if (!profile) fail(404, 'Foto não cadastrada.');
        const bytes = Buffer.from(profile.avatar.slice('data:image/jpeg;base64,'.length), 'base64');
        return new Response(bytes, { headers: {
          'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'
        } });
      }
      const start = params.get('start');
      const end = params.get('end');
      const days = (parseDay(end) - parseDay(start)) / 86400000;
      if (days < 0 || days > 31) fail(400, 'Escolha um período de até 32 dias.');
      const sql = await connect();
      const rows = await sql`SELECT id,booking_number,day,time,name,phone,service,status,block_group,price_cents,received_cents,eyebrow_price_cents FROM tf_agenda.bookings
        WHERE day BETWEEN ${start} AND ${end} OR status = 'pending' ORDER BY day,time,created_at`;
      const latest = await sql`SELECT id FROM tf_agenda.bookings WHERE source='site' ORDER BY created_at DESC,id DESC LIMIT 1`;
      const [profile] = params.get('profile') === '1'
        ? await sql`SELECT 1 FROM tf_agenda.admin_profiles WHERE user_id=${account.id}`
        : [];
      return reply({
        rows: rows.filter(row => row.day >= start && row.day <= end),
        pending: rows.filter(row => row.status === 'pending'),
        latest: latest[0]?.id ?? null, ...(params.get('profile') === '1' && {
        hasAvatar: Boolean(profile), username: account.username
      }) });
    } catch (error) {
      if (error.code === '23505') return reply({ error: 'Horário ocupado, bloqueado ou telefone com reserva ativa.' }, 409);
      if (!error.status) console.error('Falha no painel:', error.code || error.name);
      return reply({ error: error.status ? error.message : 'Não foi possível concluir a operação.' }, error.status || 500);
    }
  }
};
