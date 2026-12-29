import { useState, type FormEvent } from 'react';
import { buttonStyle, Card, Field, inputStyle, PageTitle } from '../components/ui';
import { supabase } from '../lib/supabase';
import type { Owner } from '../lib/useOwner';

export default function SignIn({ owner, linkFailed }: { owner: Owner; linkFailed: boolean }) {
  const [state, setState] = useState<'ready' | 'sending' | 'sent' | 'failed'>('ready');

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get('email')).trim();
    setState('sending');
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: window.location.origin },
    });
    // An unknown address gets the same answer as a known one, so nobody can use
    // this form to find out who the owner is.
    const unknownAddress = error?.code === 'otp_disabled' || error?.code === 'signup_disabled';
    setState(error && !unknownAddress ? 'failed' : 'sent');
  }

  return (
    <div className="max-w-md">
      <PageTitle title="Owner sign-in">Visitors can look at everything without signing in. Only the owner can make changes.</PageTitle>
      {linkFailed && !owner.email && (
        <p role="alert" className="mb-4 rounded-lg bg-amber-100 p-3 text-sm text-amber-950">
          This sign-in link was already used or has expired. Ask for a new one below, and open the newest email.
        </p>
      )}
      <Card>
        {owner.email ? (
          <p>
            Signed in as {owner.email}.{' '}
            {owner.isOwner ? 'You can make changes.' : 'This account is not an owner, so you can look but not make changes.'}
          </p>
        ) : state === 'sent' ? (
          <p role="status">If this address belongs to the owner, a sign-in link is on its way. Open it in this browser.</p>
        ) : (
          <form onSubmit={send} className="space-y-4">
            <Field label="Email">
              <input name="email" type="email" required autoComplete="email" className={inputStyle} />
            </Field>
            <button disabled={state === 'sending'} className={buttonStyle}>
              {state === 'sending' ? 'Sending…' : 'Email me a sign-in link'}
            </button>
            {state === 'failed' && <p role="alert" className="text-sm text-red-800">Could not send the link. Wait a minute and try again.</p>}
          </form>
        )}
      </Card>
    </div>
  );
}
