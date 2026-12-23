const phone = '5581999653289';

export function whatsapp(message: string, number = phone) {
  return 'https://wa.me/' + number + (message ? '?text=' + encodeURIComponent(message) : '');
}

export function PrivacyLinks() {
  return (
    <div className="grid gap-1">
      <span>© 2026 TF Barber Truck. Todos os direitos reservados.</span>
      <a className="underline" href="/privacidade">
        Privacidade
      </a>
    </div>
  );
}
