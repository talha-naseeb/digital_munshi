import { Download, Eye, FileText } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { Button, Card } from '@/components/shared';
import { formatRs } from '@/lib/format';
import { colors } from '@/theme/colors';

import type { StatementData } from './statement';

/**
 * Statement PDF card — sirf period ki line aur buttons.
 * Preview pehle nahi dikhta; poora statement sirf "Preview dekhein"
 * tap karne par sheet mein khulta hai (approved design).
 */
interface StatementCardProps {
  data: StatementData;
  downloadingPdf: boolean;
  downloadingCsv: boolean;
  onDownloadPdf: () => void;
  onPreview: () => void;
  onDownloadCsv: () => void;
}

export function StatementCard({
  data,
  downloadingPdf,
  downloadingCsv,
  onDownloadPdf,
  onPreview,
  onDownloadCsv,
}: StatementCardProps) {
  return (
    <Card>
      <View className="flex-row items-center gap-3">
        <View className="h-11 w-11 items-center justify-center rounded-2xl bg-red-50">
          <FileText size={22} color={colors.danger} />
        </View>
        <View className="flex-1">
          <Text className="text-base font-bold text-ink">Statement PDF</Text>
          <Text className="mt-0.5 text-[13px] leading-5 text-muted">
            Chuna hua period: {data.periodLabel} · {data.dayCount} din · kul
            munafa {formatRs(data.totals.profit)} — preview dekhne ke liye
            neeche wala button dabayein.
          </Text>
        </View>
        <View className="rounded-lg bg-red-600 px-2 py-1">
          <Text className="text-xs font-bold text-white">PDF</Text>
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
      <View className="mt-2.5 gap-2.5">
        <View>
          <Button
            label="Preview dekhein"
            variant="ghost"
            fullWidth
            icon={<Eye size={18} color={colors.primary} />}
            onPress={onPreview}
          />
        </View>
        <View>
          <Button
            label={downloadingCsv ? 'CSV ban raha hai...' : 'CSV download'}
            variant="ghost"
            fullWidth
            loading={downloadingCsv}
            icon={<Download size={18} color={colors.primary} />}
            onPress={onDownloadCsv}
          />
        </View>
      </View>
    </Card>
  );
}
