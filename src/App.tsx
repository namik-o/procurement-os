import { useEffect, useState } from 'react';
import { formatDate } from './lib/format';
import { supabase } from './lib/supabase';
import { useOwner } from './lib/useOwner';
import { useQuery } from './lib/useQuery';
import CloudBill from './screens/CloudBill';
import Contracts from './screens/Contracts';
import Intake from './screens/Intake';
import Overview from './screens/Overview';
import Renewals from './screens/Renewals';
import Reports from './screens/Reports';
import Review from './screens/Review';
import SignIn from './screens/SignIn';

const PAGES = [
  { path: '#/', label: 'Overview' },
  { path: '#/renewals', label: 'Renewals' },
  { path: '#/contracts', label: 'Contracts' },
  { path: '#/intake', label: 'Intake' },
  { path: '#/review', label: 'AI review' },
  { path: '#/cloud', label: 'Cloud bill' },
  { path: '#/reports', label: 'Reports' },
];
const getToday = () => supabase.rpc('app_today');

// The part of the address after # decides which screen is shown. This needs no
// extra library and no server settings.
function useHash() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const update = () => {
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return hash || '#/';
}

export default function App() {
  const hash = useHash();
  const owner = useOwner();
  const { data: today } = useQuery<string>(getToday);

  let screen = <Overview />;
  if (hash === '#/renewals') screen = <Renewals />;
  if (hash === '#/contracts') screen = <Contracts />;
  if (hash === '#/intake') screen = <Intake isOwner={owner.isOwner} />;
  if (hash === '#/review') screen = <Review owner={owner} />;
  if (hash === '#/cloud') screen = <CloudBill isOwner={owner.isOwner} />;
  if (hash === '#/reports') screen = <Reports />;
  // A used or expired sign-in link comes back as #error=... instead of a page.
  const linkFailed = hash.startsWith('#error=');
  if (hash === '#/sign-in' || linkFailed) screen = <SignIn owner={owner} linkFailed={linkFailed} />;

  return (
    <>
      <div className="bg-amber-100 px-4 py-1.5 text-center text-sm text-amber-950">
        <strong className="font-semibold">Sample data, fictional company.</strong>
        {today && ` Shown as of ${formatDate(today)}.`}
      </div>
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3 sm:px-6">
          <a href="#/" className="flex items-center gap-2 font-semibold">
            <img src="/favicon.svg" alt="" className="size-7" />
            <span>Procurement OS <span className="hidden font-normal text-stone-600 sm:inline">Northwind Cloud</span></span>
          </a>
          <nav aria-label="Main" className="order-last -mx-2 flex w-[calc(100%+1rem)] flex-wrap text-sm whitespace-nowrap sm:mx-0 sm:gap-1 sm:order-none sm:w-auto">
            {PAGES.map((p) => (
              <a
                key={p.path}
                href={p.path}
                aria-current={hash === p.path ? 'page' : undefined}
                className={`rounded-lg px-2 py-1.5 sm:px-3 ${hash === p.path ? 'bg-emerald-50 font-medium text-emerald-900' : 'text-stone-600 hover:bg-stone-100'}`}
              >
                {p.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto text-sm">
            {owner.email ? (
              <button onClick={() => void supabase.auth.signOut()} className="text-stone-600 hover:underline">
                Sign out{owner.isOwner ? ' (owner)' : ''}
              </button>
            ) : (
              <a href="#/sign-in" className="text-stone-600 hover:underline">Owner sign-in</a>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {owner.expired && (
          <p role="alert" className="sticky top-3 z-20 mb-6 rounded-lg border border-amber-300 bg-amber-100 p-3 text-sm text-amber-950">
            Your sign-in is no longer valid, so you were signed out.{' '}
            <a href="#/sign-in" className="font-medium underline">Sign in again</a>
          </p>
        )}
        {screen}
      </main>
    </>
  );
}
