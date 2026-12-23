import { createRoot } from 'react-dom/client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useInfo } from './agenda-api';
import { PrivacyFooter, whatsapp } from './PrivacyLinks';
import './style.css';

type Row = {
  id: string;
  day: string;
  time: string;
  name: string;
  phone: string;
  service: string;
  status: keyof typeof labels;
  block_group: string | null;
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
const card = 'grid gap-3 rounded-xl border border-[#665541] bg-[#211c17] p-4';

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

function AdminPanel({ initialDay, services }: { initialDay: string; services: { name: string }[] }) {
  const [access, setAccess] = useState<'checking' | 'login' | 'ready'>('checking');
  const [day, setDay] = useState(initialDay);
  const [period, setPeriod] = useState<Period>('day');
  const { start, end } = range(day, period);
  const [rows, setRows] = useState<Row[]>([]);
  const [notice, setNotice] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string>();
  const [revision, setRevision] = useState(0);
  const latest = useRef<string | null | undefined>(undefined);
  const inView = rows.filter((row) => row.day >= start && row.day <= end);

  function report(reason: unknown) {
    if (reason instanceof AdminError && [401, 403].includes(reason.status)) {
      setAccess('login');
      setRows([]);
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
        const data = await api<{ rows: Row[]; latest: string | null }>(
          '?start=' + start + '&end=' + end,
          undefined,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (latest.current !== undefined && data.latest && data.latest !== latest.current) setNotice(true);
        latest.current = data.latest;
        setRows(data.rows);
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
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api('', data);
      if (data.action === 'login') setAccess('checking');
      else if (data.action === 'logout') {
        setRows([]);
        setAccess('login');
        latest.current = undefined;
        setNotice(false);
      } else {
        setEditing(undefined);
        setRevision((value) => value + 1);
      }
    } catch (reason) {
      report(reason);
    } finally {
      setBusy(false);
    }
  }

  function submit(action: string, extra: Record<string, unknown> = {}) {
    return (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      void send({ ...Object.fromEntries(new FormData(event.currentTarget)), action, ...extra });
    };
  }

  const blocks = [...new Set(inView.filter((row) => row.status === 'blocked').map((row) => row.block_group))];
  return (
    <main className="wrap grid gap-5 py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <a href="/" className="underline">
            ← Início
          </a>
          <h1 className="mt-2 text-4xl">Painel da barbearia</h1>
        </div>
        {access === 'ready' && (
          <button className={button} disabled={busy} onClick={() => void send({ action: 'logout' })}>
            Sair
          </button>
        )}
      </div>
      {error && !(access === 'login' && error === 'Entre para acessar o painel.') && (
        <p role="alert" className="text-[#ffd0b7]">
          {error}
        </p>
      )}
      {access === 'checking' && <p>Verificando sessão…</p>}
      {access === 'login' && (
        <form className={card + ' max-w-md'} onSubmit={submit('login')}>
          <h2>Entrar</h2>
          <label>
            E-mail
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>
            Senha
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <button className={button} disabled={busy}>
            Entrar no painel
          </button>
        </form>
      )}
      {access === 'ready' && (
        <>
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
          <div className={card}>
            <h2>{period === 'day' && day === initialDay ? 'Agenda de hoje' : 'Agendamentos'}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                Data de referência
                <input
                  type="date"
                  value={day}
                  onChange={(e) => {
                    if (e.target.value) setDay(e.target.value);
                  }}
                />
              </label>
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
          {inView
            .filter((row) => row.status !== 'blocked' && !row.block_group)
            .map((row) => {
              const active = row.status === 'confirmed' || row.status === 'pending';
              return (
                <article key={row.id} className={card}>
                  <div className="flex flex-wrap justify-between gap-2">
                    <strong>
                      {format(row.day)} · {row.time} · {row.name}
                    </strong>
                    <span>{labels[row.status]}</span>
                  </div>
                  <p>
                    {row.service} · {row.phone}
                  </p>
                  <p className="break-all text-xs">Código {row.id}</p>
                  <div className="flex flex-wrap gap-2">
                    <a className={button} href={whatsapp('', row.phone)} target="_blank" rel="noreferrer">
                      WhatsApp
                    </a>
                    {active && (
                      <button
                        type="button"
                        className={button}
                        onClick={() => setEditing(editing === row.id ? undefined : row.id)}
                      >
                        Remarcar
                      </button>
                    )}
                    {(row.status === 'pending'
                      ? [
                          ['confirmed', 'Confirmar'],
                          ['cancelled', 'Desmarcar'],
                        ]
                      : row.status === 'confirmed'
                        ? [
                            ['completed', 'Concluir'],
                            ['no_show', 'Marcar falta'],
                            ['cancelled', 'Desmarcar'],
                          ]
                        : []
                    ).map(([status, label]) => (
                      <button
                        key={status}
                        className={button}
                        disabled={busy}
                        onClick={() => void send({ action: 'status', id: row.id, status })}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {editing === row.id && (
                    <form className="grid gap-2 sm:grid-cols-3" onSubmit={submit('move', { id: row.id })}>
                      <label>
                        Nova data
                        <input type="date" name="day" defaultValue={row.day} required />
                      </label>
                      <label>
                        Novo horário
                        <input type="time" step={1800} name="time" defaultValue={row.time} required />
                      </label>
                      <button className={button} disabled={busy}>
                        Salvar remarcação
                      </button>
                    </form>
                  )}
                </article>
              );
            })}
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
          {!inView.some((row) => !row.block_group || row.status === 'blocked') && (
            <p>Nenhum agendamento ou bloqueio neste período.</p>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <form className={card} onSubmit={submit('create')}>
              <h2>Marcar atendimento</h2>
              <label>
                Nome
                <input name="name" required maxLength={90} />
              </label>
              <label>
                Telefone
                <input name="phone" type="tel" required maxLength={30} placeholder="Com DDD" />
              </label>
              <label>
                Serviço
                <select name="service" required>
                  {services.map(({ name }) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label>
                  Data
                  <input type="date" name="day" defaultValue={day} key={day} required />
                </label>
                <label>
                  Horário
                  <input type="time" step={1800} name="time" required />
                </label>
              </div>
              <p className="caption !text-[#ddc4a7]">
                O painel permite encaixes de 30 minutos fora do expediente.
              </p>
              <button className={button} disabled={busy}>
                Salvar atendimento
              </button>
            </form>
            <form className={card} onSubmit={submit('block')}>
              <h2>Bloquear agenda</h2>
              <label>
                Data do bloqueio
                <input name="day" type="date" defaultValue={day} key={day} required />
              </label>
              <label>
                Motivo
                <input name="reason" maxLength={90} placeholder="Folga, feriado ou almoço" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label>
                  Início
                  <input type="time" name="start" step={1800} defaultValue="00:00" required />
                </label>
                <label>
                  Fim
                  <select name="end" defaultValue="24:00">
                    {Array.from({ length: 48 }, (_, i) => i + 1).map((i) => {
                      const value = String(Math.floor(i / 2)).padStart(2, '0') + ':' + (i % 2 ? '30' : '00');
                      return <option key={value}>{value}</option>;
                    })}
                  </select>
                </label>
              </div>
              <button className={button} disabled={busy}>
                Bloquear intervalo
              </button>
            </form>
          </div>
        </>
      )}
      <footer>
        <PrivacyFooter />
      </footer>
    </main>
  );
}

function Admin() {
  const { info, error } = useInfo();
  return info ? (
    <AdminPanel initialDay={info.today} services={info.services} />
  ) : (
    <main className="wrap py-8">
      <p role="status">{error || 'Carregando painel…'}</p>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Admin />);
