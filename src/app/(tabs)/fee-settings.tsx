import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton, Button, Card, Chip, Input, ScreenHeader } from '@/components/shared';
import { calcCustomerFee, formatRs } from '@/lib/format';
import { useAppStore } from '@/store/use-app-store';

const RATE_CHIPS = [10, 20, 30];

interface RateEditorProps {
  title: string;
  note: string;
  rate: number;
  onChange: (rate: number) => void;
}

/**
 * Ek fee rate ka editor — chips ya apni marzi ka rate,
 * saath pro-rata misaal live dikhti hai.
 */
function RateEditor({ title, note, rate, onChange }: RateEditorProps) {
  const [customText, setCustomText] = useState(
    RATE_CHIPS.includes(rate) ? '' : String(rate),
  );

  return (
    <Card>
      <Text className="text-base font-bold text-ink">{title}</Text>
      <Text className="mb-4 mt-0.5 text-sm text-muted">{note}</Text>

      <View className="mb-4 flex-row gap-2">
        {RATE_CHIPS.map((chip) => (
          <Chip
            key={chip}
            label={`Rs ${chip}`}
            selected={rate === chip}
            onPress={() => {
              onChange(chip);
              setCustomText('');
            }}
          />
        ))}
      </View>

      <Input
        label="Ya apna rate likhein (per Rs 1,000)"
        value={customText}
        onChangeText={(v) => {
          const cleaned = v.replace(/[^0-9]/g, '');
          setCustomText(cleaned);
          const parsed = Number(cleaned);
          if (parsed > 0) onChange(parsed);
        }}
        keyboardType="number-pad"
        placeholder="Misal: 15"
      />

      <View className="mt-4 rounded-2xl bg-accent-50 px-4 py-3">
        <Text className="mb-1 text-sm font-semibold text-ink">
          Rate Rs {rate} per 1,000 ho to fee:
        </Text>
        {[1500, 2000, 10000].map((amount) => (
          <View
            key={amount}
            className="flex-row items-center justify-between py-0.5">
            <Text className="text-sm text-muted">{formatRs(amount)} par</Text>
            <Text className="text-sm font-bold text-ink">
              fee {formatRs(calcCustomerFee(amount, rate))}
            </Text>
          </View>
        ))}
        <Text className="mt-1 text-xs text-muted">
          Fee pro-rata hai — aadhi rakam par aadhi fee.
        </Text>
      </View>
    </Card>
  );
}

/**
 * Fee Settings — bhejne aur lene ki alag alag fee per Rs 1,000.
 * Rate badalne se purani entries ki fee nahi badalti, sirf nayi entries par laagu hota hai.
 */
export default function FeeSettingsScreen() {
  const { feeRates, setFeeRates, showToast } = useAppStore();
  const [sendRate, setSendRate] = useState(feeRates.sendPer1000);
  const [receiveRate, setReceiveRate] = useState(feeRates.receivePer1000);

  const save = () => {
    setFeeRates({ sendPer1000: sendRate, receivePer1000: receiveRate });
    showToast(
      `Fee rates save ho gaye — bhejne Rs ${sendRate}, lene Rs ${receiveRate} per 1,000`,
    );
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-cream">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView className="px-5" contentContainerClassName="gap-4 pb-32 pt-4">
        <ScreenHeader
          title="Fee Settings"
          subtitle="Customer se fee per Rs 1,000"
          right={<BackButton />}
        />

        <RateEditor
          title="Paisay bhejne ki fee"
          note="Jab customer paisay bhejwaye"
          rate={sendRate}
          onChange={setSendRate}
        />
        <RateEditor
          title="Paisay lene / nikalwane ki fee"
          note="Jab customer paisay nikalwaye ya wasool kare"
          rate={receiveRate}
          onChange={setReceiveRate}
        />

        <Text className="rounded-3xl bg-white px-4 py-3.5 text-sm leading-5 text-muted">
          Naya rate sirf nayi entries par laagu hoga. Purani entries ki fee
          waisi hi rahegi jaisi us waqt lagi thi. Company deduction is fee se
          alag line hai, wo SMS se aati hai.
        </Text>

        <Button label="Fee rates save karein" fullWidth onPress={save} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
