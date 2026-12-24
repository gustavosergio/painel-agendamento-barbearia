import { createRoot } from 'react-dom/client';
import { AdminLogin } from './AdminLogin';
import { ProfileCamera } from './ProfileCamera';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useInfo } from './agenda-api';
import { PrivacyFooter, whatsapp } from './PrivacyLinks';
import './style.css';
import './admin-panel.css';

type Row = {
  id: string;
  day: string;
  time: string;
  name: string;
  phone: string;
  service: string;
  status: keyof typeof labels;
  block_group: string | null;
  received_cents: number | null;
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
const sections = { agenda: 'Agendamentos', create: 'Marcar horário', finance: 'Financeiro', block: 'Bloquear agenda', profile: 'Perfil' };
type Section = keyof typeof sections;
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const money = (cents: number) => currency.format(cents / 100);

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

async function drawAvatar(file: File, canvas: HTMLCanvasElement) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw new Error('Escolha uma imagem JPG, PNG ou WebP de até 10 MB.');
  }
  const image = await createImageBitmap(file);
  try {
    const size = Math.min(image.width, image.height);
    canvas.width = canvas.height = 256;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Não foi possível preparar a foto.');
    context.fillStyle = '#211c17';
    context.fillRect(0, 0, 256, 256);
    context.drawImage(image, (image.width - size) / 2, (image.height - size) / 2, size, size, 0, 0, 256, 256);
  } finally {
    image.close();
  }
}

function ProfilePhotoPreview({ photo }: { photo: File | HTMLCanvasElement }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [readyPhoto, setReadyPhoto] = useState<File | HTMLCanvasElement | null>(null);
  useEffect(() => {
    let cancelled = false;
    async function renderPreview() {
      const preview = photo instanceof File ? document.createElement('canvas') : photo;
      if (photo instanceof File) await drawAvatar(photo, preview);
      if (cancelled || !canvas.current) return;
      const context = canvas.current.getContext('2d');
      if (!context) return;
      context.drawImage(preview, 0, 0);
      setReadyPhoto(photo);
    }
    void renderPreview().catch(() => {
      // O formulário informa o erro de formato ao tentar salvar.
    });
    return () => { cancelled = true; };
  }, [photo]);
  return <canvas ref={canvas} width={256} height={256} role="img" aria-label="Prévia da foto de perfil"
    hidden={readyPhoto !== photo} className="absolute inset-0 h-full w-full" />;
}

function AdminPanel({ initialDay, services }: { initialDay: string; services: { name: string }[] }) {
  const [access, setAccess] = useState<'checking' | 'login' | 'ready'>('checking');
  const [section, setSection] = useState<Section>('agenda');
  const [avatar, setAvatar] = useState<string | null>(null);
  const [cameraPhoto, setCameraPhoto] = useState<HTMLCanvasElement | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [username, setUsername] = useState('');
  const [feedback, setFeedback] = useState('');
  const [loadedRange, setLoadedRange] = useState('');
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
      setAvatar(null);
      setCameraPhoto(null);
      setPhotoFile(null);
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
        const data = await api<{ rows: Row[]; latest: string | null; hasAvatar?: boolean; username?: string }>(
          '?start=' + start + '&end=' + end + (access === 'checking' ? '&profile=1' : ''),
          undefined,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (latest.current !== undefined && data.latest && data.latest !== latest.current) setNotice(true);
        latest.current = data.latest;
        setRows(data.rows);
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
      else if (data.action === 'logout') {
        setRows([]);
        setAvatar(null);
        setCameraPhoto(null);
        setPhotoFile(null);
        setUsername('');
        setLoadedRange('');
        setAccess('login');
        latest.current = undefined;
        setNotice(false);
        setSection('agenda');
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
      void send({ ...Object.fromEntries(new FormData(form)), action, ...extra }).then((saved) => {
        if (saved && (action === 'create' || action === 'block')) {
          form.reset();
          setFeedback(action === 'create' ? 'Atendimento salvo.' : 'Bloqueio registrado.');
        }
      });
    };
  }

  const blocks = [...new Set(inView.filter((row) => row.status === 'blocked').map((row) => row.block_group))];
  if (access !== 'ready') {
    return <AdminLogin checking={access === 'checking'} busy={busy} error={error === 'Entre para acessar o painel.' ? undefined : error} onSubmit={submit('login')} />;
  }

  const appointments = inView.filter((row) => !row.block_group && row.status !== 'blocked');
  const recorded = appointments.filter((row) => row.status === 'completed' && row.received_cents !== null);
  const total = recorded.reduce((sum, row) => sum + (row.received_cents ?? 0), 0);
  const byService = new Map<string, { count: number; cents: number }>();
  for (const row of recorded) {
    const entry = byService.get(row.service) ?? { count: 0, cents: 0 };
    entry.count += 1;
    entry.cents += row.received_cents ?? 0;
    byService.set(row.service, entry);
  }
  const loading = loadedRange !== start + end;
  const photo = avatar ? <img src={avatar} alt="Foto de perfil" /> : <span aria-hidden="true">{username[0]?.toUpperCase() || '—'}</span>;
  const draftPhoto = cameraPhoto ?? photoFile;

  return (
    <main className="admin-dashboard">
      <aside className="admin-sidebar">
        <div className="admin-brand"><span className="admin-avatar">{photo}</span><div><strong>{username || 'Perfil'}</strong><p>Painel da barbearia</p></div></div>
        <nav aria-label="Seções do painel">
          {(Object.keys(sections) as Section[]).map((key) => (
            <button key={key} type="button" aria-current={section === key ? 'page' : undefined}
              onClick={() => {
                setSection(key);
                setFeedback('');
                setEditing(undefined);
                if (key !== 'profile') {
                  setCameraPhoto(null);
                  setPhotoFile(null);
                }
              }}>{sections[key]}</button>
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

        }
        {section === 'agenda' && <section className="grid gap-3" aria-label="Atendimentos">
          {loading ? <p role="status">Carregando atendimentos…</p> : appointments.length === 0 ? <p className={card}>Nenhum atendimento neste período.</p> : null}
          {appointments
            .map((row) => {
              const active = row.status === 'confirmed' || row.status === 'pending';
              return (
                <article key={row.id} className={card}>
                  <div className="flex flex-wrap justify-between gap-2">
                    <div className="admin-appointment">
                      <time>{row.time}</time>
                      <div><strong>{row.name}</strong><p>{row.service}{period !== 'day' && ' · ' + format(row.day)}</p></div>
                    </div>
                    <span className="admin-status" data-status={row.status}>{labels[row.status]}</span>
                  </div>
                  {row.phone && <p className="admin-muted">+{row.phone}</p>}
                  {row.status === 'pending' && <details className="admin-muted"><summary>Código da reserva</summary><p className="break-all">{row.id}</p></details>}
                  <div className="flex flex-wrap gap-2">
                    {row.phone && <a className={button} href={whatsapp('', row.phone)} target="_blank" rel="noreferrer">
                      WhatsApp
                    </a>}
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
                          ['confirmed', 'Confirmar reserva'],
                          ...(row.day <= initialDay ? [['completed', 'Concluir e registrar valor']] : []),
                          ['cancelled', 'Desmarcar'],
                        ]
                      : row.status === 'confirmed'
                        ? [
                            ...(row.day <= initialDay ? [['completed', 'Concluir e registrar valor']] : []),
                            ['no_show', 'Marcar falta'],
                            ['cancelled', 'Desmarcar'],
                          ]
                        : []
                    ).map(([status, label]) => (
                      <button
                        key={status}
                        className={status === 'completed' ? 'admin-primary' : button}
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

        </section>}
        {section === 'create' &&
            <form className={card} onSubmit={submit('create')}>

              <label>
                Nome
                <input name="name" required maxLength={90} />
              </label>
              <label>
                Telefone (opcional)
                <input name="phone" type="tel" maxLength={30} placeholder="Com DDD" />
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
              <button className="admin-primary" disabled={busy}>
                Salvar atendimento
              </button>
            </form>

        }
        {section === 'block' && <>
            <form className={card} onSubmit={submit('block')}>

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
          <div className="admin-finance-total"><p>Total registrado</p><strong>{money(total)}</strong><span>{recorded.length} {recorded.length === 1 ? 'atendimento com valor registrado' : 'atendimentos com valor registrado'}</span></div>
          {byService.size > 0 && <>
            <h2 className="admin-subheading">Totais por serviço</h2>
            {[...byService].map(([service, entry]) => (
              <div key={service} className="admin-receipt">
                <div><strong>{service}</strong><p>{entry.count} {entry.count === 1 ? 'atendimento' : 'atendimentos'}</p></div>
                <strong>{money(entry.cents)}</strong>
              </div>
            ))}
          </>}
          <h2 className="admin-subheading">Recebimentos por atendimento</h2>
          {recorded.length === 0 && <p className={card}>Nenhum recebimento registrado neste período.</p>}
          {recorded.map((row) => <article key={row.id} className="admin-receipt"><div><strong>{row.service}</strong><p>{row.name} · {format(row.day)} · {row.time}</p></div><strong>{money(row.received_cents ?? 0)}</strong></article>)}
        </section>)}
        {section === 'profile' && <section className={card}>
          <h2 className="admin-subheading">Foto de perfil</h2>
          <span className="admin-avatar admin-avatar-large relative">
            {photo}
            {draftPhoto && <ProfilePhotoPreview photo={draftPhoto} />}
          </span>
          <ProfileCamera onPhoto={(capture) => {
            setPhotoFile(null);
            setCameraPhoto(capture);
          }} />
          {cameraPhoto && <div className="grid gap-2">
            <p role="status">Foto capturada. Salve para usá-la no perfil.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="admin-primary" disabled={busy} onClick={async () => {
                if (await send({ action: 'avatar', avatar: cameraPhoto.toDataURL('image/jpeg', 0.85) })) {
                  setCameraPhoto(null);
                  setFeedback('Foto de perfil salva.');
                }
              }}>Salvar foto da câmera</button>
              <button type="button" className={button} onClick={() => setCameraPhoto(null)}>Descartar foto</button>
            </div>
          </div>}
          <form className="grid gap-3" onSubmit={async (event) => {
            event.preventDefault();
            if (!photoFile) return;
            try {
              const canvas = document.createElement('canvas');
              await drawAvatar(photoFile, canvas);
              const avatar = canvas.toDataURL('image/jpeg', 0.85);
              if (await send({ action: 'avatar', avatar })) {
                setPhotoFile(null);
                setCameraPhoto(null);
                setFeedback('Foto de perfil salva.');
              }
            } catch (reason) { report(reason); }
          }}>
            {photoFile ? (
              <p className="admin-muted break-all" role="status">{photoFile.name}</p>
            ) : (
              <label>Escolher foto<input type="file" accept="image/jpeg,image/png,image/webp"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) {
                    setCameraPhoto(null);
                    setPhotoFile(file);
                  }
                }} /></label>
            )}
            <div className="flex flex-wrap gap-2">
              {photoFile && <>
                <button className="admin-primary" disabled={busy}>Salvar foto</button>
                <button className={button} type="button" disabled={busy} onClick={() => setPhotoFile(null)}>Limpar seleção</button>
              </>}
              {avatar && <button className={button} type="button" disabled={busy} onClick={() => void send({ action: 'avatar', avatar: null })}>Remover foto</button>}
            </div>
          </form>
        </section>}
        <footer className="admin-footer"><PrivacyFooter /></footer>
      </div>
    </main>
  );
}

function Admin() {
  const { info, error } = useInfo();
  return info ? (
    <AdminPanel initialDay={info.today} services={info.services} />
  ) : (
    <AdminLogin checking error={error} />
  );
}

createRoot(document.getElementById('root')!).render(<Admin />);
