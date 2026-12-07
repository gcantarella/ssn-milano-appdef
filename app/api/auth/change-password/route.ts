import { NextResponse } from 'next/server';
import { getSession, getSupabase } from '@/lib/serverAccounts';
import { hashPassword, passwordPolicy } from '@/lib/accounts';

export async function POST(req: Request) {
  const sessionData = await getSession(req);
  if (!sessionData) return NextResponse.json({ error: 'Non autenticato.' }, { status: 401 });

  const body = await req.json();
  const currentPassword = String(body.currentPassword || '');
  const newPassword = String(body.newPassword || '');
  const policyError = passwordPolicy(newPassword);
  if (policyError) return NextResponse.json({ error: policyError }, { status: 400 });

  const supabase = getSupabase();
  if (!supabase) return NextResponse.json({ error: 'Database non configurato.' }, { status: 500 });

  const { data: user } = await supabase
    .from('app_users')
    .select('password_hash,password_salt')
    .eq('id', sessionData.user.id)
    .maybeSingle();

  if (!user) return NextResponse.json({ error: 'Utente non trovato.' }, { status: 404 });

  const { verifyPassword } = await import('@/lib/accounts');
  if (!verifyPassword(currentPassword, user.password_salt, user.password_hash)) {
    return NextResponse.json({ error: 'Password attuale non valida.' }, { status: 401 });
  }

  const credentials = hashPassword(newPassword);
  const { error } = await supabase.from('app_users').update({
    password_hash: credentials.hash,
    password_salt: credentials.salt,
    must_change_password: false,
  }).eq('id', sessionData.user.id);

  if (error) return NextResponse.json({ error: 'Errore durante il cambio password.' }, { status: 500 });

  // Revoca tutte le altre sessioni attive dell'utente dopo il cambio password
  await supabase
    .from('app_sessions')
    .update({ revoked_at: new Date().toISOString() })
    .eq('user_id', sessionData.user.id)
    .neq('id', sessionData.session.id);

  return NextResponse.json({ ok: true });
}
