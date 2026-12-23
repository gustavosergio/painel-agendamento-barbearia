const services = [
  { name: 'Corte', price: 50 },
  { name: 'Barba e corte', price: 70 },
  { name: 'Barba', price: 40 },
  { name: 'Platinado', price: 100 },
  { name: 'Sobrancelha', price: 15 },
  { name: 'Manutenção de corte', price: 25 },
  { name: 'Manutenção de barba e corte', price: 45 },
  { name: 'Manutenção de barba', price: 20 }
];
const slots = Array.from({ length: 48 }, (_, i) => String(Math.floor(i / 2)).padStart(2, '0') + (i % 2 ? ':30' : ':00'));
const timeZone = 'America/Recife';
const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFormat = new Intl.DateTimeFormat('pt-BR', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const today = () => dateFormat.format(new Date());

function lastBookableDay(currentDay) {
  const date = new Date(currentDay + 'T12:00:00Z');
  const year = date.getUTCFullYear();
  const targetMonth = date.getUTCMonth() + 3;
  const lastDayOfMonth = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, targetMonth, Math.min(date.getUTCDate(), lastDayOfMonth)))
    .toISOString().slice(0, 10);
}

function fail(status, message) { throw Object.assign(new Error(message), { status }); }
async function available(day, store) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) fail(400, 'Informe uma data válida.');
  const date = new Date(day + 'T12:00:00Z');
  if (Number.isNaN(+date) || date.toISOString().slice(0, 10) !== day) fail(400, 'Informe uma data válida.');
  const weekday = date.getUTCDay();
  const currentDay = today();
  if (weekday === 0 || day < currentDay || day > lastBookableDay(currentDay)) return [];
  const opening = weekday === 6 ? '09:00' : '10:00';
  const closing = weekday === 6 ? '16:00' : '19:00';
  const occupied = new Set(await store.occupied(day));
  const currentTime = timeFormat.format(new Date());
  return slots.filter(time => opening <= time && time < closing &&
    (day > currentDay || time > currentTime) && !occupied.has(time));
}
function clean(value, max) { return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : ''; }
async function reserve(body, store) {
  const { day, time } = body;
  const name = clean(body.name, 90);
  const phone = clean(body.phone, 30);
  const service = clean(body.service, 80);
  const selected = services.find(item => item.name === service);
  if (!name || !/^\+?[\d() .-]+$/.test(phone) || !/^\d{10,13}$/.test(phone.replace(/\D/g, '')) || !selected) {
    fail(400, 'Confira o nome, o telefone e o serviço.');
  }
  if (!(await available(day, store)).includes(time)) fail(409, 'Este horário não está disponível. Escolha outro.');
  if (!(await store.reserve({ day, time, name, phone, service }))) fail(409, 'Este horário não está disponível. Escolha outro.');
  return { day, time, name, service, price: selected.price };
}

export async function agenda(request, action, store) {
  const json = (data, status = 200) => Response.json(data, {
    status, headers: { 'Cache-Control': 'no-store' }
  });
  try {
    if (request.method === 'GET' && action === 'info') {
      const currentDay = today();
      return json({ services, today: currentDay, lastDay: lastBookableDay(currentDay) });
    }
    if (request.method === 'GET' && action === 'slots') {
      return json(await available(new URL(request.url).searchParams.get('day'), store));
    }
    if (request.method === 'POST' && action === 'book') {
      if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) fail(415, 'Envie dados em JSON.');
      const raw = await request.text();
      if (raw.length > 16000) fail(413, 'Dados grandes demais.');
      let body;
      try { body = JSON.parse(raw); } catch { fail(400, 'Dados inválidos.'); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Dados inválidos.');
      return json(await reserve(body, store), 201);
    }
    fail(404, 'Página não encontrada.');
  } catch (error) {
    if (!error.status) console.error(error);
    return json({ error: error.status ? error.message : 'Ocorreu um erro. Tente novamente.' }, error.status || 500);
  }
}
