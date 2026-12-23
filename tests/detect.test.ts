/**
 * Auto-detect tests — node ka built-in test runner, koi extra library nahi.
 * Chalana: npm test   (node --test tests/)
 *
 * Fixtures ASSUMED formats hain (fixtures.ts ki sar-nawisht dekhein) —
 * asal SMS Talha ke phone se confirm honay par ye tests asal format
 * ke saath barhenge.
 */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  DETECT_FIXTURES,
  GARBAGE_FIXTURES,
  OTP_FIXTURES,
  fixtureById,
} from '../src/features/detect/fixtures.ts';
import {
  ingestDetectMessage,
  type IngestContext,
} from '../src/features/detect/ingest.ts';
import {
  isOtpMessage,
  parseDetectMessage,
  type ParsedTransaction,
} from '../src/features/detect/parser.ts';

const NOW = new Date(2026, 11, 23, 18, 0).getTime();

function parseOk(id: string): ParsedTransaction {
  const outcome = parseDetectMessage(fixtureById(id).input);
  assert.equal(outcome.kind, 'transaction', `${id} parse hona chahiye`);
  return (outcome as { kind: 'transaction'; txn: ParsedTransaction }).txn;
}

function context(patch: Partial<IngestContext> = {}): IngestContext {
  return {
    settings: {
      smsDetect: true,
      notificationDetect: true,
      emailDetect: true,
      dayCloseTime: '10:00 PM',
    },
    feeRates: { sendPer1000: 20, receivePer1000: 10 },
    seen: [],
    entryCounter: 100,
    now: NOW,
    ...patch,
  };
}

describe('OTP guard — sab se pehle, hamesha ignore', () => {
  for (const fixture of OTP_FIXTURES) {
    test(`${fixture.id}: parse OTP par rukta hai`, () => {
      assert.equal(parseDetectMessage(fixture.input).kind, 'otp');
      assert.equal(isOtpMessage(fixture.input.text), true);
    });

    test(`${fixture.id}: ingest kuch nahi banata, dedupe key bhi nahi`, () => {
      const result = ingestDetectMessage(fixture.input, context());
      assert.equal(result.status, 'otp');
    });
  }

  test('OTP message mein rakam ho tab bhi entry nahi banti', () => {
    // otp-bank fixture mein Rs. 10,000 likha hai — phir bhi ignore.
    const result = ingestDetectMessage(fixtureById('otp-bank').input, context());
    assert.equal(result.status, 'otp');
  });

  test('aam transaction message OTP nahi samjha jata', () => {
    for (const fixture of DETECT_FIXTURES) {
      assert.equal(isOtpMessage(fixture.input.text), false, fixture.id);
    }
  });
});

describe('parser — asal JazzCash format (2026-12-24 device test)', () => {
  test('sender 8558 SMS: received 70, TID, apna account counterparty nahi', () => {
    const txn = parseOk('jazzcash-8558-real');
    assert.equal(txn.provider, 'jazzcash');
    assert.equal(txn.direction, 'in');
    assert.equal(txn.amount, 70);
    assert.equal(txn.txnId, '374206034534');
    assert.equal(txn.counterpartyNumber, undefined);
  });

  test('JazzCash app notification: bhejne walay ka naam milta hai', () => {
    const txn = parseOk('jazzcash-app-notification-real');
    assert.equal(txn.provider, 'jazzcash');
    assert.equal(txn.direction, 'in');
    assert.equal(txn.amount, 70);
    assert.equal(txn.txnId, '374206034534');
    assert.equal(txn.counterpartyName, 'Talha Naseeb');
    assert.equal(txn.counterpartyNumber, undefined);
  });

  test('asal SMS + notification ek hi entry (TID dedupe)', () => {
    const first = ingestDetectMessage(
      fixtureById('jazzcash-8558-real').input,
      context(),
    );
    assert.equal(first.status, 'added');
    const second = ingestDetectMessage(
      fixtureById('jazzcash-app-notification-real').input,
      context({
        seen: first.status === 'added' ? first.seen : [],
        entryCounter: first.status === 'added' ? first.entryCounter : 100,
      }),
    );
    assert.equal(second.status, 'duplicate');
  });
});

describe('asal Easypaisa/JazzCash legs (2026-12-24 02:53)', () => {
  test('Easypaisa notification: received 70, naam, Trx ID', () => {
    const txn = parseOk('easypaisa-notification-real');
    assert.equal(txn.provider, 'easypaisa');
    assert.equal(txn.direction, 'in');
    assert.equal(txn.amount, 70);
    assert.equal(txn.txnId, '60581173679');
    assert.equal(txn.counterpartyName, 'TALHA NASEEB');
  });
  test('8558 sent SMS: bheja 70, TID', () => {
    const txn = parseOk('jazzcash-8558-sent-real');
    assert.equal(txn.provider, 'jazzcash');
    assert.equal(txn.direction, 'out');
    assert.equal(txn.amount, 70);
    assert.equal(txn.txnId, '374206030591');
  });
  test('dono legs alag entries hain (alag khata, alag TID)', () => {
    const a = ingestDetectMessage(fixtureById('jazzcash-8558-sent-real').input, context());
    assert.equal(a.status, 'added');
    const b = ingestDetectMessage(
      fixtureById('easypaisa-notification-real').input,
      context({ seen: a.status === 'added' ? a.seen : [], entryCounter: a.status === 'added' ? a.entryCounter : 100 }),
    );
    assert.equal(b.status, 'added');
  });
  test('MPIN ghalat: entry nahi banti', () => {
    assert.equal(ingestDetectMessage(fixtureById('mpin-wrong').input, context()).status, 'unrecognized');
  });
});

describe('parser — har provider, assumed formats', () => {
  test('Easypaisa bheja: amount/fee/balance/Trx/number/waqt', () => {
    const txn = parseOk('easypaisa-sent');
    assert.equal(txn.provider, 'easypaisa');
    assert.equal(txn.accountId, 'easypaisa');
    assert.equal(txn.direction, 'out');
    assert.equal(txn.amount, 10000);
    assert.equal(txn.statedFee, 95);
    assert.equal(txn.balanceAfter, 32255);
    assert.equal(txn.txnId, 'EP123456789');
    assert.equal(txn.counterpartyNumber, '0345-1234567');
    assert.equal(txn.confidence, 'high');
    assert.equal(
      txn.timestamp,
      new Date(2026, 11, 23, 17, 15).getTime(),
    );
  });

  test('Easypaisa aaya', () => {
    const txn = parseOk('easypaisa-received');
    assert.equal(txn.direction, 'in');
    assert.equal(txn.amount, 5000);
    assert.equal(txn.counterpartyNumber, '0345-7654321');
    assert.equal(txn.balanceAfter, 47350);
  });

  test('JazzCash bheja: deduction aur commission alag alag', () => {
    const txn = parseOk('jazzcash-sent-commission');
    assert.equal(txn.provider, 'jazzcash');
    assert.equal(txn.direction, 'out');
    assert.equal(txn.amount, 25000);
    assert.equal(txn.companyDeduction, 140);
    assert.equal(txn.commission, 70);
    assert.equal(txn.txnId, 'JC555001122');
  });

  test('JazzCash aaya', () => {
    const txn = parseOk('jazzcash-received');
    assert.equal(txn.direction, 'in');
    assert.equal(txn.amount, 8000);
    assert.equal(txn.balanceAfter, 46250);
  });

  test('JazzCash sirf commission', () => {
    const txn = parseOk('jazzcash-commission-only');
    assert.equal(txn.commissionOnly, true);
    assert.equal(txn.amount, 220);
    assert.equal(txn.direction, 'in');
  });

  test('NayaPay bheja: naam counterparty', () => {
    const txn = parseOk('nayapay-sent');
    assert.equal(txn.provider, 'nayapay');
    assert.equal(txn.direction, 'out');
    assert.equal(txn.amount, 3500);
    assert.equal(txn.counterpartyName, 'Ahmed Raza');
  });

  test('NayaPay aaya', () => {
    const txn = parseOk('nayapay-received');
    assert.equal(txn.direction, 'in');
    assert.equal(txn.amount, 20000);
    assert.equal(txn.counterpartyNumber, '0321-5556677');
  });

  test('SadaPay aaya aur bheja', () => {
    const received = parseOk('sadapay-received');
    assert.equal(received.provider, 'sadapay');
    assert.equal(received.direction, 'in');
    assert.equal(received.amount, 5000);
    const sent = parseOk('sadapay-sent');
    assert.equal(sent.direction, 'out');
    assert.equal(sent.amount, 2000);
  });

  test('Bank debit (email) aur credit (SMS)', () => {
    const debit = parseOk('bank-debit');
    assert.equal(debit.provider, 'bank');
    assert.equal(debit.accountId, 'bank');
    assert.equal(debit.direction, 'out');
    assert.equal(debit.amount, 50000);
    assert.equal(debit.balanceAfter, 46500);
    const credit = parseOk('bank-credit');
    assert.equal(credit.direction, 'in');
    assert.equal(credit.amount, 75000);
  });

  test('saaray fixtures parse hotay hain', () => {
    for (const fixture of DETECT_FIXTURES) {
      assert.equal(
        parseDetectMessage(fixture.input).kind,
        'transaction',
        fixture.id,
      );
    }
  });
});

describe('parser — garbage safely ignore', () => {
  for (const fixture of GARBAGE_FIXTURES) {
    test(`${fixture.id}: unrecognized`, () => {
      assert.equal(parseDetectMessage(fixture.input).kind, 'unrecognized');
      assert.equal(
        ingestDetectMessage(fixture.input, context()).status,
        'unrecognized',
      );
    });
  }
});

describe('ingest — entry, pending, balances', () => {
  test('Easypaisa bheja: fee pro-rata, deduction alag, cash lena pending', () => {
    const result = ingestDetectMessage(
      fixtureById('easypaisa-sent').input,
      context(),
    );
    assert.equal(result.status, 'added');
    if (result.status !== 'added') return;
    // Customer fee: Rs 20/1,000 × 10,000 = 200. Message ki fee 95 deduction.
    assert.equal(result.transaction.kind, 'send');
    assert.equal(result.transaction.customerFee, 200);
    assert.equal(result.transaction.feeRatePer1000, 20);
    assert.equal(result.transaction.companyDeduction, 95);
    assert.equal(result.transaction.cashStatus, 'pending');
    // Wallet: −10,000 − 95. Drawer/expected: +10,000 + 200 cash lena hai.
    assert.equal(result.walletDelta, -10095);
    assert.equal(result.drawerDelta, 10200);
    assert.ok(result.pending);
    assert.equal(result.pending?.direction, 'out');
    assert.equal(result.pending?.amount, 10000);
    assert.equal(result.pending?.transactionId, result.transaction.id);
    assert.equal(result.seen.length, 2); // txn id key + fingerprint
  });

  test('Easypaisa aaya: receive rate, cash dena pending', () => {
    const result = ingestDetectMessage(
      fixtureById('easypaisa-received').input,
      context(),
    );
    assert.equal(result.status, 'added');
    if (result.status !== 'added') return;
    assert.equal(result.transaction.kind, 'receive');
    assert.equal(result.transaction.customerFee, 50); // Rs 10/1,000 × 5,000
    assert.equal(result.walletDelta, 5000);
    assert.equal(result.drawerDelta, -4950); // 5,000 − 50 fee
    assert.equal(result.pending?.direction, 'in');
  });

  test('JazzCash bheja: commission wallet mein, munafa lines alag', () => {
    const result = ingestDetectMessage(
      fixtureById('jazzcash-sent-commission').input,
      context(),
    );
    assert.equal(result.status, 'added');
    if (result.status !== 'added') return;
    assert.equal(result.transaction.customerFee, 500);
    assert.equal(result.transaction.companyDeduction, 140);
    assert.equal(result.transaction.commission, 70);
    assert.equal(result.walletDelta, -25000 - 140 + 70);
    assert.equal(result.drawerDelta, 25500);
  });

  test('sirf commission: pending nahi, drawer nahi badalta', () => {
    const result = ingestDetectMessage(
      fixtureById('jazzcash-commission-only').input,
      context(),
    );
    assert.equal(result.status, 'added');
    if (result.status !== 'added') return;
    assert.equal(result.pending, null);
    assert.equal(result.transaction.commission, 220);
    assert.equal(result.transaction.customerFee, 0);
    assert.equal(result.walletDelta, 220);
    assert.equal(result.drawerDelta, 0);
  });

  test('purana rate entry par rehta hai (rate badalne se entry nahi badalti)', () => {
    const first = ingestDetectMessage(
      fixtureById('easypaisa-sent').input,
      context(),
    );
    assert.equal(first.status, 'added');
    if (first.status !== 'added') return;
    assert.equal(first.transaction.feeRatePer1000, 20);
    // Rate badal kar doosri entry — pehli waisi ki waisi.
    const second = ingestDetectMessage(
      fixtureById('jazzcash-received').input,
      context({
        feeRates: { sendPer1000: 30, receivePer1000: 15 },
        seen: first.seen,
        entryCounter: first.entryCounter,
      }),
    );
    assert.equal(second.status, 'added');
    if (second.status !== 'added') return;
    assert.equal(second.transaction.feeRatePer1000, 15);
    assert.equal(first.transaction.feeRatePer1000, 20);
    assert.equal(first.transaction.customerFee, 200);
  });
});

describe('dedupe — SMS + notification + email ek hi entry', () => {
  test('wohii Trx ID notification se dobara: duplicate', () => {
    const first = ingestDetectMessage(
      fixtureById('easypaisa-sent').input,
      context(),
    );
    assert.equal(first.status, 'added');
    if (first.status !== 'added') return;
    const again = ingestDetectMessage(
      fixtureById('duplicate-notification').input,
      context({ seen: first.seen, entryCounter: first.entryCounter }),
    );
    assert.equal(again.status, 'duplicate');
  });

  test('bina txn id: fingerprint + 15 minute window se duplicate', () => {
    const input = {
      source: 'sms' as const,
      sender: 'JazzCash',
      text: 'Rs. 8,000 received from 0300-9876543 in your JazzCash account.',
      receivedAt: NOW,
    };
    const first = ingestDetectMessage(input, context());
    assert.equal(first.status, 'added');
    if (first.status !== 'added') return;
    const again = ingestDetectMessage(
      { ...input, source: 'notification' as const, receivedAt: NOW + 5 * 60 * 1000 },
      context({ seen: first.seen, entryCounter: first.entryCounter }),
    );
    assert.equal(again.status, 'duplicate');
  });

  test('window ke baad wohi rakam/number nayi entry hai', () => {
    const input = {
      source: 'sms' as const,
      sender: 'JazzCash',
      text: 'Rs. 8,000 received from 0300-9876543 in your JazzCash account.',
      receivedAt: NOW,
    };
    const first = ingestDetectMessage(input, context());
    assert.equal(first.status, 'added');
    if (first.status !== 'added') return;
    const later = ingestDetectMessage(
      { ...input, receivedAt: NOW + 60 * 60 * 1000 },
      context({ seen: first.seen, entryCounter: first.entryCounter }),
    );
    assert.equal(later.status, 'added');
  });

  test('dedupe keys save honay wali shakal mein hain (restart safe)', () => {
    const first = ingestDetectMessage(
      fixtureById('easypaisa-sent').input,
      context(),
    );
    assert.equal(first.status, 'added');
    if (first.status !== 'added') return;
    // JSON round-trip = SQLite/backup se wapas aana.
    const restoredSeen = JSON.parse(JSON.stringify(first.seen));
    const again = ingestDetectMessage(
      fixtureById('easypaisa-sent').input,
      context({ seen: restoredSeen }),
    );
    assert.equal(again.status, 'duplicate');
  });
});

describe('settings toggles', () => {
  test('SMS detect band: SMS ignore, notification chalti hai', () => {
    const settings = {
      smsDetect: false,
      notificationDetect: true,
      emailDetect: false,
      dayCloseTime: '10:00 PM',
    };
    assert.equal(
      ingestDetectMessage(
        fixtureById('easypaisa-sent').input,
        context({ settings }),
      ).status,
      'disabled',
    );
    assert.equal(
      ingestDetectMessage(
        fixtureById('nayapay-received').input,
        context({ settings }),
      ).status,
      'added',
    );
  });

  test('email detect band: bank email ignore', () => {
    const settings = {
      smsDetect: true,
      notificationDetect: true,
      emailDetect: false,
      dayCloseTime: '10:00 PM',
    };
    assert.equal(
      ingestDetectMessage(fixtureById('bank-debit').input, context({ settings }))
        .status,
      'disabled',
    );
  });

  test('toggle band ho tab bhi OTP pehle ignore hota hai', () => {
    const settings = {
      smsDetect: false,
      notificationDetect: false,
      emailDetect: false,
      dayCloseTime: '10:00 PM',
    };
    assert.equal(
      ingestDetectMessage(fixtureById('otp-easypaisa').input, context({ settings }))
        .status,
      'otp',
    );
  });
});
