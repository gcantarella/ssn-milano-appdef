import { NextResponse } from 'next/server';
import { getSession, getSupabase } from '@/lib/serverAccounts';
import { createSessionToken, getClientIp, hashSessionToken } from '@/lib/accounts';
import { createTotpSecret, verifyTotp } from '@/lib/totp';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const sessionData = await getSession(req, { allowPendingTotp: true });
  if (!sessionData || sessionData.user.role !== 'admin') {
    return NextResponse.json({ error: 'Non autorizzato.' }, { status: 403 });
  }

  const supabase = getSupabase();
  if (!supabase) return NextResponse.json({ error: 'Database non configurato.' }, { status: 500 });

  const { data: user } = await supabase
    .from('app_users')
    .select('totp_secret,totp_enabled')
    .eq('id', sessionData.user.id)
    .maybeSingle();

  let secret = user?.totp_secret as string | null;
  if (!secret) {
    secret = createTotpSecret();
    await supabase.from('app_users').update({ totp_secret: secret, totp_enabled: false }).eq('id', sessionData.user.id);
  }

  const label = encodeURIComponent(`gestioneiagiovanni@gmail.com`);
  const issuer = encodeURIComponent('SSN Milano');
  const otpauth = `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;

  return NextResponse.json({ ok: true, enabled: !!user?.totp_enabled, secret, otpauth });
}

export async function POST(req: Request) {
  const sessionData = await getSession(req, { allowPendingTotp: true });
  if (!sessionData || sessionData.user.role !== 'admin') {
    return NextResponse.json({ error: 'Non autorizzato.' }, { status: 403 });
  }

  const body = await req.json();
  const code = String(body.code || '').trim();
  const supabase = getSupabase();
  if (!supabase) return NextResponse.json({ error: 'Database non configurato.' }, { status: 500 });

  const { data: user } = await supabase
    .from('app_users')
    .select('totp_secret')
    .eq('id', sessionData.user.id)
    .maybeSingle();

  if (!user?.totp_secret) {
    return NextResponse.json({ error: 'Configurazione TOTP non avviata.' }, { status: 400 });
  }
  if (!verifyTotp(user.totp_secret, code)) {
    return NextResponse.json({ error: 'Codice TOTP non valido.' }, { status: 401 });
  }

  const { error } = await supabase
    .from('app_users')
    .update({ totp_enabled: true })
    .eq('id', sessionData.user.id);

  if (error) return NextResponse.json({ error: 'Impossibile attivare TOTP.' }, { status: 500 });

  // Sostituisce la sessione temporanea con una sessione completa valida 6 ore
  const sessionTtlSeconds = 6 * 60 * 60;
  const newToken = createSessionToken();
  const extendedExpiry = new Date(Date.now() + sessionTtlSeconds * 1000).toISOString();

  await supabase.from('app_sessions').update({ revoked_at: new Date().toISOString() }).eq('id', sessionData.session.id);
  await supabase.from('app_sessions').insert([{
    user_id: sessionData.user.id,
    token_hash: hashSessionToken(newToken),
    ip: getClientIp(req),
    user_agent: req.headers.get('user-agent') || null,
    expires_at: extendedExpiry,
  }]);

  const response = NextResponse.json({ ok: true, enabled: true });
  response.cookies.set('ssn_session', newToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: sessionTtlSeconds,
  });
  return response;
}
