import { useEffect, useState } from 'react';
import { Badge, Card, PageTitle, Table, Waiting, type Tone } from '../components/ui';
import { formatDate, plural, usd } from '../lib/format';
import { supabase } from '../lib/supabase';
import type { BillLine, BillSummary, CloudDecision, Decision, Finding } from '../lib/types';
import { useQuery } from '../lib/useQuery';

const getSummary = () => supabase.from('cloud_bill_summary').select('*');
const getFindings = () => supabase.from('cloud_findings').select('*').order('saving_usd', { ascending: false, nullsFirst: false }).order('finding_key');
const getDecisions = () => supabase.from('cloud_decisions').select('finding_key, decision');

const PROVIDERS = ['All', 'AWS', 'Google Cloud'] as const;
type Provider = (typeof PROVIDERS)[number];
const GROUPS = { service_name: 'Service', team: 'Team', account: 'Account', env: 'Environment' } as const;
type Group = keyof typeof GROUPS;
const DECISION: Record<Decision, { label: string; tone: Tone }> = {
  reduce: { label: 'Reduce', tone: 'green' },
  keep: { label: 'Keep', tone: 'neutral' },
  investigate: { label: 'Investigate', tone: 'amber' },
};
const LINES_SHOWN = 25;

const add = (rows: number[]) => rows.reduce((total, n) => total + n, 0);

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-5">
      <p className="text-sm text-stone-600">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-sm text-stone-600">{note}</p>
    </div>
  );
}

// The most expensive bill lines behind one row of the table.
function Lines({ provider, group, value }: { provider: Provider; group: Group; value: string | null }) {
  const [lines, setLines] = useState<BillLine[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    let query = supabase
      .from('cloud_bill_lines')
      .select('id, charge_date, provider, service_name, charge_description, team, env, consumed_quantity, consumed_unit, effective_cost')
      .order('effective_cost', { ascending: false })
      .order('id')
      .limit(LINES_SHOWN);
    query = value === null ? query.is(group, null) : query.eq(group, value);
    if (provider !== 'All') query = query.eq('provider', provider);
    void query.then(({ data, error }) => {
      if (!current) return;
      setLines(data);
      setError(error?.message ?? null);
    });
    return () => { current = false; };
  }, [provider, group, value]);

  if (!lines) return <Waiting error={error} />;
  return (
    <Table head={[{ label: 'Day' }, { label: 'What' }, { label: 'Team' }, { label: 'Used', right: true }, { label: 'Cost', right: true }]}>
      {lines.map((l) => (
        <tr key={l.id}>
          <td className="px-4 py-2 whitespace-nowrap">{formatDate(l.charge_date)}</td>
          <td className="px-4 py-2">{l.charge_description}<span className="block text-xs text-stone-600">{l.provider}, {l.service_name}</span></td>
          <td className="px-4 py-2 whitespace-nowrap">{l.team ?? 'No team'}{l.env && `, ${l.env}`}</td>
          <td className="px-4 py-2 text-right whitespace-nowrap tabular-nums">
            {l.consumed_quantity === null ? '' : `${Math.round(l.consumed_quantity).toLocaleString('en-US')} ${l.consumed_unit}`}
          </td>
          <td className="px-4 py-2 text-right tabular-nums">{usd(l.effective_cost)}</td>
        </tr>
      ))}
    </Table>
  );
}

function Explore({ rows, provider }: { rows: BillSummary[]; provider: Provider }) {
  const [group, setGroup] = useState<Group>('service_name');
  // undefined = nothing open. null = the row without a label is open.
  const [open, setOpen] = useState<string | null | undefined>(undefined);

  const totals = new Map<string | null, { cost: number; lines: number }>();
  for (const r of rows) {
    const t = totals.get(r[group]) ?? { cost: 0, lines: 0 };
    totals.set(r[group], { cost: t.cost + r.cost_usd, lines: t.lines + r.line_count });
  }
  const sorted = [...totals].sort(([, a], [, b]) => b.cost - a.cost);
  const total = add(rows.map((r) => r.cost_usd));
  const max = sorted[0]?.[1].cost || 1;
  const nameOf = (value: string | null) => value ?? 'No label';

  return (
    <Card title="Go through the bill" note="Choose a row to see its most expensive lines.">
      <div role="group" aria-label="Group by" className="mb-3 flex flex-wrap gap-2 text-sm">
        {(Object.keys(GROUPS) as Group[]).map((g) => (
          <button
            key={g}
            aria-pressed={g === group}
            onClick={() => { setGroup(g); setOpen(undefined); }}
            className={`rounded-lg border px-3 py-1.5 ${g === group ? 'border-emerald-700 bg-emerald-50 font-medium' : 'border-stone-300 hover:bg-stone-50'}`}
          >
            {GROUPS[g]}
          </button>
        ))}
      </div>
      <ul>
        {sorted.map(([value, t]) => (
          <li key={nameOf(value)} className="border-t border-stone-100 first:border-0">
            <button
              onClick={() => setOpen(open === value ? undefined : value)}
              aria-expanded={open === value}
              className="grid w-full grid-cols-[7rem_1fr] items-center gap-3 rounded-md px-1 py-2 text-left text-sm hover:bg-stone-50 sm:grid-cols-[12rem_1fr]"
            >
              <span className={value === null ? 'font-medium text-amber-900' : 'text-stone-700'}>{open === value ? '▾' : '▸'} {nameOf(value)}</span>
              <span className="border-l border-stone-300 pr-20 sm:pr-36">
                <span className="relative block h-5 rounded-r bg-[#257de0]" style={{ width: `${(t.cost / max) * 100}%` }}>
                  <span className="absolute left-full pl-2 leading-5 font-medium whitespace-nowrap text-stone-900 tabular-nums">
                    {usd(t.cost)} <span className="hidden font-normal text-stone-600 sm:inline">{Math.round((t.cost / total) * 100)}%</span>
                  </span>
                </span>
              </span>
            </button>
            {open === value && (
              <div className="pt-1 pb-4">
                <p className="mb-2 text-sm text-stone-600">
                  {t.lines > LINES_SHOWN ? `The ${LINES_SHOWN} most expensive of ${t.lines.toLocaleString('en-US')} lines` : plural(t.lines, 'line')}
                </p>
                <Lines provider={provider} group={group} value={value} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function CloudBill({ isOwner }: { isOwner: boolean }) {
  const summary = useQuery<BillSummary[]>(getSummary);
  const findings = useQuery<Finding[]>(getFindings);
  const decisions = useQuery<CloudDecision[]>(getDecisions);
  const [provider, setProvider] = useState<Provider>('All');
  const [saveError, setSaveError] = useState(false);

  if (!summary.data || !findings.data || !decisions.data) {
    return <Waiting error={summary.error ?? findings.error ?? decisions.error} />;
  }
  const inProvider = (row: { provider: string }) => provider === 'All' || row.provider === provider;
  const rows = summary.data.filter(inProvider);
  const shown = findings.data.filter(inProvider);
  const decisionOf = new Map(decisions.data.map((d) => [d.finding_key, d.decision]));
  const saving = (list: Finding[]) => add(list.map((f) => f.saving_usd ?? 0));
  const agreed = shown.filter((f) => decisionOf.get(f.finding_key) === 'reduce');

  async function decide(key: string, value: string) {
    // .select() returns the changed row. No row back means the database refused.
    const table = supabase.from('cloud_decisions');
    const { data, error } = value === ''
      ? await table.delete().eq('finding_key', key).select()
      : await table.upsert({ finding_key: key, decision: value, decided_at: new Date().toISOString() }).select();
    setSaveError(Boolean(error) || !data?.length);
    await decisions.reload();
  }

  return (
    <>
      <PageTitle title="Cloud bill">
        AWS and Google Cloud, November 2026. What do we pay for but not use? The providers are real; every number is invented.
      </PageTitle>

      <div role="group" aria-label="Provider" className="mb-4 flex gap-2 text-sm">
        {PROVIDERS.map((p) => (
          <button
            key={p}
            aria-pressed={p === provider}
            onClick={() => setProvider(p)}
            className={`rounded-lg border px-3 py-1.5 ${p === provider ? 'border-emerald-700 bg-emerald-50 font-medium' : 'border-stone-300 bg-white hover:bg-stone-50'}`}
          >
            {p}
          </button>
        ))}
      </div>

      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Bill for the month" value={usd(add(rows.map((r) => r.cost_usd)))} note="Not part of the contract total on Overview" />
        <Tile label="Commitments not used" value={usd(add(rows.map((r) => r.unused_commitment_usd)))} note="Paid for, but nobody used it" />
        <Tile label="Possible saving a month" value={usd(saving(shown))} note={`Up to, from ${plural(shown.length, 'finding')}`} />
        <Tile label="Agreed saving a month" value={usd(saving(agreed))} note={`${agreed.length} of ${shown.length} findings set to Reduce`} />
      </div>

      <div className="space-y-4">
        <Card title="Findings" note="The app suggests, a person decides. No saving is counted twice.">
          {saveError && <p role="alert" className="mb-3 text-sm text-red-800">Could not save the decision. Sign in again and retry.</p>}
          <ul className="divide-y divide-stone-100">
            {shown.map((f) => {
              const decision = decisionOf.get(f.finding_key);
              return (
                <li key={f.finding_key} className="grid gap-x-6 gap-y-2 py-4 text-sm first:pt-0 sm:grid-cols-[1fr_9rem_9rem]">
                  <div>
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{f.title}</span>
                      <Badge>{f.kind}</Badge>
                      <span className="text-xs text-stone-600">{f.provider}{f.team && `, ${f.team} team`}</span>
                    </p>
                    <p className="mt-1 text-stone-700">{f.evidence}</p>
                    <p className="mt-0.5 text-stone-600">Next step: {f.next_step}.</p>
                  </div>
                  <div className="sm:text-right">
                    <p className="font-semibold tabular-nums">{f.saving_usd === null ? 'No estimate' : `Save up to ${usd(f.saving_usd)}`}</p>
                    <p className="text-xs text-stone-600">of {usd(f.cost_usd)} a month</p>
                  </div>
                  <div className="sm:text-right">
                    {isOwner ? (
                      <select
                        aria-label={`Decision for ${f.title}, ${f.provider}`}
                        value={decision ?? ''}
                        onChange={(e) => void decide(f.finding_key, e.target.value)}
                        className="w-full rounded-lg border border-stone-300 bg-white px-2 py-1.5"
                      >
                        <option value="">Not decided</option>
                        {(Object.keys(DECISION) as Decision[]).map((d) => <option key={d} value={d}>{DECISION[d].label}</option>)}
                      </select>
                    ) : decision ? (
                      <Badge tone={DECISION[decision].tone}>{DECISION[decision].label}</Badge>
                    ) : (
                      <span className="text-stone-600">Not decided</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {!isOwner && (
            <p className="mt-3 rounded-lg bg-stone-100 p-3 text-sm text-stone-700">
              Only the owner can decide. <a href="#/sign-in" className="font-medium text-emerald-800 underline">Owner sign-in</a>
            </p>
          )}
        </Card>

        <Explore key={provider} rows={rows} provider={provider} />
      </div>
    </>
  );
}
