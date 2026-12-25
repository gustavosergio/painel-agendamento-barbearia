export const services = [
  { name: 'Corte', price: 50, duration: 30 },
  { name: 'Barba e corte', price: 70, duration: 30 },
  { name: 'Barba', price: 40, duration: 30 },
  { name: 'Platinado', price: 100, duration: 90, channel: 'whatsapp', note: 'Valor apenas do platinado. Corte e barba são cobrados à parte.' },
  { name: 'Sobrancelha', price: 15, duration: 30, requiresService: true },
  { name: 'Manutenção de corte', price: 25, retired: true },
  { name: 'Manutenção de barba e corte', price: 45, retired: true },
  { name: 'Manutenção de barba', price: 20, retired: true }
];
// TODO: confirmar com Jonas as durações reais (especialmente o combo), o almoço e o último início aos sábados.
// TODO: confirmar o expediente em 31/12.
const annualHolidays = ['01-01'];
const activeServices = services.filter(service => !service.retired);
const minutes = time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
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
function holiday(day) {
  return annualHolidays.includes(day.slice(5));
}

function hoursForDay(day) {
  const weekday = parseDay(day).getUTCDay();
  if (weekday === 0 || holiday(day)) return null;
  return weekday === 6 ? { opening: '09:00', closing: '16:00' } : { opening: '10:00', closing: '19:00' };
}

function fitsClosing(time, duration, closing) {
  return minutes(time) + duration <= minutes(closing);
}

function bookableStarts(day, duration) {
  const hours = hoursForDay(day);
  const currentDay = today();
  if (!hours || day < currentDay || day > lastBookableDay(currentDay)) return [];
  const currentTime = timeFormat.format(new Date());
  // O Platinado ocupa apenas o bloco inicial, mas precisa terminar antes do fechamento.
  return slots.filter(time => hours.opening <= time && fitsClosing(time, duration, hours.closing) &&
    (day > currentDay || time > currentTime));
}

export function validateManualSchedule(day, time, service) {
  const duration = activeServices.find(item => item.name === service)?.duration ?? 30;
  if (!bookableStarts(day, duration).includes(time)) {
    fail(400, 'Escolha um horário futuro dentro do expediente e dos próximos três meses.');
  }
}

export async function available(day, store, serviceName, { admin = false } = {}) {
  const selected = activeServices.find(service => service.name === serviceName);
  if (serviceName && !selected) fail(400, 'Escolha um serviço disponível.');
  if (selected?.requiresService) fail(400, 'A sobrancelha só pode ser marcada junto com outro serviço.');
  if (!admin && selected?.channel === 'whatsapp') fail(400, 'Agende o Platinado pelo WhatsApp da barbearia.');
  const starts = bookableStarts(day, selected?.duration ?? 30);
  if (!starts.length) return starts;
  const occupied = new Set(await store.occupied(day));
  return starts.filter(time => !occupied.has(time));
}
function clean(value, max) { return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : ''; }
export function bookingDetails(body, { optionalPhone = false } = {}) {
  const { day, time } = body;
  const name = clean(body.name, 90);
  if (!name || /\p{N}/u.test(body.name)) fail(400, 'Informe o nome sem números.');
  const phone = clean(body.phone, 30);
  const service = clean(body.service, 80);
  const selected = services.find(item => item.name === service);
  if (selected?.retired) {
    fail(400, 'Este serviço não aceita novos agendamentos.');
  }
  if (selected?.requiresService) fail(400, 'A sobrancelha só pode ser marcada junto com outro serviço.');
  if (body.eyebrow !== undefined && typeof body.eyebrow !== 'boolean') fail(400, 'Seleção de sobrancelha inválida.');
  const digits = phone.replace(/\D/g, '');
  const validPhone = /^\+?[\d() .-]+$/.test(phone) && /^(55)?[1-9]\d{9,10}$/.test(digits);
  if (!selected || (!validPhone && !(optionalPhone && !phone))) {
    fail(400, 'Confira o telefone e o serviço.');
  }
  const eyebrowPrice = body.eyebrow ? activeServices.find(item => item.requiresService).price : null;
  return { day, time, name, phone: digits && digits.length <= 11 ? '55' + digits : digits,
    service, price: selected.price, eyebrowPrice };
}
async function reserve(body, store) {
  const booking = bookingDetails(body);
  const { day, time } = booking;
  if (!(await available(day, store, booking.service)).includes(time)) fail(409, 'Este horário não está disponível. Escolha outro.');
  // TODO: validar com o barbeiro o prazo para expirar agendamentos pendentes.
  const code = await store.reserve(booking);
  if (!code) fail(409, 'Este horário não está disponível. Escolha outro.');
  return { day, time, name: booking.name, service: booking.service, price: booking.price, eyebrowPrice: booking.eyebrowPrice, code };
}

export async function agenda(request, action, store) {
  const json = (data, status = 200) => Response.json(data, {
    status, headers: { 'Cache-Control': 'no-store' }
  });
  try {
    if (request.method === 'GET' && action === 'info') {
      const currentDay = today();
      const lastDay = lastBookableDay(currentDay);
      const closedDates = [];
      for (const date = parseDay(currentDay); date.toISOString().slice(0, 10) <= lastDay; date.setUTCDate(date.getUTCDate() + 1)) {
        const day = date.toISOString().slice(0, 10);
        if (holiday(day)) closedDates.push(day);
      }
      return json({ services: activeServices, today: currentDay, lastDay, closedDates });
    }
    if (request.method === 'GET' && action === 'slots') {
      const params = new URL(request.url).searchParams;
      return json(await available(params.get('day'), store, params.get('service')));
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
