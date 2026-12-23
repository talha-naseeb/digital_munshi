import type { ImageSourcePropType } from 'react-native';

/**
 * Pakistan ke baray banks (Raast / IBFT par aam istemal).
 * Logos asal official hain — app sirf private use ke liye hai.
 * Har logo 512x512 safed tile par hai: assets/accounts/banks/<slug>.png
 */

export type BankSlug =
  | 'bank-alfalah'
  | 'mcb'
  | 'hbl'
  | 'ubl'
  | 'meezan-bank'
  | 'allied-bank'
  | 'bank-of-punjab'
  | 'askari-bank'
  | 'faysal-bank'
  | 'habib-metropolitan'
  | 'standard-chartered'
  | 'js-bank'
  | 'soneri-bank'
  | 'bankislami'
  | 'dubai-islamic-bank'
  | 'national-bank-of-pakistan'
  | 'bank-of-khyber'
  | 'sindh-bank'
  | 'ztbl'
  | 'summit-bank'
  | 'bank-al-habib';

export interface Bank {
  slug: BankSlug;
  name: string;
  /** Brand rang — logo fail ho to initial tile isi rang par banta hai. */
  brandColor: string;
  logo: ImageSourcePropType;
}

export const BANKS: Bank[] = [
  { slug: 'bank-alfalah', name: 'Bank Alfalah', brandColor: '#d22630', logo: require('../../assets/accounts/banks/bank-alfalah.png') },
  { slug: 'mcb', name: 'MCB Bank', brandColor: '#007a3d', logo: require('../../assets/accounts/banks/mcb.png') },
  { slug: 'hbl', name: 'HBL', brandColor: '#00857a', logo: require('../../assets/accounts/banks/hbl.png') },
  { slug: 'ubl', name: 'UBL', brandColor: '#0072bc', logo: require('../../assets/accounts/banks/ubl.png') },
  { slug: 'meezan-bank', name: 'Meezan Bank', brandColor: '#5e2590', logo: require('../../assets/accounts/banks/meezan-bank.png') },
  { slug: 'allied-bank', name: 'Allied Bank', brandColor: '#004b9b', logo: require('../../assets/accounts/banks/allied-bank.png') },
  { slug: 'bank-of-punjab', name: 'The Bank of Punjab', brandColor: '#f26522', logo: require('../../assets/accounts/banks/bank-of-punjab.png') },
  { slug: 'askari-bank', name: 'Askari Bank', brandColor: '#005a9c', logo: require('../../assets/accounts/banks/askari-bank.png') },
  { slug: 'faysal-bank', name: 'Faysal Bank', brandColor: '#00698c', logo: require('../../assets/accounts/banks/faysal-bank.png') },
  { slug: 'habib-metropolitan', name: 'Habib Metropolitan Bank', brandColor: '#007a33', logo: require('../../assets/accounts/banks/habib-metropolitan.png') },
  { slug: 'standard-chartered', name: 'Standard Chartered', brandColor: '#0473ea', logo: require('../../assets/accounts/banks/standard-chartered.png') },
  { slug: 'js-bank', name: 'JS Bank', brandColor: '#1b4f9c', logo: require('../../assets/accounts/banks/js-bank.png') },
  { slug: 'soneri-bank', name: 'Soneri Bank', brandColor: '#c49002', logo: require('../../assets/accounts/banks/soneri-bank.png') },
  { slug: 'bankislami', name: 'BankIslami', brandColor: '#005baa', logo: require('../../assets/accounts/banks/bankislami.png') },
  { slug: 'dubai-islamic-bank', name: 'Dubai Islamic Bank', brandColor: '#007a3d', logo: require('../../assets/accounts/banks/dubai-islamic-bank.png') },
  { slug: 'national-bank-of-pakistan', name: 'National Bank of Pakistan', brandColor: '#007a33', logo: require('../../assets/accounts/banks/national-bank-of-pakistan.png') },
  { slug: 'bank-of-khyber', name: 'Bank of Khyber', brandColor: '#003087', logo: require('../../assets/accounts/banks/bank-of-khyber.png') },
  { slug: 'sindh-bank', name: 'Sindh Bank', brandColor: '#7a5c2e', logo: require('../../assets/accounts/banks/sindh-bank.png') },
  { slug: 'ztbl', name: 'ZTBL', brandColor: '#005eb8', logo: require('../../assets/accounts/banks/ztbl.png') },
  { slug: 'summit-bank', name: 'Summit Bank', brandColor: '#d22630', logo: require('../../assets/accounts/banks/summit-bank.png') },
  { slug: 'bank-al-habib', name: 'Bank AL Habib', brandColor: '#007a33', logo: require('../../assets/accounts/banks/bank-al-habib.png') },
];

export const bankBySlug: Record<BankSlug, Bank> = Object.fromEntries(
  BANKS.map((bank) => [bank.slug, bank]),
) as Record<BankSlug, Bank>;

/**
 * Entry ke text mein purana bank naam ho (misal sample entry
 * "Drawer se Bank Alfalah") to use chune hue bank ke naam se badal do —
 * bank badalte hi har label naya naam dikhata hai, generic "Bank" kabhi nahi.
 */
export function withSelectedBankName(text: string, bankName: string): string {
  let out = text;
  // Lambay naam pehle, taake chota naam kisi lambay naam ka hissa na kaat de.
  const byLength = [...BANKS].sort((a, b) => b.name.length - a.name.length);
  for (const bank of byLength) {
    if (bank.name !== bankName) out = out.split(bank.name).join(bankName);
  }
  return out;
}
