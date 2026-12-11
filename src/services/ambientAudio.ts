export type SoundscapeId = 'off' | 'rain' | 'brown' | 'cafe' | 'hearth';

export interface SoundscapeOption {
  id: SoundscapeId;
  label: string;
  description: string;
}

export const SOUNDSCAPE_OPTIONS: SoundscapeOption[] = [
  { id: 'off', label: 'Off', description: 'Silent study' },
  { id: 'rain', label: 'Soft Rain', description: 'Steady rainfall on window glass' },
  { id: 'brown', label: 'Brown Noise', description: 'Deep warm noise for blocking chatter' },
  { id: 'cafe', label: 'Quiet Café', description: 'Soft room tone & distant murmur' },
  { id: 'hearth', label: 'Night Hearth', description: 'Low warmth with gentle crackles' },
];

interface ActiveNodes {
  stop: () => void;
}

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private currentId: SoundscapeId = 'off';
  private activeNodes: ActiveNodes | null = null;
  private volume = 0.45;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, type: 'pink' | 'brown' | 'white', seconds = 6): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * seconds;
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      if (type === 'white') {
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      } else if (type === 'pink') {
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        let b3 = 0;
        let b4 = 0;
        let b5 = 0;
        let b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
          b6 = white * 0.115926;
        }
      } else {
        // Warm Brownian noise with crossfaded seamless loop tail
        let lastOut = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = Math.max(-1, Math.min(1, lastOut * 3.1));
        }
      }

      // Apply short edge crossfade so buffer loops seamlessly without clicks
      const fadeSamples = Math.min(2048, Math.floor(length / 10));
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples;
        data[i] = data[i] * t + data[length - fadeSamples + i] * (1 - t);
      }
    }

    return buffer;
  }

  private buildRain(ctx: AudioContext, dest: AudioNode): ActiveNodes {
    const pinkBuffer = this.createNoiseBuffer(ctx, 'pink', 7);
    const src = ctx.createBufferSource();
    src.buffer = pinkBuffer;
    src.loop = true;

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 220;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 3400;

    // Gentle breeze modulation on rainfall intensity
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 500;
    lfo.connect(lfoGain);
    lfoGain.connect(lowpass.frequency);

    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.65;

    src.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(rainGain);
    rainGain.connect(dest);

    // Subtle secondary body layer
    const bodyBuffer = this.createNoiseBuffer(ctx, 'brown', 6);
    const bodySrc = ctx.createBufferSource();
    bodySrc.buffer = bodyBuffer;
    bodySrc.loop = true;
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.value = 450;
    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.25;
    bodySrc.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(dest);

    src.start();
    bodySrc.start();
    lfo.start();

    return {
      stop: () => {
        try {
          src.stop();
          bodySrc.stop();
          lfo.stop();
          src.disconnect();
          bodySrc.disconnect();
          rainGain.disconnect();
          bodyGain.disconnect();
        } catch {
          // ignore cleanup errors
        }
      },
    };
  }

  private buildBrownNoise(ctx: AudioContext, dest: AudioNode): ActiveNodes {
    const buffer = this.createNoiseBuffer(ctx, 'brown', 8);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.value = 0.78;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start();

    return {
      stop: () => {
        try {
          src.stop();
          src.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      },
    };
  }

  private buildCafe(ctx: AudioContext, dest: AudioNode): ActiveNodes {
    const pinkBuffer = this.createNoiseBuffer(ctx, 'pink', 8);
    const murmurSrc = ctx.createBufferSource();
    murmurSrc.buffer = pinkBuffer;
    murmurSrc.loop = true;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 520;
    bandpass.Q.value = 0.85;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.22;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain);
    lfoGain.connect(bandpass.frequency);

    const murmurGain = ctx.createGain();
    murmurGain.gain.value = 0.52;

    murmurSrc.connect(bandpass);
    bandpass.connect(murmurGain);
    murmurGain.connect(dest);

    // Warm room floor
    const roomBuffer = this.createNoiseBuffer(ctx, 'brown', 6);
    const roomSrc = ctx.createBufferSource();
    roomSrc.buffer = roomBuffer;
    roomSrc.loop = true;
    const roomFilter = ctx.createBiquadFilter();
    roomFilter.type = 'lowpass';
    roomFilter.frequency.value = 260;
    const roomGain = ctx.createGain();
    roomGain.gain.value = 0.45;
    roomSrc.connect(roomFilter);
    roomFilter.connect(roomGain);
    roomGain.connect(dest);

    murmurSrc.start();
    roomSrc.start();
    lfo.start();

    // Occasional soft ambient clink/page rustle pulse
    const timer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1100 + Math.random() * 600, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.015, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.18);
    }, 3800);

    return {
      stop: () => {
        window.clearInterval(timer);
        try {
          murmurSrc.stop();
          roomSrc.stop();
          lfo.stop();
          murmurSrc.disconnect();
          roomSrc.disconnect();
          murmurGain.disconnect();
          roomGain.disconnect();
        } catch {
          // ignore
        }
      },
    };
  }

  private buildHearth(ctx: AudioContext, dest: AudioNode): ActiveNodes {
    const brownBuffer = this.createNoiseBuffer(ctx, 'brown', 7);
    const src = ctx.createBufferSource();
    src.buffer = brownBuffer;
    src.loop = true;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 240;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.16;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.12;

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.65;
    lfo.connect(lfoGain);
    lfoGain.connect(rumbleGain.gain);

    src.connect(lowpass);
    lowpass.connect(rumbleGain);
    rumbleGain.connect(dest);
    src.start();
    lfo.start();

    const whiteBuffer = this.createNoiseBuffer(ctx, 'white', 1);
    const crackleTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      if (Math.random() > 0.65) return;
      const now = this.ctx.currentTime;
      const crackleSrc = this.ctx.createBufferSource();
      crackleSrc.buffer = whiteBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 1800 + Math.random() * 2200;
      hp.Q.value = 2.4;
      const cg = this.ctx.createGain();
      const peak = 0.04 + Math.random() * 0.07;
      cg.gain.setValueAtTime(0.0001, now);
      cg.gain.exponentialRampToValueAtTime(peak, now + 0.004);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.025 + Math.random() * 0.03);

      crackleSrc.connect(hp);
      hp.connect(cg);
      cg.connect(dest);
      crackleSrc.start(now, Math.random() * 0.5, 0.07);
    }, 280);

    return {
      stop: () => {
        window.clearInterval(crackleTimer);
        try {
          src.stop();
          lfo.stop();
          src.disconnect();
          rumbleGain.disconnect();
        } catch {
          // ignore
        }
      },
    };
  }

  public setSoundscape(id: SoundscapeId): void {
    if (this.currentId === id && (id === 'off' || this.activeNodes)) {
      return;
    }

    if (this.activeNodes) {
      this.activeNodes.stop();
      this.activeNodes = null;
    }

    this.currentId = id;

    if (id === 'off') {
      if (this.ctx && this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    switch (id) {
      case 'rain':
        this.activeNodes = this.buildRain(ctx, this.masterGain);
        break;
      case 'brown':
        this.activeNodes = this.buildBrownNoise(ctx, this.masterGain);
        break;
      case 'cafe':
        this.activeNodes = this.buildCafe(ctx, this.masterGain);
        break;
      case 'hearth':
        this.activeNodes = this.buildHearth(ctx, this.masterGain);
        break;
    }

    const targetGain = this.muted ? 0 : this.volume;
    this.masterGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.12);
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.masterGain && this.currentId !== 'off') {
      const targetGain = this.muted ? 0 : this.volume;
      this.masterGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.05);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain && this.currentId !== 'off') {
      const targetGain = this.muted ? 0 : this.volume;
      this.masterGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.06);
    }
  }

  public playCompletionChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Soft warm triad bell (C5 - E5 - G5)
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + index * 0.14;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      const peak = Math.max(0.06, this.volume * 0.22);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.5);
    });
  }
}

export const ambientAudio = new AmbientAudioEngine();
