import { ALLOWED_EMAIL, supabase } from './supabase';
import { tr, type Lang } from './i18n';

export interface AuthResult {
  error?: string;
  message?: string;
}

export async function signIn(email: string, password: string, lang: Lang): Promise<AuthResult> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { error: mapAuthError(error.message, lang) };
  return {};
}

export async function signUp(email: string, password: string, lang: Lang): Promise<AuthResult> {
  if (email.trim().toLowerCase() !== ALLOWED_EMAIL) return { error: tr(lang, 'authBlocked') };
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
  if (error) return { error: mapAuthError(error.message, lang) };
  if (data.session) return {};
  return { message: tr(lang, 'authSignupOk') };
}

export function mapAuthError(message: string | undefined, lang: Lang): string {
  const m = message || '';
  if (m.includes('ခွင့်ပြုချက်')) return tr(lang, 'authBlocked');
  if (/invalid login credentials/i.test(m)) return tr(lang, 'errInvalidCredentials');
  if (/at least 6|password.*length|password should/i.test(m)) return tr(lang, 'errPasswordShort');
  if (/email not confirmed/i.test(m)) return tr(lang, 'errEmailNotConfirmed');
  if (/rate limit|too many/i.test(m)) return tr(lang, 'errRateLimited');
  if (/failed to fetch|networkerror/i.test(m)) return tr(lang, 'errNetwork');
  if (/already registered|already exists/i.test(m)) return tr(lang, 'errAlreadyRegistered');
  return tr(lang, 'errGeneric');
}
