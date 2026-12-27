import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Camera,
  Check,
  Clock,
  Copy,
  Heart,
  Link2,
  LogOut,
  Plus,
  ShieldCheck,
  Sparkles,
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
} from '../../shared/photoboothTypes';
import { useTemu } from '../context/TemuContext';
import { getSocket } from '../lib/realtime';
import { CameraStudio } from '../photobooth/CameraStudio';
import { PhotoEditor } from '../photobooth/PhotoEditor';
import { composeMultiUserShot } from '../photobooth/stripRenderer';
import { TemuAvatar } from '../components/Illustrations';
import { Tilt3D } from '../components/Tilt3D';

type BoothView = 'landing' | 'studio' | 'editor';

function TemplatePreviewCard({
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
      className={`group text-left rounded-2xl border-2 p-2.5 transition-all flex flex-col gap-2 ${
        selected
          ? 'border-[#C96B45] bg-[#FFF7E8] shadow-md -translate-y-0.5'
          : 'border-[#24231F]/10 bg-[#FFFDF9] hover:border-[#264A3D]/35 hover:-translate-y-0.5'
      }`}
    >
      {/* Mini illustrated photo strip preview reflecting real template style */}
      <div
        style={{
          background: `linear-gradient(155deg, ${tpl.bgColor}, ${tpl.bgSecondary})`,
          borderColor: tpl.borderColor,
        }}
        className="relative w-full aspect-[4/5] rounded-xl border-2 p-2 flex flex-col justify-between overflow-hidden shadow-inner"
      >
        <div
          style={{ color: tpl.textColor }}
          className="text-[7px] font-black tracking-wider text-center truncate uppercase"
        >
          {tpl.headerText}
        </div>

        <div
          className={`grid gap-1 flex-1 my-1.5 ${
            tpl.defaultLayout === '1x4' ? 'grid-cols-1 grid-rows-4' : 'grid-cols-2 grid-rows-2'
          }`}
        >
          {[0, 1, 2, 3].map((slot) => (
            <div
              key={slot}
              style={{
                backgroundColor: tpl.frameColor,
                borderRadius: Math.min(8, tpl.photoRadius / 2),
              }}
              className="p-0.5 flex items-center justify-center"
            >
              <div
                style={{
                  background:
                    slot % 2 === 0
                      ? 'linear-gradient(135deg, rgba(244,198,106,0.45), rgba(201,107,69,0.35))'
                      : 'linear-gradient(135deg, rgba(38,74,61,0.3), rgba(243,199,199,0.5))',
                  borderRadius: Math.min(6, tpl.photoRadius / 2.5),
                }}
                className="w-full h-full flex items-center justify-center text-[9px]"
              >
                {slot === 0 ? '😊' : slot === 1 ? '✌️' : slot === 2 ? '🫶' : '✨'}
              </div>
            </div>
          ))}
        </div>

        <div style={{ color: tpl.accentColor }} className="text-[6.5px] font-extrabold text-center truncate">
          {tpl.footerText}
        </div>

        {tpl.ornamentStyle === 'film' && (
          <div className="pointer-events-none absolute inset-y-1 left-0.5 flex flex-col justify-between">
            {[0, 1, 2, 3, 4].map((d) => (
              <span key={d} className="h-1.5 w-1 rounded-[1px] bg-[#F5DFB8]/80" />
            ))}
          </div>
        )}
      </div>

      <div className="space-y-0.5">
        <div className="flex items-center justify-between gap-1">
          <span className="text-xs font-extrabold text-[#24231F] truncate">{tpl.name}</span>
          <span className="rounded-full bg-[#F5E9D6] px-1.5 py-0.5 text-[9px] font-bold text-[#6A6357] shrink-0">
            {tpl.badge}
          </span>
        </div>
        <p className="text-[10.5px] text-[#6A6357] line-clamp-1">{tpl.tagline}</p>
      </div>
    </button>
  );
}

export function PhotoboothPage() {
  const { user, pendingPhotoboothCode, clearPendingPhotoboothCode } = useTemu();

  // Stable identity for Photobooth rooms (uses logged-in user, or ephemeral guest identity without touching auth!)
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

  const [view, setView] = useState<BoothView>('landing');
  const [mode, setMode] = useState<PhotoboothMode>('solo');
  const [selectedTemplateId, setSelectedTemplateId] = useState<PhotoboothTemplateId>('classic');
  const [captureCount, setCaptureCount] = useState<4 | 6>(4);

  // Solo state
  const [photos, setPhotos] = useState<CapturedPhotoItem[]>([]);
  const [editorState, setEditorState] = useState<PhotoboothEditorState>(() => createDefaultEditorState('classic'));

  // Room (Couple & Group) realtime state
  const [room, setRoom] = useState<PhotoboothRoomState | null>(null);
  const [partnerPreviews, setPartnerPreviews] = useState<Record<string, string>>({});
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [showJoinBox, setShowJoinBox] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [copiedFlag, setCopiedFlag] = useState<'code' | 'link' | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const roomRef = useRef<PhotoboothRoomState | null>(null);
  const editorSyncTimerRef = useRef<number | null>(null);
  const lastRemoteRevRef = useRef<number>(-1);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  // Keep room expiration countdown clock fresh every 15s
  useEffect(() => {
    if (!room) return;
    const iv = window.setInterval(() => setNowTick(Date.now()), 15_000);
    return () => window.clearInterval(iv);
  }, [room]);

  // Build composite Couple/Group photo strip slots whenever room enters editing!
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
          setView('editor');
        });
      } else if (nextRoom.status === 'waiting' || nextRoom.status === 'countdown' || nextRoom.status === 'capturing') {
        setView('studio');
      }
    };

    const onPbPreview = (payload: { userId: string; dataUrl: string }) => {
      if (!payload?.userId || !payload?.dataUrl) return;
      setPartnerPreviews((prev) => ({ ...prev, [payload.userId]: payload.dataUrl }));
    };

    const onPbClosed = (payload: { reason?: string }) => {
      setRoom(null);
      setPartnerPreviews({});
      setView('landing');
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

  // Leave room cleanly on page unmount so camera/presence never dangle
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
          setView(res.room.status === 'editing' ? 'editor' : 'studio');
        }
      );
    },
    [currentUser]
  );

  // Auto-join when arriving via invitation link (?pb=CODE)
  useEffect(() => {
    if (!pendingPhotoboothCode) return;
    const code = pendingPhotoboothCode;
    clearPendingPhotoboothCode();
    handleJoinRoom(code);
  }, [pendingPhotoboothCode, clearPendingPhotoboothCode, handleJoinRoom]);

  const handleStartSolo = () => {
    setRoomError(null);
    setRoom(null);
    setMode('solo');
    setPhotos([]);
    setEditorState(createDefaultEditorState(selectedTemplateId));
    setView('studio');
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
        captureCount,
      },
      (res: { room?: PhotoboothRoomState; error?: string }) => {
        setBusyAction(false);
        if (res?.error || !res?.room) {
          setRoomError(res?.error || 'Gagal membuat room Photobooth. Pastikan koneksi server aktif.');
          return;
        }
        lastRemoteRevRef.current = res.room.editorState.revision;
        setRoom(res.room);
        setMode(targetMode);
        setEditorState(res.room.editorState);
        setPartnerPreviews({});
        setView('studio');
      }
    );
  };

  const handleLeaveRoom = () => {
    if (room) {
      getSocket().emit('pb:leave', { roomId: room.id });
    }
    setRoom(null);
    setPartnerPreviews({});
    setView('landing');
  };

  const handleCloseRoom = () => {
    if (!room) return;
    getSocket().emit('pb:close', { roomId: room.id }, () => {
      setRoom(null);
      setPartnerPreviews({});
      setView('landing');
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

  const handleRoomStartCountdown = useCallback((shotIndex?: number) => {
    if (!roomRef.current) return;
    getSocket().emit('pb:start-countdown', { roomId: roomRef.current.id, shotIndex, countdownSec: 3 });
  }, []);

  const handleRoomSubmitShot = useCallback((shotIndex: number, dataUrl: string) => {
    if (!roomRef.current) return;
    getSocket().emit('pb:submit-shot', { roomId: roomRef.current.id, shotIndex, dataUrl });
  }, []);

  const handleRoomProceedEditor = useCallback(() => {
    if (!roomRef.current) return;
    getSocket().emit('pb:proceed-editor', { roomId: roomRef.current.id });
  }, []);

  // Collaborative Photo Editor State Sync (throttled safely for Couple & Group modes)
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

  const remainingMin = room ? Math.max(1, Math.ceil((room.expiresAt - nowTick) / 60_000)) : 45;
  const isHost = !room || room.hostId === currentUser.userId;

  return (
    <div className="space-y-6 sm:space-y-8">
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
                  Foto bersifat sementara (privat untuk peserta room) dan langsung dihapus saat room ditutup.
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
                {copiedFlag === 'code' ? 'Kode Disalin!' : 'Salin Kode'}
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

          {/* Participant Status Strip & Host Session Controls */}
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
                    className={`rounded-full px-1.5 py-0.2 text-[9.5px] font-extrabold ${
                      p.cameraStatus === 'ready' || p.cameraStatus === 'capturing'
                        ? 'bg-emerald-500/25 text-emerald-200'
                        : 'bg-amber-400/20 text-amber-200'
                    }`}
                  >
                    {p.cameraStatus === 'ready'
                      ? 'Kamera Siap'
                      : p.cameraStatus === 'capturing'
                        ? 'Jepret!'
                        : 'Kamera Mati'}
                  </span>
                </div>
              ))}
            </div>

            {isHost && view === 'studio' && (
              <div className="flex items-center gap-2 text-[11px]">
                <select
                  value={room.templateId}
                  onChange={(e) =>
                    getSocket().emit('pb:update-config', {
                      roomId: room.id,
                      templateId: e.target.value,
                    })
                  }
                  className="rounded-full bg-white/15 border border-white/25 px-3 py-1 text-[11px] font-bold text-[#FFF7E8] focus:outline-none"
                >
                  {PHOTOBOOTH_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id} className="text-[#24231F]">
                      Template: {t.name}
                    </option>
                  ))}
                </select>
                <select
                  value={room.captureCount}
                  onChange={(e) =>
                    getSocket().emit('pb:update-config', {
                      roomId: room.id,
                      captureCount: Number(e.target.value) === 6 ? 6 : 4,
                    })
                  }
                  className="rounded-full bg-white/15 border border-white/25 px-2.5 py-1 text-[11px] font-bold text-[#FFF7E8] focus:outline-none"
                >
                  <option value={4} className="text-[#24231F]">
                    4 Pose
                  </option>
                  <option value={6} className="text-[#24231F]">
                    6 Pose
                  </option>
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

      {/* VIEW 1: PHOTOBOOTH HERO + 3 MODES + 10 TEMPLATE GALLERY */}
      {view === 'landing' && (
        <>
          {/* Aesthetic Playful Hero Section */}
          <section className="temu-card rounded-[2rem] p-5 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center overflow-hidden">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FFF7E8] border border-[#24231F]/10 px-3.5 py-1 text-[11px] font-extrabold text-[#264A3D]">
                <Camera className="h-3.5 w-3.5 text-[#C96B45]" />
                <span>TemuKuy Photobooth · HD Studio &amp; Live Room</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight leading-[1.12] text-[#24231F]">
                Capture Your Moments with{' '}
                <span className="font-editorial italic font-normal text-[#C96B45]">TemuKuy</span>
              </h1>

              <p className="text-sm sm:text-base text-[#6A6357] leading-relaxed max-w-xl">
                Jadikan setiap pertemuan lebih berkesan. Ambil foto bersama teman, pasangan, atau orang terdekat dari mana saja.
              </p>

              {/* Hero Primary CTA Buttons */}
              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleStartSolo}
                  className="temu-btn-primary rounded-full px-6 py-3 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2"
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

              {/* Expandable Join Room Bar */}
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
                    placeholder="Masukkan Kode Room (mis: A7K9P2)"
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

              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[#6A6357] pt-1">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#264A3D]" /> Privasi Aman · Kamera izin eksplisit
                </span>
                <span>·</span>
                <span>10 Template Original</span>
                <span>·</span>
                <span>Export PNG/JPG HD</span>
              </div>
            </div>

            {/* Animated Illustrated Photo Strips Showcase */}
            <div className="lg:col-span-5 flex items-center justify-center py-2">
              <div className="relative flex items-center justify-center gap-3 sm:gap-4">
                {/* Strip 1: Korean Life4Cuts Style */}
                <motion.div
                  animate={{ y: [0, -7, 0] }}
                  transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                  className="-rotate-6 w-32 sm:w-36 rounded-2xl bg-gradient-to-b from-[#DCE8F5] to-[#F2F6FC] border-2 border-[#90B4DE] p-2.5 shadow-[0_18px_36px_-12px_rgba(36,35,31,0.3)] space-y-1.5"
                >
                  <div className="text-[7px] font-black text-center text-[#253954] tracking-widest">TEMUKUY 4CUTS</div>
                  {['🥰', '✌️', '🫶', '✨'].map((em, i) => (
                    <div
                      key={i}
                      className="aspect-[4/3] rounded-lg bg-gradient-to-br from-[#FFFDF9] to-[#F5E9D6] border border-white flex items-center justify-center text-xl shadow-xs"
                    >
                      {em}
                    </div>
                  ))}
                  <div className="text-[7px] font-extrabold text-center text-[#4E7BB5]">Teman Jauh Serasa Dekat</div>
                </motion.div>

                {/* Strip 2: Vintage Classic Gold Booth */}
                <motion.div
                  animate={{ y: [0, 8, 0] }}
                  transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
                  className="rotate-6 translate-y-3 w-32 sm:w-36 rounded-2xl bg-gradient-to-b from-[#1E1D1B] to-[#2C2925] border-2 border-[#F4C66A] p-2.5 shadow-[0_18px_36px_-12px_rgba(36,35,31,0.4)] space-y-1.5"
                >
                  <div className="text-[7px] font-black text-center text-[#F4C66A] tracking-widest">COUPLE BOOTH</div>
                  {[
                    ['😎', '💖'],
                    ['🥳', '🎉'],
                    ['📸', '✨'],
                    ['☕', '🌸'],
                  ].map((pair, i) => (
                    <div key={i} className="grid grid-cols-2 gap-1">
                      <div className="aspect-square rounded-md bg-[#FFF7E8]/90 flex items-center justify-center text-base">
                        {pair[0]}
                      </div>
                      <div className="aspect-square rounded-md bg-[#FDE4EC] flex items-center justify-center text-base">
                        {pair[1]}
                      </div>
                    </div>
                  ))}
                  <div className="text-[7px] font-extrabold text-center text-[#FFF7E8]/80">temukuy.my.id</div>
                </motion.div>
              </div>
            </div>
          </section>

          {/* THREE PHOTOBOOTH MODES */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg sm:text-xl font-extrabold text-[#24231F]">Pilih Mode Photobooth</h2>
              <span className="text-xs font-semibold text-[#6A6357]">Bekerja di HP, Tablet &amp; Desktop</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Solo Mode */}
              <Tilt3D maxTilt={6} className="temu-card rounded-3xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="h-11 w-11 rounded-2xl bg-[#FFF7E8] border border-[#24231F]/10 flex items-center justify-center text-[#264A3D]">
                      <User className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-[#F5E9D6] px-2.5 py-0.5 text-[10px] font-extrabold text-[#6A6357]">
                      Langsung Jepret
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-[#24231F]">Solo Mode</h3>
                  <p className="text-xs text-[#6A6357] leading-relaxed">
                    Ambil 4 atau 6 foto sendiri dengan countdown 3 detik, ganti kamera depan/belakang, retake pose mana saja, lalu pilih foto terbaik.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleStartSolo}
                  className="temu-btn-secondary w-full rounded-full py-2.5 text-xs font-extrabold"
                >
                  Mulai Solo Photobooth
                </button>
              </Tilt3D>

              {/* Couple Mode (Featured!) */}
              <Tilt3D
                maxTilt={6}
                className="rounded-3xl bg-gradient-to-br from-[#FFF8FA] via-[#FFFDF9] to-[#FDE4EC]/65 border-2 border-[#E86A92]/45 p-5 flex flex-col justify-between gap-4 shadow-[0_14px_30px_-14px_rgba(217,75,122,0.3)]"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="h-11 w-11 rounded-2xl bg-[#FDE4EC] border border-[#E86A92]/30 flex items-center justify-center text-[#D94B7A]">
                      <Heart className="h-5 w-5 fill-current" />
                    </span>
                    <span className="rounded-full bg-[#D94B7A] px-2.5 py-0.5 text-[10px] font-extrabold text-white inline-flex items-center gap-1">
                      <Sparkles className="h-3 w-3" /> Unggulan
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-[#24231F]">Couple Mode (LDR Ready!)</h3>
                  <p className="text-xs text-[#6A6357] leading-relaxed">
                    Buat room berkode unik, lihat preview kamera pasangan/bestie secara realtime, countdown tersinkronisasi, hasil digabung jadi 1 photo strip, dan edit bareng!
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => handleCreateRoom('couple')}
                  className="temu-btn-primary w-full rounded-full py-2.5 text-xs font-extrabold"
                >
                  Buat Couple Room
                </button>
              </Tilt3D>

              {/* Group Mode */}
              <Tilt3D maxTilt={6} className="temu-card rounded-3xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="h-11 w-11 rounded-2xl bg-[#E9F2EC] border border-[#264A3D]/15 flex items-center justify-center text-[#264A3D]">
                      <Users className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-[#E9F2EC] px-2.5 py-0.5 text-[10px] font-extrabold text-[#264A3D]">
                      Hingga 6 Orang
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-[#24231F]">Group Mode</h3>
                  <p className="text-xs text-[#6A6357] leading-relaxed">
                    Foto rame-rame bareng satu tongkrongan dari kota berbeda! Semua peserta menyalakan kamera dan foto terkoordinasi dalam satu kolase strip.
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
            </div>
          </section>

          {/* 10 PHOTOBOOTH TEMPLATES PREVIEW GALLERY */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#24231F]">
                  10 Template Photobooth Original TemuKuy
                </h2>
                <p className="text-xs text-[#6A6357]">
                  Pilih gaya favoritmu sekarang (tetap bisa diganti lagi nanti di Photo Editor, dan langsung diterapkan pada hasil export HD!).
                </p>
              </div>
              <span className="rounded-full bg-[#FFFDF9] border border-[#24231F]/10 px-3 py-1 text-xs font-bold text-[#264A3D]">
                Dipilih: {PHOTOBOOTH_TEMPLATES.find((t) => t.id === selectedTemplateId)?.name}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {PHOTOBOOTH_TEMPLATES.map((tpl) => (
                <TemplatePreviewCard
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

      {/* VIEW 2: CAMERA STUDIO */}
      {view === 'studio' && (
        <div className="space-y-3">
          {!room && (
            <button
              type="button"
              onClick={() => setView('landing')}
              className="text-xs font-bold text-[#6A6357] hover:text-[#24231F]"
            >
              ← Kembali ke Halaman Photobooth
            </button>
          )}
          <CameraStudio
            mode={mode}
            captureCount={captureCount}
            onCaptureCountChange={setCaptureCount}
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
              setEditorState((prev) => ({
                ...createDefaultEditorState(selectedTemplateId, captured.length >= 6 ? '1x6' : prev.layoutId),
                selectedPhotoIds: captured.map((c) => c.id),
              }));
              setView('editor');
            }}
          />
        </div>
      )}

      {/* VIEW 3: PHOTO EDITOR & HD STRIP GENERATOR */}
      {view === 'editor' && (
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
              setView('studio');
            }
          }}
        />
      )}
    </div>
  );
}
