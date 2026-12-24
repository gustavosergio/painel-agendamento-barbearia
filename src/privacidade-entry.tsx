import { createRoot } from 'react-dom/client';
import { PrivacyFooter, whatsapp } from './PrivacyLinks';
import './style.css';

createRoot(document.getElementById('root')!).render(
  <main className="wrap py-10">
    <a className="underline" href="/">
      ← Voltar ao início
    </a>
    <article className="mt-6 grid max-w-2xl gap-5 rounded-xl bg-[#201e1b] p-6">
      <h1 className="text-4xl">Privacidade</h1>
      <p>A TF Barber Truck é responsável pelo tratamento de dados deste site, conforme a
        {' '}<a className="underline" href="https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm">Lei Geral de Proteção de Dados (LGPD)</a>.
      </p>
      <p>
        O agendamento coleta seu nome e telefone. A TF Barber Truck usa esses dados para identificar sua
        reserva, confirmar o atendimento e falar com você sobre alterações. A base legal para o agendamento
        solicitado por você é a execução do serviço e dos procedimentos que o antecedem (art. 7º, V, da LGPD).
      </p>
      {/* TODO: validar com Jonas o prazo de retenção e o procedimento de eliminação. */}
      <p>As reservas ficam no histórico de atendimento. O prazo específico de retenção está em definição.
        Você pode solicitar informações sobre a conservação e pedir a exclusão quando aplicável.</p>
      <p>Pela LGPD, você pode solicitar confirmação do tratamento, acesso e correção dos seus dados,
        informações sobre compartilhamento e, quando aplicável, anonimização, bloqueio, eliminação ou portabilidade.</p>
      <p>
        As reservas ficam armazenadas no Supabase. O painel de atendimento é restrito à conta autorizada da
        barbearia.
      </p>
      <p>
        Para pedir a exclusão dos dados ou tirar dúvidas sobre privacidade, fale com a barbearia pelo{' '}
        <a
          className="underline"
          href={whatsapp('Olá! Gostaria de solicitar a exclusão dos meus dados de agendamento.')}
          target="_blank"
          rel="noreferrer"
        >
          WhatsApp
        </a>{' '}
        e informe o telefone usado na reserva.
      </p>
    </article>
    <footer className="mt-8">
      <PrivacyFooter />
    </footer>
  </main>,
);
