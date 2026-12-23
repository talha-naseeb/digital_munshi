import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MenuButton, ScreenHeader } from '@/components/shared';
import {
  AccountsCard,
  ExpectedCashCard,
  PendingCard,
  ProfitCard,
} from '@/features/home/sections';
import { useAppStore } from '@/store/use-app-store';

export default function HomeScreen() {
  const { accounts, feeRates, today, pending, confirmPending, isSampleData } =
    useAppStore();

  const accountName = (id: string) =>
    accounts.find((a) => a.id === id)?.name ?? id;

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-cream">
      <ScrollView className="px-5" contentContainerClassName="gap-4 pb-32 pt-4">
        <ScreenHeader
          title="Digital Munshi"
          subtitle="Roz ka hisaab, bina register"
          right={<MenuButton />}
        />

        {isSampleData ? (
          <View className="rounded-2xl bg-accent-50 px-4 py-3">
            <Text className="text-sm font-bold text-ink">
              Ye sample data hai
            </Text>
            <Text className="mt-0.5 text-sm leading-5 text-muted">
              Pehli asal entry dalte hi ye note hat jayega. Settings se
              sample par wapas ya saara data saaf kar ke zero se shuru bhi
              kar sakte hain.
            </Text>
          </View>
        ) : null}

        <ExpectedCashCard today={today} />
        <ProfitCard today={today} />

        <View className="flex-row items-center justify-between rounded-2xl bg-accent-50 px-4 py-3">
          <Text className="text-sm font-medium text-ink">Fee rates</Text>
          <Text className="text-sm font-semibold text-ink">
            Bhejne Rs {feeRates.sendPer1000} · Lene Rs {feeRates.receivePer1000} / 1,000
          </Text>
        </View>

        {pending.length > 0 ? (
          <View className="gap-3">
            <Text className="text-base font-bold text-ink">
              Cash confirm karein ({pending.length})
            </Text>
            {pending.map((item) => (
              <PendingCard
                key={item.id}
                item={item}
                accountName={accountName(item.accountId)}
                bankSlug={
                  accounts.find((a) => a.id === item.accountId)?.bankSlug
                }
                onConfirm={confirmPending}
              />
            ))}
          </View>
        ) : null}

        <AccountsCard accounts={accounts} />
      </ScrollView>
    </SafeAreaView>
  );
}
