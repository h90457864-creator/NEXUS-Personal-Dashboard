import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/types';

interface AuthContextValue {
  session: import('@supabase/supabase-js').Session | null;
  profile: Profile | null;
  loading: boolean;
  signUp: (email: string, password: string, displayName: string) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (password: string) => Promise<{ error: string | null }>;
  updateProfile: (updates: { display_name?: string; timezone?: string; theme?: string; avatar_url?: string | null }) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Incorrect email or password. Please try again.';
  if (m.includes('user already registered') || m.includes('already been registered')) return 'An account with this email already exists. Try signing in instead.';
  if (m.includes('rate limit')) return 'Too many attempts. Please wait a moment and try again.';
  if (m.includes('email not confirmed')) return 'Please confirm your email address before signing in.';
  if (m.includes('password should be at least')) return 'Your password is too short. Use at least 6 characters.';
  if (m.includes('failed to fetch') || m.includes('network')) return 'Network error. Check your connection and try again.';
  if (m.includes('database error saving new user')) return 'We could not create your account. Please try again in a moment.';
  return message;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<import('@supabase/supabase-js').Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const profileLoadedFor = useRef<string | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (!error) {
      setProfile(data as Profile | null);
      profileLoadedFor.current = userId;
    } else {
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) {
        void loadProfile(data.session.user.id);
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (nextSession) {
        // Wrapped to avoid deadlock inside the synchronous callback.
        void (async () => {
          if (event === 'SIGNED_OUT') return;
          await loadProfile(nextSession.user.id);
        })();
      } else {
        profileLoadedFor.current = null;
        setProfile(null);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [loadProfile]);

  const signUp: AuthContextValue['signUp'] = async (email, password, displayName) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName } },
      });
      if (error) return { error: friendlyAuthError(error.message), needsConfirmation: false };
      if (data.user && !data.session) return { error: null, needsConfirmation: true };
      return { error: null, needsConfirmation: false };
    } catch {
      return { error: 'Something went wrong. Please try again.', needsConfirmation: false };
    }
  };

  const signIn: AuthContextValue['signIn'] = async (email, password) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: friendlyAuthError(error.message) };
      return { error: null };
    } catch {
      return { error: 'Network error. Check your connection and try again.' };
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    profileLoadedFor.current = null;
    setProfile(null);
    setSession(null);
  };

  const resetPassword: AuthContextValue['resetPassword'] = async (email) => {
    try {
      const redirectTo = `${window.location.origin}/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) return { error: friendlyAuthError(error.message) };
      return { error: null };
    } catch {
      return { error: 'Network error. Check your connection and try again.' };
    }
  };

  const updatePassword: AuthContextValue['updatePassword'] = async (password) => {
    const { error } = await supabase.auth.updateUser({ password });
    return { error: error ? friendlyAuthError(error.message) : null };
  };

  const updateProfile: AuthContextValue['updateProfile'] = async (updates) => {
    if (!session?.user) return { error: 'You are not signed in.' };
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', session.user.id)
      .select()
      .maybeSingle();
    if (error) return { error: error.message };
    if (data) setProfile(data as Profile);
    return { error: null };
  };

  return (
    <AuthContext.Provider
      value={{ session, profile, loading, signUp, signIn, signOut, resetPassword, updatePassword, updateProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
