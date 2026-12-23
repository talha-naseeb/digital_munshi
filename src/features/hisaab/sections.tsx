import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { forwardRef, useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AccountIcon, Card } from '@/components/shared';
import { withSelectedBankName } from '@/lib/banks';
import { formatRs } from '@/lib/format';
import type { Account, TodaySummary, Transaction } from '@/lib/types';
import { todayProfit } from '@/store/use-app-store';
import { colors } from '@/theme/colors';

const KIND_LABEL: Record<Transaction['kind'], string> = {
  send: 'Bheje',
  receive: 'Aaye',
  expense: 'Kharcha',
  'udhaar-diya': 'Udhaar diya',
  'udhaar-wapas': 'Udhaar wapas',
  transfer: 'Transfer',
};

/** Amount ke saath + ya − : aane wale paisay +, jaane wale −. */
function signedAmount(t: Transaction): { text: string; positive: boolean } {
  const positive =
    t.kind === 'receive' || t.kind === 'udhaar-wapas';
  return {
    text: `${positive ? '+' : '−'} ${formatRs(t.amount)}`,
    positive,
  };
}

function cashStatusLabel(t: Transaction): string | null {
  switch (t.cashStatus) {
    case 'mil-gaya':
      return 'Cash mil gaya';
    case 'de-diya':
      return 'Cash de diya';
    case 'pending':
      return 'Cash pending';
    case 'udhaar':
      return 'Udhaar';
    default:
      return null;
  }
}

interface DaySummaryCardProps {
  today: TodaySummary;
  totalSent: number;
  totalReceived: number;
  /** Card ka title — Reports mein pichle din ke liye badal sakta hai. */
  title?: string;
}

/** Din ka khulasa — saare numbers entries se calculate hue hain. */
export function DaySummaryCard({
  today,
  totalSent,
  totalReceived,
  title = 'Today ka munafa',
}: DaySummaryCardProps) {
  return (
    <Card>
      <View className="flex-row items-end justify-between">
        <Text className="text-base font-bold text-ink">{title}</Text>
        <Text className="text-2xl font-bold text-primary-700">
          {formatRs(todayProfit(today))}
        </Text>
      </View>

      <View className="mt-3 flex-row gap-3">
        <View className="flex-1 rounded-2xl bg-primary-50 px-3 py-2.5">
          <Text className="text-xs font-medium text-muted">Kul bheja</Text>
          <Text className="text-base font-bold text-ink">
            {formatRs(totalSent)}
          </Text>
        </View>
        <View className="flex-1 rounded-2xl bg-accent-50 px-3 py-2.5">
          <Text className="text-xs font-medium text-muted">Kul liya</Text>
          <Text className="text-base font-bold text-ink">
            {formatRs(totalReceived)}
          </Text>
        </View>
      </View>

      <View className="mt-3 border-t border-primary-50 pt-2">
        <SummaryLine label="Customer fees" amount={today.customerFees} />
        <SummaryLine label="Company commission" amount={today.companyCommission} />
        <SummaryLine
          label="Company deduction"
          amount={today.companyDeductions}
          negative
        />
        <SummaryLine label="Kharcha" amount={today.expenses} negative />
      </View>
    </Card>
  );
}

function SummaryLine({
  label,
  amount,
  negative,
}: {
  label: string;
  amount: number;
  negative?: boolean;
}) {
  return (
    <View className="flex-row items-center justify-between py-1">
      <Text className="text-sm text-muted">{label}</Text>
      <Text
        className={`text-sm font-semibold ${negative ? 'text-red-600' : 'text-ink'}`}>
        {negative ? '− ' : ''}
        {formatRs(amount)}
      </Text>
    </View>
  );
}

interface TransactionRowProps {
  transaction: Transaction;
  account?: Account;
  onPress: (transaction: Transaction) => void;
}

/** Hisaab list ki ek entry — logo, number/naam, amount, fee, cash status. */
export function TransactionRow({
  transaction: t,
  account,
  onPress,
}: TransactionRowProps) {
  const amount = signedAmount(t);
  const status = cashStatusLabel(t);
  const accountName = account?.name ?? t.accountId;
  // Bank entry ke text mein purana bank naam ho to chuna hua naam dikhao.
  const counterparty = account?.bankSlug
    ? withSelectedBankName(t.counterparty, account.name)
    : t.counterparty;

  return (
    <Pressable
      onPress={() => onPress(t)}
      accessibilityRole="button"
      accessibilityLabel={`${accountName} ${KIND_LABEL[t.kind]} ${formatRs(t.amount)}`}
      className="min-h-[72px] flex-row items-center gap-3 rounded-3xl bg-white px-4 py-3 shadow-sm active:bg-primary-50">
      <AccountIcon
        accountId={t.accountId}
        bankSlug={account?.bankSlug}
        size={46}
      />
      <View className="flex-1">
        <Text className="text-base font-semibold text-ink" numberOfLines={1}>
          {accountName} · {KIND_LABEL[t.kind]}
        </Text>
        <Text className="text-[13px] text-muted" numberOfLines={1}>
          {counterparty} · {t.timeLabel}
        </Text>
        <Text className="text-xs text-muted">
          {t.customerFee > 0 ? `Fee ${formatRs(t.customerFee)}` : 'Fee nahi'}
          {status ? ` · ${status}` : ''}
        </Text>
      </View>
      <Text
        className={`text-base font-bold ${amount.positive ? 'text-green-700' : 'text-ink'}`}>
        {amount.text}
      </Text>
    </Pressable>
  );
}

interface TransactionDetailSheetProps {
  transaction: Transaction | null;
  account?: Account;
}

/** Entry tap karne par tafseel wali sheet. Ref se present() call karein. */
export const TransactionDetailSheet = forwardRef<
  BottomSheetModal,
  TransactionDetailSheetProps
>(function TransactionDetailSheet({ transaction: t, account }, ref) {
  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />
    ),
    [],
  );

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={['58%']}
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: colors.cream }}>
      <BottomSheetView style={{ paddingHorizontal: 20, paddingBottom: 32, paddingTop: 8 }}>
        {t ? (
          <>
            <View className="mb-4 flex-row items-center gap-3">
              <AccountIcon
                accountId={t.accountId}
                bankSlug={account?.bankSlug}
                size={52}
              />
              <View className="flex-1">
                <Text className="text-lg font-bold text-ink">
                  {account?.name ?? t.accountId} · {KIND_LABEL[t.kind]}
                </Text>
                <Text className="text-sm text-muted">
                  {account?.bankSlug
                    ? withSelectedBankName(t.counterparty, account.name)
                    : t.counterparty}{' '}
                  · {t.timeLabel}
                </Text>
              </View>
              <Text className="text-lg font-bold text-ink">
                {signedAmount(t).text}
              </Text>
            </View>

            <View className="rounded-3xl bg-white px-4 py-2">
              <DetailLine label="Rakam" value={formatRs(t.amount)} />
              <DetailLine
                label="Customer fee"
                value={
                  t.customerFee > 0
                    ? `${formatRs(t.customerFee)} (rate Rs ${t.feeRatePer1000}/1,000)`
                    : 'Nahi'
                }
              />
              <DetailLine
                label="Company deduction"
                value={t.companyDeduction > 0 ? formatRs(t.companyDeduction) : 'Nahi'}
              />
              <DetailLine
                label="Company commission"
                value={t.commission > 0 ? formatRs(t.commission) : 'Nahi'}
              />
              <DetailLine
                label="Cash status"
                value={cashStatusLabel(t) ?? 'Laagu nahi'}
              />
              {t.note ? <DetailLine label="Note" value={t.note} /> : null}
            </View>
          </>
        ) : null}
      </BottomSheetView>
    </BottomSheetModal>
  );
});

function DetailLine({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between border-b border-primary-50 py-2.5 last:border-b-0">
      <Text className="text-sm text-muted">{label}</Text>
      <Text className="text-sm font-semibold text-ink">{value}</Text>
    </View>
  );
}
