import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Camera,
  Check,
  Clock,
  Copy,
  Download,
  Film,
  Gamepad2,
  Heart,
  Image as ImageIcon,
  Link2,
  LogOut,
  Plus,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import {
  createDefaultEditorState,
  PHOTOBOOTH_TEMPLATES,
  type CameraStatus,
  type CapturedPhotoItem,
  type PhotoboothEditorState,
  type PhotoboothMode,
  type PhotoboothRoomState,
  type PhotoboothTemplate,
  type PhotoboothTemplateId,
  type StripLayoutId,
} from '../../shared/photoboothTypes';
import type { GameId } from '../../shared/types';
import { useTemu } from '../context/TemuContext';
import { getSocket } from '../lib/realtime';
import { CameraStudio } from '../photobooth/CameraStudio';
import { PhotoEditor } from '../photobooth/PhotoEditor';
import {
  composeMultiUserShot,
  exportBoothVideoBlob,
  exportStripBlob,
  exportWallpaperBlob,
  renderStripToCanvas,
  triggerFileDownload,
} from '../photobooth/stripRenderer';
import { photoboothAudio } from '../photobooth/shutterAudio';
import { TemuAvatar } from '../components/Illustrations';
import { Tilt3D } from '../components/Tilt3D';

type BoothStep = 'landing' | 'frame' | 'shoot' | 'pick' | 'style' | 'done';

interface SavedStripEntry {
  id: string;
  dataUrl: string;
  templateName: string;
  createdAt: number;
}

const SAVED_STRIPS_KEY = 'temukuy_saved_strips_v1';

const STEP_LABELS: { id: Exclude<BoothStep, 'landing'>; label: string }[] = [
  { id: 'frame', label: 'Frame' },
  { id: 'shoot', label: 'Shoot' },
  { id: 'pick', label: 'Pick' },
  { id: 'style', label: 'Style' },
  { id: 'done', label: 'Done' },
];

const NEXT_GAMES: { id: GameId; title: string; emoji: string; bg: string }[] = [
  { id: 'impostor-nusantara', title: 'Impostor Nusantara', emoji: '🕵️', bg: 'from-[#FCE7F3] to-[#FFF7E8]' },
  { id: 'kartu-satu', title: 'Kartu SATU', emoji: '🃏', bg: 'from-[#FEF3C7] to-[#FFFDF9]' },
  { id: 'bola-kampung', title: 'Bola Kampung 3D', emoji: '⚽', bg: 'from-[#DCFCE7] to-[#FFFDF9]' },
  { id: 'tebak-gambar', title: 'Tebak Gambar', emoji: '🎨', bg: 'from-[#E0E7FF] to-[#FFFDF9]' },
];

function BoothTemplateCard({
  tpl,
  selected,
  onSelect,
}: {
  tpl: PhotoboothTemplate;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group text-left rounded-3xl border-2 p-3 transition-all flex flex-col gap-2.5 bg-white ${
        selected
          ? 'border-[#D94B7A] ring-2 ring-[#D94B7A]/25 shadow-lg -translate-y-1'
          : 'border-[#24231F]/10 hover:border-[#C96B45]/50 hover:-translate-y-0.5 shadow-xs'
      }`}
    >
      {/* Visual Booth Preview Backdrop + Tilted Strip Inside (Reference Screenshot 3!) */}
      <div
        style={{
          backgroundImage: tpl.previewScene
            ? `linear-gradient(180deg, rgba(20,20,24,0.18), rgba(20,20,24,0.35)), url(${tpl.previewScene})`
            : `linear-gradient(145deg, ${tpl.bgSecondary}, ${tpl.bgColor})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
        className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center p-2.5"
      >
        <div
          style={{
            background: `linear-gradient(160deg, ${tpl.bgColor}, ${tpl.bgSecondary})`,
            borderColor: tpl.borderColor,
          }}
          className="relative h-full w-16 rounded-lg border-2 p-1 flex flex-col justify-between shadow-xl -rotate-3 group-hover:rotate-0 transition-transform"
        >
          <div style={{ color: tpl.textColor }} className="text-[4.5px] font-black text-center truncate">
            {tpl.headerText}
          </div>
          <div className="grid grid-cols-1 gap-0.5 flex-1 my-0.5">
            {['🥰', '✌️', '🫶', '✨'].map((em, i) => (
              <div
                key={i}
                style={{ backgroundColor: tpl.frameColor }}
                className="rounded-[2px] flex items-center justify-center text-[7px]"
              >
                {em}
              </div>
            ))}
          </div>
          <div style={{ color: tpl.accentColor }} className="text-[4px] font-extrabold text-center truncate">
            TEMUKUY
          </div>
        </div>
        <span className="absolute top-2 right-2 rounded-full bg-white/90 px-2 py-0.5 text-[9px] font-extrabold text-[#24231F] shadow-xs">
          {tpl.badge}
        </span>
      </div>

      <div>
        <div className="text-sm font-extrabold text-[#24231F]">{tpl.name}</div>
        <p className="text-[11px] text-[#6A6357] line-clamp-1">{tpl.tagline}</p>
      </div>
    </button>
  );
}

export function PhotoboothPage() {
  const { user, openGame, pendingPhotoboothCode, clearPendingPhotoboothCode } = useTemu();

  const guestIdRef = useRef<string>(`pb-guest-${Math.random().toString(36).slice(2, 9)}`);
  const currentUser = useMemo(
    () => ({
      userId: user?.id ?? guestIdRef.current,
      displayName: user?.displayName ?? 'Tamu TemuKuy',
      avatarSeed: user?.avatarSeed ?? guestIdRef.current,
      avatarColor: user?.avatarColor ?? '#C96B45',
    }),
    [user]
  );

  const [step, setStep] = useState<BoothStep>('landing');
  const [mode, setMode] = useState<PhotoboothMode>('solo');
  const [selectedTemplateId, setSelectedTemplateId] = useState<PhotoboothTemplateId>('classic');
  const [selectedLayoutId, setSelectedLayoutId] = useState<StripLayoutId>('1x4');
  const [captureCount, setCaptureCount] = useState<1 | 2 | 4 | 6>(4);
  const [songLyricLines, setSongLyricLines] = useState<string[]>([]);

  const [photos, setPhotos] = useState<CapturedPhotoItem[]>([]);
  const [editorState, setEditorState] = useState<PhotoboothEditorState>(() => createDefaultEditorState('classic', '1x4'));

  // Saved local strips gallery (private on user's device, never uploaded!)
  const [savedStrips, setSavedStrips] = useState<SavedStripEntry[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_STRIPS_KEY);
      return raw ? (JSON.parse(raw) as SavedStripEntry[]) : [];
    } catch {
      return [];
    }
  });
  const [showGalleryModal, setShowGalleryModal] = useState(false);

  // Room (Couple & Group) realtime state
  const [room, setRoom] = useState<PhotoboothRoomState | null>(null);
  const [partnerPreviews, setPartnerPreviews] = useState<Record<string, string>>({});
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [showJoinBox, setShowJoinBox] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [copiedFlag, setCopiedFlag] = useState<'code' | 'link' | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  // Done step export states & Dispenser canvas
  const [doneExporting, setDoneExporting] = useState<'png' | 'jpg' | 'video' | 'wallpaper' | 'share' | null>(null);
  const [doneNotice, setDoneNotice] = useState<string | null>(null);
  const doneCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const roomRef = useRef<PhotoboothRoomState | null>(null);
  const editorSyncTimerRef = useRef<number | null>(null);
  const lastRemoteRevRef = useRef<number>(-1);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  useEffect(() => {
    if (!room) return;
    const iv = window.setInterval(() => setNowTick(Date.now()), 15_000);
    return () => window.clearInterval(iv);
  }, [room]);

  // Render finished strip onto the Photobooth Machine Dispenser canvas in 'done' step
  useEffect(() => {
    if (step !== 'done') return;
    photoboothAudio.playPrintComplete();
    const canvas = doneCanvasRef.current;
    if (canvas) {
      void renderStripToCanvas(canvas, photos, editorState, 1);
    }
  }, [step, photos, editorState]);

  const composeRoomShotsToPhotos = useCallback(async (r: PhotoboothRoomState) => {
    const grouped = new Map<number, { dataUrl: string; displayName: string }[]>();
    for (const s of r.shots) {
      const list = grouped.get(s.shotIndex) ?? [];
      list.push({ dataUrl: s.dataUrl, displayName: s.displayName });
      grouped.set(s.shotIndex, list);
    }
    const indices = Array.from(grouped.keys()).sort((a, b) => a - b);
    const items: CapturedPhotoItem[] = [];
    for (const idx of indices) {
      const subs = grouped.get(idx)!;
      const mergedDataUrl = await composeMultiUserShot(subs);
      items.push({
        id: `room-shot-${idx}`,
        dataUrl: mergedDataUrl,
        slotIndex: idx,
        authorId: r.hostId,
        authorName: subs.map((x) => x.displayName).join(' & '),
        createdAt: Date.now(),
        crop: { zoom: 1, offsetX: 0, offsetY: 0, rotate: 0 },
      });
    }
    setPhotos(items);
  }, []);

  // Listen to realtime Photobooth socket events (Couple & Group)
  useEffect(() => {
    const socket = getSocket();

    const onPbState = (nextRoom: PhotoboothRoomState) => {
      setRoom(nextRoom);
      setMode(nextRoom.mode);
      setSelectedTemplateId(nextRoom.templateId);
      setCaptureCount(nextRoom.captureCount);

      if (nextRoom.editorState.revision > lastRemoteRevRef.current) {
        lastRemoteRevRef.current = nextRoom.editorState.revision;
        setEditorState(nextRoom.editorState);
      }

      if (nextRoom.status === 'editing' || nextRoom.status === 'completed') {
        void composeRoomShotsToPhotos(nextRoom).then(() => {
          setStep((cur) => (cur === 'done' ? 'done' : 'style'));
        });
      } else if (nextRoom.status === 'waiting' || nextRoom.status === 'countdown' || nextRoom.status === 'capturing') {
        setStep('shoot');
      }
    };

    const onPbPreview = (payload: { userId: string; dataUrl: string }) => {
      if (!payload?.userId || !payload?.dataUrl) return;
      setPartnerPreviews((prev) => ({ ...prev, [payload.userId]: payload.dataUrl }));
    };

    const onPbClosed = (payload: { reason?: string }) => {
      setRoom(null);
      setPartnerPreviews({});
      setStep('landing');
      setRoomError(payload?.reason || 'Room Photobooth telah ditutup.');
    };

    socket.on('pb:state', onPbState);
    socket.on('pb:preview', onPbPreview);
    socket.on('pb:closed', onPbClosed);
    return () => {
      socket.off('pb:state', onPbState);
      socket.off('pb:preview', onPbPreview);
      socket.off('pb:closed', onPbClosed);
    };
  }, [composeRoomShotsToPhotos]);

  useEffect(() => {
    return () => {
      if (roomRef.current) {
        getSocket().emit('pb:leave', { roomId: roomRef.current.id });
      }
    };
  }, []);

  const handleJoinRoom = useCallback(
    (codeRaw: string) => {
      const code = codeRaw.trim().toUpperCase();
      if (!code) {
        setRoomError('Masukkan kode room Photobooth terlebih dahulu.');
        return;
      }
      setBusyAction(true);
      setRoomError(null);
      getSocket().emit(
        'pb:join',
        { roomCode: code, user: currentUser },
        (res: { room?: PhotoboothRoomState; error?: string }) => {
          setBusyAction(false);
          if (res?.error || !res?.room) {
            setRoomError(res?.error || 'Gagal bergabung ke room Photobooth.');
            return;
          }
          lastRemoteRevRef.current = res.room.editorState.revision;
          setRoom(res.room);
          setMode(res.room.mode);
          setSelectedTemplateId(res.room.templateId);
          setCaptureCount(res.room.captureCount);
          setEditorState(res.room.editorState);
          setShowJoinBox(false);
          setJoinCodeInput('');
          setStep(res.room.status === 'editing' ? 'style' : 'shoot');
        }
      );
    },
    [currentUser]
  );

  useEffect(() => {
    if (!pendingPhotoboothCode) return;
    const code = pendingPhotoboothCode;
    clearPendingPhotoboothCode();
    handleJoinRoom(code);
  }, [pendingPhotoboothCode, clearPendingPhotoboothCode, handleJoinRoom]);

  const handleStartSoloFlow = () => {
    setRoomError(null);
    setRoom(null);
    setMode('solo');
    setPhotos([]);
    setEditorState({
      ...createDefaultEditorState(selectedTemplateId, selectedLayoutId),
      songLyricLines,
    });
    setStep('frame');
  };

  const handleCreateRoom = (targetMode: 'couple' | 'group') => {
    setBusyAction(true);
    setRoomError(null);
    getSocket().emit(
      'pb:create',
      {
        user: currentUser,
        mode: targetMode,
        templateId: selectedTemplateId,
        layoutId: selectedLayoutId,
        captureCount,
      },
      (res: { room?: PhotoboothRoomState; error?: string }) => {
        setBusyAction(false);
        if (res?.error || !res?.room) {
          setRoomError(res?.error || 'Gagal membuat room Photobooth.');
          return;
        }
        lastRemoteRevRef.current = res.room.editorState.revision;
        setRoom(res.room);
        setMode(targetMode);
        setEditorState(res.room.editorState);
        setPartnerPreviews({});
        setStep('shoot');
      }
    );
  };

  const handleLeaveRoom = () => {
    if (room) getSocket().emit('pb:leave', { roomId: room.id });
    setRoom(null);
    setPartnerPreviews({});
    setStep('landing');
  };

  const handleCloseRoom = () => {
    if (!room) return;
    getSocket().emit('pb:close', { roomId: room.id }, () => {
      setRoom(null);
      setPartnerPreviews({});
      setStep('landing');
    });
  };

  const handleRoomCameraStatus = useCallback((status: CameraStatus) => {
    if (!roomRef.current) return;
    getSocket().emit('pb:camera-status', { roomId: roomRef.current.id, status });
  }, []);

  const handleRoomPreviewFrame = useCallback((dataUrl: string) => {
    if (!roomRef.current) return;
    getSocket().emit('pb:preview', { roomId: roomRef.current.id, dataUrl });
  }, []);

  const handleRoomStartCountdown = useCallback((shotIndex?: number, countdownSec = 3) => {
    if (!roomRef.current) return;
    getSocket().emit('pb:start-countdown', { roomId: roomRef.current.id, shotIndex, countdownSec });
  }, []);

  const handleRoomSubmitShot = useCallback((shotIndex: number, dataUrl: string) => {
    if (!roomRef.current) return;
    getSocket().emit('pb:submit-shot', { roomId: roomRef.current.id, shotIndex, dataUrl });
  }, []);

  const handleRoomProceedEditor = useCallback(() => {
    if (!roomRef.current) return;
    getSocket().emit('pb:proceed-editor', { roomId: roomRef.current.id });
  }, []);

  const handleEditorStateChange = useCallback((next: PhotoboothEditorState, broadcast = false) => {
    setEditorState(next);
    if (!broadcast || !roomRef.current) return;
    if (editorSyncTimerRef.current) window.clearTimeout(editorSyncTimerRef.current);
    editorSyncTimerRef.current = window.setTimeout(() => {
      if (!roomRef.current) return;
      getSocket().emit('pb:sync-editor', { roomId: roomRef.current.id, editorState: next });
    }, 180);
  }, []);

  const copyRoomShare = (kind: 'code' | 'link') => {
    if (!room) return;
    const text =
      kind === 'code'
        ? room.roomCode
        : `${window.location.origin}/photobooth?pb=${encodeURIComponent(room.roomCode)}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedFlag(kind);
    window.setTimeout(() => setCopiedFlag(null), 2000);
  };

  const saveStripLocally = async () => {
    try {
      const off = document.createElement('canvas');
      await renderStripToCanvas(off, photos, editorState, 0.55);
      const thumbUrl = off.toDataURL('image/jpeg', 0.82);
      const tplName = PHOTOBOOTH_TEMPLATES.find((t) => t.id === editorState.templateId)?.name ?? 'TemuKuy';
      const entry: SavedStripEntry = {
        id: `strip-${Date.now()}`,
        dataUrl: thumbUrl,
        templateName: tplName,
        createdAt: Date.now(),
      };
      setSavedStrips((prev) => {
        const next = [entry, ...prev].slice(0, 12);
        try {
          localStorage.setItem(SAVED_STRIPS_KEY, JSON.stringify(next));
        } catch {
          // ignore quota limit
        }
        return next;
      });
      setDoneNotice('Strip disimpan ke galeri perangkatmu (privat, tidak diunggah ke server)!');
    } catch {
      setDoneNotice('Gagal menyimpan ke galeri lokal.');
    }
  };

  const handleDoneAction = async (kind: 'png' | 'jpg' | 'video' | 'wallpaper' | 'share') => {
    setDoneExporting(kind);
    setDoneNotice(null);
    try {
      if (kind === 'png' || kind === 'jpg') {
        const { blob, filename } = await exportStripBlob(photos, editorState, kind);
        triggerFileDownload(blob, filename);
        setDoneNotice(`Berhasil mengunduh Photo Strip HD (${kind.toUpperCase()})!`);
      } else if (kind === 'wallpaper') {
        const { blob, filename } = await exportWallpaperBlob(photos, editorState);
        triggerFileDownload(blob, filename);
        setDoneNotice('Wallpaper HP 9:16 siap dipasang!');
      } else if (kind === 'video') {
        const { blob, filename } = await exportBoothVideoBlob(photos, editorState);
        triggerFileDownload(blob, filename);
        setDoneNotice('Video animasi Photobooth (.webm) berhasil diunduh!');
      } else if (kind === 'share') {
        const { blob, filename } = await exportStripBlob(photos, editorState, 'png');
        const file = new File([blob], filename, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: 'TemuKuy Photobooth Strip',
            text: 'Lihat hasil foto strip dari TemuKuy Photobooth! https://temukuy.my.id/photobooth',
            files: [file],
          });
          setDoneNotice('Photo strip berhasil dibagikan!');
        } else {
          triggerFileDownload(blob, filename);
          setDoneNotice('Browser tidak mendukung Share file langsung — otomatis mengunduh PNG HD!');
        }
      }
    } catch (err) {
      setDoneNotice(err instanceof Error ? err.message : 'Gagal memproses ekspor.');
    } finally {
      setDoneExporting(null);
    }
  };

  const remainingMin = room ? Math.max(1, Math.ceil((room.expiresAt - nowTick) / 60_000)) : 45;
  const isHost = !room || room.hostId === currentUser.userId;
  const currentStepIdx = STEP_LABELS.findIndex((s) => s.id === step);

  return (
    <div className="space-y-3 sm:space-y-6">
      {/* 5-STEP VISUAL PROGRESS STEPPER PILL (Compact on Mobile, Full on Desktop!) */}
      {step !== 'landing' && (
        <div className="flex items-center justify-between gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              if (step === 'frame') setStep('landing');
              else if (step === 'shoot' && !room) setStep('frame');
              else if (step === 'pick') setStep('shoot');
              else if (step === 'style') setStep(room ? 'shoot' : 'pick');
              else if (step === 'done') setStep('style');
            }}
            className="rounded-full bg-[#FFFDF9] hover:bg-[#F5E9D6] border border-[#24231F]/12 px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-bold text-[#24231F] inline-flex items-center gap-1 shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> <span className="hidden xs:inline sm:inline">Back</span>
          </button>

          <div className="flex-1 flex justify-center overflow-x-auto">
            <div className="inline-flex items-center gap-1 sm:gap-2 rounded-full bg-white border border-[#24231F]/10 px-2.5 sm:px-4 py-1.5 sm:py-2 shadow-sm">
              {STEP_LABELS.map((s, idx) => {
                const done = idx < currentStepIdx;
                const active = idx === currentStepIdx;
                return (
                  <React.Fragment key={s.id}>
                    <div className="flex flex-col items-center gap-0.5 min-w-[32px] sm:min-w-[40px]">
                      <span
                        className={`h-5 w-5 sm:h-6 sm:w-6 rounded-full flex items-center justify-center text-[10px] sm:text-[11px] font-black transition ${
                          done
                            ? 'bg-[#3B82F6] text-white'
                            : active
                              ? 'bg-[#D94B7A] text-white ring-3 sm:ring-4 ring-[#D94B7A]/20'
                              : 'bg-[#F5E9D6] text-[#6A6357] border border-[#24231F]/15'
                        }`}
                      >
                        {done ? <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> : active ? '●' : ''}
                      </span>
                      <span
                        className={`text-[9px] sm:text-[10px] font-extrabold ${
                          active ? 'text-[#D94B7A]' : done ? 'text-[#24231F]' : 'text-[#6A6357]'
                        }`}
                      >
                        {s.label}
                      </span>
                    </div>
                    {idx < STEP_LABELS.length - 1 && (
                      <div
                        className={`h-0.5 w-3 sm:w-9 rounded-full -mt-3 ${
                          idx < currentStepIdx ? 'bg-[#3B82F6]' : 'bg-[#24231F]/15'
                        }`}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          <div className="w-12 hidden sm:block" />
        </div>
      )}

      {/* ACTIVE ROOM WAITING & CONTROL BANNER (Couple / Group Mode) */}
      {room && (
        <div className="rounded-3xl bg-gradient-to-r from-[#264A3D] via-[#1E3D32] to-[#172F26] border-2 border-[#D9B272]/60 p-4 text-[#FFF7E8] shadow-lg space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-[#F4C66A]/20 border border-[#F4C66A]/50 flex items-center justify-center text-xl">
                {room.mode === 'couple' ? '💞' : '👥'}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm sm:text-base font-extrabold">
                    {room.mode === 'couple' ? 'Couple Mode Room' : 'Group Mode Room'}
                  </span>
                  <span className="rounded-full bg-[#F4C66A] text-[#18181B] px-2.5 py-0.5 text-xs font-black tracking-widest">
                    {room.roomCode}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10.5px] font-semibold text-[#FFF7E8]/85">
                    <Clock className="h-3 w-3 text-[#F4C66A]" />
                    Berlaku {remainingMin} mnt lagi
                  </span>
                </div>
                <p className="text-[11px] text-[#FFF7E8]/75 mt-0.5">
                  Foto hanya dibagikan ke peserta room ini dan langsung terhapus saat room ditutup.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => copyRoomShare('code')}
                className="rounded-full bg-white/12 hover:bg-white/20 border border-white/20 px-3 py-1.5 text-[11px] font-bold inline-flex items-center gap-1.5"
              >
                {copiedFlag === 'code' ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedFlag === 'code' ? 'Disalin!' : 'Salin Kode'}
              </button>
              <button
                type="button"
                onClick={() => copyRoomShare('link')}
                className="rounded-full bg-[#F4C66A] hover:bg-[#e8b856] text-[#18181B] px-3.5 py-1.5 text-[11px] font-extrabold inline-flex items-center gap-1.5"
              >
                {copiedFlag === 'link' ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                {copiedFlag === 'link' ? 'Link Disalin!' : 'Salin Link Undangan'}
              </button>
              <button
                type="button"
                onClick={handleLeaveRoom}
                className="rounded-full bg-white/10 hover:bg-white/20 px-3 py-1.5 text-[11px] font-bold inline-flex items-center gap-1"
              >
                <LogOut className="h-3.5 w-3.5" /> Keluar
              </button>
              {isHost && (
                <button
                  type="button"
                  onClick={handleCloseRoom}
                  className="rounded-full bg-[#C96B45] hover:bg-[#b15835] px-3 py-1.5 text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <XCircle className="h-3.5 w-3.5" /> Tutup Room
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/15">
            <div className="flex flex-wrap items-center gap-2">
              {room.participants.map((p) => (
                <div
                  key={p.userId}
                  className="inline-flex items-center gap-1.5 rounded-full bg-black/25 border border-white/15 pl-1 pr-2.5 py-0.5 text-[11px] font-bold"
                >
                  <TemuAvatar seed={p.avatarSeed} color={p.avatarColor} name={p.displayName} size={20} />
                  <span>
                    {p.displayName}
                    {p.isHost ? ' (Host)' : ''}
                  </span>
                  <span
                    className={`rounded-full px-1.5 text-[9.5px] font-extrabold ${
                      p.cameraStatus === 'ready' || p.cameraStatus === 'capturing'
                        ? 'bg-emerald-500/25 text-emerald-200'
                        : 'bg-amber-400/20 text-amber-200'
                    }`}
                  >
                    {p.cameraStatus === 'ready' ? 'Kamera Siap' : p.cameraStatus === 'capturing' ? 'Jepret!' : 'Mati'}
                  </span>
                </div>
              ))}
            </div>

            {isHost && step === 'shoot' && (
              <div className="flex items-center gap-2 text-[11px]">
                <select
                  value={room.templateId}
                  onChange={(e) =>
                    getSocket().emit('pb:update-config', { roomId: room.id, templateId: e.target.value })
                  }
                  className="rounded-full bg-white/15 border border-white/25 px-3 py-1 text-[11px] font-bold text-[#FFF7E8]"
                >
                  {PHOTOBOOTH_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id} className="text-[#24231F]">
                      Booth: {t.name}
                    </option>
                  ))}
                </select>
                <select
                  value={room.captureCount}
                  onChange={(e) => {
                    const cnt = Number(e.target.value);
                    const safeCnt: 1 | 2 | 4 | 6 = cnt === 1 || cnt === 2 || cnt === 6 ? cnt : 4;
                    const lid: StripLayoutId = safeCnt === 1 ? '1x1' : safeCnt === 2 ? '1x2' : safeCnt === 6 ? '1x6' : room.layoutId;
                    getSocket().emit('pb:update-config', {
                      roomId: room.id,
                      captureCount: safeCnt,
                      layoutId: lid,
                    });
                  }}
                  className="rounded-full bg-white/15 border border-white/25 px-2.5 py-1 text-[11px] font-bold text-[#FFF7E8]"
                >
                  <option value={1} className="text-[#24231F]">1 Pose (Polaroid)</option>
                  <option value={2} className="text-[#24231F]">2 Pose (2 cut)</option>
                  <option value={4} className="text-[#24231F]">4 Pose</option>
                  <option value={6} className="text-[#24231F]">6 Pose</option>
                </select>
              </div>
            )}
          </div>
        </div>
      )}

      {roomError && (
        <div className="rounded-2xl bg-[#FCEEEF] border border-[#C96B45]/30 px-4 py-2.5 text-xs font-bold text-[#C96B45] flex items-center justify-between gap-2">
          <span>{roomError}</span>
          <button type="button" onClick={() => setRoomError(null)} className="underline text-[11px]">
            Tutup
          </button>
        </div>
      )}

      {/* ==================== LANDING HUB (Screenshot 1 + Hero + 3 Modes!) ==================== */}
      {step === 'landing' && (
        <>
          <section className="temu-card rounded-[2rem] p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center overflow-hidden">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FCE7F3] border border-[#F472B6]/35 px-3.5 py-1 text-[11px] font-extrabold text-[#9D174D]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Gratis · Virtual Background AI · 40+ Stiker 3D Lucu</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.12] text-[#24231F]">
                Capture Your Moments with{' '}
                <span className="font-editorial italic font-normal text-[#C96B45]">TemuKuy</span>
              </h1>

              <p className="text-sm sm:text-base text-[#6A6357] leading-relaxed max-w-xl">
                Jadikan setiap pertemuan lebih berkesan. Ambil foto bersama teman, pasangan, atau orang terdekat dari mana saja.
              </p>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleStartSoloFlow}
                  className="rounded-full bg-gradient-to-r from-[#C96B45] to-[#D94B7A] hover:brightness-105 text-white px-6 py-3 text-xs sm:text-sm font-extrabold shadow-md inline-flex items-center gap-2"
                >
                  <Camera className="h-4 w-4" />
                  Start Photobooth
                </button>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => handleCreateRoom('couple')}
                  className="temu-btn-forest rounded-full px-5 py-3 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2"
                >
                  <Plus className="h-4 w-4 text-[#F4C66A]" />
                  Create Room
                </button>
                <button
                  type="button"
                  onClick={() => setShowJoinBox((v) => !v)}
                  className="temu-btn-secondary rounded-full px-5 py-3 text-xs sm:text-sm font-bold inline-flex items-center gap-2"
                >
                  <Link2 className="h-4 w-4 text-[#264A3D]" />
                  Join Room
                </button>
              </div>

              {showJoinBox && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#FFF7E8] border border-[#D9B272]/50 p-3 max-w-md"
                >
                  <input
                    type="text"
                    value={joinCodeInput}
                    maxLength={12}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === 'Enter' && handleJoinRoom(joinCodeInput)}
                    placeholder="Kode Room (mis: A7K9P2)"
                    className="flex-1 min-w-[160px] rounded-xl bg-white border border-[#24231F]/15 px-3.5 py-2 text-xs font-extrabold tracking-wider uppercase focus:outline-none focus:border-[#C96B45]"
                  />
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleJoinRoom(joinCodeInput)}
                    className="temu-btn-primary rounded-xl px-4 py-2 text-xs font-extrabold"
                  >
                    Gabung
                  </button>
                </motion.div>
              )}

              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[#6A6357]">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#264A3D]" /> Privasi 100% Aman
                </span>
                <span>·</span>
                <span>6 Virtual Scenes AI</span>
                <span>·</span>
                <span>Download HD &amp; Video Reel</span>
              </div>
            </div>

            {/* Playful Hanging Strips Showcase Card (Inspired by Screenshot 1!) */}
            <div className="lg:col-span-5">
              <div
                style={{
                  backgroundImage: 'radial-gradient(rgba(217,75,122,0.16) 1.5px, transparent 1.5px)',
                  backgroundSize: '16px 16px',
                }}
                className="rounded-3xl bg-[#FDF2F8] border-2 border-[#F9A8D4]/50 p-5 flex flex-col items-center gap-3 shadow-inner"
              >
                <div className="flex items-center justify-center gap-4 py-1">
                  {savedStrips.length > 0 ? (
                    savedStrips.slice(0, 2).map((st, i) => (
                      <motion.img
                        key={st.id}
                        animate={{ y: i === 0 ? [0, -5, 0] : [0, 5, 0] }}
                        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                        src={st.dataUrl}
                        alt={st.templateName}
                        className={`h-44 w-auto rounded-xl border-2 border-white shadow-lg ${
                          i === 0 ? '-rotate-6' : 'rotate-6'
                        }`}
                      />
                    ))
                  ) : (
                    <>
                      <motion.div
                        animate={{ y: [0, -6, 0] }}
                        transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
                        className="-rotate-6 w-24 rounded-xl bg-white border-2 border-dashed border-[#F472B6]/45 p-2 shadow-md space-y-1.5"
                      >
                        {[0, 1, 2, 3].map((i) => (
                          <div key={i} className="aspect-[4/3] rounded-md bg-[#FCE7F3] flex items-center justify-center text-sm">
                            {['🥰', '✌️', '🫶', '✨'][i]}
                          </div>
                        ))}
                      </motion.div>
                      <motion.div
                        animate={{ y: [0, 6, 0] }}
                        transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
                        className="rotate-6 w-24 rounded-xl bg-white border-2 border-dashed border-[#F472B6]/45 p-2 shadow-md space-y-1.5"
                      >
                        {[0, 1, 2, 3].map((i) => (
                          <div key={i} className="aspect-[4/3] rounded-md bg-[#E0F2FE] flex items-center justify-center text-sm">
                            {['😎', '💖', '🎉', '🌸'][i]}
                          </div>
                        ))}
                      </motion.div>
                    </>
                  )}
                </div>
                <div className="text-xs font-extrabold text-[#9D174D]">
                  {savedStrips.length > 0
                    ? `${savedStrips.length} Strip tersimpan di perangkatmu`
                    : 'Photo strip hasil karyamu akan tampil di sini!'}
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowGalleryModal(true)}
                    className="rounded-full bg-[#24231F] hover:bg-[#383630] text-white px-4 py-1.5 text-[11px] font-extrabold inline-flex items-center gap-1.5"
                  >
                    <ImageIcon className="h-3.5 w-3.5" /> Lihat Semua Strip ({savedStrips.length})
                  </button>
                  <button
                    type="button"
                    onClick={handleStartSoloFlow}
                    className="rounded-full bg-[#D94B7A] hover:bg-[#be3c68] text-white px-4 py-1.5 text-[11px] font-extrabold inline-flex items-center gap-1.5"
                  >
                    <Camera className="h-3.5 w-3.5" /> Ambil Strip Pertamamu
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 3 PHOTOBOOTH MODES */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Tilt3D maxTilt={6} className="temu-card rounded-3xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="h-10 w-10 rounded-2xl bg-[#FFF7E8] border border-[#24231F]/10 flex items-center justify-center text-[#264A3D]">
                    <User className="h-5 w-5" />
                  </span>
                  <span className="rounded-full bg-[#F5E9D6] px-2.5 py-0.5 text-[10px] font-extrabold text-[#6A6357]">
                    5 Step Studio
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-[#24231F]">Solo Mode</h3>
                <p className="text-xs text-[#6A6357] leading-relaxed">
                  Ganti latar belakang kamera otomatis (Paris, Seoul, Malam Salju, Sakura), filter wajah &amp; aksesoris AR lucu, 4/6 pose, dan hias dengan 40+ stiker 3D.
                </p>
              </div>
              <button
                type="button"
                onClick={handleStartSoloFlow}
                className="temu-btn-secondary w-full rounded-full py-2.5 text-xs font-extrabold"
              >
                Mulai Solo Photobooth
              </button>
            </Tilt3D>

            <Tilt3D
              maxTilt={6}
              className="rounded-3xl bg-gradient-to-br from-[#FFF8FA] via-[#FFFDF9] to-[#FDE4EC]/70 border-2 border-[#E86A92]/45 p-5 flex flex-col justify-between gap-4 shadow-sm"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="h-10 w-10 rounded-2xl bg-[#FDE4EC] border border-[#E86A92]/30 flex items-center justify-center text-[#D94B7A]">
                    <Heart className="h-5 w-5 fill-current" />
                  </span>
                  <span className="rounded-full bg-[#D94B7A] px-2.5 py-0.5 text-[10px] font-extrabold text-white inline-flex items-center gap-1">
                    <Sparkles className="h-3 w-3" /> Unggulan
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-[#24231F]">Couple Mode (LDR Ready!)</h3>
                <p className="text-xs text-[#6A6357] leading-relaxed">
                  Buat room berkode unik, lihat live kamera pasangan lengkap dengan virtual background, countdown 3-2-1 sinkron, hasil digabung 1 strip, &amp; dekorasi bareng!
                </p>
              </div>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => handleCreateRoom('couple')}
                className="w-full rounded-full bg-gradient-to-r from-[#C96B45] to-[#D94B7A] text-white py-2.5 text-xs font-extrabold shadow"
              >
                Buat Couple Room
              </button>
            </Tilt3D>

            <Tilt3D maxTilt={6} className="temu-card rounded-3xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="h-10 w-10 rounded-2xl bg-[#E9F2EC] border border-[#264A3D]/15 flex items-center justify-center text-[#264A3D]">
                    <Users className="h-5 w-5" />
                  </span>
                  <span className="rounded-full bg-[#E9F2EC] px-2.5 py-0.5 text-[10px] font-extrabold text-[#264A3D]">
                    Hingga 6 Orang
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-[#24231F]">Group Mode</h3>
                <p className="text-xs text-[#6A6357] leading-relaxed">
                  Ajak satu geng masuk ke room yang sama! Semua mengaktifkan kamera dengan background pilihan masing-masing lalu foto serentak jadi kolase bersama.
                </p>
              </div>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => handleCreateRoom('group')}
                className="temu-btn-forest w-full rounded-full py-2.5 text-xs font-extrabold"
              >
                Buat Group Room
              </button>
            </Tilt3D>
          </section>

          {/* 12 BOOTH TEMPLATES PREVIEW GALLERY */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#24231F]">
                  Pilih Gaya Booth (12 Template Original)
                </h2>
                <p className="text-xs text-[#6A6357]">
                  Klik template untuk langsung memulai dengan gaya tersebut — bisa diubah lagi kapan saja!
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {PHOTOBOOTH_TEMPLATES.map((tpl) => (
                <BoothTemplateCard
                  key={tpl.id}
                  tpl={tpl}
                  selected={selectedTemplateId === tpl.id}
                  onSelect={() => {
                    setSelectedTemplateId(tpl.id);
                    setEditorState(createDefaultEditorState(tpl.id));
                  }}
                />
              ))}
            </div>
          </section>
        </>
      )}

      {/* ==================== STEP 1: FRAME ("Pick a size" + "Pick a booth" — Compact Zero-Scroll Mobile!) ==================== */}
      {step === 'frame' && (
        <div className="space-y-4 sm:space-y-6">
          {/* Pick a size (Single 4-col compact row on phones!) */}
          <div className="space-y-2 sm:space-y-3">
            <div className="text-center">
              <h2 className="text-lg sm:text-3xl font-extrabold text-[#24231F]">Pick a Size</h2>
              <p className="hidden sm:block text-sm text-[#6A6357]">
                Pilih ukuran &amp; jumlah jepretan strip fotomu terlebih dahulu.
              </p>
            </div>
            <div className="grid grid-cols-4 gap-2 sm:gap-3 max-w-4xl mx-auto">
              {(
                [
                  { id: '1x4' as StripLayoutId, count: 4 as const, title: '4 cut', sub: 'strip klasik' },
                  { id: '2x2' as StripLayoutId, count: 4 as const, title: '2 × 2', sub: '4 dalam kartu' },
                  { id: '1x2' as StripLayoutId, count: 2 as const, title: '2 cut', sub: '2 foto besar' },
                  { id: '1x1' as StripLayoutId, count: 1 as const, title: 'Polaroid', sub: '1 foto' },
                ] as const
              ).map((sz) => {
                const active = selectedLayoutId === sz.id;
                return (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => {
                      setSelectedLayoutId(sz.id);
                      setCaptureCount(sz.count);
                      setEditorState((prev) => ({ ...prev, layoutId: sz.id }));
                    }}
                    className={`rounded-2xl sm:rounded-3xl border-2 p-2 sm:p-4 flex flex-col items-center justify-between gap-1.5 sm:gap-3 transition-all bg-white ${
                      active
                        ? 'border-[#D94B7A] bg-[#FDF2F8]/60 shadow-md -translate-y-0.5'
                        : 'border-[#24231F]/10 hover:border-[#C96B45]/40'
                    }`}
                  >
                    <div className="h-14 sm:h-28 flex items-center justify-center w-full">
                      {sz.id === '1x4' && (
                        <div className="h-14 w-5 sm:h-28 sm:w-10 rounded-sm sm:rounded-md p-0.5 sm:p-1 bg-gradient-to-b from-[#EC4899] via-[#A855F7] to-[#6366F1] grid grid-rows-4 gap-0.5 sm:gap-1">
                          {[0, 1, 2, 3].map((i) => (
                            <div key={i} className="bg-white rounded-[1px] sm:rounded-[2px]" />
                          ))}
                        </div>
                      )}
                      {sz.id === '2x2' && (
                        <div className="h-10 w-14 sm:h-20 sm:w-28 rounded-sm sm:rounded-md p-1 sm:p-1.5 bg-gradient-to-b from-[#EC4899] via-[#A855F7] to-[#6366F1] grid grid-cols-2 grid-rows-2 gap-0.5 sm:gap-1">
                          {[0, 1, 2, 3].map((i) => (
                            <div key={i} className="bg-white rounded-[1px] sm:rounded-[2px]" />
                          ))}
                        </div>
                      )}
                      {sz.id === '1x2' && (
                        <div className="h-14 w-10 sm:h-28 sm:w-20 rounded-sm sm:rounded-md p-1 sm:p-1.5 bg-gradient-to-b from-[#EC4899] via-[#A855F7] to-[#6366F1] grid grid-rows-2 gap-0.5 sm:gap-1.5">
                          <div className="bg-white rounded-[1px] sm:rounded-[2px]" />
                          <div className="bg-white rounded-[1px] sm:rounded-[2px]" />
                        </div>
                      )}
                      {sz.id === '1x1' && (
                        <div className="h-14 w-12 sm:h-28 sm:w-24 rounded-sm sm:rounded-md p-1 pb-2.5 sm:p-1.5 sm:pb-5 bg-gradient-to-b from-[#EC4899] via-[#A855F7] to-[#6366F1] flex">
                          <div className="flex-1 bg-white rounded-[1px] sm:rounded-[2px]" />
                        </div>
                      )}
                    </div>
                    <div className="text-center">
                      <div className="text-[11px] sm:text-sm font-extrabold text-[#24231F]">{sz.title}</div>
                      <div className="hidden sm:block text-[11px] font-medium text-[#6A6357]">{sz.sub}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pick a booth (Horizontal swipe carousel on mobile so CTA stays above the fold!) */}
          <div className="space-y-2 sm:space-y-3">
            <div className="flex items-center justify-between sm:justify-center">
              <div className="sm:text-center">
                <h2 className="text-base sm:text-2xl font-extrabold text-[#24231F]">Pick a Booth</h2>
                <p className="hidden sm:block text-xs text-[#6A6357]">
                  Pilih gaya frame &amp; tema photobooth (tetap bisa diganti lagi nanti di step Style).
                </p>
              </div>
              <span className="sm:hidden text-[10.5px] font-bold text-[#6A6357]">Geser →</span>
            </div>

            <div className="flex overflow-x-auto gap-2.5 pb-1.5 snap-x sm:grid sm:grid-cols-3 lg:grid-cols-4 sm:gap-3.5 sm:overflow-visible">
              {PHOTOBOOTH_TEMPLATES.map((tpl) => (
                <div key={tpl.id} className="w-[152px] shrink-0 snap-start sm:w-auto">
                  <BoothTemplateCard
                    tpl={tpl}
                    selected={selectedTemplateId === tpl.id}
                    onSelect={() => {
                      setSelectedTemplateId(tpl.id);
                      setEditorState((prev) => ({
                        ...createDefaultEditorState(tpl.id, selectedLayoutId),
                        songLyricLines: prev.songLyricLines,
                      }));
                    }}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => setStep('shoot')}
              className="w-full sm:w-auto rounded-full bg-gradient-to-r from-[#C96B45] to-[#D94B7A] hover:brightness-105 text-white px-8 py-3 sm:py-3.5 text-sm font-black shadow-lg inline-flex items-center justify-center gap-2"
            >
              Lanjut ke Kamera (Shoot) <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== STEP 2: SHOOT (Camera Studio + AI Scenes + Face-Tracked AR + Song Lyrics!) ==================== */}
      {step === 'shoot' && (
        <CameraStudio
          mode={mode}
          captureCount={captureCount}
          onCaptureCountChange={(cnt) => {
            setCaptureCount(cnt);
            const lid: StripLayoutId = cnt === 1 ? '1x1' : cnt === 2 ? '1x2' : cnt === 6 ? '1x6' : selectedLayoutId === '2x2' ? '2x2' : '1x4';
            setSelectedLayoutId(lid);
          }}
          songLyricLines={songLyricLines}
          onSongLyricLinesChange={(lines) => {
            setSongLyricLines(lines);
            handleEditorStateChange({ ...editorState, songLyricLines: lines }, true);
          }}
          currentUserId={currentUser.userId}
          currentUserName={currentUser.displayName}
          room={room}
          partnerPreviews={partnerPreviews}
          onRoomCameraStatus={handleRoomCameraStatus}
          onRoomPreviewFrame={handleRoomPreviewFrame}
          onRoomStartCountdown={handleRoomStartCountdown}
          onRoomSubmitShot={handleRoomSubmitShot}
          onRoomProceedEditor={handleRoomProceedEditor}
          onSoloComplete={(captured) => {
            setPhotos(captured);
            const resolvedLayout: StripLayoutId =
              captured.length === 1
                ? '1x1'
                : captured.length === 2
                  ? '1x2'
                  : captured.length >= 6
                    ? '1x6'
                    : selectedLayoutId;
            setEditorState({
              ...createDefaultEditorState(selectedTemplateId, resolvedLayout),
              songLyricLines,
              selectedPhotoIds: captured.map((c) => c.id),
            });
            setStep(captured.length <= 1 ? 'style' : 'pick');
          }}
        />
      )}

      {/* ==================== STEP 3: PICK (Select Best Shots!) ==================== */}
      {step === 'pick' && (
        <div className="space-y-5">
          <div className="text-center space-y-1">
            <h2 className="text-2xl font-extrabold text-[#24231F]">Pilih Foto Terbaikmu</h2>
            <p className="text-xs sm:text-sm text-[#6A6357]">
              Klik foto untuk memilih/membatalkan urutan foto yang akan dicetak pada strip.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 max-w-3xl mx-auto">
            {photos.map((p, idx) => {
              const selected =
                editorState.selectedPhotoIds.length === 0 || editorState.selectedPhotoIds.includes(p.id);
              const orderNum = editorState.selectedPhotoIds.indexOf(p.id) + 1;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setEditorState((prev) => {
                      const exists = prev.selectedPhotoIds.includes(p.id);
                      const nextIds = exists
                        ? prev.selectedPhotoIds.filter((x) => x !== p.id)
                        : [...prev.selectedPhotoIds, p.id];
                      return { ...prev, selectedPhotoIds: nextIds };
                    });
                  }}
                  className={`relative aspect-[4/3] rounded-2xl overflow-hidden border-3 transition ${
                    selected
                      ? 'border-[#D94B7A] shadow-md scale-[1.01]'
                      : 'border-[#24231F]/15 opacity-55 grayscale'
                  }`}
                >
                  <img src={p.dataUrl} alt={`Pose ${idx + 1}`} className="h-full w-full object-cover" />
                  <span
                    className={`absolute top-2 right-2 h-7 w-7 rounded-full flex items-center justify-center text-xs font-black border-2 border-white shadow ${
                      selected ? 'bg-[#D94B7A] text-white' : 'bg-black/45 text-white'
                    }`}
                  >
                    {selected ? orderNum || idx + 1 : '—'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setStep('shoot')}
              className="temu-btn-secondary rounded-full px-5 py-2.5 text-xs font-extrabold"
            >
              Foto Ulang
            </button>
            <button
              type="button"
              onClick={() => setStep('style')}
              className="rounded-full bg-gradient-to-r from-[#C96B45] to-[#D94B7A] text-white px-8 py-3 text-sm font-black shadow-lg inline-flex items-center gap-2"
            >
              Lanjut Hias &amp; Stiker (Style) <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== STEP 4: STYLE (Decorate with 40+ Die-Cut Stickers!) ==================== */}
      {step === 'style' && (
        <PhotoEditor
          photos={photos}
          onPhotosChange={setPhotos}
          editorState={editorState}
          onEditorStateChange={handleEditorStateChange}
          isCollaborative={Boolean(room)}
          collaboratorNote={
            room?.editorState.updatedBy ? `Sinkron · terakhir diedit ${room.editorState.updatedBy}` : undefined
          }
          onBackToCamera={() => {
            if (room && isHost) {
              getSocket().emit('pb:restart-capture', { roomId: room.id });
            } else {
              setStep('shoot');
            }
          }}
          onFinishToDone={() => setStep('done')}
        />
      )}

      {/* ==================== STEP 5: DONE (Mobile shows Printed Strip FIRST + Quick Download!) ==================== */}
      {step === 'done' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
          {/* Left Panel (Order 2 on Mobile so user sees their printed strip FIRST!): HD Downloads & Games */}
          <div className="order-2 lg:order-1 lg:col-span-7 temu-card rounded-[1.75rem] sm:rounded-[2rem] p-4 sm:p-7 space-y-4 sm:space-y-5">
            <div className="text-center sm:text-left space-y-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E9F2EC] px-3 py-0.5 text-[11px] font-extrabold text-[#264A3D]">
                ✨ 100% Gratis · Tanpa Watermark Berbayar
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#24231F]">Strip Kamu Siap!</h2>
              <p className="text-xs sm:text-sm text-[#6A6357]">
                Unduh versi HD, buat video animasi photobooth, jadikan wallpaper HP, atau simpan ke galeri strip pribadimu.
              </p>
            </div>

            {doneNotice && (
              <div className="rounded-2xl bg-[#E9F2EC] border border-[#264A3D]/20 px-4 py-2.5 text-xs font-bold text-[#264A3D]">
                ✨ {doneNotice}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Primary Export Buttons */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={doneExporting !== null}
                  onClick={() => handleDoneAction('png')}
                  className="w-full rounded-full bg-gradient-to-r from-[#C96B45] to-[#D94B7A] hover:brightness-105 text-white py-3 px-5 text-xs sm:text-sm font-black shadow-md inline-flex items-center justify-center gap-2"
                >
                  <Download className="h-4 w-4" />
                  {doneExporting === 'png' ? 'Menyiapkan HD…' : 'Download HD (PNG)'}
                </button>

                <button
                  type="button"
                  disabled={doneExporting !== null}
                  onClick={() => handleDoneAction('video')}
                  className="w-full rounded-full bg-white hover:bg-[#FFF7E8] border-2 border-[#24231F]/15 py-2.5 px-4 text-xs font-extrabold text-[#24231F] inline-flex items-center justify-center gap-2"
                >
                  <Film className="h-4 w-4 text-[#C96B45]" />
                  {doneExporting === 'video' ? 'Merekam Video…' : 'Download Booth Video'}
                </button>

                <button
                  type="button"
                  disabled={doneExporting !== null}
                  onClick={() => handleDoneAction('share')}
                  className="w-full rounded-full bg-white hover:bg-[#FDF2F8] border-2 border-[#D94B7A]/50 py-2.5 px-4 text-xs font-extrabold text-[#9D174D] inline-flex items-center justify-center gap-2"
                >
                  <Share2 className="h-4 w-4" />
                  Share ke Instagram / Sosmed
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={doneExporting !== null}
                    onClick={() => handleDoneAction('jpg')}
                    className="rounded-full bg-[#FFF7E8] hover:bg-[#F5E9D6] border border-[#24231F]/12 py-2 px-3 text-[11px] font-bold text-[#24231F] inline-flex items-center justify-center gap-1"
                  >
                    <Download className="h-3.5 w-3.5" /> Save JPG
                  </button>
                  <button
                    type="button"
                    onClick={saveStripLocally}
                    className="rounded-full bg-[#E9F2EC] hover:bg-[#d8ebde] border border-[#264A3D]/20 py-2 px-3 text-[11px] font-bold text-[#264A3D] inline-flex items-center justify-center gap-1"
                  >
                    <Bookmark className="h-3.5 w-3.5" /> Simpan Galeri
                  </button>
                </div>

                <button
                  type="button"
                  disabled={doneExporting !== null}
                  onClick={() => handleDoneAction('wallpaper')}
                  className="w-full rounded-full bg-[#264A3D] hover:bg-[#1E3B30] text-[#F4C66A] py-2.5 px-4 text-xs font-extrabold inline-flex items-center justify-center gap-2"
                >
                  <Smartphone className="h-4 w-4" />
                  {doneExporting === 'wallpaper' ? 'Membuat Wallpaper…' : 'Make a Phone Wallpaper (9:16)'}
                </button>
              </div>

              {/* "Play Something Together" Games Cross-Link (Just like Screenshot 5!) */}
              <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#24231F] inline-flex items-center gap-1.5">
                    <Gamepad2 className="h-4 w-4 text-[#C96B45]" /> Main Bareng Lagi?
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {NEXT_GAMES.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => openGame(g.id)}
                      className={`rounded-2xl bg-gradient-to-br ${g.bg} border border-[#24231F]/10 p-2.5 text-left hover:-translate-y-0.5 transition shadow-xs`}
                    >
                      <div className="text-xl mb-1">{g.emoji}</div>
                      <div className="text-[11px] font-extrabold text-[#24231F] leading-tight">{g.title}</div>
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep('style')}
                    className="flex-1 rounded-full bg-white border border-[#24231F]/12 py-1.5 text-[11px] font-bold text-[#24231F]"
                  >
                    Edit Lagi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPhotos([]);
                      setStep(room ? 'shoot' : 'frame');
                    }}
                    className="flex-1 rounded-full bg-[#C96B45]/15 text-[#C96B45] py-1.5 text-[11px] font-extrabold"
                  >
                    Foto Baru
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Panel (Order 1 on Mobile so finished strip appears immediately!): Photobooth Dispenser Machine */}
          <div className="order-1 lg:order-2 lg:col-span-5 flex justify-center">
            <div className="w-full max-w-[320px] sm:max-w-[360px] rounded-[1.75rem] sm:rounded-[2rem] bg-gradient-to-b from-[#F5F2EB] via-[#ECE7DC] to-[#DFD9CC] border-[3px] border-[#D4CEC0] p-3.5 sm:p-5 shadow-[inset_0_2px_2px_rgba(255,255,255,0.95),0_22px_45px_-16px_rgba(36,35,31,0.38)] space-y-2.5 sm:space-y-3">
              <div className="text-center text-[11px] sm:text-xs font-black tracking-[0.2em] text-[#9D174D] uppercase">
                PHOTOS HERE ↓
              </div>

              {/* Chrome Dispenser Slot */}
              <div className="rounded-2xl bg-gradient-to-b from-[#9CA3AF] via-[#E5E7EB] to-[#6B7280] p-1.5 sm:p-2 shadow-inner">
                <div className="h-4 sm:h-5 w-full rounded-xl bg-gradient-to-b from-[#111827] to-[#27272A] shadow-[inset_0_4px_10px_rgba(0,0,0,0.9)]" />
              </div>

              {/* Strip Gliding Out of Slot */}
              <div className="overflow-hidden -mt-3 sm:-mt-4 pt-2 pb-2 sm:pb-4 flex justify-center">
                <motion.div
                  initial={{ y: -240, opacity: 0.4 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
                  className="w-[86%] flex justify-center"
                >
                  <canvas
                    ref={doneCanvasRef}
                    className="max-h-[340px] sm:max-h-[520px] w-auto max-w-full rounded-xl shadow-[0_18px_36px_-10px_rgba(24,24,27,0.45)]"
                  />
                </motion.div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LOCAL SAVED STRIPS GALLERY MODAL ("See all strips") */}
      {showGalleryModal && (
        <div
          onClick={() => setShowGalleryModal(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[82vh] overflow-y-auto rounded-3xl bg-[#FFFDF9] border border-[#24231F]/12 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-[#24231F]">Galeri Strip Tersimpan</h3>
                <p className="text-xs text-[#6A6357]">
                  Disimpan privat di browser perangkat ini — tidak pernah diunggah tanpa izinmu.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGalleryModal(false)}
                className="rounded-full bg-[#FFF7E8] px-3 py-1.5 text-xs font-bold"
              >
                Tutup
              </button>
            </div>

            {savedStrips.length === 0 ? (
              <div className="rounded-2xl bg-[#FFF7E8] p-8 text-center text-xs font-semibold text-[#6A6357]">
                Belum ada strip tersimpan. Yuk ambil foto pertamamu lalu klik <strong>Simpan Galeri</strong>!
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {savedStrips.map((st) => (
                  <div key={st.id} className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/10 p-2 space-y-2">
                    <img src={st.dataUrl} alt={st.templateName} className="w-full h-44 object-contain rounded-xl bg-white" />
                    <div className="flex items-center justify-between gap-1 text-[10.5px] font-bold">
                      <span className="truncate">{st.templateName}</span>
                      <div className="flex items-center gap-1">
                        <a
                          href={st.dataUrl}
                          download={`temukuy-strip-${st.id}.jpg`}
                          className="rounded-full bg-[#264A3D] text-white px-2 py-0.5"
                        >
                          Unduh
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setSavedStrips((prev) => {
                              const next = prev.filter((x) => x.id !== st.id);
                              try {
                                localStorage.setItem(SAVED_STRIPS_KEY, JSON.stringify(next));
                              } catch {
                                // ignore
                              }
                              return next;
                            });
                          }}
                          className="text-[#C96B45] p-0.5"
                          title="Hapus"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
