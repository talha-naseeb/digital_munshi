import Constants from 'expo-constants';

import { BANKS, type BankSlug } from '@/lib/banks';
import { SCHEMA_VERSION, type PersistedState } from '@/lib/db';
import { englishDate } from '@/lib/format';
import type {
  Account,
  AccountId,
  CashStatus,
  DetectSeenRecord,
  PendingConfirmation,
  Transaction,
  TransactionKind,
  UdhaarEntry,
} from '@/lib/types';

/**
 * Backup file ka format aur us ki jaanch.
 *
 * Backup ek JSON file hai jis mein saara persisted data hota hai
 * (khate + opening balances, entries, pending, udhaar, dukaan, fee
 * rates, chuna hua bank, settings). Restore se pehle file poori
 * tarah validate hoti hai — ghalat ya adhoori file par data ko haath
 * nahi lagta, sirf Roman Urdu error toast aata hai. Validation ke
 * baad bhi data tabhi badalta hai jab user ConfirmCard par haan kahe.
 */

/** Backup format ka version — format badle to ye barhao. */
export const BACKUP_VERSION = 1;

export interface BackupFile {
  app: 'digital-munshi';
  backupVersion: number;
  /** SQLite schema version jis par ye data save tha. */
  schemaVersion: number;
  appVersion: string;
  /** ISO timestamp — backup kab banaya gaya tha. */
  exportedAt: string;
  /** Chuna hua bank (bank khate ke bankSlug se, saaf tor par bhi likha). */
  selectedBank: BankSlug | null;
  data: PersistedState;
}

/** ConfirmCard par dikhane ke liye backup ka khulasa. */
export interface BackupSummary {
  exportedAtLabel: string;
  shopName: string;
  entriesCount: number;
  pendingCount: number;
  udhaarCount: number;
  totalBalance: number;
}

export type BackupParseResult =
  | { ok: true; backup: BackupFile; summary: BackupSummary }
  | { ok: false; error: string };

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Abhi ke persisted data se backup file ka content banao. */
export function buildBackup(state: PersistedState): BackupFile {
  const bank = state.accounts.find((a) => a.id === 'bank');
  return {
    app: 'digital-munshi',
    backupVersion: BACKUP_VERSION,
    schemaVersion: SCHEMA_VERSION,
    appVersion: Constants.expoConfig?.version ?? '1.0.0',
    exportedAt: new Date().toISOString(),
    selectedBank: bank?.bankSlug ?? null,
    data: clone(state),
  };
}

export function backupFileName(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp =
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `-${pad(date.getHours())}${pad(date.getMinutes())}`;
  return `digital-munshi-backup-${stamp}.json`;
}

export function entriesCsvFileName(date = new Date()): string {
  return backupFileName(date).replace('backup', 'entries').replace('.json', '.csv');
}

// ---------------------------------------------------------------------------
// Validation — file se aaya data kabhi seedha store mein nahi jata;
// har field jaanch kar saaf copy banti hai, extra fields gir jate hain.
// ---------------------------------------------------------------------------

const ACCOUNT_IDS: AccountId[] = [
  'drawer',
  'jazzcash',
  'easypaisa',
  'sadapay',
  'nayapay',
  'bank',
];
const TRANSACTION_KINDS: TransactionKind[] = [
  'send',
  'receive',
  'expense',
  'udhaar-diya',
  'udhaar-wapas',
  'transfer',
];
const CASH_STATUSES: CashStatus[] = [
  'mil-gaya',
  'de-diya',
  'pending',
  'udhaar',
  'na',
];
const BANK_SLUGS = new Set<string>(BANKS.map((b) => b.slug));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Rakam — finite number, gol (round) kar ke. Negative sirf balance par. */
function money(value: unknown, allowNegative = false): number | null {
  if (!isFiniteNumber(value)) return null;
  if (!allowNegative && value < 0) return null;
  if (Math.abs(value) > 1_000_000_000_000) return null;
  return Math.round(value);
}

function text(value: unknown, maxLength = 500): string | null {
  return typeof value === 'string' && value.length <= maxLength ? value : null;
}

function parseAccounts(value: unknown): Account[] | null {
  if (!Array.isArray(value)) return null;
  const seen = new Set<string>();
  const accounts: Account[] = [];
  for (const raw of value) {
    if (!isRecord(raw)) return null;
    const id = raw.id;
    if (typeof id !== 'string' || !ACCOUNT_IDS.includes(id as AccountId)) {
      return null;
    }
    if (seen.has(id)) return null;
    seen.add(id);
    const name = text(raw.name, 120);
    const note = text(raw.note ?? '', 200);
    const balance = money(raw.balance, true);
    if (!name || note === null || balance === null) return null;
    const account: Account = { id: id as AccountId, name, note, balance };
    if (raw.bankSlug !== undefined && raw.bankSlug !== null) {
      if (typeof raw.bankSlug !== 'string' || !BANK_SLUGS.has(raw.bankSlug)) {
        return null;
      }
      account.bankSlug = raw.bankSlug as BankSlug;
    }
    accounts.push(account);
  }
  // App ke saaray khate honay chahiyein — adhoora backup restore nahi hota.
  if (ACCOUNT_IDS.some((id) => !seen.has(id))) return null;
  // Asal tartib (drawer pehle, bank aakhir) barqarar rakho.
  return ACCOUNT_IDS.map((id) => accounts.find((a) => a.id === id) as Account);
}

function parseTransactions(value: unknown): Transaction[] | null {
  if (!Array.isArray(value) || value.length > 100_000) return null;
  const seen = new Set<string>();
  const transactions: Transaction[] = [];
  for (const raw of value) {
    if (!isRecord(raw)) return null;
    const id = text(raw.id, 80);
    if (!id || seen.has(id)) return null;
    seen.add(id);
    if (
      typeof raw.accountId !== 'string' ||
      !ACCOUNT_IDS.includes(raw.accountId as AccountId)
    ) {
      return null;
    }
    if (
      typeof raw.kind !== 'string' ||
      !TRANSACTION_KINDS.includes(raw.kind as TransactionKind)
    ) {
      return null;
    }
    if (
      typeof raw.cashStatus !== 'string' ||
      !CASH_STATUSES.includes(raw.cashStatus as CashStatus)
    ) {
      return null;
    }
    const amount = money(raw.amount);
    const customerFee = money(raw.customerFee ?? 0);
    const companyDeduction = money(raw.companyDeduction ?? 0);
    const commission = money(raw.commission ?? 0);
    const feeRatePer1000 = isFiniteNumber(raw.feeRatePer1000)
      ? raw.feeRatePer1000
      : null;
    const counterparty = text(raw.counterparty ?? '', 200);
    const timeLabel = text(raw.timeLabel ?? '', 40);
    const minutesOfDay = isFiniteNumber(raw.minutesOfDay)
      ? Math.min(1439, Math.max(0, Math.round(raw.minutesOfDay)))
      : null;
    const note =
      raw.note === undefined || raw.note === null
        ? undefined
        : text(raw.note, 500);
    if (
      amount === null ||
      customerFee === null ||
      companyDeduction === null ||
      commission === null ||
      feeRatePer1000 === null ||
      feeRatePer1000 < 0 ||
      feeRatePer1000 > 100_000 ||
      counterparty === null ||
      timeLabel === null ||
      minutesOfDay === null ||
      note === null
    ) {
      return null;
    }
    transactions.push({
      id,
      accountId: raw.accountId as AccountId,
      kind: raw.kind as TransactionKind,
      amount,
      customerFee,
      feeRatePer1000,
      companyDeduction,
      commission,
      counterparty,
      timeLabel,
      minutesOfDay,
      cashStatus: raw.cashStatus as CashStatus,
      ...(note ? { note } : {}),
    });
  }
  return transactions;
}

function parsePending(value: unknown): PendingConfirmation[] | null {
  if (!Array.isArray(value) || value.length > 100_000) return null;
  const seen = new Set<string>();
  const pending: PendingConfirmation[] = [];
  for (const raw of value) {
    if (!isRecord(raw)) return null;
    const id = text(raw.id, 80);
    if (!id || seen.has(id)) return null;
    seen.add(id);
    if (
      typeof raw.accountId !== 'string' ||
      !ACCOUNT_IDS.includes(raw.accountId as AccountId)
    ) {
      return null;
    }
    if (raw.direction !== 'out' && raw.direction !== 'in') return null;
    const amount = money(raw.amount);
    const customerFee = money(raw.customerFee ?? 0);
    const companyDeduction = money(raw.companyDeduction ?? 0);
    const feeRatePer1000 = isFiniteNumber(raw.feeRatePer1000)
      ? raw.feeRatePer1000
      : null;
    const counterpartyNumber = text(raw.counterpartyNumber ?? '', 60);
    const timeLabel = text(raw.timeLabel ?? '', 40);
    const transactionId =
      raw.transactionId === undefined || raw.transactionId === null
        ? undefined
        : text(raw.transactionId, 80);
    if (
      amount === null ||
      customerFee === null ||
      companyDeduction === null ||
      feeRatePer1000 === null ||
      feeRatePer1000 < 0 ||
      feeRatePer1000 > 100_000 ||
      counterpartyNumber === null ||
      timeLabel === null ||
      transactionId === null
    ) {
      return null;
    }
    pending.push({
      id,
      accountId: raw.accountId as AccountId,
      direction: raw.direction,
      amount,
      customerFee,
      feeRatePer1000,
      companyDeduction,
      counterpartyNumber,
      timeLabel,
      ...(transactionId ? { transactionId } : {}),
    });
  }
  return pending;
}

function parseUdhaar(value: unknown): UdhaarEntry[] | null {
  if (!Array.isArray(value) || value.length > 100_000) return null;
  const seen = new Set<string>();
  const udhaar: UdhaarEntry[] = [];
  for (const raw of value) {
    if (!isRecord(raw)) return null;
    const id = text(raw.id, 80);
    if (!id || seen.has(id)) return null;
    seen.add(id);
    const name = text(raw.name, 200);
    const note = text(raw.note ?? '', 500);
    const amount = money(raw.amount);
    const sinceLabel = text(raw.sinceLabel ?? '', 80);
    if (!name || note === null || amount === null || sinceLabel === null) {
      return null;
    }
    udhaar.push({ id, name, note, amount, sinceLabel });
  }
  return udhaar;
}

/** Dedupe keys — purane backup mein nahi hoti, tab khaali list. */
function parseDetectSeen(value: unknown): DetectSeenRecord[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 1000) return null;
  const seen: DetectSeenRecord[] = [];
  for (const raw of value) {
    if (!isRecord(raw)) return null;
    const key = text(raw.key, 200);
    if (!key || !isFiniteNumber(raw.at)) return null;
    seen.push({ key, at: raw.at });
  }
  return seen;
}

function boolOr(value: unknown, fallback: boolean): boolean | null {
  if (value === undefined) return fallback;
  return typeof value === 'boolean' ? value : null;
}

/**
 * Backup file ka text parho aur jaancho. Kuch bhi ghalat ho to
 * { ok: false } Roman Urdu wajah ke saath — caller data ko haath
 * nahi lagata. Sahi ho to saaf-suthri copy milti hai jo store ke
 * restore raaste se SQLite tak jati hai.
 */
export function parseBackup(jsonText: string): BackupParseResult {
  const invalid = (error: string): BackupParseResult => ({ ok: false, error });

  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    return invalid(
      'Ye file parhi nahi gayi — ye Digital Munshi ki backup file nahi lagti. Data waisa hi hai, kuch nahi badla.',
    );
  }
  if (!isRecord(raw) || raw.app !== 'digital-munshi' || !isRecord(raw.data)) {
    return invalid(
      'Ye Digital Munshi ki backup file nahi hai. Sahi backup file chunein — data waisa hi hai, kuch nahi badla.',
    );
  }
  if (
    !isFiniteNumber(raw.backupVersion) ||
    raw.backupVersion < 1 ||
    raw.backupVersion > BACKUP_VERSION ||
    !isFiniteNumber(raw.schemaVersion) ||
    raw.schemaVersion < 1 ||
    raw.schemaVersion > SCHEMA_VERSION
  ) {
    return invalid(
      'Ye backup is app se naye version ka hai — pehle app update karein, phir restore karein. Data waisa hi hai.',
    );
  }
  const exportedAt =
    typeof raw.exportedAt === 'string' ? new Date(raw.exportedAt) : null;
  if (!exportedAt || Number.isNaN(exportedAt.getTime())) {
    return invalid(
      'Backup file adhoori hai (tareekh nahi mili). Data waisa hi hai, kuch nahi badla.',
    );
  }

  const data = raw.data;
  const accounts = parseAccounts(data.accounts);
  const openingBalances =
    data.openingBalances === null || data.openingBalances === undefined
      ? null
      : parseAccounts(data.openingBalances);
  const transactions = parseTransactions(data.transactions);
  const pending = parsePending(data.pending);
  const udhaar = parseUdhaar(data.udhaar);
  if (
    !accounts ||
    (data.openingBalances != null && !openingBalances) ||
    !transactions ||
    !pending ||
    !udhaar
  ) {
    return invalid(
      'Backup file ka data adhoora ya kharab hai — restore nahi hua. Data waisa hi hai, kuch nahi badla.',
    );
  }

  const feeRatesRaw = isRecord(data.feeRates) ? data.feeRates : null;
  const sendPer1000 = feeRatesRaw?.sendPer1000;
  const receivePer1000 = feeRatesRaw?.receivePer1000;
  if (
    !isFiniteNumber(sendPer1000) ||
    !isFiniteNumber(receivePer1000) ||
    sendPer1000 < 0 ||
    receivePer1000 < 0 ||
    sendPer1000 > 100_000 ||
    receivePer1000 > 100_000
  ) {
    return invalid(
      'Backup file mein fee rates theek nahi hain — restore nahi hua. Data waisa hi hai.',
    );
  }

  const shopRaw = isRecord(data.shop) ? data.shop : null;
  const shopName = shopRaw ? text(shopRaw.shopName ?? '', 200) : null;
  const ownerName = shopRaw ? text(shopRaw.ownerName ?? '', 200) : null;
  if (shopName === null || ownerName === null) {
    return invalid(
      'Backup file mein dukaan ki maloomat theek nahi — restore nahi hua. Data waisa hi hai.',
    );
  }

  const settingsRaw = isRecord(data.settings) ? data.settings : {};
  const smsDetect = boolOr(settingsRaw.smsDetect, true);
  const notificationDetect = boolOr(settingsRaw.notificationDetect, true);
  const emailDetect = boolOr(settingsRaw.emailDetect, false);
  const entryNotifications = boolOr(settingsRaw.entryNotifications, true);
  const dayCloseTime = text(settingsRaw.dayCloseTime ?? '10:00 PM', 40);
  const detectSeen = parseDetectSeen(data.detectSeen);
  const dayClosed = boolOr(data.dayClosed, false);
  const isSampleData = boolOr(data.isSampleData, false);
  const expectedCash = money(data.expectedCash ?? 0, true);
  const entryCounter = isFiniteNumber(data.entryCounter)
    ? Math.max(0, Math.round(data.entryCounter))
    : 100;
  if (
    smsDetect === null ||
    notificationDetect === null ||
    emailDetect === null ||
    entryNotifications === null ||
    dayCloseTime === null ||
    dayClosed === null ||
    isSampleData === null ||
    detectSeen === null ||
    expectedCash === null
  ) {
    return invalid(
      'Backup file ki settings theek nahi hain — restore nahi hua. Data waisa hi hai.',
    );
  }

  // Chuna hua bank: top-level selectedBank jeet-ta hai, warna khate wala.
  let selectedBank: BankSlug | null = null;
  if (raw.selectedBank !== undefined && raw.selectedBank !== null) {
    if (
      typeof raw.selectedBank !== 'string' ||
      !BANK_SLUGS.has(raw.selectedBank)
    ) {
      return invalid(
        'Backup file mein bank theek nahi hai — restore nahi hua. Data waisa hi hai.',
      );
    }
    selectedBank = raw.selectedBank as BankSlug;
  }
  const applyBank = (list: Account[]): Account[] =>
    selectedBank
      ? list.map((a) =>
          a.id === 'bank' ? { ...a, bankSlug: selectedBank as BankSlug } : a,
        )
      : list;
  const finalAccounts = applyBank(accounts);
  selectedBank =
    selectedBank ??
    finalAccounts.find((a) => a.id === 'bank')?.bankSlug ??
    null;

  const cleanData: PersistedState = {
    accounts: finalAccounts,
    openingBalances: openingBalances ? applyBank(openingBalances) : null,
    transactions,
    pending,
    udhaar,
    feeRates: { sendPer1000, receivePer1000 },
    shop: { shopName, ownerName },
    settings: {
      smsDetect,
      notificationDetect,
      emailDetect,
      entryNotifications,
      dayCloseTime,
    },
    expectedCash,
    dayClosed,
    isSampleData,
    entryCounter,
    detectSeen,
    updatedAt: 0,
  };

  const backup: BackupFile = {
    app: 'digital-munshi',
    backupVersion: raw.backupVersion,
    schemaVersion: raw.schemaVersion,
    appVersion:
      typeof raw.appVersion === 'string' ? raw.appVersion : 'maloom nahi',
    exportedAt: exportedAt.toISOString(),
    selectedBank,
    data: cleanData,
  };

  const timeLabel = exportedAt.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return {
    ok: true,
    backup,
    summary: {
      exportedAtLabel: `${englishDate(exportedAt)}, ${timeLabel}`,
      shopName: shopName || 'Dukaan ka naam nahi likha',
      entriesCount: transactions.length,
      pendingCount: pending.length,
      udhaarCount: udhaar.length,
      totalBalance: finalAccounts.reduce((sum, a) => sum + a.balance, 0),
    },
  };
}

// ---------------------------------------------------------------------------
// CSV — saari entries ek file mein (Excel mein khul jati hai)
// ---------------------------------------------------------------------------

const KIND_LABELS: Record<TransactionKind, string> = {
  send: 'Paisay Bheje',
  receive: 'Paisay Aaye',
  expense: 'Kharcha',
  'udhaar-diya': 'Udhaar Diya',
  'udhaar-wapas': 'Udhaar Wapas',
  transfer: 'Transfer',
};

const CASH_LABELS: Record<CashStatus, string> = {
  'mil-gaya': 'Cash mil gaya',
  'de-diya': 'Cash de diya',
  pending: 'Cash pending',
  udhaar: 'Udhaar',
  na: '-',
};

function csvCell(value: string | number): string {
  const textValue = String(value);
  return /[",\n]/.test(textValue)
    ? `"${textValue.replace(/"/g, '""')}"`
    : textValue;
}

/** Saari entries ki CSV — khate ka asal naam (bank ka specific naam). */
export function buildEntriesCsv(state: PersistedState): string {
  const accountName = (id: AccountId) =>
    state.accounts.find((a) => a.id === id)?.name ?? id;
  const rows: (string | number)[][] = [
    [
      'Waqt',
      'Khata',
      'Qisam',
      'Number / Naam',
      'Rakam (Rs)',
      'Customer Fee (Rs)',
      'Fee Rate (per 1000)',
      'Company Deduction (Rs)',
      'Commission (Rs)',
      'Cash Status',
      'Note',
    ],
    ...state.transactions.map((t) => [
      t.timeLabel,
      accountName(t.accountId),
      KIND_LABELS[t.kind],
      t.counterparty,
      t.amount,
      t.customerFee,
      t.feeRatePer1000,
      t.companyDeduction,
      t.commission,
      CASH_LABELS[t.cashStatus],
      t.note ?? '',
    ]),
  ];
  // BOM taake Excel Urdu/English text theek parhe.
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\n');
}
