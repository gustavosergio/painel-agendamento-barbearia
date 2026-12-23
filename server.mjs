import http from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { agenda } from './agenda.mjs';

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
const busy = db.prepare("SELECT time FROM bookings WHERE day=? AND status='active'");
const insert = db.prepare("INSERT INTO bookings(day,time,kind,name,phone,service) VALUES (?,?,'booking',?,?,?)");

const store = {
  occupied: day => busy.all(day).map(row => row.time),
  reserve({ day, time, name, phone, service }) {
    try {
      insert.run(day, time, name, phone, service);
      return true;
    } catch (error) {
      if (error.errcode === 2067) return false;
      throw error;
    }
  }
};

const assets = {
  '/': ['index.html', 'text/html'],
  '/agendar': ['agendar.html', 'text/html'],
  '/agendar/': ['agendar.html', 'text/html'],
  '/teste': ['teste.html', 'text/html'],
  '/teste/': ['teste.html', 'text/html'],
  '/corte-na-tf.png': ['corte-na-tf.png', 'image/png'],
  '/videos/hero-poster.jpg': ['videos/hero-poster.jpg', 'image/jpeg'],
  '/videos/hero.mp4': ['videos/hero.mp4', 'video/mp4'],
  '/videos/hero.webm': ['videos/hero.webm', 'video/webm'],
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
  if (path === '/teste' || path === '/teste/') res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const bundle = /^\/assets\/[\w-]+\.(css|js|woff2?)$/.exec(path);
  const asset = Object.hasOwn(assets, path) ? assets[path] : bundle && [path.slice(1), builtTypes[bundle[1]]];
  if (req.method === 'GET' && asset) {
    const [file, type] = asset;
    const source = new URL('./dist/' + file, import.meta.url);
    if (existsSync(source)) {
      res.writeHead(200, { 'Content-Type': type.startsWith('text/') ? type + '; charset=utf-8' : type });
      return res.end(readFileSync(source));
    }
  }
  const request = new Request(url, {
    method: req.method, headers: req.headers,
    ...(['GET', 'HEAD'].includes(req.method) ? {} : { body: req, duplex: 'half' })
  });
  const response = await agenda(request, path.startsWith('/api/') ? path.slice(5) : '', store);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(await response.text());
}).listen(port, production ? '0.0.0.0' : '127.0.0.1', () => console.log('Agenda disponível na porta ' + port));
