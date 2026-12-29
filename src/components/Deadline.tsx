import { formatDate } from '../lib/format';
import { daysText, URGENCY, urgencyOf } from '../lib/urgency';

// The notice deadline with its colored marker. Color is never the only signal:
// there is also an icon, and the text says how many days are left.
export function Deadline({ date, days }: { date: string; days: number }) {
  const { label, icon, dot } = URGENCY[urgencyOf(days)];
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span title={label} aria-hidden="true" className={`grid size-5 place-items-center rounded-full text-[10px] font-bold ${dot}`}>
        {icon}
      </span>
      <span>
        <span className="font-semibold">{formatDate(date)}</span>
        <span className="block text-xs text-stone-600">
          {days < 0 && 'Missed '}
          {daysText(days)}
        </span>
      </span>
    </span>
  );
}
