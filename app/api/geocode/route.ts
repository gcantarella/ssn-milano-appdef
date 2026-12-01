import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    street?: string;
    housenumber?: string;
    postcode?: string;
    city?: string;
    town?: string;
    village?: string;
    district?: string;
    county?: string;
    state?: string;
  };
}

function formatSuggestionLabel(props: PhotonFeature['properties']): string {
  if (!props) return '';
  const streetPart = [props.street, props.housenumber].filter(Boolean).join(' ').trim();
  const primary = streetPart || props.name || '';
  const locality = props.city || props.town || props.village || props.district || '';
  const parts = [primary, locality, props.postcode].filter(Boolean);
  return Array.from(new Set(parts)).join(', ');
}

async function queryPhoton(query: string, limit: number) {
  const url = new URL('https://photon.komoot.io/api/');
  // Bias su Milano per suggerimenti piu pertinenti
  url.searchParams.set('q', query.toLowerCase().includes('milano') ? query : `${query}, Milano, Italia`);
  url.searchParams.set('lat', '45.4642');
  url.searchParams.set('lon', '9.1900');
  url.searchParams.set('limit', String(limit));

  const response = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
    next: { revalidate: 3600 },
  });

  if (!response.ok) {
    throw new Error(`Photon HTTP ${response.status}`);
  }

  const data = (await response.json()) as { features?: PhotonFeature[] };
  return data.features || [];
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get('q')?.trim() || '';
  const wantSuggestions = searchParams.get('suggestions') === '1';

  if (!query) {
    return NextResponse.json({ error: 'Indirizzo mancante.' }, { status: 400 });
  }

  try {
    if (wantSuggestions) {
      const features = await queryPhoton(query, 6);
      const seen = new Set<string>();
      const suggestions: Array<{ label: string; lat: number; lon: number }> = [];

      for (const feature of features) {
        const coords = feature.geometry?.coordinates;
        if (!coords || coords.length < 2) continue;
        const label = formatSuggestionLabel(feature.properties) || query;
        const key = label.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        suggestions.push({ label, lat: coords[1], lon: coords[0] });
        if (suggestions.length >= 5) break;
      }

      return NextResponse.json({ suggestions });
    }

    const features = await queryPhoton(query, 1);
    const coordinates = features[0]?.geometry?.coordinates;
    if (!coordinates || coordinates.length < 2) {
      return NextResponse.json({ error: 'Localita non trovata.' }, { status: 404 });
    }

    return NextResponse.json({ lat: coordinates[1], lon: coordinates[0] });
  } catch {
    return NextResponse.json(
      { error: 'Servizio di geolocalizzazione non disponibile.' },
      { status: 502 }
    );
  }
}
