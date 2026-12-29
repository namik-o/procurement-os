// Turns the files in /data into supabase/seeds/cloud_bill.sql.
// Run after changing a file in /data: npm run seed:cloud
import { writeFileSync } from 'node:fs';
import { readBills, readUsage } from './focus.mjs';

const sqlValue = (v) => (v === null ? 'null' : typeof v === 'number' ? String(v) : `'${v.replaceAll("'", "''")}'`);
function insert(table, rows) {
  const columns = Object.keys(rows[0]);
  const parts = [];
  for (let i = 0; i < rows.length; i += 500) {
    const values = rows.slice(i, i + 500).map((r) => `(${columns.map((c) => sqlValue(r[c])).join(',')})`);
    parts.push(`insert into public.${table} (${columns.join(', ')}) values\n${values.join(',\n')};\n`);
  }
  return parts.join('');
}
const bills = readBills();
const usage = readUsage();
writeFileSync('supabase/seeds/cloud_bill.sql',
  `-- Made by scripts/build-cloud-seed.mjs from the files in /data. Do not edit by hand.\n${insert('cloud_bill_lines', bills)}${insert('server_usage', usage)}`);
console.log(`Wrote ${bills.length} bill lines and ${usage.length} usage rows.`);
