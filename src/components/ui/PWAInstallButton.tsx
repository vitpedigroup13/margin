import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'panel';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const canShowPrompt = isInstallable || isIOS;
  if (!canShowPrompt) {
    return null;
  }

  const handleAction = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'panel' ? (
        <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-[var(--text-primary)] flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[var(--accent-sage-deep)]" />
              <span>Install MARGIN App</span>
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              {isIOS
                ? 'Add MARGIN to your iPhone or iPad Home Screen for a full-screen app experience.'
                : 'Install MARGIN on your device for full-screen launch and quick home screen access.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleAction}
            className="btn-tactile inline-flex items-center justify-center gap-2 min-h-[38px] px-4 py-2 rounded-md text-xs font-medium bg-[var(--action-primary)] text-[var(--action-primary-ink)] hover:bg-[var(--action-primary-hover)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isIOS ? <Share className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            <span>{isIOS ? 'Add to Home Screen' : 'Install App'}</span>
          </button>
        </section>
      ) : (
        <button
          type="button"
          onClick={handleAction}
          className="w-full flex items-center gap-3 px-3.5 py-3 rounded-md text-sm min-h-[44px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
        >
          {isIOS ? (
            <Share className="w-4 h-4 text-[var(--accent-sage-deep)] shrink-0" />
          ) : (
            <Download className="w-4 h-4 text-[var(--accent-sage-deep)] shrink-0" />
          )}
          <span className="font-medium">
            {isIOS ? 'Add to Home Screen' : 'Install MARGIN App'}
          </span>
        </button>
      )}

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4 animate-modal-backdrop"
        >
          <div className="w-full max-w-sm rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 space-y-4 animate-modal-panel">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="ios-install-title"
                  className="font-serif-editorial text-lg font-medium text-[var(--text-primary)]"
                >
                  Install on iPhone or iPad
                </h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Safari does not display an automatic install dialog. Follow these two steps:
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close installation instructions"
                className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-2.5 text-sm text-[var(--text-primary)] list-decimal list-inside">
              <li>
                Tap the <span className="font-medium">Share</span> button in Safari&apos;s toolbar.
              </li>
              <li>
                Scroll down and select <span className="font-medium">Add to Home Screen</span>.
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="btn-tactile w-full min-h-[40px] rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};
