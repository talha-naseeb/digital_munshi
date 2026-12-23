import { requireNativeModule } from 'expo-modules-core';

import type { DigitalMunshiDetectNativeModule } from '../../../src/features/detect/native-bridge';

/**
 * SCAFFOLD — native module ka JS darwaza. Ye file app mein abhi kahin
 * import nahi hoti (web/Expo Go par koi asar nahi). Device stage par
 * dev build mein _layout se startAutoDetect ke saath juregi
 * (docs/auto-detect.md dekhein).
 */
const DigitalMunshiDetect =
  requireNativeModule<DigitalMunshiDetectNativeModule>('DigitalMunshiDetect');

export default DigitalMunshiDetect;
