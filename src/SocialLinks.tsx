const instagramHandle = 'tfbarbertruck';
const whatsappNumber = '5581999653289';
const greeting = 'Olá! Vim pelo site da TF Barber Truck.';

export function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.8 12a8.8 8.8 0 0 1-13.1 7.7L3 21l1.3-4.6A8.8 8.8 0 1 1 20.8 12Z" />
      <path d="M9 7.6 7.7 8.8c-.5 2.6 3.9 7 6.5 6.5l1.3-1.3-2-1.3-1.1.9c-1.4-.6-2.4-1.6-3-3l.9-1.1Z" />
    </svg>
  );
}

export function WhatsAppButton() {
  return (
    <a
      className="floating-whatsapp inline-flex items-center justify-center gap-2 rounded-full font-bold"
      href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(greeting)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar com a TF Barber Truck pelo WhatsApp para tirar dúvidas ou agendar"
    >
      <WhatsAppIcon className="whatsapp-chat" />
      WhatsApp
    </a>
  );
}

export function InstagramButton({ placement }: { placement?: 'nav' | 'footer' }) {
  return (
    <a
      className={placement ? 'landing-social-link landing-instagram-' + placement : 'instagram-follow inline-flex items-center gap-3 rounded-sm'}
      href={`https://www.instagram.com/${instagramHandle}/`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={placement === 'nav' ? 'Nos siga no Instagram' : undefined}
    >
      {placement ? <>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.4" cy="6.8" r="1" fill="currentColor" stroke="none" />
        </svg>
        <span>{placement === 'nav' ? 'Nos siga no Instagram' : '@' + instagramHandle}</span>
      </> : <>
        <span className="instagram-follow-label">Nos siga no Instagram <strong>@{instagramHandle}</strong></span>
        <span aria-hidden="true">↗</span>
      </>}
    </a>
  );
}
