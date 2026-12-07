# Pocket PDA — Mark 1 (`v1.3.0`)

**Pocket PDA — Mark 1** is a private, offline-first personal organizer, library reader, and study studio for Android (`PocketPDA.apk`) and modern web browsers/PWAs (phones, Pixelbook Go / Chromebooks, and desktops)—built with zero ads, zero mandatory accounts, and zero subscriptions.

**Web App:** [https://pocket-library.o-lira45.workers.dev](https://pocket-library.o-lira45.workers.dev)

---

## Core Modules in Pocket PDA — Mark 1

### 1. Pocket PDA Home (`/`), Bible Top Tile & 4-Part Prayer Reminders
- **Home Grid & Quick Capture:** Full-width **Holy Bible** banner across both top columns, followed by a balanced 2-column grid for **Pocket Library**, **Learning Hub**, **Sheets/Slides/ZIP**, **Tasks**, **Calendar**, **Notes & Journal**, **Reminders**, **Contacts**, **Wednesday Companion**, **Usage Insights**, **Academic Studio**, and **Settings & Sync**.
- **Full-Bible Verse Tracking:** Tracks reading across the **31,102-verse** 66-book Protestant canon (`23,145` OT + `7,957` NT) by default—plus optional 73-book or expanded counts—with completion milestone notice, daily connected reading thread, `1x` / `0.7x` audio playback, passage lookup, and one-tap **Save to Notes/Journal**.
- **5-Minute-Prior Prayer Reminders:** Schedules Fajr, Dhuhr, Asr, Maghrib, and Isha reminders using AlAdhan prayer times by city/location with local caching and offline solar fallback. Every card and Android notification uses the 4-part structure: (1) Title + 5-min-prior notice, (2) English meaning, (3) Daily cycle window explanation, and (4) Christian prayer anchored in Jesus Christ.

### 2. Pocket Library & Reader (`/library`, `/read/:id`)
- **Offline PDF Shelf:** Store PDFs privately in `IndexedDB` with auto-generated covers, multi-tag/author/genre filters, full-text shelf search, and editable bibliographic fields (`publisher`, `year`, `edition`, `isbnOrDoi`, `examDate`).
- **Paper Surfaces & Accessibility (`Aa`):** Warm Cream, Parchment, Sepia, Newsprint, and Night reading themes with optional paper grain, `Serif / Sans / Readable / OpenDyslexic` typography, adjustable margins/spacing, Paged or Scroll flow, and a movable **Focus Reading Ruler**.
- **Read-Along Speech & Auto Page Turn:** Uses native Android `TextToSpeech` in `PocketPDA.apk` and browser `speechSynthesis` on web/desktop, highlighting sentences in sync (`0.85x–1.5x`) and turning pages automatically when enabled.
- **Scanned Page OCR & Bilingual Split View:** On-device Android **ML Kit Text Recognition** (or online Gemini Vision fallback) extracts text from scanned image PDFs and caches it locally. Translated pages can be viewed single-column or **Side-by-Side Original | Translation**.
- **Highlights, Study Guides & Citations:** Tap sentences to highlight (`Yellow`, `Green`, `Blue`), attach notes, generate **+ Flashcards**, or copy formatted **MLA / APA / Chicago / BibTeX** citations.

### 3. Wednesday Companion, Memory Bank & Voice
- **Wednesday Companion:** Always-accessible via its draggable floating waveform bubble or tile, supporting spoken and typed commands to open apps, check diagnostics, add tasks/notes/events/reminders, look up words, or switch Study Partner mode (`Local-Only` vs. optional Gemini API key).
- **Persistent Memory Bank:** Preloaded with *A Living Faith (v3.4)* philosophical/theological foundations and editable study preferences, language levels, and decisions stored strictly on-device.

### 4. Academic Studio, Learning Hub & Trilingual Dictionary
- **Academic Studio:**
  - **SM-2 Spaced-Repetition Flashcards:** Deck management, `Again / Hard / Good / Easy` scheduling, `.csv` import/export, and hands-free Voice Quiz with Wednesday.
  - **Syllabus-to-Semester Auto-Planner:** Upload `.pdf`, `.txt`, `.csv`, or `.ics` syllabi to extract exams and due dates (offline parser or Gemini AI) directly into Calendar & Tasks.
  - **Exam Countdown & Reading Pace:** Links exams to Library books for live `pages/day` pace tracking.
  - **Professor Class Packs (`.pocketpack.zip`):** Bundles `.pptx` slides, `.xlsx` rubrics/gradebooks, `.ics` schedules, and study guides into one archive.
- **Six-Center Learning Hub & Scoped Source Notebook (Mini-RAG):** Subject centers for Math, English, History, Science, Philosophy, and Religion linking open-access OER textbooks (OpenStax, CK-12, LibreTexts), Wednesday study drills, and a scoped **Source Notebook** that retrieves matching passages across pinned PDFs and notes with clickable `[Book Title, p. X]` citations (and explicitly states when a topic is not covered in the selected sources).
- **Three-Format Document Forge (`.pptx`, `.docx`, `.pdf`):** Export any grounded Source Notebook brief, Reader chapter highlights, or study notes into a real slide deck (`.pptx` with citations in slide footers), a genuine OpenXML Word document (`.docx`), or a formatted printable Study PDF (`.pdf`)—directly to Download, Universal File Vault, or Pocket PDA's Multi-Target Share Sheet (Google Drive, OneDrive, Email, Quick Share).
- **Universal Dictionary & Thesaurus (`EN · ES · FR`):** Native-language definitions, synonyms, Word of the Day, and accent-matched spoken pronunciation.

### 5. Notes, InkPad, Office Suite, QR Sharing & Diagnostics
- **Stylus InkPad + Lecture Audio Sync:** Pressure-friendly handwriting pad with ML Kit Digital Ink conversion, photo attachments, one-tap note formatting, and **Lecture Audio Recording** that tags ink strokes with seekable audio timestamps.
- **Sheets, Slides, ZIP & Universal File Vault:** Offline CSV/XLSX spreadsheet editor, PPTX slide outline builder, ZIP archiver/inspector, and Android/PWA share-target receiving.
- **Calendar, Tasks, Reminders & Contacts:** `.ics` / `.csv` / `.json` imports, dismissible native Android exact alarms, and device contact/calendar import.
- **Offline QR Code Sharing & Backups:** Generates scannable offline QR codes (`.svg`) inside the Share Sheet alongside full JSON snapshots and optional Google Drive / OneDrive hooks.
- **System Check & Diagnostic:** Live scanner in Pocket PDA, Settings, and Wednesday showing runtime hardware/permissions, storage quota, saved counts, persistent **Mark Tested / Untested** QA toggles, and report export.
- **Automatic / Light / Dark Themes & Trilingual UI:** Universal **EN / ES / FR** switcher with clean portrait, landscape, mobile, and Pixelbook Go responsive framing.

---

## Who Pocket PDA — Mark 1 Serves
- **K-12 Students:** OpenDyslexic typography, Focus Reading Ruler, Read-Along TTS (`0.7x–1.5x`), six OER Subject Centers, EN/ES/FR bilingual Dictionary, stylus InkPad notes, and calm daily task lists.
- **College Students & Professors:** PDF Syllabus Auto-Planner, SM-2 Flashcards + Voice Quiz, MLA/APA/Chicago/BibTeX Citation Studio, on-device ML Kit OCR for scanned packets, Bilingual Split Reader, and `.pocketpack.zip` lecture/rubric distribution.
- **Trade & Apprenticeship Learners:** Offline-first jobsite manuals with Page Zoom + OCR, stylus sketches synced with recorded audio timestamps, CSV/XLSX checklists, offline QR sharing, and reliable native reminder alarms.

---

## Development, Testing & Android APK Build

```bash
# Typecheck, run automated test suite, and build production bundle
npx tsc --noEmit
npm test
npm run build

# Sync web assets and build in-place upgradeable debug APK (applicationId: com.olira45.pocketlibrary)
rm -rf android/app/src/main/assets/www && mkdir -p android/app/src/main/assets/www
cp -a dist/. android/app/src/main/assets/www/
cd android && ./gradlew assembleDebug
```

### Tech Stack
- **Frontend:** React 18, TypeScript, Vite 6 (`React.lazy` code splitting), Tailwind CSS v4, Wouter, Lucide Icons
- **PDF & Office Engines:** PDF.js (`pdfjs-dist`), pure-TypeScript ZIP/XLSX/PPTX/ICS/QR builders
- **Android Native Bridge:** Java WebView host (`com.olira45.pocketlibrary`), `AlarmManager` notifications (`ReminderReceiver`), ML Kit Digital Ink & Text Recognition, Android `TextToSpeech` & `SpeechRecognizer`
- **Local Persistence:** `IndexedDB` + `localStorage` (`MIT` License)
