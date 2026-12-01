import { NextResponse } from 'next/server';
import { getSupabase } from '@/lib/serverAccounts';
import { hashPassword, formatDisplayName, normalizeName, passwordPolicy } from '@/lib/accounts';

export async function POST(req: Request) {
  const bootstrapKey = process.env.BOOTSTRAP_ADMIN_KEY;
  const body = await req.json();
  if (!bootstrapKey || body.key !== bootstrapKey) return NextResponse.json({ error: 'Non autorizzato.' }, { status: 403 });

  const displayNome = formatDisplayName(String(body.nome || ''));
  const displayCognome = formatDisplayName(String(body.cognome || ''));
  const nome = normalizeName(displayNome);
  const cognome = normalizeName(displayCognome);
  const password = String(body.password || '');
  const policyError = passwordPolicy(password);
  if (!nome || !cognome) return NextResponse.json({ error: 'Nome e cognome sono obbligatori.' }, { status: 400 });
  if (policyError) return NextResponse.json({ error: policyError }, { status: 400 });

  const supabase = getSupabase();
  if (!supabase) return NextResponse.json({ error: 'Database non configurato.' }, { status: 500 });

  const { data: existing } = await supabase.from('app_users').select('id').eq('role', 'admin').limit(1).maybeSingle();
  if (existing) return NextResponse.json({ error: 'Esiste già un account admin.' }, { status: 409 });

  const credentials = hashPassword(password);
  const { error } = await supabase.from('app_users').insert([{
    nome: displayNome, cognome: displayCognome,
    nome_normalized: nome,
    cognome_normalized: cognome,
    password_hash: credentials.hash,
    password_salt: credentials.salt,
    role: 'admin', active: true, must_change_password: false,
  }]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
