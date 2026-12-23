import { zodResolver } from '@hookform/resolvers/zod';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import {
  ChevronLeft,
  HandCoins,
  Receipt,
  Undo2,
  type LucideIcon,
} from 'lucide-react-native';
import { forwardRef, useCallback, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, Text, View } from 'react-native';
import { z } from 'zod';

import { Button, Input } from '@/components/shared';
import { formatRs } from '@/lib/format';
import { useAppStore, type ManualEntryKind } from '@/store/use-app-store';
import { colors } from '@/theme/colors';

interface ManualOption {
  id: ManualEntryKind;
  label: string;
  note: string;
  icon: LucideIcon;
  counterpartyLabel: string;
  counterpartyPlaceholder: string;
}

/** Design wale teen manual entry options (jin ka koi SMS/notification nahi aata). */
const OPTIONS: ManualOption[] = [
  {
    id: 'expense',
    label: 'Cash kharcha',
    note: 'Drawer se kharcha likhein',
    icon: Receipt,
    counterpartyLabel: 'Kharcha kis cheez ka?',
    counterpartyPlaceholder: 'Misal: Bijli ka bill',
  },
  {
    id: 'udhaar-diya',
    label: 'Udhaar diya',
    note: 'Kisi ko udhaar diya',
    icon: HandCoins,
    counterpartyLabel: 'Kis ko diya? (naam / number)',
    counterpartyPlaceholder: 'Misal: Ahmed ya 0300-XXXXXXX',
  },
  {
    id: 'udhaar-wapas',
    label: 'Udhaar wapas mila',
    note: 'Udhaar wapas aa gaya',
    icon: Undo2,
    counterpartyLabel: 'Kis ne wapas diya? (naam / number)',
    counterpartyPlaceholder: 'Misal: Ahmed ya 0300-XXXXXXX',
  },
];

const schema = z.object({
  amount: z
    .string()
    .transform((v) => Number(v.replace(/[^0-9]/g, '')))
    .refine((v) => v > 0, 'Rakam likhein, misal 1500'),
  counterparty: z.string().trim().min(2, 'Naam ya number likhein'),
  note: z.string().trim().optional(),
});

type FormValues = z.input<typeof schema>;
type ParsedValues = z.output<typeof schema>;

/**
 * Center plus dabane par khulne wali sheet.
 * Pehle teen options, phir asal form (React Hook Form + Zod).
 * Save par entry Hisaab list mein aa jati hai aur toast dikhta hai.
 * Ref se present() call karein: sheetRef.current?.present()
 */
export const ManualEntrySheet = forwardRef<BottomSheetModal>(
  function ManualEntrySheet(_props, ref) {
    const [chosen, setChosen] = useState<ManualOption | null>(null);
    const scrollRef = useRef<React.ElementRef<typeof BottomSheetScrollView>>(null);
    // Focused field keyboard ke upar rakho: field ki takreebi jagah
    // tak scroll karo (device test mein Rakam field keyboard ke
    // peeche chhup gaya tha).
    const scrollToField = (y: number) => {
      setTimeout(() => scrollRef.current?.scrollTo({ y, animated: true }), 250);
    };
    const addManualEntry = useAppStore((s) => s.addManualEntry);
    const showToast = useAppStore((s) => s.showToast);

    const {
      control,
      handleSubmit,
      reset,
      formState: { errors },
    } = useForm<FormValues, unknown, ParsedValues>({
      resolver: zodResolver(schema),
      defaultValues: { amount: '', counterparty: '', note: '' },
    });

    const renderBackdrop = useCallback(
      (props: BottomSheetBackdropProps) => (
        <BottomSheetBackdrop
          {...props}
          appearsOnIndex={0}
          disappearsOnIndex={-1}
        />
      ),
      [],
    );

    const closeSheet = () => {
      (ref as React.RefObject<BottomSheetModal | null>)?.current?.dismiss();
    };

    const onSave = (values: ParsedValues) => {
      if (!chosen) return;
      addManualEntry({
        kind: chosen.id,
        amount: values.amount,
        counterparty: values.counterparty,
        note: values.note || undefined,
      });
      showToast(`${chosen.label}: ${formatRs(values.amount)} Hisaab mein likh diya`);
      reset();
      setChosen(null);
      closeSheet();
    };

    return (
      <BottomSheetModal
        ref={ref}
        snapPoints={['92%']}
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: colors.cream }}
        keyboardBehavior="extend"
        keyboardBlurBehavior="restore"
        enableBlurKeyboardOnGesture
        android_keyboardInputMode="adjustResize"
        onDismiss={() => {
          setChosen(null);
          reset();
        }}>
        <BottomSheetScrollView
          ref={scrollRef}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: 320,
            paddingTop: 8,
          }}
          keyboardShouldPersistTaps="handled">
          {chosen === null ? (
            <>
              <Text className="text-lg font-bold text-ink">Manual entry</Text>
              <Text className="mb-4 mt-0.5 text-sm text-muted">
                Jo hisaab SMS se nahi aata, wo yahan likhein
              </Text>
              <View className="gap-2">
                {OPTIONS.map((option) => {
                  const Icon = option.icon;
                  return (
                    <Pressable
                      key={option.id}
                      onPress={() => setChosen(option)}
                      accessibilityRole="button"
                      accessibilityLabel={option.label}
                      className="min-h-[64px] flex-row items-center gap-3 rounded-2xl bg-white px-4 py-3.5 active:bg-primary-50">
                      <View className="h-11 w-11 items-center justify-center rounded-full bg-accent-50">
                        <Icon size={22} color={colors.primary} />
                      </View>
                      <View className="flex-1">
                        <Text className="text-base font-semibold text-ink">
                          {option.label}
                        </Text>
                        <Text className="text-sm text-muted">{option.note}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : (
            <>
              <View className="mb-4 flex-row items-center gap-2">
                <Pressable
                  onPress={() => setChosen(null)}
                  accessibilityRole="button"
                  accessibilityLabel="Options par wapas"
                  className="h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm active:bg-primary-50">
                  <ChevronLeft size={22} color={colors.primary} />
                </Pressable>
                <View>
                  <Text className="text-lg font-bold text-ink">
                    {chosen.label}
                  </Text>
                  <Text className="text-sm text-muted">{chosen.note}</Text>
                </View>
              </View>

              <View className="gap-4">
                <Controller
                  control={control}
                  name="amount"
                  render={({ field: { value, onChange, onBlur } }) => (
                    <Input
                      inBottomSheet
                      label="Rakam (Rs)"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      onFocus={() => scrollToField(0)}
                      keyboardType="number-pad"
                      placeholder="Misal: 1500"
                      error={errors.amount?.message}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="counterparty"
                  render={({ field: { value, onChange, onBlur } }) => (
                    <Input
                      inBottomSheet
                      onFocus={() => scrollToField(110)}
                      label={chosen.counterpartyLabel}
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      placeholder={chosen.counterpartyPlaceholder}
                      error={errors.counterparty?.message}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="note"
                  render={({ field: { value, onChange, onBlur } }) => (
                    <Input
                      inBottomSheet
                      onFocus={() => scrollToField(220)}
                      label="Note (agar ho to)"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      placeholder="Misal: kal wapas karega"
                      error={errors.note?.message}
                    />
                  )}
                />
                <Button
                  label="Save karein"
                  fullWidth
                  onPress={handleSubmit(onSave)}
                />
              </View>
            </>
          )}
        </BottomSheetScrollView>
      </BottomSheetModal>
    );
  },
);
