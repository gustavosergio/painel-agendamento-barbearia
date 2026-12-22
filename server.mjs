import http from 'node:http';
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const production = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT || 3000);
if (production && !process.env.ADMIN_PASSWORD) throw Error('Defina ADMIN_PASSWORD em produção.');
const password = process.env.ADMIN_PASSWORD || randomBytes(12).toString('hex');
const slots = Array.from({ length: 48 }, (_, i) => String(Math.floor(i / 2)).padStart(2, '0') + (i % 2 ? ':30' : ':00'));
mkdirSync('data', { recursive: true });
const db = new DatabaseSync('data/agenda.sqlite');
db.exec(`
  PRAGMA busy_timeout=5000;
  PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS config (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY, day TEXT NOT NULL, time TEXT NOT NULL, kind TEXT NOT NULL,
    name TEXT NOT NULL, phone TEXT NOT NULL, service TEXT NOT NULL,
    token TEXT UNIQUE, status TEXT NOT NULL DEFAULT 'active'
  );
  CREATE UNIQUE INDEX IF NOT EXISTS active_slot ON bookings(day,time) WHERE status='active';
  CREATE TABLE IF NOT EXISTS outbox (
    id INTEGER PRIMARY KEY, message TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
    next INTEGER NOT NULL DEFAULT 0, sent INTEGER NOT NULL DEFAULT 0
  );
`);
const defaults = {
  hours: [[], ...Array.from({ length: 5 }, () => [['10:00', '20:00']]), [['09:00', '20:00']]],
  services: ['Corte', 'Barba', 'Corte + barba']
};
db.prepare("INSERT OR IGNORE INTO config VALUES ('agenda', ?)").run(JSON.stringify(defaults));
const config = () => JSON.parse(db.prepare("SELECT value FROM config WHERE key='agenda'").get().value);
const zone = 'America/Recife';
const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFormat = new Intl.DateTimeFormat('pt-BR', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const today = () => dateFormat.format(new Date());
function fail(status, message) { throw Object.assign(new Error(message), { status }); }
function validateDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) fail(400, 'Informe uma data válida.');
  const date = new Date(day + 'T12:00:00Z');
  if (Number.isNaN(+date) || date.toISOString().slice(0, 10) !== day) fail(400, 'Informe uma data válida.');
  return date.getUTCDay();
}
function future(day, time) { return day > today() || (day === today() && time > timeFormat.format(new Date())); }
function availability(day, settings = config()) {
  const hours = settings.hours[validateDay(day)];
  const occupied = new Set(db.prepare("SELECT time FROM bookings WHERE day=? AND status='active'").all(day).map(row => row.time));
  return slots.filter(time => future(day, time) && !occupied.has(time) && hours.some(([start, end]) => start <= time && time < end));
}
function transaction(work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
function clean(value, max) { return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : ''; }
function notify(title, row) {
  db.prepare('INSERT INTO outbox (message) VALUES (?)').run(
    title + '\n' + row.name + ' · ' + row.service + '\n' + row.day.split('-').reverse().join('/') + ' às ' + row.time
  );
}
function reserve(body, block = false) {
  const { day, time } = body;
  validateDay(day);
  if (!slots.includes(time) || !future(day, time)) fail(400, 'Escolha um horário futuro de 30 minutos.');
  const name = clean(body.name, 90);
  const phone = clean(body.phone, 30);
  const service = clean(body.service, 80);
  const token = block ? null : randomBytes(24).toString('hex');
  return transaction(() => {
    const settings = config();
    if (!block && (!name || !/^\+?[\d() .-]+$/.test(phone) || !/^\d{10,13}$/.test(phone.replace(/\D/g, '')) || !settings.services.includes(service))) {
      fail(400, 'Confira o nome, o telefone e o serviço.');
    }
    const exists = db.prepare("SELECT id FROM bookings WHERE day=? AND time=? AND status='active'").get(day, time);
    if (exists || (!block && !availability(day, settings).includes(time))) fail(409, 'Este horário não está disponível. Escolha outro.');
    db.prepare('INSERT INTO bookings(day,time,kind,name,phone,service,token) VALUES (?,?,?,?,?,?,?)')
      .run(day, time, block ? 'block' : 'booking', name || 'Horário bloqueado', block ? '' : phone, block ? '' : service, token);
    if (!block) notify('Novo agendamento', { day, time, name, service });
    return { day, time, name, service, token };
  });
}
function publicBooking(row) {
  return { day: row.day, time: row.time, name: row.name, service: row.service, status: row.status };
}
function cancel(find, value, isPublic) {
  return transaction(() => {
    const row = db.prepare('SELECT * FROM bookings WHERE ' + find + '=?').get(value);
    if (!row) fail(404, 'Agendamento não encontrado.');
    if (row.status === 'active') {
      if (!future(row.day, row.time)) fail(409, 'O horário já começou.');
      db.prepare("UPDATE bookings SET status='cancelled' WHERE id=?").run(row.id);
      if (row.kind === 'booking') notify('Agendamento cancelado', row);
    }
    return isPublic ? publicBooking({ ...row, status: 'cancelled' }) : { ok: true };
  });
}
function saveConfig(body) {
  if (!Array.isArray(body.services) || !Array.isArray(body.hours) || body.hours.length !== 7) fail(400, 'Confira o expediente e os serviços.');
  const services = [...new Set(body.services.map(name => clean(name, 80)).filter(Boolean))];
  if (!services.length || services.length > 30) fail(400, 'Cadastre de 1 a 30 serviços.');
  const hours = body.hours.map(periods => {
    if (!Array.isArray(periods) || periods.length > 8) fail(400, 'Use até oito períodos por dia.');
    const valid = periods.map(period => {
      if (!Array.isArray(period) || period.length !== 2 || !slots.includes(period[0]) ||
          ![...slots, '24:00'].includes(period[1]) || period[0] >= period[1]) {
        fail(400, 'Use períodos válidos em intervalos de 30 minutos.');
      }
      return period;
    }).sort((a, b) => a[0].localeCompare(b[0]));
    if (valid.some(([start], i) => i > 0 && start < valid[i - 1][1])) fail(400, 'Os períodos não podem se sobrepor.');
    return valid;
  });
  const settings = { hours, services };
  db.prepare("UPDATE config SET value=? WHERE key='agenda'").run(JSON.stringify(settings));
  return settings;
}

const sessions = new Map();
const failures = new Map();
const digest = value => createHash('sha256').update(value).digest();
const expected = digest(password);
const cookieName = production ? '__Host-tf_session' : 'tf_session';
const cookie = (value, age) => cookieName + '=' + value + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + age + (production ? '; Secure' : '');
function sessionId(req) {
  return req.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
}
async function payload(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) fail(415, 'Envie dados em JSON.');
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 16000) fail(413, 'Dados grandes demais.');
  }
  try {
    const result = JSON.parse(raw);
    if (!result || typeof result !== 'object' || Array.isArray(result)) throw Error();
    return result;
  } catch { fail(400, 'Dados inválidos.'); }
}

const telegram = Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
let sending = false;
async function sendAlerts() {
  if (!telegram || sending) return;
  sending = true;
  try {
    const row = db.prepare('SELECT * FROM outbox WHERE sent=0 AND next<=? ORDER BY id LIMIT 1').get(Date.now());
    if (!row) return;
    try {
      const response = await fetch('https://api.telegram.org/bot' + process.env.TELEGRAM_BOT_TOKEN + '/sendMessage', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text: row.message })
      });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        const retryAfter = Number(result.parameters?.retry_after) || 0;
        throw Object.assign(new Error(), { retryAfter });
      }
      db.prepare("UPDATE outbox SET sent=1, message='' WHERE id=?").run(row.id);
    } catch (error) {
      const delay = Math.max(error.retryAfter || 0, Math.min(3600, 5 * 2 ** Math.min(row.attempts, 10)));
      db.prepare('UPDATE outbox SET attempts=attempts+1,next=? WHERE id=?').run(Date.now() + delay * 1000, row.id);
      console.warn('Telegram: aviso pendente, com nova tentativa programada.');
    }
  } finally { sending = false; }
}
setInterval(sendAlerts, 3000).unref();

const assets = {
  '/': ['index.html', 'text/html'],
  '/painel': ['index.html', 'text/html'],
  '/cancelar': ['index.html', 'text/html'],
  '/app.js': ['app.js', 'text/javascript'],
  '/style.css': ['style.css', 'text/css']
};
http.createServer(async (req, res) => {
  const json = (data, status = 200) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(data));
  };
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  try {
    const url = new URL(req.url, 'http://localhost');
    const path = url.pathname;
    const method = req.method;
    if (method === 'GET' && Object.hasOwn(assets, path)) {
      const [file, type] = assets[path];
      res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' });
      return res.end(readFileSync(new URL('./public/' + file, import.meta.url)));
    }
    if (method === 'GET' && path === '/api/info') return json({ ...config(), today: today() });
    if (method === 'GET' && path === '/api/slots') return json(availability(url.searchParams.get('day')));
    if (method === 'POST' && path === '/api/book') return json(reserve(await payload(req)), 201);
    if (path === '/api/cancel' && (method === 'GET' || method === 'POST')) {
      const token = method === 'GET' ? url.searchParams.get('token') : (await payload(req)).token;
      if (typeof token !== 'string' || !/^[0-9a-f]{48}$/.test(token)) fail(404, 'Link de cancelamento inválido.');
      if (method === 'POST') return json(cancel('token', token, true));
      const row = db.prepare('SELECT * FROM bookings WHERE token=?').get(token);
      if (!row) fail(404, 'Agendamento não encontrado.');
      return json(publicBooking(row));
    }
    if (path === '/api/login' && method === 'POST') {
      const address = req.socket.remoteAddress;
      const now = Date.now();
      for (const [key, value] of failures) if (value.until <= now) failures.delete(key);
      for (const [key, expiry] of sessions) if (expiry <= now) sessions.delete(key);
      const attempt = failures.get(address) || { count: 0, until: now + 300000 };
      if (attempt.count >= 8) fail(429, 'Aguarde alguns minutos e tente novamente.');
      const supplied = (await payload(req)).password;
      if (typeof supplied !== 'string' || !timingSafeEqual(digest(supplied), expected)) {
        attempt.count++;
        failures.set(address, attempt);
        fail(401, 'Senha incorreta.');
      }
      failures.delete(address);
      sessions.delete(sessionId(req));
      const id = randomBytes(32).toString('hex');
      sessions.set(id, now + 28800000);
      res.setHeader('Set-Cookie', cookie(id, 28800));
      return json({ ok: true });
    }
    if (path.startsWith('/api/admin/')) {
      const id = sessionId(req);
      if (!(sessions.get(id) > Date.now())) fail(401, 'Entre no painel para continuar.');
      if (method === 'POST' && path === '/api/admin/logout') {
        await payload(req);
        sessions.delete(id);
        res.setHeader('Set-Cookie', cookie('', 0));
        return json({ ok: true });
      }
      if (method === 'GET' && path === '/api/admin/agenda') {
        const day = url.searchParams.get('day');
        validateDay(day);
        const rows = db.prepare('SELECT id,time,name,phone,service,status,kind FROM bookings WHERE day=? ORDER BY time,id').all(day);
        const pending = db.prepare('SELECT COUNT(*) AS count FROM outbox WHERE sent=0').get().count;
        return json({ rows, ...config(), today: today(), telegram, pending });
      }
      if (method === 'POST') {
        const body = await payload(req);
        if (path === '/api/admin/config') return json(saveConfig(body));
        if (path === '/api/admin/book') return json(reserve(body), 201);
        if (path === '/api/admin/block') return json(reserve(body, true), 201);
        if (path === '/api/admin/cancel' && Number.isSafeInteger(body.id)) return json(cancel('id', body.id, false));
      }
    }
    fail(404, 'Página não encontrada.');
  } catch (error) {
    if (!error.status) console.error(error);
    if (!res.headersSent) json({ error: error.status ? error.message : 'Ocorreu um erro. Tente novamente.' }, error.status || 500);
  }
}).listen(port, production ? '0.0.0.0' : '127.0.0.1', () => {
  console.log('Agenda disponível na porta ' + port);
  if (!process.env.ADMIN_PASSWORD) console.log('Senha temporária do painel: ' + password);
});
