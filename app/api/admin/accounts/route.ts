import { NextResponse } from 'next/server';
import { getSession, getSupabase } from '@/lib/serverAccounts';
import { hashPassword, formatDisplayName, normalizeName, passwordPolicy } from '@/lib/accounts';

export const dynamic = 'force-dynamic';

async function requireAdmin(req: Request) {
  const sessionData = await getSession(req);
  if (!sessionData || sessionData.user.role !== 'admin') return null;
  return sessionData;
}

export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return NextResponse.json({ error: 'Non autorizzato.' }, { status: 403 });
  const supabase = getSupabase();
  if (!supabase) return NextResponse.json({ error: 'Database non configurato.' }, { status: 500 });

  const [{ data: users }, { data: audit }] = await Promise.all([
    supabase.from('app_users').select('id,nome,cognome,role,active,must_change_password,created_at,updated_at,last_login_at').order('cognome'),
    supabase.from('app_login_audit').select('id,nome,cognome,ip,user_agent,success,reason,created_at').order('created_at', { ascending: false }).limit(100),
  ]);
  return NextResponse.json({ ok: true, users: users || [], audit: audit || [] });
}

export async function POST(req: Request) {
  if (!(await requireAdmin(req))) return NextResponse.json({ error: 'Non autorizzato.' }, { status: 403 });
  const body = await req.json();
  const action = String(body.action || '');
  const displayNome = formatDisplayName(String(body.nome || ''));
  const displayCognome = formatDisplayName(String(body.cognome || ''));
  const nome = normalizeName(displayNome);
  const cognome = normalizeName(displayCognome);
  const password = String(body.password || '');
  const userId = String(body.userId || '');
  const supabase = getSupabase();
  if (!supabase) return NextResponse.json({ error: 'Database non configurato.' }, { status: 500 });

  if (action === 'create') {
    const policyError = passwordPolicy(password);
    if (!nome || !cognome) return NextResponse.json({ error: 'Nome e cognome sono obbligatori.' }, { status: 400 });
    if (policyError) return NextResponse.json({ error: policyError }, { status: 400 });
    const credentials = hashPassword(password);
    const { error } = await supabase.from('app_users').insert([{
      nome: displayNome, cognome: displayCognome,
      nome_normalized: nome,
      cognome_normalized: cognome,
      password_hash: credentials.hash,
      password_salt: credentials.salt,
      role: 'user', active: true, must_change_password: false,
    }]);
    if (error) return NextResponse.json({ error: error.message.includes('unique') ? 'Esiste già un account con nome e cognome.' : error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (!userId) return NextResponse.json({ error: 'User ID mancante.' }, { status: 400 });

  // Protezione: non permette di disattivare o cancellare account admin
  if (action === 'disable' || action === 'delete') {
    const { data: target } = await supabase.from('app_users').select('role').eq('id', userId).maybeSingle();
    if (target?.role === 'admin') {
      return NextResponse.json({ error: 'Non è possibile disattivare o cancellare un account amministratore.' }, { status: 403 });
    }
  }

  if (action === 'reset-password') {
    const policyError = passwordPolicy(password);
    if (policyError) return NextResponse.json({ error: policyError }, { status: 400 });
    const credentials = hashPassword(password);
    const { error } = await supabase.from('app_users').update({ password_hash: credentials.hash, password_salt: credentials.salt, must_change_password: false }).eq('id', userId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await supabase.from('app_sessions').update({ revoked_at: new Date().toISOString() }).eq('user_id', userId);
    return NextResponse.json({ ok: true });
  }

  if (action === 'disable' || action === 'enable') {
    const active = action === 'enable';
    const { error } = await supabase.from('app_users').update({ active }).eq('id', userId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!active) await supabase.from('app_sessions').update({ revoked_at: new Date().toISOString() }).eq('user_id', userId);
    return NextResponse.json({ ok: true });
  }

  if (action === 'delete') {
    const { error } = await supabase.from('app_users').delete().eq('id', userId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === 'revoke-sessions') {
    const { error } = await supabase.from('app_sessions').update({ revoked_at: new Date().toISOString() }).eq('user_id', userId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Azione non valida.' }, { status: 400 });
}
