import { useRouter, type Href } from 'expo-router';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  HandCoins,
  Percent,
  Settings,
  Store,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/shared';
import { colors } from '@/theme/colors';

interface MenuItem {
  label: string;
  note: string;
  href: Href;
  icon: LucideIcon;
}

/** Menu sirf top header button se khulta hai — bottom bar mein nahi hai. */
const MENU_ITEMS: MenuItem[] = [
  {
    label: 'Reports',
    note: 'Hafta aur mahina ka munafa',
    href: '/reports',
    icon: BarChart3,
  },
  {
    label: 'Udhaar list',
    note: 'Kis ka kitna udhaar baqi hai',
    href: '/udhaar',
    icon: HandCoins,
  },
  {
    label: 'Fee Settings',
    note: 'Bhejne aur lene ki fee per 1,000',
    href: '/fee-settings',
    icon: Percent,
  },
  {
    label: 'Dukaan Setup',
    note: 'Dukaan ka naam aur opening balances',
    href: '/dukaan-setup',
    icon: Store,
  },
  {
    label: 'Settings',
    note: 'Auto detect, backup aur din band ka waqt',
    href: '/settings',
    icon: Settings,
  },
];

export default function MenuScreen() {
  const router = useRouter();

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-cream">
      <ScrollView className="px-5" contentContainerClassName="gap-4 pb-32 pt-4">
        <ScreenHeader
          title="Menu"
          subtitle="Reports, udhaar aur settings"
          right={
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Wapas jayein"
              className="h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm active:bg-primary-50">
              <ChevronLeft size={22} color={colors.primary} />
            </Pressable>
          }
        />

        <View className="gap-2.5">
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Pressable
                key={item.label}
                onPress={() => router.navigate(item.href)}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                className="min-h-[68px] flex-row items-center gap-3 rounded-3xl bg-white px-4 py-3.5 shadow-sm active:bg-primary-50">
                <View className="h-11 w-11 items-center justify-center rounded-full bg-primary-50">
                  <Icon size={22} color={colors.primary} />
                </View>
                <View className="flex-1">
                  <Text className="text-base font-semibold text-ink">
                    {item.label}
                  </Text>
                  <Text className="text-sm text-muted">{item.note}</Text>
                </View>
                <ChevronRight size={20} color={colors.muted} />
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
