import { Deadline } from '../components/Deadline';
import { Badge, PageTitle, Table, Waiting } from '../components/ui';
import { formatDate, sumValue, usd } from '../lib/format';
import { supabase } from '../lib/supabase';
import type { Renewal } from '../lib/types';
import { URGENCY, URGENCY_ORDER, urgencyOf } from '../lib/urgency';
import { useQuery } from '../lib/useQuery';

const getRenewals = () => supabase.from('renewals_due').select('*');

// What happens if nobody does anything?
function outcome(r: Renewal) {
  if (r.auto_renew) return r.days_remaining < 0 ? 'Will renew: call the vendor now' : 'Renews automatically';
  return 'Ends, service stops';
}

export default function Renewals() {
  const { data, error } = useQuery<Renewal[]>(getRenewals);
  if (!data) return <Waiting error={error} />;

  return (
    <>
      <PageTitle title="Renewals">
        Contracts to decide on now. The notice deadline is the last day to cancel or renegotiate before the next term.
      </PageTitle>

      <ul className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {URGENCY_ORDER.map((u) => {
          const rows = data.filter((r) => urgencyOf(r.days_remaining) === u);
          return (
            <li key={u} className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm">
              <span className="flex items-center gap-2 text-stone-700">
                <span aria-hidden="true" className={`grid size-5 place-items-center rounded-full text-[10px] font-bold ${URGENCY[u].dot}`}>
                  {URGENCY[u].icon}
                </span>
                {URGENCY[u].label}
              </span>
              <span className="mt-1 block text-lg font-semibold">
                {rows.length} <span className="text-sm font-normal text-stone-600">worth {usd(sumValue(rows))}</span>
              </span>
            </li>
          );
        })}
      </ul>

      <Table
        head={[
          { label: 'Notice deadline' }, { label: 'Vendor' }, { label: 'Annual value', right: true }, { label: 'If we do nothing' },
          { label: 'Price cap', right: true }, { label: 'Renewal date' }, { label: 'Notice', right: true }, { label: 'Owner team' }, { label: 'Status' },
        ]}
      >
        {data.map((r) => (
          <tr key={r.contract_id} className={URGENCY[urgencyOf(r.days_remaining)].row}>
            <td className="px-4 py-3"><Deadline date={r.notice_deadline} days={r.days_remaining} /></td>
            <td className="px-4 py-3 whitespace-nowrap">
              <span className="font-medium">{r.vendor}</span>
              <span className="block text-xs text-stone-600">{r.contract_type}</span>
            </td>
            <td className="px-4 py-3 text-right tabular-nums">{usd(r.annual_value_usd)}</td>
            <td className="px-4 py-3">{outcome(r)}</td>
            <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
              {r.price_increase_cap_pct === null ? <Badge tone="amber">No cap</Badge> : `${r.price_increase_cap_pct}%`}
            </td>
            <td className="px-4 py-3 whitespace-nowrap">{formatDate(r.renewal_date)}</td>
            <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">{r.notice_days} days</td>
            <td className="px-4 py-3">{r.owner_team}</td>
            <td className="px-4 py-3"><Badge tone={r.status === 'renewing' ? 'blue' : 'neutral'}>{r.status}</Badge></td>
          </tr>
        ))}
      </Table>
    </>
  );
}
