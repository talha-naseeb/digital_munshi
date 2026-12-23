import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { Download, X } from 'lucide-react-native';
import { forwardRef, useCallback, useRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { AccountIcon, Button } from '@/components/shared';
import { formatRs } from '@/lib/format';
import { colors } from '@/theme/colors';

import {
  statementSummaryCells,
  type StatementData,
  type StatementEntry,
} from './statement';

/**
 * Statement preview sheet — sirf "Preview dekhein" tap karne par khulti
 * hai. Andar wala page download hone wali A4 PDF jaisa hi hai: teal
 * band par khata logo, dukaan, summary box, din-ba-din entries, kul
 * jama aur footer.
 */
interface StatementPreviewSheetProps {
  data: StatementData;
  downloadingPdf: boolean;
  onDownloadPdf: () => void;
}

export const StatementPreviewSheet = forwardRef<
  BottomSheetModal,
  StatementPreviewSheetProps
>(function StatementPreviewSheet({ data, downloadingPdf, onDownloadPdf }, ref) {
  const sheetRef = useRef<BottomSheetModal>(null);
  const setRefs = useCallback(
    (node: BottomSheetModal | null) => {
      sheetRef.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />
    ),
    [],
  );

  const totals = data.totals;

  return (
    <BottomSheetModal
      ref={setRefs}
      snapPoints={['94%']}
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
              Statement PDF preview
            </Text>
            <Text className="mt-1 text-[13px] leading-5 text-muted">
              Download hone wali PDF bilkul aisi lagegi — A4 page, upar dukaan
              aur summary, neeche din-ba-din entries.
            </Text>
          </View>
          <Pressable
            onPress={() => sheetRef.current?.dismiss()}
            accessibilityRole="button"
            accessibilityLabel="Preview band karein"
            className="h-11 w-11 items-center justify-center rounded-full bg-white active:bg-primary-50">
            <X size={20} color={colors.primary} />
          </Pressable>
        </View>

        {/* A4 page jaisa preview */}
        <View className="mt-4 overflow-hidden rounded-xl border border-primary-100 bg-white shadow-sm">
          {/* Teal band: khata logo + naam + STATEMENT */}
          <View className="flex-row items-center gap-2.5 bg-primary-800 px-3.5 py-4">
            <View className="h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-white/10">
              <KhataLogo />
            </View>
            <View className="flex-1">
              <Text numberOfLines={1} className="text-[16px] font-bold text-white">
                Digital Munshi
              </Text>
              <Text className="text-[10px] leading-4 text-primary-100">
                Roz ka hisaab, bina register
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-[12px] font-bold tracking-[1.5px] text-accent-400">
                STATEMENT
              </Text>
              <Text className="mt-0.5 text-[10.5px] text-primary-100">
                {data.periodLabel} · {data.dayCount} din
              </Text>
            </View>
          </View>

          {/* Dukaan + period */}
          <View className="flex-row flex-wrap justify-between gap-3 px-4 pb-1 pt-3">
            <View className="min-w-[150px] flex-1">
              <Text className="text-[15px] font-bold text-primary-800">
                {data.shopName}
              </Text>
              <Text className="mt-0.5 text-[11.5px] text-muted">
                Malik: {data.ownerName}
              </Text>
            </View>
            <View className="min-w-[150px] flex-1 items-end">
              <Text className="text-[15px] font-bold text-primary-800">
                {data.periodLabel}
              </Text>
              <Text className="mt-0.5 text-right text-[11.5px] text-muted">
                {data.periodFull}
              </Text>
            </View>
          </View>

          {/* Summary box */}
          <View className="mx-4 mt-3 flex-row flex-wrap overflow-hidden rounded-xl border border-primary-100">
            {statementSummaryCells(data).map((cell) => (
              <View
                key={cell.label}
                className={`w-1/2 border-primary-100 px-3 py-2.5 ${
                  cell.munafa ? 'bg-accent-100' : 'bg-primary-50'
                }`}>
                <Text className="text-[9.5px] font-bold uppercase text-muted">
                  {cell.label}
                </Text>
                <Text
                  className={`mt-0.5 text-[15px] font-bold ${
                    cell.munafa ? 'text-accent-700' : 'text-primary-800'
                  }`}>
                  {cell.value}
                </Text>
              </View>
            ))}
          </View>

          {/* Entries table */}
          <View className="px-4 pb-2 pt-3">
            <View className="flex-row gap-1.5 border-b-2 border-primary-800 pb-1.5">
              <Text className="w-[48px] text-[9.5px] font-bold uppercase text-muted">
                Tareekh / Waqt
              </Text>
              <Text className="flex-1 text-[9.5px] font-bold uppercase text-muted">
                Khata / Number
              </Text>
              <Text className="w-[76px] text-right text-[9.5px] font-bold uppercase text-muted">
                Rakam / Fee
              </Text>
              <Text className="w-[56px] text-[9.5px] font-bold uppercase text-muted">
                Cash status
              </Text>
            </View>

            {data.days.map((day) => (
              <View key={day.daysAgo}>
                <View className="mt-2.5 flex-row items-center justify-between rounded-lg bg-accent-100 px-2.5 py-1.5">
                  <Text className="flex-1 text-[11.5px] font-bold text-primary-800">
                    {day.heading}
                  </Text>
                  <Text className="text-[11.5px] font-bold text-accent-700">
                    {day.profitText}
                  </Text>
                </View>
                {day.entries.map((entry) => (
                  <StatementRow key={entry.id} entry={entry} />
                ))}
              </View>
            ))}
          </View>

          {/* Kul jama */}
          <View className="mx-4 mt-2 flex-row items-center justify-between gap-3 rounded-xl bg-primary-800 px-4 py-3">
            <View className="flex-1">
              <Text className="text-[10px] font-bold uppercase text-primary-200">
                Kul jama — {data.dayCount} din · {totals.txns} transactions
              </Text>
              <Text className="mt-1 text-[15px] font-bold text-white">
                Bheja {formatRs(totals.sent)} · Liya {formatRs(totals.received)}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-[10px] font-bold uppercase text-primary-200">
                Kul munafa
              </Text>
              <Text className="mt-1 text-lg font-bold text-accent-400">
                {formatRs(totals.profit)}
              </Text>
            </View>
          </View>

          <View className="flex-row flex-wrap justify-between gap-2 px-4 py-3">
            <Text className="text-[10.5px] text-muted">
              Digital Munshi · Roz ka hisaab, bina register
            </Text>
            <Text className="text-[10.5px] text-muted">
              Statement {data.generatedLabel} ko bani · {data.shopName}
            </Text>
          </View>
        </View>

        <View className="mt-4">
          <Button
            label={
              downloadingPdf
                ? 'PDF ban raha hai...'
                : 'Statement PDF download karein'
            }
            fullWidth
            loading={downloadingPdf}
            icon={<Download size={19} color={colors.white} />}
            onPress={onDownloadPdf}
          />
        </View>
        <View className="mt-2.5">
          <Button
            label="Band karein"
            variant="ghost"
            fullWidth
            onPress={() => sheetRef.current?.dismiss()}
          />
        </View>
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
});

function StatementRow({ entry }: { entry: StatementEntry }) {
  return (
    <View className="flex-row items-center gap-1.5 border-b border-primary-50 py-2">
      <View className="w-[48px]">
        <Text className="text-[11.5px] font-bold text-primary-800">
          {entry.dateLabel}
        </Text>
        <Text className="mt-0.5 text-[10px] text-muted">{entry.timeLabel}</Text>
      </View>
      <View className="flex-1 flex-row items-center gap-1.5">
        <AccountIcon
          accountId={entry.accountId}
          bankSlug={entry.bankSlug}
          size={22}
        />
        <View className="flex-1">
          <Text className="text-[11.5px] font-semibold text-ink">
            {entry.accountName} · {entry.kindLabel}
          </Text>
          <Text className="mt-0.5 text-[10px] text-muted">
            {entry.counterparty}
          </Text>
        </View>
      </View>
      <View className="w-[76px] items-end">
        <Text
          className={`text-right text-xs font-bold ${
            entry.amountTone === 'pos'
              ? 'text-green-700'
              : entry.amountTone === 'neg'
                ? 'text-red-600'
                : 'text-primary-700'
          }`}>
          {entry.amountText}
        </Text>
        <Text className="mt-0.5 text-right text-[10px] font-semibold text-accent-700">
          {entry.feeText === '—' ? 'Fee —' : `Fee ${entry.feeText}`}
        </Text>
      </View>
      <Text
        className={`w-[56px] text-[10px] font-bold ${
          entry.statusTone === 'ok'
            ? 'text-green-700'
            : entry.statusTone === 'wait'
              ? 'text-accent-700'
              : 'text-muted'
        }`}>
        {entry.statusText}
      </Text>
    </View>
  );
}

/** Register/khata wala nishan: cream khata, amber spine, hisaab ki lakeerein. */
function KhataLogo() {
  return (
    <Svg width={30} height={30} viewBox="0 0 48 48">
      <Rect x={10} y={6} width={28} height={36} rx={4} fill="#fffdf8" />
      <Rect x={10} y={6} width={7} height={36} rx={3.5} fill="#f2a81d" />
      <Path
        d="M22 16h11M22 23h11M22 30h7"
        stroke="#0b5a52"
        strokeWidth={3}
        strokeLinecap="round"
      />
    </Svg>
  );
}
