import { withSelectedBankName } from '@/lib/banks';
import {
  DAY_NAMES,
  MONTH_NAMES,
  dateDaysAgo,
  englishDate,
  formatRs,
} from '@/lib/format';
import type {
  Account,
  ReportDay,
  ShopInfo,
  Transaction,
} from '@/lib/types';

/**
 * Statement ka data + HTML + CSV — ek hi jagah.
 * Preview (app ke andar), PDF (expo-print) aur CSV teeno isi data se
 * bante hain, is liye teeno hamesha chune hue shuru–aakhir period se
 * sync rehte hain aur entries ka count summary ke transactions ke
 * barabar rehta hai.
 * Munafa = customer fees + commission − company deduction − kharcha.
 * Transfer (drawer se bank) aur udhaar munafe mein nahi gine jate.
 */

export interface StatementTotals {
  sent: number;
  received: number;
  fees: number;
  commission: number;
  deduction: number;
  expense: number;
  profit: number;
  /** Kul entries — summary aur table dono ka yehi count hai. */
  txns: number;
}

export interface StatementEntry {
  id: string;
  accountId: Transaction['accountId'];
  bankSlug?: Account['bankSlug'];
  /** "23 Dec" */
  dateLabel: string;
  timeLabel: string;
  /** Specific khata naam — bank ho to chune hue bank ka naam, generic "Bank" nahi. */
  accountName: string;
  kindLabel: string;
  counterparty: string;
  /** "+ Rs 5,000" / "− Rs 25,000" */
  amountText: string;
  amountTone: 'pos' | 'neg' | 'neu';
  feeText: string;
  statusText: string;
  statusTone: 'ok' | 'wait' | 'neu';
}

export interface StatementDay {
  daysAgo: number;
  /** "Wednesday, 23 Dec" — aaj ho to "Today · Wednesday, 23 Dec" */
  heading: string;
  profitText: string;
  entries: StatementEntry[];
}

export interface StatementData {
  shopName: string;
  ownerName: string;
  /** "10 Dec se 23 Dec tak" */
  periodLabel: string;
  /** "Wednesday, 10 December 2026 — Wednesday, 23 December 2026" */
  periodFull: string;
  dayCount: number;
  /** "23 Dec 2026" — statement banne ki tareekh (aaj). */
  generatedLabel: string;
  totals: StatementTotals;
  days: StatementDay[];
  /** File naam ke liye: digital-munshi-statement-2026-12-10-se-2026-12-23 */
  fileBase: string;
}

const KIND_LABEL: Record<Transaction['kind'], string> = {
  send: 'Bheje',
  receive: 'Aaye',
  expense: 'Kharcha',
  'udhaar-diya': 'Udhaar diya',
  'udhaar-wapas': 'Udhaar wapas',
  transfer: 'Transfer',
};

/** "23 Dec" */
export function shortDate(date: Date): string {
  return `${date.getDate()} ${MONTH_NAMES[date.getMonth()].slice(0, 3)}`;
}

function isoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function statusOf(t: Transaction): {
  text: string;
  tone: StatementEntry['statusTone'];
} {
  if (t.cashStatus === 'pending') return { text: 'Cash pending', tone: 'wait' };
  if (t.cashStatus === 'udhaar') return { text: 'Udhaar', tone: 'wait' };
  if (t.kind === 'transfer') return { text: 'Transfer', tone: 'neu' };
  if (t.cashStatus === 'mil-gaya') return { text: 'Cash mil gaya', tone: 'ok' };
  if (t.cashStatus === 'de-diya') return { text: 'Cash de diya', tone: 'ok' };
  if (t.kind === 'udhaar-diya' || t.kind === 'udhaar-wapas')
    return { text: 'Udhaar', tone: 'neu' };
  return { text: 'Drawer se', tone: 'neu' };
}

function entryOf(
  t: Transaction,
  date: Date,
  accounts: Account[],
): StatementEntry {
  const account = accounts.find((a) => a.id === t.accountId);
  const positive = t.kind === 'receive' || t.kind === 'udhaar-wapas';
  const status = statusOf(t);
  return {
    id: t.id,
    accountId: t.accountId,
    bankSlug: account?.bankSlug,
    dateLabel: shortDate(date),
    timeLabel: t.timeLabel,
    accountName: account?.name ?? t.accountId,
    kindLabel: KIND_LABEL[t.kind],
    // Bank entry mein purana bank naam ho to chuna hua naam (preview/PDF/CSV).
    counterparty: (() => {
      const text = t.note ? `${t.counterparty} · ${t.note}` : t.counterparty;
      return account?.bankSlug
        ? withSelectedBankName(text, account.name)
        : text;
    })(),
    amountText: `${positive ? '+' : '−'} ${formatRs(t.amount)}`,
    amountTone:
      t.kind === 'transfer' ? 'neu' : positive ? 'pos' : 'neg',
    feeText: t.customerFee > 0 ? formatRs(t.customerFee) : '—',
    statusText: status.text,
    statusTone: status.tone,
  };
}

/**
 * Chune hue period ke dinon se statement banao.
 * Din purane se naye ki tartib mein aate hain, chahe input kisi bhi
 * tartib mein ho.
 */
export function buildStatement(
  days: ReportDay[],
  accounts: Account[],
  shop: ShopInfo,
): StatementData {
  const sorted = [...days].sort((a, b) => b.daysAgo - a.daysAgo);
  const totals: StatementTotals = {
    sent: 0,
    received: 0,
    fees: 0,
    commission: 0,
    deduction: 0,
    expense: 0,
    profit: 0,
    txns: 0,
  };

  const statementDays: StatementDay[] = sorted.map((day) => {
    const date = dateDaysAgo(day.daysAgo);
    const entries = [...day.transactions].sort(
      (a, b) => a.minutesOfDay - b.minutesOfDay,
    );
    let dayProfit = 0;
    for (const t of entries) {
      if (t.kind === 'send') totals.sent += t.amount;
      if (t.kind === 'receive') totals.received += t.amount;
      if (t.kind === 'expense') totals.expense += t.amount;
      totals.fees += t.customerFee;
      totals.commission += t.commission;
      totals.deduction += t.companyDeduction;
      dayProfit += t.customerFee + t.commission - t.companyDeduction;
      if (t.kind === 'expense') dayProfit -= t.amount;
    }
    totals.txns += entries.length;
    return {
      daysAgo: day.daysAgo,
      heading: `${day.daysAgo === 0 ? 'Today · ' : ''}${DAY_NAMES[date.getDay()]}, ${shortDate(date)}`,
      profitText: `Munafa ${formatRs(dayProfit)}`,
      entries: entries.map((t) => entryOf(t, date, accounts)),
    };
  });

  totals.profit =
    totals.fees + totals.commission - totals.deduction - totals.expense;

  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const fromDate = dateDaysAgo(first?.daysAgo ?? 0);
  const toDate = dateDaysAgo(last?.daysAgo ?? 0);

  return {
    shopName: shop.shopName,
    ownerName: shop.ownerName,
    periodLabel: `${shortDate(fromDate)} se ${shortDate(toDate)} tak`,
    periodFull: `${englishDate(fromDate)} — ${englishDate(toDate)}`,
    dayCount: sorted.length,
    generatedLabel: `${shortDate(new Date())} ${new Date().getFullYear()}`,
    totals,
    days: statementDays,
    fileBase: `digital-munshi-statement-${isoDate(fromDate)}-se-${isoDate(toDate)}`,
  };
}

/** Summary ke 8 khane — preview aur PDF dono yehi tartib use karte hain. */
export function statementSummaryCells(
  data: StatementData,
): { label: string; value: string; munafa?: boolean }[] {
  const t = data.totals;
  return [
    { label: 'Kul bheja', value: formatRs(t.sent) },
    { label: 'Kul liya', value: formatRs(t.received) },
    { label: 'Customer fees', value: formatRs(t.fees) },
    { label: 'Commission', value: formatRs(t.commission) },
    { label: 'Company deduction', value: formatRs(t.deduction) },
    { label: 'Kharcha', value: formatRs(t.expense) },
    { label: 'Transactions', value: String(t.txns) },
    { label: 'Kul munafa', value: formatRs(t.profit), munafa: true },
  ];
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Register/khata wala nishan: cream khata, amber spine, hisaab ki lakeerein. */
const LOGO_SVG = `<svg width="34" height="34" viewBox="0 0 48 48" aria-hidden="true"><rect x="10" y="6" width="28" height="36" rx="4" fill="#fffdf8"/><rect x="10" y="6" width="7" height="36" rx="3.5" fill="#f2a81d"/><path d="M22 16h11M22 23h11M22 30h7" stroke="#0b5a52" stroke-width="3" stroke-linecap="round"/></svg>`;

/**
 * A4 statement HTML — expo-print (device) aur web print window dono
 * yehi chalate hain. Teal/amber theme, har safhe par footer aur
 * safha number (@page margin boxes: left footer, right Safha n / kul).
 */
export function buildStatementHtml(data: StatementData): string {
  const t = data.totals;
  const summary = statementSummaryCells(data)
    .map(
      (cell) =>
        `<div class="sum${cell.munafa ? ' munafa' : ''}"><span>${escapeHtml(cell.label)}</span><b>${escapeHtml(cell.value)}</b></div>`,
    )
    .join('');

  const rows = data.days
    .map((day) => {
      const entries = day.entries
        .map(
          (en) => `<tr>
            <td class="when"><b>${escapeHtml(en.dateLabel)}</b><span>${escapeHtml(en.timeLabel)}</span></td>
            <td class="what"><b>${escapeHtml(en.accountName)} · ${escapeHtml(en.kindLabel)}</b><span>${escapeHtml(en.counterparty)}</span></td>
            <td class="amt r ${en.amountTone}">${escapeHtml(en.amountText)}</td>
            <td class="fee r">${escapeHtml(en.feeText)}</td>
            <td class="status ${en.statusTone}">${escapeHtml(en.statusText)}</td>
          </tr>`,
        )
        .join('');
      return `<tr class="day"><td colspan="5"><span>${escapeHtml(day.heading)}</span><span class="day-profit">${escapeHtml(day.profitText)}</span></td></tr>${entries}`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="ur"><head><meta charset="utf-8">
<title>Digital Munshi Statement — ${escapeHtml(data.periodLabel)}</title>
<style>
  @page {
    size: A4;
    margin: 14mm 14mm 18mm;
    @bottom-left {
      content: "Digital Munshi · Roz ka hisaab, bina register";
      font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 9px; color: #64766f;
    }
    @bottom-right {
      content: "Safha " counter(page) " / " counter(pages);
      font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 9px; color: #64766f;
    }
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #243b36; font-size: 12px; -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .band {
    background: linear-gradient(135deg, #073f3a 0%, #0b5a52 78%); color: #fff;
    border-radius: 14px; padding: 16px 18px; display: flex; gap: 14px; align-items: center;
  }
  .logo { width: 52px; height: 52px; border-radius: 14px; background: rgba(255,255,255,.10);
    border: 1px solid rgba(255,255,255,.22); display: flex; align-items: center; justify-content: center; flex: none; }
  .band .grow { flex: 1; min-width: 0; }
  .band .brand { font-size: 21px; font-weight: 800; line-height: 1.2; }
  .band .tag { font-size: 11.5px; color: #cfe8de; margin-top: 2px; }
  .band .kind { text-align: right; flex: none; }
  .band .kind b { font-size: 13px; letter-spacing: .14em; color: #f2a81d; display: block; }
  .band .kind span { font-size: 11.5px; color: #cfe8de; display: block; margin-top: 3px; }
  .shop { display: flex; justify-content: space-between; gap: 16px; padding: 14px 4px 4px; }
  .shop b { font-size: 15px; color: #073f3a; display: block; }
  .shop span { font-size: 11.5px; color: #64766f; display: block; margin-top: 2px; }
  .shop .right { text-align: right; }
  .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1px; background: #e7e2d4;
    border: 1px solid #e7e2d4; border-radius: 12px; overflow: hidden; margin: 12px 0 4px; }
  .sum { background: #eef6f1; padding: 10px 12px; }
  .sum span { display: block; font-size: 9.5px; font-weight: 800; letter-spacing: .03em;
    text-transform: uppercase; color: #64766f; }
  .sum b { display: block; font-size: 15px; color: #073f3a; margin-top: 3px; white-space: nowrap; }
  .sum.munafa { background: #fdf0d3; }
  .sum.munafa b { color: #b97a08; font-size: 16px; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  thead { display: table-header-group; }
  th { font-size: 9.5px; font-weight: 800; letter-spacing: .03em; text-transform: uppercase;
    color: #64766f; text-align: left; padding: 6px 6px; border-bottom: 2px solid #073f3a; }
  td { padding: 7px 6px; border-bottom: 1px solid #f0ebdd; vertical-align: middle; }
  tr { page-break-inside: avoid; }
  .r { text-align: right; }
  th.r { text-align: right; }
  .when b { display: block; font-size: 11.5px; color: #073f3a; white-space: nowrap; }
  .when span { display: block; font-size: 10px; color: #64766f; white-space: nowrap; margin-top: 1px; }
  .what b { display: block; font-size: 11.5px; }
  .what span { display: block; font-size: 10px; color: #64766f; margin-top: 1px; }
  .amt { font-weight: 800; font-size: 12px; white-space: nowrap; }
  .amt.pos { color: #147a4d; } .amt.neg { color: #c2412f; } .amt.neu { color: #0b5a52; }
  .fee { font-size: 11px; font-weight: 700; color: #b97a08; white-space: nowrap; }
  .status { font-size: 10.5px; font-weight: 800; white-space: nowrap; }
  .status.ok { color: #147a4d; } .status.wait { color: #b97a08; } .status.neu { color: #64766f; }
  tr.day td { background: #fdf0d3; border-bottom: none; border-radius: 8px; padding: 7px 10px;
    font-size: 11.5px; font-weight: 800; color: #073f3a; }
  tr.day .day-profit { float: right; color: #b97a08; }
  .total { display: flex; justify-content: space-between; align-items: center; gap: 16px;
    background: #073f3a; color: #fff; border-radius: 12px; padding: 13px 16px; margin-top: 14px;
    page-break-inside: avoid; }
  .total span { font-size: 10.5px; font-weight: 800; letter-spacing: .03em; text-transform: uppercase;
    color: #bfe3d8; display: block; }
  .total b { font-size: 17px; display: block; margin-top: 3px; white-space: nowrap; }
  .total .right { text-align: right; }
  .total .right b { color: #f2a81d; font-size: 19px; }
  .foot { display: flex; justify-content: space-between; gap: 16px; padding: 12px 4px 0;
    font-size: 10.5px; color: #64766f; }
  @media screen {
    body { background: #faf6ee; padding: 24px; }
    .page { background: #fff; max-width: 794px; margin: 0 auto; padding: 28px;
      border: 1px solid #e7e2d4; border-radius: 12px; box-shadow: 0 14px 34px rgba(7,63,58,.14); }
  }
</style></head>
<body><div class="page">
  <div class="band">
    <div class="logo">${LOGO_SVG}</div>
    <div class="grow"><div class="brand">Digital Munshi</div><div class="tag">Roz ka hisaab, bina register</div></div>
    <div class="kind"><b>STATEMENT</b><span>${escapeHtml(data.periodLabel)} · ${data.dayCount} din</span></div>
  </div>
  <div class="shop">
    <div><b>${escapeHtml(data.shopName)}</b><span>Malik: ${escapeHtml(data.ownerName)}</span></div>
    <div class="right"><b>${escapeHtml(data.periodLabel)}</b><span>${escapeHtml(data.periodFull)}</span></div>
  </div>
  <div class="summary">${summary}</div>
  <table>
    <thead><tr><th>Tareekh / Waqt</th><th>Khata / Number</th><th class="r">Rakam</th><th class="r">Fee</th><th>Cash status</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="total">
    <div><span>Kul jama — ${data.dayCount} din · ${t.txns} transactions</span><b>Bheja ${escapeHtml(formatRs(t.sent))} · Liya ${escapeHtml(formatRs(t.received))}</b></div>
    <div class="right"><span>Kul munafa</span><b>${escapeHtml(formatRs(t.profit))}</b></div>
  </div>
  <div class="foot">
    <span>Digital Munshi · Roz ka hisaab, bina register</span>
    <span>Statement ${escapeHtml(data.generatedLabel)} ko bani · ${escapeHtml(data.shopName)}</span>
  </div>
</div></body></html>`;
}

/**
 * CSV — din-ba-din khulasa + kul total (approved design jaisa).
 * English din naam, tareekh ISO format mein taake Excel mein sort ho.
 */
export function buildStatementCsv(
  data: StatementData,
  days: ReportDay[],
): string {
  const sorted = [...days].sort((a, b) => b.daysAgo - a.daysAgo);
  const lines = [
    'Tareekh,Din,Paisay Bheje,Paisay Liye,Customer Fees,Company Commission,Company Deduction,Kharcha,Munafa,Transactions',
  ];
  for (const day of sorted) {
    const date = dateDaysAgo(day.daysAgo);
    let sent = 0;
    let received = 0;
    let fees = 0;
    let commission = 0;
    let deduction = 0;
    let expense = 0;
    for (const t of day.transactions) {
      if (t.kind === 'send') sent += t.amount;
      if (t.kind === 'receive') received += t.amount;
      if (t.kind === 'expense') expense += t.amount;
      fees += t.customerFee;
      commission += t.commission;
      deduction += t.companyDeduction;
    }
    const profit = fees + commission - deduction - expense;
    lines.push(
      [
        isoDate(date),
        DAY_NAMES[date.getDay()],
        sent,
        received,
        fees,
        commission,
        deduction,
        expense,
        profit,
        day.transactions.length,
      ].join(','),
    );
  }
  const t = data.totals;
  lines.push(
    [
      'Total',
      '',
      t.sent,
      t.received,
      t.fees,
      t.commission,
      t.deduction,
      t.expense,
      t.profit,
      t.txns,
    ].join(','),
  );
  return lines.join('\n');
}
