import { Text, View } from 'react-native';

import { Button } from './Button';

interface ConfirmCardProps {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Khatarnak kaam (data saaf) — confirm button laal hota hai. */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Shared tasdeeq card — Alert.alert web par kaam nahi karta, is liye
 * confirm hamesha screen ke andar yehi card dikha kar hota hai.
 * Bara tap target, Roman Urdu, pehle samjhao phir button.
 */
export function ConfirmCard({
  title,
  message,
  confirmLabel,
  cancelLabel = 'Nahi, rehne dein',
  danger,
  onConfirm,
  onCancel,
}: ConfirmCardProps) {
  return (
    <View className="gap-3 rounded-2xl bg-accent-50 px-4 py-4">
      <View>
        <Text className="text-base font-bold text-ink">{title}</Text>
        <Text className="mt-1 text-sm leading-5 text-muted">{message}</Text>
      </View>
      <Button
        label={confirmLabel}
        variant={danger ? 'danger' : 'primary'}
        fullWidth
        onPress={onConfirm}
      />
      <Button label={cancelLabel} variant="ghost" fullWidth onPress={onCancel} />
    </View>
  );
}
