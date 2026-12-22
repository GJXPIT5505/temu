import { Room, RoomEvent, Track, type RemoteAudioTrack, type Participant } from 'livekit-client';
import { requestLiveKitTokenApi } from './realtime';

export type VoiceConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'setup-required'
  | 'error';

export interface VoiceCallbacks {
  onStateChange: (state: VoiceConnectionState, message: string) => void;
  onActiveSpeakersChange: (speakerIdentities: string[]) => void;
  onLocalMicChange: (active: boolean) => void;
  onLocalSpeakingLevel: (level: number) => void;
}

/**
 * Real WebRTC Voice Client via LiveKit SFU.
 * Safety Guarantees:
 * 1. NEVER activates the user's microphone automatically on join.
 * 2. Requires explicit user click & browser microphone permission.
 * 3. Does NOT record or store any voice stream.
 * 4. Clearly surfaces 'setup-required' when backend LiveKit credentials are absent.
 */
export class TemuVoiceClient {
  private lkRoom: Room | null = null;
  private remoteAudioEls: HTMLAudioElement[] = [];
  private masterVolume = 0.85;
  private localTestStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private meterRaf: number | null = null;
  private cb: VoiceCallbacks;
  private isLiveKitConnected = false;

  constructor(callbacks: VoiceCallbacks) {
    this.cb = callbacks;
  }

  async connect(params: {
    roomId: string;
    roomCode?: string;
    userId: string;
    displayName: string;
    listenOnly: boolean;
  }): Promise<{ configured: boolean }> {
    await this.disconnect();
    this.cb.onStateChange('connecting', 'Menghubungkan layanan suara…');

    try {
      const tokenRes = await requestLiveKitTokenApi(params);

      if (!tokenRes.configured || !tokenRes.url || !tokenRes.token) {
        this.isLiveKitConnected = false;
        this.cb.onStateChange('setup-required', tokenRes.message);
        return { configured: false };
      }

      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
      });

      room.on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
        this.cb.onActiveSpeakersChange(speakers.map((s) => s.identity));
      });

      room.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === Track.Kind.Audio) {
          const el = (track as RemoteAudioTrack).attach();
          el.volume = this.masterVolume;
          document.body.appendChild(el);
          this.remoteAudioEls.push(el);
        }
      });

      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach().forEach((el) => el.remove());
      });

      room.on(RoomEvent.Disconnected, () => {
        this.isLiveKitConnected = false;
        this.cb.onLocalMicChange(false);
        this.cb.onStateChange('idle', 'Terputus dari room suara.');
      });

      await room.connect(tokenRes.url, tokenRes.token);
      // Explicitly keep mic OFF on join — never auto-activate microphone!
      await room.localParticipant.setMicrophoneEnabled(false);

      this.lkRoom = room;
      this.isLiveKitConnected = true;
      this.cb.onLocalMicChange(false);
      this.cb.onStateChange('connected', 'LiveKit WebRTC terhubung (Mic mati — klik untuk bicara).');
      return { configured: true };
    } catch (err) {
      this.isLiveKitConnected = false;
      this.cb.onStateChange('error', `Gagal menghubungkan voice SFU: ${String(err)}`);
      return { configured: false };
    }
  }

  /**
   * Explicitly toggle microphone ONLY upon direct user interaction.
   * Requests browser permission explicitly.
   */
  async setMicrophoneEnabled(enabled: boolean): Promise<{ ok: boolean; error?: string }> {
    if (!enabled) {
      if (this.lkRoom && this.isLiveKitConnected) {
        await this.lkRoom.localParticipant.setMicrophoneEnabled(false);
      }
      this.stopLocalMeter();
      this.cb.onLocalMicChange(false);
      this.cb.onLocalSpeakingLevel(0);
      return { ok: true };
    }

    // Explicit browser permission check
    if (!navigator.mediaDevices?.getUserMedia) {
      return { ok: false, error: 'Browser tidak mendukung akses mikrofon WebRTC.' };
    }

    try {
      if (this.lkRoom && this.isLiveKitConnected) {
        await this.lkRoom.localParticipant.setMicrophoneEnabled(true);
        this.cb.onLocalMicChange(true);
        return { ok: true };
      }

      // When LiveKit SFU is awaiting setup, allow explicit local mic hardware check (not transmitted, never recorded)
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      this.localTestStream = stream;
      this.startLocalMeter(stream);
      this.cb.onLocalMicChange(true);
      return { ok: true };
    } catch (err) {
      this.cb.onLocalMicChange(false);
      return {
        ok: false,
        error:
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Izin mikrofon ditolak browser. Aktifkan izin mikrofon secara manual untuk berbicara.'
            : `Tidak bisa mengakses mikrofon: ${String(err)}`,
      };
    }
  }

  setMasterVolume(volume: number) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    this.remoteAudioEls.forEach((el) => {
      el.volume = this.masterVolume;
    });
  }

  private startLocalMeter(stream: MediaStream) {
    this.stopLocalMeter();
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      this.audioCtx = ctx;

      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        this.cb.onLocalSpeakingLevel(Math.min(1, rms * 5));
        this.meterRaf = requestAnimationFrame(tick);
      };
      this.meterRaf = requestAnimationFrame(tick);
    } catch {
      // ignore AudioContext restriction
    }
  }

  private stopLocalMeter() {
    if (this.meterRaf !== null) {
      cancelAnimationFrame(this.meterRaf);
      this.meterRaf = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    if (this.localTestStream) {
      this.localTestStream.getTracks().forEach((t) => t.stop());
      this.localTestStream = null;
    }
  }

  async disconnect() {
    this.stopLocalMeter();
    this.remoteAudioEls.forEach((el) => el.remove());
    this.remoteAudioEls = [];
    if (this.lkRoom) {
      await this.lkRoom.disconnect();
      this.lkRoom = null;
    }
    this.isLiveKitConnected = false;
    this.cb.onLocalMicChange(false);
    this.cb.onLocalSpeakingLevel(0);
  }
}
