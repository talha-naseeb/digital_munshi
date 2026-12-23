import {
  BottomSheetBackdrop,
  BottomSheetFlatList,
  BottomSheetModal,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { Check } from 'lucide-react-native';
import {
  forwardRef,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Keyboard, Pressable, Text, View } from 'react-native';

import { colors } from '@/theme/colors';

import { Input } from './Input';

export interface SelectorOption<T extends string> {
  value: T;
  label: string;
  note?: string;
  /** Left side icon (misal AccountIcon). */
  icon?: ReactNode;
}

interface BottomSheetSelectorProps<T extends string> {
  title: string;
  options: SelectorOption<T>[];
  selectedValue?: T;
  onSelect: (value: T) => void;
  /**
   * Lambi list (misal 21 banks) ke liye: upar search field
   * (BottomSheetTextInput, taake keyboard ke saath sheet sahi uthay)
   * aur scroll hone wali list. Choti list par band rakhein.
   */
  searchable?: boolean;
  searchLabel?: string;
  searchPlaceholder?: string;
}

/**
 * Neeche se khulne wala selector — native dropdown ki jagah.
 * Ref se present() call karein: selectorRef.current?.present()
 * Selected option par amber tick aata hai.
 */
function BottomSheetSelectorInner<T extends string>(
  {
    title,
    options,
    selectedValue,
    onSelect,
    searchable = false,
    searchLabel = 'Dhoondein',
    searchPlaceholder = 'Naam likhein',
  }: BottomSheetSelectorProps<T>,
  ref: React.Ref<BottomSheetModal>,
) {
  const [query, setQuery] = useState('');

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />
    ),
    [],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(q) ||
        (option.note?.toLowerCase().includes(q) ?? false),
    );
  }, [options, query]);

  const renderOption = (option: SelectorOption<T>) => {
    const selected = option.value === selectedValue;
    return (
      <Pressable
        key={option.value}
        onPress={() => {
          // Search field focused ho to pehle keyboard band karo,
          // warna sheet band hote waqt focus ka error aata hai.
          if (searchable) Keyboard.dismiss();
          onSelect(option.value);
        }}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={option.label}
        className={`min-h-[64px] flex-row items-center gap-3 rounded-2xl px-4 py-3.5 ${
          selected ? 'bg-primary-50' : 'bg-white active:bg-primary-50'
        }`}>
        {option.icon}
        <View className="flex-1">
          <Text className="text-base font-semibold text-ink">{option.label}</Text>
          {option.note ? (
            <Text className="text-sm text-muted">{option.note}</Text>
          ) : null}
        </View>
        {selected ? <Check size={24} color={colors.accent} /> : null}
      </Pressable>
    );
  };

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={[searchable ? '85%' : '55%']}
      backdropComponent={renderBackdrop}
      keyboardBehavior={searchable ? 'interactive' : undefined}
      android_keyboardInputMode={searchable ? 'adjustResize' : undefined}
      onChange={(index) => {
        // Sheet band ho to search saaf — agli dafa poori list dikhe.
        if (index === -1) setQuery('');
      }}
      backgroundStyle={{ backgroundColor: colors.cream }}>
      {searchable ? (
        <>
        <BottomSheetView
          style={{ paddingHorizontal: 20, paddingTop: 8 }}>
          <Text className="mb-4 text-lg font-bold text-ink">{title}</Text>
          <Input
            inBottomSheet
            label={searchLabel}
            value={query}
            onChangeText={setQuery}
            placeholder={searchPlaceholder}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            // BottomSheetTextInput par className har jagah nahi lagta,
            // is liye search field ki style yahan wazeh di hai.
            style={{
              backgroundColor: colors.white,
              borderWidth: 1,
              borderColor: '#d7ece5',
              borderRadius: 16,
              paddingHorizontal: 16,
              paddingVertical: 14,
              fontSize: 16,
              color: colors.ink,
            }}
          />
        </BottomSheetView>
          <BottomSheetFlatList
            data={filtered}
            keyExtractor={(option) => option.value}
            renderItem={({ item }) => renderOption(item)}
            style={{ flex: 1 }}
            contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32 }}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text className="rounded-2xl bg-white px-4 py-6 text-center text-sm text-muted">
                Is naam ka koi option nahi mila.
              </Text>
            }
          />
        </>
      ) : (
        <BottomSheetView
          style={{ paddingHorizontal: 20, paddingBottom: 32, paddingTop: 8 }}>
          <Text className="mb-4 text-lg font-bold text-ink">{title}</Text>
          <View className="gap-2">{options.map(renderOption)}</View>
        </BottomSheetView>
      )}
    </BottomSheetModal>
  );
}

export const BottomSheetSelector = forwardRef(BottomSheetSelectorInner) as <
  T extends string,
>(
  props: BottomSheetSelectorProps<T> & { ref?: React.Ref<BottomSheetModal> },
) => React.ReactElement;
