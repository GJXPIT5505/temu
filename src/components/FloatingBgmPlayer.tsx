import React, { useEffect, useState } from 'react';
import {
  Music2,
  Volume2,
  VolumeX,
  ChevronUp,
  ChevronDown,
  Mic,
  MicOff,
  LogOut,
  Gamepad2,
  X,
  Check,
} from 'lucide-react';
import { BGM_TRACKS, gameAudio, playSfx, type BgmTrackId } from '../games/soundSynth';
import { useTemu } from '../context/TemuContext';
import { TemuAvatar } from './Illustrations';

export function FloatingBgmPlayer() {
  const {
    route,
    setRoute,
    activeRoom,
    micActive,
    toggleMic,
    closeVoiceRoom,
    incomingInvites,
    dismissInvite,
    acceptInvite,
  } = useTemu();

  const [audioState, setAudioState] = useState(() => gameAudio.getState());
  const [expanded, setExpanded] = useState(false);

  // Auto-play BGM immediately when entering the web app and keep alive across ALL menus
  useEffect(() => {
    gameAudio.ensureAutoplay('party');
    const unsub = gameAudio.subscribe(() => {
      setAudioState(gameAudio.getState());
    });
    setAudioState(gameAudio.getState());
    return unsub;
  }, []);

  const trackId: BgmTrackId = audioState.trackId ?? 'party';
  const currentTrack = BGM_TRACKS[trackId];
  const bgmOn = !audioState.bgmMuted;

  const handleToggleBgm = () => {
    const nextMuted = !audioState.bgmMuted;
    gameAudio.setBgmMuted(nextMuted);
    if (!nextMuted) gameAudio.startBgm(trackId, true);
    playSfx('switch', 0.6);
  };

  const handleToggleSfx = () => {
    const nextMuted = !audioState.sfxMuted;
    gameAudio.setSfxMuted(nextMuted);
    if (!nextMuted) playSfx('pop', 0.7);
  };

  const handleTrackChange = (id: BgmTrackId) => {
    gameAudio.setBgmMuted(false);
    gameAudio.startBgm(id, true);
    playSfx('pop', 0.6);
  };

  const handleVolumeChange = (val: number) => {
    gameAudio.setBgmVolume(val / 100);
  };

  const showVoiceMiniBar = Boolean(activeRoom && route !== 'rooms');

  return (
    <>
      {/* Real-time Incoming Room / Game Invite Toasts */}
      {incomingInvites.length > 0 && (
        <div className="fixed top-20 right-4 z-50 flex flex-col gap-2.5 w-[min(92vw,340px)]">
          {incomingInvites.map((inv) => (
            <div
              key={inv.id}
              className="rounded-3xl bg-[#FFFDF9] border-2 border-[#C96B45]/40 shadow-[0_18px_42px_-16px_rgba(36,35,31,0.32)] p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <TemuAvatar
                    seed={inv.fromAvatarSeed}
                    color={inv.fromAvatarColor}
                    name={inv.fromDisplayName}
                    size={36}
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold text-[#C96B45] flex items-center gap-1">
                      {inv.kind === 'game' ? <Gamepad2 className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                      Undangan {inv.kind === 'game' ? 'Main Game' : 'Voice Room'}
                    </div>
                    <div className="text-xs font-extrabold text-[#24231F] truncate">
                      {inv.fromDisplayName} mengundangmu
                    </div>
                    <div className="text-[11px] text-[#6A6357] truncate">
                      {inv.name} · <span className="font-mono font-bold">{inv.code}</span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => dismissInvite(inv.id)}
                  className="p-1 rounded-full text-[#6A6357] hover:bg-[#FFF7E8]"
                  aria-label="Tutup undangan"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => void acceptInvite(inv)}
                  className="flex-1 temu-btn-primary rounded-full py-1.5 text-xs font-extrabold inline-flex items-center justify-center gap-1"
                >
                  <Check className="h-3.5 w-3.5" /> Gabung Sekarang
                </button>
                <button
                  onClick={() => dismissInvite(inv.id)}
                  className="temu-btn-secondary rounded-full px-3.5 py-1.5 text-xs font-bold"
                >
                  Nanti
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Floating Persistent Dock (Active Voice Mini-Bar + Floating BGM Navigation) */}
      <div className="fixed bottom-[74px] lg:bottom-5 right-3 sm:right-5 z-40 flex flex-col items-end gap-2 max-w-[calc(100vw-1.5rem)]">
        {/* Persistent Active Voice Room Mini-Bar when browsing other menus */}
        {showVoiceMiniBar && activeRoom && (
          <div className="flex items-center gap-2 rounded-full bg-[#264A3D] text-[#FFFDF9] border border-[#24231F]/25 px-3 py-1.5 shadow-[0_14px_30px_-12px_rgba(38,74,61,0.55)] text-xs">
            <button
              onClick={() => setRoute('rooms')}
              className="flex items-center gap-2 min-w-0 hover:opacity-90 transition"
              title="Kembali ke Voice Room"
            >
              <span className="h-2 w-2 rounded-full bg-[#F4C66A] animate-pulse shrink-0" />
              <span className="font-extrabold truncate max-w-[130px] sm:max-w-[180px]">{activeRoom.name}</span>
              <span className="text-[10px] opacity-75 shrink-0">({activeRoom.participants.length})</span>
            </button>

            <button
              onClick={() => void toggleMic()}
              className={`flex h-7 w-7 items-center justify-center rounded-full transition shrink-0 ${
                micActive ? 'bg-[#C96B45] text-[#FFFDF9]' : 'bg-[#FFFDF9]/15 text-[#FFFDF9] hover:bg-[#FFFDF9]/25'
              }`}
              title={micActive ? 'Matikan Mic' : 'Aktifkan Mic'}
              aria-label={micActive ? 'Matikan Mic' : 'Aktifkan Mic'}
            >
              {micActive ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
            </button>

            <button
              onClick={closeVoiceRoom}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F3C7C7]/25 hover:bg-[#C96B45] text-[#FFFDF9] transition shrink-0"
              title="Keluar dari Voice Room"
              aria-label="Keluar dari Voice Room"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Expanded Floating BGM Mixer Card */}
        {expanded && (
          <div className="w-72 rounded-3xl bg-[#FFFDF9]/96 backdrop-blur-md border border-[#24231F]/12 shadow-[0_20px_48px_-18px_rgba(36,35,31,0.3)] p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-[#264A3D] flex items-center gap-1.5">
                <Music2 className="h-3.5 w-3.5 text-[#C96B45]" /> Navigasi Backsound
              </span>
              <button
                onClick={() => setExpanded(false)}
                className="p-1 rounded-full hover:bg-[#FFF7E8] text-[#6A6357]"
                aria-label="Perkecil player"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>

            <select
              value={trackId}
              onChange={(e) => handleTrackChange(e.target.value as BgmTrackId)}
              aria-label="Pilih musik backsound"
              className="w-full rounded-xl bg-[#FFF7E8] border border-[#24231F]/12 px-3 py-2 text-xs font-semibold text-[#24231F] focus:outline-none focus:border-[#C96B45]"
            >
              {Object.values(BGM_TRACKS).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} — {t.vibe}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2.5">
              <Volume2 className="h-3.5 w-3.5 text-[#6A6357] shrink-0" />
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audioState.bgmVolume * 100)}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                aria-label="Volume backsound"
                className="flex-1 accent-[#C96B45]"
              />
              <span className="w-8 text-right font-bold text-[#6A6357]">
                {Math.round(audioState.bgmVolume * 100)}%
              </span>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleToggleBgm}
                className={`flex-1 rounded-full py-1.5 font-bold inline-flex items-center justify-center gap-1.5 transition ${
                  bgmOn ? 'bg-[#264A3D] text-[#FFFDF9]' : 'bg-[#F5E9D6] text-[#6A6357]'
                }`}
              >
                <Music2 className="h-3.5 w-3.5" />
                {bgmOn ? 'BGM Aktif' : 'BGM Mati'}
              </button>
              <button
                onClick={handleToggleSfx}
                className={`flex-1 rounded-full py-1.5 font-bold inline-flex items-center justify-center gap-1.5 border transition ${
                  audioState.sfxMuted
                    ? 'bg-[#FFF7E8] text-[#6A6357] border-[#24231F]/10'
                    : 'bg-[#FBECE4] text-[#C96B45] border-[#C96B45]/25'
                }`}
              >
                {audioState.sfxMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                {audioState.sfxMuted ? 'SFX Mati' : 'SFX Aktif'}
              </button>
            </div>
          </div>
        )}

        {/* Compact Floating BGM Pill (Ultra-compact on mobile so it never blocks cards!) */}
        <div className="flex items-center gap-1 rounded-full bg-[#FFFDF9]/95 backdrop-blur-md border border-[#24231F]/12 p-1 sm:px-2 sm:py-1.5 shadow-[0_12px_28px_-12px_rgba(36,35,31,0.28)] text-xs">
          <button
            onClick={handleToggleBgm}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold transition whitespace-nowrap ${
              bgmOn ? 'bg-[#264A3D] text-[#FFFDF9]' : 'bg-[#F5E9D6] text-[#6A6357]'
            }`}
            title={bgmOn ? 'Matikan Backsound' : 'Nyalakan Backsound'}
          >
            <Music2 className={`h-3.5 w-3.5 ${bgmOn && audioState.isPlaying ? 'animate-pulse' : ''}`} />
            <span>{bgmOn ? 'BGM' : 'Off'}</span>
          </button>

          <button
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1 px-1.5 py-1 rounded-full hover:bg-[#FFF7E8] transition sm:max-w-[155px]"
            title="Atur Backsound & Volume"
          >
            <span className="hidden sm:inline text-[11px] font-semibold text-[#24231F] truncate">
              {currentTrack.title}
            </span>
            {expanded ? (
              <ChevronDown className="h-3.5 w-3.5 text-[#6A6357] shrink-0" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5 text-[#6A6357] shrink-0" />
            )}
          </button>
        </div>
      </div>
    </>
  );
}
