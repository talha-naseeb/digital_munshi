import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { colors } from '@/theme/colors';

/** Menu se khuli screens ke liye wapas wala button — shared hai. */
export function BackButton() {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.back()}
      accessibilityRole="button"
      accessibilityLabel="Wapas jayein"
      className="h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm active:bg-primary-50">
      <ChevronLeft size={22} color={colors.primary} />
    </Pressable>
  );
}
