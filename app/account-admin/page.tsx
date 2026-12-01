'use client';

import { useCallback, useEffect, useState } from 'react';

interface Account {
  id: string;
  nome: string;
  cognome: string;
  role: string;
  active: boolean;
  last_login_at: string | null;
}

interface Audit {
  id: string;
  nome: string;
  cognome: string;
  ip: string | null;
  success: boolean;
  reason: string | null;
  created_at: string;
}

const inputStyle: React.CSSProperties = {
  padding: '10px 12px',
  borderRadius: 8,
  border: '1px solid #334155',
  background: '#0f172a',
  color: '#f8fafc',
  outline: 'none',
};

const btnStyle: React.CSSProperties = {
  padding: '8px 14px',
  borderRadius: 8,
  border: '1px solid #334155',
  background: '#1e293b',
  color: '#e2e8f0',
  cursor: 'pointer',
  fontWeight: 600,
  fontSize: 13,
};

export default function AccountAdminPage() {
  const [checking, setChecking] = useState(true);
  const [needsTotpSetup, setNeedsTotpSetup] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [nome, setNome] = useState('');
  const [cognome, setCognome] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [totpData, setTotpData] = useState<{ secret: string; otpauth: string; enabled: boolean } | null>(null);
  const [message, setMessage] = useState('');

  const loadAll = useCallback(async () => {
    const [accRes, totpRes] = await Promise.all([
      fetch('/api/admin/accounts', { cache: 'no-store' }),
      fetch('/api/auth/totp', { cache: 'no-store' }),
    ]);

    if (totpRes.ok) {
      const tData = await totpRes.json();
      setTotpData(tData);
    }

    if (!accRes.ok) {
      if (totpRes.ok) {
        setNeedsTotpSetup(true);
        setChecking(false);
        return;
      }
      window.location.replace('/login');
      return;
    }

    const accData = await accRes.json();
    setAccounts(accData.users || []);
    setAudit(accData.audit || []);
    setNeedsTotpSetup(false);
    setChecking(false);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function act(action: string, userId: string, pwd = '') {
    const response = await fetch('/api/admin/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, userId, password: pwd }),
    });
    const data = await response.json();
    setMessage(data.error || 'Operazione completata.');
    await loadAll();
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch('/api/admin/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create', nome, cognome, password }),
    });
    const data = await response.json();
    if (response.ok) {
      setNome('');
      setCognome('');
      setPassword('');
    }
    setMessage(data.error || 'Utente creato.');
    await loadAll();
  }

  async function setupTotp() {
    const response = await fetch('/api/auth/totp', { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error || 'Impossibile configurare TOTP');
      return;
    }
    setTotpData(data);
  }

  async function enableTotp() {
    const response = await fetch('/api/auth/totp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: totpCode }),
    });
    const data = await response.json();
    setMessage(data.error || 'Autenticatore attivato.');
    if (response.ok) {
      setTotpCode('');
      await loadAll();
    }
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.replace('/login');
  }

  if (checking) {
    return (
      <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#020617', color: '#94a3b8', fontFamily: 'Inter,system-ui' }}>
        Verifica sessione admin…
      </main>
    );
  }

  return (
    <main style={{ minHeight: '100vh', background: '#020617', color: '#f8fafc', fontFamily: 'Inter,system-ui', padding: 24 }}>
      <div style={{ maxWidth: 1100, margin: '0 auto', display: 'grid', gap: 24 }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <h1 style={{ margin: 0 }}>🛡️ Gestione account — SSN Milano</h1>
          <div style={{ display: 'flex', gap: 10 }}>
            {!needsTotpSetup && (
              <a href="/" style={{ ...btnStyle, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>
                🗺️ Vai alla Mappa
              </a>
            )}
            <button type="button" onClick={logout} style={btnStyle}>
              Esci
            </button>
          </div>
        </header>

        {message && (
          <p style={{ margin: 0, padding: '12px 16px', borderRadius: 10, background: 'rgba(56,189,248,0.12)', border: '1px solid rgba(56,189,248,0.3)', color: '#bae6fd' }}>
            {message}
          </p>
        )}

        {needsTotpSetup && (
          <p style={{ margin: 0, padding: '14px 16px', borderRadius: 10, background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.3)', color: '#fde68a' }}>
            ⚠️ Prima di accedere alla gestione account devi completare l’attivazione dell’Autenticatore a due fattori qui sotto.
          </p>
        )}

        {!needsTotpSetup && (
          <>
            <form onSubmit={create} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              <input value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome" required style={inputStyle} />
              <input value={cognome} onChange={e => setCognome(e.target.value)} placeholder="Cognome" required style={inputStyle} />
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password iniziale (min 10 car.)" required style={inputStyle} />
              <button style={{ ...btnStyle, background: 'linear-gradient(90deg,#06b6d4,#3b82f6)', color: '#020617', border: 0, padding: '12px 18px' }}>
                + Crea utente
              </button>
            </form>

            <section style={{ background: '#0b1224', border: '1px solid #1e293b', borderRadius: 14, padding: 20 }}>
              <h2 style={{ marginTop: 0 }}>👥 Profili ({accounts.length})</h2>
              {accounts.map(account => (
                <div key={account.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: '12px 0', borderBottom: '1px solid #1e293b' }}>
                  <div>
                    <strong>{account.nome} {account.cognome}</strong> — {account.role} —{' '}
                    <span style={{ color: account.active ? '#34d399' : '#f87171' }}>
                      {account.active ? 'attivo' : 'disattivato'}
                    </span>
                    <br />
                    <small style={{ color: '#94a3b8' }}>
                      Ultimo login: {account.last_login_at ? new Date(account.last_login_at).toLocaleString('it-IT') : 'mai'}
                    </small>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {account.role !== 'admin' && (
                      <>
                        <button type="button" style={btnStyle} onClick={() => act(account.active ? 'disable' : 'enable', account.id)}>
                          {account.active ? 'Disattiva' : 'Riattiva'}
                        </button>
                        <button type="button" style={btnStyle} onClick={() => { const pwd = prompt('Nuova password (min 10 caratteri, maiuscola, minuscola, numero):'); if (pwd) void act('reset-password', account.id, pwd); }}>
                          Reset password
                        </button>
                        <button type="button" style={btnStyle} onClick={() => act('revoke-sessions', account.id)}>
                          Revoca sessioni
                        </button>
                        <button type="button" style={{ ...btnStyle, color: '#fca5a5', borderColor: '#7f1d1d' }} onClick={() => { if (confirm('Cancellare definitivamente questo profilo?')) void act('delete', account.id); }}>
                          Cancella
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </section>

            <section style={{ background: '#0b1224', border: '1px solid #1e293b', borderRadius: 14, padding: 20 }}>
              <h2 style={{ marginTop: 0 }}>📋 Accessi e IP (ultimi 100)</h2>
              <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                {audit.map(row => (
                  <div key={row.id} style={{ padding: '10px 0', borderBottom: '1px solid #1e293b', fontSize: 14 }}>
                    {row.success ? '✅' : '❌'} <strong>{row.nome} {row.cognome}</strong> — {row.ip || 'IP non disponibile'} —{' '}
                    <span style={{ color: '#94a3b8' }}>{new Date(row.created_at).toLocaleString('it-IT')}</span>
                    {row.reason ? <span style={{ color: '#fca5a5' }}> — {row.reason}</span> : ''}
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        <section style={{ padding: 20, border: '1px solid #1e293b', background: '#0b1224', borderRadius: 14 }}>
          <h2 style={{ marginTop: 0 }}>🔐 Autenticazione amministratore (2FA TOTP)</h2>
          <p style={{ color: '#94a3b8' }}>Proteggi l’account Admin Master con Google Authenticator o Microsoft Authenticator.</p>
          <button type="button" onClick={setupTotp} style={btnStyle}>
            Configura autenticatore
          </button>
          {totpData && (
            <div style={{ display: 'grid', gap: 12, marginTop: 16 }}>
              <label style={{ fontSize: 13, color: '#94a3b8' }}>
                Chiave manuale
                <code style={{ display: 'block', marginTop: 6, padding: 10, background: '#0f172a', color: '#e2e8f0', borderRadius: 8, border: '1px solid #334155', wordBreak: 'break-all' }}>
                  {totpData.secret}
                </code>
              </label>
              <a href={totpData.otpauth} style={{ color: '#38bdf8', fontSize: 14 }}>
                Apri URI OTP Auth nell’app Authenticator
              </a>
              {!totpData.enabled && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    inputMode="numeric"
                    maxLength={6}
                    value={totpCode}
                    onChange={e => setTotpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="Codice 6 cifre"
                    style={inputStyle}
                  />
                  <button type="button" onClick={enableTotp} style={{ ...btnStyle, background: '#10b981', color: '#022c22', border: 0 }}>
                    Attiva
                  </button>
                </div>
              )}
              {totpData.enabled && <strong style={{ color: '#34d399' }}>✅ Autenticatore attivo</strong>}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
