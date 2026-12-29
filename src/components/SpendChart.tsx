import { plural, sumValue, usd } from '../lib/format';
import type { SpendRow } from '../lib/types';

// Bar chart: annual value per category. One color, because it shows one measure.
// Point at a bar (or tab to it) to see the split by team.
export function SpendChart({ rows }: { rows: SpendRow[] }) {
  const categories = [...new Set(rows.map((r) => r.category))]
    .map((name) => {
      const teams = rows.filter((r) => r.category === name).sort((a, b) => b.annual_value_usd - a.annual_value_usd);
      return { name, teams, total: sumValue(teams) };
    })
    .sort((a, b) => b.total - a.total);
  const max = Math.max(...categories.map((c) => c.total), 1);

  return (
    <ul className="space-y-1">
      {categories.map((c) => (
        <li
          key={c.name}
          tabIndex={0}
          aria-label={`${c.name}: ${usd(c.total)}. ${c.teams.map((t) => `${t.owner_team} ${usd(t.annual_value_usd)}`).join(', ')}`}
          className="group relative grid grid-cols-[6.5rem_1fr] items-center gap-3 rounded-md px-1 py-2 hover:bg-stone-50 sm:grid-cols-[10rem_1fr]"
        >
          <span className="text-sm text-stone-700">{c.name}</span>
          {/* The right padding leaves room for the number after the longest bar. */}
          <span className="border-l border-stone-300 pr-24">
            <span className="relative block h-5 rounded-r bg-[#257de0]" style={{ width: `${(c.total / max) * 100}%` }}>
              <span className="absolute left-full pl-2 text-sm leading-5 font-medium text-stone-900 tabular-nums">{usd(c.total)}</span>
            </span>
          </span>
          <span className="pointer-events-none absolute top-full right-2 z-10 hidden w-64 rounded-lg border border-stone-200 bg-white p-3 text-sm shadow-lg group-hover:block group-focus:block">
            <span className="mb-1 block font-semibold">{c.name}</span>
            {c.teams.map((t) => (
              <span key={t.owner_team} className="flex justify-between gap-4 text-stone-700">
                <span>
                  {t.owner_team} <span className="text-stone-500">({plural(t.contract_count, 'contract')})</span>
                </span>
                <span className="tabular-nums">{usd(t.annual_value_usd)}</span>
              </span>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}
