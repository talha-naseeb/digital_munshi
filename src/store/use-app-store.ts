import { create } from 'zustand';

import {
  ingestDetectMessage,
  type IngestResult,
} from '@/features/detect/ingest';
import { notifyEntrySaved } from '@/features/detect/notifications';
import type { DetectInput } from '@/features/detect/parser';
import { formatRs } from '@/lib/format';
import { bankBySlug, type BankSlug } from '@/lib/banks';
import {
  loadPersistedState,
  savePersistedState,
  type PersistedState,
  type StorageMode,
} from '@/lib/db';
import {
  sampleAccounts,
  sampleExpectedCash,
  sampleFeeRates,
  samplePending,
  sampleSettings,
  sampleShop,
  sampleTransactions,
  sampleUdhaar,
} from '@/lib/sample-data';
import type {
  Account,
  AccountId,
  AppSettings,
  DetectSeenRecord,
  FeeRates,
  PendingConfirmation,
  ShopInfo,
  TodaySummary,
  Transaction,
  TransactionKind,
  UdhaarEntry,
} from '@/lib/types';

export type ManualEntryKind = 'expense' | 'udhaar-diya' | 'udhaar-wapas';

interface AppState {
  accounts: Account[];
  feeRates: FeeRates;
  today: TodaySummary;
  pending: PendingConfirmation[];
  transactions: Transaction[];
  udhaar: UdhaarEntry[];
  shop: ShopInfo;
  settings: AppSettings;
  /** Din band ho gaya — kal ke opening balances. */
  dayClosed: boolean;
  openingBalances: Account[] | null;
  /** Sample seed chal raha hai — pehli asal entry par note hat jata hai. */
  isSampleData: boolean;
  /** Nayi entry ids ka counter (save hota hai, restart par takrata nahi). */
  entryCounter: number;
  /** Auto-detect dedupe keys (save hoti hain — restart par duplicate nahi). */
  detectSeen: DetectSeenRecord[];
  /** Saved data ka stamp — load par naya data pehchanne ke liye. */
  updatedAt: number;
  /** Saved data load ho gaya — is se pehle screen interactive nahi hoti. */
  hydrated: boolean;
  /** Data kahan save ho raha hai: SQLite / web fallback / sirf memory. */
  storageMode: StorageMode;
  /** Floating toast (non-blocking) ka paigham. */
  toast: { id: number; message: string } | null;

  showToast: (message: string) => void;
  hideToast: () => void;
  /** App khulte hi saved data load karo; pehli dafa sample seed save hota hai. */
  hydrate: () => Promise<void>;
  /** Saara data sample seed par wapas (testing ke liye, Settings se). */
  resetToSample: () => void;
  /** Saara hisaab saaf, balances zero — dukaan/bank/fee rates reh jate hain. */
  clearAllData: () => void;
  /** Backup export ke liye abhi ke persisted data ki copy. */
  getPersistedSnapshot: () => PersistedState;
  /**
   * Backup restore — validate ho chuka data laagu karo. Subscription
   * isi tabdeeli ko SQLite mein save kar deti hai, is liye restore
   * app band kar ke kholne par bhi barqarar rehta hai.
   */
  restoreFromBackup: (state: PersistedState) => void;
  /** Cash confirm ho gaya — pending list se hata do, entry ka status badal do. */
  confirmPending: (id: string) => void;
  /**
   * Cash nahi mila/diya — pending ko udhaar bana do (notification ke
   * "Udhaar" button se bhi). Drawer ka farq wapas ho jata hai kyunke
   * cash asal mein hila hi nahi; udhaar list mein baqi rakam jud jati
   * hai.
   */
  markPendingUdhaar: (id: string) => void;
  /**
   * Auto-detect pipeline: SMS/notification/email message ko entry +
   * pending cash confirmation banata hai (OTP hamesha ignore, toggle
   * band ho to ignore, duplicate dobara nahi judta). Nateeja wapas
   * milta hai taake test box / native bridge bata sakay kya hua.
   */
  ingestDetected: (input: DetectInput) => IngestResult;
  setFeeRates: (rates: FeeRates) => void;
  /**
   * Chuna hua bank laagu karo — bank khate ka naam + logo (bankSlug)
   * badal jata hai, is liye Home/Khate/Hisaab/Reports har jagah
   * naya bank dikhta hai. Accounts state SQLite mein save hoti hai,
   * is liye bank restart ke baad bhi wohi rehta hai.
   */
  setBank: (slug: BankSlug) => void;
  setShop: (shop: ShopInfo) => void;
  setSettings: (settings: AppSettings) => void;
  /** Dukaan setup ke opening balances laagu karo. */
  applyOpeningBalances: (balances: Record<AccountId, number>) => void;
  /** Drawer se kisi khate mein transfer (munafa nahi, sirf jagah badli). */
  transferFromDrawer: (toAccountId: AccountId, amount: number) => void;
  /** Plus wali manual entry — Hisaab list mein aa jati hai. */
  addManualEntry: (input: {
    kind: ManualEntryKind;
    amount: number;
    counterparty: string;
    note?: string;
  }) => void;
  /** Udhaar wapas mil gaya — list se hatao, drawer + Hisaab update karo. */
  settleUdhaar: (id: string) => void;
  /** Din band karo — ginay hue cash ke saath kal ke opening balances banao. */
  closeDay: (countedCash: number) => void;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Pehli dafa ka sample seed — sirf ek dafa save hota hai, phir saved
 * data hi asal hai. Munafa Rs 435: fees 1,300 + commission 220
 * − deduction 385 − kharcha 700; kul balance Rs 2,54,300;
 * expected drawer Rs 55,600 (sample-data.ts mein hisaab likha hai).
 */
function samplePersisted(): PersistedState {
  return {
    accounts: clone(sampleAccounts),
    openingBalances: null,
    transactions: clone(sampleTransactions),
    pending: clone(samplePending),
    udhaar: clone(sampleUdhaar),
    feeRates: clone(sampleFeeRates),
    shop: clone(sampleShop),
    settings: clone(sampleSettings),
    expectedCash: sampleExpectedCash,
    dayClosed: false,
    isSampleData: true,
    entryCounter: 100,
    detectSeen: [],
    updatedAt: 0,
  };
}

type PersistedSlice = Pick<
  AppState,
  | 'accounts'
  | 'openingBalances'
  | 'transactions'
  | 'pending'
  | 'udhaar'
  | 'feeRates'
  | 'shop'
  | 'settings'
  | 'today'
  | 'dayClosed'
  | 'isSampleData'
  | 'entryCounter'
  | 'detectSeen'
  | 'updatedAt'
>;

function stateFromPersisted(persisted: PersistedState): PersistedSlice {
  // Counter ids se bhi mila lo, taake kisi purani save par bhi id na takraye.
  let entryCounter = persisted.entryCounter;
  for (const item of [...persisted.transactions, ...persisted.udhaar]) {
    const match = /^[tu](\d+)$/.exec(item.id);
    if (match) entryCounter = Math.max(entryCounter, Number(match[1]));
  }
  return {
    accounts: persisted.accounts,
    openingBalances: persisted.openingBalances,
    transactions: persisted.transactions,
    pending: persisted.pending,
    udhaar: persisted.udhaar,
    feeRates: persisted.feeRates,
    shop: persisted.shop,
    settings: persisted.settings,
    today: summarizeToday(persisted.transactions, persisted.expectedCash),
    dayClosed: persisted.dayClosed,
    isSampleData: persisted.isSampleData,
    entryCounter,
    // Purani save/backup mein ye field nahi hota — khaali se shuru.
    detectSeen: persisted.detectSeen ?? [],
    updatedAt: persisted.updatedAt ?? 0,
  };
}

function snapshotOf(state: AppState): PersistedState {
  return {
    accounts: state.accounts,
    openingBalances: state.openingBalances,
    transactions: state.transactions,
    pending: state.pending,
    udhaar: state.udhaar,
    feeRates: state.feeRates,
    shop: state.shop,
    settings: state.settings,
    expectedCash: state.today.expectedCash,
    dayClosed: state.dayClosed,
    isSampleData: state.isSampleData,
    entryCounter: state.entryCounter,
    detectSeen: state.detectSeen,
    updatedAt: state.updatedAt,
  };
}

function sameSnapshot(a: PersistedState, b: PersistedState): boolean {
  return (Object.keys(a) as (keyof PersistedState)[]).every(
    (key) => a[key] === b[key],
  );
}

function nowLabels(): { timeLabel: string; minutesOfDay: number } {
  const now = new Date();
  const hours24 = now.getHours();
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return {
    timeLabel: `${hours12}:${minutes} ${suffix}`,
    minutesOfDay: hours24 * 60 + now.getMinutes(),
  };
}

function adjustAccount(
  accounts: Account[],
  id: AccountId,
  delta: number,
): Account[] {
  return accounts.map((a) =>
    a.id === id ? { ...a, balance: a.balance + delta } : a,
  );
}

/** Nayi entry ke baad summary dobara entries se banta hai. */
function withTransaction(
  state: AppState,
  transaction: Transaction,
  expectedCashDelta: number,
): Partial<AppState> {
  const transactions = [...state.transactions, transaction];
  return {
    transactions,
    today: summarizeToday(
      transactions,
      state.today.expectedCash + expectedCashDelta,
    ),
  };
}

let hydratePromise: Promise<void> | null = null;

export const useAppStore = create<AppState>((set, get) => ({
  ...stateFromPersisted(samplePersisted()),
  hydrated: false,
  storageMode: 'sqlite',
  toast: null,

  showToast: (message) => set({ toast: { id: Date.now(), message } }),
  hideToast: () => set({ toast: null }),

  hydrate: () => {
    if (get().hydrated) return Promise.resolve();
    if (!hydratePromise) {
      hydratePromise = (async () => {
        const result = await loadPersistedState();
        if (result.state) {
          set({
            ...stateFromPersisted(result.state),
            storageMode: result.mode,
            hydrated: true,
          });
          // Load ki hui haalat dobara save na ho.
          lastSnapshot = snapshotOf(get());
          return;
        }
        // Pehli dafa: jo sample seed screen par hai, wohi ek dafa save
        // kar do taake agli dafa wohi data load ho. Load fail hua ho
        // to savePersistedState kuch nahi likhta (purana data mehfooz).
        set({ storageMode: result.mode, hydrated: true });
        lastSnapshot = snapshotOf(get());
        try {
          await savePersistedState(lastSnapshot);
        } catch (error) {
          console.warn('Seed save failed', error);
        }
        if (result.failed) {
          get().showToast(
            'Saved data load nahi ho saka — is dafa hisaab save nahi hoga',
          );
        }
      })();
    }
    return hydratePromise;
  },

  resetToSample: () => set(stateFromPersisted(samplePersisted())),

  getPersistedSnapshot: () => clone(snapshotOf(get())),

  restoreFromBackup: (state) => set(stateFromPersisted(clone(state))),

  clearAllData: () =>
    set((state) => ({
      accounts: state.accounts.map((a) => ({ ...a, balance: 0 })),
      openingBalances: null,
      transactions: [],
      pending: [],
      udhaar: [],
      today: summarizeToday([], 0),
      dayClosed: false,
      isSampleData: false,
      detectSeen: [],
    })),

  ingestDetected: (input) => {
    const state = get();
    const result = ingestDetectMessage(input, {
      settings: state.settings,
      feeRates: state.feeRates,
      seen: state.detectSeen,
      entryCounter: state.entryCounter,
    });
    if (result.status !== 'added') return result;
    set({
      isSampleData: false,
      entryCounter: result.entryCounter,
      detectSeen: result.seen,
      accounts: adjustAccount(
        adjustAccount(state.accounts, result.transaction.accountId, result.walletDelta),
        'drawer',
        result.drawerDelta,
      ),
      pending: result.pending
        ? [...state.pending, result.pending]
        : state.pending,
      ...withTransaction(state, result.transaction, result.drawerDelta),
    });
    // Entry save ho gayi — shade notification bhejo (Settings toggle
    // on ho to). Web/Expo Go par no-op hai, entry is se nahi rukti.
    if (state.settings.entryNotifications) {
      void notifyEntrySaved({
        transaction: result.transaction,
        pending: result.pending,
        account: state.accounts.find(
          (a) => a.id === result.transaction.accountId,
        ),
      });
    }
    return result;
  },

  confirmPending: (id) =>
    set((state) => {
      const item = state.pending.find((p) => p.id === id);
      if (!item) return state;
      return {
        isSampleData: false,
        pending: state.pending.filter((p) => p.id !== id),
        transactions: item.transactionId
          ? state.transactions.map((t) =>
              t.id === item.transactionId
                ? {
                    ...t,
                    cashStatus:
                      item.direction === 'out'
                        ? ('mil-gaya' as const)
                        : ('de-diya' as const),
                  }
                : t,
            )
          : state.transactions,
      };
    }),

  markPendingUdhaar: (id) =>
    set((state) => {
      const item = state.pending.find((p) => p.id === id);
      if (!item) return state;
      const entryCounter = state.entryCounter + 1;
      // Cash asal mein hila nahi: ingest par laga drawer farq wapas.
      // Bheja tha to customer ne amount + fee dena hai (udhaar lena);
      // liya tha to customer ko amount − fee dena baqi hai.
      const cashAmount =
        item.direction === 'out'
          ? item.amount + item.customerFee
          : item.amount - item.customerFee;
      const drawerReverse =
        item.direction === 'out' ? -cashAmount : cashAmount;
      const udhaarEntry: UdhaarEntry = {
        id: `u${entryCounter}`,
        name: item.counterpartyNumber,
        note:
          item.direction === 'out'
            ? `Auto-detect entry ${formatRs(item.amount)} bheji, cash udhaar raha`
            : `Auto-detect entry ${formatRs(item.amount)} receive hui, cash dena baqi hai`,
        amount: cashAmount,
        sinceLabel: 'Today se',
      };
      return {
        entryCounter,
        isSampleData: false,
        pending: state.pending.filter((p) => p.id !== id),
        udhaar: [...state.udhaar, udhaarEntry],
        accounts: adjustAccount(state.accounts, 'drawer', drawerReverse),
        today: summarizeToday(
          state.transactions,
          state.today.expectedCash + drawerReverse,
        ),
        transactions: item.transactionId
          ? state.transactions.map((t) =>
              t.id === item.transactionId
                ? { ...t, cashStatus: 'udhaar' as const }
                : t,
            )
          : state.transactions,
      };
    }),

  setFeeRates: (feeRates) => set({ feeRates }),

  setBank: (slug) =>
    set((state) => {
      const bank = bankBySlug[slug];
      const apply = (list: Account[]) =>
        list.map((a) =>
          a.id === 'bank' ? { ...a, bankSlug: slug, name: bank.name } : a,
        );
      return {
        accounts: apply(state.accounts),
        openingBalances: state.openingBalances
          ? apply(state.openingBalances)
          : state.openingBalances,
      };
    }),
  setShop: (shop) => set({ shop }),
  setSettings: (settings) => set({ settings }),

  applyOpeningBalances: (balances) =>
    set((state) => {
      const accounts = state.accounts.map((a) => ({
        ...a,
        balance: balances[a.id] ?? a.balance,
      }));
      return {
        accounts,
        isSampleData: false,
        today: summarizeToday(
          state.transactions,
          balances.drawer ?? state.today.expectedCash,
        ),
      };
    }),

  transferFromDrawer: (toAccountId, amount) =>
    set((state) => {
      const destination = state.accounts.find((a) => a.id === toAccountId);
      if (!destination || amount <= 0) return state;
      const entryCounter = state.entryCounter + 1;
      const transaction: Transaction = {
        id: `t${entryCounter}`,
        accountId: toAccountId,
        kind: 'transfer',
        amount,
        customerFee: 0,
        feeRatePer1000: 0,
        companyDeduction: 0,
        commission: 0,
        counterparty: `Drawer se ${destination.name}`,
        ...nowLabels(),
        cashStatus: 'de-diya',
        note: 'Drawer se transfer',
      };
      return {
        entryCounter,
        isSampleData: false,
        accounts: adjustAccount(
          adjustAccount(state.accounts, 'drawer', -amount),
          toAccountId,
          amount,
        ),
        ...withTransaction(state, transaction, -amount),
      };
    }),

  addManualEntry: ({ kind, amount, counterparty, note }) =>
    set((state) => {
      if (amount <= 0) return state;
      let entryCounter = state.entryCounter + 1;
      const transaction: Transaction = {
        id: `t${entryCounter}`,
        accountId: 'drawer',
        kind: kind as TransactionKind,
        amount,
        customerFee: 0,
        feeRatePer1000: 0,
        companyDeduction: 0,
        commission: 0,
        counterparty,
        ...nowLabels(),
        cashStatus: 'na',
        note: note || undefined,
      };
      // Kharcha aur udhaar diya: cash drawer se gaya. Udhaar wapas: cash aaya.
      const delta = kind === 'udhaar-wapas' ? amount : -amount;
      const udhaar =
        kind === 'udhaar-diya'
          ? [
              ...state.udhaar,
              {
                id: `u${++entryCounter}`,
                name: counterparty,
                note: note || 'Manual entry se udhaar diya',
                amount,
                sinceLabel: 'Today se',
              },
            ]
          : state.udhaar;
      return {
        entryCounter,
        isSampleData: false,
        accounts: adjustAccount(state.accounts, 'drawer', delta),
        udhaar,
        ...withTransaction(state, transaction, delta),
      };
    }),

  settleUdhaar: (id) =>
    set((state) => {
      const entry = state.udhaar.find((u) => u.id === id);
      if (!entry) return state;
      const entryCounter = state.entryCounter + 1;
      const transaction: Transaction = {
        id: `t${entryCounter}`,
        accountId: 'drawer',
        kind: 'udhaar-wapas',
        amount: entry.amount,
        customerFee: 0,
        feeRatePer1000: 0,
        companyDeduction: 0,
        commission: 0,
        counterparty: entry.name,
        ...nowLabels(),
        cashStatus: 'na',
        note: 'Udhaar wapas mil gaya',
      };
      return {
        entryCounter,
        isSampleData: false,
        accounts: adjustAccount(state.accounts, 'drawer', entry.amount),
        udhaar: state.udhaar.filter((u) => u.id !== id),
        ...withTransaction(state, transaction, entry.amount),
      };
    }),

  closeDay: (countedCash) =>
    set((state) => {
      const openingBalances = state.accounts.map((a) =>
        a.id === 'drawer' ? { ...a, balance: countedCash } : a,
      );
      return {
        dayClosed: true,
        isSampleData: false,
        openingBalances,
        accounts: openingBalances,
        today: summarizeToday(state.transactions, countedCash),
      };
    }),
}));

/**
 * Har tabdeeli khud save hoti hai — har action (manual entry, transfer,
 * udhaar settle, din band, fee/bank/shop/settings, pending confirm,
 * reset/clear) isi ek raaste se SQLite tak jata hai, koi flow bhoolne
 * ka chance nahi. Hydration se pehle save nahi hota, taake sample seed
 * saved data par na likh de. Toast jaisi tabdeeli snapshot nahi badalti,
 * is liye save bhi nahi hoti. Saves ek ke baad ek (queue) aur halki si
 * debounce ke saath hoti hain.
 */
let lastSnapshot: PersistedState | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let saveChain: Promise<void> = Promise.resolve();
let saveFailureToastShown = false;

useAppStore.subscribe((state) => {
  if (!state.hydrated) return;
  const snapshot = snapshotOf(state);
  if (lastSnapshot && sameSnapshot(lastSnapshot, snapshot)) return;
  lastSnapshot = snapshot;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveChain = saveChain
      .then(() => savePersistedState(snapshot))
      .then(() => {
        saveFailureToastShown = false;
      })
      .catch((error) => {
        console.warn('Data save failed', error);
        if (!saveFailureToastShown) {
          saveFailureToastShown = true;
          useAppStore
            .getState()
            .showToast('Data save nahi ho saka — app band na karein');
        }
      });
  }, 200);
});

/**
 * Din ka summary entries se banta hai — numbers hardcode nahi hote.
 * Transfer (drawer se bank) aur udhaar munafe mein nahi ginay jate.
 */
export function summarizeToday(
  transactions: Transaction[],
  expectedCash: number,
): TodaySummary {
  return {
    expectedCash,
    customerFees: sum(transactions, (t) => t.customerFee),
    companyCommission: sum(transactions, (t) => t.commission),
    companyDeductions: sum(transactions, (t) => t.companyDeduction),
    expenses: sum(
      transactions.filter((t) => t.kind === 'expense'),
      (t) => t.amount,
    ),
  };
}

function sum(items: Transaction[], pick: (t: Transaction) => number): number {
  return items.reduce((total, item) => total + pick(item), 0);
}

/** Today ka munafa = customer fees + company commission − company deduction − kharcha. */
export function todayProfit(today: TodaySummary): number {
  return (
    today.customerFees +
    today.companyCommission -
    today.companyDeductions -
    today.expenses
  );
}
