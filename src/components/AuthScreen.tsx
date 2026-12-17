import { useState } from 'react';
import { ALLOWED_EMAIL } from '@/lib/supabase';
import { signIn, signUp } from '@/lib/auth';
import { tr, type Lang } from '@/lib/i18n';

interface Props {
  lang: Lang;
  onSignedIn: () => void;
  notify: (msg: string) => void;
}

export default function AuthScreen({ lang, onSignedIn, notify }: Props) {
  const [tab, setTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    setError('');
    setMessage('');
    if (!email.trim() || !password) {
      setError(tr(lang, 'authFill'));
      return;
    }
    setBusy(true);
    const result = tab === 'signin' ? await signIn(email, password, lang) : await signUp(email, password, lang);
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.message) {
      setMessage(result.message);
      notify(result.message);
      setTab('signin');
      return;
    }
    onSignedIn();
  }

  return (
    <div className="auth-body">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brandmark">⌘</div>
          <div>
            <strong style={{ fontSize: 16 }}>{tr(lang, 'appName')}</strong>
            <br />
            <small style={{ color: '#a8b4cb', fontSize: 11 }}>{tr(lang, 'appSubtitle')}</small>
          </div>
        </div>
        <div className="auth-tabs" role="group" aria-label="Account">
          <button type="button" className={`auth-tab ${tab === 'signin' ? 'selected' : ''}`} onClick={() => { setTab('signin'); setError(''); setMessage(''); }}>Sign In</button>
          <button type="button" className={`auth-tab ${tab === 'signup' ? 'selected' : ''}`} onClick={() => { setTab('signup'); setError(''); setMessage(''); }}>Sign Up</button>
        </div>
        {error && <div className="auth-error" role="alert">{error}</div>}
        {message && <div className="auth-error" style={{ background: '#eaf8f3', color: '#148b6c', borderColor: '#c9efe2' }}>{message}</div>}
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="authEmail">{tr(lang, 'authEmail')}</label>
            <input id="authEmail" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
          </div>
          <div className="field">
            <label htmlFor="authPassword">{tr(lang, 'authPassword')}</label>
            <input id="authPassword" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" autoComplete={tab === 'signin' ? 'current-password' : 'new-password'} minLength={6} required />
          </div>
          <button className="submit" type="submit" disabled={busy} style={busy ? { opacity: 0.7 } : undefined}>{busy ? tr(lang, 'authWaiting') : tab === 'signin' ? tr(lang, 'authEnter') : tr(lang, 'authRegister')}</button>
        </form>
        <p className="auth-note">{tr(lang, 'authNote', { email: ALLOWED_EMAIL })}</p>
      </div>
    </div>
  );
}
