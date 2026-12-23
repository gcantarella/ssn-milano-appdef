'use client';

import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useEffect, useMemo } from 'react';
import { parseMetroBadges } from '@/lib/metroBadges';

export interface MappaStruttura {
  id: number;
  nome: string;
  indirizzo: string;
  citta?: string;
  zona?: string | null;
  municipio?: string | null;
  metro?: string | null;
  asst?: string | null;
  telefono_ssn?: string | null;
  telefono_lp?: string | null;
  lat: number;
  lon: number;
  distanza_km?: number;
}

export interface RouteOverlay {
  from: [number, number];
  to: [number, number];
  fromLabel?: string;
  toLabel?: string;
  geometry: [number, number][];
}

const centerIcon = L.divIcon({
  className: '',
  html: '<div style="width:18px;height:18px;border-radius:50%;background:#0a9b70;border:4px solid white;box-shadow:0 5px 16px rgba(4,102,72,.35)"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

const pointAIcon = L.divIcon({
  className: '',
  html: '<div style="width:26px;height:26px;border-radius:50%;background:#0a9b70;color:white;border:3px solid white;display:grid;place-items:center;font-weight:900;font-size:12px;box-shadow:0 5px 16px rgba(4,102,72,.4)">A</div>',
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

const pointBIcon = L.divIcon({
  className: '',
  html: '<div style="width:26px;height:26px;border-radius:50%;background:#dc2626;color:white;border:3px solid white;display:grid;place-items:center;font-weight:900;font-size:12px;box-shadow:0 5px 16px rgba(220,38,38,.4)">B</div>',
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

const facilityIcon = L.divIcon({
  className: '',
  html: '<div style="width:32px;height:32px;border-radius:50% 50% 50% 8px;transform:rotate(-45deg);background:linear-gradient(135deg,#168bea,#0759a8);border:3px solid white;box-shadow:0 8px 20px rgba(16,84,150,.28)"><div style="width:10px;height:10px;border-radius:50%;background:white;position:absolute;left:8px;top:8px"></div></div>',
  iconSize: [32, 32],
  iconAnchor: [16, 31],
  popupAnchor: [0, -28],
});

function firstDialable(raw: string): string {
  const match = raw.match(/\+?\d[\d\s.\-/]{5,}/);
  return match ? match[0].replace(/[^\d+]/g, '') : '';
}

function UpdateMap({
  centro,
  raggio,
  focusedCoord,
  routeOverlay,
}: {
  centro: [number, number];
  raggio: number;
  focusedCoord?: [number, number] | null;
  routeOverlay?: RouteOverlay | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (routeOverlay && routeOverlay.geometry.length >= 2) {
      const bounds = L.latLngBounds(routeOverlay.geometry);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
      return;
    }
    if (focusedCoord) {
      map.flyTo(focusedCoord, 15, { duration: 0.7 });
      return;
    }
    map.flyTo(centro, raggio <= 5 ? 13 : raggio <= 10 ? 12 : raggio <= 20 ? 11 : 10, { duration: 0.8 });
  }, [centro, raggio, focusedCoord, routeOverlay, map]);

  return null;
}

export default function MappaV2({
  centro,
  raggio,
  strutture,
  focusedCoord,
  routeOverlay,
  onSelectForRoute,
}: {
  centro: [number, number];
  raggio: number;
  strutture: MappaStruttura[];
  focusedCoord?: [number, number] | null;
  routeOverlay?: RouteOverlay | null;
  onSelectForRoute?: (struttura: MappaStruttura) => void;
}) {
  const visible = useMemo(
    () => strutture.filter(s => typeof s.distanza_km !== 'number' || s.distanza_km <= raggio),
    [strutture, raggio]
  );

  return (
    <MapContainer center={centro} zoom={13} style={{ height: '100%', width: '100%', background: '#edf2f6' }}>
      <TileLayer
        attribution='&copy; OpenStreetMap contributors'
        url='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
      />
      <UpdateMap centro={centro} raggio={raggio} focusedCoord={focusedCoord} routeOverlay={routeOverlay} />

      {!routeOverlay && (
        <>
          <Circle
            center={centro}
            radius={raggio * 1000}
            pathOptions={{ color: '#09855d', fillColor: '#12ad78', fillOpacity: 0.08, weight: 2, dashArray: '8 8' }}
          />
          <Marker position={centro} icon={centerIcon}>
            <Popup><strong>Punto di ricerca</strong></Popup>
          </Marker>
        </>
      )}

      {routeOverlay && (
        <>
          <Polyline
            positions={routeOverlay.geometry}
            pathOptions={{ color: '#07885b', weight: 5, opacity: 0.85 }}
          />
          <Marker position={routeOverlay.from} icon={pointAIcon}>
            <Popup><strong>Partenza (A)</strong><br />{routeOverlay.fromLabel || 'Punto A'}</Popup>
          </Marker>
          <Marker position={routeOverlay.to} icon={pointBIcon}>
            <Popup><strong>Destinazione (B)</strong><br />{routeOverlay.toLabel || 'Punto B'}</Popup>
          </Marker>
        </>
      )}

      {!routeOverlay &&
        visible.map(s => {
          const badges = parseMetroBadges(s.metro);
          const ssnDial = s.telefono_ssn ? firstDialable(s.telefono_ssn) : '';
          const lpDial = s.telefono_lp ? firstDialable(s.telefono_lp) : '';

          return (
            <Marker key={s.id} position={[s.lat, s.lon]} icon={facilityIcon}>
              <Popup minWidth={245}>
                <div style={{ fontFamily: 'Inter,system-ui', padding: '3px' }}>
                  <strong style={{ color: '#183650', fontSize: 14 }}>{s.nome}</strong>
                  <p style={{ margin: '5px 0', color: '#65758a', fontSize: 12, lineHeight: 1.45 }}>
                    {s.indirizzo}{s.citta ? `, ${s.citta}` : ''}
                  </p>

                  {(s.zona || (s.municipio && s.municipio !== '/')) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, margin: '5px 0' }}>
                      {s.zona && (
                        <span style={{ display: 'inline-block', padding: '2px 7px', borderRadius: 6, fontSize: 11, fontWeight: 700, background: '#f1f5f9', color: '#334155' }}>
                          📍 {s.zona}
                        </span>
                      )}
                      {s.municipio && s.municipio !== '/' && (
                        <span style={{ display: 'inline-block', padding: '2px 7px', borderRadius: 6, fontSize: 11, fontWeight: 700, background: '#f8fafc', color: '#64748b', border: '1px solid #e2e8f0' }}>
                          {s.municipio}
                        </span>
                      )}
                    </div>
                  )}

                  {badges.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, margin: '6px 0' }}>
                      {badges.map(b => (
                        <span
                          key={b.label}
                          style={{
                            display: 'inline-block',
                            padding: '2px 7px',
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
                    <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px solid #e2e8f0', display: 'grid', gap: 3, fontSize: 12 }}>
                      {s.telefono_ssn && (
                        <div>
                          <strong style={{ color: '#07885b' }}>SSN:</strong>{' '}
                          {ssnDial ? (
                            <a href={`tel:${ssnDial}`} style={{ color: '#1e293b', fontWeight: 600, textDecoration: 'underline' }}>
                              {s.telefono_ssn}
                            </a>
                          ) : (
                            <span style={{ color: '#1e293b', fontWeight: 600 }}>{s.telefono_ssn}</span>
                          )}
                        </div>
                      )}
                      {s.telefono_lp && (
                        <div>
                          <strong style={{ color: '#1d4ed8' }}>LP / Privato:</strong>{' '}
                          {lpDial ? (
                            <a href={`tel:${lpDial}`} style={{ color: '#1e293b', fontWeight: 600, textDecoration: 'underline' }}>
                              {s.telefono_lp}
                            </a>
                          ) : (
                            <span style={{ color: '#1e293b', fontWeight: 600 }}>{s.telefono_lp}</span>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {typeof s.distanza_km === 'number' && (
                    <div style={{ marginTop: 6 }}>
                      <span style={{ color: '#07885b', fontWeight: 800, fontSize: 12 }}>
                        {s.distanza_km.toFixed(1)} km dall’area
                      </span>
                    </div>
                  )}

                  {onSelectForRoute && (
                    <button
                      type="button"
                      onClick={() => onSelectForRoute(s)}
                      style={{
                        marginTop: 8,
                        width: '100%',
                        padding: '6px 10px',
                        borderRadius: 7,
                        border: '1px solid #d1f0e2',
                        background: '#eaf8f2',
                        color: '#07885b',
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: 'pointer',
                      }}
                    >
                      🧭 Calcola percorso per questa struttura
                    </button>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}
    </MapContainer>
  );
}
