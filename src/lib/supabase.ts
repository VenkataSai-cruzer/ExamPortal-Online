import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabaseConfigured = Boolean(url && anonKey);
// Anon key is safe in the browser: Row Level Security protects the data.
export const supabase = createClient(url ?? 'http://localhost', anonKey ?? 'anon-key-not-set');
