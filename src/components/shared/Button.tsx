import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';

import { colors } from '@/theme/colors';

type Variant = 'primary' | 'accent' | 'ghost' | 'danger';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  fullWidth?: boolean;
  disabled?: boolean;
  /** Label se pehle wala icon (misal Download, Eye). */
  icon?: ReactNode;
  /** Kaam chal raha hai — spinner dikhao, button band rakho. */
  loading?: boolean;
}

const containerClass: Record<Variant, string> = {
  primary: 'bg-primary-600 active:bg-primary-700',
  accent: 'bg-accent-500 active:bg-accent-600',
  ghost: 'bg-primary-50 active:bg-primary-100',
  danger: 'bg-red-600 active:bg-red-700',
};

const labelClass: Record<Variant, string> = {
  primary: 'text-white',
  accent: 'text-ink',
  ghost: 'text-primary-700',
  danger: 'text-white',
};

const spinnerColor: Record<Variant, string> = {
  primary: colors.white,
  accent: colors.ink,
  ghost: colors.primary,
  danger: colors.white,
};

/** Shared button — har screen yehi use karegi, nayi file nahi bane gi. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  fullWidth,
  disabled,
  icon,
  loading,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      className={`min-h-[52px] flex-row items-center justify-center gap-2 rounded-2xl px-4 py-3.5 ${containerClass[variant]} ${
        fullWidth ? 'w-full' : ''
      } ${isDisabled ? 'opacity-60' : ''}`}>
      {loading ? (
        <ActivityIndicator size="small" color={spinnerColor[variant]} />
      ) : (
        icon
      )}
      <Text className={`text-center text-[15px] font-semibold ${labelClass[variant]}`}>
        {label}
      </Text>
    </Pressable>
  );
}
