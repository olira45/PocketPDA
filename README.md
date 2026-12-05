# Pocket Library

A fast, private, offline-first PDF library and study reader built to make reading and learning accessible on phones, Chromebooks, and desktops—with zero ads, zero accounts, and zero subscriptions.

**Live App:** [https://pocket-library.o-lira45.workers.dev](https://pocket-library.o-lira45.workers.dev)

---

## Features

### Library & Organization
- **100% Local & Private Storage:** Imported PDFs, auto-generated page-1 cover thumbnails, reading progress, and notes stay strictly on your device using browser `IndexedDB` and `localStorage`.
- **Installable Offline App (PWA):** Install directly from Chrome onto Android phones, Chromebooks, and desktops for full-screen offline reading.
- **Single & Whole-Folder Import:** Import individual PDFs or an entire folder at once (automatically tags books with their folder name and skips duplicates).
- **Rich Filtering & Sorting:** Filter by **Author**, **Genre**, **Folder/Tag**, or status (**Everything**, **In progress**, **Finished**); sort by **Recently Read**, **Date Added**, **Title A–Z**, **Author A–Z**, or **Genre A–Z**; switch between Grid and List views and Light/Dark themes.
- **Book Details Editor:** Edit Title, Author, Genre, and Tags/Folders or remove books anytime.

### Full-Text Search Across Your Shelf
- **Search Inside Books:** Build a private local text index on your device and search any remembered word, quote, or phrase across every book at once—with highlighted snippets and one-tap jump directly to the matching page.

### Customizable Reader (`Aa`)
- **PDF Page View:** Edge-to-edge rendering with crisp **80%–250% zoom**, swipe/keyboard navigation, and Night Reading page inversion.
- **Reflowable Text Mode:** Converts PDF pages into clean, resizable text (`14px–30px`) with automatic line-break hyphen repair.
- **Reading Styles:** Switch between **Paper**, **Sepia**, and **Night** themes; **Serif**, **Sans**, and **Readable** fonts; **Tight / Cozy / Airy** line spacing; and **Paged** or **Continuous Vertical Scroll** flow.

### Built-In Read-Along Voice
- **Native Text-to-Speech:** Reads pages aloud offline using your device's speech engine with **sentence-by-sentence highlighting**, automatic page turning, and adjustable speed (`0.85x`, `1x`, `1.25x`, `1.5x`).
- **Auto-Matched Voice & Language:** Supports **English, Spanish, French, Arabic, Italian, and Chinese** and automatically switches voice language to match translated pages.

### Study Tools & Backup
- **Bookmarks, Highlights & Marginal Notes:** Bookmark pages, tap sentences in Text Mode to highlight in **Yellow**, **Green**, or **Blue** with marginal notes, or add quick page notes.
- **Study Guide Export:** Copy all bookmarks, highlights, and notes for any book to your clipboard or download them as a formatted `.txt` study guide.
- **Portable Backup & Restore:** Export and restore book details, reading positions, preferences, bookmarks, highlights, and notes as a lightweight `.json` file.

### Optional AI Study Partner & Translator (`✨`)
- **Bring Your Own Free Key:** Optionally paste a free Google Gemini API key from [Google AI Studio](https://aistudio.google.com) (stored only on your device).
- **Translate Pages:** Translate any page into **Spanish, French, Arabic, Italian, Chinese, or English** (cached locally on your device for offline re-reading and spoken Read-Along).
- **Study Actions:** One-tap **Summarize**, **Explain Simply**, **Key Takeaways**, **Quiz Me**, and custom page Q&A—with one-tap **Save to Notes**.

---

## Tech Stack
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS v4, Wouter, Lucide Icons
- **PDF Engine:** PDF.js (`pdfjs-dist`)
- **Hosting:** Static Web App on Cloudflare Workers (`MIT` License)
