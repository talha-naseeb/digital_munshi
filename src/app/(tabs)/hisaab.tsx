import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useMemo, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip, MenuButton, ScreenHeader } from '@/components/shared';
import {
  DaySummaryCard,
  TransactionDetailSheet,
  TransactionRow,
} from '@/features/hisaab/sections';
import { englishDate } from '@/lib/format';
import type { Transaction, TransactionKind } from '@/lib/types';
import { useAppStore } from '@/store/use-app-store';

type Filter = 'sab' | 'bheja' | 'liya' | 'kharcha' | 'udhaar';

const FILTERS: { id: Filter; label: string; kinds: TransactionKind[] | null }[] =
  [
    { id: 'sab', label: 'Sab', kinds: null },
    { id: 'bheja', label: 'Bheja', kinds: ['send'] },
    { id: 'liya', label: 'Liya', kinds: ['receive'] },
    { id: 'kharcha', label: 'Kharcha', kinds: ['expense'] },
    { id: 'udhaar', label: 'Udhaar', kinds: ['udhaar-diya', 'udhaar-wapas'] },
  ];

function aajKiTareekh(): string {
  return englishDate(new Date());
}

export default function HisaabScreen() {
  const { accounts, today, transactions } = useAppStore();
  const [filter, setFilter] = useState<Filter>('sab');
  const [selected, setSelected] = useState<Transaction | null>(null);
  const detailRef = useRef<BottomSheetModal>(null);

  const sorted = useMemo(
    () => [...transactions].sort((a, b) => a.minutesOfDay - b.minutesOfDay),
    [transactions],
  );

  const visible = useMemo(() => {
    const kinds = FILTERS.find((f) => f.id === filter)?.kinds;
    return kinds ? sorted.filter((t) => kinds.includes(t.kind)) : sorted;
  }, [filter, sorted]);

  const totalSent = transactions
    .filter((t) => t.kind === 'send')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalReceived = transactions
    .filter((t) => t.kind === 'receive')
    .reduce((sum, t) => sum + t.amount, 0);

  const accountOf = (t: Transaction) =>
    accounts.find((a) => a.id === t.accountId);

  const openDetail = (transaction: Transaction) => {
    setSelected(transaction);
    detailRef.current?.present();
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-cream">
      <ScrollView className="px-5" contentContainerClassName="gap-4 pb-32 pt-4">
        <ScreenHeader
          title="Today ka hisaab"
          subtitle={aajKiTareekh()}
          right={<MenuButton />}
        />

        <DaySummaryCard
          today={today}
          totalSent={totalSent}
          totalReceived={totalReceived}
        />

        <ScrollView
          horizontal
          style={{ width: '100%' }}
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-2 pr-2">
          {FILTERS.map((f) => (
            <Chip
              key={f.id}
              label={f.label}
              selected={filter === f.id}
              onPress={() => setFilter(f.id)}
            />
          ))}
        </ScrollView>

        <View className="gap-2.5">
          {visible.length > 0 ? (
            visible.map((transaction) => (
              <TransactionRow
                key={transaction.id}
                transaction={transaction}
                account={accountOf(transaction)}
                onPress={openDetail}
              />
            ))
          ) : (
            <Text className="rounded-3xl bg-white px-4 py-6 text-center text-sm text-muted">
              Is filter mein aaj koi entry nahi hai.
            </Text>
          )}
        </View>
      </ScrollView>

      <TransactionDetailSheet
        ref={detailRef}
        transaction={selected}
        account={selected ? accountOf(selected) : undefined}
      />
    </SafeAreaView>
  );
}
