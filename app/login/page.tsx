'use client';

import { useState } from 'react';

export default function LoginPage() {
  const [nome, setNome] = useState('');
  const [cognome, setCognome] = useState('');
  const [password, setPassword] = useState('');
  const [totp, setTotp] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome, cognome, password, totp }),
    });
    const data = await response.json();
    setLoading(false);
    if (!response.ok) {
      if (data.totpSetupRequired) {
        window.location.href = '/account-admin';
        return;
      }
      setMessage(data.error || 'Accesso non riuscito.');
      return;
    }
    window.location.href = data.role === 'admin' ? '/account-admin' : '/';
  }

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: 'linear-gradient(135deg,#020617,#0f172a)', color: '#f8fafc', fontFamily: 'Inter,system-ui,sans-serif' }}>
      <form onSubmit={submit} style={{ width: 'min(420px,100%)', display: 'grid', gap: 16, padding: 32, borderRadius: 24, border: '1px solid rgba(255,255,255,.08)', background: 'rgba(15,23,42,.92)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 44 }}>🔐</div>
          <h1 style={{ margin: '10px 0 4px' }}>Accedi</h1>
          <p style={{ color: '#94a3b8', margin: 0 }}>SSN Milano</p>
        </div>
        {(['Nome', 'Cognome'] as const).map((label, index) => (
          <label key={label} style={{ display: 'grid', gap: 8, color: '#cbd5e1', fontWeight: 600 }}>
            {label}
            <input
              value={index === 0 ? nome : cognome}
              onChange={event => index === 0 ? setNome(event.target.value) : setCognome(event.target.value)}
              style={{ width: '100%', boxSizing: 'border-box', padding: '14px 16px', borderRadius: 12, border: '1px solid rgba(148,163,184,.25)', background: '#020617', color: '#fff' }}
              required
            />
          </label>
        ))}
        <label style={{ display: 'grid', gap: 8, color: '#cbd5e1', fontWeight: 600 }}>
          Password
          <input type="password" value={password} onChange={event => setPassword(event.target.value)} style={{ width: '100%', boxSizing: 'border-box', padding: '14px 16px', borderRadius: 12, border: '1px solid rgba(148,163,184,.25)', background: '#020617', color: '#fff' }} required />
        </label>
        <label style={{ display: 'grid', gap: 8, color: '#cbd5e1', fontWeight: 600 }}>
          Codice autenticatore <span style={{ color:'#64748b', fontWeight:500 }}>(solo admin, dopo l’attivazione)</span>
          <input inputMode="numeric" maxLength={6} value={totp} onChange={event => setTotp(event.target.value.replace(/\D/g,''))} placeholder="123456" style={{ width: '100%', boxSizing: 'border-box', padding: '14px 16px', borderRadius: 12, border: '1px solid rgba(148,163,184,.25)', background: '#020617', color: '#fff', letterSpacing:'0.18em' }} />
        </label>
        {message && <p style={{ margin: 0, color: '#fca5a5' }}>⚠️ {message}</p>}
        <button disabled={loading} style={{ padding: 14, border: 0, borderRadius: 12, background: 'linear-gradient(90deg,#06b6d4,#3b82f6)', color: '#020617', fontWeight: 800 }}>
          {loading ? 'Accesso…' : 'Accedi'}
        </button>
      </form>
    </main>
  );
}
