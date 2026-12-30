import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export const APP_ADMIN_EMAIL = 'kyawzinaung4105@gmail.com';
export type AppRole = 'viewer' | 'editor' | 'admin';

export function useAppAccess(enabled = true) {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [role, setRole] = useState<AppRole>('viewer');

  useEffect(() => {
    if (!enabled) { setAuthLoading(false); return; }
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        setSession(data.session);
        setAuthLoading(false);
      }
    }).catch(() => { if (mounted) setAuthLoading(false); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setRole('viewer');
      setSession(nextSession);
      setAuthLoading(false);
    });
    return () => { mounted = false; subscription.unsubscribe(); };
  }, [enabled]);

  useEffect(() => {
    let mounted = true;
    const resolveRole = async () => {
      setRole('viewer');
      if (!enabled) return;
      const email = session?.user.email?.trim().toLowerCase() ?? '';
      if (!email || !session?.user.email_confirmed_at) return;
      if (email === APP_ADMIN_EMAIL) { setRole('admin'); return; }
      const { data, error } = await supabase.from('app_editors').select('email').eq('email', email).maybeSingle();
      if (mounted) setRole(!error && data ? 'editor' : 'viewer');
    };
    void resolveRole();
    return () => { mounted = false; };
  }, [session, enabled]);

  return {
    email: session?.user.email ?? null,
    role,
    canEdit: role === 'admin' || role === 'editor',
    authLoading,
    signOut: () => supabase.auth.signOut(),
  };
}
