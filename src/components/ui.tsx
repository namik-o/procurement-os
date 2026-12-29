// Small building blocks shared by all screens.
import type { ReactNode } from 'react';

export function PageTitle({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 max-w-2xl text-stone-600">{children}</p>
    </div>
  );
}

export function Card({ title, note, children }: { title?: string; note?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-stone-200 bg-white p-5">
      {title && <h2 className="font-semibold">{title}</h2>}
      {note && <p className="mt-0.5 text-sm text-stone-600">{note}</p>}
      <div className={title ? 'mt-4' : ''}>{children}</div>
    </section>
  );
}

const TONES = {
  neutral: 'bg-stone-100 text-stone-700',
  green: 'bg-emerald-100 text-emerald-900',
  amber: 'bg-amber-100 text-amber-900',
  red: 'bg-red-100 text-red-900',
  blue: 'bg-sky-100 text-sky-900',
};
export type Tone = keyof typeof TONES;

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONES[tone]}`}>
      {children}
    </span>
  );
}

// Shown while a screen waits for its data, or when loading failed.
export function Waiting({ error }: { error: string | null }) {
  if (error) {
    return (
      <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-900">
        Could not load the data. Reload the page to try again. ({error})
      </p>
    );
  }
  return <p className="text-stone-600">Loading…</p>;
}

export function Table({ head, children }: { head: { label: string; right?: boolean }[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-stone-200 bg-stone-50 text-xs text-stone-600">
          <tr>
            {head.map((h) => (
              <th key={h.label} scope="col" className={`px-4 py-3 font-medium whitespace-nowrap ${h.right ? 'text-right' : ''}`}>
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">{children}</tbody>
      </table>
    </div>
  );
}

export const inputStyle = 'w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm';
export const buttonStyle =
  'rounded-lg bg-emerald-800 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-900 disabled:opacity-60';

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-stone-700">{label}</span>
      {children}
    </label>
  );
}
