# Pocket PDA — Mark II (`v2.4.0`)

**Pocket PDA — Mark II** is a private, offline-first personal study companion, PDF library, academic studio, 6-mode offline scientific/financial/programmer calculator (with HiDPI retina graphing), 4-game Thinking Parlor, universal file workbench, 10-day forecast & live NEXRAD weather room, and trilingual organizer for **Android (`PocketPDA.apk`)** and modern **Web / PWA** browsers (Pixelbook Go / Chromebooks, desktops, Android phones, and iPhone/iPad).

Built with **zero ads, zero mandatory accounts, zero subscriptions, and zero developer tracking**—compiled into a 100% upfront eager utility-belt bundle (`0ms` first-tap module open, zero deferred UI chunks) paired with a dedicated off-main-thread Web Worker for smooth multi-hundred-page PDF rendering and automated exact-hash Service Worker asset precaching (excluding `/packs/*.json` from Cache Storage to prevent IndexedDB duplication).

* **Live Web / PWA App:** [https://pocket-library.o-lira45.workers.dev](https://pocket-library.o-lira45.workers.dev)
* **Android Package:** `com.olira45.pocketlibrary` (`v2.4.0`, `versionCode 10`)
* **License:** MIT

---

## Who Pocket PDA — Mark II Serves

* **K–12 Students:** Six dedicated subject centers with open-access textbooks, trilingual EN/ES/FR dictionary and pronunciation tools, spaced-repetition flashcards, reading accessibility options (OpenDyslexic, Focus Reading Ruler, paper surfaces), and calm daily task/study routines.
* **College Students & Professors:** Syllabus-to-semester auto-planning, scoped Source Notebook (Mini-RAG) with clickable `[Book Title, p. X]` citations, real `.pptx` / `.docx` / `.pdf` study exports, MLA / APA / Chicago / BibTeX citation studio, scanned-PDF OCR, timestamped lecture audio + stylus ink notes, and shareable `.pocketpack.zip` class bundles.
* **Skilled-Trade & Apprenticeship Learners:** Offline-first reference sheets, checklists, schedules, voice-assisted drills, universal file inspection (`.xlsx`, `.pptx`, `.zip`, `.pdf`), and portable backups that work reliably even without Wi-Fi.

---

## Home Screen & Spatial Room Architecture

* **Symmetrical `2 × 5` Main Hall:** Features the **Compact Weather Bubble** above the full-width **Holy Bible** banner at top, followed by an exact gap-free `2 × 5` (10-tile) square grid (**Pocket Library**, **Learning**, **Sheets & Slides**, **Dictionary**, **Calendar**, **Notes & Journal**, **W.E.D.N.E.S.D.A.Y.**, **Contacts**, **Academic Studio**, **Calculator**), anchored by the full-width **Settings & Sync** footer strip.
* **Full-Screen Rooms, Side Closets & Pixel Back Stack:** All tools and all 4 **Thinking Parlor** games launch into dedicated full-screen rooms (`SpatialRoomShell`) with `← Home` doorway navigation, GPU-composited `200ms` transitions, slide-out **Side Closets** for secondary panels (chess move history/captures, dictionary definitions, poetry stanzas, cipher hints, unified `Anytime Tasks`), locked chessboard framing (`overflow-anchor: none`), and Pixel edge-swipe history synchronization (`Side Closet → Game → Parlor → W.E.D.N.E.S.D.A.Y. → Home`).
* **Global Utility Strip:** Subtle magnifying-glass button (`Ctrl+K` / `Cmd+K` Global Search across 19 modules), instant **EN · English / ES · Español / FR · Français** language switcher, **Auto / Light / Dark** theme cycling, **System Check**, **Backup**, and **Settings**.

---

## All 19 Official Modules + Thinking Parlor (4 Games)

### 20. 6-Mode Offline Graphing, Financial, Engineering & Programmer Calculator
* Full-expression PEMDAS evaluator with `0.1 + 0.2 = 0.3` precision rounding, **mixed-fraction conversion** (`2 1/2`), DEG/RAD switching, 50×36°–scale SVG function plotter, complex rectangular/polar arithmetic, 2×2 & 3×3 determinant/inverse linear solvers, Ohm’s Law & RLC resonance electrical formulas, temperature/length/mass/volume/energy/pressure/time converters, TVM financial solver (`PV`, `FV`, `PMT`), margin vs. markup, break-even, and 8/16/32-bit `HEX`/`DEC`/`OCT`/`BIN` programmer logic.

### 21. Wednesday’s Offline Thinking Parlor (`Games (4)` Tab)
* **Chess vs. Wednesday:** Full legal chess (en passant pin-safety, castling through check, 3-fold repetition & 50-move draw, promotion, turn-pair Undo, Steady Brother & Sharp Tactician async time-sliced search).
* **7-Letter Word Rack:** Balanced wooden tile racks checked against the offline lexicon with tap-to-define vocabulary cards and gentleman AI pacing.
* **Poetry Parlor:** 24 public-domain classics anchored by John Donne’s *“Death, be not proud”* with iOS-safe stanza-by-stanza spoken recitation by Wednesday and interactive **Spot the Turn** rounds.
* **The Palm Folio:** Seven sequential classical cipher chapters (Caesar-3, Atbash Mirror, A1Z26) paired with an interactive Brass Decoder Wheel helper and grounded Christian reflections.

### 1. Holy Bible, Direct-to-God Prayers & Liturgy of the Hours
* **Full-Bible Progress & Accurate Card Metadata:** Separates the **Daily Devotional Verse** (displaying exact Testament/chapter/verse metadata and neighboring book context) from the **Sequential Canon Bookmark** tracking across the **31,102-verse** 66-book Protestant canon (`23,145` OT + `7,957` NT) by default, with selectable **73-book (`35,660`)**, **Expanded (`39,500`)**, and **Custom** canon counts.
* **Prayer of the Day, Direct-to-God Prayers & Liturgy of the Hours:** Pairs every Daily Verse with a theme-matched **Prayer of the Day**, includes a **Direct-to-God Prayers** collection (adapting spiritual-protection themes so 100% of prayer is addressed directly to Almighty God and the Lord Jesus Christ), and offers a 4-hour **Liturgy of the Hours** daily cadence (Morning/Lauds Praise, Midday Wisdom & Steadiness, Evening/Vespers Thanksgiving, Night/Compline Peace & Rest) linked with solar prayer windows—all with `Listen` TTS and Save to Notes.
* **Daily Study Tools:** Calendar or Sequential reading modes, 7 redemptive-arc threads, 6-day history, `1x` and `0.7x` audio playback, live passage lookup (`bible-api.com` with local cache and offline seed fallback), and one-tap **Save to Notes / Journal**.

### 2. 5-Minute-Prior Daily Prayer Reminders
* **Timing & Offline Math:** Schedules **Fajr, Dhuhr, Asr, Maghrib, and Isha** 5 minutes before each window using **AlAdhan API** (GPS or City/Country) with a 30-day local cache and an offline astronomical solar calculator fallback.
* **4-Part Christ-Centered Format:** Every in-app card and Android notification presents:
  1. **Title** (prayer name + 5-minutes-prior notice)
  2. **English Meaning** (e.g., *Fajr = Dawn / Daybreak*)
  3. **Daily Cycle Window** (what the time marks in the solar day)
  4. **Christian Prayer** anchored in Jesus Christ as Lord, Savior, and Redeemer
* **Clean Dismissal:** Native Android `AlarmManager` notifications (`BigTextStyle`, non-ongoing, auto-cancel) deduplicated via `SharedPreferences` and synced with in-app dismissal so cleared alerts stay dismissed.

### 3. Pocket Library & Customizable PDF Reader (`/library`, `/read/:id`)
* **Offline PDF Shelf:** Stores PDFs privately in `IndexedDB` with auto-generated page-1 JPEG covers, single-file and whole-folder import (duplicate-safe), rich filtering (Author, Genre, Tag/Folder, Status), sorting, Grid/List views, full-text shelf search, and editable bibliographic fields (`publisher`, `year`, `edition`, `isbnOrDoi`, `examDate`).
* **Paper-Like Reading Surfaces & Accessibility (`Aa`):** Switch between **Warm Cream**, **Parchment**, **Sepia**, **Newsprint**, and **Night** modes with optional **Paper Grain**, `Serif` (Newsreader) / `Sans` / `Readable` / `OpenDyslexic` fonts, adjustable text size (`14px–30px`), margins (`narrow`, `cozy`, `wide`), line spacing (`Tight`, `Cozy`, `Airy`), **Paged** or **Continuous Scroll** flow, and a movable **Focus Reading Ruler**.
* **Read-Along Speech & Auto Page Turn:** Uses native Android `TextToSpeech` in `PocketPDA.apk` and browser `speechSynthesis` on Web/Desktop with sentence-by-sentence highlighting, adjustable speed (`0.85x–1.5x`), pause/resume, and automatic page turning.
* **Scanned-Page OCR & Bilingual Split View:** On-device Android **ML Kit Text Recognition** (or optional Gemini Vision fallback) extracts text from scanned image PDFs and caches it locally. Translated pages (`EN`, `ES`, `FR`, `AR`, `IT`, `ZH`) can be viewed single-column or **Side-by-Side Original | Translation**.
* **Highlights, Bookmarks & Citations:** Tap sentences to highlight (`Yellow`, `Green`, `Blue`) with marginal notes, bookmark pages, create **+ Flashcards**, copy formatted **MLA / APA / Chicago / BibTeX** citations, or export a `.txt` study guide.

### 4. W.E.D.N.E.S.D.A.Y. Companion, Memory Bank & Unified Voice
* **W.E.D.N.E.S.D.A.Y.:** *Working Everyday Data Network Engine System Designed And Yours* ("Wednesday")—a calm, observant, gentlemanly male study partner accessible from his Home tile or a **persistent, draggable 48×48px floating waveform bubble** on every screen (edge-snapping, tap to listen/stop, automatic return to standby, plus typed command fallback).
* **20-Turn Rolling Desk Thread & Spatial Awareness:** Shares a 20-turn `DeskThread` in `IndexedDB` between the floating bubble and full Companion modal, reads active screen/PDF page/note/flashcard context (`ActiveDeskSnapshot`), offers **Test My Grasp** Socratic self-checks, provides one-tap **`[Undo]`** on write commands, and posts complete uncut replies or full threads straight into Notes & Journal.
* **3-State Brain Banner & 3-Layer Local Router:** Displays live brain state (`STRICT LOCAL-ONLY MODE`, `OFFLINE BRAIN`, or `HYBRID BRAIN` powered by active `gemini-3.5-flash-lite` / `gemini-3.8-flash` / `gemini-2.5-flash` with `AIza…` and `AQ.…` key support and live `Test Connection`). Offline queries route through Layer 1 (19-module & live-count awareness), Layer 2 (cached weather forecast/alerts summary plus honest external traffic/sports/news boundaries), and Layer 3 (automatic local search across Memory Bank, Notes, Learning Hub, Bible, Flashcards, and full-book Source Notebook indexes with clickable `[Book Title, p. X]` citations).
* **Unified Gentleman Voice Layer:** Applies a speech-only `normalizeForSpeech` scrubber before TTS (pronouncing `W.E.D.N.E.S.D.A.Y.` as "Wednesday", expanding Scripture references like `Psalm 139:14` and `1 John 4:19`, reading citations naturally, and stripping markdown) alongside Android native TTS/STT and Apple/iOS Safari WebKit male voice prioritization (`Daniel`, `Aaron`, `Arthur`, `Reed`, `Evan`, `Alex`, `Fred`).
* **Ethic, Scripture Counsel & Knowledge Base:** Grounded in a principled ethic inspired by the Zeroth and Three Laws (avoid harm, speak with clarity, honor human judgment), Christ-centered Scripture counsel tracing the unified redemptive arc across both Testaments, and a persistent **Memory Bank** preloaded with 7 editable pillars from Omar Lira's *A Living Faith (Version 3.4)* (Orthopraxy / 1% daily growth, The Tao & Cosmic Asymmetry, Jesus as the Living Translation & *Imago Dei*, Divine Providence & Second Causes, Kierkegaard's Neighbor-Love, Five Pillars / Four Cardinal Virtues / Guarding Chain, and The 63 Irrefutables including Entry #63).
* **Full Action Routing:** Responds naturally to greetings and check-ins and executes commands across Pocket PDA (open Bible, Library, Learning Hub, Source Notebook, Academic Studio, System Check, Sheets/Slides/ZIP, Dictionary, Settings, Usage; add tasks, notes, calendar events, reminders, flashcards, or Memory Bank entries with `[Undo]`; toggle prayer reminders).

### 5. Six-Center Learning Hub & Scoped Source Notebook (Mini-RAG)
* **Six Subject Centers:** **Mathematics**, **English & Literature / Language Arts**, **History & Political Science**, **Science**, **Philosophy**, and **Religious Studies**—each with starter guides, topic chips, 4 curated open-access OER links (24 total across OpenStax, LibreTexts, MIT OCW, Project Gutenberg, Purdue OWL, SEP, CCEL, Sefaria, BibleHub, etc.), Wednesday study drills, subject book assignment, and filtered notes.
* **Scoped Source Notebook:** Embedded inside every Learning Hub center and inside the PDF Reader's Study Brief panel. Pin specific books and notes to lock the source scope, index pages locally on demand (including cached OCR text), and retrieve top matching passages with clickable **`[Book Title, p. X]`** citations that jump straight to that book and page. Works both offline (deterministic passage synthesis) and online (strictly source-grounded Gemini queries), explicitly stating *"Not covered in the selected sources"* when a topic is absent.

### 6. Three-Format Document Forge (`.pptx`, `.docx`, `.pdf`)
* Built in pure TypeScript with zero external servers, turning any Source Notebook brief, chapter highlights, or study notes into:
  1. **Slide Deck (`.pptx`):** Title slide, concise concept slides, `[Source, p. X]` citation footers, and a Cited Sources slide.
  2. **Word Document (`.docx`):** Genuine OpenXML ZIP archive (`[Content_Types].xml`, `word/document.xml`, `word/styles.xml`) compatible with Microsoft Word, Google Docs, OneDrive, and school LMS portals.
  3. **Printable Study PDF (`.pdf`):** Multi-page US Letter (`%PDF-1.4`) typeset document with margins, wrapped text, headings, page numbers, and citations.
* Every export connects directly to **Download**, **Universal File Vault**, and **Multi-Target Share**.

### 7. Academic Studio
* **SM-2 Spaced-Repetition Flashcards:** Full SuperMemo SM-2 scheduler (`Again`, `Hard`, `Good`, `Easy`), deck filtering, **Anki/Quizlet `.csv`/`.tsv` import & export**, and hands-free **Wednesday Voice Quiz** mode.
* **Syllabus-to-Semester Auto-Planner:** Upload `.pdf`, `.txt`, `.md`, `.csv`, or `.ics` (or paste syllabus text) to extract deadlines and exams offline via regex or online via Gemini, then import directly into Calendar Events and prioritized Tasks.
* **Exam Countdown & Reading Pace Calculator:** Links exam dates to Library books to calculate pages remaining, daily reading pace, and status (`complete`, `on-track`, `due-soon`, `overdue`).
* **Citations Studio & Professor Class Packager:** Formats book metadata into **MLA, APA, Chicago, and BibTeX**, and builds/inspects `.pocketpack.zip` course bundles (`manifest.json`, `lecture-slides.pptx`, `rubric-gradebook.xlsx`, `class-schedule.ics`, `study-guide.txt`).

### 8. Trilingual Dictionary, Thesaurus & Word of the Day
* Native-first lookups in **English, Spanish, and French** combining local cache, FreeDictionaryAPI, Datamuse, Wiktionary REST, curated offline starter banks (`20 EN`, `15 ES`, `15 FR`), and optional Gemini nuance/translation equivalents (with MyMemory fallback).
* Includes daily Word of the Day, lookup history, `1x` and `0.7x` pronunciation, practice sentence checks, and one-tap **Save to Notes / Tasks**.

### 9. Personal PDA Organizers
* **Tasks:** Priorities, due dates/times, linked books, and `.ics` (`VTODO`), `.csv`, `.json`, and Markdown checklist imports.
* **Calendar:** Monthly grid, categories, Android GPS location tags, linked reminders, `.ics` (`VEVENT`), `.csv`, `.json` imports, and native Android `CalendarContract` import.
* **Notes & Journal:** Search, pinning, tags, camera/gallery photos, GPS tags, one-tap AI/offline formatting (Summary, Bullets, Study Questions, To-Do Checklist), **Stylus/Touch InkPad** with Android ML Kit Digital Ink recognition, and **Timestamped Lecture Audio Sync** (`@MM:SS` seek pills tied to ink strokes).
* **Reminders & Contacts:** Recurring schedules (`none`, `daily`, `weekly`) and contact management with Android `ContactsContract` import.

### 10. Universal File Suite, Vault & Multi-Target Share
* **Sheets, Slides & ZIP:** Multi-sheet `.xlsx` / `.csv` / `.tsv` / `.ods` viewer & editor (export `.xlsx`/`.csv`), `.pptx` / `.odp` slide editor & `.pptx` exporter, and zero-dependency pure-TS `.zip` creator & extractor.
* **Universal File Vault & Inspector:** Receives incoming files via Android `VIEW`/`SEND` intents and PWA Web Share Target / File Handlers, stores them in `IndexedDB`, and inspects unknown formats (hex signature, SHA-256 hash, ZIP listing, XML/DOCX/ODT preview, external app handoff).
* **Multi-Target Share Sheet:** Dispatches files and text to **Quick Share / Android System Share**, **Google Drive**, **Microsoft OneDrive**, **Email**, **Local Download**, **Clipboard**, and an offline **ISO/IEC 18004 QR Code (`.svg`)** generator.

### 11. Usage Time Tracker & 19-Module System Check Diagnostic
* **Usage Insights:** Tracks active on-device study time across 12 areas (pausing when backgrounded or idle for 60s) with 35-day rolling retention and shareable text summaries.
* **System Check Diagnostic:** Live Mark-1 self-check auditing all 19 integrated modules (`Ready`, `Available`, `Needs Permission / Online`), hardware/bridge telemetry, storage estimates, saved item counts, persistent **Mark Tested / Untested** checkboxes, `.txt` report export, and K–12 / College / Trade summary brief.

### 12. 10-Day Forecast, Air Quality, 3-Ring Pollen & HTTPS NEXRAD Radar Room
* **Compact "Now" Weather Bubble & Weather Room:** Displays current conditions (`Parkway Village` default or saved/GPS city) above the Holy Bible card and glides into a dedicated full-screen Weather Room powered 100% free and keyless by **Open-Meteo** (10-day daily + 24h hourly forecast, sunrise/sunset arc, wind compass, pressure inHg, visibility mi), **Open-Meteo Air Quality** (`us_aqi`, `pm2_5`, `ozone`, `uv_index`, plus **3-Ring Grass/Tree/Weed Pollen** using live CAMS grains/m³ in Europe and a clearly badged Weather-Adjusted Seasonal Index in North America), **National Weather Service** (`api.weather.gov` active severe alerts), and an offline/slippy `<5 kB` **HTTPS Iowa State Mesonet NEXRAD Radar** (30-minute animated 7-frame loop over OpenStreetMap tiles).
* **Offline & Local-Only Honest Guardrails:** Caches weather payloads in `IndexedDB` (`Last synced ...`), honors **Strict Local-Only Mode** with zero network traffic, never caches cross-origin tiles/weather in Service Worker Cache Storage, and enables Wednesday's desk companion to summarize your cached forecast and NWS alerts offline.

---

## Privacy, Local Storage & Backup Architecture

* **Offline Vault & Mark II Intelligence (`public/packs/`):** Automatically unpacks three compressed/deduplicated offline knowledge packs (~11.5 MB total into `IndexedDB`) one second after startup: a complete **66-book / 1,189-chapter / 31,102-verse** English Bible (`bible-full.json`), **50,858-entry** EN/ES/FR Academic Lexicon & Webster dictionary (`lexicon-academic.json`), and **6-Subject College Study Primers** (`learning-primers.json`). Includes Wednesday’s permanent **Five-Fold Formation Core** (Servant Ministry, Religious Studies, Philosophy, Education, Peace Studies) paired with **John Baptist de La Salle** older-brother scaffolding and **C.S. Lewis** everyday analogies + paired-extremes checks across both the On-Device NLP Engine (`Explain Simply`) and `gemini-3.5-flash-lite`, `navigator.storage.persist()` shield, 3-day rolling recovery points, PWA `/version.json` auto-update banner, Notes-to-Learning-Hub subject bridges, native `.ics` alarms, and `Search All 19 Tools`.
* **100% On-Device Data:**
  * `IndexedDB`: `pocket-library` (PDFs, covers, metadata), `pocket-library-search-index` (full-text search index), `pocket-source-index-db` (full-book 300–600+ page Source Notebook indexes), `pocket-offline-vault-v2` (unpacked 66-book Bible, 50k+ lexicon, and Learning Hub primers), `pocket-recovery-snapshots-v1` (rolling 3-day auto recovery snapshots), `pocket-note-media-db` (Note photo & lecture audio blobs), `pocket-wednesday-desk-db` (20-turn Desk Thread), and `pocket-library-files-v1` (Universal File Vault).
  * `localStorage`: PDA records, flashcards, exam goals, Learning Hub assignments, Bible progress, liturgy prefs, prayer cache, dictionary cache, Wednesday Memory Bank, usage stats, and diagnostic test flags.
* **Portable Snapshots & Cloud Sync (`FullPocketSnapshot v3`):** Exports/restores PDA tasks/calendar/notes/reminders/contacts, SM-2 flashcards, exam goals, Learning Hub book assignments, Bible 31,102-verse progress, Liturgy preferences, Wednesday Memory Bank, and Library metadata. Supports token-free native saving directly into **Google Drive, OneDrive, and iCloud Drive** via file picker / Share Sheet as well as optional user-supplied OAuth Bearer tokens.
* **Optional External Services:** Works offline out of the box. External calls occur only when online for free public endpoints (`api.aladhan.com`, `bible-api.com`, `api.dictionaryapi.dev`, `api.datamuse.com`, `{es,fr}.wiktionary.org`, `api.mymemory.translated.net`) or when you explicitly disable `Local-Only` mode and enter your own **Google Gemini API key** (`AIza…` or `AQ.…`, stored locally on your device).

---

## Install on iPhone / iPad (Safari PWA) & E-Reader Export

1. Open [https://pocket-library.o-lira45.workers.dev](https://pocket-library.o-lira45.workers.dev) in **Safari** on iPhone or iPad.
2. Tap the **Share** button (square with upward arrow) and choose **Add to Home Screen**.
3. Launch **Pocket PDA** from your Home Screen for standalone offline use, safe-area layout, prioritized WebKit male speech (`Daniel`, `Aaron`, `Arthur`, `Fred`), and direct snapshot saving into **iCloud Drive / Files**.
4. For e-readers or desktop reading, export any Source Notebook brief, study guide, or snapshot as `.pdf`, `.docx`, `.pptx`, `.txt`, or `.json` directly to your device Files or Drive folder.

---

## Platform Notes & Honest Limitations

* **Android APK vs. Web / iOS:** Native background alarms (`AlarmManager` with Android 12+/14+ `canScheduleExactAlarms()` guard, `"pocket_pda_alerts"` notification channel, deterministic `requestCode` partitioning, and `SharedPreferences` + `BootReceiver` reboot recovery), WebView microphone (`RECORD_AUDIO`) and GPS (`onGeolocationPermissionsShowPrompt`) permission bridges for **Record Lecture** and **Weather GPS**, on-device **ML Kit** Digital Ink & Scanned-Page OCR, Pixel edge-swipe `OnBackInvokedCallback` navigation, and direct `ContactsContract` / `CalendarContract` imports run inside `PocketPDA.apk` on Android. On Web/PWA/iOS, reminders fire while the app is open with notification permission granted, scanned-PDF OCR uses optional Gemini Vision, and voice availability depends on the browser's Web Speech API.
* **Cloud OAuth & School Accounts:** Direct API uploads to Google Drive or OneDrive require pasting a manual OAuth Bearer token (no client secrets are bundled). Without a token, users can export locally or share directly through Android Share Sheet / Drive / OneDrive web tabs.
* **Offline Parsing & Storage Limits:** Offline Syllabus parsing and Source Notebook retrieval use deterministic regex and keyword/phrase scoring (no local vector database); full-book Source Notebook indexes and newly recorded Note audio/photo blobs are stored in `IndexedDB` so large 300–600+ page textbooks and lecture clips do not crowd `localStorage`. Legacy binary `.xls` and `.doc` files are inspected as raw text/metadata or handed off externally. Offline QR codes support up to 260 characters (ISO/IEC 18004 Byte-mode Versions 1–10).
* **Backward Compatibility:** Internal storage prefixes and the Android package ID (`com.olira45.pocketlibrary`) retain their original identifiers intentionally so new APK builds install cleanly in place without wiping existing books or settings.

---

## Tech Stack, Build & Automated Tests

* **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS v4, Wouter, Lucide Icons
* **PDF & Document Engines:** `pdfjs-dist`, pure-TypeScript ZIP (`CompressionStream`), OpenXML (`.xlsx`, `.pptx`, `.docx`), `%PDF-1.4` generator, and ISO/IEC 18004 QR encoder
* **Android Host:** Custom `WebViewAssetLoader` (`MainActivity.java`), `ReminderReceiver.java`, `BootReceiver.java`, `LocalFileProvider.java`, `com.google.mlkit:digital-ink-recognition:18.1.0`, `com.google.mlkit:text-recognition:16.0.1`
* **Web Hosting:** Static PWA on Cloudflare Workers (`wrangler.jsonc` auto-build `"npm run build"`, `public/manifest.json`, `public/sw.js`)

```bash
# Install dependencies
npm install

# Run local dev server
npm run dev

# Type-check, build production dist/, & run all automated unit tests (Node test runner + esbuild)
npx tsc --noEmit
npm run build
npm test

# Build Android debug APK (syncs dist/ into android assets & runs Gradle)
./scripts/build-apk.sh
```
