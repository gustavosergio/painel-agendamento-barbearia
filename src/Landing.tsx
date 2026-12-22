import { useInfo, money, type Service } from './agenda-api';
import '@fontsource/barlow-condensed/latin-700.css';
import './landing.css';

function PriceList({
  title,
  services,
  maintenance = false,
}: {
  title: string;
  services: Service[];
  maintenance?: boolean;
}) {
  return (
    <section className="price-group">
      <h3>{title}</h3>
      <ul className="m-0 list-none p-0">
        {services.map(({ name, price }) => {
          const label = maintenance
            ? name.replace(/^Manutenção de /, '').replace(/^./, (letter) => letter.toUpperCase())
            : name;
          return (
            <li key={name}>
              <a
                className="flex min-h-11 items-center justify-between gap-3"
                href={'/agendar?servico=' + encodeURIComponent(name)}
              >
                {label}
                <span className="price-amount">
                  <strong>{money.format(price)}</strong>
                  <span aria-hidden="true">↗</span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Prices() {
  const { info, error } = useInfo();
  const isMaintenance = (service: Service) => service.name.startsWith('Manutenção de ');
  return (
    <div id="prices" className="grid gap-[18px] sm:grid-cols-2" aria-live="polite">
      {info ? (
        <>
          <PriceList
            title="Corte e barba"
            services={info.services.filter((service) => !isMaintenance(service))}
          />
          <PriceList title="Manutenção" services={info.services.filter(isMaintenance)} maintenance />
        </>
      ) : (
        <p>{error ? 'Os preços estão indisponíveis no momento.' : 'Carregando preços…'}</p>
      )}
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
            <a href="#servicos">Serviços</a>
            <a href="#local">Localização</a>
            <a className="nav-book" href="/agendar">
              Agendar <span aria-hidden="true">↗</span>
            </a>
          </nav>
        </div>
      </header>
      <main>
        <section className="landing-hero">
          <img
            className="hero-photo absolute inset-y-0 right-0 h-full object-cover"
            src="/hero-barbearia.jpg"
            alt="Imagem ilustrativa de um barbeiro finalizando um corte degradê"
            fetchPriority="high"
          />
          <div className="hero-content wrap">
            <div className="hero-copy">
              <p className="location">ROSARINHO · RECIFE</p>
              <h1>
                Estilo em
                <br />
                <em>cada corte.</em>
              </h1>
              <p className="hero-text">Corte, barba e manutenção na TF Barber Truck, no Terraço Rosarinho.</p>
              <div className="hero-actions mt-6 flex flex-wrap items-center gap-x-6 gap-y-3.5">
                <a className="action" href="/agendar">
                  Agendar horário <span aria-hidden="true">↗</span>
                </a>
                <a className="hero-secondary" href="#servicos">
                  Serviços e preços <span aria-hidden="true">↓</span>
                </a>
              </div>
            </div>
          </div>
        </section>
        <div className="visit-strip">
          <div className="wrap visit-strip-inner">
            <a href="#local">
              Terraço Rosarinho · Recife <span aria-hidden="true">↗</span>
            </a>
            <p>
              Seg–sex, 10h–19h <span aria-hidden="true">·</span> Sáb, 9h–16h
            </p>
          </div>
        </div>
        <section id="servicos" className="service-section">
          <div className="wrap">
            <div className="section-title">
              <h2>Serviços e preços</h2>
            </div>
            <Prices />
          </div>
        </section>
        <section id="local" className="visit-section">
          <div className="wrap visit">
            <div>
              <h2>Onde estamos</h2>
              <address>
                <strong>Terraço Rosarinho</strong>
                <br />
                Rua Belmiro Correia, 42 · Encruzilhada, Recife
              </address>
              <p>
                Segunda a sexta, 10h–19h
                <br />
                Sábado, 9h–16h
              </p>
              <a
                className="action outline"
                href="https://www.google.com/maps/search/?api=1&amp;query=TF+Barber+Truck+Terra%C3%A7o+Rosarinho+Recife"
                target="_blank"
                rel="noopener noreferrer"
              >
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
          </div>
        </section>
      </main>
      <footer className="wrap footer landing-footer">
        <span>TF Barber Truck · Recife, PE</span>
        <a href="https://www.instagram.com/tfbarbertruck/" target="_blank" rel="noopener noreferrer">
          Instagram <span aria-hidden="true">↗</span>
        </a>
      </footer>
    </>
  );
}
