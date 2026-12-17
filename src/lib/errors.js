/**
 * Converts Supabase Auth / PostgREST / network errors into clear user-facing messages.
 */
export function normalizeSupabaseError(err, fallback = 'An unexpected error occurred.') {
  if (!err) return new Error(fallback);

  const raw = err.message || String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('network request failed')) {
    return new Error('Network error: Unable to reach Supabase. Check your internet connection and VITE_SUPABASE_URL.');
  }

  if (lower.includes('invalid login credentials')) {
    return new Error('Invalid email or password. Please check your credentials and try again.');
  }

  if (lower.includes('email not confirmed')) {
    return new Error('Please confirm your email address before signing in.');
  }

  if (lower.includes('user already registered')) {
    return new Error('An account with this email already exists. Try signing in instead.');
  }

  if (lower.includes('row-level security') || lower.includes('permission denied')) {
    return new Error('Permission denied: Your account does not have access to perform this action.');
  }

  return err instanceof Error ? err : new Error(raw || fallback);
}
