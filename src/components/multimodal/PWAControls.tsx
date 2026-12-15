import { useState } from 'react';
import { Download, WifiOff, Share, X } from 'lucide-react';
import { usePWAInstall } from '../../lib/multimodal/usePWAInstall';
import { useOnlineStatus } from '../../lib/multimodal/useOnlineStatus';
import { isAndroidAppRuntime, isAndroidLocalHost } from '../../lib/platform-bridge';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isAndroidAppRuntime() || isAndroidLocalHost() || isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        Install Offline App
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-xl hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        {isIOS ? 'Install on iPhone' : 'Install for Offline Use'}
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install app for offline use"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  Install Pocket PDA Offline Library on Your Device
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Keeps the app interface and your imported reference books
                  available with zero internet.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-slate-700 list-decimal pl-5">
                <li>
                  Tap the{' '}
                  <span className="inline-flex items-center gap-1 font-medium text-slate-900">
                    <Share className="w-3.5 h-3.5" aria-hidden="true" />
                    Share
                  </span>{' '}
                  button in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap{' '}
                  <strong className="text-slate-900">Add to Home Screen</strong>.
                </li>
                <li>
                  Open Pocket PDA Offline Library from your Home Screen—your imported books
                  stay stored locally on your phone.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-slate-700 list-decimal pl-5">
                <li>
                  Open the browser menu (or look for the install icon in the
                  address bar).
                </li>
                <li>
                  Select <strong className="text-slate-900">Install app</strong>{' '}
                  or <strong className="text-slate-900">Add to Home Screen</strong>.
                </li>
                <li>
                  Import your reference books into the Offline Reference Vault
                  below before heading offline.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 text-xs font-medium text-white bg-slate-900 rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-md"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Offline Mode — Local Reference Vault &amp; Voice Study Active</span>
    </div>
  );
}
