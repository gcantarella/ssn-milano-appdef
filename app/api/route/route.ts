import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

type TravelProfile = 'driving' | 'foot' | 'bike';

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const fromLat = Number(searchParams.get('fromLat'));
  const fromLon = Number(searchParams.get('fromLon'));
  const toLat = Number(searchParams.get('toLat'));
  const toLon = Number(searchParams.get('toLon'));
  const mode = (searchParams.get('mode') || 'driving') as TravelProfile;

  if (
    [fromLat, fromLon, toLat, toLon].some(v => Number.isNaN(v)) ||
    !['driving', 'foot', 'bike'].includes(mode)
  ) {
    return NextResponse.json({ error: 'Coordinate o modalità non valide.' }, { status: 400 });
  }

  const straightKm = haversineKm(fromLat, fromLon, toLat, toLon);

  try {
    const osrmProfile = mode === 'driving' ? 'car' : mode === 'bike' ? 'bike' : 'foot';
    const url = `https://router.project-osrm.org/route/v1/${osrmProfile}/${fromLon},${fromLat};${toLon},${toLat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { next: { revalidate: 1800 } });

    if (res.ok) {
      const data = (await res.json()) as {
        code?: string;
        routes?: Array<{
          distance?: number;
          duration?: number;
          geometry?: { coordinates?: Array<[number, number]> };
        }>;
      };

      const route = data.routes?.[0];
      if (data.code === 'Ok' && route && typeof route.distance === 'number') {
        const coords = (route.geometry?.coordinates || []).map(
          ([lon, lat]) => [lat, lon] as [number, number]
        );
        return NextResponse.json({
          distanceKm: route.distance / 1000,
          straightKm,
          durationMin: Math.max(1, Math.round((route.duration || 0) / 60)),
          geometry: coords,
          fallback: false,
        });
      }
    }
  } catch {
    // Fallback sotto in linea d'aria
  }

  const avgSpeedKmh = mode === 'driving' ? 28 : mode === 'bike' ? 15 : 4.5;
  return NextResponse.json({
    distanceKm: straightKm,
    straightKm,
    durationMin: Math.max(1, Math.round((straightKm / avgSpeedKmh) * 60)),
    geometry: [
      [fromLat, fromLon],
      [toLat, toLon],
    ],
    fallback: true,
  });
}
