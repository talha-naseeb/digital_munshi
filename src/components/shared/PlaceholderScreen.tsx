import { useRouter } from 'expo-router';
import { ChevronLeft, type LucideIcon } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '@/theme/colors';
import { MenuButton } from './MenuButton';
import { ScreenHeader } from './ScreenHeader';

interface PlaceholderScreenProps {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  message: string;
  /** Menu se khuli screen ho to wapas jaane ka button. */
  showBack?: boolean;
  /** Tab screen ho to top par menu button. */
  showMenu?: boolean;
}

/**
 * Agle step mein banne wali screens ke liye saaf placeholder.
 * Asal screen aane par ye component us screen se badal jayega.
 */
export function PlaceholderScreen({
  title,
  subtitle,
  icon: Icon,
  message,
  showBack,
  showMenu,
}: PlaceholderScreenProps) {
  const router = useRouter();

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-cream">
      <View className="flex-1 gap-4 px-5 pt-4">
        <ScreenHeader
          title={title}
          subtitle={subtitle}
          right={
            showBack ? (
              <Pressable
                onPress={() => router.back()}
                accessibilityRole="button"
                accessibilityLabel="Wapas jayein"
                className="h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm active:bg-primary-50">
                <ChevronLeft size={22} color={colors.primary} />
              </Pressable>
            ) : showMenu ? (
              <MenuButton />
            ) : undefined
          }
        />
        <View className="flex-1 items-center justify-center gap-3 px-6 pb-16">
          <View className="h-20 w-20 items-center justify-center rounded-full bg-primary-50">
            <Icon size={36} color="#0f766e" />
          </View>
          <Text className="text-center text-lg font-bold text-ink">
            Jald aa raha hai
          </Text>
          <Text className="text-center text-sm leading-5 text-muted">
            {message}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
