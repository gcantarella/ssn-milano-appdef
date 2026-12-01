import { NextResponse } from 'next/server';
import { getSupabase } from '@/lib/serverAccounts';
import { hashSessionToken } from '@/lib/accounts';

export async function POST(req: Request) {
  const cookie = req.headers.get('cookie') || '';
  const match = cookie.split(';').map(v => v.trim()).find(v => v.startsWith('ssn_session='));

  if (match) {
    const token = decodeURIComponent(match.slice('ssn_session='.length));
    const supabase = getSupabase();
    if (supabase && token) {
      await supabase.from('app_sessions').update({ revoked_at: new Date().toISOString() }).eq('token_hash', hashSessionToken(token));
    }
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set('ssn_session', '', { httpOnly: true, expires: new Date(0), path: '/' });
  return response;
}
