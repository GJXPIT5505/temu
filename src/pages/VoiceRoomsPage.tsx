import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Plus,
  Lock,
  Globe,
  Users,
  Hand,
  Volume2,
  Headphones,
  LogOut,
  Share2,
  Shield,
  Crown,
  Send,
  UserX,
  Ban,
  AlertTriangle,
  Check,
  Gamepad2,
  Flag,
  KeyRound,
  Radio,
} from 'lucide-react';
import {
  INTEREST_TAGS,
  ROOM_CAPACITIES,
  ROOM_CATEGORIES,
  type InterestTag,
  type RoomCapacity,
  type RoomCategory,
  type RoomMessage,
  type VoiceRoom,
} from '../../shared/types';
import { useTemu } from '../context/TemuContext';
import { createRoomApi, getSocket, joinRoomByCodeApi } from '../lib/realtime';
import { TemuVoiceClient, type VoiceConnectionState } from '../lib/voice';
import { TemuAvatar, VoiceWaveAnimation } from '../components/Illustrations';

export function VoiceRoomsPage() {
  const {
    user,
    setShowAuthModal,
    rooms,
    refreshRooms,
    activeRoom,
    activeRoomCode,
    openVoiceRoom,
    closeVoiceRoom,
    setRoute,
    setReportTarget,
  } = useTemu();

  // Lobby filters
  const [filterCategory, setFilterCategory] = useState<string>('Semua');
  const [filterLanguage, setFilterLanguage] = useState<string>('Semua');
  const [filterInterest, setFilterInterest] = useState<string>('Semua');
  const [filterSize, setFilterSize] = useState<string>('Semua');
  const [filterVisibility, setFilterVisibility] = useState<'all' | 'public' | 'private'>('all');

  // Create room modal & Join private code
  const [showCreate, setShowCreate] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [lobbyError, setLobbyError] = useState<string | null>(null);

  // Create form state
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState<RoomCategory>('Angkringan Malam');
  const [newCapacity, setNewCapacity] = useState<RoomCapacity>(8);
  const [newIsPrivate, setNewIsPrivate] = useState(false);
  const [newLanguage, setNewLanguage] = useState('Bahasa Indonesia');
  const [newInterests, setNewInterests] = useState<InterestTag[]>(['Random Talk', 'Gaming']);
  const [newOpenMic, setNewOpenMic] = useState(false);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    setLobbyError(null);
    try {
      const created = await createRoomApi({
        name: newName,
        description: newDesc || 'Nongkrong santai, ngobrol seru, dan mabar di TEMU.',
        category: newCategory,
        capacity: newCapacity,
        isPrivate: newIsPrivate,
        language: newLanguage,
        interests: newInterests,
        openMic: newOpenMic,
        host: {
          userId: user.id,
          username: user.username,
          displayName: user.displayName,
          city: user.city,
          avatarSeed: user.avatarSeed,
          avatarColor: user.avatarColor,
        },
      });
      setShowCreate(false);
      setNewName('');
      setNewDesc('');
      await refreshRooms();
      openVoiceRoom(created, created.code);
    } catch (err) {
      setLobbyError(String(err));
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    setLobbyError(null);
    try {
      const room = await joinRoomByCodeApi(joinCodeInput, user.id);
      setJoinCodeInput('');
      openVoiceRoom(room, room.code);
    } catch (err) {
      setLobbyError(String(err));
    }
  };

  if (activeRoom && user) {
    return (
      <ActiveVoiceRoomView
        initialRoom={activeRoom}
        roomCode={activeRoomCode}
        onLeave={closeVoiceRoom}
        onOpenGames={() => setRoute('games')}
        onReport={(userId, displayName) => setReportTarget({ userId, displayName, roomId: activeRoom.id })}
      />
    );
  }

  const filteredRooms = rooms.filter((r) => {
    if (filterCategory !== 'Semua' && r.category !== filterCategory) return false;
    if (filterLanguage !== 'Semua' && r.language !== filterLanguage) return false;
    if (filterInterest !== 'Semua' && !r.interests.includes(filterInterest as InterestTag)) return false;
    if (filterVisibility === 'public' && r.isPrivate) return false;
    if (filterVisibility === 'private' && !r.isPrivate) return false;
    if (filterSize === 'small' && r.participants.length > 4) return false;
    if (filterSize === 'active' && r.participants.length < 2) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header + Create / Join Private Code */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#C96B45]">
            Core Feature · Voice Hangout Nusantara
          </span>
          <h1 className="text-3xl font-extrabold mt-1">Voice Rooms</h1>
          <p className="text-sm text-[#5C574D] mt-1">
            Nongkrong santai lewat suara, open mic aman dengan izin eksplisit, atau buka Private Room untuk bestie.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <form onSubmit={handleJoinByCode} className="flex items-center gap-1.5">
            <div className="relative">
              <KeyRound className="h-3.5 w-3.5 text-[#5C574D] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                placeholder="Kode Room (cth. KOPI01)"
                maxLength={8}
                className="w-44 rounded-xl bg-white border-[1.5px] border-[#24231F]/25 pl-8 pr-3 py-2 text-xs font-bold uppercase focus:outline-none focus:border-[#C96B45]"
              />
            </div>
            <button type="submit" className="temu-btn-secondary rounded-xl px-3.5 py-2 text-xs font-extrabold">
              Gabung Kode
            </button>
          </form>

          <button
            onClick={() => (user ? setShowCreate(true) : setShowAuthModal(true))}
            className="temu-btn-primary rounded-xl px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" /> Buat Room
          </button>
        </div>
      </div>

      {lobbyError && (
        <div className="rounded-2xl bg-[#F3C7C7]/65 border border-[#C96B45] px-4 py-3 text-xs font-bold text-[#24231F]">
          {lobbyError}
        </div>
      )}

      {/* Filters Bar */}
      <div className="temu-card p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {['Semua', ...ROOM_CATEGORIES].map((cat) => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                filterCategory === cat
                  ? 'bg-[#264A3D] text-[#FFF7E8] border-[#24231F]'
                  : 'bg-[#FFF7E8] text-[#24231F] border-[#24231F]/15 hover:bg-[#F4C66A]/45'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 border-t border-[#24231F]/10">
          <select
            value={filterInterest}
            onChange={(e) => setFilterInterest(e.target.value)}
            aria-label="Filter minat"
            className="rounded-xl bg-white border border-[#24231F]/20 px-3 py-1.5 text-xs font-semibold"
          >
            <option value="Semua">Semua Minat</option>
            {INTEREST_TAGS.map((t) => (
              <option key={t} value={t}>
                #{t}
              </option>
            ))}
          </select>

          <select
            value={filterLanguage}
            onChange={(e) => setFilterLanguage(e.target.value)}
            aria-label="Filter bahasa"
            className="rounded-xl bg-white border border-[#24231F]/20 px-3 py-1.5 text-xs font-semibold"
          >
            <option value="Semua">Semua Bahasa</option>
            <option value="Bahasa Indonesia">Bahasa Indonesia</option>
            <option value="ID / JP">ID / JP</option>
            <option value="Bahasa Daerah">Bahasa Daerah</option>
            <option value="English / ID">English / ID</option>
          </select>

          <select
            value={filterSize}
            onChange={(e) => setFilterSize(e.target.value)}
            aria-label="Filter jumlah peserta"
            className="rounded-xl bg-white border border-[#24231F]/20 px-3 py-1.5 text-xs font-semibold"
          >
            <option value="Semua">Semua Peserta</option>
            <option value="active">Ramai (2+ orang)</option>
            <option value="small">Intim (≤ 4 orang)</option>
          </select>

          <select
            value={filterVisibility}
            onChange={(e) => setFilterVisibility(e.target.value as 'all' | 'public' | 'private')}
            aria-label="Filter publik atau privat"
            className="rounded-xl bg-white border border-[#24231F]/20 px-3 py-1.5 text-xs font-semibold"
          >
            <option value="all">Public & Private</option>
            <option value="public">Public Room Saja</option>
            <option value="private">Private (Masuk via Kode)</option>
          </select>
        </div>
      </div>

      {/* Room Cards Grid */}
      {filteredRooms.length === 0 ? (
        <div className="temu-card p-10 text-center">
          <p className="text-base font-extrabold">Belum ada room yang cocok dengan filter ini.</p>
          <p className="text-xs text-[#5C574D] mt-1">
            {filterVisibility === 'private'
              ? 'Private Room tidak ditampilkan secara publik demi privasi. Masukkan Kode Room di atas atau buat Private Room baru!'
              : 'Yuk jadi Host pertama dan buka tongkrongan baru!'}
          </p>
          <button
            onClick={() => (user ? setShowCreate(true) : setShowAuthModal(true))}
            className="mt-4 temu-btn-primary rounded-xl px-5 py-2.5 text-xs font-extrabold"
          >
            Buat Room Baru
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredRooms.map((room) => (
            <div key={room.id} className="temu-card temu-card-interactive p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#F4C66A]/65 border border-[#24231F]/15 px-2.5 py-0.5 text-[11px] font-extrabold">
                    {room.category}
                  </span>
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <span className="text-[#5C574D]">{room.language}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#264A3D]/12 text-[#264A3D] px-2 py-0.5">
                      <Users className="h-3 w-3" /> {room.participants.length}/{room.capacity}
                    </span>
                  </div>
                </div>

                <h3 className="mt-3 text-base font-extrabold leading-snug">{room.name}</h3>
                <p className="mt-1.5 text-xs text-[#5C574D] line-clamp-2">{room.description}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {room.interests.map((tag) => (
                    <span key={tag} className="rounded-full bg-[#F6E9D2] px-2 py-0.5 text-[10px] font-bold">
                      #{tag}
                    </span>
                  ))}
                  {room.openMic && (
                    <span className="rounded-full bg-[#F3C7C7]/75 px-2 py-0.5 text-[10px] font-extrabold text-[#24231F]">
                      Open Mic
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#24231F]/10 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex -space-x-2">
                    {room.participants.slice(0, 4).map((p) => (
                      <TemuAvatar
                        key={p.userId}
                        seed={p.avatarSeed}
                        color={p.avatarColor}
                        name={p.displayName}
                        size={30}
                        speaking={p.isSpeaking}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] font-bold text-[#5C574D] font-mono">{room.code}</span>
                </div>
                <button
                  onClick={() => openVoiceRoom(room)}
                  className="temu-btn-forest rounded-xl px-4 py-1.5 text-xs font-extrabold"
                >
                  Masuk Room
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Room Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#24231F]/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-[2rem] bg-[#FFFDF9] border border-[#24231F]/10 shadow-[0_30px_80px_-24px_rgba(36,35,31,0.35)] p-7 my-8">
            <h2 className="text-xl font-extrabold">Buat Voice Room Baru</h2>
            <p className="text-xs text-[#5C574D] mt-1">
              Tentukan tema tongkrongan, kapasitas (4–20 orang), dan mode Public atau Private berkode.
            </p>
            <form onSubmit={handleCreateRoom} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-bold mb-1">Nama Room *</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={80}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="cth. Angkringan Senja & Mabar Santuy"
                  className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Deskripsi Singkat</label>
                <input
                  type="text"
                  maxLength={200}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Topik obrolan atau game yang mau dimainkan…"
                  className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Kategori</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as RoomCategory)}
                    className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-xs font-semibold"
                  >
                    {ROOM_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Bahasa</label>
                  <select
                    value={newLanguage}
                    onChange={(e) => setNewLanguage(e.target.value)}
                    className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-xs font-semibold"
                  >
                    <option value="Bahasa Indonesia">Bahasa Indonesia</option>
                    <option value="ID / JP">ID / JP</option>
                    <option value="Bahasa Daerah">Bahasa Daerah</option>
                    <option value="English / ID">English / ID</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">Kapasitas Room</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ROOM_CAPACITIES.map((cap) => (
                    <button
                      key={cap.value}
                      type="button"
                      onClick={() => setNewCapacity(cap.value)}
                      className={`rounded-xl p-2 text-left border-[1.5px] transition ${
                        newCapacity === cap.value
                          ? 'bg-[#F4C66A] border-[#24231F]'
                          : 'bg-white border-[#24231F]/15 hover:border-[#24231F]/40'
                      }`}
                    >
                      <div className="text-xs font-extrabold">{cap.label}</div>
                      <div className="text-[10px] text-[#5C574D]">{cap.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setNewIsPrivate(false)}
                  className={`rounded-xl p-2.5 border-[1.5px] text-left flex items-center gap-2 ${
                    !newIsPrivate ? 'bg-[#264A3D] text-[#FFF7E8] border-[#24231F]' : 'bg-white border-[#24231F]/20'
                  }`}
                >
                  <Globe className="h-4 w-4 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold">Public Room</div>
                    <div className="text-[10px] opacity-80">Tampil di daftar</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setNewIsPrivate(true)}
                  className={`rounded-xl p-2.5 border-[1.5px] text-left flex items-center gap-2 ${
                    newIsPrivate ? 'bg-[#C96B45] text-[#FFF7E8] border-[#24231F]' : 'bg-white border-[#24231F]/20'
                  }`}
                >
                  <Lock className="h-4 w-4 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold">Private Room</div>
                    <div className="text-[10px] opacity-80">Wajib Kode Room</div>
                  </div>
                </button>
              </div>

              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={newOpenMic}
                  onChange={(e) => setNewOpenMic(e.target.checked)}
                  className="accent-[#264A3D] h-4 w-4"
                />
                Izinkan Open Mic (tetap butuh klik izin mikrofon manual oleh peserta)
              </label>

              <div>
                <label className="block text-xs font-bold mb-1">Tag Minat</label>
                <div className="flex flex-wrap gap-1.5">
                  {INTEREST_TAGS.map((tag) => {
                    const active = newInterests.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setNewInterests((prev) =>
                            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag].slice(0, 4)
                          )
                        }
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          active ? 'bg-[#F4C66A] border-[#24231F]' : 'bg-white border-[#24231F]/15'
                        }`}
                      >
                        #{tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="flex-1 temu-btn-secondary rounded-xl py-2.5 text-xs font-bold"
                >
                  Batal
                </button>
                <button type="submit" className="flex-1 temu-btn-primary rounded-xl py-2.5 text-xs font-extrabold">
                  Buka Room Sekarang
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// ACTIVE VOICE ROOM VIEW (LiveKit WebRTC + Socket.IO Presence/Chat/Moderation)
// ============================================================================
function ActiveVoiceRoomView({
  initialRoom,
  roomCode,
  onLeave,
  onOpenGames,
  onReport,
}: {
  initialRoom: VoiceRoom;
  roomCode?: string;
  onLeave: () => void;
  onOpenGames: () => void;
  onReport: (userId: string, displayName: string) => void;
}) {
  const { user, blockUser } = useTemu();
  const [room, setRoom] = useState<VoiceRoom>(initialRoom);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Voice state — MIC IS ALWAYS OFF BY DEFAULT
  const [voiceStatus, setVoiceStatus] = useState<VoiceConnectionState>('connecting');
  const [voiceMessage, setVoiceMessage] = useState('Menghubungkan ke server suara…');
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [localLevel, setLocalLevel] = useState(0);
  const [listenOnly, setListenOnly] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [requestedSpeak, setRequestedSpeak] = useState(false);
  const [volume, setVolume] = useState(85);
  const [activeSpeakers, setActiveSpeakers] = useState<string[]>([]);

  const voiceClientRef = useRef<TemuVoiceClient | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!user) return;
    const socket = getSocket();

    socket.emit(
      'room:join',
      {
        roomId: initialRoom.id,
        roomCode: roomCode ?? initialRoom.code,
        listenOnly: false,
        user: {
          userId: user.id,
          username: user.username,
          displayName: user.displayName,
          city: user.city,
          avatarSeed: user.avatarSeed,
          avatarColor: user.avatarColor,
        },
      },
      (res: { room?: VoiceRoom; messages?: RoomMessage[]; error?: string }) => {
        if (res?.error) {
          setMicError(res.error);
          return;
        }
        if (res?.room) setRoom(res.room);
        if (res?.messages) setMessages(res.messages);
      }
    );

    const onRoomState = (updated: VoiceRoom) => setRoom(updated);
    const onMessage = (msg: RoomMessage) => setMessages((prev) => [...prev, msg]);
    const onKicked = (data: { reason: string }) => {
      alert(data.reason);
      onLeave();
    };

    socket.on('room:state', onRoomState);
    socket.on('room:message', onMessage);
    socket.on('room:kicked', onKicked);

    // Connect LiveKit WebRTC client (explicitly keeps mic OFF)
    const vc = new TemuVoiceClient({
      onStateChange: (state, msg) => {
        setVoiceStatus(state);
        setVoiceMessage(msg);
      },
      onActiveSpeakersChange: (ids) => {
        setActiveSpeakers(ids);
      },
      onLocalMicChange: (active) => {
        setMicActive(active);
        socket.emit('room:self-state', { roomId: initialRoom.id, isMuted: !active, isSpeaking: false });
      },
      onLocalSpeakingLevel: (lvl) => {
        setLocalLevel(lvl);
      },
    });
    voiceClientRef.current = vc;
    vc.connect({
      roomId: initialRoom.id,
      roomCode: roomCode ?? initialRoom.code,
      userId: user.id,
      displayName: user.displayName,
      listenOnly: false,
    });

    return () => {
      socket.emit('room:leave');
      socket.off('room:state', onRoomState);
      socket.off('room:message', onMessage);
      socket.off('room:kicked', onKicked);
      vc.disconnect();
    };
  }, [initialRoom.id, initialRoom.code, roomCode, user, onLeave]);

  // Reflect local speaking threshold over Socket.IO when mic is explicitly on
  useEffect(() => {
    if (!micActive) return;
    const isSpeakingNow = localLevel > 0.12;
    getSocket().emit('room:self-state', {
      roomId: room.id,
      isMuted: false,
      isSpeaking: isSpeakingNow,
    });
  }, [localLevel > 0.12, micActive, room.id]);

  const selfParticipant = room.participants.find((p) => p.userId === user?.id);
  const isHostOrCohost = selfParticipant?.role === 'host' || selfParticipant?.role === 'cohost';

  const handleToggleMic = async () => {
    if (listenOnly) {
      setMicError('Matikan mode Listen-Only terlebih dahulu untuk mengaktifkan mikrofon.');
      return;
    }
    setMicError(null);
    const next = !micActive;
    const res = await voiceClientRef.current?.setMicrophoneEnabled(next);
    if (res && !res.ok) {
      setMicError(res.error ?? 'Gagal mengakses mikrofon.');
    }
  };

  const handleToggleListenOnly = async () => {
    const next = !listenOnly;
    setListenOnly(next);
    if (next && micActive) {
      await voiceClientRef.current?.setMicrophoneEnabled(false);
    }
    getSocket().emit('room:self-state', { roomId: room.id, listenOnly: next, isMuted: true });
  };

  const handleToggleHand = () => {
    const next = !handRaised;
    setHandRaised(next);
    getSocket().emit('room:self-state', { roomId: room.id, handRaised: next });
  };

  const handleRequestSpeak = () => {
    const next = !requestedSpeak;
    setRequestedSpeak(next);
    getSocket().emit('room:self-state', { roomId: room.id, requestedToSpeak: next, handRaised: next });
  };

  const handleVolumeChange = (v: number) => {
    setVolume(v);
    voiceClientRef.current?.setMasterVolume(v / 100);
  };

  const handleModerate = (action: string, targetUserId?: string, value?: boolean) => {
    getSocket().emit('room:moderate', { roomId: room.id, action, targetUserId, value }, (res: { error?: string }) => {
      if (res?.error) setMicError(res.error);
    });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    setChatError(null);
    if (!chatInput.trim()) return;
    getSocket().emit('room:chat', { roomId: room.id, text: chatInput }, (res: { error?: string }) => {
      if (res?.error) setChatError(res.error);
      else setChatInput('');
    });
  };

  const handleCopyInvite = () => {
    const shareText = `Gabung ke room TEMU "${room.name}"! Kode Room: ${room.code} — ${window.location.origin}/?room=${room.code}`;
    navigator.clipboard?.writeText(shareText).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Explicit Active Mic Safety Banner */}
      {micActive && (
        <div className="rounded-2xl bg-[#C96B45] text-[#FFF7E8] border-2 border-[#24231F] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-xs font-extrabold">
            <span className="h-3 w-3 rounded-full bg-[#F4C66A] animate-ping" />
            <span>
              MIKROFON AKTIF —{' '}
              {voiceStatus === 'connected'
                ? 'Suaramu disiarkan langsung via LiveKit WebRTC (tidak direkam).'
                : 'Mode Uji Mikrofon Lokal aktif (LiveKit SFU menunggu setup .env; audio tidak direkam).'}
            </span>
          </div>
          <VoiceWaveAnimation active={localLevel > 0.08} color="#F4C66A" />
        </div>
      )}

      {/* Honest LiveKit Voice Infrastructure Banner */}
      <div
        className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs ${
          voiceStatus === 'connected'
            ? 'bg-[#264A3D]/12 border-[#264A3D]/30 text-[#264A3D]'
            : 'bg-[#F4C66A]/35 border-[#24231F]/25 text-[#24231F]'
        }`}
      >
        <div className="flex items-start sm:items-center gap-2 font-semibold">
          {voiceStatus === 'connected' ? (
            <Radio className="h-4 w-4 shrink-0 text-[#264A3D]" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#C96B45]" />
          )}
          <span>
            <strong>Status Voice WebRTC:</strong> {voiceMessage}
          </span>
        </div>
        <span className="text-[11px] font-bold opacity-80">Tidak merekam suara secara default</span>
      </div>

      {/* Room Top Header */}
      <div className="temu-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#F4C66A] border border-[#24231F] px-2.5 py-0.5 text-[11px] font-extrabold">
              {room.category}
            </span>
            <span className="rounded-full bg-[#264A3D] text-[#FFF7E8] px-2.5 py-0.5 text-[11px] font-extrabold font-mono">
              KODE: {room.code}
            </span>
            {room.isPrivate && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F3C7C7] px-2.5 py-0.5 text-[11px] font-extrabold">
                <Lock className="h-3 w-3" /> Private
              </span>
            )}
            <span className="text-xs font-bold text-[#5C574D]">
              {room.participants.length}/{room.capacity} Peserta
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold">{room.name}</h1>
          <p className="text-xs text-[#5C574D] mt-0.5">{room.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleCopyInvite}
            className="temu-btn-secondary rounded-xl px-3.5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-[#264A3D]" /> : <Share2 className="h-3.5 w-3.5" />}
            {copiedLink ? 'Link & Kode Disalin!' : 'Bagikan Room'}
          </button>
          <button
            onClick={onOpenGames}
            className="temu-btn-forest rounded-xl px-3.5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <Gamepad2 className="h-3.5 w-3.5" /> Main Game Bareng
          </button>
          <button
            onClick={onLeave}
            className="rounded-xl bg-[#F3C7C7] text-[#24231F] border-[1.5px] border-[#24231F] px-3.5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-[#C96B45] hover:text-[#FFF7E8] transition"
          >
            <LogOut className="h-3.5 w-3.5" /> Keluar
          </button>
        </div>
      </div>

      {micError && (
        <div className="rounded-2xl bg-[#F3C7C7]/70 border border-[#C96B45] px-4 py-2.5 text-xs font-bold">
          {micError}
        </div>
      )}

      {/* Main Split: Participants Stage + Text Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Stage & Voice Controls */}
        <div className="lg:col-span-8 space-y-4">
          <div className="temu-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#5C574D]">
                Panggung Suara ({room.participants.length} / {room.capacity})
              </h2>
              {isHostOrCohost && (
                <button
                  onClick={() => handleModerate('toggle-open-mic', undefined, !room.openMic)}
                  className={`rounded-full px-3 py-1 text-[11px] font-extrabold border ${
                    room.openMic
                      ? 'bg-[#264A3D] text-[#FFF7E8] border-[#24231F]'
                      : 'bg-white text-[#24231F] border-[#24231F]/20'
                  }`}
                >
                  Open Mic: {room.openMic ? 'ON' : 'OFF'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {room.participants.map((p) => {
                const speaking = p.isSpeaking || activeSpeakers.includes(p.userId);
                const isSelf = p.userId === user?.id;
                return (
                  <div
                    key={p.userId}
                    className={`relative rounded-2xl p-3.5 border-[1.5px] flex flex-col items-center text-center transition ${
                      speaking
                        ? 'bg-[#FFFDF5] border-[#C96B45] shadow-[0_6px_18px_-8px_rgba(201,107,69,0.45)]'
                        : 'bg-[#FFF7E8]/70 border-[#24231F]/12'
                    }`}
                  >
                    {/* Role & Hand Badges */}
                    <div className="w-full flex items-center justify-between text-[10px] font-extrabold mb-1.5">
                      {p.role === 'host' ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#F4C66A] px-2 py-0.5 border border-[#24231F]/30">
                          <Crown className="h-2.5 w-2.5" /> Host
                        </span>
                      ) : p.role === 'cohost' ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#264A3D] text-[#FFF7E8] px-2 py-0.5">
                          <Shield className="h-2.5 w-2.5" /> Co-Host
                        </span>
                      ) : p.listenOnly ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#F6E9D2] px-2 py-0.5 text-[#5C574D]">
                          <Headphones className="h-2.5 w-2.5" /> Listen
                        </span>
                      ) : (
                        <span className="text-[#5C574D]">{p.city}</span>
                      )}

                      {p.handRaised && (
                        <span
                          title={p.requestedToSpeak ? 'Meminta izin bicara' : 'Angkat tangan'}
                          className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#F4C66A] border border-[#24231F]"
                        >
                          ✋
                        </span>
                      )}
                    </div>

                    <div className="relative">
                      <TemuAvatar
                        seed={p.avatarSeed}
                        color={p.avatarColor}
                        name={p.displayName}
                        size={60}
                        speaking={speaking}
                      />
                      <span
                        className={`absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-[1.5px] border-[#24231F] ${
                          p.listenOnly
                            ? 'bg-[#F6E9D2] text-[#5C574D]'
                            : p.isMuted
                            ? 'bg-[#F3C7C7] text-[#24231F]'
                            : 'bg-[#264A3D] text-[#FFF7E8]'
                        }`}
                      >
                        {p.listenOnly ? (
                          <Headphones className="h-3 w-3" />
                        ) : p.isMuted ? (
                          <MicOff className="h-3 w-3" />
                        ) : (
                          <Mic className="h-3 w-3" />
                        )}
                      </span>
                    </div>

                    <div className="mt-2.5 text-xs font-extrabold truncate max-w-full">
                      {p.displayName} {isSelf && '(Kamu)'}
                    </div>
                    <div className="text-[10px] font-semibold text-[#C96B45] h-4 flex items-center justify-center">
                      {speaking ? 'Sedang berbicara…' : p.requestedToSpeak ? 'Minta izin bicara' : `@${p.username}`}
                    </div>

                    {/* Host / Co-Host Moderation & Safety Actions */}
                    {!isSelf && (
                      <div className="mt-2 pt-2 border-t border-[#24231F]/10 w-full flex flex-wrap justify-center gap-1">
                        {isHostOrCohost && p.role !== 'host' && (
                          <>
                            {p.requestedToSpeak && (
                              <button
                                onClick={() => handleModerate('approve-speak', p.userId)}
                                title="Izinkan bicara"
                                className="rounded-lg bg-[#264A3D] text-[#FFF7E8] px-1.5 py-1 text-[10px] font-bold"
                              >
                                Izinkan
                              </button>
                            )}
                            <button
                              onClick={() => handleModerate('mute', p.userId)}
                              title="Mute peserta"
                              className="rounded-lg bg-[#F6E9D2] p-1 hover:bg-[#F4C66A]"
                            >
                              <MicOff className="h-3 w-3" />
                            </button>
                            {selfParticipant?.role === 'host' && (
                              <button
                                onClick={() => handleModerate('cohost', p.userId)}
                                title="Jadikan / lepas Co-Host"
                                className="rounded-lg bg-[#F6E9D2] p-1 hover:bg-[#F4C66A]"
                              >
                                <Shield className="h-3 w-3" />
                              </button>
                            )}
                            <button
                              onClick={() => handleModerate('kick', p.userId)}
                              title="Kick peserta"
                              className="rounded-lg bg-[#F3C7C7] p-1 hover:bg-[#C96B45] hover:text-white"
                            >
                              <UserX className="h-3 w-3" />
                            </button>
                            <button
                              onClick={() => handleModerate('ban', p.userId)}
                              title="Ban dari room"
                              className="rounded-lg bg-[#F3C7C7] p-1 hover:bg-[#24231F] hover:text-white"
                            >
                              <Ban className="h-3 w-3" />
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => onReport(p.userId, p.displayName)}
                          title="Laporkan pengguna"
                          className="rounded-lg bg-white border border-[#24231F]/15 p-1 hover:bg-[#F3C7C7]"
                        >
                          <Flag className="h-3 w-3 text-[#C96B45]" />
                        </button>
                        <button
                          onClick={() => blockUser(p.userId)}
                          title="Blokir pengguna"
                          className="rounded-lg bg-white border border-[#24231F]/15 px-1.5 py-0.5 text-[10px] font-bold hover:bg-[#F3C7C7]"
                        >
                          Blokir
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Voice Control Deck */}
          <div className="temu-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleToggleMic}
                disabled={listenOnly}
                className={`rounded-2xl px-4 py-2.5 text-xs font-extrabold border-2 border-[#24231F] inline-flex items-center gap-2 transition disabled:opacity-50 ${
                  micActive
                    ? 'bg-[#C96B45] text-[#FFF7E8] shadow-[0_3px_0_#24231F]'
                    : 'bg-[#264A3D] text-[#FFF7E8] shadow-[0_3px_0_#24231F]'
                }`}
              >
                {micActive ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                {micActive ? 'Matikan Mic' : 'Aktifkan Mic'}
              </button>

              <button
                onClick={handleToggleListenOnly}
                className={`rounded-2xl px-3.5 py-2.5 text-xs font-bold border-[1.5px] inline-flex items-center gap-1.5 ${
                  listenOnly
                    ? 'bg-[#F4C66A] border-[#24231F] text-[#24231F]'
                    : 'bg-white border-[#24231F]/20 text-[#24231F]'
                }`}
              >
                <Headphones className="h-4 w-4" />
                {listenOnly ? 'Mode Dengar Aktif' : 'Listen-Only'}
              </button>

              <button
                onClick={handleToggleHand}
                className={`rounded-2xl px-3.5 py-2.5 text-xs font-bold border-[1.5px] inline-flex items-center gap-1.5 ${
                  handRaised
                    ? 'bg-[#F4C66A] border-[#24231F]'
                    : 'bg-white border-[#24231F]/20'
                }`}
              >
                <Hand className="h-4 w-4" />
                {handRaised ? 'Turunkan Tangan' : 'Angkat Tangan'}
              </button>

              {listenOnly && (
                <button
                  onClick={handleRequestSpeak}
                  className="rounded-2xl px-3.5 py-2.5 text-xs font-extrabold bg-[#F3C7C7] border-[1.5px] border-[#24231F]"
                >
                  {requestedSpeak ? 'Permintaan Terkirim ✓' : 'Minta Izin Bicara'}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 min-w-[150px]">
              <Volume2 className="h-4 w-4 text-[#264A3D]" />
              <input
                type="range"
                min={0}
                max={100}
                value={volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                aria-label="Volume suara room"
                className="w-24 accent-[#C96B45]"
              />
              <span className="text-xs font-bold w-8 text-right">{volume}%</span>
            </div>
          </div>
        </div>

        {/* Live Room Text Chat */}
        <div className="lg:col-span-4 temu-card p-4 flex flex-col h-[500px]">
          <div className="pb-3 border-b border-[#24231F]/10 flex items-center justify-between">
            <h3 className="text-sm font-extrabold">Obrolan Room</h3>
            <span className="text-[10px] font-bold text-[#5C574D]">Anti-spam aktif</span>
          </div>

          <div className="flex-1 overflow-y-auto py-3 space-y-2.5 pr-1">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-2xl px-3 py-2 text-xs ${
                  m.type === 'system'
                    ? 'bg-[#F4C66A]/35 text-[#24231F] font-semibold text-center'
                    : m.userId === user?.id
                    ? 'bg-[#264A3D] text-[#FFF7E8] ml-6'
                    : 'bg-[#FFF7E8] border border-[#24231F]/12 mr-6'
                }`}
              >
                {m.type !== 'system' && (
                  <div className="text-[10px] font-extrabold opacity-75 mb-0.5">{m.displayName}</div>
                )}
                <p className="leading-relaxed break-words">{m.text}</p>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {chatError && <p className="text-[11px] font-bold text-[#C96B45] mb-1.5">{chatError}</p>}

          <form onSubmit={handleSendChat} className="pt-2 border-t border-[#24231F]/10 flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Tulis pesan santai…"
              maxLength={400}
              className="flex-1 rounded-xl bg-white border-[1.5px] border-[#24231F]/20 px-3 py-2 text-xs focus:outline-none focus:border-[#C96B45]"
            />
            <button
              type="submit"
              className="temu-btn-primary rounded-xl px-3.5 py-2 flex items-center justify-center"
              aria-label="Kirim pesan"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
