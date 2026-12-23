import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { formatRs } from '@/lib/format';
import type { Account, PendingConfirmation, Transaction } from '@/lib/types';

/**
 * Digital Munshi ki apni notification — auto-detect entry save hote hi
 * phone ke notification shade mein aati hai (Snapchat/Instagram ki
 * tarah upar se swipe karne par dikhti hai), masalan:
 *
 *   Digital Munshi
 *   Entry save ho gayi — Rs 50,000 receive hue (Bank Alfalah)
 *   [ Cash de diya ]  [ Udhaar ]
 *
 * Cash confirm notification se hi ho jata hai, app kholne ki zaroorat
 * nahi. Ye local notification hai (server/push nahi) — asal build
 * (APK/dev build) mein chalegi; web aur Expo Go par khamoshi se
 * no-op hai taake kuch crash na ho. OTP se is ka koi talluq nahi:
 * notification sirf save shuda entry par banti hai, OTP entry banti
 * hi nahi.
 */

export const ENTRY_NOTIFICATION_CATEGORY = 'digital-munshi-entry';
export const ACTION_CASH_CONFIRM = 'cash-confirm';
export const ACTION_UDHAAR = 'udhaar';

// Naya channel id: purana 'entries' channel device par SILENT ban chuka
// hai aur Android channel ki sound baad mein badli nahi ja sakti —
// is liye sound wala channel naye id se banta hai.
const CHANNEL_ID = 'entries-sound-v2';

/** Web par notifications ka ye raasta nahi — sab no-op. */
const supported = Platform.OS === 'android' || Platform.OS === 'ios';

let handlerSet = false;

/**
 * Foreground mein bhi notification dikhao (dukaan par app khula ho
 * tab bhi entry ki khabar shade mein jaye). Ek dafa lagta hai.
 */
export function setupEntryNotifications(): void {
  if (!supported || handlerSet) return;
  handlerSet = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch (error) {
    console.log('[notifications] handler nahi laga', error);
  }
}

/**
 * Permission mango — sirf jab user khud toggle on kare ya device
 * stage par pehli entry aaye. Web par kabhi prompt nahi.
 * Wapas: permission mili ya nahi.
 */
export async function requestEntryNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  try {
    await ensureEntryChannel();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch (error) {
    console.log('[notifications] permission check nahi hua', error);
    return false;
  }
}

let channelReady = false;

/**
 * Entry-save channel — default sound + vibration, high importance,
 * taake dukaan par bina phone dekhe pata chale entry aa gayi.
 * Har notification se pehle ensure hota hai (native SMS/notification
 * path par bhi, jahan toggle wala permission flow nahi chala hota).
 */
export async function ensureEntryChannel(): Promise<void> {
  if (Platform.OS !== 'android' || channelReady) return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Entry save',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    vibrationPattern: [0, 200, 100, 200],
    enableVibrate: true,
    lightColor: '#0F766E',
  });
  channelReady = true;
}

async function ensureCategory(cashLabel: string): Promise<void> {
  // Category ke action labels category ke saath bandhe hote hain, is
  // liye har direction ke liye apni category: bheja = "Cash mil gaya",
  // liya = "Cash de diya".
  const categoryId = `${ENTRY_NOTIFICATION_CATEGORY}-${cashLabel}`;
  await Notifications.setNotificationCategoryAsync(categoryId, [
    {
      identifier: ACTION_CASH_CONFIRM,
      buttonTitle: cashLabel === 'mil-gaya' ? 'Cash mil gaya' : 'Cash de diya',
      options: { opensAppToForeground: false },
    },
    {
      identifier: ACTION_UDHAAR,
      buttonTitle: 'Udhaar',
      options: { opensAppToForeground: false },
    },
  ]);
}

export interface EntryNotificationInput {
  transaction: Transaction;
  pending: PendingConfirmation | null;
  /** Khata jis mein len-den hua — naam specific bank/wallet ka hoga. */
  account: Account | undefined;
}

/**
 * Save shuda auto-detect entry ki notification shade mein bhejo.
 * Sirf commission wali entry (pending nahi) par bhi khabar jati hai,
 * lekin action button nahi hote. Fail ho to khamoshi — entry pehle
 * hi save hai, notification usay rok nahi sakti.
 */
export async function notifyEntrySaved(
  input: EntryNotificationInput,
): Promise<void> {
  const { transaction, pending, account } = input;
  const accountName = account?.name ?? 'Khata';
  const isOut = transaction.kind === 'send';
  const body =
    `Entry save ho gayi — ${formatRs(transaction.amount)} ` +
    `${isOut ? 'bheje gaye' : 'receive hue'} (${accountName})`;

  if (!supported) {
    console.log('[notifications] (web/Expo Go no-op)', body);
    return;
  }
  try {
    setupEntryNotifications();
    await ensureEntryChannel();
    const permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) {
      console.log('[notifications] permission nahi, notification nahi gayi');
      return;
    }
    const cashLabel = isOut ? 'mil-gaya' : 'de-diya';
    if (pending) await ensureCategory(cashLabel);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Digital Munshi',
        body,
        sound: 'default',
        data: {
          entryId: transaction.id,
          pendingId: pending?.id ?? null,
        },
        ...(pending
          ? { categoryIdentifier: `${ENTRY_NOTIFICATION_CATEGORY}-${cashLabel}` }
          : {}),
      },
      // Android par channel trigger se lagta hai; content wala
      // channelId ignore ho kar fallback (silent) channel par jata tha.
      trigger:
        Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
    });
  } catch (error) {
    console.log('[notifications] notification nahi gayi', error);
  }
}

export interface EntryNotificationHandlers {
  confirmPending: (pendingId: string) => void;
  markPendingUdhaar: (pendingId: string) => void;
}

/**
 * Notification ke button dabne par: "Cash mil gaya/de diya" pending
 * confirm karta hai, "Udhaar" udhaar mein daal deta hai — app khole
 * baghair. Notification shade se hat jati hai. Wapas: unsubscribe.
 */
export function listenEntryNotificationResponses(
  handlers: EntryNotificationHandlers,
): () => void {
  if (!supported) return () => {};
  try {
    const subscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data as {
          entryId?: string;
          pendingId?: string | null;
        };
        const pendingId = data?.pendingId;
        if (!pendingId) return;
        if (response.actionIdentifier === ACTION_CASH_CONFIRM) {
          handlers.confirmPending(pendingId);
        } else if (response.actionIdentifier === ACTION_UDHAAR) {
          handlers.markPendingUdhaar(pendingId);
        } else {
          return;
        }
        Notifications.dismissNotificationAsync(
          response.notification.request.identifier,
        ).catch(() => {});
      });
    return () => subscription.remove();
  } catch (error) {
    console.log('[notifications] response listener nahi laga', error);
    return () => {};
  }
}

