'use client';

import { useEffect, useState } from 'react';
import StruttureAppV2 from '@/components/StruttureAppV2';

export default function Home() {
  const [checking, setChecking] = useState(true);
  const [nome, setNome] = useState('');
  const [cognome, setCognome] = useState('');
  const [role, setRole] = useState<'admin' | 'user'>('user');
  const [mustChangePassword, setMustChangePassword] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function validateSession() {
      try {
        const response = await fetch('/api/auth/me', { cache: 'no-store' });
        const data = await response.json();

        if (!response.ok || !data.user) {
          window.location.replace('/login');
          return;
        }

        if (!cancelled) {
          setNome(data.user.nome);
          setCognome(data.user.cognome);
          setRole(data.user.role === 'admin' ? 'admin' : 'user');
          setMustChangePassword(!!data.user.must_change_password);
        }
      } catch {
        window.location.replace('/login');
      } finally {
        if (!cancelled) setChecking(false);
      }
    }

    void validateSession();
    return () => { cancelled = true; };
  }, []);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.replace('/login');
  };

  if (checking) {
    return (
      <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f6f8fc', color: '#657a9d', fontFamily: 'Inter,system-ui,sans-serif' }}>
        Controllo sessione…
      </main>
    );
  }

  return (
    <StruttureAppV2
      nome={`${nome} ${cognome}`}
      isAdmin={role === 'admin'}
      mustChangePassword={mustChangePassword}
      onLogout={handleLogout}
    />
  );
}
