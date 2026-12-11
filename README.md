# Pocket PDA — Mark IV (`v4.1.10`)

**Pocket PDA — Mark IV (`v4.1.10`)** is a private, offline-first personal study companion, PDF library, academic studio, Holy Bible & prayer suite, 6-mode graphing calculator, 4-game Thinking Parlor (3-Book, 9-Trial *Palm Folio Trilogy*), universal file workbench, NEXRAD weather room, and zero-knowledge encrypted cross-device organizer for **Android (`com.olira45.pocketlibrary`, `versionCode 23`)** and **Web / PWA**.

* **Live Web / PWA & Worker:** https://pocket-library.o-lira45.workers.dev
* **GitHub:** `olira45/PocketPDA` (`main`) | **Owner's Manual:** `FieldManualModal.tsx` (`EN / ES / FR`) | **License:** MIT

## Verified Footprint (`v4.1.10`)
| Artifact / Folder | Size | Notes |
| --- | --- | --- |
| `public/packs/bible-full.json` | **4.1 MB** | 66-book Bible (31,102 verses, 1,189 chapters) |
| `public/packs/lexicon-academic.json` | **7.5 MB** | 40,000+ trilingual EN / ES / FR academic lexicon entries |
| `public/packs/learning-primers.json` | **26 KB** | 6 foundational subject primers |
| `public/packs/` total | **12 MB** | Excluded from SW Cache Storage to prevent IndexedDB duplication |
| `dist/` total production build | **16 MB** | Built web shell (~3.49 MB) + offline packs + PDF worker |
| `android/app/build/outputs/apk/debug/app-debug.apk` | **91 MB** | Android APK with baked `assets/www/`, ML Kit OCR/Ink & native widget |

## Core Features Added & Hardened in Mark IV (`v4.1.10`)
1. **Quick Note & Scan (`Pda.tsx`, `PhotoScanSheet.tsx`, `AudioRecorderBar.tsx`, `InkPad.tsx`):** Giant Ink Pad, Audio Bar, Templates & rare tools (`More Tools` drawer) start collapsed. Clean 4-button bar (`Type` | `Snap & Scan Notes` | `Record Lecture` | `Draw / Ink`) sits right below Note Title; photos shrink to max `960px` JPEG with editable extracted text.
2. **Real Sunday Sabbath & 6-Day Mon–Sat Pacing (`sabbath.ts`, `SundaySabbathBanner.tsx`, `SabbathRestCurtain.tsx`, `AcademicStudioModal.tsx`, `LearningHubModal.tsx`, `CalendarRoom.tsx`):** Selectable Sunday rest hours (`8–8`, `9–9`, `10–10`, `Manual`) + 1-tap Emergency Override. Calm rest curtain pauses heavy drills while Bible, Prayers, Stillness, Notes & Read-Only Monday Calendar stay open; Syllabus Planner schedules Mon–Sat (`Plan Mon–Sat Study Blocks`).
3. **Zero-Knowledge Live Sync (`live-sync.ts`, `worker/index.ts`):** Client-side AES-256-GCM across **14 slots** (`pda-tasks`, `pda-events`, `pda-reminders`, `pda-notes`, `pda-contacts`, `pda-sessions`, `wednesday-thread`, `wednesday-memory`, `stillness-state`, `academic-state`, `shelf-bookmarks`, `prefs-spiritual`, `palm-folio`, `modular-frame`) with Home **`● Live Synced`** badge.
4. **Offline Cyber Judo Shield (`CyberJudoShield.tsx`):** 100% local link/QR tracker stripper, passphrase strength meter, and security posture checklist.
5. **True Full-Code USB-C Ark (`scripts/ark.mjs`, `scripts/ark-core.mjs`, `UsbArkCard.tsx`):** `npm run ark` copies source code, full Git `bundle`, offline vaults & live build with SHA-256 tamper seal (`npm run ark:verify`).
6. **Outer Widgets & Shortcuts (`PocketWidgetProvider.java`, `shortcuts.xml`, `public/manifest.json`, `FloatingMiniWidget.tsx`, `ModularEmptyFrameWidget.tsx`):** Synced Desk Frame, Pixelbook Floating Mini-Widget, native Android Home-Screen Wallpaper Widget & `Snap & Scan Note` app-icon shortcut.
7. **Tester Feedback, Gemini/Drive Export & Demo Mode (`FeedbackModal.tsx`, `ExportBridgeButton.tsx`, `export-bridge.ts`, `demo-safe.ts`, `SettingsModal.tsx`):** 1-tap Feedback (`/api/feedback` + `olira@cbu.edu`), 2-tap `.md`/`.txt`/`.csv` Export for Gemini/Drive, CBU Demo-Safe switch, and `Refresh App Update (Keep My Data)`.
8. **W.E.D.N.E.S.D.A.Y. & Palm Folio Trilogy (`wednesday*.ts`, `PalmFolioTrilogy.tsx`, `PalmFolioTools.tsx`, `palmFolioData.ts`, `palmFolioAudio.ts`, `PalmFolioSymbols.tsx`):** Male pronouns (`he/him`), docked `Ask Wednesday` room pill, progressive ratchet Trial 1 (`SEEK LIGHT` ↔ `VIJQ SQPRE`), 26-letter playable Morse Compendium, Free-Practice Telegraph Key & clean audio teardown.

## Cloudflare Worker Routes (`worker/index.ts` & `wrangler.jsonc`)
* `GET /api/sync/ping` — Live Sync health (`cloudflare-do-sqlite`)
* `GET /api/sync/:vaultId/pull?since=<ms>` & `POST /api/sync/:vaultId/push` — Encrypted slot sync (`PocketSyncVault` DO)
* `WS /api/sync/:vaultId/ws?deviceId=<id>` — Hibernatable WebSocket live sync ping
* `POST /api/feedback` & `GET /api/feedback` — Founder's Tester Feedback Dropbox (`founder-feedback-dropbox-v1`)
* `/*` — Static SPA assets (`./dist` via `ASSETS`)

## Storage Keys, IndexedDB & Cache Map
* **`localStorage`:** `pocket-library-pda-v1`, `pocket-library-study-prefs-v1`, `pocket-library-education-stage-v1`, `pocket-library-gemini-key`, `pocket-library-display-prefs-v1`, `pocket-library-sync-tombstones-v1`, `pocket-library-dismissed-due-v1`, `pocket-library-schema-meta-v1`, `pocket-library-lang`, `pocket-library-theme-mode`, `pocket-library-theme`, `pocket-library-live-sync-key-v1`, `pocket-library-device-id-v1`, `pocket-library-live-sync-meta-v1`, `pocket-library-cloud-sync-v1`, `pocket-library-last-external-backup-v1`, `pocket-library-shelf-bookmarks-v1`, `pocket-library-reader-prefs`, `pocket-pda-seen-build-at-v1`, `pocket-pda-ota-origin-v1`, `pocket-library-prayer-loc-v1`, `pocket-library-aladhan-cache-v1`, `pocket-library-bible-cache-v1`, `pocket-library-bible-thread-v1`, `pocket-library-liturgy-prefs-v1`, `pocket-library-quiet-focus-v1`, `pocket-sabbath-prefs-v1`, `pocket-sabbath-rhythm-v1-<YYYY-MM-DD>`, `pocket-sabbath-dismissed-<YYYY-MM-DD>`, `pocket-library-flashcards-v1`, `pocket-library-exam-goals-v1`, `pocket-library-subject-books-v1`, `pocket-library-dict-cache-v2`, `pocket-library-word-history-v2`, `pocket-library-parked-thoughts-v1`, `pocket-library-stillness-log-v1`, `pocket-library-habits-v1`, `pocket-library-wednesday-memory-v1`, `pocket-library-wednesday-prefs-v1`, `pocket-library-bubble-pos-v2`, `pocket-wednesday-vocation-v1`, `pocket-pda-draft-wednesday-q`, `pocket-pda-draft-memory`, `pocket-pda-draft-note-v1`, `pocket-library-chess-v1`, `pocket-library-words-game-v1`, `pocket-library-poetry-game-v1`, `pocket-library-hermetic-game-v1`, `pocket-palm-folio-trilogy-v1`, `pocket-pda-modular-frame-v1`, `pocket-pda-mini-widget-popped-v1`, `pocket-pda-demo-safe-v1`, `pocket-cyber-judo-hygiene-v1`, `pocket-library-calc-history-v1`, `pocket-library-calc-mem-v1`, `pocket-library-favorite-teams-v1`, `pocket-library-system-check-tested-v1`, `pocket-library-usage-v1`, `pocket-pda-weather-loc-v1`, `pocket-pda-weather-cache-fallback-v1`
* **`IndexedDB`:** `pocket-library`, `pocket-library-files-v1`, `pocket-library-search-index`, `pocket-offline-vault-v2`, `pocket-recovery-snapshots-v1`, `pocket-note-media-db`, `pocket-source-index-db`, `pocket-weather-db-v1`, `pocket-wednesday-desk-db`
* **`sessionStorage` / `CacheStorage`:** `pocket-jump-page`, `pocket-pending-wednesday-action`, `pocket-pda-share-v1`

## Every-File Repository Blueprint (`v4.1.10`)
* **Root:** `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `wrangler.jsonc`, `README.md`, `LICENSE`, `.gitignore`
* **`src/` & `src/pages/`:** `main.tsx`, `App.tsx`, `index.css`, `pages/Pda.tsx`, `pages/Library.tsx`, `pages/Reader.tsx`
* **`src/components/` (49):** `AcademicStudioModal.tsx`, `AudioRecorderBar.tsx`, `BackupModal.tsx`, `BibleModal.tsx`, `BookEditor.tsx`, `BrassDecoderWheel.tsx`, `CalculatorModal.tsx`, `CalendarRoom.tsx`, `CameraMeasurePanel.tsx`, `CarrySyncCard.tsx`, `CipherMakerDrawer.tsx`, `CyberJudoShield.tsx`, `DictionaryModal.tsx`, `ExportBridgeButton.tsx`, `FeedbackModal.tsx`, `FieldManualModal.tsx`, `FloatingMiniWidget.tsx`, `FloatingWednesdayBubble.tsx`, `HorizonRoutePicker.tsx`, `InkPad.tsx`, `LearningHubModal.tsx`, `LiveSyncCard.tsx`, `ModularEmptyFrameWidget.tsx`, `MonteCarloSimPanel.tsx`, `NotesMajorMinorScanner.tsx`, `PalmFolioSymbols.tsx`, `PalmFolioTools.tsx`, `PalmFolioTrilogy.tsx`, `PhotoScanSheet.tsx`, `SabbathRestCurtain.tsx`, `SettingsModal.tsx`, `ShareSheetModal.tsx`, `SourceNotebookPanel.tsx`, `SpatialRoomShell.tsx`, `StillnessStudioModal.tsx`, `StudyHelperModal.tsx`, `SundaySabbathBanner.tsx`, `SystemCheckModal.tsx`, `Torah613Tab.tsx`, `UniversalSuiteModal.tsx`, `UsageInsightsModal.tsx`, `UsbArkCard.tsx`, `WeatherRoom.tsx`, `WednesdayGameEmblems.tsx`, `WednesdayParlor.tsx`, `WednesdayRichText.tsx`, `WednesdayVocationalSpine.tsx`, `WwjdTab.tsx`, `palmFolioAudio.ts`, `palmFolioData.ts`
* **`src/lib/` (40):** `academic-db.ts`, `bible-prayer.ts`, `calculator-engine.ts`, `camera-measure.ts`, `cloud-sync.ts`, `demo-safe.ts`, `desk-context-digest.ts`, `desk-sync.ts`, `dictionary.ts`, `document-forge.ts`, `export-bridge.ts`, `favorite-teams.ts`, `files-vault.ts`, `global-search.ts`, `i18n.tsx`, `importers.ts`, `keyboard-hub.ts`, `learning-hub.ts`, `library-db.ts`, `live-sync.ts`, `media-vault.ts`, `modular-frame.ts`, `monte-carlo.ts`, `office-suite.ts`, `offline-html-export.ts`, `offline-packs.ts`, `pda-db.ts`, `pdf-tools.ts`, `platform-bridge.ts`, `psychology-core.ts`, `qr-code.ts`, `sabbath.ts`, `schedule-unified.ts`, `source-notebook.ts`, `stillness-audio.ts`, `storage-migrations.ts`, `study-helper.ts`, `system-check.ts`, `theme.tsx`, `torah-613.ts`, `update-checker.ts`, `usage-tracker.ts`, `voice-service.ts`, `weather-service.ts`, `wednesday-chess.ts`, `wednesday-desk.ts`, `wednesday-formation.ts`, `wednesday-hermetic-game.ts`, `wednesday-memory.ts`, `wednesday-offline-nlp.ts`, `wednesday-poetry.ts`, `wednesday-words.ts`, `wednesday.ts`, `wwjd-teachings.ts`, `zip-suite.ts`
* **`worker/`:** `worker/index.ts`, `worker/wednesday-rabbit.ts`
* **`android/app/src/main/`:** `AndroidManifest.xml`, `java/com/olira45/pocketlibrary/{BootReceiver.java,LocalFileProvider.java,MainActivity.java,PocketWidgetProvider.java,ReminderReceiver.java}`, `res/{drawable/widget_*.xml,layout/pocket_widget.xml,xml/pocket_widget_info.xml,xml/shortcuts.xml,values/strings.xml,mipmap-xxxhdpi/ic_launcher.png}`
* **`public/`, `scripts/`, `tests/`:** `public/{icon-192.png,icon-512.png,manifest.json,sw.js,version.json,packs/*}`, `scripts/{ark-core.mjs,ark.mjs,build-apk.sh,build-offline-packs.mjs,make-icons.mjs,run-tests.mjs,stamp-sw-precache.mjs,write-ota-manifest.mjs,write-version.mjs}`, `tests/{foundation.test.ts,mark2-guardrails.test.ts,palm-folio.test.ts}`

## Key Commands
- `npm run dev` — Local Vite dev server
- `npx tsc --noEmit` — Strict TypeScript check
- `npm test` — Full automated test suite
- `npm run build` — Production build + stamp `sw.js` & `ota-manifest.json`
- `npx wrangler deploy` — Deploy Worker & `dist/` to Cloudflare
- `npm run ark` — Full-code USB-C Ark backup with SHA-256 seal
- `npm run ark:verify -- <ark-folder>` — Verify USB-C Ark integrity
- `./scripts/build-apk.sh` — Build standalone Android `app-debug.apk`

## One Core, Every Screen (`v4.1.10`)
- **Nvidia Shield TV:** `LEANBACK_LAUNCHER`, landscape `tv_banner.png`, crisp D-pad `:focus-visible` rings, and 10-foot `html.tv-mode` scaling.
- **Native Pixel Integration:** Live `PocketWidgetProvider.java` home-screen desk widget sync plus Google Assistant / Gemini `OPEN_APP_FEATURE` App Actions in `shortcuts.xml`.
- **Bootable SD-Card Pocket OS:** Offline Linux kiosk blueprint in `docs/POCKET_OS_SD_BLUEPRINT.md` and `npm run pocket-os:prep` (`scripts/prep-pocket-os.mjs`).
