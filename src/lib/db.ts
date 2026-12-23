import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

import type { BankSlug } from './banks';
import type {
  Account,
  AccountId,
  AppSettings,
  DetectSeenRecord,
  CashStatus,
  FeeRates,
  PendingConfirmation,
  ShopInfo,
  Transaction,
  TransactionDirection,
  TransactionKind,
  UdhaarEntry,
} from './types';

/**
 * Local database — data phone ke andar hi rehta hai, koi server nahi.
 *
 * Native (Android/iOS): asal expo-sqlite, normalized tables:
 *   accounts (scope 'current' | 'opening' — din band ke baad kal ke
 *   opening balances bhi yehi table), transactions,
 *   pending_confirmations, udhaar, settings (key/value: shop, fee
 *   rates, toggles, expected cash, sample flag, schema version...).
 *
 * Web: pehle expo-sqlite (wasm + COOP/COEP, metro.config.js) try hota
 * hai. Agar browser mein SQLite na chale (wasm/worker block ya bohat
 * slow first load) to saaf fallback hai: wohi PersistedState
 * localStorage mein JSON. Har save par updatedAt stamp lagta hai aur
 * load par dono jagah ka data mila kar jo naya ho wohi jeet-ta hai —
 * fallback wala naya data SQLite mein import ho jata hai, is liye
 * ek dafa fallback lagne se data hamesha ke liye idhar nahi phansta.
 * Phone par hamesha SQLite hi hai — fallback sirf web test ke liye.
 *
 * Agar load fail ho jaye (mode 'memory') to kuch bhi save nahi hota,
 * taake purana data sample seed se overwrite na ho jaye.
 */

export type StorageMode = 'sqlite' | 'web-local' | 'memory';

/** Store ka woh hissa jo save hota hai (toast/hydrated nahi). */
export interface PersistedState {
  accounts: Account[];
  openingBalances: Account[] | null;
  transactions: Transaction[];
  pending: PendingConfirmation[];
  udhaar: UdhaarEntry[];
  feeRates: FeeRates;
  shop: ShopInfo;
  settings: AppSettings;
  /** Drawer mein hona chahiye wala cash (today summary is se banta hai). */
  expectedCash: number;
  dayClosed: boolean;
  /** Sample seed chal raha hai — pehli asal entry par false ho jata hai. */
  isSampleData: boolean;
  /** Nayi entry ids ka counter — restart par id takraye nahi. */
  entryCounter: number;
  /** Auto-detect dedupe keys — wohi transaction dobara na jude. */
  detectSeen: DetectSeenRecord[];
  /** Aakhri save ka waqt (ms) — web par naya data pehchanne ke liye. */
  updatedAt?: number;
}

export interface LoadResult {
  /** null = pehli dafa app khula, abhi koi data save nahi. */
  state: PersistedState | null;
  mode: StorageMode;
  /** true = load fail hua; purana data mehfooz rakhne ke liye save band. */
  failed: boolean;
}

/** SQLite schema version — backup file mein bhi likha jata hai. */
export const SCHEMA_VERSION = 1;
const DB_NAME = 'digital-munshi.db';
const WEB_STATE_KEY = 'digital-munshi:state:v1';
const WEB_BACKEND_KEY = 'digital-munshi:backend';
/** Web par wasm worker atak jaye to itni der baad fallback. */
// Dev web par wasm pehli dafa load honay mein waqt lag sakta hai,
// is liye timeout naram rakha hai; asal block aam tor par foran
// error deta hai, hang nahi karta.
const WEB_SQLITE_TIMEOUT_MS = 10000;

// ---------------------------------------------------------------------------
// SQLite backend
// ---------------------------------------------------------------------------

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;
/** Aakhri save/load ka snapshot — agli save mein sirf badli rows likhti hain. */
let lastSaved: PersistedState | null = null;

function cloneState(state: PersistedState): PersistedState {
  return JSON.parse(JSON.stringify(state)) as PersistedState;
}

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync(DB_NAME).then(async (db) => {
      await migrate(db);
      return db;
    });
    // Fail ho to agli koshish dobara ho sakay.
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

async function tableColumns(
  db: SQLite.SQLiteDatabase,
  table: string,
): Promise<string[]> {
  const rows = await db.getAllAsync<{ name: string }>(
    `PRAGMA table_info(${table})`,
  );
  return rows.map((r) => r.name);
}

/**
 * Purana draft schema (sirf tables bane thay, data kabhi likha nahi gaya)
 * naye schema se alag tha. Aisi table khaali ho to gira kar nayi banti
 * hai; agar kabhi rows hon to *_legacy_v0 naam se mehfooz reh jati hai,
 * data zaya nahi hota.
 */
async function retireDraftTable(
  db: SQLite.SQLiteDatabase,
  table: string,
  isDraftShape: (columns: string[]) => boolean,
): Promise<void> {
  const columns = await tableColumns(db, table);
  if (columns.length === 0 || !isDraftShape(columns)) return;
  const row = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM ${table}`,
  );
  if (!row || row.n === 0) {
    await db.execAsync(`DROP TABLE ${table}`);
    return;
  }
  let legacy = `${table}_legacy_v0`;
  let suffix = 1;
  while ((await tableColumns(db, legacy)).length > 0) {
    suffix += 1;
    legacy = `${table}_legacy_v0_${suffix}`;
  }
  await db.execAsync(`ALTER TABLE ${table} RENAME TO ${legacy}`);
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  // WAL sirf native par — web (wa-sqlite) par journal_mode laagu nahi.
  if (Platform.OS !== 'web') {
    await db.execAsync('PRAGMA journal_mode = WAL;');
  }

  await retireDraftTable(db, 'accounts', (cols) => !cols.includes('scope'));
  await retireDraftTable(
    db,
    'transactions',
    (cols) => cols.includes('direction') && !cols.includes('kind'),
  );
  await retireDraftTable(
    db,
    'udhaar',
    (cols) => cols.includes('customer_name') && !cols.includes('since_label'),
  );

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS accounts (
      scope TEXT NOT NULL CHECK (scope IN ('current', 'opening')),
      id TEXT NOT NULL,
      name TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      balance INTEGER NOT NULL DEFAULT 0,
      bank_slug TEXT,
      sort INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (scope, id)
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      account_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      amount INTEGER NOT NULL,
      customer_fee INTEGER NOT NULL DEFAULT 0,
      fee_rate_per_1000 INTEGER NOT NULL DEFAULT 0,
      company_deduction INTEGER NOT NULL DEFAULT 0,
      commission INTEGER NOT NULL DEFAULT 0,
      counterparty TEXT NOT NULL DEFAULT '',
      time_label TEXT NOT NULL DEFAULT '',
      minutes_of_day INTEGER NOT NULL DEFAULT 0,
      cash_status TEXT NOT NULL DEFAULT 'na',
      note TEXT,
      sort INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS pending_confirmations (
      id TEXT PRIMARY KEY,
      account_id TEXT NOT NULL,
      direction TEXT NOT NULL CHECK (direction IN ('out', 'in')),
      amount INTEGER NOT NULL,
      customer_fee INTEGER NOT NULL DEFAULT 0,
      fee_rate_per_1000 INTEGER NOT NULL DEFAULT 0,
      company_deduction INTEGER NOT NULL DEFAULT 0,
      counterparty_number TEXT NOT NULL DEFAULT '',
      time_label TEXT NOT NULL DEFAULT '',
      transaction_id TEXT,
      sort INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS udhaar (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      amount INTEGER NOT NULL,
      since_label TEXT NOT NULL DEFAULT '',
      sort INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Naye version ka data purani app se overwrite na ho.
  const versionRow = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'schema_version'",
  );
  const version = versionRow ? Number(versionRow.value) : 0;
  if (version > SCHEMA_VERSION) {
    throw new Error(
      `Database schema version ${version} is app se naya hai (app: ${SCHEMA_VERSION})`,
    );
  }
}

interface AccountRow {
  scope: string;
  id: string;
  name: string;
  note: string;
  balance: number;
  bank_slug: string | null;
}

interface TransactionRow {
  id: string;
  account_id: string;
  kind: string;
  amount: number;
  customer_fee: number;
  fee_rate_per_1000: number;
  company_deduction: number;
  commission: number;
  counterparty: string;
  time_label: string;
  minutes_of_day: number;
  cash_status: string;
  note: string | null;
}

interface PendingRow {
  id: string;
  account_id: string;
  direction: string;
  amount: number;
  customer_fee: number;
  fee_rate_per_1000: number;
  company_deduction: number;
  counterparty_number: string;
  time_label: string;
  transaction_id: string | null;
}

interface UdhaarRow {
  id: string;
  name: string;
  note: string;
  amount: number;
  since_label: string;
}

/** Dedupe keys settings kv mein JSON — kharab ho to khaali list (entry phir bhi chalegi). */
function parseDetectSeen(raw: string | undefined): DetectSeenRecord[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is DetectSeenRecord =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as DetectSeenRecord).key === 'string' &&
        typeof (item as DetectSeenRecord).at === 'number',
    );
  } catch {
    return [];
  }
}

function accountFromRow(row: AccountRow): Account {
  return {
    id: row.id as AccountId,
    ...(row.bank_slug ? { bankSlug: row.bank_slug as BankSlug } : {}),
    name: row.name,
    note: row.note,
    balance: row.balance,
  };
}

async function loadFromSqlite(): Promise<PersistedState | null> {
  const db = await getDb();
  const settingRows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM settings',
  );
  const kv = new Map(settingRows.map((r) => [r.key, r.value]));
  if (!kv.has('seeded')) return null;

  const accountRows = await db.getAllAsync<AccountRow>(
    'SELECT scope, id, name, note, balance, bank_slug FROM accounts ORDER BY sort',
  );
  const accounts = accountRows
    .filter((r) => r.scope === 'current')
    .map(accountFromRow);
  const opening = accountRows
    .filter((r) => r.scope === 'opening')
    .map(accountFromRow);
  if (accounts.length === 0) {
    throw new Error('Saved data adhoora hai (khate nahi mile)');
  }

  const transactionRows = await db.getAllAsync<TransactionRow>(
    'SELECT * FROM transactions ORDER BY sort',
  );
  const pendingRows = await db.getAllAsync<PendingRow>(
    'SELECT * FROM pending_confirmations ORDER BY sort',
  );
  const udhaarRows = await db.getAllAsync<UdhaarRow>(
    'SELECT * FROM udhaar ORDER BY sort',
  );

  const num = (key: string, fallback: number) => {
    const value = Number(kv.get(key));
    return Number.isFinite(value) ? value : fallback;
  };
  const bool = (key: string, fallback: boolean) =>
    kv.has(key) ? kv.get(key) === '1' : fallback;

  const state: PersistedState = {
    accounts,
    openingBalances: opening.length > 0 ? opening : null,
    transactions: transactionRows.map((r) => ({
      id: r.id,
      accountId: r.account_id as AccountId,
      kind: r.kind as TransactionKind,
      amount: r.amount,
      customerFee: r.customer_fee,
      feeRatePer1000: r.fee_rate_per_1000,
      companyDeduction: r.company_deduction,
      commission: r.commission,
      counterparty: r.counterparty,
      timeLabel: r.time_label,
      minutesOfDay: r.minutes_of_day,
      cashStatus: r.cash_status as CashStatus,
      ...(r.note ? { note: r.note } : {}),
    })),
    pending: pendingRows.map((r) => ({
      id: r.id,
      accountId: r.account_id as AccountId,
      direction: r.direction as TransactionDirection,
      amount: r.amount,
      customerFee: r.customer_fee,
      feeRatePer1000: r.fee_rate_per_1000,
      companyDeduction: r.company_deduction,
      counterpartyNumber: r.counterparty_number,
      timeLabel: r.time_label,
      ...(r.transaction_id ? { transactionId: r.transaction_id } : {}),
    })),
    udhaar: udhaarRows.map((r) => ({
      id: r.id,
      name: r.name,
      note: r.note,
      amount: r.amount,
      sinceLabel: r.since_label,
    })),
    feeRates: {
      sendPer1000: num('fee_send_per_1000', 20),
      receivePer1000: num('fee_receive_per_1000', 10),
    },
    shop: {
      shopName: kv.get('shop_name') ?? '',
      ownerName: kv.get('owner_name') ?? '',
    },
    settings: {
      smsDetect: bool('setting_sms_detect', true),
      notificationDetect: bool('setting_notification_detect', true),
      emailDetect: bool('setting_email_detect', false),
      entryNotifications: bool('setting_entry_notifications', true),
      dayCloseTime: kv.get('setting_day_close_time') ?? '10:00 PM',
    },
    expectedCash: num('expected_cash', 0),
    dayClosed: bool('day_closed', false),
    isSampleData: bool('is_sample_data', false),
    entryCounter: num('entry_counter', 100),
    detectSeen: parseDetectSeen(kv.get('detect_seen_keys')),
    updatedAt: num('updated_at', 0),
  };
  lastSaved = cloneState(state);
  return state;
}

/** Id ke hisaab se badli hui aur hati hui rows nikaalo. */
function diffById<T extends { id: string }>(
  prev: T[],
  next: T[],
): { upserts: { item: T; index: number }[]; deleteIds: string[] } {
  const prevById = new Map(
    prev.map((item) => [item.id, JSON.stringify(item)]),
  );
  const nextIds = new Set(next.map((item) => item.id));
  return {
    upserts: next
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => prevById.get(item.id) !== JSON.stringify(item)),
    deleteIds: prev.filter((item) => !nextIds.has(item.id)).map((i) => i.id),
  };
}

/**
 * Snapshot save — lekin sirf badli hui rows likhti hain (diff), poori
 * table har entry par dobara nahi likhti. Pehli save (seed) par tables
 * saaf kar ke poora snapshot jata hai. Sab ek transaction mein, taake
 * app beech mein band ho to adhoora data na bache.
 */
async function saveToSqlite(state: PersistedState): Promise<void> {
  const db = await getDb();
  const prev = lastSaved;
  await db.withTransactionAsync(async () => {
    if (!prev) {
      await db.execAsync(`
        DELETE FROM accounts;
        DELETE FROM transactions;
        DELETE FROM pending_confirmations;
        DELETE FROM udhaar;
      `);
    }

    const syncAccounts = async (
      scope: string,
      prevList: Account[],
      nextList: Account[],
    ) => {
      const { upserts, deleteIds } = diffById(prevList, nextList);
      for (const id of deleteIds) {
        await db.runAsync(
          'DELETE FROM accounts WHERE scope = ? AND id = ?',
          scope,
          id,
        );
      }
      for (const { item: account, index } of upserts) {
        await db.runAsync(
          'INSERT OR REPLACE INTO accounts (scope, id, name, note, balance, bank_slug, sort) VALUES (?, ?, ?, ?, ?, ?, ?)',
          scope,
          account.id,
          account.name,
          account.note,
          Math.round(account.balance),
          account.bankSlug ?? null,
          index,
        );
      }
    };
    await syncAccounts('current', prev?.accounts ?? [], state.accounts);
    await syncAccounts(
      'opening',
      prev?.openingBalances ?? [],
      state.openingBalances ?? [],
    );

    const txDiff = diffById(prev?.transactions ?? [], state.transactions);
    for (const id of txDiff.deleteIds) {
      await db.runAsync('DELETE FROM transactions WHERE id = ?', id);
    }
    for (const { item: t, index } of txDiff.upserts) {
      await db.runAsync(
        `INSERT OR REPLACE INTO transactions
           (id, account_id, kind, amount, customer_fee, fee_rate_per_1000,
            company_deduction, commission, counterparty, time_label,
            minutes_of_day, cash_status, note, sort)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        t.id,
        t.accountId,
        t.kind,
        Math.round(t.amount),
        Math.round(t.customerFee),
        t.feeRatePer1000,
        Math.round(t.companyDeduction),
        Math.round(t.commission),
        t.counterparty,
        t.timeLabel,
        t.minutesOfDay,
        t.cashStatus,
        t.note ?? null,
        index,
      );
    }

    const pendingDiff = diffById(prev?.pending ?? [], state.pending);
    for (const id of pendingDiff.deleteIds) {
      await db.runAsync('DELETE FROM pending_confirmations WHERE id = ?', id);
    }
    for (const { item: p, index } of pendingDiff.upserts) {
      await db.runAsync(
        `INSERT OR REPLACE INTO pending_confirmations
           (id, account_id, direction, amount, customer_fee,
            fee_rate_per_1000, company_deduction, counterparty_number,
            time_label, transaction_id, sort)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        p.id,
        p.accountId,
        p.direction,
        Math.round(p.amount),
        Math.round(p.customerFee),
        p.feeRatePer1000,
        Math.round(p.companyDeduction),
        p.counterpartyNumber,
        p.timeLabel,
        p.transactionId ?? null,
        index,
      );
    }

    const udhaarDiff = diffById(prev?.udhaar ?? [], state.udhaar);
    for (const id of udhaarDiff.deleteIds) {
      await db.runAsync('DELETE FROM udhaar WHERE id = ?', id);
    }
    for (const { item: u, index } of udhaarDiff.upserts) {
      await db.runAsync(
        'INSERT OR REPLACE INTO udhaar (id, name, note, amount, since_label, sort) VALUES (?, ?, ?, ?, ?, ?)',
        u.id,
        u.name,
        u.note,
        Math.round(u.amount),
        u.sinceLabel,
        index,
      );
    }

    const kv: Record<string, string> = {
      schema_version: String(SCHEMA_VERSION),
      seeded: '1',
      expected_cash: String(Math.round(state.expectedCash)),
      day_closed: state.dayClosed ? '1' : '0',
      is_sample_data: state.isSampleData ? '1' : '0',
      entry_counter: String(state.entryCounter),
      updated_at: String(state.updatedAt ?? 0),
      fee_send_per_1000: String(state.feeRates.sendPer1000),
      fee_receive_per_1000: String(state.feeRates.receivePer1000),
      shop_name: state.shop.shopName,
      owner_name: state.shop.ownerName,
      setting_sms_detect: state.settings.smsDetect ? '1' : '0',
      setting_notification_detect: state.settings.notificationDetect
        ? '1'
        : '0',
      setting_email_detect: state.settings.emailDetect ? '1' : '0',
      setting_entry_notifications: state.settings.entryNotifications
        ? '1'
        : '0',
      setting_day_close_time: state.settings.dayCloseTime,
      detect_seen_keys: JSON.stringify(state.detectSeen ?? []),
    };
    for (const [key, value] of Object.entries(kv)) {
      await db.runAsync(
        'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
        key,
        value,
      );
    }
  });
  lastSaved = cloneState(state);
}

// ---------------------------------------------------------------------------
// Web fallback (localStorage) — sirf jab browser mein SQLite na chale
// ---------------------------------------------------------------------------

function webStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function loadFromWebLocal(): PersistedState | null {
  const storage = webStorage();
  if (!storage) throw new Error('Browser storage available nahi');
  const raw = storage.getItem(WEB_STATE_KEY);
  if (!raw) return null;
  const parsed = JSON.parse(raw) as PersistedState;
  if (
    !parsed ||
    !Array.isArray(parsed.accounts) ||
    parsed.accounts.length === 0
  ) {
    throw new Error('Browser mein saved data adhoora hai');
  }
  return parsed;
}

function saveToWebLocal(state: PersistedState): void {
  const storage = webStorage();
  if (!storage) throw new Error('Browser storage available nahi');
  storage.setItem(WEB_STATE_KEY, JSON.stringify(state));
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('SQLite load timeout')), ms),
    ),
  ]);
}

// ---------------------------------------------------------------------------
// Public API — store sirf yehi use karta hai
// ---------------------------------------------------------------------------

let activeMode: StorageMode | null = null;

export async function loadPersistedState(): Promise<LoadResult> {
  if (Platform.OS !== 'web') {
    try {
      const state = await loadFromSqlite();
      activeMode = 'sqlite';
      return { state, mode: 'sqlite', failed: false };
    } catch (error) {
      console.warn('SQLite load failed', error);
      activeMode = 'memory';
      return { state: null, mode: 'memory', failed: true };
    }
  }

  const storage = webStorage();
  let localState: PersistedState | null = null;
  let localFailed = false;
  try {
    localState = loadFromWebLocal();
  } catch (error) {
    console.warn('Web local load failed', error);
    localFailed = true;
  }

  try {
    const sqliteState = await withTimeout(
      loadFromSqlite(),
      WEB_SQLITE_TIMEOUT_MS,
    );
    // Jo data naya hai wohi asal hai. Fallback (localStorage) wala
    // naya ho to SQLite mein import kar do, taake aage se SQLite hi
    // chale aur data ek hi jagah rahe.
    if (
      localState &&
      (!sqliteState ||
        (localState.updatedAt ?? 0) > (sqliteState.updatedAt ?? 0))
    ) {
      await saveToSqlite(localState);
      activeMode = 'sqlite';
      storage?.setItem(WEB_BACKEND_KEY, 'sqlite');
      return { state: localState, mode: 'sqlite', failed: false };
    }
    activeMode = 'sqlite';
    storage?.setItem(WEB_BACKEND_KEY, 'sqlite');
    return { state: sqliteState, mode: 'sqlite', failed: false };
  } catch (error) {
    console.warn('Web SQLite unavailable, local fallback', error);
    if (localFailed) {
      activeMode = 'memory';
      return { state: null, mode: 'memory', failed: true };
    }
    activeMode = 'web-local';
    storage?.setItem(WEB_BACKEND_KEY, 'web-local');
    return { state: localState, mode: 'web-local', failed: false };
  }
}

export async function savePersistedState(
  state: PersistedState,
): Promise<void> {
  const stamped: PersistedState = { ...state, updatedAt: Date.now() };
  if (activeMode === 'sqlite') {
    await saveToSqlite(stamped);
  } else if (activeMode === 'web-local') {
    saveToWebLocal(stamped);
  }
  // mode 'memory' (load fail) — jaan boojh kar kuch save nahi hota.
}
