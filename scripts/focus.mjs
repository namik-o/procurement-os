// Reads the FOCUS bills and the usage file in /data.
import { readFileSync } from 'node:fs';

const BILLS = ['data/focus-aws-2026-11.csv', 'data/focus-google-cloud-2026-11.csv'];
const SHORT_NAME = { 'Amazon Web Services': 'AWS', 'Google Cloud': 'Google Cloud' };

// One team labels "environment: production" where the others write "env: prod".
// Without this, its servers would be missing from the findings.
const ENV_NAMES = { production: 'prod', development: 'dev' };

// Splits one CSV line. A value in quotes may contain commas and doubled quotes.
function splitLine(line) {
  const values = [];
  for (const [, quoted, plain] of line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)) {
    values.push(quoted === undefined ? plain : quoted.replaceAll('""', '"'));
  }
  return values;
}
function readCsv(file) {
  const [head, ...lines] = readFileSync(file, 'utf8').trim().split(/\r?\n/);
  const names = splitLine(head);
  return lines.map((line) => Object.fromEntries(splitLine(line).map((value, i) => [names[i], value])));
}

// The columns we keep, in our own simple names. "" becomes null.
export const readBills = () => BILLS.flatMap(readCsv).map((row) => {
  const tags = JSON.parse(row.Tags || '{}');
  return {
    provider: SHORT_NAME[row.ProviderName],
    charge_date: row.ChargePeriodStart.slice(0, 10),
    service_category: row.ServiceCategory,
    service_name: row.ServiceName,
    account: row.SubAccountName,
    region: row.RegionName,
    charge_category: row.ChargeCategory,
    charge_description: row.ChargeDescription,
    pricing_category: row.PricingCategory,
    commitment_id: row.CommitmentDiscountId || null,
    commitment_name: row.CommitmentDiscountName || null,
    commitment_status: row.CommitmentDiscountStatus || null,
    consumed_quantity: row.ConsumedQuantity === '' ? null : Number(row.ConsumedQuantity),
    consumed_unit: row.ConsumedUnit || null,
    list_cost: Number(row.ListCost),
    effective_cost: Number(row.EffectiveCost),
    team: tags.team ?? null,
    product: tags.product ?? null,
    env: ENV_NAMES[tags.env ?? tags.environment] ?? tags.env ?? tags.environment ?? null,
  };
});
export const readUsage = () => readCsv('data/server-usage-2026-11.csv').map((row) => ({
  ...row,
  avg_cpu_pct: Number(row.avg_cpu_pct),
  peak_cpu_pct: Number(row.peak_cpu_pct),
  peak_memory_pct: Number(row.peak_memory_pct),
}));
