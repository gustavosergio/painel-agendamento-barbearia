import { useInfo } from './agenda-api';
import { ServiceSelector } from './ServiceSelector';
import '@fontsource/barlow-condensed/latin-700.css';

export function ServiceTest() {
  const { info, error } = useInfo();
  return (
    <main className="test-shell min-h-screen">
      <header className="wrap test-top flex items-center justify-between gap-4">
        <a href="/" aria-label="TF Barber Truck, início">
          <img className="test-brand" src="/logo-tf.png" alt="TF Barber Truck" width={1080} height={1080} />
        </a>
        <a className="test-home" href="/">
          ← Voltar ao início
        </a>
      </header>
      <div className="wrap test-content">
        <div className="test-heading">
          <p>Teste de agendamento</p>
          <h1>Qual serviço você deseja fazer hoje?</h1>
          <p>Toque nas áreas do rosto para escolher. Toque novamente para desmarcar.</p>
        </div>
        <ServiceSelector services={info?.services} error={error} trial />
      </div>
    </main>
  );
}
