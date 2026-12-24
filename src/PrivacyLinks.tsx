const phone = '5581999653289';

export function whatsapp(message: string, number = phone) {
  return 'https://wa.me/' + number + (message ? '?text=' + encodeURIComponent(message) : '');
}

export function PrivacyFooter() {
  return (
    <div className="grid gap-1">
      <span>© 2026 TF Barber Truck. Todos os direitos reservados.</span>
      <a href="/privacidade" className="w-fit rounded border border-current/25 px-2 py-1 underline">Privacidade</a>
    </div>
  );
}
