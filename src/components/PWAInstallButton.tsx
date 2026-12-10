import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'inline' | 'floating';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'inline' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [dismissedFloating, setDismissedFloating] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (variant === 'floating') {
    if (!isInstallable || dismissedFloating) return null;
    return (
      <div className="fixed bottom-4 right-4 z-50 bg-[#121A29] border border-[#D4AF37]/40 rounded-lg shadow-2xl px-4 py-3 flex items-center gap-3">
        <div className="text-xs">
          <p className="font-semibold text-white">Install AUTOCHRONICLE</p>
          <p className="text-slate-400">Launch offline from your home screen</p>
        </div>
        <button
          type="button"
          onClick={() => void install()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080C14] rounded-md hover:bg-[#E5C567] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Install App
        </button>
        <button
          type="button"
          onClick={() => setDismissedFloating(true)}
          aria-label="Dismiss install prompt"
          className="p-1 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#121A29] text-[#E5C567] border border-[#D4AF37]/50 rounded-md hover:bg-[#D4AF37] hover:text-[#080C14] transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#121A29] text-slate-200 border border-white/15 rounded-md hover:border-[#D4AF37]/60 hover:text-[#E5C567] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Share className="w-3.5 h-3.5" />
          Install on iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <div className="w-full max-w-sm rounded-lg bg-[#121A29] border border-white/15 p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-semibold text-white">Install on iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close iOS install instructions"
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-sm text-slate-300 space-y-2 leading-relaxed mb-5">
                <li>
                  1. Tap the <strong className="text-white">Share</strong> button in Safari’s
                  toolbar.
                </li>
                <li>
                  2. Scroll down and tap{' '}
                  <strong className="text-white">Add to Home Screen</strong>.
                </li>
                <li>
                  3. Tap <strong className="text-white">Add</strong> to install AUTOCHRONICLE.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080C14] rounded-md hover:bg-[#E5C567] transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
