export function bookingReference(id: string) {
  const number = Number.parseInt(id.slice(0, 8), 16) % 10_000;
  return String(number).padStart(4, '0');
}
