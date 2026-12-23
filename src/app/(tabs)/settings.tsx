import { useRouter } from 'expo-router';
import {
  Bell,
  ChevronRight,
  Database,
  DatabaseBackup,
  Download,
  FlaskConical,
  FileSpreadsheet,
  Mail,
  MessageSquareText,
  MoonStar,
  Percent,
  ShieldCheck,
  Upload,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  BackButton,
  Button,
  Card,
  Chip,
  ConfirmCard,
  Input,
  ScreenHeader,
} from '@/components/shared';
import { fixtureById } from '@/features/detect/fixtures';
import { requestEntryNotificationPermission } from '@/features/detect/notifications';
import {
  PROVIDER_LABELS,
  type DetectSource,
} from '@/features/detect/parser';
import {
  parseBackup,
  type BackupFile,
  type BackupSummary,
} from '@/features/backup/backup';
import {
  exportBackupJson,
  exportEntriesCsv,
  pickBackupText,
} from '@/features/backup/backup-export';
import { formatRs } from '@/lib/format';
import { useAppStore } from '@/store/use-app-store';
import { colors } from '@/theme/colors';

interface ToggleRowProps {
  icon: LucideIcon;
  label: string;
  note: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

/** Bara tap target wala on/off switch — shared style, har row yehi. */
function ToggleRow({ icon: Icon, label, note, value, onChange }: ToggleRowProps) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      className="min-h-[68px] flex-row items-center gap-3 rounded-2xl bg-cream px-4 py-3 active:bg-primary-50">
      <View className="h-11 w-11 items-center justify-center rounded-full bg-white">
        <Icon size={22} color={colors.primary} />
      </View>
      <View className="flex-1">
        <Text className="text-base font-semibold text-ink">{label}</Text>
        <Text className="text-sm text-muted">{note}</Text>
      </View>
      <View
        className={`h-8 w-14 justify-center rounded-full px-1 ${
          value ? 'bg-primary-600' : 'bg-primary-100'
        }`}>
        <View
          className={`h-6 w-6 rounded-full bg-white shadow-sm ${
            value ? 'self-end' : 'self-start'
          }`}
        />
      </View>
    </Pressable>
  );
}

const DIN_BAND_WAQT = ['9:00 PM', '10:00 PM', '11:00 PM'];

/**
 * Settings — auto-detect toggles (parser/ingest pipeline tayyar hai,
 * phone se asal SMS/notification wiring device stage par hogi, yahan
 * koi permission asal mein nahi mangi jati), test message box, OTP
 * hamesha ignore, data save (SQLite) + sample/reset, fee settings,
 * backup/export/restore aur din band ka waqt.
 */
export default function SettingsScreen() {
  const router = useRouter();
  const {
    settings,
    setSettings,
    feeRates,
    showToast,
    accounts,
    storageMode,
    isSampleData,
    resetToSample,
    clearAllData,
    getPersistedSnapshot,
    restoreFromBackup,
    ingestDetected,
  } = useAppStore();
  /** Test message box — sirf testing ke liye, asal entry ban jati hai. */
  const [testText, setTestText] = useState('');
  const [testSource, setTestSource] = useState<DetectSource>('sms');
  const [testResult, setTestResult] = useState<string | null>(null);
  const [pendingDataAction, setPendingDataAction] = useState<
    'reset' | 'clear' | null
  >(null);
  /** Restore ke liye chuna gaya backup — ConfirmCard ke baad hi laagu. */
  const [pendingRestore, setPendingRestore] = useState<{
    backup: BackupFile;
    summary: BackupSummary;
  } | null>(null);
  const [backupBusy, setBackupBusy] = useState<
    'export' | 'csv' | 'restore' | null
  >(null);

  const runBackupExport = async () => {
    if (backupBusy) return;
    setBackupBusy('export');
    try {
      showToast(await exportBackupJson(getPersistedSnapshot()));
    } catch (error) {
      console.warn('Backup export failed', error);
      showToast('Backup nahi ban saka — dobara koshish karein');
    } finally {
      setBackupBusy(null);
    }
  };

  const runCsvExport = async () => {
    if (backupBusy) return;
    setBackupBusy('csv');
    try {
      showToast(await exportEntriesCsv(getPersistedSnapshot()));
    } catch (error) {
      console.warn('CSV export failed', error);
      showToast('CSV nahi ban saki — dobara koshish karein');
    } finally {
      setBackupBusy(null);
    }
  };

  const runRestorePick = async () => {
    if (backupBusy) return;
    setBackupBusy('restore');
    try {
      const text = await pickBackupText();
      if (text === null) return; // Cancel — data waisa hi.
      const result = parseBackup(text);
      if (!result.ok) {
        showToast(result.error);
        return;
      }
      setPendingRestore({ backup: result.backup, summary: result.summary });
    } catch (error) {
      console.warn('Backup pick failed', error);
      showToast('Backup file parhi nahi gayi — data waisa hi hai');
    } finally {
      setBackupBusy(null);
    }
  };

  const storageText =
    storageMode === 'sqlite'
      ? Platform.OS === 'web'
        ? 'Data browser ke andar SQLite mein save hai (web test) — app band kar ke kholne par bhi hisaab waisa hi milega. Phone par bhi SQLite hi hoga.'
        : 'Data phone ke andar SQLite mein save hai — app band kar ke kholne par bhi hisaab waisa hi milega. Koi server nahi hai.'
      : storageMode === 'web-local'
        ? 'Is browser mein SQLite nahi chala, is liye data browser storage mein save hai (sirf web test ke liye). Phone (Android) par asal SQLite hoga.'
        : 'Data save nahi ho pa raha — app band karne par hisaab kho sakta hai. App dobara khol kar dekhein.';
  const bankName =
    accounts.find((a) => a.id === 'bank')?.name ?? 'Bank Alfalah';

  const update = (patch: Partial<typeof settings>) =>
    setSettings({ ...settings, ...patch });

  const runTestMessage = () => {
    const result = ingestDetected({ source: testSource, text: testText });
    if (result.status === 'added') {
      const { txn, transaction } = result;
      setTestResult(
        `Entry ban gayi: ${PROVIDER_LABELS[txn.provider]} se ` +
          `${txn.direction === 'out' ? 'bheje' : 'aaye'} ${formatRs(txn.amount)}` +
          (transaction.customerFee > 0
            ? `, customer fee ${formatRs(transaction.customerFee)}`
            : '') +
          (transaction.companyDeduction > 0
            ? `, company deduction ${formatRs(transaction.companyDeduction)}`
            : '') +
          (transaction.commission > 0
            ? `, commission ${formatRs(transaction.commission)}`
            : '') +
          (result.pending
            ? `. Home par cash confirm karna baqi hai (${result.pending.direction === 'out' ? 'cash lena hai' : 'cash dena hai'}).`
            : '.'),
      );
      showToast('Test entry ban gayi — Home par dekhein');
    } else if (result.status === 'otp') {
      setTestResult(
        'Ye OTP wala message hai — app ne ignore kar diya. Kuch save nahi hua.',
      );
    } else if (result.status === 'duplicate') {
      setTestResult(
        'Ye transaction pehle se hisaab mein hai (duplicate) — dobara entry nahi bani.',
      );
    } else if (result.status === 'disabled') {
      setTestResult(
        'Is qisam ka detect Settings mein band hai — pehle upar wala toggle on karein.',
      );
    } else {
      setTestResult(
        `Message samajh nahi aaya (${result.reason}) — entry nahi bani. Asal format confirm honay par parser theek hoga.`,
      );
    }
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-cream">
      <ScrollView className="px-5" contentContainerClassName="gap-4 pb-32 pt-4">
        <ScreenHeader
          title="Settings"
          subtitle="Auto detect, backup aur din band ka waqt"
          right={<BackButton />}
        />

        <View className="flex-row items-start gap-3 rounded-3xl bg-primary-700 px-5 py-4">
          <ShieldCheck size={26} color={colors.accent} />
          <View className="flex-1">
            <Text className="text-base font-bold text-white">
              OTP hamesha ignore
            </Text>
            <Text className="mt-0.5 text-sm leading-5 text-primary-100">
              OTP wala message app kabhi nahi parhegi, kabhi save nahi karegi.
              Sirf paisay ke len-den wale message parhe jayenge.
            </Text>
          </View>
        </View>

        <Card>
          <Text className="mb-1 text-base font-bold text-ink">
            Auto detect
          </Text>
          <Text className="mb-4 text-sm leading-5 text-muted">
            Toggle on karne par phone permission mangega: SMS ke liye
            aam permission, notification ke liye system Settings mein
            "Notification access" on karna hoga. Toggle band ho to us
            qisam ka message ignore ho jata hai.
          </Text>
          <View className="gap-2.5">
            <ToggleRow
              icon={MessageSquareText}
              label="SMS se detect"
              note="JazzCash / Easypaisa ke transaction SMS"
              value={settings.smsDetect}
              onChange={(v) => {
                update({ smsDetect: v });
                if (v) {
                  // Android asal build mein SMS permission mango.
                  try {
                    // eslint-disable-next-line @typescript-eslint/no-require-imports
                    const { getNativeDetectModule } =
                      require('@/features/detect/native-bridge');
                    void getNativeDetectModule()?.requestSmsPermission();
                  } catch {
                    // Web/Expo Go — permission wahan hai hi nahi.
                  }
                }
              }}
            />
            <ToggleRow
              icon={Bell}
              label="Notification se detect"
              note={`NayaPay / SadaPay / ${bankName} app ki notification`}
              value={settings.notificationDetect}
              onChange={(v) => {
                update({ notificationDetect: v });
                if (v) {
                  // Notification access system Settings se on hota hai.
                  try {
                    // eslint-disable-next-line @typescript-eslint/no-require-imports
                    const { getNativeDetectModule } =
                      require('@/features/detect/native-bridge');
                    const nativeModule = getNativeDetectModule();
                    void nativeModule
                      ?.isNotificationAccessGranted()
                      .then((granted: boolean) => {
                        if (!granted) {
                          void nativeModule.openNotificationAccessSettings();
                        }
                      });
                  } catch {
                    // Web/Expo Go — wahan ye setting hai hi nahi.
                  }
                }
              }}
            />
            <ToggleRow
              icon={Mail}
              label="Email se detect"
              note={`${bankName} ke email alert (backup raasta)`}
              value={settings.emailDetect}
              onChange={(v) => update({ emailDetect: v })}
            />
            <ToggleRow
              icon={Bell}
              label="Entry save ki notification"
              note="Entry bante hi shade mein khabar, Cash/Udhaar button ke saath (asal build mein)"
              value={settings.entryNotifications}
              onChange={(v) => {
                update({ entryNotifications: v });
                if (v) void requestEntryNotificationPermission();
              }}
            />
          </View>
        </Card>

        <Card>
          <View className="mb-3 flex-row items-center gap-2">
            <FlaskConical size={20} color={colors.primary} />
            <Text className="text-base font-bold text-ink">
              Test message check karein (sirf testing)
            </Text>
          </View>
          <Text className="mb-3 text-sm leading-5 text-muted">
            Koi transaction SMS/notification yahan chipkayein — app parh kar
            entry bana degi, bilkul asal auto-detect ki tarah. OTP wala
            message ignore ho jayega. Ye asal entry banti hai; sample data
            par wapas ja kar saaf ho jayegi.
          </Text>
          <View className="mb-3 flex-row gap-2">
            <Chip
              label="SMS"
              selected={testSource === 'sms'}
              onPress={() => setTestSource('sms')}
            />
            <Chip
              label="Notification"
              selected={testSource === 'notification'}
              onPress={() => setTestSource('notification')}
            />
            <Chip
              label="Email"
              selected={testSource === 'email'}
              onPress={() => setTestSource('email')}
            />
          </View>
          <Input
            label="Message"
            value={testText}
            onChangeText={setTestText}
            placeholder="Misal: Dear Customer, you have sent Rs. 10,000 to 0345-1234567..."
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
          <View className="mt-3 gap-2.5">
            <Button
              label="Check karein"
              fullWidth
              disabled={!testText.trim()}
              onPress={runTestMessage}
            />
            <Button
              label="Sample Easypaisa message bharein"
              variant="ghost"
              fullWidth
              onPress={() => {
                setTestSource('sms');
                setTestText(fixtureById('easypaisa-sent').input.text);
                setTestResult(null);
              }}
            />
          </View>
          {testResult ? (
            <Text className="mt-3 rounded-2xl bg-accent-50 px-4 py-3 text-sm leading-5 text-ink">
              {testResult}
            </Text>
          ) : null}
        </Card>

        <Card>
          <View className="mb-3 flex-row items-center gap-2">
            <MoonStar size={20} color={colors.primary} />
            <Text className="text-base font-bold text-ink">
              Din band ka waqt
            </Text>
          </View>
          <Text className="mb-3 text-sm text-muted">
            Is waqt par app yaad dilayegi ke cash gin kar din band karein.
          </Text>
          <View className="flex-row gap-2">
            {DIN_BAND_WAQT.map((waqt) => (
              <Chip
                key={waqt}
                label={waqt}
                selected={settings.dayCloseTime === waqt}
                onPress={() => update({ dayCloseTime: waqt })}
              />
            ))}
          </View>
        </Card>

        <Card>
          <View className="mb-3 flex-row items-center gap-2">
            <Database size={20} color={colors.primary} />
            <Text className="text-base font-bold text-ink">Data save</Text>
          </View>
          <Text className="mb-3 text-sm leading-5 text-muted">
            {storageText}
          </Text>
          {isSampleData ? (
            <Text className="mb-3 rounded-2xl bg-accent-50 px-4 py-3 text-sm leading-5 text-ink">
              Abhi sample data chal raha hai. Pehli asal entry dalte hi
              Home wala sample note hat jayega.
            </Text>
          ) : null}
          {pendingDataAction === 'reset' ? (
            <ConfirmCard
              title="Sample data par wapas jayein?"
              message="Saari entries, balances, udhaar aur pending sample wale ho jayenge. Bank Bank Alfalah aur fee rates bhi sample wale (bhejne Rs 20, lene Rs 10) ho jayenge. Abhi wala hisaab wapas nahi aayega."
              confirmLabel="Haan, sample data laayein"
              onConfirm={() => {
                resetToSample();
                setPendingDataAction(null);
                showToast('Sample data wapas aa gaya');
              }}
              onCancel={() => setPendingDataAction(null)}
            />
          ) : pendingDataAction === 'clear' ? (
            <ConfirmCard
              danger
              title="Saara data saaf karein?"
              message="Saari entries, udhaar aur pending saaf ho jayenge aur sab khaaton ke balances zero ho jayenge. Dukaan ka naam, chuna hua bank aur fee rates reh jayenge. Ye wapas nahi hoga."
              confirmLabel="Haan, saara data saaf karein"
              onConfirm={() => {
                clearAllData();
                setPendingDataAction(null);
                showToast('Saara data saaf ho gaya — zero se shuru karein');
              }}
              onCancel={() => setPendingDataAction(null)}
            />
          ) : (
            <View className="gap-2.5">
              <Button
                label="Sample data par wapas jayein"
                variant="ghost"
                fullWidth
                onPress={() => setPendingDataAction('reset')}
              />
              <Button
                label="Saara data saaf karein (zero se shuru)"
                variant="danger"
                fullWidth
                onPress={() => setPendingDataAction('clear')}
              />
            </View>
          )}
        </Card>

        <View className="gap-2.5">
          <Pressable
            onPress={() => router.navigate('/fee-settings')}
            accessibilityRole="button"
            accessibilityLabel="Fee Settings kholein"
            className="min-h-[68px] flex-row items-center gap-3 rounded-3xl bg-white px-4 py-3.5 shadow-sm active:bg-primary-50">
            <View className="h-11 w-11 items-center justify-center rounded-full bg-primary-50">
              <Percent size={22} color={colors.primary} />
            </View>
            <View className="flex-1">
              <Text className="text-base font-semibold text-ink">
                Fee Settings
              </Text>
              <Text className="text-sm text-muted">
                Bhejne Rs {feeRates.sendPer1000} · Lene Rs{' '}
                {feeRates.receivePer1000} per 1,000
              </Text>
            </View>
            <ChevronRight size={20} color={colors.muted} />
          </Pressable>
        </View>

        <Card>
          <View className="mb-3 flex-row items-center gap-2">
            <DatabaseBackup size={20} color={colors.primary} />
            <Text className="text-base font-bold text-ink">
              Backup / Export
            </Text>
          </View>
          <Text className="mb-3 text-sm leading-5 text-muted">
            Hisaab ki ek copy file mein mehfooz kar lein — phone badle ya
            data kharab ho jaye to isi file se saara hisaab wapas aa
            jayega. Backup WhatsApp ya Drive mein bhej kar rakh lein.
          </Text>
          {pendingRestore ? (
            <ConfirmCard
              danger
              title="Backup restore karein?"
              message={
                `Ye backup ${pendingRestore.summary.exportedAtLabel} ko ` +
                `banaya gaya tha. Dukaan: ${pendingRestore.summary.shopName}. ` +
                `Is mein ${pendingRestore.summary.entriesCount} entries, ` +
                `${pendingRestore.summary.pendingCount} pending aur ` +
                `${pendingRestore.summary.udhaarCount} udhaar hain; kul ` +
                `balance ${formatRs(pendingRestore.summary.totalBalance)} hai. ` +
                'Restore karne se abhi wala saara hisaab is backup se badal ' +
                'jayega aur wapas nahi aayega — pehle abhi ka backup bana ' +
                'lein to behtar hai.'
              }
              confirmLabel="Haan, backup restore karein"
              onConfirm={() => {
                restoreFromBackup(pendingRestore.backup.data);
                setPendingRestore(null);
                showToast('Backup restore ho gaya — hisaab wapas aa gaya');
              }}
              onCancel={() => setPendingRestore(null)}
            />
          ) : (
            <View className="gap-2.5">
              <Button
                label="Backup file banayein"
                icon={<Download size={18} color={colors.white} />}
                loading={backupBusy === 'export'}
                disabled={backupBusy !== null}
                fullWidth
                onPress={runBackupExport}
              />
              <Button
                label="Saari entries CSV mein bhejein"
                variant="ghost"
                icon={<FileSpreadsheet size={18} color={colors.primary} />}
                loading={backupBusy === 'csv'}
                disabled={backupBusy !== null}
                fullWidth
                onPress={runCsvExport}
              />
              <Button
                label="Backup file se restore karein"
                variant="ghost"
                icon={<Upload size={18} color={colors.primary} />}
                loading={backupBusy === 'restore'}
                disabled={backupBusy !== null}
                fullWidth
                onPress={runRestorePick}
              />
            </View>
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
