import { useState, type FormEventHandler } from 'react';
import { PrivacyFooter } from './PrivacyLinks';
import './admin-login.css';

type Props = {
  checking: boolean;
  busy?: boolean;
  error?: string;
  feedback?: string;
  onSubmit?: FormEventHandler<HTMLFormElement>;
};

export function AdminLogin({ checking, busy = false, error, feedback, onSubmit }: Props) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <main className="admin-access">
      <div className="admin-access-wrap">
        <a className="admin-back" href="/">← Voltar ao site</a>
        <div className="admin-access-card">
          <div className="admin-access-photo">
            <img className="admin-photo-image" src="/admin-barba.jpg" alt="Acabamento de barba com máquina" width={1122} height={1402} />
            <img className="admin-photo-mark" src="/logo-tf.png" alt="" width={1080} height={1080} />
          </div>
          <section className="admin-access-content" aria-labelledby="admin-login-heading">
            <img className="admin-access-logo" src="/logo-tf.png" alt="TF Barber Truck" width={64} height={64} />
            <h1 id="admin-login-heading">Painel da barbearia</h1>
            <p className="admin-access-intro">Entre para gerenciar seus agendamentos.</p>
            {error && <p className="admin-access-error" role="alert">{error}</p>}
            {feedback && <p className="admin-feedback rounded-lg p-3" role="status">{feedback}</p>}
            {checking ? (
              !error && <p className="admin-access-status" role="status">Verificando acesso…</p>
            ) : (
              <form className="admin-access-form" onSubmit={onSubmit}>
                <label htmlFor="admin-username">Nome de usuário</label>
                <input id="admin-username" name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required disabled={busy} />
                <label htmlFor="admin-password">Senha</label>
                <div className="admin-password">
                  <input id="admin-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required disabled={busy} />
                  <button type="button" aria-controls="admin-password" aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShowPassword(value => !value)}>
                    {showPassword ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>
                <button className="admin-enter" type="submit" disabled={busy}>{busy ? 'Entrando…' : 'Entrar no painel'}</button>
              </form>
            )}
          </section>
        </div>
        <footer className="admin-access-footer"><PrivacyFooter /></footer>
      </div>
    </main>
  );
}
