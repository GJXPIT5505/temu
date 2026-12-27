import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera,
  CameraOff,
  Check,
  FlipHorizontal2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  SwitchCamera,
  Users,
  Volume2,
  VolumeX,
  ArrowRight,
  Timer,
} from 'lucide-react';
import type {
  CameraStatus,
  CapturedPhotoItem,
  PhotoboothMode,
  PhotoboothRoomState,
} from '../../shared/photoboothTypes';
import { photoboothAudio } from './shutterAudio';
import { TemuAvatar } from '../components/Illustrations';

interface CameraStudioProps {
  mode: PhotoboothMode;
  captureCount: 4 | 6;
  onCaptureCountChange?: (count: 4 | 6) => void;
  currentUserId: string;
  currentUserName: string;
  // Solo callbacks
  onSoloComplete: (photos: CapturedPhotoItem[]) => void;
  // Multiplayer room state & callbacks (Couple / Group)
  room?: PhotoboothRoomState | null;
  partnerPreviews?: Record<string, string>;
  onRoomCameraStatus?: (status: CameraStatus) => void;
  onRoomPreviewFrame?: (dataUrl: string) => void;
  onRoomStartCountdown?: (shotIndex?: number) => void;
  onRoomSubmitShot?: (shotIndex: number, dataUrl: string) => void;
  onRoomProceedEditor?: () => void;
}

export function CameraStudio({
  mode,
  captureCount,
  onCaptureCountChange,
  currentUserId,
  currentUserName,
  onSoloComplete,
  room,
  partnerPreviews = {},
  onRoomCameraStatus,
  onRoomPreviewFrame,
  onRoomStartCountdown,
  onRoomSubmitShot,
  onRoomProceedEditor,
}: CameraStudioProps) {
  const isMultiplayer = mode !== 'solo' && Boolean(room);
  const isHost = !room || room.hostId === currentUserId;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('off');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirrored, setMirrored] = useState(true);
  const [muted, setMuted] = useState(false);

  const [countdownNum, setCountdownNum] = useState<number | null>(null);
  const [flashActive, setFlashActive] = useState(false);
  const [autoRunning, setAutoRunning] = useState(false);

  // Solo captured photos + best-photo selection
  const [soloPhotos, setSoloPhotos] = useState<(CapturedPhotoItem | null)[]>(() =>
    Array.from({ length: captureCount }, () => null)
  );
  const [activeSlot, setActiveSlot] = useState(0);
  const [selectedSlotIds, setSelectedSlotIds] = useState<string[]>([]);

  const lastTriggeredCountdownRef = useRef<number>(0);
  const autoAbortRef = useRef(false);

  // Sync solo slots array when captureCount toggles (4 vs 6)
  useEffect(() => {
    if (isMultiplayer) return;
    setSoloPhotos((prev) => {
      const next = Array.from({ length: captureCount }, (_, i) => prev[i] ?? null);
      return next;
    });
    setActiveSlot((prev) => Math.min(prev, captureCount - 1));
  }, [captureCount, isMultiplayer]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraStatus('off');
    onRoomCameraStatus?.('off');
  }, [onRoomCameraStatus]);

  const startCamera = useCallback(
    async (desiredFacing: 'user' | 'environment' = facingMode) => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('Browser ini belum mendukung akses kamera (MediaDevices API). Pastikan mengakses via HTTPS.');
        setCameraStatus('error');
        onRoomCameraStatus?.('error');
        return;
      }

      stopCamera();
      setCameraError(null);
      setCameraStatus('requesting');
      onRoomCameraStatus?.('requesting');

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: desiredFacing },
              width: { ideal: 1280 },
              height: { ideal: 960 },
            },
            audio: false,
          });
        } catch {
          // Graceful fallback for older webcams / strict mobile constraints
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setFacingMode(desiredFacing);
        setMirrored(desiredFacing === 'user');
        setCameraStatus('ready');
        onRoomCameraStatus?.('ready');
      } catch (err) {
        const msg =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser lalu coba lagi.'
            : err instanceof DOMException && err.name === 'NotFoundError'
              ? 'Kamera tidak ditemukan pada perangkat ini.'
              : 'Gagal membuka kamera. Pastikan tidak ada aplikasi lain yang sedang memakai kamera.';
        setCameraError(msg);
        setCameraStatus('error');
        onRoomCameraStatus?.('error');
      }
    },
    [facingMode, onRoomCameraStatus, stopCamera]
  );

  // Privacy guarantee: ALWAYS turn off camera hardware immediately on unmount!
  useEffect(() => {
    return () => {
      autoAbortRef.current = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const captureCurrentFrame = useCallback(
    (maxWidth = 960, quality = 0.88): string | null => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth === 0) return null;

      const ratio = video.videoHeight / video.videoWidth;
      const w = Math.min(maxWidth, video.videoWidth);
      const h = Math.round(w * ratio);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.save();
      if (mirrored) {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, w, h);
      ctx.restore();
      return canvas.toDataURL('image/jpeg', quality);
    },
    [mirrored]
  );

  // Couple & Group Mode: Stream lightweight live camera preview thumbnails (~1.25fps) so partners see each other!
  useEffect(() => {
    if (!isMultiplayer || cameraStatus !== 'ready' || !onRoomPreviewFrame) return;
    const sendThumb = () => {
      const thumb = captureCurrentFrame(320, 0.56);
      if (thumb) onRoomPreviewFrame(thumb);
    };
    sendThumb();
    const iv = window.setInterval(sendThumb, 850);
    return () => window.clearInterval(iv);
  }, [isMultiplayer, cameraStatus, onRoomPreviewFrame, captureCurrentFrame]);

  const triggerFlashAndShutter = useCallback(() => {
    photoboothAudio.playShutter();
    setFlashActive(true);
    window.setTimeout(() => setFlashActive(false), 260);
  }, []);

  // Couple & Group Mode: Synchronized Server Countdown Listener!
  useEffect(() => {
    if (!isMultiplayer || !room || room.status !== 'countdown' || !room.countdownEndsAt) return;
    if (lastTriggeredCountdownRef.current === room.countdownEndsAt) return;
    lastTriggeredCountdownRef.current = room.countdownEndsAt;

    const clockOffset = room.serverNow - Date.now();
    const targetLocalMs = room.countdownEndsAt - clockOffset;
    const shotIdx = room.currentShotIndex;

    let lastSecShown = -1;
    let fired = false;

    const tick = () => {
      const remMs = targetLocalMs - Date.now();
      if (remMs <= 40) {
        if (!fired) {
          fired = true;
          setCountdownNum(null);
          triggerFlashAndShutter();
          const shotData = captureCurrentFrame(840, 0.84);
          if (shotData) {
            onRoomSubmitShot?.(shotIdx, shotData);
          }
        }
        return;
      }
      const sec = Math.ceil(remMs / 1000);
      if (sec !== lastSecShown) {
        lastSecShown = sec;
        setCountdownNum(sec);
        photoboothAudio.playCountdownTick(sec === 1);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    let rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      setCountdownNum(null);
    };
  }, [isMultiplayer, room, triggerFlashAndShutter, captureCurrentFrame, onRoomSubmitShot]);

  // Solo Mode: Single-shot 3-2-1 countdown & capture
  const runSoloShot = useCallback(
    async (slotIdx: number) => {
      if (cameraStatus !== 'ready') return;
      for (const n of [3, 2, 1]) {
        if (autoAbortRef.current) return;
        setCountdownNum(n);
        photoboothAudio.playCountdownTick(n === 1);
        await new Promise((r) => window.setTimeout(r, 850));
      }
      if (autoAbortRef.current) return;
      setCountdownNum(null);
      triggerFlashAndShutter();
      const dataUrl = captureCurrentFrame(1080, 0.9);
      if (!dataUrl) return;
      const item: CapturedPhotoItem = {
        id: `shot-${slotIdx}-${Date.now()}`,
        dataUrl,
        slotIndex: slotIdx,
        authorId: currentUserId,
        authorName: currentUserName,
        createdAt: Date.now(),
        crop: { zoom: 1, offsetX: 0, offsetY: 0, rotate: 0 },
      };
      setSoloPhotos((prev) => {
        const copy = [...prev];
        copy[slotIdx] = item;
        return copy;
      });
      setSelectedSlotIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
    },
    [cameraStatus, captureCurrentFrame, currentUserId, currentUserName, triggerFlashAndShutter]
  );

  const runSoloAutoSequence = async () => {
    if (cameraStatus !== 'ready' || autoRunning) return;
    autoAbortRef.current = false;
    setAutoRunning(true);
    for (let i = 0; i < captureCount; i++) {
      if (autoAbortRef.current) break;
      if (soloPhotos[i]) continue;
      setActiveSlot(i);
      await runSoloShot(i);
      if (i < captureCount - 1) {
        await new Promise((r) => window.setTimeout(r, 700));
      }
    }
    setAutoRunning(false);
  };

  const filledSoloPhotos = soloPhotos.filter((p): p is CapturedPhotoItem => Boolean(p));
  const roomShotIndicesDone = room
    ? Array.from(new Set(room.shots.map((s) => s.shotIndex))).sort((a, b) => a - b)
    : [];

  return (
    <div className="space-y-4">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FFFDF9] border border-[#24231F]/10 px-4 py-2.5 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-[#264A3D] text-[#F4C66A]">
            <Camera className="h-4 w-4" />
          </span>
          <div>
            <div className="text-xs sm:text-sm font-extrabold text-[#24231F]">
              {mode === 'solo'
                ? 'Studio Kamera · Solo Mode'
                : mode === 'couple'
                  ? 'Studio Kamera · Couple Mode (Sinkron)'
                  : 'Studio Kamera · Group Mode'}
            </div>
            <div className="text-[11px] text-[#6A6357]">
              {isMultiplayer && room
                ? `Kode Room: ${room.roomCode} · ${roomShotIndicesDone.length}/${room.captureCount} pose terekam`
                : `${filledSoloPhotos.length}/${captureCount} foto diambil · Kamera hanya aktif saat sesi berjalan`}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!isMultiplayer && onCaptureCountChange && (
            <div className="inline-flex rounded-full bg-[#FFF7E8] border border-[#24231F]/10 p-0.5 text-[11px] font-bold">
              {([4, 6] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  disabled={autoRunning}
                  onClick={() => onCaptureCountChange(cnt)}
                  className={`rounded-full px-2.5 py-1 transition ${
                    captureCount === cnt ? 'bg-[#264A3D] text-[#FFFDF9]' : 'text-[#6A6357]'
                  }`}
                >
                  {cnt} Foto
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              photoboothAudio.setMuted(next);
            }}
            className="rounded-full bg-[#FFF7E8] hover:bg-[#F5E9D6] border border-[#24231F]/12 p-2 text-[#24231F]"
            title={muted ? 'Nyalakan suara shutter' : 'Bisukan suara shutter'}
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-[#C96B45]" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          {cameraStatus === 'ready' && (
            <>
              <button
                type="button"
                onClick={() => startCamera(facingMode === 'user' ? 'environment' : 'user')}
                className="rounded-full bg-[#FFF7E8] hover:bg-[#F5E9D6] border border-[#24231F]/12 px-3 py-1.5 text-[11px] font-bold text-[#24231F] inline-flex items-center gap-1"
                title="Ganti kamera depan / belakang"
              >
                <SwitchCamera className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{facingMode === 'user' ? 'Belakang' : 'Depan'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMirrored((m) => !m)}
                className={`rounded-full border px-2.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1 ${
                  mirrored
                    ? 'bg-[#E9F2EC] border-[#264A3D]/25 text-[#264A3D]'
                    : 'bg-[#FFF7E8] border-[#24231F]/12 text-[#6A6357]'
                }`}
                title="Mirror kamera"
              >
                <FlipHorizontal2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Mirror</span>
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="rounded-full bg-[#FCEEEF] hover:bg-[#F9D7DC] border border-[#C96B45]/20 px-2.5 py-1.5 text-[11px] font-bold text-[#C96B45] inline-flex items-center gap-1"
              >
                <CameraOff className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Matikan</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Studio Stage: Live Camera + Partner Cameras (Couple/Group) */}
      <div className={`grid gap-4 ${isMultiplayer ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1 lg:grid-cols-12'}`}>
        {/* Primary Live Camera Viewfinder */}
        <div className={isMultiplayer ? 'lg:col-span-7 space-y-3' : 'lg:col-span-8 space-y-3'}>
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35 }}
            className="relative aspect-[4/3] w-full overflow-hidden rounded-[1.75rem] bg-[#1A1A18] border-[3px] border-[#D9B272]/70 shadow-[0_14px_34px_-12px_rgba(36,35,31,0.45)]"
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full object-cover transition-transform duration-300 ${
                mirrored ? '-scale-x-100' : ''
              } ${cameraStatus === 'ready' ? 'opacity-100' : 'opacity-0'}`}
            />

            {/* Viewfinder aesthetic corner reticles */}
            {cameraStatus === 'ready' && (
              <div className="pointer-events-none absolute inset-4">
                <span className="absolute top-0 left-0 h-5 w-5 border-t-2 border-l-2 border-[#F4C66A]/80 rounded-tl-md" />
                <span className="absolute top-0 right-0 h-5 w-5 border-t-2 border-r-2 border-[#F4C66A]/80 rounded-tr-md" />
                <span className="absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 border-[#F4C66A]/80 rounded-bl-md" />
                <span className="absolute bottom-0 right-0 h-5 w-5 border-b-2 border-r-2 border-[#F4C66A]/80 rounded-br-md" />
                <span className="absolute top-1 left-2 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-0.5 text-[10px] font-bold text-[#FFFDF9]">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  LIVE · {currentUserName}
                </span>
              </div>
            )}

            {/* Permission Gate & Error State (Privacy First!) */}
            {cameraStatus !== 'ready' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#264A3D] via-[#1C382E] to-[#152821] text-[#FFF7E8]">
                <div className="h-14 w-14 rounded-2xl bg-[#F4C66A]/18 border border-[#F4C66A]/45 flex items-center justify-center mb-3">
                  <Camera className="h-7 w-7 text-[#F4C66A]" />
                </div>
                <h3 className="text-base sm:text-lg font-extrabold">
                  {cameraStatus === 'requesting'
                    ? 'Meminta Izin Kamera…'
                    : cameraError
                      ? 'Kamera Belum Dapat Diakses'
                      : 'Aktifkan Kameramu'}
                </h3>
                <p className="mt-1.5 max-w-sm text-xs text-[#FFF7E8]/80 leading-relaxed">
                  {cameraError ??
                    'Kamera hanya menyala setelah kamu menekan tombol di bawah dan langsung mati begitu kamu meninggalkan studio.'}
                </p>
                <button
                  type="button"
                  disabled={cameraStatus === 'requesting'}
                  onClick={() => startCamera(facingMode)}
                  className="mt-4 temu-btn-primary rounded-full px-6 py-2.5 text-xs font-extrabold inline-flex items-center gap-2"
                >
                  <Camera className="h-4 w-4" />
                  {cameraStatus === 'requesting' ? 'Menghubungkan…' : 'Izinkan & Buka Kamera'}
                </button>
              </div>
            )}

            {/* Animated 3-2-1 Countdown Overlay */}
            <AnimatePresence>
              {countdownNum !== null && (
                <motion.div
                  key={countdownNum}
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1.08, opacity: 1 }}
                  exit={{ scale: 1.5, opacity: 0 }}
                  transition={{ duration: 0.35 }}
                  className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/25 backdrop-blur-[1px]"
                >
                  <span className="font-bola-display text-7xl sm:text-8xl text-[#FFF7E8] drop-shadow-[0_8px_24px_rgba(0,0,0,0.65)]">
                    {countdownNum}
                  </span>
                  <span className="mt-2 rounded-full bg-[#24231F]/80 px-3.5 py-1 text-xs font-extrabold text-[#F4C66A]">
                    {isMultiplayer ? 'Senyum bareng!' : 'Siap bergaya!'}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Camera Flash Burst */}
            <AnimatePresence>
              {flashActive && (
                <motion.div
                  initial={{ opacity: 0.95 }}
                  animate={{ opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.28 }}
                  className="pointer-events-none absolute inset-0 bg-white z-30"
                />
              )}
            </AnimatePresence>
          </motion.div>

          {/* Studio Shutter Action Bar */}
          <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2.5 rounded-2xl bg-[#FFFDF9] border border-[#24231F]/10 p-3">
            {!isMultiplayer ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={cameraStatus !== 'ready' || autoRunning || countdownNum !== null}
                    onClick={runSoloAutoSequence}
                    className="temu-btn-primary rounded-full px-5 py-2.5 text-xs font-extrabold inline-flex items-center gap-2 disabled:opacity-50"
                  >
                    <Timer className="h-4 w-4" />
                    {filledSoloPhotos.length === 0
                      ? `Mulai Auto ${captureCount} Foto (3s)`
                      : `Lanjutkan Sisa Foto`}
                  </button>
                  <button
                    type="button"
                    disabled={cameraStatus !== 'ready' || autoRunning || countdownNum !== null}
                    onClick={() => runSoloShot(activeSlot)}
                    className="temu-btn-secondary rounded-full px-4 py-2.5 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    {soloPhotos[activeSlot] ? `Retake Pose #${activeSlot + 1}` : `Jepret Pose #${activeSlot + 1}`}
                  </button>
                </div>

                {filledSoloPhotos.length > 0 && (
                  <button
                    type="button"
                    disabled={autoRunning || countdownNum !== null}
                    onClick={() => {
                      const chosen =
                        selectedSlotIds.length > 0
                          ? filledSoloPhotos.filter((p) => selectedSlotIds.includes(p.id))
                          : filledSoloPhotos;
                      stopCamera();
                      onSoloComplete(chosen.length > 0 ? chosen : filledSoloPhotos);
                    }}
                    className="temu-btn-forest rounded-full px-5 py-2.5 text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#F4C66A]" />
                    Lanjut ke Photo Editor ({filledSoloPhotos.length})
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </>
            ) : (
              <>
                <div className="text-xs font-bold text-[#6A6357]">
                  {isHost
                    ? `Pose berikutnya: #${(room?.currentShotIndex ?? 0) + 1} dari ${room?.captureCount ?? 4}`
                    : 'Menunggu Host menekan tombol foto bersama…'}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isHost && (
                    <button
                      type="button"
                      disabled={cameraStatus !== 'ready' || countdownNum !== null}
                      onClick={() => onRoomStartCountdown?.(room?.currentShotIndex ?? 0)}
                      className="temu-btn-primary rounded-full px-5 py-2.5 text-xs font-extrabold inline-flex items-center gap-2 disabled:opacity-50"
                    >
                      <Timer className="h-4 w-4" />
                      Ambil Pose #{(room?.currentShotIndex ?? 0) + 1} Bersama (3-2-1)
                    </button>
                  )}
                  {isHost && roomShotIndicesDone.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        stopCamera();
                        onRoomProceedEditor?.();
                      }}
                      className="temu-btn-forest rounded-full px-4 py-2.5 text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      Cetak &amp; Edit Bersama
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right Side Panel: Solo Shot Filmstrip OR Couple/Group Live Partner Cameras */}
        <div className={isMultiplayer ? 'lg:col-span-5 space-y-3' : 'lg:col-span-4 space-y-3'}>
          {isMultiplayer && room ? (
            <div className="rounded-3xl bg-[#FFFDF9] border border-[#24231F]/10 p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#264A3D] inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" /> Kamera Peserta ({room.participants.length})
                </h4>
                <span className="rounded-full bg-[#E9F2EC] px-2.5 py-0.5 text-[10px] font-bold text-[#264A3D]">
                  Realtime Sync
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {room.participants
                  .filter((p) => p.userId !== currentUserId)
                  .map((p) => {
                    const thumb = partnerPreviews[p.userId] ?? p.lastPreviewUrl;
                    return (
                      <div
                        key={p.userId}
                        className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-[#1E1D1B] border border-[#24231F]/15 flex items-center justify-center"
                      >
                        {thumb ? (
                          <img src={thumb} alt={p.displayName} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex flex-col items-center gap-1.5 p-2 text-center">
                            <TemuAvatar seed={p.avatarSeed} color={p.avatarColor} name={p.displayName} size={38} />
                            <span className="text-[10px] font-semibold text-[#FFF7E8]/70">
                              {p.cameraStatus === 'ready' ? 'Menyiapkan video…' : 'Kamera belum aktif'}
                            </span>
                          </div>
                        )}
                        <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1 rounded-lg bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white">
                          <span className="truncate">{p.displayName}</span>
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${
                              p.cameraStatus === 'ready' || p.cameraStatus === 'capturing'
                                ? 'bg-emerald-400'
                                : 'bg-amber-400'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}

                {room.participants.length === 1 && (
                  <div className="col-span-2 rounded-2xl border border-dashed border-[#C96B45]/40 bg-[#FFF7E8] p-4 text-center text-xs text-[#6A6357]">
                    Bagikan kode <strong className="text-[#264A3D]">{room.roomCode}</strong> atau link undangan agar{' '}
                    {mode === 'couple' ? 'pasangan / bestie' : 'teman-temanmu'} masuk ke studio!
                  </div>
                )}
              </div>

              {/* Multiplayer Shot Progress Grid */}
              <div className="pt-2 border-t border-[#24231F]/8 space-y-2">
                <div className="text-[11px] font-extrabold text-[#24231F]">
                  Hasil Pose Sesi ({roomShotIndicesDone.length}/{room.captureCount})
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {Array.from({ length: room.captureCount }, (_, idx) => {
                    const subs = room.shots.filter((s) => s.shotIndex === idx);
                    return (
                      <div
                        key={idx}
                        className="rounded-xl bg-[#FFF7E8] border border-[#24231F]/10 p-1.5 space-y-1"
                      >
                        <div className="flex items-center justify-between text-[10px] font-bold text-[#6A6357]">
                          <span>Pose #{idx + 1}</span>
                          {isHost && subs.length > 0 && (
                            <button
                              type="button"
                              onClick={() => onRoomStartCountdown?.(idx)}
                              className="text-[#C96B45] hover:underline inline-flex items-center gap-0.5"
                            >
                              <RotateCcw className="h-2.5 w-2.5" /> Retake
                            </button>
                          )}
                        </div>
                        {subs.length > 0 ? (
                          <div className="grid grid-cols-2 gap-0.5 aspect-[4/3] overflow-hidden rounded-lg bg-[#18181B]">
                            {subs.slice(0, 4).map((s) => (
                              <img
                                key={`${s.shotIndex}-${s.userId}`}
                                src={s.dataUrl}
                                alt={s.displayName}
                                className="h-full w-full object-cover"
                              />
                            ))}
                          </div>
                        ) : (
                          <div className="aspect-[4/3] rounded-lg bg-[#24231F]/6 flex items-center justify-center text-[10px] font-semibold text-[#6A6357]">
                            Belum diambil
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* Solo Mode: Filmstrip Gallery with Retake + Pick Best Photos */
            <div className="rounded-3xl bg-[#FFFDF9] border border-[#24231F]/10 p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#264A3D]">
                  Roll Foto ({filledSoloPhotos.length}/{captureCount})
                </h4>
                {filledSoloPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSoloPhotos(Array.from({ length: captureCount }, () => null));
                      setSelectedSlotIds([]);
                      setActiveSlot(0);
                    }}
                    className="text-[11px] font-bold text-[#C96B45] hover:underline inline-flex items-center gap-1"
                  >
                    <RefreshCw className="h-3 w-3" /> Ulang Semua
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {soloPhotos.map((item, idx) => {
                  const isActive = activeSlot === idx;
                  const isSelected = item ? selectedSlotIds.includes(item.id) : false;
                  return (
                    <motion.div
                      key={idx}
                      layout
                      onClick={() => setActiveSlot(idx)}
                      className={`relative aspect-[4/3] rounded-2xl overflow-hidden border-2 cursor-pointer transition ${
                        isActive
                          ? 'border-[#C96B45] shadow-md'
                          : 'border-[#24231F]/10 hover:border-[#264A3D]/40'
                      } bg-[#FFF7E8]`}
                    >
                      {item ? (
                        <>
                          <motion.img
                            initial={{ scale: 1.15, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            src={item.dataUrl}
                            alt={`Pose ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedSlotIds((prev) =>
                                prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id]
                              );
                            }}
                            title="Pilih sebagai foto terbaik"
                            className={`absolute top-1.5 right-1.5 h-6 w-6 rounded-full flex items-center justify-center border shadow ${
                              isSelected
                                ? 'bg-[#264A3D] border-white text-[#F4C66A]'
                                : 'bg-black/45 border-white/60 text-white/75'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={autoRunning || countdownNum !== null}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveSlot(idx);
                              void runSoloShot(idx);
                            }}
                            className="absolute bottom-1.5 right-1.5 rounded-full bg-black/60 hover:bg-[#C96B45] px-2 py-0.5 text-[10px] font-bold text-white inline-flex items-center gap-0.5"
                          >
                            <RotateCcw className="h-2.5 w-2.5" /> Retake
                          </button>
                        </>
                      ) : (
                        <div className="h-full w-full flex flex-col items-center justify-center text-[#6A6357] text-[11px] font-bold">
                          <span>Pose #{idx + 1}</span>
                          {isActive && <span className="text-[9.5px] text-[#C96B45]">Aktif</span>}
                        </div>
                      )}
                      <span className="absolute top-1.5 left-1.5 rounded-md bg-black/55 px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">
                        #{idx + 1}
                      </span>
                    </motion.div>
                  );
                })}
              </div>

              <p className="text-[11px] text-[#6A6357] leading-relaxed">
                Klik centang untuk memilih foto terbaik, atau klik <strong>Retake</strong> pada slot mana saja sebelum masuk ke Photo Editor.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
