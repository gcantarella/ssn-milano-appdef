import { NextResponse } from 'next/server';
import { getSession } from '@/lib/serverAccounts';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const sessionData = await getSession(req);
  if (!sessionData) return NextResponse.json({ error: 'Non autenticato.' }, { status: 401 });
  return NextResponse.json({ ok: true, user: sessionData.user });
}
