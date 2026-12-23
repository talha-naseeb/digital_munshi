import { useState } from 'react';
import { Image, Text, View, type ImageSourcePropType } from 'react-native';

import { bankBySlug, type BankSlug } from '@/lib/banks';
import type { AccountId } from '@/lib/types';
import { accountBrandColors } from '@/theme/colors';

const initial: Record<AccountId, string> = {
  jazzcash: 'J',
  easypaisa: 'E',
  sadapay: 'S',
  nayapay: 'N',
  drawer: 'D',
  bank: 'B',
};

/**
 * Asal official logos (app sirf private use ke liye hai).
 * Drawer aur Bank ke liye brand-rang initial tile hi rehta hai.
 */
const accountLogos: Partial<Record<AccountId, ImageSourcePropType>> = {
  jazzcash: require('../../../assets/accounts/jazzcash.png'),
  easypaisa: require('../../../assets/accounts/easypaisa.png'),
  sadapay: require('../../../assets/accounts/sadapay.png'),
  nayapay: require('../../../assets/accounts/nayapay.png'),
};

interface AccountIconProps {
  accountId: AccountId;
  /** Bank account ho to konsa bank — usi ka logo dikhega (src/lib/banks.ts). */
  bankSlug?: BankSlug;
  size?: number;
}

/**
 * Account tile: official logo safed tile par, warna brand rang par
 * pehla harf. Logo load fail ho jaye to initial fallback dikhta hai.
 */
export function AccountIcon({ accountId, bankSlug, size = 44 }: AccountIconProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const bank = bankSlug ? bankBySlug[bankSlug] : undefined;
  const logo = bank ? bank.logo : accountLogos[accountId];
  const fallbackInitial = bank ? bank.name.charAt(0) : initial[accountId];
  const fallbackColor = bank ? bank.brandColor : accountBrandColors[accountId];
  const borderRadius = size * 0.32;

  if (logo && !logoFailed) {
    return (
      <View
        style={{ width: size, height: size, borderRadius }}
        className="items-center justify-center overflow-hidden bg-white">
        <Image
          source={logo}
          style={{ width: size, height: size }}
          resizeMode="contain"
          onError={() => setLogoFailed(true)}
          accessibilityLabel={`${bank ? bank.name : accountId} logo`}
        />
      </View>
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius,
        backgroundColor: fallbackColor,
      }}
      className="items-center justify-center">
      <Text style={{ fontSize: size * 0.42 }} className="font-bold text-white">
        {fallbackInitial}
      </Text>
    </View>
  );
}
