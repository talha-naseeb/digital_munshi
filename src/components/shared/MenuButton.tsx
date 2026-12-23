import { useRouter } from 'expo-router';
import { Menu } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { colors } from '@/theme/colors';

/**
 * Top header wala menu button — Menu bottom bar mein nahi hai,
 * sirf yahan se khulta hai (Talha ka final faisla 2026-12-23).
 */
export function MenuButton() {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.navigate('/menu')}
      accessibilityRole="button"
      accessibilityLabel="Menu kholein"
      className="h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm active:bg-primary-50">
      <Menu size={22} color={colors.primary} />
    </Pressable>
  );
}
