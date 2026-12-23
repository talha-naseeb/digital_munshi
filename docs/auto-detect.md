# Auto-detect (SMS / notification / email)

Semi-auto model: digital len-den khud detect hota hai, physical cash
ek tap se confirm hota hai ("Cash mil gaya / de diya" — Home ki
pending cards). **OTP wala message kabhi nahi parha jata** — native
side par bhi, parser mein bhi, sab se pehla check OTP guard hai; OTP
message forward/save/log nahi hota.

## Abhi kya tayyar hai (bina device ke)

| Hissa | File | Haalat |
| --- | --- | --- |
| Parser | `src/features/detect/parser.ts` | Easypaisa, JazzCash, NayaPay, SadaPay, generic bank alert. Provider, direction (bheja/liya), rakam, number/naam, message wali fee, company deduction, commission, balance, Trx/Reference id, waqt — jo mile. Confidence high/medium; samajh na aaye to `unrecognized` (entry nahi banti). |
| OTP guard | parser + `modules/.../OtpGuard.kt` | Sab se pehle. OTP / one-time code / verification code wala message wahin ruk jata hai. |
| Dedupe | `src/features/detect/ingest.ts` | Trx id ho to us se, warna provider+direction+rakam+number fingerprint 15 minute window mein. Keys SQLite mein save hoti hain (`detectSeen`), restart/backup-restore ke baad bhi duplicate nahi judta. |
| Ingest pipeline | `src/features/detect/ingest.ts` + store `ingestDetected` | Entry + pending cash confirmation banti hai; customer fee fee-settings rate se pro-rata (rate entry par likha jata hai, purani entry nahi badalti); message wali fee/deduction aur commission alag lines; wallet + drawer + Expected Cash update; sab SQLite auto-save se save. Settings ke toggles (SMS/notification/email) pipeline ko chalate hain — band ho to message ignore. Sirf-commission message par pending nahi banta. |
| Fixtures + tests | `src/features/detect/fixtures.ts`, `tests/detect.test.ts` | **ASSUMED FORMATS** (neeche dekhein). `npm test` — node ka built-in runner, 34 tests. |
| Test message box | Settings screen | "Test message check karein (sirf testing)" — message chipkao, asal pipeline se entry banti hai. Phone attach kar ke real SMS yahin check hoga. |
| Native scaffold | `modules/digital-munshi-detect/`, `plugins/withDigitalMunshiDetect.js` | Kotlin SMS receiver + NotificationListenerService + Expo module + manifest permissions. **Build nahi chalaya gaya**, app mein import nahi hota, web/Expo Go par asar nahi. |
| JS bridge interface | `src/features/detect/native-bridge.ts` | `startAutoDetect(nativeModule, ingest)` — device stage par `_layout` se wire hoga. |

Hisaab ke usool ingest mein wahi hain jo manual entries ke hain:
bhejne par wallet se amount + deduction gaya (commission aaya),
drawer/Expected Cash mein amount + customer fee aana hai; lene par
wallet mein amount − deduction + commission, drawer se amount −
customer fee dena hai. Balances entry ke waqt update hote hain, cash
confirm sirf status badalta hai; din band par ginna hua cash Expected
Cash se milaya jata hai. Message mein likha balance (`balanceAfter`)
parse hota hai lekin balance us par zabardasti set nahi hota — delta
hisaab chalta hai (device stage par faisla: SMS balance ko ground
truth manna hai ya nahi).

## ASSUMED FORMATS — asal format confirm karna baqi hai

Fixtures andaazay se banaye gaye hain (aam Pakistani wallet/bank alert
ki shakal). Asal Easypaisa/JazzCash/NayaPay/SadaPay/bank message ki
shakal abhi dekhi nahi gayi. Jab Talha ka phone attach ho:

1. Real transaction kar ke SMS/notification aane dein.
2. Message Settings ke test box mein chipka kar dekhein entry sahi
   banti hai ya nahi (rakam, direction, fee/deduction, number).
3. Asal message `fixtures.ts` mein fixture jodein (apna number hata
   kar; **OTP wala asal message kabhi fixture na banayein** — banawati
   OTP sample pehle se hai).
4. Parser patterns asal format se milayein, `npm test` chalayein.
5. Sender IDs (SMS kis naam/number se aata hai) aur app package naam
   note kar ke native scaffold ki TODO jaghon par likhein.
6. Ye bhi check karein: transaction SMS ke neeche "OTP kisi ko na
   batayein" jaisi warning line to nahi — ho to OTP patterns
   code-bearing shakal tak mehdood karne parenge, warna asal entry
   bhi ignore ho jayegi (abhi hifazat pehle rakhi hai).

## Device stage par baqi kaam (exact list)

1. **Dev build**: `npx expo prebuild` + `npx expo run:android`
   (Expo Go nahi chalega — native module hai). Gradle/Kotlin versions
   asal SDK se confirm; scaffold kabhi compile nahi hua.
2. **Permissions flow**: Settings se SMS permission (RECEIVE_SMS,
   shayad READ_SMS) mangna; notification access ke liye user ko
   system Settings bhejna (`openNotificationAccessSettings` tayyar
   hai scaffold mein) aur wapas aa kar haalat check karna.
3. **Asal formats**: upar wala real-SMS test, sender allowlist,
   package naam, notification ki shakal.
4. **Background/killed app**: app band ho to SMS/notification event
   queue mein rakhna (SharedPreferences) aur app khulne par ingest
   karna — scaffold mein TODO hai. Battery optimization / OEM
   (Xiaomi/Oppo waghera) ki pabandiyan dukaan ke phone par test.
5. **Wiring**: `_layout` mein `startAutoDetect` + store
   `ingestDetected`; toggle band ho to native listener bhi band
   rakhna behtar hai (pipeline waise bhi ignore karti hai).
6. **Email detect**: abhi sirf pipeline mein hai (toggle + parser).
   Asal email parhna alag raasta hai (Gmail/IMAP) — faisla baqi hai
   ke chahiye bhi ya nahi; bank SMS/notification kaafi ho sakta hai.
7. **Play policy note**: app private-use hai, Play Store par nahi
   jayegi — SMS/notification access ki Play pabandiyan laagu nahi.
   APK seedha dukaan ke phone mein install hoga. Agar kabhi Play par
   jana para to SMS permission ki policy declaration lagegi.
8. **Retailer/agent farq**: chachu ka account retailer/agent hai ya
   aam — commission/deduction message ki shakal usi se confirm hogi.

## Tests

```bash
npm test          # node --test tests/*.test.ts — 34 tests
npx tsc --noEmit  # type check
```

Parser/ingest pure TypeScript hain (React Native import nahi), is
liye node mein seedha test hotay hain. `.ts` extension walay import
isi liye hain (`allowImportingTsExtensions` tsconfig mein).

## Entry-save notification (shade wali khabar)

Talha ki manzoori 2026-12-23: auto-detect entry save hote hi Digital
Munshi apni khud ki Android notification shade mein bhejti hai
(Snapchat/Instagram ki tarah upar se swipe par dikhti hai):

    Digital Munshi
    Entry save ho gayi — Rs 50,000 receive hue (Bank Alfalah)
    [ Cash de diya ]  [ Udhaar ]

- Bheji hui entry par button "Cash mil gaya", receive par
  "Cash de diya"; doosra button hamesha "Udhaar" (cash nahi hila,
  drawer farq wapas, udhaar list mein baqi rakam).
- Code: `src/features/detect/notifications.ts` (expo-notifications,
  local notification — server/push nahi), store `ingestDetected` se
  bhejti hai, button ka jawab `_layout` listener se store
  `confirmPending` / `markPendingUdhaar` chalata hai, app khole
  baghair. Settings mein toggle "Entry save ki notification"
  (on karne par permission mangti hai).
- Web/Expo Go par no-op hai (crash nahi, console note). Asal asar
  device build (APK/dev build) mein: Android 13+ notification
  permission, channel "Entry save". Killed-app haalat mein entry
  bane to notification usi waqt jayegi jab ingest chale (queue
  wala hissa device stage ka hai).
