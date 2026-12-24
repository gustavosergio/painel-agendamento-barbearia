export function bookingReference(id: string) {
  return 'TF-' + id.slice(0, 8).toUpperCase();
}
