import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronDown } from 'lucide-react-native';
import { useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

import {
  AccountIcon,
  BackButton,
  BottomSheetSelector,
  Button,
  Card,
  Input,
  ScreenHeader,
} from '@/components/shared';
import { BANKS } from '@/lib/banks';
import type { AccountId } from '@/lib/types';
import { useAppStore } from '@/store/use-app-store';
import { colors } from '@/theme/colors';

const rakam = z
  .string()
  .transform((v) => Number(v.replace(/[^0-9]/g, '')) || 0);

const schema = z.object({
  shopName: z.string().trim().min(2, 'Dukaan ka naam likhein'),
  ownerName: z.string().trim().min(2, 'Malik ka naam likhein'),
  sendRate: rakam.refine((v) => v > 0, 'Bhejne ki fee likhein'),
  receiveRate: rakam.refine((v) => v > 0, 'Lene ki fee likhein'),
  balances: z.object({
    drawer: rakam,
    jazzcash: rakam,
    easypaisa: rakam,
    sadapay: rakam,
    nayapay: rakam,
    bank: rakam,
  }),
});

type FormValues = z.input<typeof schema>;
type ParsedValues = z.output<typeof schema>;

/**
 * Dukaan Setup — dukaan/malik ka naam, chuna hua bank, dono fee rates
 * aur har khate ka opening balance. Bank row dabane par neeche se
 * bank selector khulta hai; bank chunte hi poori app mein usi ka
 * logo + naam dikhne lagta hai.
 */
export default function DukaanSetupScreen() {
  const {
    accounts,
    shop,
    feeRates,
    setShop,
    setFeeRates,
    setBank,
    applyOpeningBalances,
    showToast,
  } = useAppStore();
  const bankSelectorRef = useRef<BottomSheetModal>(null);
  const bankAccount = accounts.find((a) => a.id === 'bank');

  const balanceOf = (id: AccountId) =>
    String(accounts.find((a) => a.id === id)?.balance ?? 0);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues, unknown, ParsedValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      shopName: shop.shopName,
      ownerName: shop.ownerName,
      sendRate: String(feeRates.sendPer1000),
      receiveRate: String(feeRates.receivePer1000),
      balances: {
        drawer: balanceOf('drawer'),
        jazzcash: balanceOf('jazzcash'),
        easypaisa: balanceOf('easypaisa'),
        sadapay: balanceOf('sadapay'),
        nayapay: balanceOf('nayapay'),
        bank: balanceOf('bank'),
      },
    },
  });

  const onSave = (values: ParsedValues) => {
    setShop({ shopName: values.shopName, ownerName: values.ownerName });
    setFeeRates({
      sendPer1000: values.sendRate,
      receivePer1000: values.receiveRate,
    });
    applyOpeningBalances(values.balances);
    showToast('Dukaan setup save ho gaya');
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-cream">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
        className="px-5"
        contentContainerClassName="gap-4 pb-32 pt-4"
        keyboardShouldPersistTaps="handled">
        <ScreenHeader
          title="Dukaan Setup"
          subtitle="Naam, fee rates aur opening balances"
          right={<BackButton />}
        />

        <Card>
          <Text className="mb-4 text-base font-bold text-ink">Dukaan</Text>
          <View className="gap-4">
            <Controller
              control={control}
              name="shopName"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label="Dukaan ka naam"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="Misal: Chachu Mobile Centre"
                  error={errors.shopName?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="ownerName"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label="Malik ka naam"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="Misal: Chachu"
                  error={errors.ownerName?.message}
                />
              )}
            />
          </View>
        </Card>

        <Card>
          <Text className="mb-1 text-base font-bold text-ink">Mera bank</Text>
          <Text className="mb-4 text-sm text-muted">
            Bank wala khata isi bank ka hai — Home, Khate, Hisaab aur
            Reports mein yehi logo aur naam dikhega.
          </Text>
          <Pressable
            onPress={() => bankSelectorRef.current?.present()}
            accessibilityRole="button"
            accessibilityLabel={`Bank chunein, abhi ${bankAccount?.name ?? ''} hai`}
            className="min-h-[72px] flex-row items-center gap-3 rounded-2xl border border-primary-100 bg-white px-4 py-3 active:bg-primary-50">
            <AccountIcon
              accountId="bank"
              bankSlug={bankAccount?.bankSlug}
              size={48}
            />
            <View className="flex-1">
              <Text className="text-base font-semibold text-ink">
                {bankAccount?.name}
              </Text>
              <Text className="text-sm text-muted">
                Bank badalne ke liye dabayein
              </Text>
            </View>
            <ChevronDown size={22} color={colors.muted} />
          </Pressable>
        </Card>

        <Card>
          <Text className="mb-1 text-base font-bold text-ink">Fee rates</Text>
          <Text className="mb-4 text-sm text-muted">
            Customer fee per Rs 1,000, pro-rata. Tafseel Fee Settings mein hai.
          </Text>
          <View className="gap-4">
            <Controller
              control={control}
              name="sendRate"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label="Bhejne ki fee (per 1,000)"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  keyboardType="number-pad"
                  placeholder="Misal: 20"
                  error={errors.sendRate?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="receiveRate"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label="Lene / nikalwane ki fee (per 1,000)"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  keyboardType="number-pad"
                  placeholder="Misal: 10"
                  error={errors.receiveRate?.message}
                />
              )}
            />
          </View>
        </Card>

        <Card>
          <Text className="mb-1 text-base font-bold text-ink">
            Opening balances
          </Text>
          <Text className="mb-4 text-sm text-muted">
            Har khate mein shuru mein kitna hai. Bank wala khata{' '}
            {bankAccount?.name} hai — bank upar wale card se badlein.
          </Text>
          <View className="gap-4">
            {accounts.map((account) => (
              <View key={account.id} className="flex-row items-end gap-3">
                <View className="pb-1">
                  <AccountIcon
                    accountId={account.id}
                    bankSlug={account.bankSlug}
                    size={44}
                  />
                </View>
                <View className="flex-1">
                  <Controller
                    control={control}
                    name={`balances.${account.id}`}
                    render={({ field: { value, onChange, onBlur } }) => (
                      <Input
                        label={`${account.name} (Rs)`}
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        keyboardType="number-pad"
                        placeholder="0"
                      />
                    )}
                  />
                </View>
              </View>
            ))}
          </View>
        </Card>

        <Button label="Setup save karein" fullWidth onPress={handleSubmit(onSave)} />
        </ScrollView>
      </KeyboardAvoidingView>

      <BottomSheetSelector
        ref={bankSelectorRef}
        title="Apna bank chunein"
        searchable
        searchLabel="Bank dhoondein"
        searchPlaceholder="Misal: MCB, Meezan, HBL"
        selectedValue={bankAccount?.bankSlug}
        onSelect={(slug) => {
          setBank(slug);
          bankSelectorRef.current?.dismiss();
          const chosen = BANKS.find((b) => b.slug === slug);
          showToast(`${chosen?.name ?? 'Bank'} select ho gaya`);
        }}
        options={BANKS.map((bank) => ({
          value: bank.slug,
          label: bank.name,
          icon: (
            <AccountIcon accountId="bank" bankSlug={bank.slug} size={44} />
          ),
        }))}
      />
    </SafeAreaView>
  );
}
