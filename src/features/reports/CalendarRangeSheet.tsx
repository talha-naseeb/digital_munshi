import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/shared';
import {
  DAY_NAMES,
  MONTH_NAMES,
  dateDaysAgo,
  englishDate,
} from '@/lib/format';
import { colors } from '@/theme/colors';

import { shortDate } from './statement';

/**
 * Calendar bottom sheet — statement period ki shuru aur aakhir tareekh.
 * Pehle shuru tareekh, phir aakhir tareekh chuni jati hai; beech ke din
 * mint rang mein highlighted rehte hain. Done dabane par period laagu
 * hota hai. Tareekhein daysAgo mein hain (0 = Today) kyunke namuna
 * hisaab pichle 30 din ka hai — is se bahar ke din band rehte hain.
 */

export type CalendarPick = 'start' | 'end';

export interface CalendarRangeSheetHandle {
  /** Sheet kholo — pick batata hai pehle konsi tareekh chunni hai. */
  present: (pick: CalendarPick) => void;
}

interface CalendarRangeSheetProps {
  /** Mojooda laagu period: shuru tareekh (zyada daysAgo) se aakhir tak. */
  startDaysAgo: number;
  endDaysAgo: number;
  /** Sab se purani chun sakne wali tareekh (namuna hisaab ki hadd). */
  maxDaysAgo: number;
  onApply: (startDaysAgo: number, endDaysAgo: number) => void;
}

const WEEK_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Kisi tareekh ka daysAgo (0 = Today, manfi = aane wala din). */
function daysAgoOf(date: Date): number {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const target = new Date(date);
  target.setHours(12, 0, 0, 0);
  return Math.round((today.getTime() - target.getTime()) / 86400000);
}

function monthStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1, 12);
}

export const CalendarRangeSheet = forwardRef<
  CalendarRangeSheetHandle,
  CalendarRangeSheetProps
>(function CalendarRangeSheet(
  { startDaysAgo, endDaysAgo, maxDaysAgo, onApply },
  ref,
) {
  const sheetRef = useRef<BottomSheetModal>(null);
  const [pick, setPick] = useState<CalendarPick>('start');
  const [draftStart, setDraftStart] = useState(startDaysAgo);
  const [draftEnd, setDraftEnd] = useState(endDaysAgo);
  const [month, setMonth] = useState<Date>(() =>
    monthStart(dateDaysAgo(startDaysAgo)),
  );

  useImperativeHandle(ref, () => ({
    present: (nextPick) => {
      setDraftStart(startDaysAgo);
      setDraftEnd(endDaysAgo);
      setPick(nextPick);
      setMonth(
        monthStart(dateDaysAgo(nextPick === 'start' ? startDaysAgo : endDaysAgo)),
      );
      sheetRef.current?.present();
    },
  }));

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />
    ),
    [],
  );

  const oldestMonth = monthStart(dateDaysAgo(maxDaysAgo));
  const currentMonth = monthStart(new Date());
  const canPrev = month.getTime() > oldestMonth.getTime();
  const canNext = month.getTime() < currentMonth.getTime();

  const cells = useMemo(() => {
    const blanks = (month.getDay() + 6) % 7; // Hafta Monday se shuru
    const total = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const list: ({ date: Date; daysAgo: number } | null)[] = [];
    for (let i = 0; i < blanks; i++) list.push(null);
    for (let day = 1; day <= total; day++) {
      const date = new Date(month.getFullYear(), month.getMonth(), day, 12);
      list.push({ date, daysAgo: daysAgoOf(date) });
    }
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [month]);

  const chooseDay = (daysAgo: number) => {
    if (pick === 'start') {
      setDraftStart(daysAgo);
      if (draftEnd > daysAgo) setDraftEnd(daysAgo);
      setPick('end');
    } else if (daysAgo > draftStart) {
      // Aakhir se pehle ki tareekh — shuru badal gaya, aakhir phir chunein.
      setDraftStart(daysAgo);
    } else {
      setDraftEnd(daysAgo);
    }
  };

  const switchPick = (next: CalendarPick) => {
    setPick(next);
    setMonth(monthStart(dateDaysAgo(next === 'start' ? draftStart : draftEnd)));
  };

  const moveMonth = (delta: number) => {
    setMonth(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + delta, 1, 12),
    );
  };

  const dayCount = draftStart - draftEnd + 1;

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={['90%']}
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: colors.cream }}>
      <BottomSheetScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: 32,
          paddingTop: 8,
        }}>
        <View className="flex-row items-start gap-3">
          <View className="flex-1">
            <Text className="text-lg font-bold text-primary-800">
              {pick === 'start' ? 'Shuru tareekh chunein' : 'Aakhir tareekh chunein'}
            </Text>
            <Text className="mt-1 text-[13px] leading-5 text-muted">
              Calendar mein din par tap karein — pehle shuru tareekh, phir
              aakhir tareekh. Beech ke din khud select ho jayenge.
            </Text>
          </View>
          <Pressable
            onPress={() => sheetRef.current?.dismiss()}
            accessibilityRole="button"
            accessibilityLabel="Calendar band karein"
            className="h-11 w-11 items-center justify-center rounded-full bg-white active:bg-primary-50">
            <X size={20} color={colors.primary} />
          </Pressable>
        </View>

        {/* Shuru / aakhir pills — tap kar ke chunao badlein */}
        <View className="mt-4 flex-row items-center gap-2">
          <RangePill
            label="Shuru tareekh"
            daysAgo={draftStart}
            active={pick === 'start'}
            onPress={() => switchPick('start')}
          />
          <ChevronRight size={18} color={colors.accent} />
          <RangePill
            label="Aakhir tareekh"
            daysAgo={draftEnd}
            active={pick === 'end'}
            onPress={() => switchPick('end')}
          />
        </View>

        {/* Mahina badlein */}
        <View className="mt-4 flex-row items-center justify-between">
          <Pressable
            onPress={() => moveMonth(-1)}
            disabled={!canPrev}
            accessibilityRole="button"
            accessibilityLabel="Pichla mahina"
            accessibilityState={{ disabled: !canPrev }}
            className={`h-11 w-11 items-center justify-center rounded-xl border border-primary-100 bg-white ${
              canPrev ? 'active:bg-primary-50' : 'opacity-35'
            }`}>
            <ChevronLeft size={20} color={colors.primary} />
          </Pressable>
          <Text className="text-base font-bold text-primary-800">
            {MONTH_NAMES[month.getMonth()]} {month.getFullYear()}
          </Text>
          <Pressable
            onPress={() => moveMonth(1)}
            disabled={!canNext}
            accessibilityRole="button"
            accessibilityLabel="Agla mahina"
            accessibilityState={{ disabled: !canNext }}
            className={`h-11 w-11 items-center justify-center rounded-xl border border-primary-100 bg-white ${
              canNext ? 'active:bg-primary-50' : 'opacity-35'
            }`}>
            <ChevronRight size={20} color={colors.primary} />
          </Pressable>
        </View>

        <View className="mt-2 flex-row">
          {WEEK_HEADERS.map((label) => (
            <Text
              key={label}
              className="flex-1 py-1 text-center text-[11px] font-bold uppercase text-muted">
              {label}
            </Text>
          ))}
        </View>

        {/* Dinon ka grid — range mint, kinare teal, Today par amber ghaira */}
        <View className="flex-row flex-wrap">
          {cells.map((cell, index) => {
            if (!cell) {
              return <View key={`blank-${index}`} className="h-[52px] w-[14.28%]" />;
            }
            const { date, daysAgo } = cell;
            const disabled = daysAgo < 0 || daysAgo > maxDaysAgo;
            const isStart = daysAgo === draftStart;
            const isEnd = daysAgo === draftEnd && draftEnd !== draftStart;
            const inRange = daysAgo < draftStart && daysAgo > draftEnd;
            const isToday = daysAgo === 0;
            return (
              <View key={date.toISOString()} className="w-[14.28%] p-[2px]">
                <Pressable
                  onPress={() => chooseDay(daysAgo)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityLabel={`${englishDate(date)}${isToday ? ' (Today)' : ''}`}
                  accessibilityState={{
                    disabled,
                    selected: isStart || isEnd || inRange,
                  }}
                  className={`h-[48px] items-center justify-center rounded-xl ${
                    isStart || isEnd
                      ? 'bg-primary-700'
                      : inRange
                        ? 'bg-primary-100 active:bg-primary-200'
                        : disabled
                          ? ''
                          : 'active:bg-primary-50'
                  } ${
                    isToday && !isStart && !isEnd
                      ? 'border-[1.5px] border-accent-500'
                      : ''
                  }`}>
                  <Text
                    className={`text-[15px] font-bold ${
                      isStart || isEnd
                        ? 'text-white'
                        : disabled
                          ? 'text-primary-200'
                          : 'text-ink'
                    }`}>
                    {date.getDate()}
                  </Text>
                  {isToday ? (
                    <Text
                      className={`text-[8px] font-bold uppercase ${
                        isStart || isEnd ? 'text-accent-300' : 'text-accent-600'
                      }`}>
                      Today
                    </Text>
                  ) : null}
                </Pressable>
              </View>
            );
          })}
        </View>

        <Text className="mt-3 text-[13px] leading-5 text-muted">
          Namuna hisaab {shortDate(dateDaysAgo(maxDaysAgo))} se{' '}
          {shortDate(dateDaysAgo(0))} tak hai — is doran ki tareekhein chun
          sakte hain.
        </Text>

        <View className="mt-4 flex-row gap-3">
          <View className="flex-[0.8]">
            <Button
              label="Cancel"
              variant="ghost"
              fullWidth
              onPress={() => sheetRef.current?.dismiss()}
            />
          </View>
          <View className="flex-[2]">
            <Button
              label={`${dayCount} din ka hisaab dekhein`}
              fullWidth
              icon={<Check size={19} color={colors.white} />}
              onPress={() => {
                sheetRef.current?.dismiss();
                onApply(draftStart, draftEnd);
              }}
            />
          </View>
        </View>
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
});

function RangePill({
  label,
  daysAgo,
  active,
  onPress,
}: {
  label: string;
  daysAgo: number;
  active: boolean;
  onPress: () => void;
}) {
  const date = dateDaysAgo(daysAgo);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${englishDate(date)}`}
      accessibilityState={{ selected: active }}
      className={`min-h-[58px] flex-1 justify-center rounded-2xl border-[1.5px] px-3 py-2 ${
        active
          ? 'border-accent-500 bg-accent-50'
          : 'border-primary-100 bg-white active:bg-primary-50'
      }`}>
      <Text className="text-[11px] font-bold uppercase text-muted">{label}</Text>
      <Text className="mt-0.5 text-[15px] font-bold text-primary-800">
        {DAY_NAMES[date.getDay()].slice(0, 3)}, {shortDate(date)}
      </Text>
    </Pressable>
  );
}
