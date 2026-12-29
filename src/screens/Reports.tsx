import { useEffect, useState } from 'react';
import { Card, PageTitle, Table, Waiting } from '../components/ui';
import { formatDate, plural, usd } from '../lib/format';
import { supabase } from '../lib/supabase';
import { useQuery } from '../lib/useQuery';

// Every database view that starts with "report_" is listed here by itself.
// See supabase/migrations/20261229000006_reports.sql for how to add one.
const getReports = () => supabase.rpc('list_reports');
const MAX_ROWS = 1000; // the most rows the database sends at once

type Report = { name: string; title: string; description: string; sql: string };
type Value = string | number | boolean | null;
type Row = Record<string, Value>;

// "annual_value_usd" -> "Annual value"
function heading(column: string) {
  const words = column.replace(/_(usd|pct)$/, '').replaceAll('_', ' ').replace(/\bdpa\b/, 'DPA');
  return words.charAt(0).toUpperCase() + words.slice(1) + (column.endsWith('_pct') ? ' %' : '');
}

function show(column: string, value: Value) {
  if (value === null) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') {
    if (column.endsWith('_usd')) return usd(value);
    return column.endsWith('_pct') ? `${value}%` : value.toLocaleString('en-US');
  }
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? formatDate(value) : value;
}

function toCsv(columns: string[], rows: Row[]) {
  const cell = (value: Value) => {
    let text = value === null ? '' : String(value);
    // A text that starts like a formula could run in Excel, so make it plain text.
    if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return [columns, ...rows.map((r) => columns.map((c) => r[c]))].map((line) => line.map(cell).join(',')).join('\r\n');
}

function download(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name}.csv`;
  link.click();
  // Give the browser a moment to start the download before cleaning up.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ReportResult({ report }: { report: Report }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    void supabase.from(report.name).select('*').limit(MAX_ROWS).then(({ data, error }) => {
      if (!current) return;
      setRows(data as Row[] | null);
      setError(error?.message ?? null);
    });
    return () => { current = false; };
  }, [report.name]);

  if (!rows) return <Waiting error={error} />;
  const columns = Object.keys(rows[0] ?? {});
  const isNumber = (c: string) => rows.some((r) => typeof r[c] === 'number');

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-4 text-sm">
        <span className="text-stone-600">{plural(rows.length, 'row')}{rows.length === MAX_ROWS && ' (only the first 1,000 are shown)'}</span>
        <button
          onClick={() => download(report.name, toCsv(columns, rows))}
          disabled={rows.length === 0}
          className="rounded-lg border border-stone-300 px-3 py-1.5 font-medium hover:bg-stone-50 disabled:opacity-60"
        >
          Download CSV
        </button>
      </div>
      {rows.length > 0 && (
        <Table head={columns.map((c) => ({ label: heading(c), right: isNumber(c) }))}>
          {rows.map((r, i) => (
            <tr key={i}>
              {columns.map((c) => (
                <td key={c} className={`px-4 py-2.5 ${isNumber(c) ? 'text-right tabular-nums' : ''}`}>{show(c, r[c])}</td>
              ))}
            </tr>
          ))}
        </Table>
      )}
      <details open className="mt-4 text-sm">
        <summary className="cursor-pointer font-medium text-emerald-800">The SQL behind it</summary>
        <pre tabIndex={0} className="mt-2 overflow-x-auto rounded-lg bg-stone-900 p-4 text-xs leading-relaxed text-stone-100"><code>{report.sql}</code></pre>
      </details>
    </>
  );
}

export default function Reports() {
  const { data, error } = useQuery<Report[]>(getReports);
  const [chosen, setChosen] = useState<string | null>(null);
  if (!data) return <Waiting error={error} />;
  const report = data.find((r) => r.name === chosen) ?? data[0];

  return (
    <>
      <PageTitle title="Reports">Ready answers to common questions, each with the SQL that produced it.</PageTitle>
      {!report ? (
        <p className="text-stone-600">There are no reports yet.</p>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <ul className="flex flex-wrap gap-2 lg:flex-col">
            {data.map((r) => (
              <li key={r.name}>
                <button
                  onClick={() => setChosen(r.name)}
                  aria-pressed={r === report}
                  className={`w-full rounded-lg border px-3 py-2 text-left text-sm ${r === report ? 'border-emerald-700 bg-emerald-50 font-medium' : 'border-stone-300 bg-white hover:bg-stone-50'}`}
                >
                  {r.title}
                </button>
              </li>
            ))}
          </ul>
          <Card title={report.title} note={report.description}>
            <ReportResult key={report.name} report={report} />
          </Card>
        </div>
      )}
    </>
  );
}
