import { HandCoins } from 'lucide-react-native';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton, Button, Card, ScreenHeader } from '@/components/shared';
import { formatRs } from '@/lib/format';
import { useAppStore } from '@/store/use-app-store';
import { colors } from '@/theme/colors';

/**
 * Udhaar list — kis ka kitna baqi hai.
 * "Wapas mil gaya" dabane par drawer badhta hai aur Hisaab mein entry aa jati hai.
 */
export default function UdhaarScreen() {
  const { udhaar, settleUdhaar, showToast } = useAppStore();
  const total = udhaar.reduce((sum, u) => sum + u.amount, 0);

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-cream">
      <ScrollView className="px-5" contentContainerClassName="gap-4 pb-32 pt-4">
        <ScreenHeader
          title="Udhaar list"
          subtitle="Kis ka kitna udhaar baqi hai"
          right={<BackButton />}
        />

        <View className="rounded-3xl bg-primary-700 p-6">
          <Text className="text-sm font-medium text-primary-100">
            Kul udhaar baqi
          </Text>
          <Text className="mt-1 text-4xl font-bold text-white">
            {formatRs(total)}
          </Text>
          <Text className="mt-2 text-sm text-primary-100">
            {udhaar.length} {udhaar.length === 1 ? 'bande' : 'bandon'} se lena hai
          </Text>
        </View>

        {udhaar.length > 0 ? (
          <View className="gap-3">
            {udhaar.map((entry) => (
              <Card key={entry.id}>
                <View className="flex-row items-start gap-3">
                  <View className="h-11 w-11 items-center justify-center rounded-full bg-accent-50">
                    <HandCoins size={22} color={colors.primary} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-base font-semibold text-ink">
                      {entry.name}
                    </Text>
                    <Text className="text-sm text-muted">{entry.note}</Text>
                    <Text className="mt-0.5 text-xs text-muted">
                      {entry.sinceLabel}
                    </Text>
                  </View>
                  <Text className="text-lg font-bold text-ink">
                    {formatRs(entry.amount)}
                  </Text>
                </View>
                <View className="mt-4">
                  <Button
                    label="Wapas mil gaya"
                    fullWidth
                    onPress={() => {
                      settleUdhaar(entry.id);
                      showToast(
                        `${entry.name} se ${formatRs(entry.amount)} wapas mil gaya`,
                      );
                    }}
                  />
                </View>
              </Card>
            ))}
          </View>
        ) : (
          <Card>
            <Text className="py-4 text-center text-base font-semibold text-ink">
              Koi udhaar baqi nahi hai
            </Text>
            <Text className="pb-4 text-center text-sm text-muted">
              Sab ka hisaab barabar hai. Naya udhaar plus wale button se
              likhein.
            </Text>
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
