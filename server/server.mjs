import http from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { agenda } from './agenda.mjs';
import { store as supabaseStore } from './agenda-store.mjs';
import admin from '../api/admin.mjs';

const port = Number(process.env.PORT || 3000);
const production = process.env.NODE_ENV === 'production';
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
db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS pending_phone ON bookings(phone) WHERE status='pending';
  CREATE UNIQUE INDEX IF NOT EXISTS pending_slot ON bookings(day,time) WHERE status IN ('active','pending');
`);
const busy = db.prepare("SELECT time FROM bookings WHERE day=? AND status IN ('active','pending')");
if (!db.prepare('PRAGMA table_info(bookings)').all().some(column => column.name === 'eyebrow_price_cents')) {
  db.exec('ALTER TABLE bookings ADD COLUMN eyebrow_price_cents INTEGER');
}
const insert = db.prepare("INSERT INTO bookings(day,time,kind,name,phone,service,token,status,eyebrow_price_cents) VALUES (?,?,'booking',?,?,?,?,'pending',?)");

const localStore = {
  occupied: day => busy.all(day).map(row => row.time),
  reserve({ day, time, name, phone, service, eyebrowPrice }) {
    try {
      const code = randomUUID();
      const result = insert.run(day, time, name, phone, service, code, eyebrowPrice == null ? null : Math.round(eyebrowPrice * 100));
      return String(result.lastInsertRowid);
    } catch (error) {
      if (error.errcode === 2067) return false;
      throw error;
    }
  }
};
const store = process.env.DATABASE_URL || process.env.POSTGRES_URL ? supabaseStore : localStore;

const assets = {
  '/': ['index.html', 'text/html'],
  '/agendar': ['agendar.html', 'text/html'],
  '/agendar/': ['agendar.html', 'text/html'],
  '/admin': ['admin.html', 'text/html'],
  '/privacidade': ['privacidade.html', 'text/html'],
  '/corte-na-tf.png': ['corte-na-tf.png', 'image/png'],
  '/admin-barba.jpg': ['admin-barba.jpg', 'image/jpeg'],
  '/videos/hero-poster.jpg': ['videos/hero-poster.jpg', 'image/jpeg'],
  '/videos/hero-v1.mp4': ['videos/hero-v1.mp4', 'video/mp4'],
  '/videos/hero-v1.webm': ['videos/hero-v1.webm', 'video/webm'],
  '/logo-tf.png': ['logo-tf.png', 'image/png']
};
const builtTypes = { css: 'text/css', js: 'text/javascript', woff: 'font/woff', woff2: 'font/woff2' };
http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; frame-src https://www.google.com");
  const url = new URL(req.url, 'http://localhost');
  const path = url.pathname;
  const bundle = /^\/assets\/[\w-]+\.(css|js|woff2?)$/.exec(path);
  const asset = Object.hasOwn(assets, path) ? assets[path] : bundle && [path.slice(1), builtTypes[bundle[1]]];
  if (['GET', 'HEAD'].includes(req.method) && asset) {
    const [file, type] = asset;
    const source = new URL('../dist/' + file, import.meta.url);
    if (existsSync(source)) {
      if (file === 'videos/hero-v1.mp4' || file === 'videos/hero-v1.webm') {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
      res.writeHead(200, { 'Content-Type': type.startsWith('text/') ? type + '; charset=utf-8' : type });
      return res.end(req.method === 'HEAD' ? undefined : readFileSync(source));
    }
  }
  if (!path.startsWith('/api/') && ['GET', 'HEAD'].includes(req.method)) {
    const notFound = new URL('../dist/404.html', import.meta.url);
    if (existsSync(notFound)) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(req.method === 'HEAD' ? undefined : readFileSync(notFound));
    }
  }
  const request = new Request(url, {
    method: req.method, headers: req.headers,
    ...(['GET', 'HEAD'].includes(req.method) ? {} : { body: req, duplex: 'half' })
  });
  const response = path === '/api/admin' ? await admin.fetch(request) :
    await agenda(request, path.startsWith('/api/') ? path.slice(5) : '', store);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(await response.text());
}).listen(port, production ? '0.0.0.0' : '127.0.0.1', () => console.log('Agenda disponível na porta ' + port));
