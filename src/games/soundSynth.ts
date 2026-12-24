import type { GameId } from '../../shared/types';

// ============================================================================
// TEMU Zero-Latency WebAudio Engine (All Devices: iOS Safari, Android, Desktop)
// - SFX: Pre-decoded AudioBuffers in a single shared AudioContext (<5ms latency,
//   polyphonic, zero stutter on rapid arcade taps, unlocked on first user gesture).
// - BGM: Streamed lazily via HTMLAudioElement (never preloaded on initial page load)
//   with rAF smooth fade & automatic pause when tab is backgrounded.
// ============================================================================

export type SfxName =
  | 'click'
  | 'pop'
  | 'pop2'
  | 'correct'
  | 'win'
  | 'wrong'
  | 'drop'
  | 'glass'
  | 'open'
  | 'switch'
  | 'question'
  | 'tick'
  | 'back';

export type BgmTrackId = 'party' | 'arcade' | 'social' | 'chill' | 'nusantara';

export interface BgmTrackMeta {
  id: BgmTrackId;
  title: string;
  vibe: string;
  src: string;
}

export const BGM_TRACKS: Record<BgmTrackId, BgmTrackMeta> = {
  party: {
    id: 'party',
    title: 'Breezy Afternoon Terrace',
    vibe: 'Jazz Lounge · Party',
    src: '/audio/bgm/party.mp3',
  },
  arcade: {
    id: 'arcade',
    title: 'Basement Groove 86',
    vibe: 'Funk Bounce · Arcade',
    src: '/audio/bgm/arcade.mp3',
  },
  social: {
    id: 'social',
    title: 'Dust on the Morning Keys',
    vibe: 'Chillhop · Tongkrongan',
    src: '/audio/bgm/social.mp3',
  },
  chill: {
    id: 'chill',
    title: 'After School Rain',
    vibe: 'Cozy Rain · Angkringan',
    src: '/audio/bgm/chill.mp3',
  },
  nusantara: {
    id: 'nusantara',
    title: 'Bamboo Shadow Waltz',
    vibe: 'Bamboo Zen · Nusantara',
    src: '/audio/bgm/nusantara.mp3',
  },
};

export function getBgmForGame(gameId: GameId): BgmTrackMeta {
  switch (gameId) {
    case 'tangkap-cilok':
    case 'balap-kelereng':
    case 'balap-becak':
    case 'tap-secepatnya':
    case 'suit-online':
      return BGM_TRACKS.arcade;
    case 'quiz-nusantara':
    case 'tebak-daerah':
    case 'memory-card':
    case 'bikin-cerita-bareng':
      return BGM_TRACKS.nusantara;
    case 'angkringan-deep-talk':
    case 'virtual-nongkrong':
    case 'karaoke-room':
      return BGM_TRACKS.chill;
    case 'cerita-berantai':
    case 'debat-receh':
    case 'hot-seat':
    case 'tebak-suara':
    case 'si-paling':
    case 'misi-rahasia':
      return BGM_TRACKS.social;
    default:
      return BGM_TRACKS.party;
  }
}

const CORE_SFX: SfxName[] = [
  'click',
  'pop',
  'pop2',
  'correct',
  'win',
  'wrong',
  'drop',
  'glass',
  'open',
  'switch',
  'question',
  'tick',
  'back',
];

class TemuAudioManager {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private buffers = new Map<SfxName, AudioBuffer>();
  private loadingBuffers = new Set<SfxName>();
  private preloaded = false;
  private lastPlayAt = new Map<SfxName, number>();

  private bgmEl: HTMLAudioElement | null = null;
  private currentTrackId: BgmTrackId | null = null;
  private bgmVolume = 0.24;
  private sfxVolume = 0.6;
  private bgmMuted = false;
  private sfxMuted = false;
  private fadeRaf: number | null = null;
  private unlockBound = false;
  private userLockedTrack = false;
  private listeners = new Set<() => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      this.bindMobileUnlock();
      document.addEventListener('visibilitychange', () => {
        if (!this.bgmEl || this.bgmMuted) return;
        if (document.hidden) {
          this.bgmEl.pause();
        } else if (this.currentTrackId) {
          this.bgmEl.play().then(() => this.emitChange()).catch(() => {});
        }
      });
    }
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emitChange() {
    for (const fn of this.listeners) fn();
  }

  private bindMobileUnlock() {
    if (this.unlockBound) return;
    this.unlockBound = true;
    const unlock = () => {
      this.ensureContext();
      this.preloadCoreSfx();
      if (!this.bgmMuted) {
        if (!this.bgmEl) {
          this.startBgm(this.currentTrackId ?? 'party');
        } else if (this.bgmEl.paused) {
          this.bgmEl.volume = this.bgmVolume;
          this.bgmEl
            .play()
            .then(() => {
              this.emitChange();
              window.removeEventListener('pointerdown', unlock, true);
              window.removeEventListener('keydown', unlock, true);
              window.removeEventListener('touchstart', unlock, true);
            })
            .catch(() => {});
          return;
        }
      }
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      window.removeEventListener('touchstart', unlock, true);
    };
    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true, passive: true });
    window.addEventListener('touchstart', unlock, { capture: true, passive: true });
  }

  ensureAutoplay(defaultTrack: BgmTrackId = 'party') {
    if (typeof window === 'undefined') return;
    if (!this.currentTrackId) {
      this.startBgm(defaultTrack);
    } else if (!this.bgmMuted && this.bgmEl && this.bgmEl.paused) {
      this.bgmEl.play().then(() => this.emitChange()).catch(() => {});
    }
  }

  ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx({ latencyHint: 'interactive' });
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  preloadCoreSfx() {
    if (this.preloaded || typeof window === 'undefined') return;
    this.preloaded = true;
    const ctx = this.ensureContext();
    if (!ctx) return;
    for (const name of CORE_SFX) {
      void this.loadBuffer(name);
    }
  }

  private async loadBuffer(name: SfxName): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(name);
    if (cached) return cached;
    if (this.loadingBuffers.has(name)) return null;
    const ctx = this.ensureContext();
    if (!ctx) return null;

    this.loadingBuffers.add(name);
    try {
      const res = await fetch(`/audio/sfx/${name}.wav`, { cache: 'force-cache' });
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      this.buffers.set(name, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      this.loadingBuffers.delete(name);
    }
  }

  /**
   * Zero-latency (<5ms) polyphonic SFX playback via decoded WebAudio AudioBuffer.
   */
  playSfx(name: SfxName, volumeScale = 1) {
    if (this.sfxMuted || typeof window === 'undefined') return;

    // Tiny 32ms per-sound anti-spam guard so rapid pointer events never clip audio
    const now = performance.now();
    const prev = this.lastPlayAt.get(name) ?? 0;
    if (now - prev < 32) return;
    this.lastPlayAt.set(name, now);

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const buffer = this.buffers.get(name);
    if (!buffer) {
      // Trigger async decode so next call is instant (<5ms)
      void this.loadBuffer(name).then((buf) => {
        if (buf && !this.sfxMuted) this.triggerBuffer(ctx, buf, volumeScale);
      });
      return;
    }

    this.triggerBuffer(ctx, buffer, volumeScale);
  }

  private triggerBuffer(ctx: AudioContext, buffer: AudioBuffer, volumeScale: number) {
    if (!this.sfxGain) return;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buffer;
    // Subtle organic pitch variance so rapid taps feel alive, never robotic
    src.playbackRate.value = 0.96 + Math.random() * 0.08;
    gain.gain.value = Math.max(0.05, Math.min(1.2, volumeScale));
    src.connect(gain);
    gain.connect(this.sfxGain);
    src.start(0);
  }

  startBgm(trackId: BgmTrackId, userManual = false) {
    if (typeof window === 'undefined') return;
    const track = BGM_TRACKS[trackId];
    if (!track) return;
    if (userManual) this.userLockedTrack = true;
    if (!userManual && this.userLockedTrack && this.currentTrackId) return;

    // Preload decoded SFX so taps have 0ms delay
    this.preloadCoreSfx();

    if (this.currentTrackId === trackId && this.bgmEl) {
      if (!this.bgmMuted && this.bgmEl.paused) {
        this.bgmEl
          .play()
          .then(() => {
            this.fadeTo(this.bgmVolume, 350);
            this.emitChange();
          })
          .catch(() => {});
      }
      this.emitChange();
      return;
    }

    this.stopBgmImmediate(false);

    const audio = new Audio();
    audio.preload = 'metadata';
    audio.src = track.src;
    audio.loop = true;
    audio.volume = 0;
    this.bgmEl = audio;
    this.currentTrackId = trackId;
    this.emitChange();

    if (!this.bgmMuted) {
      audio
        .play()
        .then(() => {
          this.fadeTo(this.bgmVolume, 450);
          this.emitChange();
        })
        .catch(() => {
          // Will resume automatically on next user tap via bindMobileUnlock
          this.emitChange();
        });
    }
  }

  private fadeTo(targetVol: number, durationMs: number) {
    if (this.fadeRaf !== null) cancelAnimationFrame(this.fadeRaf);
    if (!this.bgmEl) return;
    const startVol = this.bgmEl.volume;
    const startAt = performance.now();

    const step = (now: number) => {
      if (!this.bgmEl) return;
      const t = Math.min(1, (now - startAt) / durationMs);
      this.bgmEl.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * t));
      if (t < 1) {
        this.fadeRaf = requestAnimationFrame(step);
      } else {
        this.fadeRaf = null;
      }
    };
    this.fadeRaf = requestAnimationFrame(step);
  }

  stopBgmImmediate(notify = true) {
    if (this.fadeRaf !== null) {
      cancelAnimationFrame(this.fadeRaf);
      this.fadeRaf = null;
    }
    if (this.bgmEl) {
      this.bgmEl.pause();
      this.bgmEl.src = '';
      this.bgmEl.load();
      this.bgmEl = null;
    }
    this.currentTrackId = null;
    if (notify) this.emitChange();
  }

  setBgmMuted(muted: boolean) {
    this.bgmMuted = muted;
    if (!this.bgmEl) {
      if (!muted) this.startBgm(this.currentTrackId ?? 'party', true);
      this.emitChange();
      return;
    }
    if (muted) {
      this.bgmEl.pause();
      this.emitChange();
    } else {
      this.bgmEl.volume = this.bgmVolume;
      this.bgmEl
        .play()
        .then(() => this.emitChange())
        .catch(() => this.emitChange());
    }
  }

  setSfxMuted(muted: boolean) {
    this.sfxMuted = muted;
    this.emitChange();
  }

  setBgmVolume(vol: number) {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    if (this.bgmEl && !this.bgmMuted) {
      this.bgmEl.volume = this.bgmVolume;
    }
    this.emitChange();
  }

  getState() {
    return {
      trackId: this.currentTrackId,
      bgmMuted: this.bgmMuted,
      sfxMuted: this.sfxMuted,
      bgmVolume: this.bgmVolume,
      isPlaying: Boolean(this.bgmEl && !this.bgmEl.paused),
    };
  }
}

export const gameAudio = new TemuAudioManager();

export function playSfx(name: SfxName, volumeScale = 1) {
  gameAudio.playSfx(name, volumeScale);
}

/**
 * Maps legacy tone semantics directly onto zero-latency WebAudio studio WAV buffers.
 */
export function playTone(freq: number, _durationSec = 0.2, type: OscillatorType = 'triangle', volume = 0.15) {
  if (type === 'sawtooth' || freq < 260) {
    gameAudio.playSfx('wrong', Math.min(1, volume * 4));
  } else if (freq >= 760) {
    gameAudio.playSfx('glass', Math.min(1, volume * 4.5));
  } else if (freq >= 640) {
    gameAudio.playSfx('correct', Math.min(1, volume * 4.5));
  } else if (freq >= 500) {
    gameAudio.playSfx('pop', Math.min(1, volume * 4.5));
  } else {
    gameAudio.playSfx('pop2', Math.min(1, volume * 4.5));
  }
}

// Warm Rhodes-like melody playback for Tebak Lagu
export function playMelody(notes: [number, number][], tempoMs = 270) {
  const ctx = gameAudio.ensureContext();
  if (!ctx) return;
  let offset = ctx.currentTime + 0.03;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1800;
  filter.connect(ctx.destination);

  for (const [freq, beats] of notes) {
    const dur = (beats * tempoMs) / 1000;
    if (freq > 0) {
      [1, 2].forEach((mult, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq * mult, offset);
        const peak = idx === 0 ? 0.2 : 0.055;
        gain.gain.setValueAtTime(0.0001, offset);
        gain.gain.linearRampToValueAtTime(peak, offset + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0008, offset + dur * 1.15);
        osc.connect(gain);
        gain.connect(filter);
        osc.start(offset);
        osc.stop(offset + dur * 1.2);
      });
    }
    offset += dur;
  }
}

export type SoundEffectId =
  | 'gong'
  | 'telolet'
  | 'kentongan'
  | 'hujan'
  | 'arcade-coin'
  | 'jangkrik'
  | 'bel-sepeda'
  | 'ketuk-pintu'
  | 'petir'
  | 'alarm'
  | 'kucing'
  | 'bersulang';

export function playSoundEffect(id: SoundEffectId) {
  const ctx = gameAudio.ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (id === 'gong') {
    [98, 147, 196, 261.6].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 2.2);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.22 / (i + 1), now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 2.2);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 2.25);
    });
  } else if (id === 'telolet') {
    playMelody(
      [
        [523.25, 0.55],
        [659.25, 0.55],
        [523.25, 0.55],
        [783.99, 0.95],
        [659.25, 0.55],
        [783.99, 1.15],
      ],
      165
    );
  } else if (id === 'kentongan') {
    [0, 0.24, 0.48, 0.84, 1.08].forEach((delay, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx % 2 === 0 ? 440 : 350, now + delay);
      osc.frequency.exponentialRampToValueAtTime(220, now + delay + 0.09);
      g.gain.setValueAtTime(0.26, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.11);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + 0.12);
    });
  } else if (id === 'hujan') {
    const bufferSize = ctx.sampleRate * 1.8;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * 0.9;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1100;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.26, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.008, now + 1.75);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  } else if (id === 'arcade-coin') {
    gameAudio.playSfx('win', 0.9);
  } else if (id === 'jangkrik') {
    [0, 0.26, 0.52, 0.92, 1.18].forEach((d) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(3800, now + d);
      g.gain.setValueAtTime(0.06, now + d);
      g.gain.exponentialRampToValueAtTime(0.001, now + d + 0.08);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + d);
      osc.stop(now + d + 0.09);
    });
  } else if (id === 'bel-sepeda') {
    [0, 0.18].forEach((d) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2200, now + d);
      g.gain.setValueAtTime(0.18, now + d);
      g.gain.exponentialRampToValueAtTime(0.001, now + d + 0.35);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + d);
      osc.stop(now + d + 0.36);
    });
  } else if (id === 'ketuk-pintu') {
    [0, 0.24, 0.48].forEach((d) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, now + d);
      osc.frequency.exponentialRampToValueAtTime(75, now + d + 0.08);
      g.gain.setValueAtTime(0.32, now + d);
      g.gain.exponentialRampToValueAtTime(0.001, now + d + 0.09);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + d);
      osc.stop(now + d + 0.1);
    });
  } else if (id === 'petir') {
    const bufferSize = ctx.sampleRate * 1.6;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.55));
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.005, now + 1.55);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  } else if (id === 'alarm') {
    [0, 0.2, 0.4, 0.8, 1.0, 1.2].forEach((d) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(980, now + d);
      g.gain.setValueAtTime(0.08, now + d);
      g.gain.exponentialRampToValueAtTime(0.001, now + d + 0.11);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + d);
      osc.stop(now + d + 0.12);
    });
  } else if (id === 'kucing') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(860, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.62);
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.68);
  } else if (id === 'bersulang') {
    gameAudio.playSfx('glass', 1.0);
  }
}
