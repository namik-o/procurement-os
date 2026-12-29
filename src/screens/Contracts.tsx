import { useState } from 'react';
import { Badge, Field, inputStyle, PageTitle, Table, Waiting, type Tone } from '../components/ui';
import { formatDate, plural, sumValue, usd } from '../lib/format';
import { supabase } from '../lib/supabase';
import { CATEGORIES, RISK_LEVELS, type Contract, type ContractStatus, type RiskLevel } from '../lib/types';
import { useQuery } from '../lib/useQuery';

const getContracts = () =>
  supabase.from('contracts').select('*, vendors(name, category, owner_team, risk_level)').order('annual_value_usd', { ascending: false }).order('id');

const RISK_TONE: Record<RiskLevel, Tone> = { low: 'neutral', medium: 'amber', high: 'red' };
const STATUS_TONE: Record<ContractStatus, Tone> = { active: 'green', renewing: 'blue', terminated: 'neutral' };
const NO_FILTERS = { search: '', category: '', risk: '', dpa: '', autoRenew: '' };

// An empty filter matches everything.
const matchesYesNo = (filter: string, value: boolean) => filter === '' || (filter === 'yes') === value;

export default function Contracts() {
  const { data, error } = useQuery<Contract[]>(getContracts);
  const [filters, setFilters] = useState(NO_FILTERS);
  if (!data) return <Waiting error={error} />;

  const set = (name: keyof typeof NO_FILTERS) => (e: { target: { value: string } }) =>
    setFilters({ ...filters, [name]: e.target.value });

  const words = filters.search.trim().toLowerCase();
  const shown = data.filter(
    (c) =>
      `${c.vendors.name} ${c.contract_type} ${c.vendors.owner_team}`.toLowerCase().includes(words) &&
      (filters.category === '' || c.vendors.category === filters.category) &&
      (filters.risk === '' || c.vendors.risk_level === filters.risk) &&
      matchesYesNo(filters.dpa, c.dpa_signed) &&
      matchesYesNo(filters.autoRenew, c.auto_renew),
  );
  const running = shown.filter((c) => c.status !== 'terminated');
  const isFiltered = Object.values(filters).some(Boolean);

  return (
    <>
      <PageTitle title="Contracts">Every vendor contract, with the terms that matter at renewal.</PageTitle>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
        <div className="col-span-2 lg:col-span-1">
          <Field label="Search">
            <input type="search" value={filters.search} onChange={set('search')} placeholder="Vendor, type or team" className={inputStyle} />
          </Field>
        </div>
        <Field label="Category">
          <select value={filters.category} onChange={set('category')} className={inputStyle}>
            <option value="">All</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Risk">
          <select value={filters.risk} onChange={set('risk')} className={inputStyle}>
            <option value="">All</option>
            {RISK_LEVELS.map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="DPA signed">
          <select value={filters.dpa} onChange={set('dpa')} className={inputStyle}>
            <option value="">All</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </Field>
        <Field label="Auto-renew">
          <select value={filters.autoRenew} onChange={set('autoRenew')} className={inputStyle}>
            <option value="">All</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </Field>
      </div>

      <p className="mb-3 text-sm text-stone-600" aria-live="polite">
        Showing {plural(shown.length, 'contract')}. {running.length} active, worth {usd(sumValue(running))} a year.
        {isFiltered && (
          <button onClick={() => setFilters(NO_FILTERS)} className="ml-2 font-medium text-emerald-800 hover:underline">
            Clear filters
          </button>
        )}
      </p>

      <Table
        head={[
          { label: 'Vendor' }, { label: 'Category' }, { label: 'Annual value', right: true }, { label: 'Risk' }, { label: 'Data access' },
          { label: 'DPA signed' }, { label: 'Auto-renew' }, { label: 'Renewal date' }, { label: 'Notice deadline' }, { label: 'Status' },
        ]}
      >
        {shown.map((c) => (
          <tr key={c.id} className={c.status === 'terminated' ? 'text-stone-500' : ''}>
            <td className="px-4 py-3 whitespace-nowrap">
              <span className="font-medium">{c.vendors.name}</span>
              <span className="block text-xs text-stone-600">{c.contract_type}, {c.vendors.owner_team}</span>
            </td>
            <td className="px-4 py-3">{c.vendors.category}</td>
            <td className="px-4 py-3 text-right tabular-nums">
              {c.contract_type === 'MSA' ? <span title="The money is on the order form or SOW">terms only</span> : usd(c.annual_value_usd)}
            </td>
            <td className="px-4 py-3"><Badge tone={RISK_TONE[c.vendors.risk_level]}>{c.vendors.risk_level}</Badge></td>
            <td className="px-4 py-3 whitespace-nowrap">{c.data_access}</td>
            <td className="px-4 py-3 whitespace-nowrap">
              {/* No DPA only matters when the vendor can see data. */}
              {c.dpa_signed ? 'Yes' : c.data_access === 'none' ? 'Not needed' : <Badge tone="red">Missing</Badge>}
            </td>
            <td className="px-4 py-3">{c.auto_renew ? 'Yes' : 'No'}</td>
            <td className="px-4 py-3 whitespace-nowrap">{formatDate(c.renewal_date)}</td>
            <td className="px-4 py-3 whitespace-nowrap">{formatDate(c.notice_deadline)}</td>
            <td className="px-4 py-3"><Badge tone={STATUS_TONE[c.status]}>{c.status}</Badge></td>
          </tr>
        ))}
        {shown.length === 0 && (
          <tr><td colSpan={10} className="px-4 py-8 text-center text-stone-600">No contracts match these filters.</td></tr>
        )}
      </Table>
    </>
  );
}
