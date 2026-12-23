import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useLocalSearchParams } from 'expo-router';
import {
  Calendar,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccountIcon, BackButton, Card, Chip, ScreenHeader } from '@/components/shared';
import {
  DaySummaryCard,
  TransactionDetailSheet,
  TransactionRow,
} from '@/features/hisaab/sections';
import {
  CalendarRangeSheet,
  type CalendarRangeSheetHandle,
} from '@/features/reports/CalendarRangeSheet';
import { StatementCard } from '@/features/reports/StatementCard';
import { StatementPreviewSheet } from '@/features/reports/StatementPreviewSheet';
import { buildStatement, shortDate } from '@/features/reports/statement';
import {
  downloadStatementCsv,
  downloadStatementPdf,
} from '@/features/reports/statement-export';
import {
  DAY_NAMES,
  MONTH_NAMES,
  dateDaysAgo,
  englishDate,
  formatRs,
} from '@/lib/format';
import { samplePastDays } from '@/lib/sample-data';
import type { Account, ReportDay, Transaction } from '@/lib/types';
import { summarizeToday, todayProfit, useAppStore } from '@/store/use-app-store';
import { colors } from '@/theme/colors';

/**
 * Reports — teen tabs: Last Day, Last Week, Last Month.
 * Har bar ek din hai; bar ya tareekh tap karne se us din ki
 * poori tafseel (summary + entries) neeche aa jati hai.
 * Is ke ilawa statement ki tarah apna period calendar sheet se
 * (shuru–aakhir tareekh) chun kar us ka summary, chart, entries aur
 * Statement PDF/CSV bhi milta hai. Preview sirf button dabane par
 * khulta hai — card par koi mini preview nahi dikhta.
 * Today ka din asal store entries se, pichle 29 din sample entries se —
 * saare numbers entries se calculate hote hain.
 */

type Mode = 'last-day' | 'last-week' | 'last-month' | 'custom';

const TABS: { id: Exclude<Mode, 'custom'>; label: string; days: number }[] = [
  { id: 'last-day', label: 'Last Day', days: 1 },
  { id: 'last-week', label: 'Last Week', days: 7 },
  { id: 'last-month', label: 'Last Month', days: 30 },
];

const MAX_DAYS_AGO = 29;
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface DayTotals {
  profit: number;
  sent: number;
  received: number;
  fees: number;
  commission: number;
}

function dayTotals(day: ReportDay): DayTotals {
  const summary = summarizeToday(day.transactions, 0);
  return {
    profit: todayProfit(summary),
    sent: day.transactions
      .filter((t) => t.kind === 'send')
      .reduce((s, t) => s + t.amount, 0),
    received: day.transactions
      .filter((t) => t.kind === 'receive')
      .reduce((s, t) => s + t.amount, 0),
    fees: summary.customerFees,
    commission: summary.companyCommission,
  };
}

export default function ReportsScreen() {
  const { accounts, transactions, shop, showToast } = useAppStore();
  const params = useLocalSearchParams<{ tab?: string; din?: string }>();

  const [mode, setMode] = useState<Mode>(() =>
    TABS.some((t) => t.id === params.tab)
      ? (params.tab as Mode)
      : params.tab === 'custom'
        ? 'custom'
        : 'last-day',
  );
  const [selectedDaysAgo, setSelectedDaysAgo] = useState(() => {
    const din = Number(params.din);
    return Number.isInteger(din) && din >= 0 && din <= MAX_DAYS_AGO ? din : 0;
  });
  // Custom period: shuru tareekh (zyada din pehle) se aakhir tareekh tak.
  const [customStart, setCustomStart] = useState(13);
  const [customEnd, setCustomEnd] = useState(0);
  const calendarRef = useRef<CalendarRangeSheetHandle>(null);
  const previewRef = useRef<BottomSheetModal>(null);
  // Preview sheet pehli dafa "Preview dekhein" dabane par hi banti hai.
  const [previewMounted, setPreviewMounted] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadingCsv, setDownloadingCsv] = useState(false);

  const [selectedEntry, setSelectedEntry] = useState<Transaction | null>(null);
  const detailRef = useRef<BottomSheetModal>(null);

  /** Saare din purane se naye: 29 din pehle ... aaj (asal entries). */
  const allDays = useMemo<ReportDay[]>(
    () => [...samplePastDays, { daysAgo: 0, transactions }],
    [transactions],
  );
  const dayOf = (daysAgo: number) =>
    allDays.find((d) => d.daysAgo === daysAgo) ?? allDays[allDays.length - 1];
  const selectedDay = dayOf(selectedDaysAgo);

  const rangeDays = useMemo<ReportDay[]>(() => {
    if (mode === 'last-week') return allDays.slice(-7);
    if (mode === 'last-month') return allDays.slice(-30);
    if (mode === 'custom')
      return allDays.filter(
        (d) => d.daysAgo <= customStart && d.daysAgo >= customEnd,
      );
    return [selectedDay];
  }, [mode, allDays, customStart, customEnd, selectedDay]);

  /** Custom period ke din — statement hamesha isi period se sync hai. */
  const customDays = useMemo<ReportDay[]>(
    () =>
      allDays.filter((d) => d.daysAgo <= customStart && d.daysAgo >= customEnd),
    [allDays, customStart, customEnd],
  );
  const statement = useMemo(
    () => buildStatement(customDays, accounts, shop),
    [customDays, accounts, shop],
  );

  const accountOf = (t: Transaction) =>
    accounts.find((a) => a.id === t.accountId);
  const openDetail = (transaction: Transaction) => {
    setSelectedEntry(transaction);
    detailRef.current?.present();
  };

  const pickTab = (tab: (typeof TABS)[number]) => {
    setMode(tab.id);
    if (tab.id === 'last-week' && selectedDaysAgo > 6) setSelectedDaysAgo(0);
  };

  const applyPeriod = (startDaysAgo: number, endDaysAgo: number) => {
    setCustomStart(startDaysAgo);
    setCustomEnd(endDaysAgo);
    setSelectedDaysAgo(endDaysAgo);
    showToast(
      `Period lag gaya — ${shortDate(dateDaysAgo(startDaysAgo))} se ${shortDate(
        dateDaysAgo(endDaysAgo),
      )} tak (${startDaysAgo - endDaysAgo + 1} din). Statement PDF bhi isi period ki banegi.`,
    );
  };

  const quickPeriod = (days: number) => applyPeriod(days - 1, 0);

  const openPreview = () => {
    if (previewMounted) {
      previewRef.current?.present();
    } else {
      // Pehli dafa: mount ke baad wala effect sheet kholega
      // (requestAnimationFrame mount se pehle chal jata tha, ref
      // khali milta tha aur preview khulta hi nahi tha).
      setPreviewMounted(true);
    }
  };

  useEffect(() => {
    if (previewMounted) previewRef.current?.present();
  }, [previewMounted]);

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      showToast(await downloadStatementPdf(statement));
    } catch (error) {
      console.log('[statement] PDF error', error);
      showToast('Statement PDF nahi ban saka — dobara koshish karein');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadCsv = async () => {
    if (downloadingCsv) return;
    setDownloadingCsv(true);
    try {
      showToast(await downloadStatementCsv(statement, customDays));
    } catch {
      showToast('Statement CSV nahi ban saka — dobara koshish karein');
    } finally {
      setDownloadingCsv(false);
    }
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-cream">
      <ScrollView
        className="w-full px-5"
        contentContainerClassName="w-full max-w-full gap-4 pb-32 pt-4">
        <ScreenHeader
          title="Reports"
          subtitle="Din chun kar us din ka poora hisaab dekhein"
          right={<BackButton />}
        />

        {/* Teen tabs: Last Day / Last Week / Last Month */}
        <View className="flex-row rounded-full bg-white p-1 shadow-sm">
          {TABS.map((tab) => {
            const active = mode === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => pickTab(tab)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                className={`min-h-[48px] flex-1 items-center justify-center rounded-full ${
                  active ? 'bg-primary-600' : 'active:bg-primary-50'
                }`}>
                <Text
                  className={`text-[15px] font-bold ${
                    active ? 'text-white' : 'text-primary-700'
                  }`}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Statement ki tarah apna period chunne ki sahulat */}
        <Pressable
          onPress={() => setMode('custom')}
          accessibilityRole="button"
          className={`min-h-[64px] flex-row items-center gap-3 rounded-3xl border-2 px-4 py-3 ${
            mode === 'custom'
              ? 'border-accent-500 bg-accent-50'
              : 'border-transparent bg-white active:bg-primary-50'
          }`}>
          <View className="h-11 w-11 items-center justify-center rounded-2xl bg-primary-50">
            <CalendarRange size={22} color={colors.primary} />
          </View>
          <View className="flex-1">
            <Text className="text-base font-bold text-ink">
              Apni tareekh se period chunein
            </Text>
            <Text className="text-[13px] text-muted">
              Bank statement ki tarah shuru aur aakhir tareekh dein
            </Text>
          </View>
          <ChevronRight size={20} color={colors.muted} />
        </Pressable>

        {mode === 'last-day' ? (
          <>
            <Card>
              <View className="flex-row items-center justify-between">
                <Pressable
                  onPress={() =>
                    setSelectedDaysAgo((d) => Math.min(MAX_DAYS_AGO, d + 1))
                  }
                  disabled={selectedDaysAgo >= MAX_DAYS_AGO}
                  accessibilityRole="button"
                  accessibilityLabel="Pichla din"
                  className={`h-12 w-12 items-center justify-center rounded-full ${
                    selectedDaysAgo >= MAX_DAYS_AGO
                      ? 'bg-primary-50 opacity-40'
                      : 'bg-primary-50 active:bg-primary-100'
                  }`}>
                  <ChevronLeft size={26} color={colors.primary} />
                </Pressable>
                <View className="flex-1 items-center px-2">
                  <Text className="text-lg font-bold text-ink">
                    {selectedDaysAgo === 0
                      ? 'Today'
                      : selectedDaysAgo === 1
                        ? 'Kal'
                        : `${selectedDaysAgo} din pehle`}
                  </Text>
                  <Text className="text-sm text-muted">
                    {englishDate(dateDaysAgo(selectedDaysAgo))}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setSelectedDaysAgo((d) => Math.max(0, d - 1))}
                  disabled={selectedDaysAgo === 0}
                  accessibilityRole="button"
                  accessibilityLabel="Agla din"
                  className={`h-12 w-12 items-center justify-center rounded-full ${
                    selectedDaysAgo === 0
                      ? 'bg-primary-50 opacity-40'
                      : 'bg-primary-50 active:bg-primary-100'
                  }`}>
                  <ChevronRight size={26} color={colors.primary} />
                </Pressable>
              </View>
              <Text className="mt-3 text-center text-xs text-muted">
                Neeche tareekh tap kar ke bhi din chun sakte hain.
              </Text>
            </Card>
            <DateStrip
              key="last-day-strip"
              days={allDays}
              selectedDaysAgo={selectedDaysAgo}
              inset={40}
              onSelect={setSelectedDaysAgo}
            />
            <DayDetail
              day={selectedDay}
              accounts={accounts}
              onEntry={openDetail}
            />
          </>
        ) : null}

        {mode === 'custom' ? (
          <>
            <Card>
              <Text className="text-base font-bold text-ink">
                Apna period chunein
              </Text>
              <Text className="mt-1 text-[13px] leading-5 text-muted">
                Jaise bank app mein statement ke liye tenure chunte hain —
                tayyar period lein, ya shuru aur aakhir tareekh khud chunein.
              </Text>
              <View className="mt-3 flex-row flex-wrap gap-2">
                {[7, 14, 30].map((days) => (
                  <Chip
                    key={days}
                    label={`Pichle ${days} din`}
                    selected={customEnd === 0 && customStart === days - 1}
                    onPress={() => quickPeriod(days)}
                  />
                ))}
              </View>
              <View className="mt-4 flex-row items-center gap-2">
                <DateButton
                  label="Shuru tareekh"
                  daysAgo={customStart}
                  onPress={() => calendarRef.current?.present('start')}
                />
                <ChevronRight size={18} color={colors.accent} />
                <DateButton
                  label="Aakhir tareekh"
                  daysAgo={customEnd}
                  onPress={() => calendarRef.current?.present('end')}
                />
              </View>
              <Text className="mt-3 text-[13px] font-semibold leading-5 text-primary-700">
                {shortDate(dateDaysAgo(customStart))} se{' '}
                {shortDate(dateDaysAgo(customEnd))} tak ·{' '}
                {customStart - customEnd + 1} din — calendar se tareekh chunte
                hi hisaab update ho jayega.
              </Text>
            </Card>

            <StatementCard
              data={statement}
              downloadingPdf={downloadingPdf}
              downloadingCsv={downloadingCsv}
              onDownloadPdf={handleDownloadPdf}
              onPreview={openPreview}
              onDownloadCsv={handleDownloadCsv}
            />
          </>
        ) : null}

        {mode !== 'last-day' ? (
          <>
            <RangeSummary
              title={
                mode === 'last-week'
                  ? 'Pichle 7 din ka kul munafa'
                  : mode === 'last-month'
                    ? 'Pichle 30 din ka kul munafa'
                    : 'Is period ka kul munafa'
              }
              days={rangeDays}
              accounts={accounts}
            />
            <Card>
              <Text className="text-base font-bold text-ink">
                Roz ka munafa
              </Text>
              <Text className="mb-2 text-[13px] text-muted">
                Kisi din ki bar ya tareekh tap karein, us din ki tafseel
                neeche aa jayegi.
              </Text>
              <DayChart
                days={rangeDays}
                selectedDaysAgo={selectedDaysAgo}
                onSelect={setSelectedDaysAgo}
              />
              <View className="mt-3">
                <DateStrip
                  key={`${mode}-strip`}
                  days={rangeDays}
                  selectedDaysAgo={selectedDaysAgo}
                  onSelect={setSelectedDaysAgo}
                />
              </View>
              <Text className="mt-3 text-xs text-muted">
                Amber wala din chuna hua hai. Today ka din asal entries se hai,
                pichle din abhi sample data hain.
              </Text>
            </Card>
            <DayDetail
              day={selectedDay}
              accounts={accounts}
              onEntry={openDetail}
            />
          </>
        ) : null}

        {mode === 'custom' ? (
          <View className="gap-4">
            <Text className="text-base font-bold text-ink">
              Is period ki saari entries
            </Text>
            {[...rangeDays].reverse().map((day) => (
              <View key={day.daysAgo} className="gap-2.5">
                <Text className="text-sm font-bold text-primary-700">
                  {day.daysAgo === 0
                    ? 'Today'
                    : englishDate(dateDaysAgo(day.daysAgo))}{' '}
                  · Munafa {formatRs(dayTotals(day).profit)}
                </Text>
                {[...day.transactions]
                  .sort((a, b) => a.minutesOfDay - b.minutesOfDay)
                  .map((transaction) => (
                    <TransactionRow
                      key={transaction.id}
                      transaction={transaction}
                      account={accountOf(transaction)}
                      onPress={openDetail}
                    />
                  ))}
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>

      <TransactionDetailSheet
        ref={detailRef}
        transaction={selectedEntry}
        account={selectedEntry ? accountOf(selectedEntry) : undefined}
      />
      <CalendarRangeSheet
        ref={calendarRef}
        startDaysAgo={customStart}
        endDaysAgo={customEnd}
        maxDaysAgo={MAX_DAYS_AGO}
        onApply={applyPeriod}
      />
      {previewMounted ? (
        <StatementPreviewSheet
          ref={previewRef}
          data={statement}
          downloadingPdf={downloadingPdf}
          onDownloadPdf={handleDownloadPdf}
        />
      ) : null}
    </SafeAreaView>
  );
}

/** Ek din ki tafseel: tareekh, summary card aur us din ki entries. */
function DayDetail({
  day,
  accounts,
  onEntry,
}: {
  day: ReportDay;
  accounts: Account[];
  onEntry: (transaction: Transaction) => void;
}) {
  const totals = dayTotals(day);
  const entries = [...day.transactions].sort(
    (a, b) => a.minutesOfDay - b.minutesOfDay,
  );
  return (
    <View className="gap-3">
      <View>
        <Text className="text-base font-bold text-ink">
          {day.daysAgo === 0
            ? 'Today ki tafseel'
            : `${englishDate(dateDaysAgo(day.daysAgo))} ki tafseel`}
        </Text>
        {day.daysAgo > 0 ? (
          <Text className="text-xs text-muted">
            Ye din abhi sample data hai.
          </Text>
        ) : null}
      </View>
      <DaySummaryCard
        today={summarizeToday(day.transactions, 0)}
        totalSent={totals.sent}
        totalReceived={totals.received}
        title={day.daysAgo === 0 ? 'Today ka munafa' : 'Is din ka munafa'}
      />
      <Text className="text-sm font-bold text-ink">
        Is din ki entries ({entries.length})
      </Text>
      <View className="gap-2.5">
        {entries.map((transaction) => (
          <TransactionRow
            key={transaction.id}
            transaction={transaction}
            account={accounts.find((a) => a.id === transaction.accountId)}
            onPress={onEntry}
          />
        ))}
      </View>
    </View>
  );
}

/** Range ka kul munafa, fees/commission aur sab se busy khata. */
function RangeSummary({
  title,
  days,
  accounts,
}: {
  title: string;
  days: ReportDay[];
  accounts: Account[];
}) {
  const totals = days.map(dayTotals);
  const totalProfit = totals.reduce((s, d) => s + d.profit, 0);
  const totalFees = totals.reduce((s, d) => s + d.fees, 0);
  const totalCommission = totals.reduce((s, d) => s + d.commission, 0);

  const busy = useMemo(() => {
    const volume = new Map<string, number>();
    for (const day of days) {
      for (const t of day.transactions) {
        if (t.kind === 'transfer' || t.kind === 'expense') continue;
        volume.set(t.accountId, (volume.get(t.accountId) ?? 0) + t.amount);
      }
    }
    const [accountId, amount] = [...volume.entries()].sort(
      (a, b) => b[1] - a[1],
    )[0] ?? ['drawer', 0];
    return { account: accounts.find((a) => a.id === accountId), amount };
  }, [days, accounts]);

  return (
    <View className="gap-3">
      <View className="rounded-3xl bg-primary-700 p-6">
        <Text className="text-sm font-medium text-primary-100">{title}</Text>
        <Text className="mt-1 text-4xl font-bold text-white">
          {formatRs(totalProfit)}
        </Text>
        <Text className="mt-2 text-sm text-primary-100">
          {days.length} din · Today ka munafa{' '}
          {formatRs(dayTotals(days[days.length - 1]).profit)} is mein shamil
          hai
        </Text>
      </View>

      <View className="flex-row gap-3">
        <Card className="flex-1">
          <Text className="text-xs font-medium text-muted">
            Kul customer fees
          </Text>
          <Text className="mt-1 text-xl font-bold text-ink">
            {formatRs(totalFees)}
          </Text>
        </Card>
        <Card className="flex-1">
          <Text className="text-xs font-medium text-muted">
            Kul commission
          </Text>
          <Text className="mt-1 text-xl font-bold text-ink">
            {formatRs(totalCommission)}
          </Text>
        </Card>
      </View>

      {busy.account ? (
        <Card>
          <Text className="mb-3 text-base font-bold text-ink">
            Is period mein sab se busy khata
          </Text>
          <View className="flex-row items-center gap-3">
            <AccountIcon
              accountId={busy.account.id}
              bankSlug={busy.account.bankSlug}
              size={48}
            />
            <View className="flex-1">
              <Text className="text-base font-semibold text-ink">
                {busy.account.name}
              </Text>
              <Text className="text-sm text-muted">
                Is khate se sab se zyada lena dena hua
              </Text>
            </View>
            <Text className="text-base font-bold text-ink">
              {formatRs(busy.amount)}
            </Text>
          </View>
        </Card>
      ) : null}
    </View>
  );
}

/** Roz ke munafe ka chart — har bar ek din, tap par woh din select.
 * Saaf design: upar value (7 din tak), halki gridlines + scale,
 * munafa teal, nuqsan laal (zero line se neeche), chuna hua/Today
 * amber, tareekh ek line mein (wrap nahi), bar tap area bara. */
function DayChart({
  days,
  selectedDaysAgo,
  onSelect,
}: {
  days: ReportDay[];
  selectedDaysAgo: number;
  onSelect: (daysAgo: number) => void;
}) {
  const profits = days.map((d) => dayTotals(d).profit);
  const maxProfit = Math.max(...profits, 1);
  const minProfit = Math.min(...profits, 0);
  const range = maxProfit - minProfit || 1;
  const CHART_H = 168;
  const LABEL_SPACE = days.length <= 7 ? 20 : 4;
  const zeroY = LABEL_SPACE + Math.round((maxProfit / range) * (CHART_H - LABEL_SPACE));
  const showValues = days.length <= 7;
  const scaleLabel = (v: number) =>
    Math.abs(v) >= 1000 ? `${Math.round(v / 100) / 10}k` : `${v}`;

  return (
    <View>
      {/* Legend */}
      <View className="mb-2 flex-row flex-wrap gap-x-4 gap-y-1">
        {[
          ['#0f766e', 'Munafa'],
          ['#dc2626', 'Nuqsan'],
          ['#f59e0b', 'Chuna hua din'],
        ].map(([color, label]) => (
          <View key={label} className="flex-row items-center gap-1.5">
            <View
              style={{ backgroundColor: color }}
              className="h-2.5 w-2.5 rounded-sm"
            />
            <Text className="text-[11px] font-medium text-muted">{label}</Text>
          </View>
        ))}
        <Text className="text-[11px] text-muted">
          Sab se zyada: {formatRs(maxProfit)}
        </Text>
      </View>

      <View className="flex-row">
        {/* Y scale */}
        <View style={{ height: CHART_H, width: 34 }} className="relative">
          <Text className="absolute right-1 top-0 text-[10px] text-muted">
            {scaleLabel(maxProfit)}
          </Text>
          <Text
            style={{ top: Math.max(0, zeroY - 7) }}
            className="absolute right-1 text-[10px] font-semibold text-muted">
            0
          </Text>
          {minProfit < 0 ? (
            <Text className="absolute bottom-0 right-1 text-[10px] text-muted">
              {scaleLabel(minProfit)}
            </Text>
          ) : null}
        </View>

        {/* Bars + gridlines */}
        <View style={{ height: CHART_H }} className="relative flex-1">
          {[0, 0.5].map((f) => (
            <View
              key={f}
              style={{ top: Math.round(zeroY * f) }}
              className="absolute left-0 right-0 h-px bg-primary-100"
            />
          ))}
          <View
            style={{ top: zeroY }}
            className="absolute left-0 right-0 h-[1.5px] bg-primary-200"
          />
          <View className="absolute inset-0 flex-row gap-1">
            {days.map((day, i) => {
              const profit = profits[i];
              const selected = day.daysAgo === selectedDaysAgo;
              const barH = Math.max(
                6,
                Math.round((Math.abs(profit) / range) * (CHART_H - LABEL_SPACE)),
              );
              const barTop = profit >= 0 ? zeroY - barH : zeroY;
              const color = selected
                ? '#f59e0b'
                : profit < 0
                  ? '#dc2626'
                  : '#0f766e';
              return (
                <Pressable
                  key={day.daysAgo}
                  onPress={() => onSelect(day.daysAgo)}
                  hitSlop={{ left: 4, right: 4, top: 8, bottom: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel={`${englishDate(dateDaysAgo(day.daysAgo))}, munafa ${formatRs(profit)}`}
                  accessibilityState={{ selected }}
                  className="relative flex-1">
                  {showValues ? (
                    <Text
                      numberOfLines={1}
                      style={{ top: Math.max(0, barTop - 18) }}
                      className={`absolute left-0 right-0 text-center text-[10px] ${
                        selected
                          ? 'font-bold text-accent-600'
                          : 'font-semibold text-muted'
                      }`}>
                      {profit}
                    </Text>
                  ) : null}
                  <View
                    style={{
                      top: barTop,
                      height: barH,
                      backgroundColor: color,
                      opacity: selected || profit < 0 ? 1 : 0.82,
                      borderWidth: selected ? 1.5 : 0,
                      borderColor: '#b45309',
                    }}
                    className="absolute left-[16%] right-[16%] rounded-md"
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* Date labels — ek line, wrap kabhi nahi */}
      <View className="mt-2 flex-row gap-1 pl-[34px]">
        {days.map((day) => {
          const date = dateDaysAgo(day.daysAgo);
          const selected = day.daysAgo === selectedDaysAgo;
          const label =
            days.length <= 7
              ? DAY_SHORT[date.getDay()]
              : day.daysAgo === 0
                ? 'Today'
                : day.daysAgo % 7 === 0 || selected
                  ? `${date.getDate()}`
                  : '';
          return (
            <View key={day.daysAgo} className="relative flex-1">
              <Text
                numberOfLines={1}
                style={{ width: 36, marginLeft: -14 }}
                className={`text-center text-[10px] ${
                  selected ? 'font-bold text-accent-600' : 'text-muted'
                }`}>
                {label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Tareekhon ki horizontal strip — bar tap se aasan tareeqa din chunne ka.
 * Har chip par din ka naam, tareekh aur mahina; chuna hua din amber.
 */
function DateStrip({
  days,
  selectedDaysAgo,
  inset = 80,
  onSelect,
}: {
  days: ReportDay[];
  selectedDaysAgo: number;
  /** Screen ke dono kinaron se kul fasla (padding) — strip ki width is se banti hai. */
  inset?: number;
  onSelect: (daysAgo: number) => void;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const scrollRef =
    useRef<{ scrollToEnd: (opts?: { animated?: boolean }) => void } | null>(
      null,
    );
  return (
    <ScrollView
      horizontal
      style={{ width: Math.max(200, windowWidth - inset) }}
      ref={(node) => {
        scrollRef.current = node as unknown as typeof scrollRef.current;
      }}
      showsHorizontalScrollIndicator={false}
      onContentSizeChange={() =>
        scrollRef.current?.scrollToEnd({ animated: false })
      }
      contentContainerClassName="gap-2 pr-2">
      {days.map((day) => {
        const date = dateDaysAgo(day.daysAgo);
        const selected = day.daysAgo === selectedDaysAgo;
        return (
          <Pressable
            key={day.daysAgo}
            onPress={() => onSelect(day.daysAgo)}
            accessibilityRole="button"
            accessibilityLabel={englishDate(date)}
            accessibilityState={{ selected }}
            className={`min-h-[64px] min-w-[62px] items-center justify-center rounded-2xl px-2 py-2 ${
              selected ? 'bg-accent-500' : 'bg-white active:bg-primary-50'
            }`}>
            <Text
              className={`text-[11px] font-semibold ${
                selected ? 'text-white' : 'text-muted'
              }`}>
              {day.daysAgo === 0 ? 'Today' : DAY_NAMES[date.getDay()]}
            </Text>
            <Text
              className={`text-lg font-bold leading-6 ${
                selected ? 'text-white' : 'text-ink'
              }`}>
              {date.getDate()}
            </Text>
            <Text
              className={`text-[11px] ${selected ? 'text-white' : 'text-muted'}`}>
              {MONTH_NAMES[date.getMonth()].slice(0, 3)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/**
 * Shuru/aakhir tareekh ka calendar-icon button — tap karne par neeche
 * calendar sheet khulti hai (approved design).
 */
function DateButton({
  label,
  daysAgo,
  onPress,
}: {
  label: string;
  daysAgo: number;
  onPress: () => void;
}) {
  const date = dateDaysAgo(daysAgo);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} chunein — calendar khulega. Mojooda: ${englishDate(date)}`}
      className="min-h-[66px] flex-1 flex-row items-center gap-1.5 rounded-2xl border-[1.5px] border-primary-100 bg-white px-2 py-2.5 active:border-primary-300 active:bg-primary-50">
      <View className="h-7 w-7 items-center justify-center rounded-[9px] bg-accent-100">
        <Calendar size={15} color={colors.accent} />
      </View>
      <View className="flex-1">
        <Text
          numberOfLines={1}
          className="text-[9px] font-bold uppercase text-muted">
          {label}
        </Text>
        <Text
          numberOfLines={1}
          className="text-[16px] font-bold leading-6 text-primary-800">
          {shortDate(date)}
        </Text>
        <Text
          numberOfLines={1}
          className="text-[11px] font-semibold text-muted">
          {daysAgo === 0 ? 'Today' : DAY_NAMES[date.getDay()].slice(0, 3)} ·{' '}
          {date.getFullYear()}
        </Text>
      </View>
    </Pressable>
  );
}
