export interface MetroBadge {
  label: string;
  bg: string;
  color: string;
}

const METRO_COLORS: Record<string, { bg: string; color: string }> = {
  M1: { bg: '#dc2626', color: '#ffffff' },
  M2: { bg: '#16a34a', color: '#ffffff' },
  M3: { bg: '#facc15', color: '#111827' },
  M4: { bg: '#2563eb', color: '#ffffff' },
  M5: { bg: '#9333ea', color: '#ffffff' },
};

export function parseMetroBadges(metro: string | null | undefined): MetroBadge[] {
  if (!metro) return [];
  const raw = metro.toUpperCase();
  const badges: MetroBadge[] = [];
  const seen = new Set<string>();

  for (const line of ['M1', 'M2', 'M3', 'M4', 'M5']) {
    if (new RegExp(`\\b${line}\\b`).test(raw) && !seen.has(line)) {
      seen.add(line);
      badges.push({ label: line, ...METRO_COLORS[line] });
    }
  }

  if (/\bTRENO\b/.test(raw) && !seen.has('TRENO')) {
    seen.add('TRENO');
    badges.push({ label: 'Treno', bg: '#334155', color: '#ffffff' });
  }

  const tramMatch = raw.match(/LINEA\s+(\d+)\s+TRAM/);
  if (tramMatch) {
    badges.push({ label: `Tram ${tramMatch[1]}`, bg: '#475569', color: '#ffffff' });
  } else if (/\bTRAM\b/.test(raw)) {
    badges.push({ label: 'Tram', bg: '#475569', color: '#ffffff' });
  }

  const busMatch = raw.match(/LINEA\s+(?:BUS\s+)?(\d+)\s*(?:AUTOBUS)?/);
  if (busMatch && !tramMatch?.[1]?.includes(busMatch[1])) {
    badges.push({ label: `Bus ${busMatch[1]}`, bg: '#64748b', color: '#ffffff' });
  } else if (/\b(AUTOBUS|BUS)\b/.test(raw) && !raw.match(/LINEA\s+(?:BUS\s+)?\d+/)) {
    badges.push({ label: 'Bus', bg: '#64748b', color: '#ffffff' });
  }

  return badges;
}
