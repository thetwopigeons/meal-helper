import { useState } from 'react';
import { supabase, useStore } from '../lib/store';

export default function Login() {
  const store = useStore();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async () => {
    if (!supabase || !email.trim()) return;
    setBusy(true);
    setError('');
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (error) setError(error.message.includes('rate') ? 'Too many tries. Please wait a minute and try again.' : 'Could not send the email. Check the address and try again.');
    else setSent(true);
  };

  return (
    <div className="content" style={{ maxWidth: 420, paddingTop: '12vh' }}>
      <div className="center" style={{ marginBottom: 24 }}>
        <img src="/icon.svg" alt="" width="72" height="72" />
        <h1 style={{ marginTop: 12 }}>Meal helper</h1>
        <p className="muted" style={{ marginTop: 6 }}>Plan the week's meals from your recipes and your Ocado shop.</p>
      </div>
      {sent ? (
        <div className="card stack">
          <h3>Check your email</h3>
          <p className="muted">We've sent a sign-in link to {email}. Open it on this device and you'll be signed in. You only need to do this once per device.</p>
          <button className="btn ghost" onClick={() => setSent(false)}>Use a different email</button>
        </div>
      ) : (
        <div className="card stack">
          <label className="field">
            Your email
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="you@example.com" />
          </label>
          <button className="btn primary block" disabled={busy || !email.includes('@')} onClick={send}>{busy ? 'Sending…' : 'Email me a sign-in link'}</button>
          <p className="muted small">No password needed. Use the same email on your phone and computer to see the same plan.</p>
          {error && <p className="red small">{error}</p>}
        </div>
      )}
      <p className="center" style={{ marginTop: 18 }}>
        <button className="btn ghost small" onClick={store.useLocalOnly}>Try it without signing in</button>
      </p>
      <p className="muted small center" style={{ marginTop: 6 }}>Without signing in, everything stays on this device only.</p>
    </div>
  );
}
