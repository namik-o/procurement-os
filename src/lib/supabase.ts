import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) {
  throw new Error('Missing Supabase settings. Run "npm run env" and restart the app.');
}

// This is the public key. It is safe in the browser because the database rules
// (Row Level Security) decide what a visitor may do.
export const supabase = createClient(url, key, {
  // "pkce" returns from the email link with ?code=..., which leaves the #/page
  // part of the address free for our own navigation.
  auth: { flowType: 'pkce' },
});
