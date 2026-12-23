import { AlertTriangle, CheckCircle2, Minus, Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AccountIcon,
  Button,
  Card,
  MenuButton,
  ScreenHeader,
} from '@/components/shared';
import { DaySummaryCard } from '@/features/hisaab/sections';
import { PendingCard } from '@/features/home/sections';
import { formatRs } from '@/lib/format';
import { useAppStore } from '@/store/use-app-store';
import { colors } from '@/theme/colors';

const DENOMINATIONS = [5000, 1000, 500, 100, 50, 20, 10];

/**
 * Din band — raat ka hisaab.
 * Cash note gin kar expected cash se milaya jata hai, farq wazeh dikhta hai,
 * phir kal ke opening balances carry-forward hote hain.
 */
export default function DinBandScreen() {
  const {
    accounts,
    today,
    transactions,
    pending,
    confirmPending,
    dayClosed,
    openingBalances,
    closeDay,
    showToast,
  } = useAppStore();
  const [counts, setCounts] = useState<Record<number, string>>({});
  const [confirming, setConfirming] = useState(false);

  const countedCash = useMemo(
    () =>
      DENOMINATIONS.reduce(
        (sum, note) => sum + note * (Number(counts[note]) || 0),
        0,
      ),
    [counts],
  );
  const farq = countedCash - today.expectedCash;
  const totalSent = transactions
    .filter((t) => t.kind === 'send')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalReceived = transactions
    .filter((t) => t.kind === 'receive')
    .reduce((sum, t) => sum + t.amount, 0);

  const setCount = (note: number, value: string) =>
    setCounts((prev) => ({ ...prev, [note]: value.replace(/[^0-9]/g, '') }));

  const stepCount = (note: number, delta: number) =>
    setCounts((prev) => ({
      ...prev,
      [note]: String(Math.max(0, (Number(prev[note]) || 0) + delta)),
    }));

  const doCloseDay = () => {
    closeDay(countedCash);
    setConfirming(false);
    showToast('Din band ho gaya — kal ke opening balances tayyar hain');
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-cream">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView className="px-5" contentContainerClassName="gap-4 pb-32 pt-4">
        <ScreenHeader
          title="Din band"
          subtitle="Raat ka hisaab band karein"
          right={<MenuButton />}
        />

        <DaySummaryCard
          today={today}
          totalSent={totalSent}
          totalReceived={totalReceived}
        />

        {pending.length > 0 ? (
          <View className="gap-3">
            <View className="flex-row items-start gap-2.5 rounded-3xl bg-accent-50 px-4 py-3.5">
              <AlertTriangle size={22} color={colors.accent} />
              <Text className="flex-1 text-sm font-medium leading-5 text-ink">
                {pending.length} cash confirmation abhi pending hai. Din band
                karne se pehle inhein confirm kar lein, warna hisaab adhoora
                rahega.
              </Text>
            </View>
            {pending.map((item) => (
              <PendingCard
                key={item.id}
                item={item}
                accountName={
                  accounts.find((a) => a.id === item.accountId)?.name ??
                  item.accountId
                }
                bankSlug={
                  accounts.find((a) => a.id === item.accountId)?.bankSlug
                }
                onConfirm={confirmPending}
              />
            ))}
          </View>
        ) : null}

        <View className="rounded-3xl bg-primary-700 p-6">
          <Text className="text-sm font-medium text-primary-100">
            Drawer mein cash hona chahiye
          </Text>
          <Text className="mt-1 text-4xl font-bold text-white">
            {formatRs(today.expectedCash)}
          </Text>
          <Text className="mt-2 text-sm text-primary-100">
            Ab asal cash gin kar neeche likhein
          </Text>
        </View>

        <Card>
          <Text className="mb-3 text-base font-bold text-ink">
            Note gin kar likhein
          </Text>
          <View className="gap-2">
            {DENOMINATIONS.map((note) => {
              const count = Number(counts[note]) || 0;
              return (
                <View
                  key={note}
                  className="flex-row items-center justify-between gap-2 rounded-2xl bg-cream px-3 py-2">
                  <View className="flex-1">
                    <Text className="text-base font-semibold text-ink">
                      Rs {note.toLocaleString('en-IN')}
                    </Text>
                    <Text className="text-sm font-semibold text-muted">
                      {count > 0 ? formatRs(note * count) : '—'}
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-2">
                    <Pressable
                      onPress={() => stepCount(note, -1)}
                      accessibilityRole="button"
                      accessibilityLabel={`${note} ka ek note kam`}
                      style={{
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                      className="h-11 w-11 rounded-full bg-white active:bg-primary-50">
                      <Minus size={20} color={colors.primary} />
                    </Pressable>
                    <TextInput
                      value={counts[note] ?? ''}
                      onChangeText={(v) => setCount(note, v)}
                      keyboardType="number-pad"
                      placeholder="0"
                      placeholderTextColor="#94a39d"
                      accessibilityLabel={`${note} wale note kitne hain`}
                      style={{
                        paddingVertical: 0,
                        paddingHorizontal: 0,
                        lineHeight: 20,
                        textAlignVertical: 'center',
                        includeFontPadding: false,
                      }}
                      className="h-11 w-14 rounded-xl border border-primary-100 bg-white text-center text-base font-semibold text-ink"
                    />
                    <Pressable
                      onPress={() => stepCount(note, 1)}
                      accessibilityRole="button"
                      accessibilityLabel={`${note} ka ek note zyada`}
                      style={{
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                      className="h-11 w-11 rounded-full bg-primary-600 active:bg-primary-700">
                      <Plus size={20} color="#ffffff" />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>

          <View className="mt-4 border-t border-primary-50 pt-3">
            <View className="flex-row items-center justify-between py-1">
              <Text className="text-base font-semibold text-ink">
                Gina hua cash
              </Text>
              <Text className="text-xl font-bold text-ink">
                {formatRs(countedCash)}
              </Text>
            </View>
            <View className="flex-row items-center justify-between py-1">
              <Text className="text-sm text-muted">Hona chahiye tha</Text>
              <Text className="text-sm font-semibold text-ink">
                {formatRs(today.expectedCash)}
              </Text>
            </View>
            {countedCash > 0 ? (
              <Text
                className={`mt-2 rounded-2xl px-4 py-3 text-center text-base font-bold ${
                  farq === 0
                    ? 'bg-primary-50 text-primary-700'
                    : farq < 0
                      ? 'bg-red-50 text-red-600'
                      : 'bg-accent-50 text-accent-700'
                }`}>
                {farq === 0
                  ? 'Cash bilkul theek hai, koi farq nahi'
                  : farq < 0
                    ? `${formatRs(Math.abs(farq))} cash kam hai`
                    : `${formatRs(farq)} cash zyada hai`}
              </Text>
            ) : (
              <Text className="mt-2 text-center text-sm text-muted">
                Note ginne par farq yahan nazar aayega
              </Text>
            )}
          </View>
        </Card>

        {dayClosed && openingBalances ? (
          <Card>
            <View className="mb-3 flex-row items-center gap-2">
              <CheckCircle2 size={22} color={colors.success} />
              <Text className="text-base font-bold text-ink">
                Din band ho gaya
              </Text>
            </View>
            <Text className="mb-3 text-sm text-muted">
              Ye kal ke opening balances hain:
            </Text>
            <View className="gap-3">
              {openingBalances.map((account) => (
                <View key={account.id} className="flex-row items-center gap-3">
                  <AccountIcon
                    accountId={account.id}
                    bankSlug={account.bankSlug}
                    size={42}
                  />
                  <Text className="flex-1 text-base font-semibold text-ink">
                    {account.name}
                  </Text>
                  <Text className="text-base font-bold text-ink">
                    {formatRs(account.balance)}
                  </Text>
                </View>
              ))}
            </View>
          </Card>
        ) : confirming ? (
          <Card>
            <Text className="mb-1 text-base font-bold text-ink">
              Din band kar dein?
            </Text>
            <Text className="mb-3 text-sm leading-5 text-muted">
              Kal ka din in opening balances se shuru hoga. Drawer mein gina
              hua cash {formatRs(countedCash)} rakha jayega
              {farq !== 0
                ? ` (${formatRs(Math.abs(farq))} ${farq < 0 ? 'kam' : 'zyada'} wala farq note ho jayega)`
                : ''}
              .
            </Text>
            <View className="mb-4 gap-2">
              {accounts.map((account) => (
                <View key={account.id} className="flex-row items-center gap-3">
                  <AccountIcon
                    accountId={account.id}
                    bankSlug={account.bankSlug}
                    size={36}
                  />
                  <Text className="flex-1 text-sm font-semibold text-ink">
                    {account.name}
                  </Text>
                  <Text className="text-sm font-bold text-ink">
                    {formatRs(
                      account.id === 'drawer' ? countedCash : account.balance,
                    )}
                  </Text>
                </View>
              ))}
            </View>
            <View className="gap-2.5">
              <Button label="Haan, din band karo" fullWidth onPress={doCloseDay} />
              <Button
                label="Abhi nahi"
                variant="ghost"
                fullWidth
                onPress={() => setConfirming(false)}
              />
            </View>
          </Card>
        ) : (
          <Button
            label="Din band karo"
            fullWidth
            disabled={countedCash <= 0}
            onPress={() => setConfirming(true)}
          />
        )}
        {countedCash <= 0 && !dayClosed ? (
          <Text className="-mt-2 text-center text-sm text-muted">
            Pehle cash gin kar likhein, phir din band hoga
          </Text>
        ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
