'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { parseMetroBadges } from '@/lib/metroBadges';

const Mappa = dynamic(() => import('./MappaV2'), { ssr: false });

type Struttura = {
  id: number;
  nome: string;
  indirizzo: string;
  citta: string;
  zona: string | null;
  municipio: string | null;
  metro: string | null;
  asst: string | null;
  telefono_ssn?: string | null;
  telefono_lp?: string | null;
  lat: number;
  lon: number;
  distanza_km?: number;
};

type Suggestion = { label: string; lat: number; lon: number };

type Props = {
  nome: string;
  isAdmin?: boolean;
  mustChangePassword?: boolean;
  onLogout: () => void;
};

const milano: [number, number] = [45.4642, 9.19];

function distanzaKm(a: [number, number], b: [number, number]) {
  const r = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLon = ((b[1] - a[1]) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

export default function StruttureAppV2({ nome, isAdmin = false, mustChangePassword = false, onLogout }: Props) {
  const [strutture, setStrutture] = useState<Struttura[]>([]);
  const [risultati, setRisultati] = useState<Struttura[]>([]);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [raggio, setRaggio] = useState(5);
  const [centro, setCentro] = useState<[number, number]>(milano);
  const [hasGeoCenter, setHasGeoCenter] = useState(false);
  const [caricamento, setCaricamento] = useState(true);
  const [ricercaEseguita, setRicercaEseguita] = useState(false);
  const [errore, setErrore] = useState('');
  const [suggesting, setSuggesting] = useState(false);

  // Stato modale cambio password
  const [showPwdModal, setShowPwdModal] = useState(mustChangePassword);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      if (!supabase) {
        setErrore('Configurazione dati non disponibile.');
        setCaricamento(false);
        return;
      }

      let { data, error } = await supabase
        .from('strutture')
        .select('id,nome,indirizzo,citta,zona,municipio,metro,asst,telefono_ssn,telefono_lp,lat,lon')
        .not('lat', 'is', null)
        .not('lon', 'is', null)
        .order('nome');

      // Fallback se le colonne telefono_ssn/telefono_lp non sono ancora state migrate
      if (error) {
        const fallback = await supabase
          .from('strutture')
          .select('id,nome,indirizzo,citta,zona,municipio,metro,asst,lat,lon')
          .not('lat', 'is', null)
          .not('lon', 'is', null)
          .order('nome');
        data = fallback.data as typeof data;
        error = fallback.error;
      }

      if (error) setErrore('Impossibile caricare le strutture.');
      else setStrutture((data || []) as Struttura[]);
      setCaricamento(false);
    })();
  }, []);

  useEffect(() => {
    const testo = query.trim();
    if (testo.length < 3) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSuggesting(true);
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(testo)}&suggestions=1`);
        const data = await res.json();
        setSuggestions(res.ok ? data.suggestions || [] : []);
      } catch {
        setSuggestions([]);
      } finally {
        setSuggesting(false);
      }
    }, 260);
    return () => clearTimeout(timer);
  }, [query]);

  // Aggiorna la lista risultati in tempo reale quando cambia lo slider del raggio
  useEffect(() => {
    if (!ricercaEseguita || !hasGeoCenter) return;
    setRisultati(
      strutture
        .map(s => ({ ...s, distanza_km: distanzaKm(centro, [s.lat, s.lon]) }))
        .filter(s => s.distanza_km! <= raggio)
        .sort((a, b) => a.distanza_km! - b.distanza_km!)
    );
  }, [raggio, centro, hasGeoCenter, ricercaEseguita, strutture]);

  const descrizione = useMemo(
    () => `${risultati.length} struttur${risultati.length === 1 ? 'a trovata' : 'e trovate'}`,
    [risultati.length]
  );

  async function cerca(suggestion?: Suggestion) {
    const testo = (suggestion?.label || query).trim();
    setErrore('');
    setRicercaEseguita(true);
    setSuggestions([]);
    if (!testo) return;

    let nuovoCentro: [number, number] | null = suggestion ? [suggestion.lat, suggestion.lon] : null;
    if (!nuovoCentro) {
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(testo)}`);
        const geo = await res.json();
        if (res.ok && typeof geo.lat === 'number' && typeof geo.lon === 'number') {
          nuovoCentro = [geo.lat, geo.lon];
        }
      } catch {
        // fallback ricerca testuale locale
      }
    }

    if (nuovoCentro) {
      setCentro(nuovoCentro);
      setHasGeoCenter(true);
      setRisultati(
        strutture
          .map(s => ({ ...s, distanza_km: distanzaKm(nuovoCentro, [s.lat, s.lon]) }))
          .filter(s => s.distanza_km! <= raggio)
          .sort((a, b) => a.distanza_km! - b.distanza_km!)
      );
      return;
    }

    setHasGeoCenter(false);
    const norm = testo.toLowerCase();
    const local = strutture.filter(s =>
      [s.nome, s.indirizzo, s.citta, s.zona, s.metro, s.asst]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(norm)
    );
    setRisultati(local);
    if (!local.length) setErrore('Nessun risultato. Prova “San Siro”, “Via Montenapoleone” o un quartiere.');
  }

  async function submitChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdSaving(true);
    setPwdMsg('');
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwdMsg(data.error || 'Errore durante il cambio password.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setShowPwdModal(false);
    } catch {
      setPwdMsg('Errore di rete.');
    } finally {
      setPwdSaving(false);
    }
  }

  return (
    <main style={{ minHeight: '100vh', background: '#f4f7fb', color: '#14213d', fontFamily: 'Inter,ui-sans-serif,system-ui' }}>
      <style>{`
        .ssn-v2-layout { display: grid; grid-template-columns: 440px minmax(0, 1fr); height: calc(100vh - 82px); }
        .ssn-v2-map { position: relative; padding: 18px; background: #eef3f7; min-height: 0; }
        @media (max-width: 860px) {
          .ssn-v2-layout { grid-template-columns: 1fr; height: auto; }
          .ssn-v2-map { height: 420px; padding: 12px; }
        }
      `}</style>

      <header style={{ minHeight: 82, padding: '12px 24px', background: 'rgba(255,255,255,.96)', borderBottom: '1px solid #e8edf4', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, position: 'sticky', top: 0, zIndex: 1000, boxShadow: '0 8px 30px rgba(28,49,82,.04)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 42, height: 42, borderRadius: 13, background: 'linear-gradient(135deg,#08a56c,#08785a)', display: 'grid', placeItems: 'center', color: 'white', fontWeight: 900, boxShadow: '0 10px 24px rgba(8,165,108,.18)' }}>
            SSN
          </div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 850, letterSpacing: '-.02em' }}>Strutture Sanitarie</div>
            <div style={{ fontSize: 12, color: '#7b8da8', marginTop: 2 }}>Milano · Servizio Sanitario Regionale</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {isAdmin && (
            <a href="/account-admin" style={{ border: '1px solid #d1f0e2', background: '#eaf8f2', borderRadius: 10, padding: '9px 13px', color: '#07885b', fontWeight: 700, fontSize: 13, textDecoration: 'none' }}>
              🛡️ Admin
            </a>
          )}
          <button type="button" onClick={() => { setPwdMsg(''); setShowPwdModal(true); }} style={{ border: '1px solid #dde5ef', background: '#fff', borderRadius: 10, padding: '9px 13px', color: '#536780', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
            🔑 Password
          </button>
          <button type="button" onClick={onLogout} style={{ border: '1px solid #dde5ef', background: '#fff', borderRadius: 10, padding: '9px 13px', color: '#536780', fontWeight: 750, fontSize: 13, cursor: 'pointer' }}>
            Esci · {nome}
          </button>
        </div>
      </header>

      <div className="ssn-v2-layout">
        <aside style={{ background: '#fff', borderRight: '1px solid #e7edf5', overflowY: 'auto', zIndex: 20 }}>
          <form onSubmit={e => { e.preventDefault(); void cerca(); }} style={{ padding: '24px 24px 20px', borderBottom: '1px solid #edf1f6' }}>
            <div style={{ fontSize: 12, fontWeight: 850, color: '#71849f', letterSpacing: '0.11em', marginBottom: 10 }}>CERCA NELL’AREA</div>
            <div style={{ position: 'relative' }}>
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Indirizzo, zona o struttura" style={{ width: '100%', boxSizing: 'border-box', border: '1px solid #dce4ee', borderRadius: 14, padding: '15px 46px 15px 15px', outline: 'none', fontSize: 15, background: '#fbfcfe' }} />
              <span style={{ position: 'absolute', right: 15, top: 14, color: '#0aa16d', fontWeight: 900 }}>{suggesting ? '…' : '⌕'}</span>
              {suggestions.length > 0 && (
                <div style={{ position: 'absolute', top: 'calc(100% + 8px)', left: 0, right: 0, background: '#fff', border: '1px solid #dfe7f1', borderRadius: 14, padding: 6, boxShadow: '0 18px 50px rgba(31,52,86,.16)', zIndex: 100 }}>
                  {suggestions.map((item, index) => (
                    <button type="button" key={`${item.label}-${index}`} onClick={() => { setQuery(item.label); void cerca(item); }} style={{ width: '100%', textAlign: 'left', border: 0, background: 'transparent', borderRadius: 9, padding: '11px 12px', color: '#30425d', cursor: 'pointer', fontWeight: 650 }}>
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 20 }}>
              <span style={{ fontSize: 12, fontWeight: 850, color: '#71849f', letterSpacing: '0.08em' }}>RAGGIO</span>
              <span style={{ background: '#eaf8f2', color: '#07885b', border: '1px solid #d1f0e2', borderRadius: 8, padding: '7px 10px', fontSize: 13, fontWeight: 850 }}>{raggio} km</span>
            </div>
            <input aria-label="Raggio" type="range" min="1" max="30" value={raggio} onChange={e => setRaggio(Number(e.target.value))} style={{ width: '100%', margin: '12px 0', accentColor: '#08a56c' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#98a7ba', fontSize: 11, fontWeight: 750 }}><span>1 km</span><span>15 km</span><span>30 km</span></div>
            <button disabled={caricamento} type="submit" style={{ width: '100%', marginTop: 18, border: 0, borderRadius: 13, padding: '15px 18px', background: 'linear-gradient(135deg,#12ae78,#07845b)', color: '#fff', fontWeight: 850, fontSize: 15, boxShadow: '0 12px 28px rgba(8,165,108,.20)', cursor: 'pointer' }}>
              {caricamento ? 'Caricamento…' : 'Cerca strutture'}
            </button>
          </form>

          <div style={{ padding: '20px 24px' }}>
            {!ricercaEseguita ? (
              <div style={{ textAlign: 'center', padding: '48px 10px', color: '#8191a7' }}>
                <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#eef8f4', display: 'grid', placeItems: 'center', margin: '0 auto 14px', fontSize: 30 }}>⌖</div>
                <h2 style={{ fontSize: 17, color: '#3c4d64' }}>Seleziona un punto</h2>
                <p style={{ fontSize: 13, lineHeight: 1.6 }}>Inserisci un indirizzo o una zona. Visualizzeremo solo le strutture dentro il raggio scelto.</p>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <h2 style={{ margin: 0, fontSize: 17, color: '#30425d' }}>{descrizione}</h2>
                  <span style={{ fontSize: 12, fontWeight: 800, color: '#07885b' }}>{raggio} km</span>
                </div>
                {errore && <p style={{ color: '#b42318', fontSize: 13 }}>{errore}</p>}
                <div style={{ display: 'grid', gap: 10, maxHeight: 'calc(100vh - 410px)', overflowY: 'auto' }}>
                  {risultati.map(s => {
                    const badges = parseMetroBadges(s.metro);
                    return (
                      <article key={s.id} style={{ border: '1px solid #e4eaf2', borderRadius: 13, padding: '14px 15px', background: '#fff', boxShadow: '0 5px 18px rgba(38,61,91,.035)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                          <strong style={{ fontSize: 14, color: '#24364e' }}>{s.nome}</strong>
                          {typeof s.distanza_km === 'number' && (
                            <span style={{ whiteSpace: 'nowrap', fontSize: 12, fontWeight: 850, color: '#07885b' }}>
                              {s.distanza_km.toFixed(1)} km
                            </span>
                          )}
                        </div>
                        <p style={{ margin: '5px 0 0', fontSize: 12, color: '#72839a', lineHeight: 1.5 }}>
                          {s.indirizzo}{s.citta ? `, ${s.citta}` : ''}
                        </p>

                        {(s.zona || (s.municipio && s.municipio !== '/')) && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 7, alignItems: 'center' }}>
                            {s.zona && (
                              <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 6, fontSize: 11, fontWeight: 700, background: '#f1f5f9', color: '#334155' }}>
                                📍 {s.zona}
                              </span>
                            )}
                            {s.municipio && s.municipio !== '/' && (
                              <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 6, fontSize: 11, fontWeight: 700, background: '#f8fafc', color: '#64748b', border: '1px solid #e2e8f0' }}>
                                {s.municipio}
                              </span>
                            )}
                          </div>
                        )}

                        {badges.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 7, alignItems: 'center' }}>
                            {badges.map(b => (
                              <span
                                key={b.label}
                                style={{
                                  display: 'inline-block',
                                  padding: '2px 8px',
                                  borderRadius: 6,
                                  fontSize: 11,
                                  fontWeight: 800,
                                  background: b.bg,
                                  color: b.color,
                                }}
                              >
                                {b.label}
                              </span>
                            ))}
                          </div>
                        )}

                        {(s.telefono_ssn || s.telefono_lp) && (
                          <div style={{ marginTop: 9, paddingTop: 8, borderTop: '1px solid #f1f5f9', display: 'grid', gap: 4, fontSize: 12 }}>
                            {s.telefono_ssn && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <span style={{ background: '#eaf8f2', color: '#07885b', padding: '2px 6px', borderRadius: 5, fontWeight: 800, fontSize: 10 }}>SSN</span>
                                <span style={{ color: '#334155', fontWeight: 600 }}>{s.telefono_ssn}</span>
                              </div>
                            )}
                            {s.telefono_lp && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <span style={{ background: '#eff6ff', color: '#1d4ed8', padding: '2px 6px', borderRadius: 5, fontWeight: 800, fontSize: 10 }}>LP / Privato</span>
                                <span style={{ color: '#334155', fontWeight: 600 }}>{s.telefono_lp}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </aside>

        <section className="ssn-v2-map">
          <div style={{ height: '100%', borderRadius: 22, overflow: 'hidden', boxShadow: '0 16px 48px rgba(29,48,77,.12)', border: '1px solid rgba(255,255,255,.8)' }}>
            <Mappa centro={centro} raggio={raggio} strutture={risultati} />
          </div>
        </section>
      </div>

      {showPwdModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.6)', display: 'grid', placeItems: 'center', padding: 20, zIndex: 2000 }}>
          <form onSubmit={submitChangePassword} style={{ width: 'min(420px, 100%)', background: '#fff', borderRadius: 20, padding: 28, display: 'grid', gap: 14, boxShadow: '0 24px 60px rgba(2,6,23,0.28)' }}>
            <h2 style={{ margin: 0, fontSize: 20, color: '#14213d' }}>🔑 Cambia password</h2>
            {mustChangePassword && <p style={{ margin: 0, fontSize: 13, color: '#b45309' }}>È richiesto il cambio password prima di continuare.</p>}
            <input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} placeholder="Password attuale" required style={{ padding: '12px 14px', borderRadius: 10, border: '1px solid #d7e0eb', fontSize: 14 }} />
            <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="Nuova password (min 10 car., Aa1)" required style={{ padding: '12px 14px', borderRadius: 10, border: '1px solid #d7e0eb', fontSize: 14 }} />
            {pwdMsg && <p style={{ margin: 0, fontSize: 13, color: '#b42318' }}>{pwdMsg}</p>}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              {!mustChangePassword && (
                <button type="button" onClick={() => setShowPwdModal(false)} style={{ padding: '10px 14px', borderRadius: 10, border: '1px solid #dde5ef', background: '#fff', cursor: 'pointer', fontWeight: 600 }}>
                  Annulla
                </button>
              )}
              <button disabled={pwdSaving} type="submit" style={{ padding: '10px 16px', borderRadius: 10, border: 0, background: '#08a56c', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
                {pwdSaving ? 'Salvataggio…' : 'Salva password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
