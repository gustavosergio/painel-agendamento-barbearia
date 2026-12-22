const app = document.querySelector('#app');
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));
const format = day => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(day + 'T12:00:00Z'));
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const options = services => services.map(({ name, price }) =>
  '<option value="' + escape(name) + '">' + escape(name) + ' · ' + money.format(price) + '</option>'
).join('');
const fields = '<label>Nome<input name="name" required maxlength="90" autocomplete="name"></label><label>Telefone<input name="phone" required maxlength="30" type="tel" autocomplete="tel" placeholder="(81) 99999-9999"></label>';
const status = '<p class="status" role="status"></p>';
async function api(path, body) {
  const response = await fetch('/api/' + path, body === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
  return data;
}
function message(root, text, error = false) {
  const target = root.querySelector('.status');
  target.textContent = text;
  target.classList.toggle('error', error);
}
function summary(data) {
  return '<div class="receipt"><p><strong>' + escape(data.service) + ' · ' + money.format(data.price) + '</strong></p><p>' +
    format(data.day) + ' às ' + escape(data.time) + '</p><p class="caption">' + escape(data.name) + '</p></div>';
}
function confirmed(data) {
  app.innerHTML = '<section class="card"><h2 tabindex="-1">Agendamento confirmado</h2>' + summary(data) +
    '<p class="caption">Guarde a data e o horário do seu atendimento.</p><a href="/agendar">Voltar para a agenda</a></section>';
  app.querySelector('h2').focus();
}
async function booking() {
  const info = await api('info');
  app.innerHTML = '<form class="card"><div class="card-header"><h2>Agende seu horário</h2><p class="caption">Escolha um serviço e reserve em poucos passos.</p></div>' +
    '<div class="cols service-date"><label>Serviço<select name="service">' + options(info.services) +
    '</select></label><label>Data<input type="date" name="day" required min="' + info.today + '" value="' + info.today +
    '"></label></div><div><div class="slots-heading"><strong>Horários disponíveis</strong><span class="caption">30 min por atendimento</span></div>' +
    '<div class="slots" role="group" aria-label="Horários disponíveis" aria-live="polite"></div></div><div class="cols">' +
    fields + '</div><button class="booking-submit" type="submit" disabled>Confirmar agendamento</button>' + status + '</form>';
  const form = app.querySelector('form');
  const service = new URLSearchParams(location.search).get('servico');
  if (info.services.some(item => item.name === service)) form.elements.service.value = service;
  const grid = form.querySelector('.slots');
  const submit = form.querySelector('[type=submit]');
  const date = form.elements.day;
  let selected;
  let request = 0;
  let submitting = false;
  async function refresh() {
    const current = ++request;
    selected = undefined;
    submit.disabled = true;
    grid.textContent = date.value ? 'Buscando horários…' : 'Escolha uma data.';
    if (!date.value) return;
    try {
      const available = await api('slots?day=' + encodeURIComponent(date.value));
      if (current !== request) return;
      grid.innerHTML = available.length ? available.map(time =>
        '<button type="button" class="slot" aria-pressed="false">' + escape(time) + '</button>'
      ).join('') : '<p class="caption">Sem horários nesta data. <button class="next-day" type="button">Ver próximo dia →</button></p>';
    } catch (error) {
      if (current === request) grid.textContent = error.message;
    }
  }
  grid.addEventListener('click', event => {
    if (submitting) return;
    if (event.target.matches('.next-day')) {
      const nextDay = new Date(date.value + 'T12:00:00Z');
      nextDay.setUTCDate(nextDay.getUTCDate() + 1);
      date.value = nextDay.toISOString().slice(0, 10);
      refresh();
      return;
    }
    if (!event.target.matches('.slot')) return;
    grid.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed', 'false');
    event.target.setAttribute('aria-pressed', 'true');
    selected = event.target.textContent;
    submit.disabled = false;
  });
  date.onchange = refresh;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!selected || submitting) return;
    submitting = true;
    submit.disabled = true;
    submit.textContent = 'Confirmando…';
    message(form, '');
    try {
      confirmed(await api('book', { ...Object.fromEntries(new FormData(form)), time: selected }));
    } catch (error) {
      if (error.status === 409) await refresh();
      message(form, error.message, true);
    } finally {
      submitting = false;
      submit.disabled = !selected;
      submit.textContent = 'Confirmar agendamento';
    }
  });
  await refresh();
}
booking().catch(error => {
  app.innerHTML = '<section class="card"><h2>Não foi possível abrir a agenda</h2>' + status + '<a href="/agendar">Tentar novamente</a></section>';
  message(app, error.message, true);
});
