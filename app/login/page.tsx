'use client';

import { useState } from 'react';

export default function LoginPage() {
  const [nome, setNome] = useState('');
  const [cognome, setCognome] = useState('');
  const [password, setPassword] = useState('');
  const [totp, setTotp] = useState('');
  const [totpRequired, setTotpRequired] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, cognome, password, totp }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (data.totpSetupRequired) {
          window.location.href = '/account-admin';
          return;
        }
        if (data.totpRequired) {
          setTotpRequired(true);
        }
        setMessage(data.error || 'Credenziali non valide.');
        return;
      }
      window.location.href = data.role === 'admin' ? '/account-admin' : '/';
    } catch {
      setMessage('Impossibile contattare il server. Riprova.');
    } finally {
      setLoading(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '11px 13px',
    borderRadius: 8,
    border: '1px solid #cbd5e1',
    background: '#ffffff',
    color: '#0f172a',
    fontSize: 15,
    outline: 'none',
  };

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '24px 16px',
        background: '#f1f5f9',
        color: '#0f172a',
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      <div
        style={{
          width: 'min(420px, 100%)',
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 12,
          boxShadow: '0 4px 20px rgba(15, 23, 42, 0.06)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '24px 28px 20px',
            borderBottom: '1px solid #f1f5f9',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 10,
              background: '#07885b',
              color: '#ffffff',
              display: 'grid',
              placeItems: 'center',
              fontWeight: 800,
              fontSize: 14,
              letterSpacing: '0.02em',
              flexShrink: 0,
            }}
          >
            SSN
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0f172a', lineHeight: 1.25 }}>
              Portale Strutture Sanitarie
            </h1>
            <p style={{ margin: '3px 0 0', fontSize: 13, color: '#64748b' }}>
              Milano · Servizio Sanitario Regionale
            </p>
          </div>
        </div>

        <form onSubmit={submit} style={{ padding: '24px 28px 28px', display: 'grid', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 600, color: '#334155' }}>
              Nome
              <input
                type="text"
                autoComplete="given-name"
                value={nome}
                onChange={e => setNome(e.target.value)}
                style={inputStyle}
                required
              />
            </label>
            <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 600, color: '#334155' }}>
              Cognome
              <input
                type="text"
                autoComplete="family-name"
                value={cognome}
                onChange={e => setCognome(e.target.value)}
                style={inputStyle}
                required
              />
            </label>
          </div>

          <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 600, color: '#334155' }}>
            Password
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              style={inputStyle}
              required
            />
          </label>

          <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 600, color: '#334155' }}>
            <span>
              Codice Authenticator{' '}
              <span style={{ color: '#94a3b8', fontWeight: 400 }}>
                {totpRequired ? '(richiesto)' : '(solo amministratore)'}
              </span>
            </span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={totp}
              onChange={e => setTotp(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              style={{ ...inputStyle, letterSpacing: '0.2em', fontVariantNumeric: 'tabular-nums' }}
              required={totpRequired}
            />
          </label>

          {message && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                fontSize: 13,
                lineHeight: 1.4,
              }}
            >
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: 4,
              padding: '12px 16px',
              border: 0,
              borderRadius: 8,
              background: '#07885b',
              color: '#ffffff',
              fontSize: 15,
              fontWeight: 600,
              cursor: loading ? 'wait' : 'pointer',
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? 'Verifica in corso…' : 'Accedi'}
          </button>
        </form>
      </div>

      <p style={{ marginTop: 18, fontSize: 12, color: '#64748b', textAlign: 'center' }}>
        Accesso riservato agli utenti autorizzati · Sessione valida 6 ore
      </p>
    </main>
  );
}
