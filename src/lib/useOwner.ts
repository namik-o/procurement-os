import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export type Owner = {
  email: string | null;
  isOwner: boolean;
  expired: boolean; // the browser remembered a login that no longer works
  recheck: () => Promise<void>;
};

// Who is signed in, and are they an owner? This only decides what the app
// SHOWS. The database checks every change again by itself.
export function useOwner(): Owner {
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [expired, setExpired] = useState(false);
  const userId = user?.id;

  useEffect(() => {
    // Also called once at the start with the saved session, if there is one.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session ? { id: session.user.id, email: session.user.email ?? '' } : null);
      if (event === 'SIGNED_IN') setExpired(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const recheck = useCallback(async () => {
    // The browser can remember a login that was deleted in the meantime, so ask
    // the server. Only sign out when it clearly says no, not when we are offline.
    const { error } = await supabase.auth.getUser();
    if (error && (error.status === 401 || error.status === 403)) {
      setIsOwner(false);
      setExpired(true);
      await supabase.auth.signOut({ scope: 'local' });
      return;
    }
    const { data } = await supabase.rpc('is_owner');
    setIsOwner(data === true);
  }, []);

  // Check again whenever another user signs in or out.
  useEffect(() => {
    setIsOwner(false);
    if (userId) void recheck();
  }, [userId, recheck]);

  return { email: user?.email ?? null, isOwner: isOwner && user !== null, expired, recheck };
}
