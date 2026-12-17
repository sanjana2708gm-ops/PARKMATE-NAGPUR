import { normalizeSupabaseError } from '../lib/errors';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export async function getCurrentSessionAndProfile() {
  if (!isSupabaseConfigured) {
    return { user: null, profile: null };
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session?.user) {
    return { user: null, profile: null };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, role, created_at')
    .eq('id', session.user.id)
    .maybeSingle();

  return {
    user: session.user,
    profile: profile ?? { id: session.user.id, full_name: session.user.email, role: 'driver' },
  };
}

export async function signInWithPassword(email, password) {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.');
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) throw normalizeSupabaseError(error, 'Sign-in failed.');
  return data;
}

export async function signUpWithPassword(email, password, fullName) {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.');
  }

  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { full_name: fullName?.trim() || email.trim() },
    },
  });

  if (error) throw normalizeSupabaseError(error, 'Account creation failed.');
  return data;
}

export async function signOut() {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
