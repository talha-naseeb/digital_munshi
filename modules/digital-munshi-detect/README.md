# digital-munshi-detect (native module) — SCAFFOLD

SMS receiver + NotificationListenerService ka Expo native module.
**Abhi scaffold hai** — koi build nahi chalaya gaya, app mein kahin
import nahi hota, web/Expo Go par koi asar nahi. Device stage par dev
build ke saath ye asal chalega. Poori tafseel: `docs/auto-detect.md`.

## Files

- `expo-module.config.json` — Expo autolinking (sirf Android).
- `android/src/main/AndroidManifest.xml` — RECEIVE_SMS/READ_SMS
  permissions, SMS receiver, notification listener service.
  Dev build (prebuild) par app manifest mein merge hoga.
- `android/.../OtpGuard.kt` — OTP guard native side par bhi sab se
  pehle. OTP message JS tak forward nahi hota, log/save nahi hota.
- `android/.../SmsReceiver.kt` — transaction SMS; asal sender IDs
  device par confirm kar ke allowlist lagani hai (TODO wahan likha hai).
- `android/.../DetectNotificationListener.kt` — wallet/bank app ki
  notification; package naam abhi andaazay hain (TODO).
- `android/.../DetectEventBus.kt` — receiver/service se module tak
  event. App killed honay par queue abhi nahi hai (TODO).
- `android/.../DigitalMunshiDetectModule.kt` — Expo module: events
  `onSmsReceived` / `onNotificationReceived`, SMS permission,
  notification access ki haalat/setting.
- `src/index.ts` — JS darwaza; interface
  `src/features/detect/native-bridge.ts` mein hai.

## Device stage par

1. `npx expo prebuild` + dev build (Expo Go nahi chalega).
2. Asal sender IDs aur app package naam Talha ke phone se confirm.
3. Permission flow Settings screen se jodein (SMS permission +
   notification access ki setting).
4. App killed/background queue mukammal karein.
5. `_layout` mein `startAutoDetect` wire karein.
