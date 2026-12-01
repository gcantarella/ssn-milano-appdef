import { NextResponse } from 'next/server';
import { getSession, getSupabase } from '@/lib/serverAccounts';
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

  // Estende la sessione corrente a 12 ore dopo l'attivazione del TOTP
  const extendedExpiry = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
  await supabase.from('app_sessions').update({ expires_at: extendedExpiry }).eq('id', sessionData.session.id);

  return NextResponse.json({ ok: true, enabled: true });
}
