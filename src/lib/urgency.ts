// One place that decides how urgent a notice deadline is.
export type Urgency = 'missed' | 'urgent' | 'soon' | 'later';

export function urgencyOf(daysRemaining: number): Urgency {
  if (daysRemaining < 0) return 'missed';
  if (daysRemaining <= 14) return 'urgent';
  if (daysRemaining <= 30) return 'soon';
  return 'later';
}

export const URGENCY: Record<Urgency, { label: string; icon: string; dot: string; row: string }> = {
  missed: { label: 'Missed', icon: '!', dot: 'bg-critical text-white', row: 'bg-red-50' },
  urgent: { label: 'Within 14 days', icon: '▲', dot: 'bg-serious text-stone-900', row: 'bg-orange-50/60' },
  soon: { label: '15 to 30 days', icon: '◆', dot: 'bg-warning text-stone-900', row: '' },
  later: { label: '31 to 90 days', icon: '●', dot: 'bg-good text-white', row: '' },
};
export const URGENCY_ORDER: Urgency[] = ['missed', 'urgent', 'soon', 'later'];

export function daysText(days: number) {
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} ago`;
  if (days === 0) return 'today';
  return `in ${days} ${days === 1 ? 'day' : 'days'}`;
}
