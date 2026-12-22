import http from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const port = Number(process.env.PORT || 3000);
const production = process.env.NODE_ENV === 'production';
const services = ['Corte', 'Barba', 'Corte + barba'];
const slots = Array.from({ length: 48 }, (_, i) => String(Math.floor(i / 2)).padStart(2, '0') + (i % 2 ? ':30' : ':00'));
const timeZone = 'America/Recife';
const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFormat = new Intl.DateTimeFormat('pt-BR', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const today = () => dateFormat.format(new Date());

mkdirSync('data', { recursive: true });
const db = new DatabaseSync('data/agenda.sqlite');
db.exec(`
  PRAGMA busy_timeout=5000;
  PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY, day TEXT NOT NULL, time TEXT NOT NULL, kind TEXT NOT NULL,
    name TEXT NOT NULL, phone TEXT NOT NULL, service TEXT NOT NULL,
    token TEXT UNIQUE, status TEXT NOT NULL DEFAULT 'active'
  );
  CREATE UNIQUE INDEX IF NOT EXISTS active_slot ON bookings(day,time) WHERE status='active';
`);
const busy = db.prepare("SELECT time FROM bookings WHERE day=? AND status='active'");
const insert = db.prepare("INSERT INTO bookings(day,time,kind,name,phone,service) VALUES (?,?,'booking',?,?,?)");

function fail(status, message) { throw Object.assign(new Error(message), { status }); }
function available(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) fail(400, 'Informe uma data válida.');
  const date = new Date(day + 'T12:00:00Z');
  if (Number.isNaN(+date) || date.toISOString().slice(0, 10) !== day) fail(400, 'Informe uma data válida.');
  const weekday = date.getUTCDay();
  const currentDay = today();
  if (weekday === 0 || day < currentDay) return [];
  const opening = weekday === 6 ? '09:00' : '10:00';
  const occupied = new Set(busy.all(day).map(row => row.time));
  const currentTime = timeFormat.format(new Date());
  return slots.filter(time => opening <= time && time < '20:00' &&
    (day > currentDay || time > currentTime) && !occupied.has(time));
}
function clean(value, max) { return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : ''; }
function reserve(body) {
  const { day, time } = body;
  const name = clean(body.name, 90);
  const phone = clean(body.phone, 30);
  const service = clean(body.service, 80);
  if (!name || !/^\+?[\d() .-]+$/.test(phone) || !/^\d{10,13}$/.test(phone.replace(/\D/g, '')) || !services.includes(service)) {
    fail(400, 'Confira o nome, o telefone e o serviço.');
  }
  if (!available(day).includes(time)) fail(409, 'Este horário não está disponível. Escolha outro.');
  try {
    insert.run(day, time, name, phone, service);
  } catch (error) {
    if (error.errcode === 2067) fail(409, 'Este horário não está disponível. Escolha outro.');
    throw error;
  }
  return { day, time, name, service };
}
async function payload(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) fail(415, 'Envie dados em JSON.');
  let raw = '';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 16000) fail(413, 'Dados grandes demais.');
  }
  try {
    const result = JSON.parse(raw);
    if (!result || typeof result !== 'object' || Array.isArray(result)) throw Error();
    return result;
  } catch {
    fail(400, 'Dados inválidos.');
  }
}

const assets = {
  '/': ['index.html', 'text/html'],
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
    if (req.method === 'GET' && Object.hasOwn(assets, path)) {
      const [file, type] = assets[path];
      res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' });
      return res.end(readFileSync(new URL('./public/' + file, import.meta.url)));
    }
    if (req.method === 'GET' && path === '/api/info') return json({ services, today: today() });
    if (req.method === 'GET' && path === '/api/slots') return json(available(url.searchParams.get('day')));
    if (req.method === 'POST' && path === '/api/book') return json(reserve(await payload(req)), 201);
    fail(404, 'Página não encontrada.');
  } catch (error) {
    if (!error.status) console.error(error);
    if (!res.headersSent) json({ error: error.status ? error.message : 'Ocorreu um erro. Tente novamente.' }, error.status || 500);
  }
}).listen(port, production ? '0.0.0.0' : '127.0.0.1', () => console.log('Agenda disponível na porta ' + port));
