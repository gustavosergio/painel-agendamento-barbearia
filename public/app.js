const app = document.querySelector('#app');
const nav = document.querySelector('#nav');
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));
const format = day => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(day + 'T12:00:00Z'));
const weekdays = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const options = values => values.map(value => '<option>' + escape(value) + '</option>').join('');
const times = Array.from({ length: 48 }, (_, i) => String(Math.floor(i / 2)).padStart(2, '0') + (i % 2 ? ':30' : ':00'));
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
  return '<p>' + escape(data.name) + ' · ' + escape(data.service) + '</p><p>' + format(data.day) + ' às ' + escape(data.time) + '</p>';
}
function confirmed(data) {
  const href = '/cancelar#' + data.token;
  app.innerHTML = '<section class="card narrow"><h2>Agendamento confirmado</h2>' + summary(data) +
    '<p class="caption">Guarde este link para consultar ou cancelar sua reserva.</p><a class="link-output" href="' + href + '">Abrir link da reserva</a>' +
    '<button class="secondary" type="button">Copiar link</button>' + status + '<a href="/">Voltar para a agenda</a></section>';
  app.querySelector('button').onclick = async () => {
    try {
      await navigator.clipboard.writeText(new URL(href, location.origin).href);
      message(app, 'Link copiado.');
    } catch {
      message(app, 'Abra o link e copie o endereço no navegador.', true);
    }
  };
  app.querySelector('h2').setAttribute('tabindex', '-1');
  app.querySelector('h2').focus();
}
async function booking() {
  const info = await api('info');
  app.innerHTML = '<div class="booking-layout"><section class="intro"><h1>Agende seu corte.</h1><p>Escolha um serviço e reserve seu horário na TF Barber Truck.</p>' +
    '<address>Terraço Rosarinho<br>Rua Belmiro Correia, 42 · Encruzilhada</address></section>' +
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
async function cancellation() {
  const token = location.hash.slice(1) || new URLSearchParams(location.search).get('token') || '';
  let data = await api('cancel?token=' + encodeURIComponent(token));
  const render = () => {
    const active = data.status === 'active';
    app.innerHTML = '<form class="card narrow"><h2>' + (active ? 'Sua reserva' : 'Agendamento cancelado') + '</h2>' +
      summary(data) + (active ? '<button type="submit">Cancelar este agendamento</button>' : '') +
      status + '<a href="/">Voltar para a agenda</a></form>';
    if (active) bind(app.querySelector('form'), async () => {
      data = await api('cancel', { token });
      render();
    });
  };
  render();
}
function login(day) {
  app.innerHTML = '<form class="card narrow"><h2>Painel do barbeiro</h2><label>Senha<input type="password" name="password" required autocomplete="current-password"></label>' +
    '<button>Entrar</button>' + status + '</form>';
  bind(app.querySelector('form'), async body => {
    await api('login', body);
    await dashboard(day);
  });
}
async function dashboard(day, feedback = '') {
  const data = await api('admin/agenda?day=' + day);
  const hours = weekdays.map((name, i) => '<label class="hours-row">' + name +
    '<input name="hours' + i + '" placeholder="Fechado" value="' + escape(data.hours[i].map(period => period.join('-')).join(', ')) + '"></label>').join('');
  const rows = data.rows.map(row => {
    const active = row.status === 'active';
    const canCancel = active && day >= data.today;
    const detail = row.kind === 'block' ? 'Bloqueio' : row.service + ' · ' + row.phone;
    return '<div class="entry"><strong>' + escape(row.time) + '</strong><div><strong>' + escape(row.name) + '</strong><p class="caption">' +
      escape(detail) + (active ? '' : ' · Cancelado') + '</p></div>' + (canCancel ?
      '<button type="button" class="secondary" data-id="' + row.id + '">' + (row.kind === 'block' ? 'Liberar' : 'Cancelar') + '</button>' : '') + '</div>';
  }).join('');
  app.innerHTML = '<div class="dashboard"><div class="toolbar"><h1>Agenda</h1><button class="secondary" id="logout">Sair</button></div>' +
    '<div class="dashboard-grid"><section class="card" id="agenda"><div class="toolbar"><h2>' + format(day) +
    '</h2><label>Consultar data<input id="agenda-day" type="date" value="' + escape(day) + '"></label></div>' +
    (rows || '<p class="caption">Nenhum registro neste dia.</p>') + status + '</section><aside class="stack">' +
    '<section class="card"><h2>Telegram</h2><p class="caption">' + (data.telegram ? 'Bot configurado no servidor.' : 'Bot ainda não configurado.') +
    ' Avisos pendentes: ' + data.pending + '.</p></section>' +
    '<details class="card"><summary>Registrar agendamento</summary><form id="manual"><div class="cols">' + fields +
    '</div><label>Serviço<select name="service">' + options(data.services) + '</select></label><label>Horário<select name="time" required></select></label>' +
    '<button>Registrar</button>' + status + '</form></details>' +
    '<details class="card"><summary>Bloquear horário</summary><form id="block"><label>Horário<select name="time">' + options(times) +
    '</select></label><label>Motivo (opcional)<input name="name" maxlength="90"></label><button>Bloquear</button>' + status + '</form></details>' +
    '<details class="card"><summary>Editar expediente e serviços</summary><form id="settings"><p class="caption">Use horários de meia em meia hora, como 10:00-12:00, 14:00-20:00. Deixe em branco para fechar o dia.</p>' +
    hours + '<label>Serviços separados por ponto e vírgula<input name="services" required value="' + escape(data.services.join('; ')) +
    '"></label><button>Salvar configurações</button>' + status + '</form></details></aside></div></div>';
  const agenda = app.querySelector('#agenda');
  message(agenda, feedback);
  const openDay = next => dashboard(next).catch(error => {
    if (error.status === 401) login(next);
    else message(agenda, error.message, true);
  });
  app.querySelector('#agenda-day').onchange = event => {
    if (event.target.value) openDay(event.target.value);
  };
  app.querySelector('#logout').onclick = async () => {
    try { await api('admin/logout', {}); login(day); }
    catch (error) { message(agenda, error.message, true); }
  };
  agenda.addEventListener('click', async event => {
    const id = Number(event.target.dataset.id);
    if (!id || !window.confirm('Confirma essa alteração na agenda?')) return;
    event.target.disabled = true;
    try { await api('admin/cancel', { id }); await dashboard(day, 'Agenda atualizada.'); }
    catch (error) { message(agenda, error.message, true); event.target.disabled = false; }
  });
  const manual = app.querySelector('#manual');
  const manualButton = manual.querySelector('button');
  manualButton.disabled = true;
  bind(manual, async values => {
    await api('admin/book', { ...values, day });
    await dashboard(day, 'Agendamento registrado.');
  });
  bind(app.querySelector('#block'), async values => {
    await api('admin/block', { ...values, day });
    await dashboard(day, 'Horário bloqueado.');
  });
  bind(app.querySelector('#settings'), async values => {
    const hours = weekdays.map((_, i) => values['hours' + i].trim().split(',').filter(value => value.trim()).map(value => value.split('-').map(part => part.trim())));
    await api('admin/config', { hours, services: values.services.split(';') });
    await dashboard(day, 'Configurações salvas.');
  });
  try {
    const available = await api('slots?day=' + day);
    manual.elements.time.innerHTML = options(available);
    manualButton.disabled = available.length === 0;
    if (!available.length) message(manual, 'Não há horários livres neste dia.');
  } catch (error) { message(manual, error.message, true); }
}
async function start() {
  if (location.pathname === '/cancelar') return cancellation();
  if (location.pathname !== '/painel') return booking();
  nav.href = '/';
  nav.textContent = 'Página de agendamento ↗';
  const { today } = await api('info');
  try { await dashboard(today); }
  catch (error) {
    if (error.status !== 401) throw error;
    login(today);
  }
}
start().catch(error => {
  app.innerHTML = '<section class="card narrow"><h2>Não foi possível abrir a página</h2>' + status + '<a href="/">Voltar para a agenda</a></section>';
  message(app, error.message, true);
});
