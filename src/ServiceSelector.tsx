import { useId, useState } from 'react';
import { money, type Service } from './agenda-api';
import { ServiceFace, type FaceArea } from './ServiceFace';
import { whatsapp } from './PrivacyLinks';
import './service-test.css';

const initialSelection: Record<FaceArea, boolean> = {
  hair: false,
  beard: false,
  brow: false,
  bleach: false,
};

function toggle(current: typeof initialSelection, area: FaceArea): typeof initialSelection {
  return { ...current, [area]: !current[area] };
}

function summarize(selected: typeof initialSelection, catalog: Service[]) {
  const { hair, beard, brow, bleach } = selected;
  const cutName = 'Corte';
  const beardName = 'Barba';
  const comboName = 'Barba e corte';
  const main: string[] = [];
  if (hair && beard) main.push(comboName);
  else if (hair) main.push(cutName);
  else if (beard) main.push(beardName);
  if (bleach) main.unshift('Platinado');

  const names = brow ? [...main, 'Sobrancelha'] : main;
  const items = names
    .map((name) => catalog.find((item) => item.name === name))
    .filter((item): item is Service => item !== undefined);
  const complete = items.length === names.length;
  const total = items.reduce((sum, item) => sum + item.price, 0);
  const combo = items.find((item) => item.name === comboName);
  const cut = catalog.find((item) => item.name === cutName);
  const beardService = catalog.find((item) => item.name === beardName);
  const separate = combo && cut && beardService ? cut.price + beardService.price : undefined;
  const booking = main.length <= 1 && complete ? names[0] : undefined;

  return {
    items,
    complete,
    total,
    combo,
    separate,
    booking,
    browOnSite: !!booking && main.length === 1 && brow,
    multiple: main.length > 1,
  };
}

export function ServiceSelector({
  services,
  error,
}: {
  services?: Service[];
  error: string;
}) {
  const [selected, setSelected] = useState(initialSelection);
  const summaryTitleId = useId();
  const summary = summarize(selected, services ?? []);
  const empty = !selected.hair && !selected.beard && !selected.brow && !selected.bleach;

  return (
    <div className="test-workspace">
      <section className="test-stage" aria-label="Seletor visual de serviços">
        <ServiceFace
          selected={selected}
          onToggle={(area) => setSelected((current) => toggle(current, area))}
        />
      </section>
      <section className="test-summary" aria-labelledby={summaryTitleId}>
        <header>
          <h2 id={summaryTitleId}>Seu atendimento</h2>
        </header>
        <div className="test-selection" role="status" aria-live="polite" aria-atomic="true">
          {error ? (
            <p>Não foi possível carregar os preços.</p>
          ) : empty ? (
            <p>Toque no rosto para montar seu atendimento.</p>
          ) : !services ? (
            <div className="site-skeleton" aria-label="Preparando preços" />
          ) : !summary.complete ? (
            <p>Um serviço desta seleção está indisponível no catálogo.</p>
          ) : (
            <>
              <ul className="test-items">
                {summary.items.map((item) => (
                  <li key={item.name}>
                    <div>
                      <strong>{item.name}</strong>
                      {summary.combo?.name === item.name &&
                        summary.separate !== undefined &&
                        summary.separate > item.price && (
                          <p className="test-savings">
                            de <s>{money.format(summary.separate)}</s> por {money.format(item.price)}
                          </p>
                        )}
                    </div>
                    <b>{money.format(item.price)}</b>
                  </li>
                ))}
              </ul>
              {summary.browOnSite && <p className="test-note">A reserva online cobre o serviço principal. Combine a sobrancelha com a equipe e pague no local.</p>}
              {summary.multiple && (
                <p className="test-note">
                  {/* TODO: confirmar com Jonas se Platinado combinado pode ser reservado online. */}
                  Platinado com corte ou barba é agendado pelo <a className="underline"
                    href={whatsapp('Olá! Quero agendar ' + summary.items.map(item => item.name).join(' + ') + '.')}
                    target="_blank" rel="noreferrer">WhatsApp</a>.
                </p>
              )}
            </>
          )}
          <div className="test-total">
            <span>Total</span>
            <strong>{money.format(summary.complete ? summary.total : 0)}</strong>
          </div>
        </div>
        {summary.booking ? (
          <a className="test-book" href={'/agendar?' + new URLSearchParams({
            servico: summary.booking, ...(summary.browOnSite && { extra: 'sobrancelha' }),
          })}>
            Agendar <span aria-hidden="true">↗</span>
          </a>
        ) : (
          <button className="test-book" type="button" disabled>
            Agendar
          </button>
        )}
        {selected.bleach && <p className="test-premise">{services?.find(item => item.name === 'Platinado')?.note}</p>}
      </section>
    </div>
  );
}
