import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { colors } from '@/theme/colors';

/**
 * In-app animated splash (Talha, 2026-12-23): app khulte hi teal screen,
 * Register/Khata logo bounce + halka page-flip feel ke saath andar aata hai,
 * neeche "Digital Munshi" aur tagline, phir ~1.8s par fade ho kar Home
 * nazar aata hai. Native splash asset ke ilawa ye overlay hai, is liye
 * Expo Go aur web par bhi dikhta hai.
 */
export function AnimatedSplash() {
  const [visible, setVisible] = useState(true);

  const logoScale = useSharedValue(0.55);
  const logoRotateY = useSharedValue(-55);
  const logoOpacity = useSharedValue(0);
  const nameOpacity = useSharedValue(0);
  const nameTranslateY = useSharedValue(16);
  const taglineOpacity = useSharedValue(0);
  const overlayOpacity = useSharedValue(1);

  useEffect(() => {
    logoOpacity.value = withTiming(1, { duration: 260 });
    logoScale.value = withSpring(1, { damping: 9, stiffness: 140, mass: 0.9 });
    logoRotateY.value = withSpring(0, { damping: 11, stiffness: 110, mass: 0.9 });
    nameOpacity.value = withDelay(320, withTiming(1, { duration: 380 }));
    nameTranslateY.value = withDelay(
      320,
      withTiming(0, { duration: 380, easing: Easing.out(Easing.cubic) }),
    );
    taglineOpacity.value = withDelay(520, withTiming(1, { duration: 380 }));
    overlayOpacity.value = withDelay(
      1650,
      withTiming(0, { duration: 450, easing: Easing.inOut(Easing.cubic) }),
    );

    const timer = setTimeout(() => setVisible(false), 2150);
    return () => clearTimeout(timer);
  }, [
    logoOpacity,
    logoRotateY,
    logoScale,
    nameOpacity,
    nameTranslateY,
    overlayOpacity,
    taglineOpacity,
  ]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));
  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [
      { perspective: 700 },
      { rotateY: `${logoRotateY.value}deg` },
      { scale: logoScale.value },
    ],
  }));
  const nameStyle = useAnimatedStyle(() => ({
    opacity: nameOpacity.value,
    transform: [{ translateY: nameTranslateY.value }],
  }));
  const taglineStyle = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
  }));

  if (!visible) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.overlay, overlayStyle]}>
      <View style={styles.center}>
        <Animated.View style={logoStyle}>
          <Image
            source={require('../../../assets/splash-icon.png')}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="Digital Munshi logo"
          />
        </Animated.View>
        <Animated.Text style={[styles.name, nameStyle]}>
          Digital Munshi
        </Animated.Text>
        <Animated.Text style={[styles.tagline, taglineStyle]}>
          Roz ka hisaab, bina register
        </Animated.Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    backgroundColor: '#0F766E',
    zIndex: 100,
    elevation: 100,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  logo: {
    width: 168,
    height: 168,
  },
  name: {
    marginTop: 22,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: 0.3,
    color: colors.white,
    textAlign: 'center',
  },
  tagline: {
    marginTop: 8,
    fontSize: 16,
    fontWeight: '600',
    color: '#fde68a',
    textAlign: 'center',
  },
});
