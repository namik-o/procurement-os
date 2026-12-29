import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export type Owner = { email: string | null; isOwner: boolean };

// Who is signed in, and are they an owner? This only decides what the app
// SHOWS. The database checks every change again by itself.
export function useOwner(): Owner {
  const [email, setEmail] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    // Also called once at the start with the saved session, if there is one.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user.email ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let current = true;
    setIsOwner(false);
    if (email) {
      void supabase.rpc('is_owner').then(({ data }) => {
        if (current) setIsOwner(data === true);
      });
    }
    return () => {
      current = false;
    };
  }, [email]);

  return { email, isOwner };
}
