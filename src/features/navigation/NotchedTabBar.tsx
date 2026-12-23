import {
  Home,
  MoonStar,
  Plus,
  ReceiptText,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { colors } from '@/theme/colors';

/**
 * FINAL bottom bar (Talha approved 2026-12-23) — Shiftly-style notched bar:
 * safed bar bottom se flush, upar ke konay gol, center mein smooth Bezier
 * cradle dip, teal plus gola cradle mein aadha upar nikla hua.
 * Tabs: Home, Hisaab | plus | Khate, Din Band. Menu bottom par NAHI hai,
 * wo top header button se khulta hai.
 * Selected tab: icon + naam amber/yellow, naam bold, neeche choti rounded
 * amber line jo tap par slide kar ke agle tab ke neeche jati hai.
 * Koi circle/pill background nahi.
 */

const BAR_HEIGHT = 66;
const CRADLE_HALF_WIDTH = 58;
const CRADLE_DEPTH = 36;
const CORNER_RADIUS = 16;
const PLUS_SIZE = 56;
/** Plus gola bar ke upar kitna nikla hoga. */
const PLUS_RISE = 28;
const INDICATOR_WIDTH = 28;
const UNSELECTED = '#98a29d';

interface TabConfig {
  routeName: string;
  label: string;
  icon: LucideIcon;
}

/** Left do, right do — darmiyan wali jagah plus ki hai. */
const LEFT_TABS: TabConfig[] = [
  { routeName: 'index', label: 'Home', icon: Home },
  { routeName: 'hisaab', label: 'Hisaab', icon: ReceiptText },
];
const RIGHT_TABS: TabConfig[] = [
  { routeName: 'khate', label: 'Khate', icon: Wallet },
  { routeName: 'din-band', label: 'Din Band', icon: MoonStar },
];
const ALL_TABS = [...LEFT_TABS, ...RIGHT_TABS];
/** 5 slots: 0,1 tabs — 2 plus — 3,4 tabs. */
const SLOT_OF_TAB = [0, 1, 3, 4];

interface TabBarRoute {
  key: string;
  name: string;
}

export interface NotchedTabBarProps {
  state: { index: number; routes: TabBarRoute[] };
  emitter: {
    emit: (event: {
      type: 'tabPress';
      target: string;
      canPreventDefault: true;
    }) => { defaultPrevented: boolean };
  };
  navigateToTab: (routeKey: string) => void;
  onPlusPress: () => void;
}

/**
 * Shiftly ke bottomNavGeometry wala tareeqa: top contour par smooth
 * S-curve Bezier dip, fill path screen ke bilkul bottom tak flush.
 */
function buildCradlePaths(width: number, totalHeight: number) {
  const centerX = width / 2;
  const R = CORNER_RADIUS;
  const startX = centerX - CRADLE_HALF_WIDTH;
  const endX = centerX + CRADLE_HALF_WIDTH;
  const cp1X = centerX - CRADLE_HALF_WIDTH * 0.48;
  const cp2X = centerX - CRADLE_HALF_WIDTH * 0.36;
  const cp3X = centerX + CRADLE_HALF_WIDTH * 0.36;
  const cp4X = centerX + CRADLE_HALF_WIDTH * 0.48;

  const topContour = [
    `M 0,${R}`,
    `Q 0,0 ${R},0`,
    `L ${startX},0`,
    `C ${cp1X},0 ${cp2X},${CRADLE_DEPTH} ${centerX},${CRADLE_DEPTH}`,
    `C ${cp3X},${CRADLE_DEPTH} ${cp4X},0 ${endX},0`,
    `L ${width - R},0`,
    `Q ${width},0 ${width},${R}`,
  ].join(' ');

  return {
    fillPath: `${topContour} L ${width},${totalHeight} L 0,${totalHeight} Z`,
    topStrokePath: topContour,
  };
}

export function NotchedTabBar({
  state,
  emitter,
  navigateToTab,
  onPlusPress,
}: NotchedTabBarProps) {
  const insets = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(390);

  const totalHeight = BAR_HEIGHT + insets.bottom;
  const paths = buildCradlePaths(barWidth, totalHeight);

  const activeRouteName = state.routes[state.index]?.name;
  const activeTabIndex = ALL_TABS.findIndex(
    (tab) => tab.routeName === activeRouteName,
  );
  const hasActiveTab = activeTabIndex >= 0;

  const indicatorX = useSharedValue(0);
  const indicatorOpacity = useSharedValue(0);

  useEffect(() => {
    if (hasActiveTab) {
      const slot = SLOT_OF_TAB[activeTabIndex];
      const centerX = ((slot + 0.5) * barWidth) / 5;
      indicatorX.value = withTiming(centerX - INDICATOR_WIDTH / 2, {
        duration: 300,
      });
      indicatorOpacity.value = withTiming(1, { duration: 200 });
    } else {
      // Menu se khuli screen — koi tab selected nahi dikhta.
      indicatorOpacity.value = withTiming(0, { duration: 150 });
    }
  }, [activeTabIndex, barWidth, hasActiveTab, indicatorOpacity, indicatorX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: indicatorOpacity.value,
    transform: [{ translateX: indicatorX.value }],
  }));

  const handleLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    if (width > 0 && Math.abs(width - barWidth) > 1) {
      setBarWidth(width);
    }
  };

  const handleTabPress = (tab: TabConfig) => {
    const route = state.routes.find((r) => r.name === tab.routeName);
    if (!route) return;
    const event = emitter.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (activeRouteName !== tab.routeName && !event.defaultPrevented) {
      navigateToTab(route.key);
    }
  };

  const renderTab = (tab: TabConfig) => {
    const selected = tab.routeName === activeRouteName;
    const Icon = tab.icon;
    const color = selected ? colors.accent : UNSELECTED;
    return (
      <Pressable
        key={tab.routeName}
        onPress={() => handleTabPress(tab)}
        accessibilityRole="tab"
        accessibilityLabel={tab.label}
        accessibilityState={{ selected }}
        style={{ flex: 1, height: BAR_HEIGHT }}
        className="items-center justify-start pt-2.5 active:opacity-70">
        <Icon size={23} color={color} strokeWidth={selected ? 2.4 : 2} />
        <Text
          style={{
            color,
            fontSize: 12,
            marginTop: 3,
            fontWeight: selected ? '800' : '600',
          }}>
          {tab.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      onLayout={handleLayout}
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: totalHeight + PLUS_RISE,
        backgroundColor: 'transparent',
      }}>
      {/* Bar body — bottom se flush, notch wala top contour */}
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
        <Svg
          width={barWidth}
          height={totalHeight}
          viewBox={`0 0 ${barWidth} ${totalHeight}`}>
          <Path d={paths.fillPath} fill={colors.white} />
          <Path
            d={paths.topStrokePath}
            fill="none"
            stroke="#e7e0d0"
            strokeWidth={1.2}
          />
        </Svg>
      </View>

      {/* Tabs row */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: insets.bottom,
          height: BAR_HEIGHT,
        }}
        className="flex-row">
        {LEFT_TABS.map(renderTab)}
        <View style={{ flex: 1 }} pointerEvents="none" />
        {RIGHT_TABS.map(renderTab)}
      </View>

      {/* Selected tab ki amber line — slide karti hai, plus ko skip kar ke */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            left: 0,
            bottom: insets.bottom + 5,
            width: INDICATOR_WIDTH,
            height: 4,
            borderRadius: 2,
            backgroundColor: colors.accent,
          },
          indicatorStyle,
        ]}
      />

      {/* Center plus — cradle mein aadha upar nikla hua */}
      <Pressable
        onPress={onPlusPress}
        accessibilityRole="button"
        accessibilityLabel="Manual entry"
        style={{
          position: 'absolute',
          top: 0,
          left: barWidth / 2 - PLUS_SIZE / 2,
          width: PLUS_SIZE,
          height: PLUS_SIZE,
          borderRadius: PLUS_SIZE / 2,
          backgroundColor: colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
          // Android elevation cradle ke andar teal triangle jaisa
          // saya banati thi (device test) — elevation band, halka
          // shadow aur safed ring se plus bar se alag dikhta hai.
          borderWidth: 3,
          borderColor: colors.white,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.18,
          shadowRadius: 8,
          elevation: 0,
        }}
        className="active:opacity-85">
        <Plus size={28} color={colors.accent} strokeWidth={2.6} />
      </Pressable>
    </View>
  );
}
