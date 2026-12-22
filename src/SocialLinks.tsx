const instagramHandle = 'tfbarbertruck';
const whatsappNumber = '5581999653289';
const greeting = 'Olá! Vim pelo site da TF Barber Truck.';

export function WhatsAppButton() {
  return (
    <a
      className="floating-whatsapp inline-flex items-center justify-center gap-2 rounded-full font-bold"
      href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(greeting)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar com a TF Barber Truck pelo WhatsApp para tirar dúvidas ou agendar"
    >
      <span className="whatsapp-chat" aria-hidden="true" />
      WhatsApp
    </a>
  );
}

export function InstagramButton() {
  return (
    <a
      className="instagram-follow inline-flex items-center gap-3 rounded-sm"
      href={`https://www.instagram.com/${instagramHandle}/`}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span className="instagram-follow-label">
        Nos siga no Instagram <strong>@{instagramHandle}</strong>
      </span>
      <span aria-hidden="true">↗</span>
    </a>
  );
}
