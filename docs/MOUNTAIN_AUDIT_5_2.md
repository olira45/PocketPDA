# Pocket PDA — Mark 5.2.0 Ground-Up Mountain Audit (Baseline v6.1.0)

## 1. Whole-App Inventory
- **UI Surfaces (`src/pages` + `src/components`):** 68 total (62 major rooms/modals >= 120 lines)
- **Core Libraries (`src/lib`):** 80 modules
- **Automated Test Suite (`tests/`):** 6 files, 94 test cases
- **Registry Coverage (`src/lib/app-registry.ts`):** 21 declared rooms (room.home_desk, room.library_shelf, room.book_reader, room.holy_bible, room.calendar, room.weather, room.calculator, room.dictionary, room.academic_studio, room.learning_hub, room.stillness_studio, room.study_helper, room.universal_suite, room.wednesday_parlor, room.palm_folio, room.kid_arcade, room.genesis_storybook, room.kid_chalkboard, room.field_manual, room.settings, room.diagnostics_omnitrix) · 28 cartridges
- **TinpetBus Capabilities Detected:** 30
- **Storage Vault Keys Detected:** 11
- **React.lazy Violations:** 0

## 2. Four-Nations & Shared-Tech Parity Across Major Surfaces (>= 120 lines)
- **Shells:** SpatialRoomShell=19 | Protected=1 | Legacy/Custom=42
- **Shared Tech:** Theme/Night=51/62 | i18n(EN/ES/FR)=34/62 | Voice=20/62 | Audio/SFX=7/62 | Keyboard=23/62
- **Kernel & 64-Bit:** TinpetBus=25/62 | Engine64Bit=4/62
- **Four Nations Direct Hooks:** Water(Android)=10 | Air(Kiosk/Dock)=6 | Earth(ShieldTV)=23 | Fire(CarDesk)=26

## 3. Room-by-Room Parity Matrix (Major Surfaces)
| Component | Lines | Shell | Bus | 64b | i18n | Dark | Voice | SFX | Keys | TV | Car | Dock | APK |
| :--- | ---: | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| Library | 603 | Legacy | . | . | Y | Y | . | . | . | . | . | . | . |
| Pda | 5453 | Spatial | Y | . | Y | Y | Y | . | Y | Y | Y | . | Y |
| Reader | 1653 | Legacy | . | . | . | Y | Y | . | Y | . | . | . | Y |
| AcademicStudioHelpDrawer | 306 | Legacy | . | . | . | Y | . | . | . | . | . | . | . |
| AcademicStudioModal | 1180 | Spatial | Y | . | Y | Y | Y | . | Y | Y | Y | . | . |
| AdultConstellationStudio | 861 | Legacy | . | . | . | Y | . | . | . | . | . | . | . |
| AudioRecorderBar | 272 | Legacy | . | . | . | Y | Y | . | . | . | . | . | . |
| BibleModal | 946 | Spatial | Y | . | Y | Y | Y | . | Y | Y | Y | . | . |
| BookEditor | 224 | Legacy | . | . | . | Y | . | . | . | . | . | . | . |
| BrassDecoderWheel | 268 | Legacy | . | . | . | Y | . | . | . | . | . | . | . |
| CalculatorModal | 1186 | Spatial | Y | . | Y | Y | . | . | Y | Y | Y | . | . |
| CalendarRoom | 1545 | Spatial | Y | . | Y | Y | . | . | Y | Y | Y | . | . |
| CameraMeasurePanel | 422 | Legacy | . | . | Y | Y | . | . | . | . | . | . | . |
| CarArcadeCanvas | 622 | Legacy | . | . | . | . | . | . | . | . | Y | . | . |
| CarDeskA2UIBanner | 148 | Legacy | Y | . | . | . | Y | . | . | . | Y | . | . |
| CarDeskCockpit | 1664 | Legacy | Y | . | . | . | Y | . | Y | Y | Y | Y | . |
| CarrySyncCard | 301 | Legacy | . | . | Y | Y | . | . | . | . | . | . | . |
| ColossalWebDock | 862 | Legacy | Y | . | Y | . | Y | . | Y | Y | Y | Y | . |
| CyberJudoShield | 263 | Legacy | . | . | Y | Y | . | . | . | . | . | . | . |
| DecagonAtariDeck | 194 | Legacy | . | Y | . | . | . | Y | . | . | . | . | . |
| DiagnosticsOmnitrixRoom | 144 | Legacy | Y | Y | . | . | . | Y | . | Y | Y | Y | . |
| DictionaryModal | 451 | Spatial | Y | . | Y | Y | . | . | Y | Y | Y | . | . |
| FeedbackModal | 215 | Legacy | . | . | Y | Y | . | . | . | . | . | . | . |
| FieldManualModal | 421 | Spatial | Y | . | Y | Y | . | . | Y | Y | Y | . | . |
| FloatingMiniWidget | 173 | Legacy | . | . | . | Y | . | . | . | . | . | . | . |
| FloatingWednesdayBubble | 550 | Spatial | Y | . | Y | Y | Y | . | Y | Y | Y | . | . |
| GoldenOrbCompanion | 131 | Legacy | . | . | . | . | Y | . | . | . | . | . | . |
| HouseWelcomeBanner | 163 | Legacy | . | . | . | Y | . | . | . | . | . | . | . |
| InkPad | 271 | Legacy | . | . | . | Y | . | . | . | . | . | . | Y |
| KidGamesHub | 2031 | Legacy | Y | Y | . | Y | . | Y | Y | . | Y | . | . |
| KidModeDesk | 1189 | Legacy | . | . | . | Y | Y | Y | . | . | . | . | . |
| KidShapeTracer | 826 | Legacy | . | . | . | Y | Y | Y | . | . | . | . | . |
| KidStorybook3D | 419 | Protected | . | . | . | Y | Y | Y | . | . | . | . | . |
| LearningHubArtsStudio | 374 | Legacy | . | . | . | Y | Y | . | . | . | . | . | . |
| LearningHubModal | 774 | Spatial | Y | . | Y | Y | . | . | Y | Y | Y | . | . |
| LiveSyncCard | 318 | Legacy | . | . | . | Y | . | . | . | . | . | . | . |
| ModularEmptyFrameWidget | 361 | Legacy | . | . | Y | Y | . | . | . | . | . | . | . |
| MonteCarloSimPanel | 261 | Legacy | . | . | Y | Y | . | . | . | . | . | . | . |
| NotesMajorMinorScanner | 320 | Legacy | . | . | Y | Y | . | . | . | . | . | . | . |
| PalmFolioSymbols | 123 | Legacy | . | . | . | . | . | . | . | . | . | . | . |
| PalmFolioTools | 1865 | Legacy | . | . | . | . | . | . | . | . | . | . | . |
| PalmFolioTrilogy | 993 | Spatial | Y | . | Y | Y | . | . | Y | Y | Y | . | . |
| PhotoScanSheet | 136 | Legacy | . | . | Y | Y | . | . | . | . | . | . | Y |
| SabbathRestCurtain | 136 | Legacy | . | . | Y | Y | . | . | . | . | . | . | . |
| SettingsModal | 1051 | Spatial | Y | . | Y | Y | . | . | Y | Y | Y | Y | Y |
| SettingsTargetTester | 456 | Legacy | Y | . | . | . | Y | . | . | Y | Y | Y | Y |
| ShareSheetModal | 296 | Legacy | . | . | . | Y | . | . | . | . | . | . | Y |
| SourceNotebookPanel | 445 | Legacy | . | . | . | Y | . | . | . | . | . | . | . |
| SpatialRoomShell | 290 | Spatial | Y | . | Y | Y | . | . | Y | Y | Y | . | . |
| StillnessStudioModal | 1815 | Spatial | Y | . | Y | Y | Y | . | Y | Y | Y | . | . |
| StudyHelperModal | 1180 | Spatial | Y | . | Y | Y | Y | . | Y | Y | Y | . | . |
| SundaySabbathBanner | 368 | Legacy | . | . | Y | Y | . | . | . | . | . | . | . |
| SystemCheckModal | 599 | Spatial | Y | . | Y | Y | . | . | Y | Y | Y | . | Y |
| TabletSplitFrame | 170 | Spatial | Y | . | . | Y | . | . | Y | Y | Y | Y | . |
| Torah613Tab | 153 | Legacy | . | . | Y | Y | Y | . | . | . | . | . | . |
| UniversalSuiteModal | 769 | Spatial | Y | . | Y | Y | . | . | Y | Y | Y | . | Y |
| UsbArkCard | 341 | Legacy | . | . | Y | Y | . | . | . | . | . | . | . |
| WeatherRoom | 920 | Spatial | Y | . | Y | Y | . | . | Y | Y | Y | . | Y |
| WednesdayGameEmblems | 141 | Legacy | . | . | . | . | . | . | . | . | . | . | . |
| WednesdayParlor | 1599 | Spatial | Y | Y | Y | Y | Y | Y | Y | Y | Y | . | . |
| WednesdayVocationalSpine | 247 | Legacy | . | . | Y | Y | . | . | . | . | . | . | . |
| WwjdTab | 157 | Legacy | . | . | Y | Y | Y | . | . | . | . | . | . |

## 4. Core Libraries (`src/lib/`)
- `src/lib/academic-db.ts` (475 lines)
- `src/lib/adapters/adb-shield-adapter.ts` (279 lines)
- `src/lib/adapters/nmea-gps-adapter.ts` (353 lines)
- `src/lib/adapters/pocket-station-adapter.ts` (210 lines)
- `src/lib/app-registry.ts` (370 lines)
- `src/lib/arcade-scores.ts` (45 lines)
- `src/lib/audi-q5-profile.ts` (92 lines)
- `src/lib/audio-sideband.ts` (311 lines)
- `src/lib/bible-prayer.ts` (1256 lines)
- `src/lib/calculator-engine.ts` (852 lines)
- `src/lib/camera-measure.ts` (284 lines)
- `src/lib/cloud-sync.ts` (630 lines)
- `src/lib/demo-safe.ts` (147 lines)
- `src/lib/desk-context-digest.ts` (167 lines)
- `src/lib/desk-sync.ts` (199 lines)
- `src/lib/dictionary.ts` (638 lines)
- `src/lib/disclosure-router.ts` (228 lines)
- `src/lib/display-engine.ts` (287 lines)
- `src/lib/document-adapter.ts` (217 lines)
- `src/lib/document-forge.ts` (410 lines)
- `src/lib/engine-64bit.ts` (384 lines)
- `src/lib/export-bridge.ts` (166 lines)
- `src/lib/favorite-teams.ts` (84 lines)
- `src/lib/files-vault.ts` (173 lines)
- `src/lib/global-search.ts` (278 lines)
- `src/lib/i18n.tsx` (1175 lines)
- `src/lib/importers.ts` (312 lines)
- `src/lib/keyboard-hub.ts` (54 lines)
- `src/lib/learning-hub-arts.ts` (336 lines)
- `src/lib/learning-hub.ts` (1225 lines)
- `src/lib/library-db.ts` (108 lines)
- `src/lib/live-sync.ts` (1033 lines)
- `src/lib/medal-state.ts` (430 lines)
- `src/lib/media-vault.ts` (132 lines)
- `src/lib/mmi-focus-engine.ts` (223 lines)
- `src/lib/modular-frame.ts` (173 lines)
- `src/lib/monte-carlo.ts` (232 lines)
- `src/lib/office-suite.ts` (528 lines)
- `src/lib/offline-html-export.ts` (294 lines)
- `src/lib/offline-packs.ts` (595 lines)
- `src/lib/omnitrix-modality.ts` (100 lines)
- `src/lib/pda-db.ts` (701 lines)
- `src/lib/pdf-tools.ts` (66 lines)
- `src/lib/perf-monitor.ts` (282 lines)
- `src/lib/platform-bridge.ts` (171 lines)
- `src/lib/psychology-core.ts` (1225 lines)
- `src/lib/qr-code.ts` (340 lines)
- `src/lib/sabbath.ts` (193 lines)
- `src/lib/schedule-unified.ts` (735 lines)
- `src/lib/sound-fx.ts` (263 lines)
- `src/lib/source-notebook.ts` (474 lines)
- `src/lib/stillness-audio.ts` (422 lines)
- `src/lib/storage-migrations.ts` (96 lines)
- `src/lib/study-helper.ts` (653 lines)
- `src/lib/system-check.ts` (525 lines)
- `src/lib/theme.tsx` (90 lines)
- `src/lib/tinpet-bus.ts` (315 lines)
- `src/lib/tinpet-kernel.ts` (306 lines)
- `src/lib/tinpet-os.ts` (450 lines)
- `src/lib/tinpet-rooms.ts` (361 lines)
- `src/lib/tinpet-runtime.ts` (202 lines)
- `src/lib/torah-613.ts` (57 lines)
- `src/lib/update-checker.ts` (366 lines)
- `src/lib/usage-tracker.ts` (113 lines)
- `src/lib/voice-service-v61.ts` (387 lines)
- `src/lib/voice-service.ts` (888 lines)
- `src/lib/weather-service.ts` (683 lines)
- `src/lib/wednesday-chess.ts` (655 lines)
- `src/lib/wednesday-desk.ts` (376 lines)
- `src/lib/wednesday-formation.ts` (856 lines)
- `src/lib/wednesday-hermetic-game.ts` (279 lines)
- `src/lib/wednesday-identity.ts` (155 lines)
- `src/lib/wednesday-memory.ts` (315 lines)
- `src/lib/wednesday-offline-nlp.ts` (524 lines)
- `src/lib/wednesday-poetry.ts` (497 lines)
- `src/lib/wednesday-veronica.ts` (394 lines)
- `src/lib/wednesday-words.ts` (200 lines)
- `src/lib/wednesday.ts` (2588 lines)
- `src/lib/wwjd-teachings.ts` (167 lines)
- `src/lib/zip-suite.ts` (210 lines)

## 5. Detected TinpetBus Addresses
- `device.gps_ublox.get_fix`
- `device.pocket_station.manifest`
- `device.pocket_station.sync`
- `device.pocket_station.sync_snapshot`
- `device.shield_tv.launch`
- `device.shield_tv.launch_pocket_pda`
- `device.shield_tv.send_dpad`
- `device.shield_tv.status`
- `room.arcade.highscores`
- `room.arcade.launch`
- `room.bible.daily_devotional`
- `room.bible.get_verse`
- `room.bible.lookup`
- `room.calculator.eval`
- `room.dictionary.lookup`
- `room.library.list`
- `room.library.list_books`
- `room.library.open`
- `room.library.open_book`
- `room.notes.create`
- `room.notes.list`
- `room.notes.search`
- `room.parlor.chess`
- `room.parlor.palm`
- `room.parlor.words`
- `room.tasks.add`
- `room.tasks.create`
- `room.tasks.list`
- `system.kernel.set_modality`
- `system.kernel.status`

## 6. Top Parity Gaps for Mark 5.2.0 Catch-Up
- **Legacy-shell major views (31):** Library, Reader, AdultConstellationStudio, AudioRecorderBar, BookEditor, CameraMeasurePanel, CarArcadeCanvas, CarDeskCockpit, ColossalWebDock, CyberJudoShield, DiagnosticsOmnitrixRoom, FloatingMiniWidget, GoldenOrbCompanion, InkPad, KidGamesHub, KidModeDesk, KidShapeTracer, LearningHubArtsStudio, ModularEmptyFrameWidget, MonteCarloSimPanel, NotesMajorMinorScanner, PalmFolioSymbols, PalmFolioTools, PhotoScanSheet, SabbathRestCurtain, SettingsTargetTester, SourceNotebookPanel, Torah613Tab, WednesdayGameEmblems, WednesdayVocationalSpine, WwjdTab
- **Spatial rooms not yet wired to TinpetBus (0):** None
- **Major surfaces missing useI18n EN/ES/FR (23):** Reader, AcademicStudioHelpDrawer, AdultConstellationStudio, AudioRecorderBar, BookEditor, CarArcadeCanvas, CarDeskCockpit, DiagnosticsOmnitrixRoom, FloatingMiniWidget, GoldenOrbCompanion, InkPad, KidGamesHub, KidModeDesk, KidShapeTracer, KidStorybook3D, LearningHubArtsStudio, PalmFolioSymbols, PalmFolioTools, SettingsTargetTester, ShareSheetModal, SourceNotebookPanel, TabletSplitFrame, WednesdayGameEmblems
- **Major surfaces missing explicit Theme/Night-Mode hooks (11):** CarArcadeCanvas, CarDeskA2UIBanner, CarDeskCockpit, ColossalWebDock, DecagonAtariDeck, DiagnosticsOmnitrixRoom, GoldenOrbCompanion, PalmFolioSymbols, PalmFolioTools, SettingsTargetTester, WednesdayGameEmblems
- **Unregistered rooms vs `app-registry.ts`:** 41 major surfaces not yet declared in `ROOM_MANIFESTS`
