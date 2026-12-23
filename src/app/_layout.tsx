import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AnimatedSplash } from '@/components/shared/AnimatedSplash';
import {
  ensureEntryChannel,
  listenEntryNotificationResponses,
  setupEntryNotifications,
} from '@/features/detect/notifications';
import { useAppStore } from '@/store/use-app-store';
import { colors } from '@/theme/colors';

import '../global.css';

export default function RootLayout() {
  const hydrated = useAppStore((s) => s.hydrated);
  const hydrate = useAppStore((s) => s.hydrate);

  // Saved hisaab (SQLite) load karo. Animated splash is ke upar apni
  // raftaar se chalta hai — load aam tor par splash ke andar hi ho
  // jata hai. Screen tab tak interactive nahi hoti jab tak data na
  // aa jaye, taake koi entry purani/sample haalat par na likh de.
  // Koi global top loader nahi — sirf ye inline note, woh bhi sirf
  // tab jab load splash se zyada le le.
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Entry-save notification ke button ("Cash mil gaya/de diya",
  // "Udhaar") shade se hi kaam karein — app khole baghair. Web par
  // no-op hai; asal asar device build mein hoga.
  // Auto-detect (SMS + notification listener) — sirf Android asal
  // build mein. Web/Expo Go par native module hai hi nahi, is liye
  // dynamic require aur try/catch: wahan khamoshi se band.
  useEffect(() => {
    if (!hydrated || Platform.OS !== 'android') return;
    let stop: (() => void) | undefined;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { getNativeDetectModule, startAutoDetect } =
        require('@/features/detect/native-bridge');
      const nativeModule = getNativeDetectModule();
      if (!nativeModule) return;
      stop = startAutoDetect(nativeModule, (input: never) =>
        useAppStore.getState().ingestDetected(input),
      );
    } catch {
      // Native module na mile (Expo Go) — manual/test-box raasta chalta hai.
    }
    return () => stop?.();
  }, [hydrated]);

  useEffect(() => {
    setupEntryNotifications();
    // Sound wala channel pehle se bana lo taake native SMS path ki
    // pehli entry par bhi notification sound ke saath jaye.
    void ensureEntryChannel().catch(() => {});
    return listenEntryNotificationResponses({
      confirmPending: (id) => useAppStore.getState().confirmPending(id),
      markPendingUdhaar: (id) =>
        useAppStore.getState().markPendingUdhaar(id),
    });
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <BottomSheetModalProvider>
          <StatusBar style="dark" />
          {hydrated ? (
            <Stack screenOptions={{ headerShown: false }} />
          ) : (
            <View className="flex-1 items-center justify-center gap-3 bg-cream px-8">
              <ActivityIndicator size="small" color={colors.primary} />
              <Text className="text-center text-base font-medium text-muted">
                Hisaab load ho raha hai…
              </Text>
            </View>
          )}
          <AnimatedSplash />
        </BottomSheetModalProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
