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
function bind(form, action) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = event.submitter || form.querySelector('button:not([type=button])');
    if (!button || button.disabled) return;
    button.disabled = true;
    message(form, '');
    try {
      await action(Object.fromEntries(new FormData(form)));
    } catch (error) {
      message(form, error.message, true);
    } finally {
      button.disabled = false;
    }
  });
}
function summary(data) {
  return '<p>' + escape(data.name) + ' · ' + escape(data.service) + ' · ' + money.format(data.price) + '</p><p>' + format(data.day) + ' às ' + escape(data.time) + '</p>';
}
function confirmed(data) {
  app.innerHTML = '<section class="card narrow"><h2 tabindex="-1">Agendamento confirmado</h2>' + summary(data) +
    '<p class="caption">Guarde a data e o horário do seu atendimento.</p><a href="/">Voltar para a agenda</a></section>';
  app.querySelector('h2').focus();
}
async function booking() {
  const info = await api('info');
  app.innerHTML = '<div class="booking-layout"><section class="intro"><h1>Agende seu corte.</h1><p>Escolha um serviço e reserve seu horário na TF Barber Truck.</p>' +
    '<address>Terraço Rosarinho<br>Rua Belmiro Correia, 42 · Encruzilhada<br>Seg a sex, 10h–19h · Sáb, 9h–16h</address></section>' +
    '<form class="card"><h2>Horários disponíveis</h2><div class="cols"><label>Serviço<select name="service">' + options(info.services) +
    '</select></label><label>Data<input type="date" name="day" required min="' + info.today + '" value="' + info.today +
    '"></label></div><div><strong>Horário</strong><div class="slots" role="group" aria-label="Horários" aria-live="polite"></div></div><div class="cols">' +
    fields + '</div><button type="submit" disabled>Confirmar agendamento</button>' + status + '</form></div>';
  const form = app.querySelector('form');
  const grid = form.querySelector('.slots');
  const submit = form.querySelector('[type=submit]');
  const date = form.elements.day;
  let selected;
  let request = 0;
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
        '<button type="button" class="secondary slot" aria-pressed="false">' + escape(time) + '</button>'
      ).join('') : '<p class="caption">Sem horários disponíveis nesta data. Escolha outro dia.</p>';
    } catch (error) {
      if (current === request) grid.textContent = error.message;
    }
  }
  grid.addEventListener('click', event => {
    if (!event.target.matches('.slot')) return;
    grid.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed', 'false');
    event.target.setAttribute('aria-pressed', 'true');
    selected = event.target.textContent;
    submit.disabled = false;
  });
  date.onchange = refresh;
  bind(form, async data => {
    if (!selected) return;
    try { confirmed(await api('book', { ...data, time: selected })); }
    catch (error) {
      if (error.status === 409) await refresh();
      throw error;
    }
  });
  await refresh();
}
booking().catch(error => {
  app.innerHTML = '<section class="card narrow"><h2>Não foi possível abrir a página</h2>' + status + '<a href="/">Voltar para a agenda</a></section>';
  message(app, error.message, true);
});
