import { FunctionsHttpError } from '@supabase/supabase-js';
import { useState, type ReactNode } from 'react';
import { Badge, buttonStyle, Card, Field, inputStyle, PageTitle, Waiting } from '../components/ui';
import { formatDate } from '../lib/format';
import { supabase } from '../lib/supabase';
import type { Extraction, SampleContract, SavedExtraction, TermField, Terms } from '../lib/types';
import type { Owner } from '../lib/useOwner';
import { useQuery } from '../lib/useQuery';

const LOW_CONFIDENCE = 0.8;
const getSamples = () => supabase.from('sample_contracts').select('id, contract_id, title, body').order('id');
const getContracts = () => supabase.from('contracts').select('id, contract_type, vendors(name)').neq('status', 'terminated').order('id');
const getSaved = () => supabase.from('contract_terms_extracted').select('*').order('id', { ascending: false });

type ContractName = { id: number; contract_type: string; vendors: { name: string } };
type Result = { mode: 'demo' | 'live' | 'saved'; id: number | null; contract_id: number; extraction: Extraction };

const MODE_NOTE = { demo: 'Demo mode: prepared answer.', live: 'Read by AI just now.', saved: 'Saved earlier, waiting for approval.' };
const percent = (n: number) => `${Math.round(n * 100)}%`;

// The approved terms in one line.
function termsLine(t: Terms) {
  const yesNo = (v: boolean | null) => (v === null ? 'not stated' : v ? 'yes' : 'no');
  return [
    `Auto-renew: ${yesNo(t.auto_renew)}`,
    `Notice: ${t.notice_days === null ? 'not stated' : `${t.notice_days} days`}`,
    `Price cap: ${t.price_increase_cap_pct === null ? 'not stated' : `${t.price_increase_cap_pct}%`}`,
    `AI training: ${yesNo(t.data_training_allowed)}`,
    `Liability: ${t.liability_cap ?? 'not stated'}`,
  ].join('. ');
}

// A yes/no answer that can also be "the contract does not say".
function YesNo({ value, onChange }: { value: boolean | null; onChange: (v: boolean | null) => void }) {
  return (
    <select
      value={value === null ? '' : String(value)}
      onChange={(e) => onChange(e.target.value === '' ? null : e.target.value === 'true')}
      className={inputStyle}
    >
      <option value="">Not stated</option>
      <option value="true">Yes</option>
      <option value="false">No</option>
    </select>
  );
}

function NumberInput({ value, step, onChange }: { value: number | null; step: string; onChange: (v: number | null) => void }) {
  return (
    <input
      type="number" min={0} max={999} step={step} placeholder="Not stated"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value === '' ? null : e.target.valueAsNumber)}
      className={inputStyle}
    />
  );
}

// One extracted term: the value, how sure the AI is, and the words it came from.
function TermRow({ field, label, extraction, children }: { field: TermField; label: string; extraction: Extraction; children: ReactNode }) {
  const confidence = extraction.field_confidence[field];
  const quote = extraction.field_quotes[field];
  const isLow = confidence < LOW_CONFIDENCE;
  return (
    <li className={`rounded-lg border p-3 ${isLow ? 'border-amber-300 bg-amber-50' : 'border-stone-200'}`}>
      <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
        <Field label={label}>{children}</Field>
        <div className="text-sm">
          <Badge tone={isLow ? 'amber' : 'green'}>{isLow ? '⚠ Check this: ' : ''}{percent(confidence)} sure</Badge>
          <p className="mt-1.5 text-stone-700">{quote ? `“${quote}”` : 'Nothing about this in the text.'}</p>
        </div>
      </div>
    </li>
  );
}

function ResultForm({ result, isOwner, onApproved, onReadAgain }: {
  result: Result; isOwner: boolean; onApproved: () => Promise<void>; onReadAgain: () => void;
}) {
  const { extraction } = result;
  const [terms, setTerms] = useState<Terms>({
    auto_renew: extraction.auto_renew,
    notice_days: extraction.notice_days,
    price_increase_cap_pct: extraction.price_increase_cap_pct,
    data_training_allowed: extraction.data_training_allowed,
    liability_cap: extraction.liability_cap,
  });
  const [state, setState] = useState<'ready' | 'saving' | 'approved' | 'failed'>('ready');
  const canApprove = isOwner && result.id !== null;
  const lowCount = Object.values(extraction.field_confidence).filter((c) => c < LOW_CONFIDENCE).length;
  const set = (change: Partial<Terms>) => setTerms({ ...terms, ...change });

  async function approve() {
    setState('saving');
    const { data, error } = await supabase
      .from('contract_terms_extracted')
      .update({ ...terms, liability_cap: terms.liability_cap?.trim() || null, approved_by_human: true, approved_at: new Date().toISOString() })
      .eq('id', result.id!)
      .select();
    // No row back means the database refused the change.
    if (error || !data?.length) {
      setState('failed');
      return;
    }
    setState('approved');
    await onApproved();
  }

  const rowProps = { extraction };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void approve(); }}>
      <p className="text-stone-700">{extraction.summary}</p>
      <p className="my-3 text-sm">
        {lowCount > 0
          ? <strong className="font-semibold text-amber-900">{lowCount} of 5 terms {lowCount === 1 ? 'needs' : 'need'} a closer look.</strong>
          : <span className="text-stone-600">All terms were clear in the text.</span>}
      </p>
      <fieldset disabled={!canApprove || state === 'saving' || state === 'approved'}>
        <ul className="space-y-2">
          <TermRow field="auto_renew" label="Renews automatically" {...rowProps}>
            <YesNo value={terms.auto_renew} onChange={(v) => set({ auto_renew: v })} />
          </TermRow>
          <TermRow field="notice_days" label="Notice period (days)" {...rowProps}>
            <NumberInput value={terms.notice_days} step="1" onChange={(v) => set({ notice_days: v })} />
          </TermRow>
          <TermRow field="price_increase_cap_pct" label="Price increase cap (%)" {...rowProps}>
            <NumberInput value={terms.price_increase_cap_pct} step="0.01" onChange={(v) => set({ price_increase_cap_pct: v })} />
          </TermRow>
          <TermRow field="data_training_allowed" label="May train AI on our data" {...rowProps}>
            <YesNo value={terms.data_training_allowed} onChange={(v) => set({ data_training_allowed: v })} />
          </TermRow>
          <TermRow field="liability_cap" label="Liability cap" {...rowProps}>
            <textarea rows={4} placeholder="Not stated" value={terms.liability_cap ?? ''} onChange={(e) => set({ liability_cap: e.target.value })} className={inputStyle} />
          </TermRow>
        </ul>
        {state !== 'approved' && (
          <button className={`${buttonStyle} mt-4`}>{state === 'saving' ? 'Saving…' : 'Approve terms'}</button>
        )}
      </fieldset>
      {state === 'approved' && <p role="status" className="mt-4 font-medium text-emerald-800">✓ Approved by you and saved as final.</p>}
      {state === 'failed' && <p role="alert" className="mt-3 text-sm text-red-800">Could not save. Sign in again and retry.</p>}
      {isOwner && !canApprove && (
        <p className="mt-3 rounded-lg bg-amber-100 p-3 text-sm text-amber-950">
          This was read before you signed in, so it was not saved.{' '}
          <button type="button" onClick={onReadAgain} className="font-medium underline">Read it again to approve</button>
        </p>
      )}
      {!isOwner && (
        <p className="mt-3 rounded-lg bg-stone-100 p-3 text-sm text-stone-700">
          Nothing was saved. Only the signed-in owner can correct and approve terms.{' '}
          <a href="#/sign-in" className="font-medium text-emerald-800 underline">Owner sign-in</a>
        </p>
      )}
    </form>
  );
}

export default function Review({ owner }: { owner: Owner }) {
  const { isOwner } = owner;
  const samples = useQuery<SampleContract[]>(getSamples);
  const contracts = useQuery<ContractName[]>(getContracts);
  const saved = useQuery<SavedExtraction[]>(getSaved);
  const [text, setText] = useState('');
  const [contractId, setContractId] = useState('');
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  if (!samples.data || !contracts.data || !saved.data) {
    return <Waiting error={samples.error ?? contracts.error ?? saved.error} />;
  }
  const nameOf = (id: number) => {
    const c = contracts.data!.find((row) => row.id === id);
    return c ? `${c.vendors.name}, ${c.contract_type}` : `Contract ${id}`;
  };

  function change(newText: string, newContractId = contractId) {
    setText(newText);
    setContractId(newContractId);
    setResult(null);
    setError(null);
  }

  async function read() {
    setReading(true);
    setError(null);
    setResult(null);
    const { data, error } = await supabase.functions.invoke<Result>('extract-terms', {
      body: { text, contract_id: contractId ? Number(contractId) : null },
    });
    if (error || !data) {
      // The function explains the problem in its answer. Anything else is a connection problem.
      const answer = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
      setError(answer?.error ?? 'Could not reach the contract reader. Try again in a minute.');
    } else {
      setResult(data);
      if (data.id !== null) await saved.reload();
      // Not saved although we look signed in? Then the login may have ended.
      else if (isOwner) await owner.recheck();
    }
    setReading(false);
  }

  return (
    <>
      <PageTitle title="AI contract review">
        AI reads the contract and suggests the key terms. A person checks them against the text and approves. Nothing is final before that.
      </PageTitle>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="1. Contract text" note="Try a sample. The public demo uses answers prepared in advance, so no AI is called.">
          <div className="mb-3 flex flex-col items-start gap-2">
            {samples.data.map((s) => (
              <button
                key={s.id}
                onClick={() => change(s.body, String(s.contract_id))}
                aria-pressed={text === s.body}
                className={`rounded-lg border px-3 py-1.5 text-left text-sm ${text === s.body ? 'border-emerald-700 bg-emerald-50 font-medium' : 'border-stone-300 hover:bg-stone-50'}`}
              >
                {s.title}
              </button>
            ))}
          </div>
          <Field label="Text">
            <textarea value={text} onChange={(e) => change(e.target.value)} rows={16} placeholder="Choose a sample above, or paste a contract" className={`${inputStyle} leading-relaxed`} />
          </Field>
          {isOwner && (
            <div className="mt-3">
              <Field label="Belongs to contract">
                <select value={contractId} onChange={(e) => change(text, e.target.value)} className={inputStyle}>
                  <option value="">Choose a contract</option>
                  {contracts.data.map((c) => <option key={c.id} value={c.id}>{nameOf(c.id)}</option>)}
                </select>
              </Field>
            </div>
          )}
          <button onClick={() => void read()} disabled={reading || !text.trim()} className={`${buttonStyle} mt-4`}>
            {reading ? 'Reading…' : 'Read key terms'}
          </button>
          {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
        </Card>

        <Card title="2. Check and approve" note={result ? `${nameOf(result.contract_id)}. ${MODE_NOTE[result.mode]}` : undefined}>
          {result
            ? <ResultForm key={result.id ?? result.contract_id} result={result} isOwner={isOwner} onApproved={saved.reload} onReadAgain={() => void read()} />
            : <p className="text-sm text-stone-600">{reading ? 'Reading the contract…' : 'The suggested terms appear here, each with the words they came from.'}</p>}
        </Card>
      </div>

      <div className="mt-4">
        <Card title="Saved reviews">
          {saved.data.length === 0 ? (
            <p className="text-sm text-stone-600">None yet. When the owner reads a contract, it is saved here and waits for approval.</p>
          ) : (
            <ul className="divide-y divide-stone-100 text-sm">
              {saved.data.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-4 py-2.5 first:pt-0">
                  <span>
                    <span className="font-medium">{nameOf(s.contract_id)}</span>
                    {s.approved_by_human && <span className="mt-0.5 block text-stone-600">{termsLine(s)}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    {s.approved_at
                      ? <Badge tone="green">Approved {formatDate(s.approved_at)}</Badge>
                      : <>
                          <Badge tone="amber">Waiting for approval</Badge>
                          {isOwner && (
                            <button
                              onClick={() => { setError(null); setResult({ mode: 'saved', id: s.id, contract_id: s.contract_id, extraction: s }); window.scrollTo(0, 0); }}
                              className="font-medium text-emerald-800 hover:underline"
                            >
                              Open
                            </button>
                          )}
                        </>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
