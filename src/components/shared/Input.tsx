import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { Text, TextInput, View, type TextInputProps } from 'react-native';

interface InputProps extends TextInputProps {
  label: string;
  error?: string;
  /**
   * Bottom sheet ke andar ho to true karein: BottomSheetTextInput use hoga
   * taake keyboard khulte hi sheet khud upar uth jaye aur band hone par
   * wapas neeche aa jaye (plain TextInput se sheet keyboard ko track nahi karti).
   */
  inBottomSheet?: boolean;
}

/**
 * Shared form input. react-hook-form ke saath Controller se use hoga,
 * validation zod schema se aayegi aur error yahan nazar aayega.
 */
export function Input({ label, error, inBottomSheet, ...props }: InputProps) {
  const Field = inBottomSheet ? BottomSheetTextInput : TextInput;
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-ink">{label}</Text>
      <Field
        placeholderTextColor="#94a39d"
        className={`rounded-2xl border bg-white px-4 py-3.5 text-base text-ink ${
          error ? 'border-red-400' : 'border-primary-100'
        }`}
        {...props}
      />
      {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
    </View>
  );
}
