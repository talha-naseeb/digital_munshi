/** "Rs 55,600" — Pakistani/Indian digit grouping. */
export function formatRs(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(Math.round(amount));
  return `${sign}Rs ${abs.toLocaleString('en-IN')}`;
}

/**
 * Customer service fee, pro-rata per Rs 1,000.
 * Rate Rs 10/1,000 par Rs 1,500 ki fee Rs 15, Rs 2,000 ki Rs 20.
 */
export function calcCustomerFee(amount: number, ratePer1000: number): number {
  return Math.round((amount / 1000) * ratePer1000);
}

/** Cash the shopkeeper should take (out) or give (in) for a transaction. */
export function cashForTransaction(
  direction: 'out' | 'in',
  amount: number,
  customerFee: number,
): number {
  return direction === 'out' ? amount + customerFee : amount - customerFee;
}

/** Day names in English (Date.getDay() order) — Talha ki correction 2026-12-23. */
export const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** "Wednesday, 23 December 2026" */
export function englishDate(date: Date): string {
  return `${DAY_NAMES[date.getDay()]}, ${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

/** Today se itne din pehle ki tareekh (0 = aaj). */
export function dateDaysAgo(daysAgo: number): Date {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - daysAgo);
  return date;
}
