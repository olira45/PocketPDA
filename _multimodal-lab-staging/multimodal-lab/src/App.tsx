import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { ASSET_PATHS } from './data/briefingData';
import { ResilientImage } from './components/ResilientImage';
import { HowAiThinksLab } from './components/HowAiThinksLab';
import { PipelineRaceSimulator } from './components/PipelineRaceSimulator';
import { OfflineWorkbench } from './components/OfflineWorkbench';
import { OfflineAudiobookReader } from './components/OfflineAudiobookReader';
import { OfflineReferenceVault } from './components/OfflineReferenceVault';
import { HardwareFieldGuide } from './components/HardwareFieldGuide';
import { FrontierLimitationsLab } from './components/FrontierLimitationsLab';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';

export default function App() {
  const [vaultBookCount, setVaultBookCount] = useState<number>(0);
  const [selectedExternalQuery, setSelectedExternalQuery] = useState<{
    query: string;
    nonce: number;
  } | null>(null);
  const [selectedBookRequest, setSelectedBookRequest] = useState<{
    bookId: string;
    nonce: number;
  } | null>(null);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-slate-50/90 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Multimodal Lab
          </a>

          {/* Zone 2: 4 clean single-line navigation links */}
          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#offline-workbench"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Offline Workbench
            </a>
            <a
              href="#audiobook-reader"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Audiobook Reader
            </a>
            <a
              href="#reference-vault"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              20-Pillar Vault
            </a>
            <a
              href="#how-ai-thinks"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              How AI Thinks
            </a>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => scrollToSection('offline-workbench')}
              className="px-4 py-2 text-xs font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Open Workbench
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section: Clean 2-Column Editorial Split */}
        <section className="py-14 md:py-20">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-between gap-8">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-4">
                    <span>100% Offline-Only Learning Lab</span>
                    <span aria-hidden="true">·</span>
                    <span>Zero Cloud Calls</span>
                    <span aria-hidden="true">·</span>
                    <span>On-Device PDF Vault</span>
                  </div>
                  <h1 className="text-4xl md:text-5xl font-semibold tracking-tight text-slate-900 leading-[1.1] mb-5">
                    Understand what you see—strictly offline, sourced from your own books
                  </h1>
                  <p className="text-base md:text-lg text-slate-600 leading-relaxed max-w-xl">
                    Switch between your real-world camera and phone or screen
                    view, talk ideas through with an on-device voice sounding
                    board, and index PDFs or EPUBs across all 20 foundational
                    pillars of human knowledge—including Britannica, Roget&apos;s,
                    and Webster&apos;s—with zero internet dependency.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => scrollToSection('offline-workbench')}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-slate-900 rounded-xl hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Open Offline Workbench
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <PWAInstallButton />
                  <button
                    type="button"
                    onClick={() => scrollToSection('reference-vault')}
                    className="text-sm font-medium text-sky-700 hover:text-sky-800 hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Import PDF / EPUB Books
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-200 bg-white">
                  <ResilientImage
                    src={ASSET_PATHS.heroPrism}
                    alt="Optical prism, acoustic frequency bar, and coordinate grid illustrating unified multimodal perception"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Full-Width 4-Column Overview Strip */}
            <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 pt-8 border-t border-slate-200">
              <button
                type="button"
                onClick={() => scrollToSection('offline-workbench')}
                className="text-left p-4 bg-white border border-slate-200 rounded-xl hover:border-sky-400 transition-colors cursor-pointer"
              >
                <div className="text-xs text-slate-500 mb-1">Dual Vision</div>
                <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  2 Modes
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Real-World Camera &amp; Phone Screen
                </div>
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('reference-vault')}
                className="text-left p-4 bg-white border border-slate-200 rounded-xl hover:border-sky-400 transition-colors cursor-pointer"
              >
                <div className="text-xs text-slate-500 mb-1">Local PDF Vault</div>
                <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {vaultBookCount} Book{vaultBookCount === 1 ? '' : 's'}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Indexed locally in device IndexedDB
                </div>
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('reference-vault')}
                className="text-left p-4 bg-white border border-slate-200 rounded-xl hover:border-sky-400 transition-colors cursor-pointer"
              >
                <div className="text-xs text-slate-500 mb-1">Knowledge Taxonomy</div>
                <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  20 Pillars
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Lexical, Factual &amp; Literary references
                </div>
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('offline-workbench')}
                className="text-left p-4 bg-white border border-slate-200 rounded-xl hover:border-sky-400 transition-colors cursor-pointer"
              >
                <div className="text-xs text-slate-500 mb-1">Offline Guarantee</div>
                <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  0 Cloud Calls
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Runs 100% on-device with no internet
                </div>
              </button>
            </div>
          </div>
        </section>

        {/* 100% Offline Dual-Vision & On-Device Voice Sounding Board */}
        <section
          id="offline-workbench"
          className="py-16 md:py-24 border-t border-slate-200 scroll-mt-16"
        >
          <div className="max-w-[1200px] mx-auto px-6 space-y-10">
            <div className="max-w-3xl">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-3">
                <span>100% On-Device Assistant</span>
                <span aria-hidden="true">·</span>
                <span>Camera &amp; Screen Modes</span>
                <span aria-hidden="true">·</span>
                <span>Grounded Strictly in Your Vault</span>
              </div>
              <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-slate-900 mb-4">
                Offline camera, phone screen, and voice sounding board
              </h2>
              <p className="text-base text-slate-600 leading-relaxed">
                Point your camera at something in the real world or capture your
                phone screen, ask a question or talk through an explanation out
                loud, and pull verified citations directly from your locally
                stored PDFs and EPUBs—with zero external network calls.
              </p>
            </div>

            <OfflineWorkbench
              vaultBookCount={vaultBookCount}
              selectedExternalQuery={selectedExternalQuery}
            />
            <PipelineRaceSimulator />
          </div>
        </section>

        {/* Offline Audiobook Reader (Text Cleaning, Normalization, Prosody & Pronunciation Editor) */}
        <OfflineAudiobookReader
          vaultBookCount={vaultBookCount}
          selectedBookRequest={selectedBookRequest}
          onBookCaptured={setVaultBookCount}
        />

        {/* 20-Pillar Offline Reference Vault (Britannica, Roget's, Webster's + All 20 Pillars) */}
        <OfflineReferenceVault
          onLibraryChanged={setVaultBookCount}
          onQueryPillarInWorkbench={(query) => {
            setSelectedExternalQuery({ query, nonce: Date.now() });
            scrollToSection('offline-workbench');
          }}
          onListenBook={(bookId) => {
            setSelectedBookRequest({ bookId, nonce: Date.now() });
            scrollToSection('audiobook-reader');
          }}
        />

        {/* Part 1: How AI Actually Analyzes Things */}
        <HowAiThinksLab />

        {/* Part 3: What Is Readily Available Today */}
        <HardwareFieldGuide />

        {/* Part 4: Current Limitations */}
        <FrontierLimitationsLab />
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="max-w-[1200px] mx-auto px-6 flex flex-wrap items-center justify-between gap-6 text-xs text-slate-500">
          <div className="font-medium text-slate-700">
            Multimodal Lab · 100% Offline Camera, Screen &amp; 20-Pillar Reference Vault
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#offline-workbench" className="hover:text-slate-900 transition-colors">
              Offline Workbench
            </a>
            <a href="#audiobook-reader" className="hover:text-slate-900 transition-colors">
              Audiobook Reader
            </a>
            <a href="#reference-vault" className="hover:text-slate-900 transition-colors">
              20-Pillar Vault
            </a>
            <a href="#how-ai-thinks" className="hover:text-slate-900 transition-colors">
              How AI Thinks
            </a>
          </div>
        </div>
      </footer>

      {/* Real Offline Connectivity Indicator */}
      <OfflineIndicator />
    </div>
  );
}
