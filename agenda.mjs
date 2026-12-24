const maintenanceEnds = '2027-01-01';
export const services = [
  { name: 'Corte', price: 50 },
  { name: 'Barba e corte', price: 70 },
  { name: 'Barba', price: 40 },
  { name: 'Platinado', price: 100, note: 'Valor apenas do platinado. Corte e barba são cobrados à parte.' },
  { name: 'Sobrancelha', price: 15 },
  { name: 'Manutenção de corte', price: 25, unavailableFrom: maintenanceEnds },
  { name: 'Manutenção de barba e corte', price: 45, unavailableFrom: maintenanceEnds },
  { name: 'Manutenção de barba', price: 20, unavailableFrom: maintenanceEnds }
];
export const servicesForDay = day => services.filter(service => !service.unavailableFrom || day < service.unavailableFrom);
export const slots = Array.from({ length: 48 }, (_, i) => String(Math.floor(i / 2)).padStart(2, '0') + (i % 2 ? ':30' : ':00'));
const timeZone = 'America/Recife';
const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFormat = new Intl.DateTimeFormat('pt-BR', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const today = () => dateFormat.format(new Date());

function lastBookableDay(currentDay) {
  const date = new Date(currentDay + 'T12:00:00Z');
  const year = date.getUTCFullYear();
  const targetMonth = date.getUTCMonth() + 3;
  const lastDayOfMonth = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, targetMonth, Math.min(date.getUTCDate(), lastDayOfMonth)))
    .toISOString().slice(0, 10);
}

export function fail(status, message) { throw Object.assign(new Error(message), { status }); }
export function parseDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) fail(400, 'Informe uma data válida.');
  const date = new Date(day + 'T12:00:00Z');
  if (Number.isNaN(+date) || date.toISOString().slice(0, 10) !== day) fail(400, 'Informe uma data válida.');
  return date;
}
async function available(day, store) {
  const date = parseDay(day);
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
export function bookingDetails(body, { optionalPhone = false } = {}) {
  const { day, time } = body;
  const name = clean(body.name, 90);
  if (!name || /\p{N}/u.test(body.name)) fail(400, 'Informe o nome sem números.');
  const phone = clean(body.phone, 30);
  const service = clean(body.service, 80);
  const selected = services.find(item => item.name === service);
  if (selected?.unavailableFrom && day >= selected.unavailableFrom) {
    fail(400, 'O serviço de manutenção está indisponível para esta data.');
  }
  const digits = phone.replace(/\D/g, '');
  const validPhone = /^\+?[\d() .-]+$/.test(phone) && /^(55)?[1-9]\d{9,10}$/.test(digits);
  if (!selected || (!validPhone && !(optionalPhone && !phone))) {
    fail(400, 'Confira o telefone e o serviço.');
  }
  return { day, time, name, phone: digits && digits.length <= 11 ? '55' + digits : digits, service, price: selected.price };
}
async function reserve(body, store) {
  const booking = bookingDetails(body);
  const { day, time } = booking;
  if (!(await available(day, store)).includes(time)) fail(409, 'Este horário não está disponível. Escolha outro.');
  // TODO: validar com o barbeiro o prazo para expirar agendamentos pendentes.
  const code = await store.reserve(booking);
  if (!code) fail(409, 'Este horário não está disponível. Escolha outro.');
  return { day, time, name: booking.name, service: booking.service, price: booking.price, code };
}

export async function agenda(request, action, store) {
  const json = (data, status = 200) => Response.json(data, {
    status, headers: { 'Cache-Control': 'no-store' }
  });
  try {
    if (request.method === 'GET' && action === 'info') {
      const currentDay = today();
      return json({ services: servicesForDay(currentDay), today: currentDay, lastDay: lastBookableDay(currentDay) });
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
    if (!error.status) console.error('Falha na agenda:', error.code || error.name);
    return json({ error: error.status ? error.message : 'Ocorreu um erro. Tente novamente.' }, error.status || 500);
  }
}
