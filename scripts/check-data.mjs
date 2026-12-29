// Checks that every number in the sample data agrees with the others.
// It reads through the public API, exactly like a visitor of the website, and
// repeats the calculations here instead of trusting the database.
//
// Run: npm run check
// By default it checks the local database. To check another project, set
// SUPABASE_URL and SUPABASE_ANON_KEY (the public key, never the secret one).
import { execFileSync } from 'node:child_process';

let url = process.env.SUPABASE_URL;
let key = process.env.SUPABASE_ANON_KEY;
if (!url || !key) {
  const out = execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const status = JSON.parse(out);
  url = status.API_URL;
  key = status.ANON_KEY;
}

async function api(path, options = {}) {
  return fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  });
}
async function read(path) {
  const res = await api(path);
  if (!res.ok) throw new Error(`Cannot read ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

// ---- Date helpers (dates are 'YYYY-MM-DD' text, calculated in UTC) ----
const DAY = 24 * 60 * 60 * 1000;
const toText = (ms) => new Date(ms).toISOString().slice(0, 10);
const addDays = (date, days) => toText(Date.parse(date) + days * DAY);
const daysBetween = (from, to) => (Date.parse(to) - Date.parse(from)) / DAY;
function addMonths(date, months) {
  const [y, m, d] = date.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  // 31 January + 1 month = the last day of February
  return toText(Date.UTC(y, m - 1 + months, Math.min(d, lastDay)));
}
// Add money in cents, so there are no rounding surprises.
const cents = (usd) => Math.round(Number(usd) * 100);
const sum = (rows) => rows.reduce((total, r) => total + cents(r.annual_value_usd), 0);

// ---- Checks ----
let failed = 0;
function check(name, problems) {
  if (problems.length) failed++;
  console.log(`${problems.length ? 'FAIL' : 'PASS'}  ${name}`);
  problems.forEach((p) => console.log(`      ${p}`));
}
const expect = (ok, problem) => (ok ? [] : [problem]);

const today = await read('rpc/app_today');
const vendors = await read('vendors?order=id');
const contracts = await read('contracts?order=id');
const requests = await read('intake_requests?order=id');
const renewals = await read('renewals_due');
const spend = await read('spend_by_category');
const samples = await read('sample_contracts?order=id');

const vendorById = new Map(vendors.map((v) => [v.id, v]));
const running = contracts.filter((c) => c.status !== 'terminated');

check('There are 25 vendors, 30 contracts and 10 intake requests',
  expect(vendors.length === 25 && contracts.length === 30 && requests.length === 10,
    `found ${vendors.length}, ${contracts.length} and ${requests.length}`));

check('Every vendor has at least one contract',
  vendors.filter((v) => !contracts.some((c) => c.vendor_id === v.id)).map((v) => v.name));

check('Renewal date = start date + term',
  contracts.filter((c) => c.renewal_date !== addMonths(c.start_date, c.term_months))
    .map((c) => `contract ${c.id}: ${c.renewal_date}`));

check('Notice deadline = renewal date - notice days',
  contracts.filter((c) => c.notice_deadline !== addDays(c.renewal_date, -c.notice_days))
    .map((c) => `contract ${c.id}: ${c.notice_deadline}`));

check('Running contracts have started and not ended; terminated ones have ended',
  contracts.filter((c) => {
    const isRunning = c.start_date <= today && c.renewal_date > today;
    return isRunning !== (c.status !== 'terminated');
  }).map((c) => `contract ${c.id}: ${c.status}, ${c.start_date} to ${c.renewal_date}`));

const due = running
  .filter((c) => c.notice_deadline <= addDays(today, 90) && c.renewal_date > today)
  .sort((a, b) => a.notice_deadline.localeCompare(b.notice_deadline) || a.id - b.id);
check('Renewals list = running contracts with a missed deadline or one in the next 90 days, in order',
  expect(due.map((c) => c.id).join() === renewals.map((r) => r.contract_id).join(),
    `expected ${due.map((c) => c.id)}, found ${renewals.map((r) => r.contract_id)}`));

const missed = renewals.filter((r) => r.days_remaining < 0);
check('The sample data has exactly one missed deadline',
  expect(missed.length === 1, `found ${missed.length}`));

check('Days remaining = notice deadline - today',
  renewals.filter((r) => r.days_remaining !== daysBetween(today, r.notice_deadline))
    .map((r) => `contract ${r.contract_id}: ${r.days_remaining}`));

check('Each spend row = the sum of its contracts',
  spend.filter((s) => {
    const rows = running.filter((c) => {
      const v = vendorById.get(c.vendor_id);
      return v.category === s.category && v.owner_team === s.owner_team;
    });
    return sum(rows) !== cents(s.annual_value_usd) || rows.length !== s.contract_count;
  }).map((s) => `${s.category} / ${s.owner_team}`));

check('Total of the spend rows = total of the running contracts',
  expect(sum(spend) === sum(running), `${sum(spend) / 100} and ${sum(running) / 100}`));

check('An MSA carries no money itself, every other contract does',
  contracts.filter((c) => (c.contract_type === 'MSA') !== (cents(c.annual_value_usd) === 0))
    .map((c) => `contract ${c.id}`));

check('No intake request is dated after today',
  requests.filter((r) => r.created_at.slice(0, 10) > today).map((r) => `request ${r.id}`));

// The three sample contracts must say the same as the contracts table, and the
// prepared AI answers must quote words that are really in the text.
check('There are 3 sample contracts', expect(samples.length === 3, `found ${samples.length}`));
const longDate = (date) => new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
check('Sample contracts agree with the contracts table', samples.flatMap((s) => {
  const c = contracts.find((row) => row.id === s.contract_id);
  const name = vendorById.get(c.vendor_id).name;
  const e = s.demo_extraction;
  const mustContain = [name, longDate(c.start_date), `${c.term_months} months`, `${c.notice_days} days`,
    `USD ${Number(c.annual_value_usd).toLocaleString('en-US')}`];
  return [
    ...mustContain.filter((text) => !s.body.includes(text)).map((text) => `${name}: the text does not mention "${text}"`),
    ...['auto_renew', 'notice_days', 'price_increase_cap_pct'].filter((f) => e[f] !== c[f]).map((f) => `${name}: ${f} is ${e[f]}, expected ${c[f]}`),
  ];
}));
check('Prepared answers quote the contract, and overall confidence = the lowest field', samples.flatMap((s) => {
  const e = s.demo_extraction;
  return [
    ...Object.entries(e.field_quotes).filter(([, q]) => !s.body.includes(q)).map(([f]) => `sample ${s.id}: quote for ${f} is not in the text`),
    ...expect(e.confidence === Math.min(...Object.values(e.field_confidence)), `sample ${s.id}: confidence ${e.confidence}`),
  ];
}));

// Try to write as a visitor. The filter matches no row, so even if security
// were broken this could not change any data.
const write = await api('contracts?id=eq.-1', { method: 'PATCH', body: '{"annual_value_usd":1}' });
check('A visitor is not allowed to write',
  expect(write.status === 401 || write.status === 403, `the API answered ${write.status}`));

const usd = (c) => (c / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
console.log(`\nAs of ${today}: ${usd(sum(running))} a year in ${running.length} running contracts, ${renewals.length} need a decision (${missed.length} missed, ${renewals.length - missed.length} in the next 90 days).`);
console.log(failed ? `${failed} check(s) FAILED.` : 'All checks passed.');
process.exit(failed ? 1 : 0);
