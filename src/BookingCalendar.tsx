import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import './booking-calendar.css';

const dayLabel = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'UTC' });
const shortDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' });
const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const keyOffsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

function fromISO(day: string) { return new Date(day + 'T12:00:00Z'); }
function toISO(date: Date) { return date.toISOString().slice(0, 10); }

export function isClosedDate(day: string, closedDates: string[]) {
  return fromISO(day).getUTCDay() === 0 || closedDates.includes(day);
}

export function openDate(start: string, min: string, max: string, closedDates: string[], direction = 1) {
  const date = fromISO(start);
  while (toISO(date) >= min && toISO(date) <= max) {
    const day = toISO(date);
    if (!isClosedDate(day, closedDates)) return day;
    date.setUTCDate(date.getUTCDate() + direction);
  }
}

type Props = { day: string; today: string; lastDay: string; closedDates: string[]; disabled: boolean; onChange: (date: string) => void };

export function BookingCalendar({ day, today, lastDay, closedDates, disabled, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [focusedDay, setFocusedDay] = useState(day);
  const trigger = useRef<HTMLButtonElement>(null);
  const markedDay = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);
  const focusedDate = fromISO(focusedDay);
  const year = focusedDate.getUTCFullYear();
  const month = focusedDate.getUTCMonth();
  const first = new Date(Date.UTC(year, month, 1));
  const monthStart = toISO(first);
  const monthEnd = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

  useEffect(() => {
    if (!open || !moveFocus.current) return;
    markedDay.current?.focus();
    moveFocus.current = false;
  }, [open, focusedDay]);

  function clamp(value: string) {
    return value < today ? today : value > lastDay ? lastDay : value;
  }

  function toggleCalendar() {
    if (open) setOpen(false);
    else {
      moveFocus.current = true;
      setFocusedDay(day);
      setOpen(true);
    }
  }

  function closeCalendar() {
    setOpen(false);
    trigger.current?.focus();
  }

  function navigateMonth(offset: number) {
    const destination = new Date(Date.UTC(year, month + offset, 1));
    const next = openDate(clamp(toISO(destination)), today, lastDay, closedDates);
    if (next) setFocusedDay(next);
  }

  function navigateDay(event: KeyboardEvent<HTMLButtonElement>, value: string) {
    const date = fromISO(value);
    const offset = event.key === 'Home' ? -date.getUTCDay()
      : event.key === 'End' ? 6 - date.getUTCDay() : keyOffsets[event.key as keyof typeof keyOffsets];
    if (offset === undefined) return;
    event.preventDefault();
    date.setUTCDate(date.getUTCDate() + offset);
    const next = openDate(toISO(date), today, lastDay, closedDates, offset < 0 ? -1 : 1);
    if (!next || next === focusedDay) return;
    moveFocus.current = true;
    setFocusedDay(next);
  }

  return (
    <>
      <div className="calendar-field">
        <span id="booking-date-label">Data</span>
        <button
          ref={trigger} id="booking-date-trigger" type="button" className="calendar-trigger"
          aria-labelledby="booking-date-label booking-date-value"
          aria-expanded={open} aria-controls="booking-calendar" disabled={disabled}
          onClick={toggleCalendar}
        >
          <span id="booking-date-value">{shortDate.format(fromISO(day))}</span>
          <span className="calendar-trigger-icon" aria-hidden="true" />
        </button>
      </div>
      {open && (
        <section
          id="booking-calendar" className="booking-calendar col-span-full" aria-label="Escolher data"
          onKeyDown={event => {
            if (event.key === 'Escape') { event.preventDefault(); closeCalendar(); }
          }}
        >
          <div className="calendar-heading">
            <button type="button" aria-label="Mês anterior" disabled={monthStart <= today.slice(0, 7) + '-01'} onClick={() => navigateMonth(-1)}>‹</button>
            <p aria-live="polite">{monthLabel.format(first)}</p>
            <button type="button" aria-label="Próximo mês" disabled={monthStart >= lastDay.slice(0, 7) + '-01'} onClick={() => navigateMonth(1)}>›</button>
          </div>
          <div className="calendar-grid">
            {weekdays.map(label => <span className="calendar-weekday" key={label} aria-hidden="true">{label}</span>)}
            {Array.from({ length: first.getUTCDay() }, (_, index) => <span key={'gap-' + index} aria-hidden="true" />)}
            {Array.from({ length: monthEnd }, (_, index) => {
              const number = index + 1;
              const value = toISO(new Date(Date.UTC(year, month, number)));
              return (
                <button
                  key={value} className="calendar-day" type="button"
                  ref={focusedDay === value ? markedDay : undefined}
                  tabIndex={focusedDay === value ? 0 : -1}
                  disabled={value < today || value > lastDay || isClosedDate(value, closedDates) || disabled}
                  aria-label={dayLabel.format(fromISO(value))}
                  aria-pressed={value === day} aria-current={value === today ? 'date' : undefined}
                  onKeyDown={event => navigateDay(event, value)}
                  onClick={() => { onChange(value); closeCalendar(); }}
                >{number}</button>
              );
            })}
          </div>
          <p className="calendar-caption">Reservas até {shortDate.format(fromISO(lastDay))}</p>
        </section>
      )}
    </>
  );
}
