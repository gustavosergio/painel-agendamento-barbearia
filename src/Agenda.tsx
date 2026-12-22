import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AgendaError, book, errorMessage, getSlots, money, useInfo, type Receipt, type Service } from './agenda-api';

const dateLabel = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' });

function Confirmation({ receipt }: { receipt: Receipt }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <section className="grid gap-5">
      <h2 tabIndex={-1} ref={heading}>Agendamento confirmado</h2>
      <div className="receipt">
        <p><strong>{receipt.service} · {money.format(receipt.price)}</strong></p>
        <p>{dateLabel.format(new Date(receipt.day + 'T12:00:00Z'))} às {receipt.time}</p>
        <p className="caption">{receipt.name}</p>
      </div>
      <p className="caption">Guarde a data e o horário do seu atendimento.</p>
      <a href="/agendar">Voltar para a agenda</a>
    </section>
  );
}

function BookingForm({ today, services }: { today: string; services: Service[] }) {
  const [day, setDay] = useState(today);
  const [times, setTimes] = useState<string[]>();
  const [selectedTime, setSelectedTime] = useState('');
  const [availabilityError, setAvailabilityError] = useState('');
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<Receipt>();
  const [submitting, setSubmitting] = useState(false);
  const [revision, setRevision] = useState(0);
  const suggestedService = new URLSearchParams(location.search).get('servico');
  const initialService = services.find(item => item.name === suggestedService)?.name;

  useEffect(() => {
    if (!day) return;
    const controller = new AbortController();
    getSlots(day, controller.signal).then(result => {
      if (!controller.signal.aborted) setTimes(result);
    }).catch(reason => {
      if (!controller.signal.aborted) setAvailabilityError(errorMessage(reason));
    });
    return () => controller.abort();
  }, [day, revision]);

  function clearAvailability() {
    setTimes(undefined);
    setSelectedTime('');
    setAvailabilityError('');
  }

  function changeDay(next: string) {
    if (next === day || submitting) return;
    clearAvailability();
    setDay(next);
  }

  function nextDay() {
    const next = new Date(day + 'T12:00:00Z');
    next.setUTCDate(next.getUTCDate() + 1);
    changeDay(next.toISOString().slice(0, 10));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTime || submitting) return;
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setError('');
    try {
      setReceipt(await book({
        day, time: selectedTime, name: String(form.get('name') ?? ''),
        phone: String(form.get('phone') ?? ''), service: String(form.get('service') ?? '')
      }));
    } catch (reason) {
      if (reason instanceof AgendaError && reason.status === 409) {
        clearAvailability();
        setRevision(value => value + 1);
      }
      setError(errorMessage(reason));
    } finally {
      setSubmitting(false);
    }
  }

  if (receipt) return <Confirmation receipt={receipt} />;

  return (
    <form className="grid gap-4 sm:gap-5" onSubmit={submit}>
      <div className="card-header"><h2>Agende seu horário</h2><p className="caption">Escolha um serviço e reserve em poucos passos.</p></div>
      <div className="grid gap-3 min-[461px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <label>Serviço
          <select name="service" defaultValue={initialService} disabled={submitting}>
            {services.map(({ name, price }) => <option key={name} value={name}>{name} · {money.format(price)}</option>)}
          </select>
        </label>
        <label>Data
          <input type="date" name="day" required min={today} value={day} onChange={event => changeDay(event.target.value)} disabled={submitting} />
        </label>
      </div>
      <div>
        <div className="slots-heading flex flex-wrap justify-between gap-x-3 gap-y-1">
          <strong>Horários disponíveis</strong><span className="caption">30 min por atendimento</span>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-[7px] min-[901px]:grid-cols-6" role="group" aria-label="Horários disponíveis" aria-live="polite">
          {times?.map(time => (
            <button className="slot" type="button" key={time} aria-pressed={time === selectedTime} onClick={() => setSelectedTime(time)} disabled={submitting}>{time}</button>
          ))}
          {!times?.length && (
            <p className="caption col-span-full">
              {availabilityError || (!day ? 'Escolha uma data.' : !times ? 'Buscando horários…' : 'Sem horários nesta data. ')}
              {times?.length === 0 && <button className="next-day" type="button" onClick={nextDay}>Ver próximo dia →</button>}
            </p>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label>Nome<input name="name" required maxLength={90} autoComplete="name" disabled={submitting} /></label>
        <label>Telefone<input name="phone" required maxLength={30} type="tel" autoComplete="tel" placeholder="(81) 99999-9999" disabled={submitting} /></label>
      </div>
      <button className="booking-submit" type="submit" disabled={!selectedTime || submitting}>
        {submitting ? 'Confirmando…' : 'Confirmar agendamento'}
      </button>
      {error && <p className="status error" role="alert">{error}</p>}
    </form>
  );
}

export function Agenda() {
  const { info, error } = useInfo();
  return (
    <>
      <header className="top wrap">
        <a className="wordmark" href="/">TF BARBER <strong>TRUCK</strong></a>
        <a className="instagram" href="/">Voltar ao início</a>
      </header>
      <main className="wrap layout">
        <section className="identity" aria-label="TF Barber Truck">
          <div className="identity-main">
            <img className="brand-logo" src="/logo-tf.png" alt="Logo da TF Barber Truck" width={1080} height={1080} />
            <div className="identity-copy">
              <p className="location">ROSARINHO, RECIFE</p>
              <h1>Seu próximo <em>corte.</em></h1>
            </div>
          </div>
          <dl className="shop-details">
            <div><dt>Onde estamos</dt><dd>Terraço Rosarinho</dd></div>
            <div><dt>Expediente</dt><dd>Seg–sex, 10h–19h<br />Sáb, 9h–16h</dd></div>
          </dl>
        </section>
        <section className="booking" aria-label="Agendamento">
          {info ? <BookingForm today={info.today} services={info.services} /> : error
            ? <div className="grid gap-5"><h2>Não foi possível abrir a agenda</h2><p role="alert">{error}</p><a href="/agendar">Tentar novamente</a></div>
            : <p role="status">Carregando agenda…</p>}
        </section>
      </main>
      <footer className="wrap footer">
        <span>TF Barber Truck</span>
        <a href="https://www.google.com/maps/search/?api=1&amp;query=TF+Barber+Truck+Terra%C3%A7o+Rosarinho+Recife" target="_blank" rel="noopener noreferrer">Como chegar <span aria-hidden="true">↗</span></a>
      </footer>
    </>
  );
}
