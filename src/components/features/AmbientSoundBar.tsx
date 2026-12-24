import React from 'react';
import { Bell, Volume2, VolumeX } from 'lucide-react';
import { useAmbientSound } from '../../context/AmbientSoundContext';
import { SOUNDSCAPE_OPTIONS } from '../../services/ambientAudio';
import { ToggleSwitch } from '../ui/Primitives';

interface AmbientSoundBarProps {
  variant?: 'inline' | 'zen';
}

export const AmbientSoundBar: React.FC<AmbientSoundBarProps> = ({ variant = 'inline' }) => {
  const {
    soundscape,
    volume,
    muted,
    autoPlayWithTimer,
    chimeOnComplete,
    selectSoundscape,
    setVolume,
    toggleMute,
    setAutoPlayWithTimer,
    setChimeOnComplete,
    testChime,
  } = useAmbientSound();

  const isZen = variant === 'zen';

  return (
    <div
      className={
        isZen
          ? 'w-full max-w-3xl mx-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]/85 backdrop-blur-sm px-4 py-3.5 space-y-3'
          : 'pt-6 border-t border-[var(--border-hairline)] space-y-4'
      }
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 min-w-0">
          <span className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap shrink-0">
            Ambient Sound
          </span>

          <div
            role="group"
            aria-label="Ambient soundscape"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-md bg-[var(--bg-stone)]"
          >
            {SOUNDSCAPE_OPTIONS.map((opt) => {
              const active = soundscape === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.description}
                  aria-pressed={active}
                  onClick={() => selectSoundscape(opt.id)}
                  className={`px-2.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Volume & Mute */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute ambient sound' : 'Mute ambient sound'}
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            {muted || volume === 0 || soundscape === 'off' ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4 text-[var(--accent-sage-deep)]" />
            )}
          </button>

          <label className="flex items-center gap-2.5 text-xs text-[var(--text-muted)]">
            <span className="sr-only">Ambient volume</span>
            <input
              type="range"
              min={0}
              max={100}
              value={muted ? 0 : Math.round(volume * 100)}
              onChange={(e) => setVolume(Number(e.target.value) / 100)}
              aria-label="Ambient sound volume"
              className="margin-slider w-24 sm:w-28"
            />
            <span className="font-mono-tabular w-9 text-right text-[11px] text-[var(--text-secondary)]">
              {muted ? '0%' : `${Math.round(volume * 100)}%`}
            </span>
          </label>
        </div>
      </div>

      {/* Sound Behavior Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5">
          <div className="inline-flex items-center gap-2.5">
            <ToggleSwitch
              id={`ambient-autoplay-${variant}`}
              checked={autoPlayWithTimer}
              onChange={setAutoPlayWithTimer}
              ariaLabel="Play automatically with focus timer"
            />
            <label
              htmlFor={`ambient-autoplay-${variant}`}
              className="cursor-pointer select-none"
            >
              Play automatically with focus timer
            </label>
          </div>

          <div className="inline-flex items-center gap-2.5">
            <ToggleSwitch
              id={`ambient-chime-${variant}`}
              checked={chimeOnComplete}
              onChange={setChimeOnComplete}
              ariaLabel="Gentle chime on completion"
            />
            <label
              htmlFor={`ambient-chime-${variant}`}
              className="cursor-pointer select-none"
            >
              Gentle chime on completion
            </label>
          </div>
        </div>

        <button
          type="button"
          onClick={testChime}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Bell className="w-3.5 h-3.5" />
          <span>Preview chime</span>
        </button>
      </div>
    </div>
  );
};
