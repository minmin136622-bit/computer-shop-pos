import { createClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL || import.meta.env.SUPABASE_URL) as string | undefined;
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.SUPABASE_ANON_KEY) as string | undefined;

if (!url || !anonKey) throw new Error('Supabase configuration is missing');

export const supabase = createClient(url, anonKey);
export const ALLOWED_EMAIL = 'tclt5659@gmail.com';
