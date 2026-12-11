import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ambientAudio, SoundscapeId } from '../services/ambientAudio';
import { useMargin } from './MarginContext';

const SOUND_STORAGE_KEY = 'margin_ambient_sound_v1';

interface StoredSoundPrefs {
  soundscape: SoundscapeId;
  volume: number;
  muted: boolean;
  autoPlayWithTimer: boolean;
  chimeOnComplete: boolean;
}

const DEFAULT_SOUND_PREFS: StoredSoundPrefs = {
  soundscape: 'off',
  volume: 0.45,
  muted: false,
  autoPlayWithTimer: false,
  chimeOnComplete: true,
};

function loadStoredSoundPrefs(): StoredSoundPrefs {
  try {
    const raw = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (!raw) return DEFAULT_SOUND_PREFS;
    const parsed = JSON.parse(raw) as Partial<StoredSoundPrefs>;
    return {
      soundscape: parsed.soundscape ?? 'off',
      volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : 0.45,
      muted: Boolean(parsed.muted),
      autoPlayWithTimer: Boolean(parsed.autoPlayWithTimer),
      chimeOnComplete: parsed.chimeOnComplete !== undefined ? Boolean(parsed.chimeOnComplete) : true,
    };
  } catch {
    return DEFAULT_SOUND_PREFS;
  }
}

interface AmbientSoundContextValue {
  soundscape: SoundscapeId;
  /** Currently selected soundscape for auto-play or playback */
  preferredSoundscape: Exclude<SoundscapeId, 'off'>;
  isPlaying: boolean;
  volume: number;
  muted: boolean;
  autoPlayWithTimer: boolean;
  chimeOnComplete: boolean;
  zenModeOpen: boolean;
  sessionIntention: string;
  selectSoundscape: (id: SoundscapeId) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  setAutoPlayWithTimer: (enabled: boolean) => void;
  setChimeOnComplete: (enabled: boolean) => void;
  testChime: () => void;
  openZenMode: () => void;
  closeZenMode: () => void;
  setSessionIntention: (text: string) => void;
}

const AmbientSoundContext = createContext<AmbientSoundContextValue | null>(null);

export const AmbientSoundProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { state } = useMargin();
  const [stored] = useState<StoredSoundPrefs>(() => loadStoredSoundPrefs());

  // Never auto-start audio on page load without a user gesture; restore preference safely
  const [soundscape, setSoundscape] = useState<SoundscapeId>('off');
  const [preferredSoundscape, setPreferredSoundscape] = useState<Exclude<SoundscapeId, 'off'>>(
    stored.soundscape !== 'off' ? stored.soundscape : 'rain'
  );
  const [volume, setVolumeState] = useState<number>(stored.volume);
  const [muted, setMuted] = useState<boolean>(stored.muted);
  const [autoPlayWithTimer, setAutoPlayWithTimerState] = useState<boolean>(stored.autoPlayWithTimer);
  const [chimeOnComplete, setChimeOnCompleteState] = useState<boolean>(stored.chimeOnComplete);
  const [zenModeOpen, setZenModeOpen] = useState<boolean>(false);
  const [sessionIntention, setSessionIntention] = useState<string>('');

  // Persist user preferences
  useEffect(() => {
    try {
      const payload: StoredSoundPrefs = {
        soundscape: soundscape !== 'off' ? soundscape : preferredSoundscape,
        volume,
        muted,
        autoPlayWithTimer,
        chimeOnComplete,
      };
      window.localStorage.setItem(SOUND_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [soundscape, preferredSoundscape, volume, muted, autoPlayWithTimer, chimeOnComplete]);

  useEffect(() => {
    ambientAudio.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    ambientAudio.setMuted(muted);
  }, [muted]);

  const selectSoundscape = useCallback((id: SoundscapeId) => {
    if (id !== 'off') {
      setPreferredSoundscape(id);
    }
    setSoundscape(id);
    ambientAudio.setSoundscape(id);
    if (id !== 'off') {
      setMuted(false);
      ambientAudio.setMuted(false);
    }
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    if (clamped > 0 && muted) {
      setMuted(false);
    }
  }, [muted]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => !prev);
  }, []);

  const setAutoPlayWithTimer = useCallback((enabled: boolean) => {
    setAutoPlayWithTimerState(enabled);
  }, []);

  const setChimeOnComplete = useCallback((enabled: boolean) => {
    setChimeOnCompleteState(enabled);
  }, []);

  const testChime = useCallback(() => {
    ambientAudio.playCompletionChime();
  }, []);

  const openZenMode = useCallback(() => setZenModeOpen(true), []);
  const closeZenMode = useCallback(() => setZenModeOpen(false), []);

  // React to timer transitions:
  // 1) Play gentle chime when timer completes
  // 2) Auto-start/pause ambient audio when autoPlayWithTimer is enabled
  const prevStatusRef = useRef(state.activeTimer.status);
  useEffect(() => {
    const prev = prevStatusRef.current;
    const curr = state.activeTimer.status;

    if (prev === 'running' && curr === 'completed' && chimeOnComplete) {
      ambientAudio.playCompletionChime();
    }

    if (autoPlayWithTimer) {
      if (prev !== 'running' && curr === 'running' && state.activeTimer.phase === 'focus') {
        setSoundscape(preferredSoundscape);
        ambientAudio.setSoundscape(preferredSoundscape);
      } else if (prev === 'running' && (curr === 'paused' || curr === 'idle' || curr === 'completed')) {
        setSoundscape('off');
        ambientAudio.setSoundscape('off');
      }
    }

    prevStatusRef.current = curr;
  }, [
    state.activeTimer.status,
    state.activeTimer.phase,
    autoPlayWithTimer,
    chimeOnComplete,
    preferredSoundscape,
  ]);

  return (
    <AmbientSoundContext.Provider
      value={{
        soundscape,
        preferredSoundscape,
        isPlaying: soundscape !== 'off' && !muted && volume > 0,
        volume,
        muted,
        autoPlayWithTimer,
        chimeOnComplete,
        zenModeOpen,
        sessionIntention,
        selectSoundscape,
        setVolume,
        toggleMute,
        setAutoPlayWithTimer,
        setChimeOnComplete,
        testChime,
        openZenMode,
        closeZenMode,
        setSessionIntention,
      }}
    >
      {children}
    </AmbientSoundContext.Provider>
  );
};

export function useAmbientSound(): AmbientSoundContextValue {
  const ctx = useContext(AmbientSoundContext);
  if (!ctx) throw new Error('useAmbientSound must be used within AmbientSoundProvider');
  return ctx;
}
