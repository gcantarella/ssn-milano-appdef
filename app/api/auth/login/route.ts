import { NextResponse } from 'next/server';
import { getSupabase } from '@/lib/serverAccounts';
import { createSessionToken, getClientIp, hashSessionToken, normalizeName, verifyPassword } from '@/lib/accounts';

export const dynamic = 'force-dynamic';

const SESSION_TTL_SECONDS = 6 * 60 * 60;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_FAILS = 8;

export async function POST(req: Request) {
  const body = await req.json();
  const nome = normalizeName(String(body.nome || ''));
  const cognome = normalizeName(String(body.cognome || ''));
  const password = String(body.password || '');

  if (!nome || !cognome || !password) {
    return NextResponse.json({ error: 'Nome, cognome e password sono obbligatori.' }, { status: 400 });
  }

  const supabase = getSupabase();
  if (!supabase) return NextResponse.json({ error: 'Database non configurato.' }, { status: 500 });

  const ip = getClientIp(req);
  const ua = req.headers.get('user-agent') || null;
  const windowStart = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString();

  // Protezione brute-force: controlla tentativi falliti recenti per account o IP
  const { count: accountFails } = await supabase
    .from('app_login_audit')
    .select('id', { count: 'exact', head: true })
    .eq('nome', nome)
    .eq('cognome', cognome)
    .eq('success', false)
    .gte('created_at', windowStart);

  let ipFails = 0;
  if (ip) {
    const { count } = await supabase
      .from('app_login_audit')
      .select('id', { count: 'exact', head: true })
      .eq('ip', ip)
      .eq('success', false)
      .gte('created_at', windowStart);
    ipFails = count || 0;
  }

  if ((accountFails || 0) >= RATE_LIMIT_MAX_FAILS || ipFails >= RATE_LIMIT_MAX_FAILS * 2) {
    return NextResponse.json(
      { error: 'Troppi tentativi falliti. Riprova tra qualche minuto.' },
      { status: 429 }
    );
  }

  const { data: user, error: userError } = await supabase
    .from('app_users')
    .select('id,nome,cognome,password_hash,password_salt,role,active,must_change_password,totp_secret,totp_enabled')
    .eq('nome_normalized', nome)
    .eq('cognome_normalized', cognome)
    .maybeSingle();

  if (userError) {
    console.error('Errore query app_users in login:', userError.message);
    return NextResponse.json({ error: 'Errore database durante la verifica account.' }, { status: 500 });
  }

  const passwordValid = !!user && !!user.active && verifyPassword(password, user.password_salt, user.password_hash);

  if (!passwordValid || !user) {
    await supabase.from('app_login_audit').insert([{
      user_id: user?.id || null,
      nome,
      cognome,
      ip,
      user_agent: ua,
      success: false,
      reason: !user ? 'account_not_found' : !user.active ? 'account_disabled' : 'invalid_password',
    }]);
    return NextResponse.json({ error: 'Credenziali non valide o account disattivato.' }, { status: 401 });
  }

  const totpCode = String(body.totp || '').trim();
  if (user.role === 'admin') {
    if (!user.totp_enabled || !user.totp_secret) {
      const setupToken = createSessionToken();
      const setupExpiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      await supabase.from('app_sessions').insert([{
        user_id: user.id,
        token_hash: hashSessionToken(setupToken),
        ip,
        user_agent: ua,
        expires_at: setupExpiresAt,
      }]);
      const setupResponse = NextResponse.json({ ok: false, totpSetupRequired: true, userId: user.id }, { status: 403 });
      setupResponse.cookies.set('ssn_session', setupToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 10 * 60,
      });
      return setupResponse;
    }

    const { verifyTotp } = await import('@/lib/totp');
    if (!verifyTotp(user.totp_secret, totpCode)) {
      await supabase.from('app_login_audit').insert([{
        user_id: user.id,
        nome,
        cognome,
        ip,
        user_agent: ua,
        success: false,
        reason: 'invalid_totp',
      }]);
      return NextResponse.json({ error: 'Codice autenticatore non valido.', totpRequired: true }, { status: 401 });
    }
  }

  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
  const { error: sessionError } = await supabase.from('app_sessions').insert([{
    user_id: user.id,
    token_hash: hashSessionToken(token),
    ip,
    user_agent: ua,
    expires_at: expiresAt,
  }]);

  if (sessionError) return NextResponse.json({ error: 'Impossibile creare la sessione.' }, { status: 500 });

  await Promise.all([
    supabase.from('app_login_audit').insert([{
      user_id: user.id,
      nome,
      cognome,
      ip,
      user_agent: ua,
      success: true,
      reason: null,
    }]),
    supabase.from('app_users').update({
      last_login_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq('id', user.id),
  ]);

  const response = NextResponse.json({ ok: true, role: user.role, mustChangePassword: user.must_change_password });
  response.cookies.set('ssn_session', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
  return response;
}
