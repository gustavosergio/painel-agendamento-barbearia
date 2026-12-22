import { useState } from 'react';
import { money, useInfo, type Service } from './agenda-api';
import { ServiceFace, type FaceArea } from './ServiceFace';
import '@fontsource/barlow-condensed/latin-700.css';

const initialSelection: Record<FaceArea, boolean> = {
  hair: false, beard: false, brow: false, bleach: false, maintenance: false
};

function toggle(current: typeof initialSelection, area: FaceArea): typeof initialSelection {
  if (area === 'maintenance') {
    return { ...current, maintenance: !current.maintenance, bleach: false, brow: false };
  }
  if ((area === 'brow' || area === 'bleach') && current.maintenance) return current;
  if (area === 'bleach') return { ...current, bleach: !current.bleach, hair: false };
  if (area === 'hair') return { ...current, hair: !current.hair && !current.bleach, bleach: false };
  return { ...current, [area]: !current[area] };
}

function summarize(selected: typeof initialSelection, catalog: Service[]) {
  const { hair, beard, brow, bleach, maintenance } = selected;
  const cutName = maintenance ? 'Manutenção de corte' : 'Corte';
  const beardName = maintenance ? 'Manutenção de barba' : 'Barba';
  const comboName = maintenance ? 'Manutenção de barba e corte' : 'Barba e corte';
  const main: string[] = [];
  if (hair && beard) main.push(comboName);
  else if (hair) main.push(cutName);
  else if (beard) main.push(beardName);
  if (bleach) main.unshift('Platinado');

  const names = brow ? [...main, 'Sobrancelha'] : main;
  const items = names.map(name => catalog.find(item => item.name === name))
    .filter((item): item is Service => item !== undefined);
  const complete = items.length === names.length;
  const total = items.reduce((sum, item) => sum + item.price, 0);
  const combo = items.find(item => item.name === comboName);
  const cut = catalog.find(item => item.name === cutName);
  const beardService = catalog.find(item => item.name === beardName);
  const separate = combo && cut && beardService ? cut.price + beardService.price : undefined;
  const booking = main.length <= 1 && complete ? names[0] : undefined;

  return {
    items, complete, total, combo, separate, booking,
    browOnSite: !!booking && main.length === 1 && brow, multiple: main.length > 1
  };
}

export function ServiceTest() {
  const [selected, setSelected] = useState(initialSelection);
  const { info, error } = useInfo();
  const summary = summarize(selected, info?.services ?? []);
  const empty = !selected.hair && !selected.beard && !selected.brow && !selected.bleach;

  return (
    <main className="test-shell min-h-screen">
      <header className="wrap test-top flex items-center justify-between gap-4">
        <a href="/" aria-label="TF Barber Truck, início">
          <img className="test-brand" src="/logo-tf.png" alt="TF Barber Truck" width={1080} height={1080} />
        </a>
        <a className="test-home" href="/">← Voltar ao início</a>
      </header>
      <div className="wrap test-content">
        <div className="test-heading">
          <p>Teste de agendamento</p>
          <h1>Qual serviço você deseja fazer hoje?</h1>
          <p>Toque nas áreas do rosto para escolher. Toque novamente para desmarcar.</p>
        </div>
        <div className="test-workspace">
          <section className="test-stage" aria-label="Seletor visual de serviços">
            <ServiceFace selected={selected} onToggle={area => setSelected(current => toggle(current, area))} />
          </section>
          <section className="test-summary" aria-labelledby="test-summary-title">
            <header>
              <h2 id="test-summary-title">Seu atendimento</h2>
              {selected.maintenance && <p className="test-mode">Modo manutenção ativo</p>}
            </header>
            <div className="test-selection" role="status" aria-live="polite" aria-atomic="true">
              {error ? <p>Não foi possível carregar os preços. <a href="/teste">Tentar novamente</a></p>
                : empty ? <p>Toque no rosto para montar seu atendimento.</p>
                : !info ? <p>Carregando preços…</p>
                : !summary.complete ? <p>Um serviço desta seleção está indisponível no catálogo.</p>
                : (
                  <>
                    <ul className="test-items">
                      {summary.items.map(item => (
                        <li key={item.name}>
                          <div>
                            <strong>{item.name}</strong>
                            {summary.combo?.name === item.name && summary.separate !== undefined && summary.separate > item.price && (
                              <p className="test-savings">de <s>{money.format(summary.separate)}</s> por {money.format(item.price)}</p>
                            )}
                          </div>
                          <b>{money.format(item.price)}</b>
                        </li>
                      ))}
                    </ul>
                    {summary.browOnSite && <p className="test-note">Sobrancelha paga no local</p>}
                    {summary.multiple && <p className="test-note">A agenda recebe um serviço por vez. Desmarque Barba ou Platinado para continuar.</p>}
                  </>
                )}
              <div className="test-total"><span>Total</span><strong>{money.format(summary.complete ? summary.total : 0)}</strong></div>
            </div>
            {summary.booking ? (
              <a className="test-book" href={'/agendar?servico=' + encodeURIComponent(summary.booking)}>Agendar <span aria-hidden="true">↗</span></a>
            ) : <button className="test-book" type="button" disabled>Agendar</button>}
            <p className="test-premise"><strong>Premissa a validar com o barbeiro:</strong> platinado substitui o corte neste teste.</p>
          </section>
        </div>
      </div>
    </main>
  );
}
