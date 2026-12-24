import { bookingReference } from './booking-reference';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AgendaError, book, errorMessage, getSlots, money, serviceDuration, useInfo, type Receipt, type Service } from './agenda-api';
import { InstagramButton, WhatsAppButton } from './SocialLinks';
import { BookingCalendar, isClosedDate, openDate } from './BookingCalendar';
import { PrivacyFooter, whatsapp } from './PrivacyLinks';
import { isCompletePhone, PhoneInput } from './PhoneInput';
import { CustomerNameInput } from './CustomerNameInput';

const dateLabel = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' });
const shopMap = 'https://www.google.com/maps/search/?api=1&query=TFBarber+Truck+Recife+Rua+Belmiro+Correia+42';
function EyebrowSummary({ eyebrowPrice, price }: { eyebrowPrice: number; price: number }) {
  return <div className="caption">
    <p>Sobrancelha · {money.format(eyebrowPrice)}</p>
    <p><strong>Total estimado: {money.format(price + eyebrowPrice)}</strong></p>
  </div>;
}

function Confirmation({ receipt, service }: { receipt: Receipt; service?: Service }) {
  const reference = bookingReference(receipt.code);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <section className="grid gap-5">
      <h2 tabIndex={-1} ref={heading}>Aguardando confirmação</h2>
      <div className="receipt">
        <p><strong>{receipt.service} · {money.format(receipt.price)}</strong></p>
        <p>{dateLabel.format(new Date(receipt.day + 'T12:00:00Z'))} às {receipt.time}</p>
        {service && <p className="caption">Duração {serviceDuration(service.duration)}</p>}
        <p className="caption">{receipt.name}</p>
        <p>Código da reserva <strong>{reference}</strong></p>
        {receipt.eyebrowPrice != null && <EyebrowSummary eyebrowPrice={receipt.eyebrowPrice} price={receipt.price} />}
      </div>
      <p>Envie a mensagem pelo WhatsApp para o Jonas confirmar seu horário.</p>
      <a className="booking-submit rounded-lg text-center font-bold" target="_blank" rel="noreferrer" href={whatsapp(
        'Olá! Quero confirmar meu agendamento na TF Barber Truck.\nNome: ' + receipt.name + '\nServiço: ' + receipt.service +
        '\nData: ' + dateLabel.format(new Date(receipt.day + 'T12:00:00Z')) + '\nHorário: ' + receipt.time + '\nCódigo: ' + reference +
        (receipt.eyebrowPrice != null ? '\nServiço adicional: Sobrancelha' : '')
      )}>Enviar confirmação pelo WhatsApp</a>
      <a href={whatsapp('Olá! Preciso cancelar ou remarcar a reserva ' + reference +
        '. Nome: ' + receipt.name + '. Data: ' + dateLabel.format(new Date(receipt.day + 'T12:00:00Z')) +
        ' às ' + receipt.time + '.')} target="_blank" rel="noreferrer">Cancelar ou remarcar pelo WhatsApp</a>
      <a href="/agendar">Voltar para a agenda</a>
    </section>
  );
}

function BookingForm({ today, lastDay, closedDates, services }: { today: string; lastDay: string; closedDates: string[]; services: Service[] }) {
  const [day, setDay] = useState(() => openDate(today, today, lastDay, closedDates) ?? today);
  const [times, setTimes] = useState<string[]>();
  const [selectedTime, setSelectedTime] = useState('');
  const [availabilityError, setAvailabilityError] = useState('');
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<Receipt>();
  const [submitting, setSubmitting] = useState(false);
  const [revision, setRevision] = useState(0);
  const params = new URLSearchParams(location.search);
  const suggestedService = params.get('servico');
  const [service, setService] = useState(suggestedService || services[0]?.name || '');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const selectedService = services.find(item => item.name === service && !item.requiresService);
  const viaWhatsApp = selectedService?.channel === 'whatsapp';
  const [eyebrowSelected, setEyebrowSelected] = useState(
    params.get('sobrancelha') === '1' || params.get('extra') === 'sobrancelha' || suggestedService === 'Sobrancelha'
  );
  const eyebrowService = services.find(item => item.requiresService);
  const eyebrow = eyebrowSelected ? eyebrowService : undefined;
  const price = selectedService?.price;
  const date = new Date(day + 'T12:00:00Z');
  const past = !!day && day < today;
  const closed = isClosedDate(day, closedDates);
  const canSubmit = !viaWhatsApp && !!selectedTime && !!name.trim() && isCompletePhone(phone) && price !== undefined && !submitting;
  const emptyMessage = past ? 'Escolha a data de hoje ou uma data futura. ' : closed
    ? 'A barbearia está fechada nesta data. ' : day === today ? 'Não há mais horários livres para hoje. '
    : 'Todos os horários desta data estão ocupados. ';

  useEffect(() => {
    if (!day || past || closed || !selectedService || viaWhatsApp) return;
    const controller = new AbortController();
    getSlots(day, service, controller.signal).then(result => {
      if (!controller.signal.aborted) setTimes(result);
    }).catch(reason => {
      if (!controller.signal.aborted) setAvailabilityError(errorMessage(reason));
    });
    return () => controller.abort();
  }, [day, service, selectedService, past, closed, revision, viaWhatsApp]);

  function clearAvailability() {
    setTimes(undefined);
    setSelectedTime('');
    setAvailabilityError('');
  }

  function changeDay(next: string) {
    if (next === day || next < today || next > lastDay || isClosedDate(next, closedDates) || submitting) return;
    clearAvailability();
    setDay(next);
  }

  function nextDay() {
    const next = new Date(day + 'T12:00:00Z');
    next.setUTCDate(next.getUTCDate() + 1);
    const nextOpen = openDate(next.toISOString().slice(0, 10), today, lastDay, closedDates);
    if (nextOpen) changeDay(nextOpen);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError('');
    try {
      setReceipt(await book({
        day, time: selectedTime, name, phone, service, eyebrow: Boolean(eyebrow)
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

  if (receipt) return <Confirmation receipt={receipt} service={selectedService} />;

  return (
    <form className="grid gap-4 sm:gap-5" onSubmit={submit}>
      <div className="card-header"><h2>Agende seu horário</h2><p className="caption">Escolha um serviço e reserve em poucos passos.</p></div>
      <div className="grid items-start gap-3 min-[461px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-2">
          <label>Serviço
            <select name="service" value={selectedService?.name ?? ''} onChange={event => {
              clearAvailability();
              setService(event.target.value);
            }} disabled={submitting}>
              {!selectedService && <option value="" disabled>Escolha outro serviço</option>}
              {services.filter(item => !item.requiresService).map(({ name, price, channel }) => <option key={name} value={name}>{name} · {money.format(price)}{channel === 'whatsapp' ? ' · WhatsApp' : ''}</option>)}
            </select>
          </label>
          {eyebrowService && <label className="booking-add-service">
            <input type="checkbox" checked={eyebrowSelected} disabled={submitting}
              onChange={event => setEyebrowSelected(event.target.checked)} />
            Incluir {eyebrowService.name.toLowerCase()} · {money.format(eyebrowService.price)}
          </label>}
          {selectedService?.note && <span className="caption">{selectedService.note}</span>}
          {selectedService && <span className="caption">Duração {serviceDuration(selectedService.duration)}</span>}
          {!selectedService && service && <span className="caption">{service === eyebrowService?.name
            ? 'Escolha outro serviço para agendar a sobrancelha junto.'
            : 'O serviço do link está indisponível. Escolha uma das opções.'}</span>}
        </div>
        {!viaWhatsApp && <BookingCalendar day={day} today={today} lastDay={lastDay} closedDates={closedDates} disabled={submitting} onChange={changeDay} />}
      </div>
      {viaWhatsApp ? <div className="receipt grid gap-3">
        <p>Agende o Platinado pelo WhatsApp da barbearia.</p>
        {eyebrow && price !== undefined && <EyebrowSummary eyebrowPrice={eyebrow.price} price={price} />}
        <a className="booking-submit rounded-lg text-center font-bold"
          href={whatsapp('Olá! Quero agendar Platinado' + (eyebrow ? ' + Sobrancelha' : '') + '.')}
          target="_blank" rel="noreferrer">Agendar pelo WhatsApp</a>
      </div> : <>
      <div>
        <div className="slots-heading flex flex-wrap justify-between gap-x-3 gap-y-1">
          <strong>Horários disponíveis</strong>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-[7px] min-[901px]:grid-cols-6" role="group" aria-label="Horários disponíveis" aria-live="polite">
          {times?.map(time => (
            <button className="slot" type="button" key={time} aria-pressed={time === selectedTime} onClick={() => setSelectedTime(time)} disabled={submitting}>{time}</button>
          ))}
          {!times?.length && (
            <p className="caption col-span-full">
              {availabilityError || (!selectedService ? 'Escolha um serviço.' : past || closed || times ? emptyMessage : 'Buscando horários…')}
              {day < lastDay && (closed || times?.length === 0) && <button className="next-day" type="button" onClick={nextDay}>Ver próximo dia →</button>}
            </p>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label>Nome<CustomerNameInput value={name} onChange={setName} disabled={submitting} /></label>
        <label>Telefone com DDD<PhoneInput required value={phone} onChange={setPhone} disabled={submitting} /></label>
      </div>
      {(selectedTime || eyebrow) && price !== undefined && (
        <div className="receipt" aria-live="polite">
          <p><strong>{service} · {money.format(price)}</strong></p>
          {selectedTime && <p className="caption">{dateLabel.format(date)} às {selectedTime}</p>}
          {eyebrow && <EyebrowSummary eyebrowPrice={eyebrow.price} price={price} />}
          {selectedTime && !canSubmit && !submitting && <p className="caption">Preencha seu nome e telefone com DDD para confirmar.</p>}
        </div>
      )}
      <button className="booking-submit" type="submit" disabled={!canSubmit}>
        {submitting ? 'Enviando…' : 'Solicitar agendamento'}
      </button>
      {/* TODO: validar com o barbeiro tolerância de atraso, prazos de cancelamento e consequências de falta. */}
      <p className="caption">Para cancelar ou remarcar, informe o código da reserva pelo <a className="underline" href={whatsapp('Olá! Preciso alterar meu agendamento.')} target="_blank" rel="noreferrer">WhatsApp</a>. Se for se atrasar, avise a equipe assim que possível. <a className="underline" href="/privacidade">Privacidade</a></p>
      </>}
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
            <img className="brand-logo" src="/logo-tf.png" alt="Logo da TF Barber Truck" width={1080} height={1080} fetchPriority="high" />
            <div className="identity-copy">
              <p className="location">ROSARINHO, RECIFE</p>
              <h1>Seu próximo <em>corte.</em></h1>
            </div>
          </div>
          <dl className="shop-details">
            <div>
              <dt>Onde estamos</dt>
              <dd>
                Terraço Rosarinho | Posto Formula<br />
                <a className="underline" href={shopMap} target="_blank" rel="noopener noreferrer">
                  Rua Belmiro Correia, 42 <span aria-hidden="true">↗</span>
                </a>
              </dd>
            </div>
            <div>
              <dt>Horário de atendimento</dt>
              <dd>
                <ul className="grid gap-2">
                  <li>Segunda a sexta <strong className="block text-[#efc587]">10h às 19h</strong><small>Último horário às 18h30</small></li>
                  <li>Sábado <strong className="block text-[#efc587]">9h às 16h</strong></li>
                  <li className="text-[#c4b6a5]">Domingo fechado</li>
                </ul>
              </dd>
            </div>
          </dl>
        </section>
        <section className="booking" aria-label="Agendamento">
          {info ? <BookingForm today={info.today} lastDay={info.lastDay} closedDates={info.closedDates} services={info.services} /> : error
            ? <div className="grid gap-5"><h2>Não foi possível abrir a agenda</h2><p role="alert">{error}</p><a href="/agendar">Tentar novamente</a></div>
            : <div role="status" aria-label="Preparando agenda" className="site-skeleton site-skeleton-agenda" />}
        </section>
      </main>
      <footer className="wrap footer">
        <PrivacyFooter />
        <div className="footer-actions">
          <a href={shopMap} target="_blank" rel="noopener noreferrer">Como chegar <span aria-hidden="true">↗</span></a>
          <InstagramButton />
        </div>
      </footer>
      <WhatsAppButton />
    </>
  );
}
