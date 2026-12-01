import { createClient } from '@supabase/supabase-js';
import { hashSessionToken } from './accounts';

export function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key && !key.includes('<') ? createClient(url, key) : null;
}

export async function getSession(req: Request, options?: { allowPendingTotp?: boolean }) {
  const cookieHeader = req.headers.get('cookie') || '';
  const cookiePair = cookieHeader
    .split(';')
    .map(value => value.trim())
    .find(value => value.startsWith('ssn_session='));

  if (!cookiePair) return null;

  const token = decodeURIComponent(cookiePair.slice('ssn_session='.length));
  if (!token) return null;

  const supabase = getSupabase();
  if (!supabase) return null;

  const tokenHash = hashSessionToken(token);
  const { data: session, error } = await supabase
    .from('app_sessions')
    .select('id,user_id,expires_at,revoked_at,app_users(id,nome,cognome,role,active,must_change_password,totp_enabled)')
    .eq('token_hash', tokenHash)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (error || !session) return null;

  const user = Array.isArray(session.app_users) ? session.app_users[0] : session.app_users;
  if (!user || !user.active) return null;

  if (user.role === 'admin' && !user.totp_enabled && !options?.allowPendingTotp) {
    return null;
  }

  return { session, user };
}
