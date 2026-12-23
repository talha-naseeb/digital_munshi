import type { DetectInput } from './parser.ts';

/**
 * ============================================================
 * ASSUMED FORMATS — confirm with real SMS on Talha's phone.
 * ============================================================
 * Ye sample messages ANDAAZAY se banaye gaye hain (aam Pakistani
 * wallet/bank alert ki shakal). Asal formats abhi confirm nahi hue.
 * Jab Talha ka phone attach ho aur real SMS/notification aaye, to:
 *   1. Asal message yahan fixture ke tor par jodein (number/OTP
 *      hata kar — OTP wala message kabhi yahan na likhein, sirf
 *      banawati OTP sample chalega).
 *   2. Parser ke patterns asal format se milayein.
 *   3. Tests dobara chalayein (npm test).
 * Tab tak ye fixtures parser/ingest ki jaanch ke liye hain.
 * ============================================================
 */

export interface DetectFixture {
  id: string;
  label: string;
  input: DetectInput;
}

export const DETECT_FIXTURES: DetectFixture[] = [
  {
    // ASAL Easypaisa app notification — 2026-12-24 02:53 Rs 70 test.
    id: 'easypaisa-notification-real',
    label: 'Easypaisa app notification (asal)',
    input: {
      source: 'notification',
      sender: 'pk.com.telenor.phoenix',
      text: 'easypaisa Trx ID 60581173679. You have Received Rs. 70.00 from TALHA NASEEB, Bank JazzcashMMBL in your Easypaisa Account. Fee for this transaction is Rs. 0.00.',
    },
  },
  {
    // ASAL 8558 sent SMS — usi Rs 70 transfer ki JazzCash leg.
    id: 'jazzcash-8558-sent-real',
    label: 'JazzCash asal SMS bheja (sender 8558, IBFT)',
    input: {
      source: 'sms',
      sender: '8558',
      text: 'Rs 70.00 sent to TALHA NASEEB, A/C:  03004426757 on 24/12/2026 at 02:53:37. Fee: Rs 0.00,  TID:374206030591 via IBFT',
    },
  },
  {
    // ASAL format — 2026-12-24 Pixel 8 par Rs 70 JazzCash/Raast test.
    id: 'jazzcash-8558-real',
    label: 'JazzCash asal SMS (sender 8558, Raast)',
    input: {
      source: 'sms',
      sender: '8558',
      text: 'Rs 70.00 received   in your JazzCash Mobile Account:03004426757 via Raast. TID: 374206034534',
    },
  },
  {
    // ASAL JazzCash app notification usi transaction ki.
    id: 'jazzcash-app-notification-real',
    label: 'JazzCash app notification (asal, naam ke saath)',
    input: {
      source: 'notification',
      sender: 'com.techlogix.mobilinkcustomer',
      text: 'Rs 70.0 received from Talha Naseeb AC ***************004426757 in your JazzCash Mobile Account:03004426757 via Raast. TID: 374206034534',
    },
  },
  {
    id: 'easypaisa-sent',
    label: 'Easypaisa bheja (fee + balance + Trx ID)',
    input: {
      source: 'sms',
      sender: 'Easypaisa',
      text: 'Dear Customer, you have sent Rs. 10,000 to 0345-1234567 on 23/12/2026 05:15 PM. Fee: Rs. 95. Trx ID: EP123456789. Your new Easypaisa balance is Rs. 32,255.',
    },
  },
  {
    id: 'easypaisa-received',
    label: 'Easypaisa aaya',
    input: {
      source: 'sms',
      sender: 'Easypaisa',
      text: 'Dear Customer, you have received Rs. 5,000 from 0345-7654321 on 23/12/2026 12:15 PM. Trx ID: EP987654321. Your new Easypaisa balance is Rs. 47,350.',
    },
  },
  {
    id: 'jazzcash-sent-commission',
    label: 'JazzCash bheja (deduction + commission)',
    input: {
      source: 'sms',
      sender: 'JazzCash',
      text: 'You have sent Rs. 25,000 to 0301-2345678. Company deduction Rs. 140. Commission Rs. 70. Txn ID: JC555001122. Your JazzCash balance is Rs. 13,180.',
    },
  },
  {
    id: 'jazzcash-received',
    label: 'JazzCash aaya',
    input: {
      source: 'sms',
      sender: 'JazzCash',
      text: 'Rs. 8,000 received from 0300-9876543 in your JazzCash account. Txn ID: JC555009988. Balance: Rs. 46,250.',
    },
  },
  {
    id: 'jazzcash-commission-only',
    label: 'JazzCash sirf commission credit',
    input: {
      source: 'sms',
      sender: 'JazzCash',
      text: 'Dear Retailer, commission of Rs. 220 has been credited to your JazzCash account. New balance is Rs. 38,470.',
    },
  },
  {
    id: 'nayapay-sent',
    label: 'NayaPay bheja (notification)',
    input: {
      source: 'notification',
      sender: 'NayaPay',
      text: 'NayaPay: You sent Rs. 3,500 to Ahmed Raza. Ref: NP20261223001. New balance Rs. 5,400.',
    },
  },
  {
    id: 'nayapay-received',
    label: 'NayaPay aaya (notification)',
    input: {
      source: 'notification',
      sender: 'NayaPay',
      text: 'NayaPay: Rs. 20,000 received from 0321-5556677. Ref: NP20261223002. New balance Rs. 28,900.',
    },
  },
  {
    id: 'sadapay-received',
    label: 'SadaPay aaya (notification)',
    input: {
      source: 'notification',
      sender: 'SadaPay',
      text: 'SadaPay: You received Rs. 5,000 from 0333-1112233. Transaction ID: SP778899001. Balance Rs. 17,700.',
    },
  },
  {
    id: 'sadapay-sent',
    label: 'SadaPay bheja (notification)',
    input: {
      source: 'notification',
      sender: 'SadaPay',
      text: 'SadaPay: Rs. 2,000 sent to 0333-4445566. Transaction ID: SP778899002. Balance Rs. 15,700.',
    },
  },
  {
    id: 'bank-debit',
    label: 'Bank debit alert (email)',
    input: {
      source: 'email',
      sender: 'Bank Alfalah',
      text: 'Dear Customer, your Bank Alfalah account has been debited by Rs. 50,000 on 23/12/2026 01:30 PM. Reference: BA2026122399. Available balance is Rs. 46,500.',
    },
  },
  {
    id: 'bank-credit',
    label: 'Bank credit alert (SMS)',
    input: {
      source: 'sms',
      sender: 'Bank Alfalah',
      text: 'Dear Customer, Rs. 75,000 credited to your Bank Alfalah account on 23/12/2026 10:05 AM. Reference: BA20261223100. Available balance is Rs. 121,500.',
    },
  },
  {
    id: 'duplicate-notification',
    label: 'Wohi Easypaisa bheja — notification se dobara (duplicate)',
    input: {
      source: 'notification',
      sender: 'Easypaisa',
      text: 'Easypaisa: Rs. 10,000 sent to 0345-1234567. Trx ID: EP123456789. Balance Rs. 32,255.',
    },
  },
];

/** OTP samples — ye hamesha ignore honay chahiyein, kabhi save nahi. */
export const OTP_FIXTURES: DetectFixture[] = [
  {
    id: 'otp-easypaisa',
    label: 'Easypaisa OTP',
    input: {
      source: 'sms',
      sender: 'Easypaisa',
      text: 'Your Easypaisa OTP is 482913. Do not share it with anyone.',
    },
  },
  {
    id: 'otp-jazzcash',
    label: 'JazzCash verification code',
    input: {
      source: 'sms',
      sender: 'JazzCash',
      text: 'JazzCash verification code: 731205. Ye code kisi ko na batayein.',
    },
  },
  {
    id: 'otp-bank',
    label: 'Bank one-time password',
    input: {
      source: 'sms',
      sender: 'Bank Alfalah',
      text: 'Your Bank Alfalah one-time password is 902144 for transaction of Rs. 10,000.',
    },
  },
];

/** Ye transaction nahi hain — ignore honay chahiyein. */
export const GARBAGE_FIXTURES: DetectFixture[] = [
  {
    id: 'mpin-wrong',
    label: 'MPIN ghalat (8558) — entry nahi banni chahiye',
    input: {
      source: 'sms',
      sender: '8558',
      text: 'Dear Customer, you have entered wrong MPIN. Please try again with correct MPIN for JazzCash transaction.',
    },
  },
  {
    id: 'promo',
    label: 'Promo message',
    input: {
      source: 'sms',
      sender: 'Easypaisa',
      text: 'Easypaisa offer! Recharge par 50% cashback payein. Abhi app kholein aur faida uthayein.',
    },
  },
  {
    id: 'balance-only',
    label: 'Sirf balance enquiry',
    input: {
      source: 'sms',
      sender: 'JazzCash',
      text: 'Your JazzCash balance is Rs. 38,250.',
    },
  },
  {
    id: 'unknown-sender',
    label: 'Ajnabi number se rakam wala message',
    input: {
      source: 'sms',
      sender: '0300-1112223',
      text: 'Bhai Rs. 5,000 bhej do, kal wapas kar dunga.',
    },
  },
  {
    id: 'empty',
    label: 'Khali message',
    input: { source: 'sms', text: '   ' },
  },
];

export function fixtureById(id: string): DetectFixture {
  const fixture = [...DETECT_FIXTURES, ...OTP_FIXTURES, ...GARBAGE_FIXTURES].find(
    (entry) => entry.id === id,
  );
  if (!fixture) throw new Error(`Fixture nahi mila: ${id}`);
  return fixture;
}
