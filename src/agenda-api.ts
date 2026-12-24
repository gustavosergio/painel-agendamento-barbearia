import { useEffect, useState } from 'react';

export type Service = { name: string; price: number; duration: number; note?: string; channel?: 'whatsapp'; requiresService?: boolean };
type Info = { services: Service[]; today: string; lastDay: string; closedDates: string[] };
export type BookingInput = { day: string; time: string; name: string; phone: string; service: string; eyebrow?: boolean };
export type Receipt = Omit<BookingInput, 'phone' | 'eyebrow'> & { price: number; eyebrowPrice: number | null; code: string };

export const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const serviceDuration = (minutes: number) => minutes === 90 ? 'aprox. 1h30' : 'aprox. ' + minutes + ' min';

export class AgendaError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch('/api/' + path, { ...options, cache: 'no-store' });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new AgendaError(body?.error || 'Não foi possível concluir. Tente novamente.', response.status);
  }
  return response.json();
}

export function useInfo() {
  const [info, setInfo] = useState<Info>();
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    api<Info>('info', { signal: controller.signal }).then(setInfo).catch(reason => {
      if (!controller.signal.aborted) setError(errorMessage(reason));
    });
    return () => controller.abort();
  }, []);
  return { info, error };
}

export function getSlots(day: string, service: string, signal: AbortSignal) {
  return api<string[]>('slots?' + new URLSearchParams({ day, service }), { signal });
}

export function book(input: BookingInput) {
  return api<Receipt>('book', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input)
  });
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Ocorreu um erro. Tente novamente.';
}
