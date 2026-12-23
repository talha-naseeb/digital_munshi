import { Pressable, Text } from 'react-native';

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}

/** Chhote options ke liye chip (fee rate 10/20/30, filters waghera). */
export function Chip({ label, selected, onPress }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      className={`rounded-full px-4 py-2 ${
        selected ? 'bg-primary-600' : 'bg-primary-50 active:bg-primary-100'
      }`}>
      <Text className={`text-sm font-semibold ${selected ? 'text-white' : 'text-primary-700'}`}>
        {label}
      </Text>
    </Pressable>
  );
}
