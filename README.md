# Digital Munshi

**Roz ka hisaab, bina register.**

EasyPaisa/JazzCash cash-transfer dukaan ke liye private-use Android app.
Har transaction auto-detect hogi (SMS / app notification / email), cash ek tap
se confirm hoga, aur raat ko drawer ka cash Expected Cash se milaya jayega.

> **Status:** Saari screens tayyar hain aur data asal mein save hota hai —
> phone par expo-sqlite (web par bhi SQLite wasm, na chale to browser
> storage fallback). Pehli dafa sample seed ek dafa save hota hai (Home par
> note dikhta hai, pehli asal entry par hat jata hai); Settings se sample
> par wapas ya saara data saaf kar ke zero se shuru kar sakte hain.
> Auto-detect ka parser/dedupe/ingest pipeline aur tests tayyar hain
> (Settings mein test message box bhi hai); phone se asal
> SMS/notification wiring device stage par hogi — us ke liye native
> module (scaffold `modules/digital-munshi-detect/` mein hai) lagega,
> is liye **Expo Go nahi chalega**, development build banana parega.
> Tafseel: `docs/auto-detect.md`.

## Stack

Expo (React Native + TypeScript) + Expo Router.

| Library | Kyun |
| --- | --- |
| `nativewind` + `tailwindcss` | Tailwind styling. Brand rang `tailwind.config.js` mein hain: deep teal (`primary`), amber (`accent`), off-white (`cream`). |
| `react-hook-form` + `zod` + `@hookform/resolvers` | Forms aur validation (dukaan setup, fee settings, manual entry). Schema zod mein, form RHF se. |
| `zustand` | Halki-phulki global state (accounts, pending confirmations, fee rates). |
| `expo-sqlite` | Local database phone ke andar. Koi server nahi, data dukaan ke phone mein hi rehta hai. |
| `@gorhom/bottom-sheet` + `react-native-reanimated` + `react-native-gesture-handler` | Neeche se khulne wala account selector (native dropdown ki jagah). |
| `lucide-react-native` + `react-native-svg` | Icons. |
| `date-fns` | Tareekh/waqt formatting (reports, din band). |

## Hisaab ke usool (design se)

- **Expected Cash** home screen ka sab se bara number hai — drawer mein kitna
  cash hona chahiye.
- **Customer fee** user khud set karta hai, har Rs 1,000 ke peechay, pro-rata
  (rate Rs 10 ho to Rs 1,500 par fee Rs 15). Bhejne aur lene ke **alag rates**
  hain. Rate badalne se purani entries nahi badaltin.
- **Company deduction** (Easypaisa/JazzCash) hamesha apni alag line mein.
- **Munafa** = customer fees + company commission − company deduction − kharcha.
- Drawer ↔ bank/wallet transfer munafa nahi hota, sirf khaata badalta hai.
- **OTP messages kabhi nahi parhe jayenge** — auto-detect unhein ignore karega.

## Folder structure

```
src/
  app/                  Expo Router routes (_layout, index = home)
  components/shared/    Shared UI: Button, Card, Input, Chip, AccountIcon,
                        BottomSheetSelector, ScreenHeader
                        (ek shared/dynamic component — har case ke liye nayi file nahi)
  features/             Feature-wise code (home/sections.tsx, detect/ = auto-detect parser+ingest, ...)
  lib/                  types, format (Rs/fee hisaab), sample-data (pehli dafa ka seed), db (SQLite persistence + web fallback)
  store/                Zustand store
  theme/                Brand colors (raw values jahan className na chale)
```

## Chalana

```bash
npm install
npx expo start
npm test               # auto-detect parser/ingest tests (node runner)
```

Type check:

```bash
npx tsc --noEmit
```

## Aage ka kaam (end par)

1. Baqi screens design ke mutabiq: aaj ka hisaab, mere khate, din band,
   fee settings, dukaan setup, reports, udhaar, settings.
   (Bottom tabs tayyar hain: Home, Hisaab, Khate, Din Band, Menu —
   Home ke ilawa abhi placeholder screens hain.)
2. ~~Account logos~~ — ho gaya: asal JazzCash/Easypaisa/SadaPay/NayaPay
   logos assets/accounts/ mein hain, app logo (Register/Khata) bhi lag gaya.
3. **Native module (Kotlin):** SMS receiver + NotificationListenerService
   ka scaffold tayyar hai (`modules/digital-munshi-detect/`), parser/
   dedupe/ingest pipeline aur tests bhi (`docs/auto-detect.md`).
   Device stage par asal formats Talha ke phone se confirm kar ke dev
   build lagega:

   ```bash
   npx expo prebuild
   npx expo run:android
   ```

   Phir APK bana kar seedha dukaan ke phone mein install hoga (Play Store nahi).
