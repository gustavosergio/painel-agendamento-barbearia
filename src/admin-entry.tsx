import { BookingCalendar, openDate } from './BookingCalendar';
import { bookingReference } from './booking-reference';
import { createRoot } from 'react-dom/client';
import { AdminLogin } from './AdminLogin';
import { ProfileCamera } from './ProfileCamera';
import { ProfilePhotoCrop } from './ProfilePhotoCrop';
import { formatPhone, isCompletePhone, phoneDigits, PhoneInput } from './PhoneInput';
import { CustomerNameInput } from './CustomerNameInput';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useInfo, type Service } from './agenda-api';
import { PrivacyFooter, whatsapp } from './PrivacyLinks';
import './style.css';
import './admin-panel.css';

type Row = {
  id: string;
  booking_number: string | null;
  day: string;
  time: string;
  name: string;
  phone: string;
  service: string;
  status: keyof typeof labels;
  block_group: string | null;
  price_cents: number | null;
  received_cents: number | null;
  eyebrow_price_cents: number | null;
};
type Period = 'day' | 'week' | 'month';
const labels = {
  pending: 'Aguardando confirmação',
  confirmed: 'Confirmado',
  completed: 'Concluído',
  no_show: 'Faltou',
  cancelled: 'Cancelado',
  blocked: 'Bloqueado',
};
const dateLabel = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' });
const format = (value: string) => dateLabel.format(new Date(value + 'T12:00:00Z'));
const iso = (value: Date) => value.toISOString().slice(0, 10);
const button = 'rounded-lg border border-[#9e8053] px-3 py-2 text-sm';
const card = 'admin-card';
const sections = { agenda: 'Agendamentos', pending: 'Agendamentos pendentes', create: 'Marcar horário', finance: 'Financeiro', block: 'Bloquear agenda', profile: 'Perfil' };
type Section = keyof typeof sections;
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const money = (cents: number) => currency.format(cents / 100);
const blockTimes = Array.from({ length: 49 }, (_, slot) =>
  String(Math.floor(slot / 2)).padStart(2, '0') + (slot % 2 ? ':30' : ':00'));

function range(day: string, period: Period) {
  const date = new Date(day + 'T12:00:00Z');
  if (period === 'week') date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  if (period === 'month') date.setUTCDate(1);
  const start = iso(date);
  if (period === 'week') date.setUTCDate(date.getUTCDate() + 6);
  if (period === 'month') date.setUTCMonth(date.getUTCMonth() + 1, 0);
  return { start, end: iso(date) };
}

class AdminError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function api<T>(query = '', data?: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api/admin' + query, {
    cache: 'no-store',
    signal,
    ...(data && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  });
  const payload = await response.json();
  if (!response.ok) throw new AdminError(payload.error, response.status);
  return payload;
}

type ScheduleWindow = { today: string; lastDay: string; closedDates: string[] };

function PasswordField({ label, name, current = false, busy }: {
  label: string;
  name: string;
  current?: boolean;
  busy: boolean;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="admin-password-field">
      <label htmlFor={id}>{label}</label>
      <div className="admin-password-control">
        <input id={id} name={name} type={visible ? 'text' : 'password'}
          autoComplete={current ? 'current-password' : 'new-password'} required disabled={busy} />
        <button type="button" aria-controls={id} aria-label={(visible ? 'Ocultar ' : 'Mostrar ') + label.toLowerCase()}
          disabled={busy} onClick={() => setVisible(value => !value)}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
            strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
            <circle cx="12" cy="12" r="2.5" />
            {visible && <path d="m3 3 18 18" />}
          </svg>
        </button>
      </div>
    </div>
  );
}

const bookingConfirmations = {
  confirmed: { title: 'Confirmar reserva?', message: 'O agendamento ficará confirmado.', action: 'Confirmar reserva' },
  cancelled: { title: 'Desmarcar agendamento?', message: 'O horário será liberado na agenda.', action: 'Desmarcar agendamento' },
  no_show: { title: 'Marcar falta?', message: 'Este atendimento será registrado como falta.', action: 'Marcar falta' },
  completed: { title: 'Concluir atendimento?', message: 'Ao confirmar, o valor será lançado no financeiro.', action: 'Concluir e registrar valor' },
};
type BookingConfirmation = { row: Row; status: keyof typeof bookingConfirmations };

function BookingConfirmationDialog({ request, onDismiss, onConfirm }: {
  request: BookingConfirmation;
  onDismiss: () => void;
  onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { row, status } = request;
  const { title, message, action } = bookingConfirmations[status];
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="admin-confirm-dialog" aria-labelledby="admin-confirm-title"
      aria-describedby="admin-confirm-details" onClose={onDismiss}>
      <div className="admin-confirm-body">
        <img src="/logo-tf.png" alt="TF Barber Truck" width={58} height={58} />
        <h2 id="admin-confirm-title">{title}</h2>
        <div id="admin-confirm-details">
          <p>{message}</p>
          <p className="admin-confirm-booking"><strong>{row.name}</strong><br />
            {row.service}{row.eyebrow_price_cents ? ' + Sobrancelha' : ''} · {format(row.day)} às {row.time}
            {status === 'completed' && row.price_cents != null && <><br />{money(row.price_cents)}</>}
          </p>
        </div>
        <div className="admin-confirm-actions">
          <button type="button" className={button} onClick={() => dialog.current?.close()}>Voltar</button>
          <button type="button" className={status === 'completed' ? 'admin-primary' : 'admin-booking-action'} data-action={status} onClick={() => {
            dialog.current?.close();
            onConfirm();
          }}>{action}</button>
        </div>
      </div>
    </dialog>
  );
}

const financeColors = new Map([
  ['Corte', '#003bb2'],
  ['Barba', '#22c32d'],
  ['Barba e corte', '#930b0b'],
  ['Sobrancelha', '#efc587'],
]);
const financeOtherColors = ['#b8a4ec', '#78c8ca', '#ef9d69', '#e6a3ba', '#d5d88d'];
const percentage = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });

function FinanceBreakdown({ entries, total }: {
  entries: Map<string, { count: number; cents: number }>;
  total: number;
}) {
  let offset = 0;
  let otherColorIndex = 0;
  const slices = [...entries].sort((a, b) => b[1].cents - a[1].cents).map(([service, entry]) => {
    const share = total > 0 ? entry.cents / total : 0;
    const start = offset;
    offset += share * 100;
    const color = financeColors.get(service) ?? financeOtherColors[otherColorIndex++ % financeOtherColors.length];
    return { service, ...entry, share, start, end: offset, color };
  });
  const gradient = slices.filter(slice => slice.share > 0)
    .map(slice => `${slice.color} ${slice.start}% ${slice.end}%`).join(', ');

  return (
    <section className="admin-card" aria-labelledby="finance-breakdown">
      <h2 className="admin-subheading" id="finance-breakdown">Receita por serviço</h2>
      <div className="admin-finance-breakdown">
        {gradient && <div className="admin-finance-chart" aria-hidden="true" style={{ background: `conic-gradient(${gradient})` }}>
          <div><span>Total do período</span><strong>{money(total)}</strong></div>
        </div>}
        <ul className="admin-finance-legend">
          {slices.map(({ service, color, share, count, cents }) => (
            <li key={service}>
              <span className="admin-finance-swatch" style={{ background: color }} aria-hidden="true" />
              <div><strong>{service}</strong><p>{count} {count === 1 ? 'atendimento' : 'atendimentos'}</p></div>
              <div><strong>{money(cents)}</strong><p>{percentage.format(share)}</p></div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function BlockDateField({ date, schedule, busy }: { date: string; schedule: ScheduleWindow; busy: boolean }) {
  const [day, setDay] = useState(() => openDate(date, date, '9999-12-31', []) ?? date);
  return (
    <>
      <BookingCalendar {...schedule} day={day} disabled={busy} onChange={setDay} label="Data do bloqueio" reference />
      <input type="hidden" name="day" value={day} />
    </>
  );
}

function AdminScheduleFields({ window, date, service, busy, label, buttonClass }: {
  window: ScheduleWindow;
  date: string;
  service: string;
  busy: boolean;
  label: string;
  buttonClass: string;
}) {
  const { today, lastDay, closedDates } = window;
  const [day, setDay] = useState(() =>
    openDate(date >= today && date <= lastDay ? date : today, today, lastDay, closedDates) ??
    openDate(today, today, lastDay, closedDates) ?? today);
  const [time, setTime] = useState('');
  const [slots, setSlots] = useState<string[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    if (!service) return;
    const request = new AbortController();
    const query = new URLSearchParams({ slots: day, service });
    void api<string[]>('?' + query, undefined, request.signal).then(values => {
      if (!request.signal.aborted) setSlots(values);
    }).catch(reason => {
      if (!request.signal.aborted) setError(reason instanceof Error ? reason.message : 'Não foi possível carregar os horários.');
    });
    return () => request.abort();
  }, [day, service]);

  return <>
    <BookingCalendar day={day} today={today} lastDay={lastDay} closedDates={closedDates}
      disabled={busy} onChange={next => {
        if (next === day) return;
        setTime('');
        setSlots(undefined);
        setError('');
        setDay(next);
      }} />
    <input type="hidden" name="day" value={day} />
    <input type="hidden" name="time" value={time} />
    <div>
      <strong className="slots-heading">Horários disponíveis</strong>
      <div className="mt-2 grid grid-cols-4 gap-[7px] min-[901px]:grid-cols-6" role="group"
        aria-label="Horários disponíveis" aria-live="polite">
        {slots?.map(slot => <button key={slot} className="slot" type="button" disabled={busy}
          aria-pressed={slot === time} onClick={() => setTime(slot)}>{slot}</button>)}
        {!slots?.length && <p className="admin-muted col-span-full">
          {error || (!service ? 'Escolha um serviço.' : slots ? 'Sem horários nesta data.' : 'Buscando horários…')}
        </p>}
      </div>
    </div>
    <button className={buttonClass} disabled={busy || !time}>{label}</button>
  </>;
}

function AdminPanel({ initialDay, services, schedule }: { initialDay: string; services: Service[]; schedule: ScheduleWindow }) {
  const [access, setAccess] = useState<'checking' | 'login' | 'ready'>('checking');
  const [section, setSection] = useState<Section>('agenda');
  const [avatar, setAvatar] = useState<string | null>(null);
  const [draftPhoto, setDraftPhoto] = useState<File | HTMLCanvasElement | null>(null);
  const [phone, setPhone] = useState('');
  const [username, setUsername] = useState('');
  const [feedback, setFeedback] = useState('');
  const [loadedRange, setLoadedRange] = useState('');
  const [day, setDay] = useState(initialDay);
  const [createService, setCreateService] = useState(services[0]?.name ?? '');
  const [period, setPeriod] = useState<Period>('day');
  const { start, end } = range(day, period);
  const [rows, setRows] = useState<Row[]>([]);
  const [pending, setPending] = useState<Row[]>([]);
  const [notice, setNotice] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string>();
  const [confirmation, setConfirmation] = useState<BookingConfirmation>();
  const [revision, setRevision] = useState(0);
  const latest = useRef<string | null | undefined>(undefined);
  const viewingPending = useRef(false);
  const inView = rows.filter((row) => row.day >= start && row.day <= end);

  function report(reason: unknown) {
    if (reason instanceof AdminError && [401, 403].includes(reason.status)) {
      setAccess('login');
      setRows([]);
      setPending([]);
      setAvatar(null);
      setDraftPhoto(null);
      setUsername('');
      setLoadedRange('');
      latest.current = undefined;
    }
    setError(reason instanceof Error ? reason.message : 'Não foi possível concluir.');
  }

  useEffect(() => {
    if (access === 'login') return;
    const controller = new AbortController();
    let loading = false;
    async function refresh() {
      if (loading) return;
      loading = true;
      try {
        const data = await api<{ rows: Row[]; pending: Row[]; latest: string | null; hasAvatar?: boolean; username?: string }>(
          '?start=' + start + '&end=' + end + (access === 'checking' ? '&profile=1' : ''),
          undefined,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (!viewingPending.current && latest.current !== undefined && data.latest && data.latest !== latest.current) setNotice(true);
        latest.current = data.latest;
        setRows(data.rows);
        setPending(data.pending);
        setLoadedRange(start + end);
        if (data.hasAvatar !== undefined) setAvatar(data.hasAvatar ? '/api/admin?avatar=1' : null);
        if (data.username !== undefined) setUsername(data.username);
        setAccess('ready');
      } catch (reason) {
        if (!controller.signal.aborted) {
          if (access === 'checking' && reason instanceof AdminError && reason.status !== 401)
            setAccess('login');
          report(reason);
        }
      } finally {
        loading = false;
      }
    }
    void refresh();
    const interval = setInterval(refresh, 15000);
    return () => {
      clearInterval(interval);
      controller.abort();
    };
  }, [access, start, end, revision]);

  async function send(data: Record<string, unknown>) {
    if (busy) return false;
    setFeedback('');
    setBusy(true);
    setError('');
    try {
      await api('', data);
      if (data.action === 'login') setAccess('checking');
      else if (data.action === 'logout' || data.action === 'password') {
        setRows([]);
        setPending([]);
        setAvatar(null);
        setDraftPhoto(null);
        setUsername('');
        setLoadedRange('');
        setAccess('login');
        latest.current = undefined;
        setNotice(false);
        viewingPending.current = false;
        setSection('agenda');
        if (data.action === 'password') setFeedback('Senha alterada. Entre com a nova senha.');
      } else {
        if (data.action === 'avatar') setAvatar(data.avatar ? '/api/admin?avatar=1&v=' + Date.now() : null);
        setEditing(undefined);
        setRevision((value) => value + 1);
      }
      return true;
    } catch (reason) {
      report(reason);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function submit(action: string, extra: Record<string, unknown> = {}) {
    return (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      const fields = Object.fromEntries(new FormData(form));
      void send({ ...fields, action, ...(action === 'create' && { eyebrow: fields.eyebrow === 'on' }), ...extra }).then((saved) => {
        if (saved && (action === 'create' || action === 'block')) {
          form.reset();
          if (action === 'create') {
            setPhone('');
            setCreateService(services[0]?.name ?? '');
          }
          setFeedback(action === 'create' ? 'Atendimento salvo.' : 'Bloqueio registrado.');
        }
      });
    };
  }

  const blocks = [...new Set(inView.filter((row) => row.status === 'blocked').map((row) => row.block_group))];
  if (access !== 'ready') {
    return <AdminLogin checking={access === 'checking'} busy={busy} feedback={feedback} error={error === 'Entre para acessar o painel.' ? undefined : error} onSubmit={submit('login')} />;
  }

  const appointments = inView.filter((row) => !row.block_group && row.status !== 'blocked');
  const recorded = appointments.filter((row) => row.status === 'completed' && row.received_cents !== null);
  const withEyebrow = recorded.filter(row => (row.eyebrow_price_cents ?? 0) > 0).length;
  const total = recorded.reduce((sum, row) => sum + (row.received_cents ?? 0), 0);
  const byService = new Map<string, { count: number; cents: number }>();
  function recordService(name: string, cents: number) {
    const entry = byService.get(name) ?? { count: 0, cents: 0 };
    entry.count += 1;
    entry.cents += cents;
    byService.set(name, entry);
  }
  for (const row of recorded) {
    const eyebrow = row.eyebrow_price_cents ?? 0;
    recordService(row.service, (row.received_cents ?? 0) - eyebrow);
    if (eyebrow) recordService('Sobrancelha', eyebrow);
  }
  const loading = loadedRange !== start + end;
  const photo = avatar ? <img src={avatar} alt="Foto de perfil" /> : <span aria-hidden="true">{username[0]?.toUpperCase() || '—'}</span>;
  const selectedCreateService = services.find(service => service.name === createService);
  const eyebrowService = services.find(service => service.requiresService);

  return (
    <main className="admin-dashboard">
      {confirmation && <BookingConfirmationDialog request={confirmation} onDismiss={() => setConfirmation(undefined)}
        onConfirm={() => {
          setConfirmation(undefined);
          void send({ action: 'status', id: confirmation.row.id, status: confirmation.status });
        }} />}
      <aside className="admin-sidebar">
        <div className="admin-brand"><span className="admin-avatar">{photo}</span><div><strong>{username || 'Perfil'}</strong><p>Painel da barbearia</p></div></div>
        <nav aria-label="Seções do painel">
          {(Object.keys(sections) as Section[]).map((key) => (
            <button key={key} type="button" aria-current={section === key ? 'page' : undefined}
              onClick={() => {
                viewingPending.current = key === 'pending';
                if (viewingPending.current) setNotice(false);
                setSection(key);
                setFeedback('');
                setEditing(undefined);
                if (key === 'create' && section !== 'create') {
                  setCreateService(services[0]?.name ?? '');
                }
                if (key !== 'create') setPhone('');
                if (key !== 'profile') {
                  setDraftPhoto(null);
                }
              }}>
              <span>{key === 'pending' ? <><span className="admin-pending-prefix">Agendamentos </span>Pendentes</> : sections[key]}</span>
              {key === 'pending' && pending.length > 0 && <span className="admin-pending-count"> ({pending.length})</span>}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-links"><a href="/">Voltar ao site</a><button disabled={busy} onClick={() => void send({ action: 'logout' })}>Sair</button></div>
      </aside>
      <div className="admin-main">
        <header className="admin-heading"><h1>{section === 'agenda' && period === 'day' && day === initialDay ? 'Agenda de hoje' : sections[section]}</h1></header>
        {error && <p role="alert" className="admin-alert">{error}</p>}
        {feedback && <p role="status" className="admin-feedback">{feedback}</p>}
          {notice && (
            <div
              className="flex items-center justify-between gap-3 rounded-lg bg-[#efc587] p-3 text-[#21170e]"
              role="status"
            >
              <strong>Novo agendamento recebido.</strong>
              <button className={button} onClick={() => setNotice(false)}>
                Dispensar
              </button>
            </div>
          )}

        {(section === 'agenda' || section === 'finance' || section === 'block') &&
          <div className="admin-filters">
            <div className="grid gap-3 sm:grid-cols-2">
              <BookingCalendar {...schedule} day={day} disabled={busy} onChange={setDay} reference />
              <label>
                Período
                <select value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
                  <option value="day">Dia</option>
                  <option value="week">Semana</option>
                  <option value="month">Mês</option>
                </select>
              </label>
            </div>
            <p>
              {format(start)}
              {start !== end && ' a ' + format(end)}
            </p>
          </div>

        }
        {(section === 'agenda' || section === 'pending') && <section className="grid gap-3" aria-label={sections[section]}>
          {section === 'pending'
            ? pending.length === 0 && <p className={card}>Nenhum agendamento aguardando confirmação.</p>
            : loading ? <p role="status">Carregando atendimentos…</p> : appointments.length === 0 && <p className={card}>Nenhum atendimento neste período.</p>}
          {(section === 'pending' ? pending : appointments)
            .map((row) => {
              const active = row.status === 'confirmed' || row.status === 'pending';
              const price = row.received_cents ?? row.price_cents;
              return (
                <article key={row.id} className={card}>
                  <div className="flex flex-wrap justify-between gap-2">
                    <div className="admin-appointment">
                      <time dateTime={row.day + 'T' + row.time}>{row.time} <span>· {format(row.day)}</span></time>
                    </div>
                    <span className="admin-status" data-status={row.status}>Status: {labels[row.status]}</span>
                  </div>
                  <dl className="admin-appointment-details">
                    <div><dt>Cliente</dt><dd>{row.name}</dd></div>
                    <div><dt>Serviço</dt><dd>{row.service}{row.eyebrow_price_cents ? ' + Sobrancelha' : ''}</dd></div>
                    <div><dt>Valor</dt><dd>{price != null ? money(price) : 'Não registrado'}</dd></div>
                    <div><dt>Número</dt><dd>{row.phone ? (isCompletePhone(row.phone) ? formatPhone(phoneDigits(row.phone)) : row.phone) : 'Não informado'}</dd></div>
                    <div><dt>Código da reserva</dt><dd>{row.booking_number != null ? bookingReference(row.booking_number) : 'Não registrado'}</dd></div>
                  </dl>
                  <div className="flex flex-wrap gap-2">
                    {row.phone && <a className={button} href={whatsapp('', row.phone)} target="_blank" rel="noreferrer">
                      Abrir conversa no WhatsApp
                    </a>}
                    {active && services.some(service => service.name === row.service) && (
                      <button
                        type="button"
                        className="admin-booking-action"
                        data-action="move"
                        disabled={busy}
                        onClick={() => setEditing(editing === row.id ? undefined : row.id)}
                      >
                        Remarcar
                      </button>
                    )}
                    {(row.status === 'pending'
                      ? [
                          ['confirmed', 'Confirmar reserva'],
                          ['completed', 'Concluir e registrar valor'],
                          ['cancelled', 'Desmarcar'],
                        ]
                      : row.status === 'confirmed'
                        ? [
                            ['completed', 'Concluir e registrar valor'],
                            ['no_show', 'Marcar falta'],
                            ['cancelled', 'Desmarcar'],
                          ]
                        : []
                    ).map(([status, label]) => (
                      <button
                        key={status}
                        className={status === 'completed' ? 'admin-primary' : 'admin-booking-action'}
                        data-action={status}
                        disabled={busy}
                        onClick={() => {
                          if (status === 'confirmed' || status === 'cancelled' || status === 'no_show' || status === 'completed') {
                            setConfirmation({ row, status });
                          } else {
                            void send({ action: 'status', id: row.id, status });
                          }
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {editing === row.id && (
                    <form className="grid gap-3" onSubmit={submit('move', { id: row.id })}>
                      <AdminScheduleFields key={row.id + ':' + revision} window={schedule} date={row.day}
                        service={row.service} busy={busy} label="Salvar remarcação" buttonClass={button} />
                    </form>
                  )}
                </article>
              );
            })}

        </section>}
        {section === 'create' &&
            <form className={card} onSubmit={submit('create')}>

              <label>
                Nome
                <CustomerNameInput />
              </label>
              <label>
                Telefone com DDD (opcional)
                <PhoneInput value={phone} onChange={setPhone} />
              </label>
              <label>
                Serviço
                <select name="service" required value={selectedCreateService?.name ?? ''} onChange={event => setCreateService(event.target.value)}>
                  {!selectedCreateService && <option value="" disabled>Escolha outro serviço</option>}
                  {services.filter(service => !service.requiresService).map(({ name }) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
                {selectedCreateService?.note && <span className="admin-muted">{selectedCreateService.note}</span>}
              </label>
              {eyebrowService && <label className="booking-add-service">
                <input type="checkbox" name="eyebrow" /> Incluir sobrancelha · {money(eyebrowService.price * 100)}
              </label>}
              <AdminScheduleFields key={day + ':' + createService + ':' + revision} window={schedule} date={day}
                service={selectedCreateService?.name ?? ''} busy={busy} label="Salvar atendimento" buttonClass="admin-primary" />
            </form>

        }
        {section === 'block' && <>
            <form className={card} onSubmit={submit('block')}>

              <BlockDateField key={day + ':' + revision} date={day} schedule={schedule} busy={busy} />
              <label>
                Motivo
                <input name="reason" maxLength={90} placeholder="Folga, feriado ou almoço" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label>
                  Início
                  <select className="admin-block-time" name="start" defaultValue="00:00" required>
                    {blockTimes.slice(0, -1).map(time => <option key={time}>{time}</option>)}
                  </select>
                </label>
                <label>
                  Fim
                  <select className="admin-block-time" name="end" defaultValue="24:00" required>
                    {blockTimes.slice(1).map(time => <option key={time}>{time}</option>)}
                  </select>
                </label>
              </div>
              <button className="admin-primary" disabled={busy}>
                Bloquear intervalo
              </button>
            </form>

          <h2 className="admin-subheading">Bloqueios do período</h2>
          {loading ? <p role="status">Carregando bloqueios…</p> : blocks.length === 0 ? <p className={card}>Nenhum bloqueio neste período.</p> : null}
          {blocks.map((group) => {
            const items = inView.filter((row) => row.block_group === group && row.status === 'blocked');
            const last = items[items.length - 1].time.split(':').map(Number);
            const minute = last[0] * 60 + last[1] + 30;
            const until =
              String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
            return (
              <div className={card} key={group}>
                <p>
                  {format(items[0].day)} · {items[0].time}–{until} · {items[0].name}
                </p>
                <button
                  className={button}
                  disabled={busy}
                  onClick={() => void send({ action: 'unblock', id: group })}
                >
                  Liberar bloqueio
                </button>
              </div>
            );
          })}

        </>}
        {section === 'finance' && (loading ? <p role="status">Carregando financeiro…</p> : <section className="grid gap-3" aria-label="Recebimentos">
          <div className="admin-finance-metrics">
            <div className="admin-finance-total"><p>Total registrado</p><strong>{money(total)}</strong><span>{recorded.length} {recorded.length === 1 ? 'atendimento com valor registrado' : 'atendimentos com valor registrado'}</span></div>
            <div className="admin-finance-total">
              <p>Inclusão de sobrancelha</p>
              <strong>{recorded.length ? percentage.format(withEyebrow / recorded.length) : '—'}</strong>
              <span>{recorded.length ? `${withEyebrow} de ${recorded.length} atendimentos com valor registrado` : 'Nenhum atendimento registrado no período.'}</span>
            </div>
          </div>
          {byService.size > 0 && <FinanceBreakdown entries={byService} total={total} />}
          <h2 className="admin-subheading">Recebimentos por atendimento</h2>
          {recorded.length === 0 && <p className={card}>Nenhum recebimento registrado neste período.</p>}
          {recorded.map((row) => <article key={row.id} className="admin-receipt"><div><strong>{row.service}{row.eyebrow_price_cents ? ' + Sobrancelha' : ''}</strong><p>{row.name} · {format(row.day)} · {row.time}</p></div><strong>{money(row.received_cents ?? 0)}</strong></article>)}
        </section>)}
        {section === 'profile' && <section className={card}>
          <h2 className="admin-subheading">Foto de perfil</h2>
          {draftPhoto ? (
            <ProfilePhotoCrop photo={draftPhoto} fallback={photo} busy={busy}
              onDiscard={() => setDraftPhoto(null)}
              onSave={async (jpeg) => {
                if (await send({ action: 'avatar', avatar: jpeg })) {
                  setDraftPhoto(null);
                  setFeedback('Foto de perfil salva.');
                }
              }} />
          ) : <>
            <span className="admin-avatar admin-avatar-large">{photo}</span>
            <ProfileCamera onPhoto={setDraftPhoto} />
            <label className="admin-photo-picker">
              <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) setDraftPhoto(file);
                }} />
              <span>Selecionar foto</span>
            </label>
            {avatar && <button className={button + ' justify-self-start'} type="button" disabled={busy}
              onClick={() => void send({ action: 'avatar', avatar: null })}>Remover foto</button>}
          </>}
        </section>}
        {section === 'profile' && <form className={card} onSubmit={submit('password')}>
          <h2 className="admin-subheading">Alterar senha</h2>
          <p className="admin-muted">Use pelo menos 8 caracteres, com uma letra, um número e um caractere especial. Depois de salvar, entre novamente com a nova senha.</p>
          <PasswordField label="Senha atual" name="currentPassword" current busy={busy} />
          <PasswordField label="Nova senha" name="password" busy={busy} />
          <PasswordField label="Confirmação da nova senha" name="confirmation" busy={busy} />
          <button type="submit" className="admin-primary justify-self-start" disabled={busy}>Salvar nova senha</button>
        </form>}
        <footer className="admin-footer"><PrivacyFooter /></footer>
      </div>
    </main>
  );
}

function Admin() {
  const { info, error } = useInfo();
  return info ? (
    <AdminPanel initialDay={info.today} services={info.services} schedule={info} />
  ) : (
    <AdminLogin checking error={error} />
  );
}

createRoot(document.getElementById('root')!).render(<Admin />);
