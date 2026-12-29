import type { ReactNode } from 'react';
import { Deadline } from '../components/Deadline';
import { SpendChart } from '../components/SpendChart';
import { Card, PageTitle, Table, Waiting } from '../components/ui';
import { plural, sumValue, usd } from '../lib/format';
import { supabase } from '../lib/supabase';
import type { ContractStatus, Renewal, SpendRow } from '../lib/types';
import { useQuery } from '../lib/useQuery';

const getSpend = () => supabase.from('spend_by_category').select('*');
const getRenewals = () => supabase.from('renewals_due').select('*');
const getRunning = () => supabase.from('contracts').select('status').neq('status', 'terminated');

function Tile({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-5">
      <p className="text-sm text-stone-600">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-sm text-stone-600">{children}</p>
    </div>
  );
}

export default function Overview() {
  const spend = useQuery<SpendRow[]>(getSpend);
  const renewals = useQuery<Renewal[]>(getRenewals);
  const running = useQuery<{ status: ContractStatus }[]>(getRunning);

  if (!spend.data || !renewals.data || !running.data) {
    return <Waiting error={spend.error ?? renewals.error ?? running.error} />;
  }

  const missed = renewals.data.filter((r) => r.days_remaining < 0);
  const renewing = running.data.filter((c) => c.status === 'renewing');

  return (
    <>
      <PageTitle title="Overview">What Northwind Cloud has committed to, and which contracts need a decision.</PageTitle>

      <div className="grid gap-4 sm:grid-cols-3">
        <Tile label="Total annual spend" value={usd(sumValue(spend.data))}>
          Software and services under contract
        </Tile>
        <Tile label="Active contracts" value={String(running.data.length)}>
          {renewing.length} of them in renewal talks
        </Tile>
        <Tile label="Need a decision" value={String(renewals.data.length)}>
          {missed.length > 0 && <strong className="font-semibold text-red-800">{plural(missed.length, 'deadline')} missed, </strong>}
          {renewals.data.length - missed.length} due in the next 90 days
        </Tile>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
        <Card title="Annual spend by category" note="Point at a bar, or tap it, to see the split by team.">
          <SpendChart rows={spend.data} />
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer text-emerald-800">Show as a table</summary>
            <div className="mt-3">
              <Table head={[{ label: 'Category' }, { label: 'Team' }, { label: 'Contracts', right: true }, { label: 'Annual value', right: true }]}>
                {spend.data.map((s) => (
                  <tr key={s.category + s.owner_team}>
                    <td className="px-4 py-2">{s.category}</td>
                    <td className="px-4 py-2">{s.owner_team}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{s.contract_count}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{usd(s.annual_value_usd)}</td>
                  </tr>
                ))}
              </Table>
            </div>
          </details>
        </Card>

        <Card title="Next notice deadlines">
          <ul className="divide-y divide-stone-100">
            {renewals.data.slice(0, 5).map((r) => (
              <li key={r.contract_id} className="flex items-center justify-between gap-3 py-3 first:pt-0">
                <span className="text-sm">
                  <span className="font-medium">{r.vendor}</span>
                  <span className="block text-stone-600">{usd(r.annual_value_usd)} a year</span>
                </span>
                <span className="w-36 shrink-0 text-sm">
                  <Deadline date={r.notice_deadline} days={r.days_remaining} />
                </span>
              </li>
            ))}
          </ul>
          <a href="#/renewals" className="mt-3 inline-block text-sm font-medium text-emerald-800 hover:underline">
            See all {renewals.data.length} renewals
          </a>
        </Card>
      </div>
    </>
  );
}
