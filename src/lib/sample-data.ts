import { calcCustomerFee } from './format';
import type {
  Account,
  AppSettings,
  ReportDay,
  FeeRates,
  PendingConfirmation,
  ShopInfo,
  Transaction,
  UdhaarEntry,
} from './types';

/**
 * Sample seed — app pehli dafa khulne par ek dafa SQLite mein save
 * hota hai, phir saved data hi asal hai (store use-app-store.ts).
 * Settings se sample par wapas ya saara data saaf bhi ho sakta hai.
 * SMS/notification detection sab se end par isi data mein entries
 * jodegi.
 */
export const sampleAccounts: Account[] = [
  { id: 'drawer', name: 'Drawer (Cash)', note: 'Dukaan ka cash', balance: 55600 },
  { id: 'jazzcash', name: 'JazzCash', note: 'SMS se detect', balance: 38250 },
  { id: 'easypaisa', name: 'Easypaisa', note: 'SMS se detect', balance: 42350 },
  { id: 'sadapay', name: 'SadaPay', note: 'Notification se detect', balance: 12700 },
  { id: 'nayapay', name: 'NayaPay', note: 'Notification se detect', balance: 8900 },
  {
    id: 'bank',
    bankSlug: 'bank-alfalah',
    name: 'Bank Alfalah',
    note: 'Email / notification',
    balance: 96500,
  },
];

export const sampleFeeRates: FeeRates = {
  sendPer1000: 20,
  receivePer1000: 10,
};

/** Drawer mein hona chahiye wala cash (sample). */
export const sampleExpectedCash = 55600;

export const samplePending: PendingConfirmation[] = [
  {
    id: 'p1',
    accountId: 'jazzcash',
    direction: 'out',
    amount: 10000,
    customerFee: 200,
    feeRatePer1000: 20,
    companyDeduction: 95,
    counterpartyNumber: '0300-XXXXXXX',
    timeLabel: 'Today 11:42 AM',
    transactionId: 't3',
  },
  {
    id: 'p2',
    accountId: 'easypaisa',
    direction: 'in',
    amount: 5000,
    customerFee: 50,
    feeRatePer1000: 10,
    companyDeduction: 0,
    counterpartyNumber: '0345-XXXXXXX',
    timeLabel: 'Today 12:15 PM',
    transactionId: 't4',
  },
];

/**
 * Today ki sample entries. Inhi se summary banta hai:
 * fees Rs 1,300 + commission Rs 220 − company deduction Rs 385
 * − kharcha Rs 700 = munafa Rs 435 (design wali misaal).
 */
export const sampleTransactions: Transaction[] = [
  {
    id: 't1',
    accountId: 'jazzcash',
    kind: 'send',
    amount: 25000,
    customerFee: 500,
    feeRatePer1000: 20,
    companyDeduction: 140,
    commission: 70,
    counterparty: '0301-XXXXXXX',
    timeLabel: '9:15 AM',
    minutesOfDay: 9 * 60 + 15,
    cashStatus: 'mil-gaya',
  },
  {
    id: 't2',
    accountId: 'easypaisa',
    kind: 'send',
    amount: 15000,
    customerFee: 300,
    feeRatePer1000: 20,
    companyDeduction: 85,
    commission: 45,
    counterparty: '0345-XXXXXXX',
    timeLabel: '10:05 AM',
    minutesOfDay: 10 * 60 + 5,
    cashStatus: 'mil-gaya',
  },
  {
    id: 't3',
    accountId: 'jazzcash',
    kind: 'send',
    amount: 10000,
    customerFee: 200,
    feeRatePer1000: 20,
    companyDeduction: 95,
    commission: 35,
    counterparty: '0300-XXXXXXX',
    timeLabel: '11:42 AM',
    minutesOfDay: 11 * 60 + 42,
    cashStatus: 'pending',
  },
  {
    id: 't4',
    accountId: 'easypaisa',
    kind: 'receive',
    amount: 5000,
    customerFee: 50,
    feeRatePer1000: 10,
    companyDeduction: 0,
    commission: 0,
    counterparty: '0345-XXXXXXX',
    timeLabel: '12:15 PM',
    minutesOfDay: 12 * 60 + 15,
    cashStatus: 'pending',
  },
  {
    id: 't5',
    accountId: 'bank',
    kind: 'transfer',
    amount: 50000,
    customerFee: 0,
    feeRatePer1000: 0,
    companyDeduction: 0,
    commission: 0,
    counterparty: 'Drawer se Bank Alfalah',
    timeLabel: '1:30 PM',
    minutesOfDay: 13 * 60 + 30,
    cashStatus: 'pending',
    note: 'Kal ka cash bank mein jama',
  },
  {
    id: 't6',
    accountId: 'nayapay',
    kind: 'receive',
    amount: 20000,
    customerFee: 200,
    feeRatePer1000: 10,
    companyDeduction: 65,
    commission: 40,
    counterparty: '0321-XXXXXXX',
    timeLabel: '2:10 PM',
    minutesOfDay: 14 * 60 + 10,
    cashStatus: 'de-diya',
  },
  {
    id: 't7',
    accountId: 'sadapay',
    kind: 'receive',
    amount: 5000,
    customerFee: 50,
    feeRatePer1000: 10,
    companyDeduction: 0,
    commission: 30,
    counterparty: '0333-XXXXXXX',
    timeLabel: '3:45 PM',
    minutesOfDay: 15 * 60 + 45,
    cashStatus: 'de-diya',
  },
  {
    id: 't8',
    accountId: 'drawer',
    kind: 'udhaar-diya',
    amount: 3000,
    customerFee: 0,
    feeRatePer1000: 0,
    companyDeduction: 0,
    commission: 0,
    counterparty: 'Ahmed (parosi dukaan)',
    timeLabel: '4:20 PM',
    minutesOfDay: 16 * 60 + 20,
    cashStatus: 'na',
  },
  {
    id: 't9',
    accountId: 'drawer',
    kind: 'udhaar-wapas',
    amount: 1500,
    customerFee: 0,
    feeRatePer1000: 0,
    companyDeduction: 0,
    commission: 0,
    counterparty: 'Ahmed (parosi dukaan)',
    timeLabel: '5:05 PM',
    minutesOfDay: 17 * 60 + 5,
    cashStatus: 'na',
  },
  {
    id: 't10',
    accountId: 'drawer',
    kind: 'expense',
    amount: 700,
    customerFee: 0,
    feeRatePer1000: 0,
    companyDeduction: 0,
    commission: 0,
    counterparty: 'Dukaan kharcha',
    timeLabel: '5:40 PM',
    minutesOfDay: 17 * 60 + 40,
    cashStatus: 'na',
    note: 'Bijli ka bill',
  },
];

export const sampleShop: ShopInfo = {
  shopName: 'Chachu Mobile Centre',
  ownerName: 'Chachu',
};

/**
 * Udhaar baqi list. Ahmed wala Rs 1,500 aaj ki entries se milta hai
 * (3,000 diya − 1,500 wapas = 1,500 baqi).
 */
export const sampleUdhaar: UdhaarEntry[] = [
  {
    id: 'u1',
    name: 'Ahmed (parosi dukaan)',
    note: 'Today 3,000 diya, 1,500 wapas aa gaya',
    amount: 1500,
    sinceLabel: 'Today se',
  },
  {
    id: 'u2',
    name: 'Bilal (chai wala)',
    note: 'JazzCash bhejne par cash baqi',
    amount: 2000,
    sinceLabel: 'Kal se',
  },
  {
    id: 'u3',
    name: 'Rashid bhai',
    note: 'Easypaisa nikalwaya, cash kal dega',
    amount: 5000,
    sinceLabel: '2 din se',
  },
];

/**
 * Pichle 29 din ki sample entries (aaj ka din asal store entries se aata hai,
 * is liye yahan nahi hai). Har din ki entries tay-shuda seed se banti hain
 * taake har dafa wohi numbers dikhein, aur Reports ka summary inhi entries
 * se calculate ho — koi number hardcode nahi.
 * Pichle din abhi sample hain — asal din-band history baad mein
 * SQLite se aayegi, aaj ka din hamesha asal store entries se banta hai.
 */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const PAST_WALLETS = ['jazzcash', 'easypaisa', 'nayapay', 'sadapay'] as const;
const PAST_NUMBERS = [
  '0301-XXXXXXX',
  '0345-XXXXXXX',
  '0321-XXXXXXX',
  '0333-XXXXXXX',
  '0300-XXXXXXX',
  '0312-XXXXXXX',
];
const PAST_EXPENSES = [
  'Bijli ka bill',
  'Chai pani',
  'Petrol',
  'Dukaan safai',
  'Mobile load',
  'Stationery',
];

function pastDayTransactions(daysAgo: number): Transaction[] {
  const rand = seededRandom(daysAgo * 997 + 13);
  const entries: Transaction[] = [];
  let minutes = 9 * 60 + Math.floor(rand() * 40);
  let n = 0;

  const timeLabel = (mins: number) => {
    const h24 = Math.floor(mins / 60);
    const suffix = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(mins % 60).padStart(2, '0')} ${suffix}`;
  };
  const nextTime = () => {
    minutes += 35 + Math.floor(rand() * 75);
    return { timeLabel: timeLabel(minutes), minutesOfDay: minutes };
  };
  const amount = (min: number, max: number) =>
    Math.round((min + rand() * (max - min)) / 500) * 500;

  const walletEntry = (kind: 'send' | 'receive'): Transaction => {
    const accountId = PAST_WALLETS[Math.floor(rand() * PAST_WALLETS.length)];
    const amt = amount(3000, kind === 'send' ? 28000 : 22000);
    const rate = kind === 'send' ? sampleFeeRates.sendPer1000 : sampleFeeRates.receivePer1000;
    const isTelcoWallet = accountId === 'jazzcash' || accountId === 'easypaisa';
    return {
      id: `p${daysAgo}-t${++n}`,
      accountId,
      kind,
      amount: amt,
      customerFee: calcCustomerFee(amt, rate),
      feeRatePer1000: rate,
      companyDeduction: isTelcoWallet
        ? Math.round(amt * 0.004 + rand() * 40)
        : Math.round(rand() * 30),
      commission: Math.round(amt * 0.002 + rand() * 25),
      counterparty: PAST_NUMBERS[Math.floor(rand() * PAST_NUMBERS.length)],
      ...nextTime(),
      cashStatus: kind === 'send' ? 'mil-gaya' : 'de-diya',
    };
  };

  const sends = 2 + Math.floor(rand() * 2);
  const receives = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < sends; i++) entries.push(walletEntry('send'));
  for (let i = 0; i < receives; i++) entries.push(walletEntry('receive'));

  // Har chand din baad drawer se bank transfer (munafa nahi).
  if (daysAgo % 5 === 2) {
    entries.push({
      id: `p${daysAgo}-t${++n}`,
      accountId: 'bank',
      kind: 'transfer',
      amount: amount(20000, 60000),
      customerFee: 0,
      feeRatePer1000: 0,
      companyDeduction: 0,
      commission: 0,
      counterparty: 'Drawer se Bank Alfalah',
      ...nextTime(),
      cashStatus: 'de-diya',
      note: 'Cash bank mein jama',
    });
  }

  // Kabhi kabhar udhaar.
  if (rand() > 0.55) {
    entries.push({
      id: `p${daysAgo}-t${++n}`,
      accountId: 'drawer',
      kind: rand() > 0.5 ? 'udhaar-diya' : 'udhaar-wapas',
      amount: amount(1000, 4000),
      customerFee: 0,
      feeRatePer1000: 0,
      companyDeduction: 0,
      commission: 0,
      counterparty: 'Ahmed (parosi dukaan)',
      ...nextTime(),
      cashStatus: 'na',
    });
  }

  entries.push({
    id: `p${daysAgo}-t${++n}`,
    accountId: 'drawer',
    kind: 'expense',
    amount: Math.round((250 + rand() * 650) / 50) * 50,
    customerFee: 0,
    feeRatePer1000: 0,
    companyDeduction: 0,
    commission: 0,
    counterparty: 'Dukaan kharcha',
    ...nextTime(),
    cashStatus: 'na',
    note: PAST_EXPENSES[Math.floor(rand() * PAST_EXPENSES.length)],
  });

  return entries.sort((a, b) => a.minutesOfDay - b.minutesOfDay);
}

/** Pichle 29 din, purane se naye ki tartib mein (29 din pehle ... kal). */
export const samplePastDays: ReportDay[] = Array.from({ length: 29 }, (_, i) => {
  const daysAgo = 29 - i;
  return { daysAgo, transactions: pastDayTransactions(daysAgo) };
});

export const sampleSettings: AppSettings = {
  smsDetect: true,
  notificationDetect: true,
  emailDetect: false,
  entryNotifications: true,
  dayCloseTime: '10:00 PM',
};
