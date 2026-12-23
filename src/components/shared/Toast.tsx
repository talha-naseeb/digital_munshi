import { CheckCircle2 } from 'lucide-react-native';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppStore } from '@/store/use-app-store';
import { colors } from '@/theme/colors';

/**
 * Floating toast — neeche bar ke upar tairta hai, screen block nahi karta.
 * Global top progress bar kabhi nahi (Talha ki pasand).
 */
export function Toast() {
  const toast = useAppStore((s) => s.toast);
  const hideToast = useAppStore((s) => s.hideToast);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(hideToast, 2600);
    return () => clearTimeout(timer);
  }, [toast, hideToast]);

  if (!toast) return null;

  return (
    <View
      pointerEvents="none"
      style={{ bottom: insets.bottom + 96 }}
      className="absolute left-5 right-5 z-50 flex-row items-center gap-2.5 rounded-2xl bg-primary-800 px-4 py-3.5 shadow-lg">
      <CheckCircle2 size={22} color={colors.accent} />
      <Text className="flex-1 text-base font-semibold text-white">
        {toast.message}
      </Text>
    </View>
  );
}
