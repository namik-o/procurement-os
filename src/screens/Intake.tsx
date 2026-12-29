import { useState, type FormEvent } from 'react';
import { Badge, buttonStyle, Card, Field, inputStyle, PageTitle, Waiting, type Tone } from '../components/ui';
import { formatDate, usd } from '../lib/format';
import { supabase } from '../lib/supabase';
import { REQUEST_STATUSES, TEAMS, type IntakeRequest, type RequestStatus } from '../lib/types';
import { useQuery } from '../lib/useQuery';

const getRequests = () => supabase.from('intake_requests').select('*').order('created_at', { ascending: false });
const TONE: Record<RequestStatus, Tone> = { new: 'blue', 'in review': 'amber', approved: 'green', rejected: 'neutral' };

function RequestForm({ isOwner, onSaved }: { isOwner: boolean; onSaved: () => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = new FormData(form);
    const text = (name: string) => String(values.get(name)).trim();
    setSaving(true);
    setMessage(null);
    const { error } = await supabase.from('intake_requests').insert({
      requester_team: text('team'),
      tool_name: text('tool'),
      business_reason: text('reason'),
      estimated_annual_cost_usd: Number(text('cost')),
    });
    setSaving(false);
    if (error) {
      setMessage({ ok: false, text: `Could not save the request. ${error.message}` });
      return;
    }
    form.reset();
    setMessage({ ok: true, text: 'Request submitted.' });
    await onSaved();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {/* A disabled fieldset switches off every field inside it. */}
      <fieldset disabled={!isOwner || saving} className="space-y-4 disabled:opacity-60">
        <Field label="Team">
          <select name="team" required defaultValue="" className={inputStyle}>
            <option value="" disabled>Choose a team</option>
            {TEAMS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Tool or service">
          <input name="tool" required maxLength={80} pattern=".*\S.*" className={inputStyle} />
        </Field>
        <Field label="Why do you need it?">
          <textarea name="reason" required maxLength={400} rows={3} className={inputStyle} />
        </Field>
        <Field label="Estimated cost per year (USD)">
          <input name="cost" type="number" required min={0} max={100000000} step={1} className={inputStyle} />
        </Field>
        <button className={buttonStyle}>{saving ? 'Saving…' : 'Submit request'}</button>
      </fieldset>
      {!isOwner && (
        <p className="rounded-lg bg-stone-100 p-3 text-sm text-stone-700">
          This is a public demo, so only the owner can submit. <a href="#/sign-in" className="font-medium text-emerald-800 underline">Owner sign-in</a>
        </p>
      )}
      {message && (
        <p role="status" className={`text-sm ${message.ok ? 'text-emerald-800' : 'text-red-800'}`}>{message.text}</p>
      )}
    </form>
  );
}

export default function Intake({ isOwner }: { isOwner: boolean }) {
  const { data, error, reload } = useQuery<IntakeRequest[]>(getRequests);
  const [saveError, setSaveError] = useState<string | null>(null);
  if (!data) return <Waiting error={error} />;

  async function changeStatus(id: number, status: string) {
    // .select() returns the changed row. No row back means the database refused.
    const { data: changed, error } = await supabase.from('intake_requests').update({ status }).eq('id', id).select();
    setSaveError(error || !changed?.length ? 'Could not change the status. Sign in again and retry.' : null);
    await reload();
  }

  return (
    <>
      <PageTitle title="Intake">Teams ask here before they buy, so procurement can check for overlap, risk and price first.</PageTitle>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_2fr]">
        <Card title="Request a new tool"><RequestForm isOwner={isOwner} onSaved={reload} /></Card>
        <Card title={`Requests (${data.length})`}>
          {saveError && <p role="alert" className="mb-3 text-sm text-red-800">{saveError}</p>}
          <ul className="divide-y divide-stone-100">
            {data.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-4 py-3 text-sm first:pt-0">
                <div className="min-w-0">
                  <p className="font-medium break-words">{r.tool_name}</p>
                  <p className="break-words text-stone-700">{r.business_reason}</p>
                  <p className="mt-1 text-xs text-stone-600">{r.requester_team}, {formatDate(r.created_at)}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="mb-1 tabular-nums">{usd(r.estimated_annual_cost_usd)}</p>
                  {isOwner ? (
                    <select
                      aria-label={`Status of ${r.tool_name}`}
                      value={r.status}
                      onChange={(e) => void changeStatus(r.id, e.target.value)}
                      className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs"
                    >
                      {REQUEST_STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  ) : (
                    <Badge tone={TONE[r.status]}>{r.status}</Badge>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
