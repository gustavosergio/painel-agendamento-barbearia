import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useInfo, money, type Service } from './agenda-api';
import { InstagramButton, WhatsAppButton, WhatsAppIcon } from './SocialLinks';
import { GoogleReviews } from './GoogleReviews';
import { HeroVideo } from './HeroVideo';
import { PrivacyFooter, whatsapp } from './PrivacyLinks';
import { ServiceSelector } from './ServiceSelector';
import '@fontsource/barlow-condensed/latin-700.css';
import './landing.css';

const shopCoordinates = '-8.0355343,-34.8958528';
const mapEmbed = `https://www.google.com/maps?q=${shopCoordinates}&z=17&hl=pt-BR&output=embed`;
const directions = `https://www.google.com/maps/dir/?api=1&destination=${shopCoordinates}`;

function Reveal({ children }: { children: ReactNode }) {
  const mask = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = mask.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setVisible(true);
        observer.disconnect();
      },
      { threshold: 0.2 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <span ref={mask} className="reveal-mask" data-visible={visible}>
      <span className="reveal-clip">
        <span className="reveal-text">{children}</span>
      </span>
    </span>
  );
}

function PriceList({
  title,
  services,
}: {
  title: string;
  services: Service[];
}) {
  return (
    <section className="price-group">
      <h3>{title}</h3>
      <ul className="m-0 list-none p-0">
        {services.map(({ name, price, note, channel, requiresService }) => {
          const viaWhatsApp = channel === 'whatsapp';
          return (
            <li key={name}>
              <a
                className="flex min-h-11 items-center justify-between gap-3"
                href={viaWhatsApp ? whatsapp('Olá! Quero agendar Platinado.') : '/agendar?servico=' + encodeURIComponent(name)}
                target={viaWhatsApp ? '_blank' : undefined} rel={viaWhatsApp ? 'noreferrer' : undefined}
              >
                <span>{name}
                  {viaWhatsApp && <small className="block text-[#ddc8b3]">Agendar pelo WhatsApp</small>}
                  {requiresService && <small className="block text-[#ddc8b3]">Disponível junto com outro serviço</small>}
                  {note && <small className="block text-[#ddc8b3]">{note}</small>}</span>
                <strong className="price-amount">{money.format(price)}</strong>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Services() {
  const { info, error } = useInfo();
  return (
    <div className="services-columns">
      <div className="services-list min-w-0">
        <p className="services-hint">Clique no serviço para agendar.</p>
        <div id="prices" className="grid gap-3" aria-live="polite">
          {info ? (
            <PriceList title="Serviços" services={info.services} />
          ) : (
            error ? <p>Os preços estão indisponíveis no momento.</p>
              : <div className="site-skeleton site-skeleton-prices" role="status" aria-label="Preparando preços" />
          )}
        </div>
      </div>
      <div className="services-selector min-w-0">
        <p className="services-hint">Monte seu atendimento no rosto.</p>
        <ServiceSelector services={info?.services} error={error} />
      </div>
    </div>
  );
}

export function Landing() {
  return (
    <>
      <header className="landing-header">
        <div className="top wrap landing-top">
          <a
            className="wordmark landing-brand inline-flex items-center gap-2.5"
            href="/"
            aria-label="TF Barber Truck, início"
          >
            <img src="/logo-tf.png" width="1080" height="1080" alt="" />
            <span>
              TF BARBER <strong>TRUCK</strong>
            </span>
          </a>
          <nav className="site-nav flex items-center" aria-label="Navegação">
            <InstagramButton placement="nav" />
            <a href="#servicos"><span aria-hidden="true">✂️</span> Serviços</a>
            <a href="#local"><span aria-hidden="true">📍</span> Localização</a>
            <a className="nav-book" href="/agendar">
              Agendar <span aria-hidden="true">↗</span>
            </a>
          </nav>
        </div>
      </header>
      <main>
        <section className="landing-hero">
          <div className="hero-content wrap">
            <div className="hero-copy">
              <p className="location">TF BARBER TRUCK · Terraço Rosarinho | Posto Formula</p>
              <h1>
                Homem moderno
                <br />
                é o homem
                <br />
                <em>que se cuida</em>
              </h1>
              <p className="hero-text">Estilo e elegância em cada corte!</p>
              <div className="hero-actions mt-6 flex flex-wrap items-center gap-x-6 gap-y-3.5">
                <a className="action" href="/agendar">
                  Agendar horário
                </a>
                <a className="hero-secondary" href="#servicos">
                  Serviços e preços <span aria-hidden="true">↓</span>
                </a>
              </div>
            </div>
            {/* TODO: trocar pelo vídeo original sem marca do Instagram quando Jonas enviar. */}
            <HeroVideo />
          </div>
        </section>
        <div className="visit-strip">
          <div className="wrap visit-strip-inner">
            <a href="#local">
              Terraço Rosarinho | Posto Formula · Recife <span aria-hidden="true">↗</span>
            </a>
            <p>
              Seg–sex, 10h–19h <span aria-hidden="true">·</span> Sáb, 9h–16h
            </p>
          </div>
        </div>
        <section id="servicos" className="service-section">
          <div className="wrap">
            <div className="section-title">
              <h2>
                <Reveal>Serviços e preços</Reveal>
              </h2>
            </div>
            <Services />
          </div>
        </section>
        <GoogleReviews />
        <section id="local" className="visit-section">
          <div className="wrap visit">
            <div>
              <h2>
                <Reveal>Onde estamos</Reveal>
              </h2>
              <address>
                <strong>Terraço Rosarinho | Posto Formula</strong>
                <br />
                Rua Belmiro Correia, 42 · Encruzilhada, Recife
              </address>
              <p>
                Segunda a sexta, 10h–19h
                <br />
                Último agendamento nos dias úteis às 18h30
                <br />
                Sábado, 9h–16h
              </p>
              <a className="action outline" href={directions} target="_blank" rel="noopener noreferrer">
                Como chegar <span aria-hidden="true">↗</span>
              </a>
            </div>
            <figure className="location-photos">
              <img
                src="/corte-na-tf.png"
                width="854"
                height="566"
                alt="Foto de um corte realizado na TF Barber Truck"
                loading="lazy"
              />
              <figcaption>Atendimento na TF Barber Truck</figcaption>
            </figure>
            <iframe
              className="location-map"
              src={mapEmbed}
              title="Mapa da TF Barber Truck no Terraço Rosarinho | Posto Formula, em Recife"
              loading="lazy"
              allowFullScreen
            />
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <div className="wrap landing-footer-grid">
          <div className="landing-footer-brand">
            <a href="/" aria-label="TF Barber Truck, início"><img src="/logo-tf.png" width="84" height="84" alt="" loading="lazy" /></a>
            <p>Estilo e elegância em cada corte!</p>
          </div>
          <nav aria-label="Navegação do rodapé">
            <h2>Navegar</h2>
            <a href="/">Início</a>
            <a href="#servicos">Serviços</a>
            <a href="#local">Localização</a>
            <a href="/agendar">Agendar horário</a>
          </nav>
          <section aria-labelledby="footer-contact">
            <h2 id="footer-contact">Contato</h2>
            <a className="landing-social-link" href={whatsapp('Olá! Vim pelo site da TF Barber Truck.')}
              target="_blank" rel="noreferrer" aria-label="WhatsApp (81) 99965-3289">
              <WhatsAppIcon />
              <span>(81) 99965-3289</span>
            </a>
            <InstagramButton placement="footer" />
          </section>
        </div>
        <div className="landing-footer-legal">
          <div className="wrap"><PrivacyFooter /></div>
        </div>
      </footer>
      <WhatsAppButton />
    </>
  );
}
