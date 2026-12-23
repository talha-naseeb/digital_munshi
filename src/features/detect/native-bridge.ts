import type { DetectInput } from './parser.ts';

/**
 * Native bridge ka JS interface — device stage par
 * modules/digital-munshi-detect (Kotlin scaffold) is interface ko
 * poora karega. Ye file abhi app mein kahin import nahi hoti, taake
 * web bundle par koi asar na paray. Device stage par _layout mein:
 *
 *   import DigitalMunshiDetect from 'digital-munshi-detect';
 *   startAutoDetect(DigitalMunshiDetect, (input) =>
 *     useAppStore.getState().ingestDetected(input),
 *   );
 *
 * OTP usool yahan bhi: native side OTP message forward hi nahi karti,
 * aur ingest pipeline bhi sab se pehle OTP guard chalati hai.
 */

export interface NativeSmsEvent {
  sender: string;
  body: string;
  /** Message ka waqt (ms since epoch). */
  timestamp: number;
}

export interface NativeNotificationEvent {
  /** App ka package naam, misal com.ptcl.easypaisa (asal naam device par confirm). */
  packageName: string;
  title: string;
  text: string;
  timestamp: number;
}

export interface DigitalMunshiDetectNativeModule {
  /** SMS permission mangna (RECEIVE_SMS / READ_SMS) — sirf device stage par. */
  requestSmsPermission(): Promise<boolean>;
  /** Notification access on hai ya nahi (system setting hai, permission nahi). */
  isNotificationAccessGranted(): Promise<boolean>;
  /** Notification access ki system setting kholo. */
  openNotificationAccessSettings(): Promise<void>;
  /** App band honay ke doran queue hue events (ek dafa milte hain). */
  drainQueuedEvents(): Promise<
    Array<
      | { kind: 'sms'; sender: string; body: string; timestamp: number }
      | {
          kind: 'notification';
          packageName: string;
          title: string;
          text: string;
          timestamp: number;
        }
    >
  >;
  addListener(
    event: 'onSmsReceived',
    listener: (event: NativeSmsEvent) => void,
  ): { remove(): void };
  addListener(
    event: 'onNotificationReceived',
    listener: (event: NativeNotificationEvent) => void,
  ): { remove(): void };
}

/**
 * Native events ko ingest pipeline se jodo. Wapas band karne wala
 * function milta hai. Email detect native module se nahi aata —
 * woh baad ka alag raasta hai (docs/auto-detect.md).
 */
/** Android asal build mein native module, warna null (web/Expo Go). */
export function getNativeDetectModule(): DigitalMunshiDetectNativeModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('../../../modules/digital-munshi-detect/src').default;
  } catch {
    return null;
  }
}

export function startAutoDetect(
  nativeModule: DigitalMunshiDetectNativeModule,
  ingest: (input: DetectInput) => void,
): () => void {
  const smsSubscription = nativeModule.addListener(
    'onSmsReceived',
    (event) => {
      ingest({
        source: 'sms',
        sender: event.sender,
        text: event.body,
        receivedAt: event.timestamp,
      });
    },
  );
  const notificationSubscription = nativeModule.addListener(
    'onNotificationReceived',
    (event) => {
      ingest({
        source: 'notification',
        sender: event.packageName,
        text: `${event.title} ${event.text}`.trim(),
        receivedAt: event.timestamp,
      });
    },
  );
  // App band honay ke doran aaye events queue se nikaal kar ingest karo.
  nativeModule
    .drainQueuedEvents()
    .then((queued) => {
      for (const event of queued) {
        if (event.kind === 'sms') {
          ingest({
            source: 'sms',
            sender: event.sender,
            text: event.body,
            receivedAt: event.timestamp,
          });
        } else {
          ingest({
            source: 'notification',
            sender: event.packageName,
            text: `${event.title} ${event.text}`.trim(),
            receivedAt: event.timestamp,
          });
        }
      }
    })
    .catch(() => {
      // Queue na mile to live events phir bhi chalte hain.
    });
  return () => {
    smsSubscription.remove();
    notificationSubscription.remove();
  };
}
