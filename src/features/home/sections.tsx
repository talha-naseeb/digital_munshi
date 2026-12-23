import { Text, View } from 'react-native';

import { AccountIcon, Button, Card } from '@/components/shared';
import type { BankSlug } from '@/lib/banks';
import { cashForTransaction, formatRs } from '@/lib/format';
import type { Account, PendingConfirmation, TodaySummary } from '@/lib/types';
import { todayProfit } from '@/store/use-app-store';

/** Sab se bara number: drawer mein kitna cash hona chahiye. */
export function ExpectedCashCard({ today }: { today: TodaySummary }) {
  return (
    <View className="rounded-3xl bg-primary-700 p-6">
      <Text className="text-sm font-medium text-primary-100">
        Drawer mein hona chahiye (Expected Cash)
      </Text>
      <Text className="mt-1 text-5xl font-bold text-white">
        {formatRs(today.expectedCash)}
      </Text>
      <Text className="mt-2 text-sm text-primary-100">
        Raat ko cash gin kar is se milayein
      </Text>
    </View>
  );
}

function ProfitLine({ label, amount, negative }: { label: string; amount: number; negative?: boolean }) {
  return (
    <View className="flex-row items-center justify-between py-1">
      <Text className="text-sm text-muted">{label}</Text>
      <Text className={`text-sm font-semibold ${negative ? 'text-red-600' : 'text-ink'}`}>
        {negative ? '− ' : ''}
        {formatRs(amount)}
      </Text>
    </View>
  );
}

export function ProfitCard({ today }: { today: TodaySummary }) {
  return (
    <Card>
      <View className="flex-row items-end justify-between">
        <Text className="text-base font-bold text-ink">Today ka munafa</Text>
        <Text className="text-2xl font-bold text-primary-700">
          {formatRs(todayProfit(today))}
        </Text>
      </View>
      <View className="mt-3 border-t border-primary-50 pt-2">
        <ProfitLine label="Customer fees" amount={today.customerFees} />
        <ProfitLine label="Company commission" amount={today.companyCommission} />
        <ProfitLine label="Company deduction" amount={today.companyDeductions} negative />
        <ProfitLine label="Kharcha" amount={today.expenses} negative />
      </View>
    </Card>
  );
}

interface PendingCardProps {
  item: PendingConfirmation;
  accountName: string;
  /** Bank ki pending entry ho to chune hue bank ka logo dikhega. */
  bankSlug?: BankSlug;
  onConfirm: (id: string) => void;
}

/** Semi-auto flow: digital entry auto, cash ek tap se confirm. */
export function PendingCard({ item, accountName, bankSlug, onConfirm }: PendingCardProps) {
  const cash = cashForTransaction(item.direction, item.amount, item.customerFee);
  const isOut = item.direction === 'out';
  return (
    <Card>
      <View className="flex-row items-center gap-3">
        <AccountIcon accountId={item.accountId} bankSlug={bankSlug} />
        <View className="flex-1">
          <Text className="text-base font-semibold text-ink">
            {accountName} se {isOut ? 'bheje' : 'aaye'} {formatRs(item.amount)}
          </Text>
          <Text className="text-sm text-muted">
            {item.counterpartyNumber} · {item.timeLabel}
          </Text>
        </View>
      </View>
      <View className="mt-3 gap-0.5">
        <Text className="text-sm text-muted">
          Customer fee {formatRs(item.customerFee)} (rate Rs {item.feeRatePer1000}/1,000)
        </Text>
        {item.companyDeduction > 0 ? (
          <Text className="text-sm text-muted">
            Company deduction {formatRs(item.companyDeduction)}
          </Text>
        ) : null}
        <Text className="text-base font-semibold text-ink">
          Cash {isOut ? 'lena hai' : 'dena hai'}: {formatRs(cash)}
        </Text>
      </View>
      <View className="mt-4">
        <Button
          label={isOut ? 'Cash mil gaya' : 'Cash de diya'}
          fullWidth
          onPress={() => onConfirm(item.id)}
        />
      </View>
    </Card>
  );
}

export function AccountsCard({ accounts }: { accounts: Account[] }) {
  return (
    <Card>
      <Text className="mb-3 text-base font-bold text-ink">Mere khate</Text>
      <View className="gap-3">
        {accounts.map((account) => (
          <View key={account.id} className="flex-row items-center gap-3">
            <AccountIcon accountId={account.id} bankSlug={account.bankSlug} />
            <View className="flex-1">
              <Text className="text-base font-semibold text-ink">{account.name}</Text>
              <Text className="text-sm text-muted">{account.note}</Text>
            </View>
            <Text className="text-base font-bold text-ink">{formatRs(account.balance)}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}
