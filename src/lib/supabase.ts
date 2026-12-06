import { createClient } from '@supabase/supabase-js';

const configuredSupabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
const supabaseUrl = import.meta.env.PROD
  ? `${window.location.origin}/api/supabase`
  : configuredSupabaseUrl;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

// The app shows setup instructions before mounting data-driven controls when
// configuration is absent. Avoid throwing during module import on first deploy.
export const supabase = createClient(
  supabaseUrl || 'https://missing-configuration.supabase.co',
  supabaseAnonKey || 'missing-configuration',
);
