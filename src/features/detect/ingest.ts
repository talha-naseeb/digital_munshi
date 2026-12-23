import { calcCustomerFee, MONTH_NAMES } from '../../lib/format.ts';
import type {
  AppSettings,
  DetectSeenRecord,
  FeeRates,
  PendingConfirmation,
  Transaction,
} from '../../lib/types.ts';
import {
  isOtpMessage,
  parseDetectMessage,
  PROVIDER_LABELS,
  type DetectInput,
  type ParsedTransaction,
} from './parser.ts';

/**
 * Ingest pipeline — detected message ko hisaab ki entry banata hai.
 * Ye bhi pure hai: store isay abhi ki haalat (settings toggles, fee
 * rates, dedupe keys, entry counter) deta hai, ye faisla aur nayi
 * entry wapas karta hai. Store phir balances/expected cash laagu kar
 * ke SQLite auto-save par chhor deta hai.
 *
 * Hisaab ke usool (manual entries walay hi):
 * - Bheja (out): wallet se amount + company deduction gaya, commission
 *   aaya; drawer/expected cash mein amount + customer fee aana hai.
 * - Liya (in): wallet mein amount − deduction + commission aaya;
 *   drawer/expected cash se amount − customer fee dena hai.
 * - Customer fee hamesha fee settings ke rate se pro-rata banti hai
 *   aur rate entry par likha jata hai (purani entry ka rate nahi
 *   badalta). Message mein likhi fee company deduction hai, customer
 *   fee nahi — dono hamesha alag lines.
 * - Cash confirm hona baqi hai: pending confirmation banti hai,
 *   "Cash mil gaya / de diya" ek tap se status badal jata hai.
 *   Balances entry ke waqt hi update hote hain (manual entry ki tarah);
 *   din band par ginna hua cash Expected Cash se milaya jata hai.
 */

/** Bina txn id ke duplicate pehchanne ki window (SMS + notification). */
export const DEDUPE_WINDOW_MS = 15 * 60 * 1000;
/** Dedupe keys ki hadd — purani keys khud gir jati hain. */
export const DETECT_SEEN_CAP = 1000;
const DETECT_SEEN_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export interface IngestContext {
  settings: AppSettings;
  feeRates: FeeRates;
  seen: DetectSeenRecord[];
  entryCounter: number;
  now?: number;
}

export type IngestResult =
  | {
      status: 'added';
      txn: ParsedTransaction;
      transaction: Transaction;
      pending: PendingConfirmation | null;
      /** Wallet/bank khate ka farq. */
      walletDelta: number;
      /** Drawer cash ka farq (expected cash bhi itna hi badalta hai). */
      drawerDelta: number;
      seen: DetectSeenRecord[];
      entryCounter: number;
    }
  | { status: 'duplicate'; txn: ParsedTransaction }
  | { status: 'otp' }
  | { status: 'disabled' }
  | { status: 'unrecognized'; reason: string };

function dedupeKeys(txn: ParsedTransaction): { idKey?: string; fingerprint: string } {
  const counterparty = (
    txn.counterpartyNumber ??
    txn.counterpartyName ??
    ''
  ).replace(/[^a-z0-9]/gi, '');
  return {
    ...(txn.txnId
      ? { idKey: `id|${txn.provider}|${txn.txnId.toLowerCase()}` }
      : {}),
    fingerprint: [
      'fp',
      txn.provider,
      txn.direction,
      txn.amount,
      counterparty.toLowerCase(),
      txn.commissionOnly ? 'commission' : 'txn',
    ].join('|'),
  };
}

function isDuplicate(
  txn: ParsedTransaction,
  seen: DetectSeenRecord[],
): boolean {
  const { idKey, fingerprint } = dedupeKeys(txn);
  return seen.some((record) => {
    if (idKey && record.key === idKey) return true;
    return (
      record.key === fingerprint &&
      Math.abs(record.at - txn.timestamp) <= DEDUPE_WINDOW_MS
    );
  });
}

function pruneSeen(
  seen: DetectSeenRecord[],
  now: number,
): DetectSeenRecord[] {
  const fresh = seen.filter((record) => now - record.at <= DETECT_SEEN_MAX_AGE_MS);
  return fresh.length > DETECT_SEEN_CAP
    ? fresh.slice(fresh.length - DETECT_SEEN_CAP)
    : fresh;
}

function timeLabels(timestamp: number, now: number) {
  const date = new Date(timestamp);
  const hours24 = date.getHours();
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const timeLabel = `${hours12}:${minutes} ${suffix}`;
  const today = new Date(now);
  const sameDay =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();
  return {
    timeLabel,
    minutesOfDay: hours24 * 60 + date.getMinutes(),
    pendingTimeLabel: sameDay
      ? `Today ${timeLabel}`
      : `${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${timeLabel}`,
  };
}

const SOURCE_LABELS = {
  sms: 'SMS',
  notification: 'notification',
  email: 'email',
} as const;

/**
 * Ek message ko pipeline se guzaro. Tartib lazmi hai:
 * OTP guard sab se pehle (parser ke andar bhi) → toggle → parse →
 * dedupe → entry. OTP aur band toggle par kuch save nahi hota,
 * dedupe key bhi nahi.
 */
export function ingestDetectMessage(
  input: DetectInput,
  context: IngestContext,
): IngestResult {
  if (isOtpMessage(input.text ?? '')) return { status: 'otp' };

  const enabled =
    input.source === 'sms'
      ? context.settings.smsDetect
      : input.source === 'notification'
        ? context.settings.notificationDetect
        : context.settings.emailDetect;
  if (!enabled) return { status: 'disabled' };

  const outcome = parseDetectMessage(input);
  if (outcome.kind === 'otp') return { status: 'otp' };
  if (outcome.kind === 'unrecognized') {
    return { status: 'unrecognized', reason: outcome.reason };
  }
  const txn = outcome.txn;

  if (isDuplicate(txn, context.seen)) {
    return { status: 'duplicate', txn };
  }

  const now = context.now ?? Date.now();
  const { idKey, fingerprint } = dedupeKeys(txn);
  const seen = pruneSeen(
    [
      ...context.seen,
      ...(idKey ? [{ key: idKey, at: txn.timestamp }] : []),
      { key: fingerprint, at: txn.timestamp },
    ],
    now,
  );

  const labels = timeLabels(txn.timestamp, now);
  const providerLabel = PROVIDER_LABELS[txn.provider];
  const note =
    `Auto-detect: ${providerLabel} ${SOURCE_LABELS[txn.source]}` +
    (txn.txnId ? ` · Trx ${txn.txnId}` : '');
  let entryCounter = context.entryCounter + 1;

  // Sirf commission: customer len-den nahi, cash pending nahi,
  // munafa commission line se ginna jayega, wallet mein paisay aaye.
  if (txn.commissionOnly) {
    const transaction: Transaction = {
      id: `t${entryCounter}`,
      accountId: txn.accountId,
      kind: 'receive',
      amount: txn.amount,
      customerFee: 0,
      feeRatePer1000: 0,
      companyDeduction: 0,
      commission: txn.amount,
      counterparty: `${providerLabel} commission`,
      timeLabel: labels.timeLabel,
      minutesOfDay: labels.minutesOfDay,
      cashStatus: 'na',
      note,
    };
    return {
      status: 'added',
      txn,
      transaction,
      pending: null,
      walletDelta: txn.amount,
      drawerDelta: 0,
      seen,
      entryCounter,
    };
  }

  const isOut = txn.direction === 'out';
  const feeRatePer1000 = isOut
    ? context.feeRates.sendPer1000
    : context.feeRates.receivePer1000;
  const customerFee = calcCustomerFee(txn.amount, feeRatePer1000);
  // Message ki fee/deduction company ki hai — customer fee se alag line.
  const companyDeduction = txn.companyDeduction ?? txn.statedFee ?? 0;
  const commission = txn.commission ?? 0;
  const counterparty =
    txn.counterpartyNumber ?? txn.counterpartyName ?? providerLabel;

  const transaction: Transaction = {
    id: `t${entryCounter}`,
    accountId: txn.accountId,
    kind: isOut ? 'send' : 'receive',
    amount: txn.amount,
    customerFee,
    feeRatePer1000,
    companyDeduction,
    commission,
    counterparty,
    timeLabel: labels.timeLabel,
    minutesOfDay: labels.minutesOfDay,
    cashStatus: 'pending',
    note,
  };

  entryCounter += 1;
  const pending: PendingConfirmation = {
    id: `p${entryCounter}`,
    accountId: txn.accountId,
    direction: txn.direction,
    amount: txn.amount,
    customerFee,
    feeRatePer1000,
    companyDeduction,
    counterpartyNumber: counterparty,
    timeLabel: labels.pendingTimeLabel,
    transactionId: transaction.id,
  };

  const walletDelta = isOut
    ? -txn.amount - companyDeduction + commission
    : txn.amount - companyDeduction + commission;
  const drawerDelta = isOut
    ? txn.amount + customerFee
    : -(txn.amount - customerFee);

  return {
    status: 'added',
    txn,
    transaction,
    pending,
    walletDelta,
    drawerDelta,
    seen,
    entryCounter,
  };
}
