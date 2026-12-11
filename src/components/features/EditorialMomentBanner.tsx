import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { useMargin } from '../../context/MarginContext';

const MOMENT_DURATION_MS = 5500;

const TONE_ACCENT_BAR: Record<'sage' | 'clay' | 'oat' | 'lavender', string> = {
  sage: 'bg-[#8B9B83] dark:bg-[#849E92]',
  clay: 'bg-[#D5A18E] dark:bg-[#C48E7A]',
  oat: 'bg-[#C5B78E] dark:bg-[#D4C8A8]',
  lavender: 'bg-[#9E9AB2] dark:bg-[#A8A6B9]',
};

const TONE_KICKER_TEXT: Record<'sage' | 'clay' | 'oat' | 'lavender', string> = {
  sage: 'text-[#4E5E47] dark:text-[#9CB6AA]',
  clay: 'text-[#8D5441] dark:text-[#DAA795]',
  oat: 'text-[#73643B] dark:text-[#E4DAC0]',
  lavender: 'text-[#5A566E] dark:text-[#C4C2D3]',
};

export const EditorialMomentBanner: React.FC = () => {
  const { encouragingMoment, dismissEncouragingMoment } = useMargin();
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setPaused(false);
  }, [encouragingMoment?.id]);

  useEffect(() => {
    if (!encouragingMoment || paused) return;
    const timer = window.setTimeout(() => {
      dismissEncouragingMoment();
    }, MOMENT_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [encouragingMoment, paused, dismissEncouragingMoment]);

  return (
    <div
      aria-live="polite"
      className="fixed top-16 lg:top-20 right-4 lg:right-8 z-[70] w-[calc(100%-2rem)] max-w-sm pointer-events-none"
    >
      <AnimatePresence mode="wait">
        {encouragingMoment && (
          <motion.aside
            key={encouragingMoment.id}
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            className="pointer-events-auto relative overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-md"
          >
            {/* Subtle top hairline accent */}
            <div className={`h-[2px] w-full ${TONE_ACCENT_BAR[encouragingMoment.tone]}`} />

            <div className="px-4 py-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <span
                  className={`font-mono-tabular text-[11px] font-medium ${TONE_KICKER_TEXT[encouragingMoment.tone]}`}
                >
                  {encouragingMoment.kicker}
                </span>

                <div className="flex items-center gap-2 shrink-0">
                  {encouragingMoment.actionLabel && encouragingMoment.onAction && (
                    <button
                      type="button"
                      onClick={() => {
                        encouragingMoment.onAction?.();
                        dismissEncouragingMoment();
                      }}
                      className="text-xs font-medium text-[var(--accent-sage-deep)] hover:underline cursor-pointer"
                    >
                      {encouragingMoment.actionLabel}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={dismissEncouragingMoment}
                    aria-label="Dismiss encouraging note"
                    className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="font-serif-editorial text-base leading-snug text-[var(--text-primary)]">
                {encouragingMoment.headline}
              </p>

              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {encouragingMoment.message}
              </p>
            </div>

            {/* Auto-dismiss progress hairline */}
            {!paused && (
              <motion.div
                key={`bar-${encouragingMoment.id}`}
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: MOMENT_DURATION_MS / 1000, ease: 'linear' }}
                style={{ transformOrigin: 'left' }}
                className={`h-[2px] w-full opacity-50 ${TONE_ACCENT_BAR[encouragingMoment.tone]}`}
              />
            )}
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
};
