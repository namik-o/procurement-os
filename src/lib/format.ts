const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const usd = (value: number) => money.format(value);

// Dates are shown in UTC, so a contract date never shifts by a day.
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const formatDate = (value: string) => day.format(new Date(value));

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const sumValue = (rows: { annual_value_usd: number }[]) =>
  rows.reduce((total, row) => total + row.annual_value_usd, 0);
