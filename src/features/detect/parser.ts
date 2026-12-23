/**
 * Auto-detect parser — SMS / notification / email ke text se transaction
 * nikaalta hai. Ye file jaan boojh kar pure hai (React Native ka koi
 * import nahi), taake node ke test runner mein seedha test ho sakay.
 *
 * AHEM: asal message formats abhi confirm nahi hue — Talha ka phone
 * attach kar ke real SMS dekhne par fixtures (fixtures.ts) aur zaroorat
 * paray to yahan ke patterns asal format se milaye jayenge. Tab tak
 * patterns aam Pakistani wallet/bank alert ki shakal par banay hain.
 *
 * OTP usool: OTP wala message SAB SE PEHLE roka jata hai — parse bhi
 * nahi hota, save bhi nahi hota, aur outcome mein asal text kabhi
 * wapas nahi aata.
 */

export type DetectProvider =
  | 'easypaisa'
  | 'jazzcash'
  | 'nayapay'
  | 'sadapay'
  | 'bank';

export type DetectSource = 'sms' | 'notification' | 'email';

/** Provider ka khata — drawer kabhi auto-detect se nahi badalta seedha. */
export type DetectAccountId = DetectProvider;

export interface DetectInput {
  /** Message ka text (SMS body / notification title+text / email body). */
  text: string;
  /** SMS sender id ya notification ka app/package naam, agar mile. */
  sender?: string;
  source: DetectSource;
  /** Message milne ka waqt (ms) — text mein waqt na ho to yehi lagta hai. */
  receivedAt?: number;
}

export interface ParsedTransaction {
  provider: DetectProvider;
  accountId: DetectAccountId;
  /** out = paisay bheje (cash lena hai), in = paisay aaye (cash dena hai). */
  direction: 'out' | 'in';
  /** Principal rakam (hamesha positive, gol rupees). */
  amount: number;
  /** Message mein likhi company fee, agar ho (customer fee nahi hai ye). */
  statedFee?: number;
  /** Message mein likhi company deduction / tax, agar ho. */
  companyDeduction?: number;
  /** Retailer commission jo message mein likha ho. */
  commission?: number;
  /** Transaction ke baad ka balance, agar message mein ho. */
  balanceAfter?: number;
  counterpartyNumber?: string;
  counterpartyName?: string;
  /** Trx/Txn/Reference id, agar ho — dedupe ki sab se mazboot kunji. */
  txnId?: string;
  /** Transaction ka waqt (ms) — text se, warna receivedAt, warna abhi. */
  timestamp: number;
  /** Sirf commission credit wala message (koi customer len-den nahi). */
  commissionOnly: boolean;
  confidence: 'high' | 'medium';
  source: DetectSource;
}

export type ParseOutcome =
  | { kind: 'otp' }
  | { kind: 'transaction'; txn: ParsedTransaction }
  | { kind: 'unrecognized'; reason: string };

/**
 * OTP guard — ye sab se pehla check hai. OTP / one-time code /
 * verification code wala koi bhi message yahin ruk jata hai; us ka
 * text aage kabhi nahi jata.
 *
 * Note: agar asal transaction SMS ke neeche "OTP kisi ko na batayein"
 * jaisi warning line aati hui mili (real SMS test par pata chalega),
 * to ye patterns code-bearing shakal tak mehdood karne parenge —
 * tab tak hifazat pehle hai: OTP shak wala message ignore.
 */
const OTP_PATTERNS: RegExp[] = [
  /\botp\b/i,
  /one[\s-]?time\s+(password|code|pin)/i,
  /verification\s+code/i,
  /security\s+code/i,
  /authentication\s+code/i,
  /\bcode\s+is\s*:?\s*\d{4,8}\b/i,
  /\byour\s+code\b[^.]{0,30}\d{4,8}\b/i,
  /\bpin\s+is\s*:?\s*\d{4,6}\b/i,
];

export function isOtpMessage(text: string): boolean {
  return OTP_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Pakke sender IDs (asal device se confirm shuda) — sender in mein se
 * ho to provider wahi hai, text mein naam ho ya na ho.
 * 8558 = JazzCash/Raast transaction SMS (2026-12-24 asal Rs 70 test).
 */
export const KNOWN_SENDERS: Record<string, DetectProvider> = {
  '8558': 'jazzcash',
  jazzcash: 'jazzcash',
  // Notification app packages (asal, Pixel 8 se confirm 2026-12-24)
  'pk.com.telenor.phoenix': 'easypaisa',
  'com.techlogix.mobilinkcustomer': 'jazzcash',
  'com.nayapay.app': 'nayapay',
  'com.sadapay.app': 'sadapay',
};

const PROVIDER_PATTERNS: { provider: DetectProvider; pattern: RegExp }[] = [
  { provider: 'easypaisa', pattern: /easy\s?paisa|telenor\s+microfinance/i },
  { provider: 'jazzcash', pattern: /jazz\s?cash|mobilink\s+(microfinance|bank)/i },
  { provider: 'nayapay', pattern: /naya\s?pay/i },
  { provider: 'sadapay', pattern: /sada\s?pay/i },
  {
    provider: 'bank',
    pattern:
      /bank\s+alfalah|meezan|hbl|habib\s+bank|ubl|united\s+bank|mcb|allied\s+bank|askari|faysal|bank\s+al\s+habib|habib\s+metropolitan|js\s+bank|soneri|bankislami|dubai\s+islamic|national\s+bank|bank\s+of\s+(punjab|khyber)|sindh\s+bank|ztbl|summit\s+bank|standard\s+chartered/i,
  },
];

/**
 * Direction ke alfaaz. Jo pehle aaye wohi jeet-ta hai — bank alert mein
 * "debited ... credited to beneficiary" jaisi line par pehla lafz asal
 * direction hai.
 */
const OUT_PATTERN =
  /\b(sent|debited|debit|paid|transferred\s+to|money\s+sent|cash\s+out|withdrawn\s+from\s+your)\b/i;
const IN_PATTERN =
  /\b(received|credited|credit|deposited|money\s+received|cash\s+in|refund(ed)?)\b/i;

interface MoneyHit {
  value: number;
  index: number;
  end: number;
}

/** "Rs. 10,000" / "PKR 5,000.00" wali saari rakmein, jagah ke saath. */
function moneyHits(text: string): MoneyHit[] {
  const hits: MoneyHit[] = [];
  const pattern = /(?:rs\.?|pkr)\s*([\d,]+(?:\.\d{1,2})?)/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const value = Math.round(Number(match[1].replace(/,/g, '')));
    if (Number.isFinite(value) && value > 0) {
      hits.push({ value, index: match.index, end: match.index + match[0].length });
    }
  }
  return hits;
}

/**
 * Label ke baad wali rakam, misal "Fee: Rs. 95" ya "commission of Rs 35".
 * Label aur rakam ke darmiyan zyada faasla ho to nahi maanta.
 */
function labeledAmount(
  text: string,
  hits: MoneyHit[],
  label: RegExp,
): MoneyHit | undefined {
  const match = label.exec(text);
  if (!match) return undefined;
  const labelEnd = match.index + match[0].length;
  return hits.find((hit) => hit.index >= labelEnd && hit.index - labelEnd <= 30);
}

function parseTimestamp(text: string, fallback: number): number {
  // 23/12/2026 05:15 PM  ya  23-12-2026 17:15
  let match =
    /(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[ ,]+(\d{1,2}):(\d{2})\s*(am|pm)?)?/i.exec(
      text,
    );
  if (match) {
    const [, d, m, y, hh, mm, suffix] = match;
    let hours = hh ? Number(hh) : 12;
    if (suffix) {
      const lower = suffix.toLowerCase();
      if (lower === 'pm' && hours < 12) hours += 12;
      if (lower === 'am' && hours === 12) hours = 0;
    }
    const date = new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      hours,
      mm ? Number(mm) : 0,
    );
    if (!Number.isNaN(date.getTime())) return date.getTime();
  }
  // 23 Dec 2026, 5:15 PM
  match =
    /(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{4})(?:[ ,]+(\d{1,2}):(\d{2})\s*(am|pm)?)?/i.exec(
      text,
    );
  if (match) {
    const months = [
      'jan', 'feb', 'mar', 'apr', 'may', 'jun',
      'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
    ];
    const [, d, mon, y, hh, mm, suffix] = match;
    let hours = hh ? Number(hh) : 12;
    if (suffix) {
      const lower = suffix.toLowerCase();
      if (lower === 'pm' && hours < 12) hours += 12;
      if (lower === 'am' && hours === 12) hours = 0;
    }
    const date = new Date(
      Number(y),
      months.indexOf(mon.toLowerCase()),
      Number(d),
      hours,
      mm ? Number(mm) : 0,
    );
    if (!Number.isNaN(date.getTime())) return date.getTime();
  }
  return fallback;
}

function parseCounterparty(rawText: string): {
  number?: string;
  name?: string;
} {
  // Apna account number counterparty nahi hai — "in your JazzCash
  // Mobile Account:0300..." wala hissa pehle hatao.
  const text = rawText.replace(
    /(?:mobile\s+)?account\s*:?\s*(?:\+92|0)?3\d{9}\b/gi,
    'account',
  );
  const mobile = /(?:\+92|0)(3\d{2})[-\s]?(\d{7})\b/.exec(text);
  if (mobile) {
    return { number: `0${mobile[1]}-${mobile[2]}` };
  }
  const iban = /\bPK\d{2}[A-Z]{4}\d{16}\b/i.exec(text);
  if (iban) {
    return { number: iban[0].toUpperCase() };
  }
  const name =
    /\b(?:to|from)\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,2})(?=\s+(?:on|via|through|[Aa][Cc]|account)\b|[.,(]|$)/.exec(
      text,
    );
  if (name && !/^(your|the|rs|pkr)$/i.test(name[1])) {
    return { name: name[1].trim() };
  }
  return {};
}

function parseTxnId(text: string): string | undefined {
  const match =
    /\b(?:trx|txn|tid|transaction|ref(?:erence)?|rrn|stan)\s*(?:id|no\.?|number|#)?\s*[:#]?\s*([A-Za-z0-9][A-Za-z0-9-]{4,29})\b/i.exec(
      text,
    );
  // Id mein digit lazmi — warna "transaction successful" jaisa lafz pakra jayega.
  if (match && /\d/.test(match[1])) return match[1];
  return undefined;
}

/**
 * Message parho. Teen hi nataij hain: OTP (ignore), transaction
 * (structured), ya unrecognized (ignore). Ghalat entry banane se
 * behtar hai entry na bane — unrecognized par kuch save nahi hota.
 */
export function parseDetectMessage(input: DetectInput): ParseOutcome {
  const text = (input.text ?? '').trim();
  if (!text) return { kind: 'unrecognized', reason: 'khali message' };

  // 1. OTP guard — sab se pehle, parse se bhi pehle.
  if (isOtpMessage(text)) return { kind: 'otp' };

  // 1b. MPIN ghalat / transaction fail wala message entry nahi hai.
  if (/\bmpin\b/i.test(text) && /(wrong|incorrect|invalid|fail)/i.test(text)) {
    return { kind: 'unrecognized', reason: 'MPIN ghalat — transaction nahi hua' };
  }
  if (/transaction\s+(failed|unsuccessful|declined)/i.test(text)) {
    return { kind: 'unrecognized', reason: 'transaction fail hua' };
  }

  // 2. Provider — sender id aur text dono dekho.
  const haystack = `${input.sender ?? ''} ${text}`;
  const senderKey = (input.sender ?? '').trim().toLowerCase();
  const provider =
    KNOWN_SENDERS[senderKey] ??
    PROVIDER_PATTERNS.find((entry) => entry.pattern.test(haystack))?.provider;
  if (!provider) {
    return { kind: 'unrecognized', reason: 'provider pehchana nahi gaya' };
  }

  // 3. Rakmein — label wali alag, principal woh jo label wali nahi.
  const hits = moneyHits(text);
  if (hits.length === 0) {
    return { kind: 'unrecognized', reason: 'rakam nahi mili' };
  }
  const balanceHit = labeledAmount(
    text,
    hits,
    /\b(?:new\s+|available\s+|current\s+)?balance\s*(?:is|:)?/i,
  );
  const commissionHit = labeledAmount(text, hits, /\bcommission\b/i);
  const deductionHit = labeledAmount(
    text,
    hits,
    /\b(?:company\s+)?deduction\b|\b(?:tax|wht|fed)\s+deducted\b/i,
  );
  const feeHit = labeledAmount(
    text,
    hits,
    /\b(?:service\s+)?(?:fee|charges?)\b/i,
  );
  const labeled = new Set(
    [balanceHit, commissionHit, deductionHit, feeHit]
      .filter((hit): hit is MoneyHit => hit !== undefined)
      .map((hit) => hit.index),
  );
  const principalHit = hits.find((hit) => !labeled.has(hit.index));

  // 4. Direction — pehla direction-lafz jeet-ta hai.
  const outMatch = OUT_PATTERN.exec(text);
  const inMatch = IN_PATTERN.exec(text);
  let direction: 'out' | 'in' | undefined;
  if (outMatch && inMatch) {
    direction = outMatch.index <= inMatch.index ? 'out' : 'in';
  } else if (outMatch) {
    direction = 'out';
  } else if (inMatch) {
    direction = 'in';
  }

  // 5. Sirf commission wala message: principal nahi, commission hai.
  const commissionOnly =
    principalHit === undefined && commissionHit !== undefined;
  if (!principalHit && !commissionOnly) {
    return { kind: 'unrecognized', reason: 'asal rakam nahi mili' };
  }
  if (!direction && !commissionOnly) {
    return { kind: 'unrecognized', reason: 'direction samajh nahi aayi' };
  }

  const counterparty = parseCounterparty(text);
  const txnId = parseTxnId(text);
  const amount = principalHit ? principalHit.value : (commissionHit as MoneyHit).value;

  const confidence: 'high' | 'medium' =
    txnId || balanceHit || counterparty.number || counterparty.name
      ? 'high'
      : 'medium';

  return {
    kind: 'transaction',
    txn: {
      provider,
      accountId: provider,
      direction: commissionOnly ? 'in' : (direction as 'out' | 'in'),
      amount,
      ...(feeHit ? { statedFee: feeHit.value } : {}),
      ...(deductionHit ? { companyDeduction: deductionHit.value } : {}),
      ...(commissionHit ? { commission: commissionHit.value } : {}),
      ...(balanceHit ? { balanceAfter: balanceHit.value } : {}),
      ...(counterparty.number
        ? { counterpartyNumber: counterparty.number }
        : {}),
      ...(counterparty.name ? { counterpartyName: counterparty.name } : {}),
      ...(txnId ? { txnId } : {}),
      timestamp: parseTimestamp(text, input.receivedAt ?? Date.now()),
      commissionOnly,
      confidence,
      source: input.source,
    },
  };
}

/** Provider ka dikhai dene wala naam — entry note / counterparty ke liye. */
export const PROVIDER_LABELS: Record<DetectProvider, string> = {
  easypaisa: 'Easypaisa',
  jazzcash: 'JazzCash',
  nayapay: 'NayaPay',
  sadapay: 'SadaPay',
  bank: 'Bank',
};
