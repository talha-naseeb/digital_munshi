import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { Tabs } from 'expo-router';
import { useRef } from 'react';

import { Toast } from '@/components/shared';
import { ManualEntrySheet } from '@/features/navigation/ManualEntrySheet';
import { NotchedTabBar } from '@/features/navigation/NotchedTabBar';

/**
 * Bottom bar FINAL hai (2026-12-23): Shiftly-style notched bar,
 * Home/Hisaab | center plus | Khate/Din Band.
 * Menu bottom par nahi — top header button se khulta hai, is liye
 * menu wali screens href: null hain (bar mein nazar nahi aati,
 * aur un par koi tab selected nahi dikhta).
 */
export default function TabsLayout() {
  const manualEntryRef = useRef<BottomSheetModal>(null);

  return (
    <>
      <Tabs
        backBehavior="history"
        tabBar={(props) => (
          <NotchedTabBar
            state={props.state}
            emitter={props.emitter}
            navigateToTab={props.navigateToTab}
            onPlusPress={() => manualEntryRef.current?.present()}
          />
        )}
        screenOptions={{
          headerShown: false,
          animation: 'shift',
        }}>
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="hisaab" options={{ title: 'Hisaab' }} />
        <Tabs.Screen name="khate" options={{ title: 'Khate' }} />
        <Tabs.Screen name="din-band" options={{ title: 'Din Band' }} />
        <Tabs.Screen name="menu" options={{ href: null, title: 'Menu' }} />
        <Tabs.Screen name="reports" options={{ href: null, title: 'Reports' }} />
        <Tabs.Screen name="udhaar" options={{ href: null, title: 'Udhaar' }} />
        <Tabs.Screen
          name="fee-settings"
          options={{ href: null, title: 'Fee Settings' }}
        />
        <Tabs.Screen
          name="dukaan-setup"
          options={{ href: null, title: 'Dukaan Setup' }}
        />
        <Tabs.Screen name="settings" options={{ href: null, title: 'Settings' }} />
      </Tabs>

      <ManualEntrySheet ref={manualEntryRef} />
      <Toast />
    </>
  );
}
