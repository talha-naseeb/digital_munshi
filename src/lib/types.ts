import type { BankSlug } from './banks';

export type AccountId =
  | 'drawer'
  | 'jazzcash'
  | 'easypaisa'
  | 'sadapay'
  | 'nayapay'
  | 'bank';

export interface Account {
  id: AccountId;
  /** id 'bank' ho to konsa bank hai — logo isi se aata hai. */
  bankSlug?: BankSlug;
  name: string;
  /** Short note shown under the name, e.g. how this account is detected. */
  note: string;
  balance: number;
}

export type TransactionDirection = 'out' | 'in';

export interface PendingConfirmation {
  id: string;
  accountId: AccountId;
  direction: TransactionDirection;
  /** Principal amount in rupees. */
  amount: number;
  /** Customer service fee charged for this transaction. */
  customerFee: number;
  /** Fee rate (per Rs 1,000) that was applied when the entry was created. */
  feeRatePer1000: number;
  /** Company (Easypaisa/JazzCash) deduction — always its own line. */
  companyDeduction: number;
  counterpartyNumber: string;
  timeLabel: string;
  /** Hisaab wali entry jis ka cash confirm hona hai. */
  transactionId?: string;
}

export interface FeeRates {
  /** Rs per 1,000 for sending money. */
  sendPer1000: number;
  /** Rs per 1,000 for receiving / withdrawing money. */
  receivePer1000: number;
}

export interface TodaySummary {
  expectedCash: number;
  customerFees: number;
  companyCommission: number;
  companyDeductions: number;
  expenses: number;
}

/**
 * Hisaab ki ek entry.
 * send = paisay bheje, receive = paisay aaye/nikalwaye,
 * expense = cash kharcha, udhaar-diya / udhaar-wapas,
 * transfer = drawer se bank (munafa nahi, sirf jagah badli).
 */
export type TransactionKind =
  | 'send'
  | 'receive'
  | 'expense'
  | 'udhaar-diya'
  | 'udhaar-wapas'
  | 'transfer';

/** Cash ki haalat: mil gaya / de diya / abhi pending / laagu nahi. */
export type CashStatus = 'mil-gaya' | 'de-diya' | 'pending' | 'udhaar' | 'na';

export interface Transaction {
  id: string;
  accountId: AccountId;
  kind: TransactionKind;
  /** Principal amount in rupees (hamesha positive). */
  amount: number;
  /** Customer service fee — company deduction se alag line. */
  customerFee: number;
  /** Fee rate (per Rs 1,000) jo entry ke waqt laagu tha. */
  feeRatePer1000: number;
  /** Company (Easypaisa/JazzCash) deduction — hamesha apni line. */
  companyDeduction: number;
  /** Retailer/company commission jo is entry par mila. */
  commission: number;
  /** Number ya naam jis se lena dena hua. */
  counterparty: string;
  /** "11:42 AM" jaisa waqt. */
  timeLabel: string;
  /** Din ke minutes — list ko waqt ke hisaab se lagane ke liye. */
  minutesOfDay: number;
  cashStatus: CashStatus;
  note?: string;
}

/** Udhaar list ki ek entry — kis ka kitna baqi hai. */
export interface UdhaarEntry {
  id: string;
  name: string;
  note: string;
  /** Baqi rakam (positive). */
  amount: number;
  sinceLabel: string;
}

export interface ShopInfo {
  shopName: string;
  ownerName: string;
}

/**
 * Reports ke liye ek din — us din ki asal entries.
 * Summary (munafa, fees waghera) entries se calculate hota hai.
 * daysAgo: 0 = aaj, 1 = kal, isi tarah peeche.
 */
export interface ReportDay {
  daysAgo: number;
  transactions: Transaction[];
}

/** Auto-detect dedupe ki ek kunji — save hoti hai (restart par duplicate na jude). */
export interface DetectSeenRecord {
  key: string;
  /** Transaction ka waqt (ms) — fingerprint window ke liye. */
  at: number;
}

/** Settings screen ki haalat — auto-detect toggles ingest pipeline ko chalate hain. */
export interface AppSettings {
  smsDetect: boolean;
  notificationDetect: boolean;
  emailDetect: boolean;
  /** Entry save hone par Digital Munshi ki apni shade notification. */
  entryNotifications: boolean;
  dayCloseTime: string;
}
