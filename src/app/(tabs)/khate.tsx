import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { ArrowRightLeft, ChevronDown } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AccountIcon,
  BottomSheetSelector,
  Button,
  Card,
  Input,
  MenuButton,
  ScreenHeader,
} from '@/components/shared';
import {
  TransactionDetailSheet,
  TransactionRow,
} from '@/features/hisaab/sections';
import { formatRs } from '@/lib/format';
import type { AccountId, Transaction } from '@/lib/types';
import { useAppStore } from '@/store/use-app-store';
import { colors } from '@/theme/colors';

/**
 * Mere khate — har khate ka logo, naam aur balance.
 * Bank hamesha chune hue bank ke logo + naam ke saath, generic "Bank" kabhi nahi.
 * Drawer se transfer yahin se hota hai; khata tap karne par us ki entries.
 */
export default function KhateScreen() {
  const { accounts, transactions, transferFromDrawer, showToast } =
    useAppStore();
  const [selectedId, setSelectedId] = useState<AccountId>('drawer');
  const [destinationId, setDestinationId] = useState<AccountId>('bank');
  const [amountText, setAmountText] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [detail, setDetail] = useState<Transaction | null>(null);
  const selectorRef = useRef<BottomSheetModal>(null);
  const detailRef = useRef<BottomSheetModal>(null);

  const drawer = accounts.find((a) => a.id === 'drawer');
  const destination = accounts.find((a) => a.id === destinationId);
  const selected = accounts.find((a) => a.id === selectedId);
  const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);

  const entries = useMemo(
    () =>
      transactions
        .filter(
          (t) =>
            t.accountId === selectedId ||
            (selectedId === 'drawer' && t.kind === 'transfer'),
        )
        .sort((a, b) => a.minutesOfDay - b.minutesOfDay),
    [transactions, selectedId],
  );

  const confirmTransfer = () => {
    const amount = Number(amountText.replace(/[^0-9]/g, ''));
    if (!amount || amount <= 0) {
      setError('Rakam likhein, misal 50000');
      return;
    }
    if (drawer && amount > drawer.balance) {
      setError(
        `Drawer mein sirf ${formatRs(drawer.balance)} hai, is se zyada nahi ja sakta`,
      );
      return;
    }
    setError(undefined);
    transferFromDrawer(destinationId, amount);
    setAmountText('');
    showToast(
      `Drawer se ${destination?.name ?? ''} mein ${formatRs(amount)} transfer ho gaya`,
    );
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-cream">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView className="px-5" contentContainerClassName="gap-4 pb-32 pt-4">
        <ScreenHeader
          title="Mere khate"
          subtitle="Drawer, wallets aur bank"
          right={<MenuButton />}
        />

        <View className="rounded-3xl bg-primary-700 p-6">
          <Text className="text-sm font-medium text-primary-100">
            Kul balance (saare khate)
          </Text>
          <Text className="mt-1 text-4xl font-bold text-white">
            {formatRs(totalBalance)}
          </Text>
        </View>

        <View className="gap-2.5">
          {accounts.map((account) => {
            const isSelected = account.id === selectedId;
            return (
              <Pressable
                key={account.id}
                onPress={() => setSelectedId(account.id)}
                accessibilityRole="button"
                accessibilityLabel={`${account.name} ki entries dekhein`}
                className={`min-h-[72px] flex-row items-center gap-3 rounded-3xl px-4 py-3 shadow-sm ${
                  isSelected
                    ? 'border-2 border-accent-500 bg-accent-50'
                    : 'bg-white active:bg-primary-50'
                }`}>
                <AccountIcon
                  accountId={account.id}
                  bankSlug={account.bankSlug}
                  size={48}
                />
                <View className="flex-1">
                  <Text className="text-base font-semibold text-ink">
                    {account.name}
                  </Text>
                  <Text className="text-sm text-muted">{account.note}</Text>
                </View>
                <Text className="text-base font-bold text-ink">
                  {formatRs(account.balance)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Card>
          <View className="mb-1 flex-row items-center gap-2">
            <ArrowRightLeft size={20} color={colors.primary} />
            <Text className="text-base font-bold text-ink">
              Drawer se transfer
            </Text>
          </View>
          <Text className="mb-4 text-sm text-muted">
            Cash bank ya wallet mein bhejna munafa nahi hota, sirf jagah
            badalti hai.
          </Text>

          <Text className="mb-1.5 text-sm font-medium text-ink">
            Kis khate mein?
          </Text>
          <Pressable
            onPress={() => selectorRef.current?.present()}
            accessibilityRole="button"
            accessibilityLabel="Khata chunein"
            className="mb-4 min-h-[64px] flex-row items-center gap-3 rounded-2xl border border-primary-100 bg-white px-4 py-3 active:bg-primary-50">
            {destination ? (
              <AccountIcon
                accountId={destination.id}
                bankSlug={destination.bankSlug}
                size={42}
              />
            ) : null}
            <View className="flex-1">
              <Text className="text-base font-semibold text-ink">
                {destination?.name}
              </Text>
              <Text className="text-sm text-muted">
                Balance {destination ? formatRs(destination.balance) : ''}
              </Text>
            </View>
            <ChevronDown size={20} color={colors.muted} />
          </Pressable>

          <Input
            label="Rakam (Rs)"
            value={amountText}
            onChangeText={setAmountText}
            keyboardType="number-pad"
            placeholder="Misal: 50000"
            error={error}
          />
          <Text className="mb-4 mt-2 text-sm text-muted">
            Drawer mein abhi {drawer ? formatRs(drawer.balance) : ''} hai
          </Text>
          <Button label="Transfer karein" fullWidth onPress={confirmTransfer} />
        </Card>

        <Text className="text-base font-bold text-ink">
          {selected?.name} ki aaj ki entries
        </Text>
        <View className="gap-2.5">
          {entries.length > 0 ? (
            entries.map((transaction) => (
              <TransactionRow
                key={transaction.id}
                transaction={transaction}
                account={accounts.find((a) => a.id === transaction.accountId)}
                onPress={(t) => {
                  setDetail(t);
                  detailRef.current?.present();
                }}
              />
            ))
          ) : (
            <Text className="rounded-3xl bg-white px-4 py-6 text-center text-sm text-muted">
              Is khate mein aaj koi entry nahi hai.
            </Text>
          )}
        </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <BottomSheetSelector
        ref={selectorRef}
        title="Kis khate mein bhejein?"
        selectedValue={destinationId}
        onSelect={(value) => {
          setDestinationId(value);
          selectorRef.current?.dismiss();
        }}
        options={accounts
          .filter((a) => a.id !== 'drawer')
          .map((a) => ({
            value: a.id,
            label: a.name,
            note: `Balance ${formatRs(a.balance)} · ${a.note}`,
            icon: (
              <AccountIcon accountId={a.id} bankSlug={a.bankSlug} size={42} />
            ),
          }))}
      />
      <TransactionDetailSheet
        ref={detailRef}
        transaction={detail}
        account={
          detail ? accounts.find((a) => a.id === detail.accountId) : undefined
        }
      />
    </SafeAreaView>
  );
}
