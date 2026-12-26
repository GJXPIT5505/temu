// Real recorded football SFX manager for Main Bola Kampung 3D.
// Uses bundled royalty-free MP3s in /sfx/bola/ with pooled zero-latency playback
// and graceful fallback to synthesized WebAudio if offline/blocked.

import { playSfx } from './soundSynth';

export type BolaSfxKey = 'kick' | 'pass' | 'whistle' | 'goal-cheer' | 'jurus' | 'chicken';

const SFX_PATHS: Record<BolaSfxKey, string> = {
  kick: '/sfx/bola/kick.mp3',
  pass: '/sfx/bola/pass.mp3',
  whistle: '/sfx/bola/whistle.mp3',
  'goal-cheer': '/sfx/bola/goal-cheer.mp3',
  jurus: '/sfx/bola/jurus.mp3',
  chicken: '/sfx/bola/chicken.mp3',
};

const POOL_SIZE = 3;

class BolaAudioManager {
  private pools = new Map<BolaSfxKey, HTMLAudioElement[]>();
  private cursors = new Map<BolaSfxKey, number>();
  private ambient: HTMLAudioElement | null = null;
  private muted = false;

  preload() {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    (Object.keys(SFX_PATHS) as BolaSfxKey[]).forEach((key) => {
      if (this.pools.has(key)) return;
      const list: HTMLAudioElement[] = [];
      for (let i = 0; i < POOL_SIZE; i++) {
        const a = new Audio(SFX_PATHS[key]);
        a.preload = 'auto';
        list.push(a);
      }
      this.pools.set(key, list);
      this.cursors.set(key, 0);
    });
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ambient) {
      this.ambient.muted = m;
    }
  }

  isMuted() {
    return this.muted;
  }

  play(key: BolaSfxKey, volume = 0.78) {
    if (this.muted || typeof window === 'undefined') return;
    this.preload();
    const pool = this.pools.get(key);
    if (!pool || pool.length === 0) {
      playSfx(key === 'goal-cheer' ? 'win' : 'drop', volume);
      return;
    }
    const idx = this.cursors.get(key) ?? 0;
    this.cursors.set(key, (idx + 1) % pool.length);
    const el = pool[idx];
    try {
      el.pause();
      el.currentTime = 0;
      el.volume = Math.max(0, Math.min(1, volume));
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Fallback to WebAudio synth if browser autoplay policy blocks HTMLAudio
          playSfx(key === 'goal-cheer' ? 'win' : key === 'jurus' ? 'glass' : 'drop', volume * 0.75);
        });
      }
    } catch {
      playSfx('drop', volume * 0.75);
    }
  }

  startAmbient(volume = 0.14) {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    if (!this.ambient) {
      this.ambient = new Audio('/sfx/bola/crowd-ambient.mp3');
      this.ambient.loop = true;
      this.ambient.preload = 'auto';
    }
    this.ambient.volume = Math.max(0, Math.min(1, volume));
    this.ambient.muted = this.muted;
    this.ambient.play().catch(() => {});
  }

  stopAmbient() {
    if (!this.ambient) return;
    try {
      this.ambient.pause();
      this.ambient.currentTime = 0;
    } catch {
      // ignore
    }
  }
}

export const bolaAudio = new BolaAudioManager();
