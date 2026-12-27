import React, { useEffect, useState } from 'react';
import { Mic, Gamepad2, Camera, Users, ArrowRight, Calendar, Compass, RefreshCw, Coffee, ExternalLink, Heart, Plus, Trash2, Check } from 'lucide-react';
import { GAMES_CATALOG } from '../../shared/gamesCatalog';
import { useTemu } from '../context/TemuContext';
import { TemuAvatar } from '../components/Illustrations';
import { GameIllustration } from '../components/GameIllustrations';
import { Tilt3D } from '../components/Tilt3D';
import { formatLocalClock, getCurrentTimeVibe } from '../lib/timeVibe';
import { playSfx } from '../games/soundSynth';
import { SAWERIA_URL, formatRupiah } from '../components/SaweriaModal';

export function HomeDashboard() {
  const {
    user,
    rooms,
    setRoute,
    openVoiceRoom,
    openGame,
    communityUsers,
    friendIds,
    serverOnline,
    liveStats,
    setShowOnlineModal,
    setShowSaweriaModal,
    recentDonations,
    communityEvents,
    createCommunityEvent,
    toggleJoinCommunityEvent,
    deleteCommunityEvent,
  } = useTemu();

  const [now, setNow] = useState(() => new Date());
  const [quoteIdx, setQuoteIdx] = useState(() => Math.floor(Math.random() * 5));
  const [showCreateEvent, setShowCreateEvent] = useState(false);
  const [evTitle, setEvTitle] = useState('');
  const [evSchedule, setEvSchedule] = useState('');
  const [evTag, setEvTag] = useState('Komunitas');
  const [evError, setEvError] = useState<string | null>(null);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setEvError(null);
    const err = await createCommunityEvent({
      title: evTitle,
      schedule: evSchedule,
      tag: evTag,
      category: 'Komunitas Lokal',
    });
    if (err) setEvError(err);
    else {
      setEvTitle('');
      setEvSchedule('');
      setShowCreateEvent(false);
    }
  };

  // Keep real local clock & period accurate + auto-rotate Si Temu's quote every 6.5s
  useEffect(() => {
    const clockIv = setInterval(() => setNow(new Date()), 30_000);
    const quoteIv = setInterval(() => {
      setQuoteIdx((i) => i + 1);
    }, 6500);
    return () => {
      clearInterval(clockIv);
      clearInterval(quoteIv);
    };
  }, []);

  const vibe = getCurrentTimeVibe(now);
  const currentQuote = vibe.quotes[quoteIdx % vibe.quotes.length];

  const onlineFriends = communityUsers.filter((u) => friendIds.includes(u.id) && u.online);
  const featuredGames = GAMES_CATALOG.filter((g) => g.featured);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Warm Luxury 3D Greeting Banner with Cute Si Temu Mascot */}
      <section className="temu-card rounded-[1.75rem] sm:rounded-[2rem] p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-center">
        <div className="lg:col-span-7 space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#FFF7E8] border border-[#24231F]/10 pl-1.5 pr-3.5 py-1 text-[11px] font-semibold text-[#6A6357] max-w-full">
            <img
              src="/illustrations/temu-mascot.jpg"
              alt="Si Temu"
              className="h-5 w-5 rounded-full object-cover shrink-0"
            />
            <span className="truncate">Teman Jauh, Serasa Dekat · {user?.city ?? 'Nusantara'}</span>
          </div>
          <h1 className="text-[26px] sm:text-4xl font-extrabold tracking-tight leading-[1.15] text-[#24231F]">
            Halo, {user?.displayName ?? 'Teman TEMU'}.{' '}
            <span className="font-editorial italic font-normal text-[#C96B45]">{vibe.greetingQuestion}</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#6A6357] leading-relaxed max-w-xl">
            Ada {rooms.length} Voice Room yang lagi hangat, {GAMES_CATALOG.length} game 3D interaktif ber-backsound seru buat mabar, dan
            teman-teman dari seluruh Indonesia.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1.5">
            <button
              onClick={() => setRoute('rooms')}
              className="temu-btn-primary rounded-full px-5 sm:px-6 py-2.5 text-xs font-bold inline-flex items-center gap-2"
            >
              <Mic className="h-4 w-4" />
              Masuk Voice Room
            </button>
            <button
              onClick={() => setRoute('games')}
              className="temu-btn-secondary rounded-full px-5 sm:px-6 py-2.5 text-xs font-semibold inline-flex items-center gap-2"
            >
              <Gamepad2 className="h-4 w-4 text-[#264A3D]" />
              Lihat {GAMES_CATALOG.length} Games 3D
            </button>
            <button
              onClick={() => setRoute('photobooth')}
              className="temu-btn-forest rounded-full px-5 sm:px-6 py-2.5 text-xs font-bold inline-flex items-center gap-2"
            >
              <Camera className="h-4 w-4 text-[#F4C66A]" />
              📸 Photobooth
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <Tilt3D
            maxTilt={7}
            className="rounded-3xl bg-gradient-to-br from-[#FFFDF5] via-[#FFFBEF] to-[#FBF0CE] border-2 border-[#EBC97C] p-3.5 sm:p-4 flex items-center gap-3 sm:gap-4 shadow-[inset_0_2px_2px_rgba(255,255,255,0.95),0_6px_0_rgba(196,154,68,0.28),0_20px_38px_-16px_rgba(58,42,24,0.28)]"
          >
            <button
              type="button"
              onClick={() => {
                playSfx('pop', 0.7);
                setQuoteIdx((i) => i + 1);
              }}
              title="Klik Si Temu untuk ganti sapaan!"
              className="shrink-0 focus:outline-none group"
            >
              <img
                src="/illustrations/temu-mascot.jpg"
                alt="Si Temu maskot lucu TEMU"
                loading="lazy"
                decoding="async"
                className="w-20 h-20 sm:w-28 sm:h-28 rounded-2xl mix-blend-multiply animate-float-slow group-hover:scale-105 transition"
              />
            </button>
            <div className="space-y-1.5 sm:space-y-2 flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <span className="inline-block rounded-full bg-[#D9962B] text-[#FFFDF9] px-2.5 py-0.5 text-[10px] font-extrabold whitespace-nowrap">
                  {vibe.badge} · {formatLocalClock(now)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playSfx('pop', 0.65);
                    setQuoteIdx((i) => i + 1);
                  }}
                  className="text-[#6A6357] hover:text-[#C96B45] p-1 rounded-full transition shrink-0"
                  title="Ganti kata Si Temu"
                  aria-label="Ganti kata Si Temu"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
              <p
                key={currentQuote.text}
                className="text-xs font-bold text-[#24231F] leading-snug transition-opacity duration-300"
              >
                “{currentQuote.text}”
              </p>
              <button
                onClick={() => openGame(currentQuote.gameId)}
                className="text-[11px] font-extrabold text-[#C96B45] hover:underline"
              >
                {currentQuote.ctaLabel}
              </button>
            </div>
          </Tilt3D>
        </div>
      </section>

      {/* Live Online Status Strip (Clickable to view online users) */}
      <div className="rounded-2xl bg-[#FFFDF9] border border-[#24231F]/8 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <button
          type="button"
          onClick={() => setShowOnlineModal(true)}
          className="flex flex-wrap items-center gap-2 text-[#6A6357] hover:text-[#24231F] transition text-left"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              serverOnline ? 'bg-[#2E7D5B] animate-pulse' : 'bg-[#C96B45]'
            }`}
          />
          <span>
            <strong className="text-[#264A3D] underline decoration-[#264A3D]/30 underline-offset-2">
              {serverOnline ? Math.max(1, liveStats.onlineCount).toLocaleString('id-ID') : 0} orang online
            </strong>
            {' · '}
            <strong className="text-[#24231F]">{liveStats.inRoomsCount} di Voice Room</strong>
            {' · '}
            <strong className="text-[#C96B45]">{liveStats.playingCount} sedang main</strong>
          </span>
        </button>
        <button onClick={() => setRoute('friends')} className="font-semibold text-[#264A3D] hover:text-[#C96B45]">
          Cari &amp; Tambah Teman →
        </button>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        <div className="lg:col-span-8 space-y-6">
          {/* Live Voice Rooms */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Voice Rooms Sedang Hangat</h2>
              <button
                onClick={() => setRoute('rooms')}
                className="text-xs font-semibold text-[#264A3D] hover:text-[#C96B45] inline-flex items-center gap-1"
              >
                Semua room <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {rooms.length === 0 ? (
              <div className="temu-card p-6 text-center space-y-2">
                <p className="text-sm font-bold text-[#24231F]">Belum ada Voice Room yang sedang buka.</p>
                <p className="text-xs text-[#6A6357]">
                  Buat room pertamamu sekarang dan bagikan link invite ke teman-temanmu!
                </p>
                <button
                  onClick={() => setRoute('rooms')}
                  className="mt-1 temu-btn-primary rounded-full px-5 py-2 text-xs font-bold"
                >
                  Buat Voice Room
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {rooms.slice(0, 4).map((room) => (
                  <div key={room.id} className="temu-card temu-card-interactive p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[#C96B45]">{room.category}</span>
                        <span className="font-semibold text-[#264A3D]">
                          {room.participants.length}/{room.capacity} orang
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-bold leading-snug">{room.name}</h3>
                      <p className="mt-1 text-xs text-[#6A6357] line-clamp-2">{room.description}</p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-[#24231F]/6 flex items-center justify-between">
                      <div className="flex -space-x-2">
                        {room.participants.slice(0, 4).map((p) => (
                          <TemuAvatar
                            key={p.userId}
                            seed={p.avatarSeed}
                            color={p.avatarColor}
                            name={p.displayName}
                            size={28}
                            speaking={p.isSpeaking}
                          />
                        ))}
                      </div>
                      <button
                        onClick={() => openVoiceRoom(room)}
                        className="rounded-full bg-[#FFF7E8] hover:bg-[#264A3D] hover:text-[#FFFDF9] border border-[#24231F]/10 px-3.5 py-1.5 text-xs font-semibold transition"
                      >
                        Gabung
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Play Featured Games WITH 3D Tilt Cards */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Main Cepat — Game Populer</h2>
              <button
                onClick={() => setRoute('games')}
                className="text-xs font-semibold text-[#C96B45] hover:underline inline-flex items-center gap-1"
              >
                Lihat semua {GAMES_CATALOG.length} game <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {featuredGames.slice(0, 6).map((game) => (
                <Tilt3D
                  key={game.id}
                  maxTilt={9}
                  onClick={() => openGame(game.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && openGame(game.id)}
                  className="group temu-card p-3.5 text-left flex flex-col justify-between cursor-pointer hover:border-[#C96B45]/50"
                >
                  <div>
                    <GameIllustration gameId={game.id} accent={game.accent} />
                    <h3 className="mt-3 text-sm font-bold group-hover:text-[#C96B45] transition">{game.title}</h3>
                    <p className="mt-0.5 text-[11px] text-[#6A6357] line-clamp-2">{game.tagline}</p>
                  </div>
                  <span className="mt-2.5 text-[11px] font-semibold text-[#264A3D]">Mainkan 3D →</span>
                </Tilt3D>
              ))}
            </div>
          </div>
        </div>

        {/* Right Sidebar */}
        <div className="lg:col-span-4 space-y-5">
          {/* Saweria Support & Live Supporters Card */}
          <div className="rounded-[1.75rem] bg-[#FFFBEF] border-2 border-[#F2DC9B] p-5 space-y-3.5 shadow-[0_12px_28px_-18px_rgba(58,42,24,0.16)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#D9962B] text-[#FFFDF9] px-2.5 py-0.5 text-[10px] font-extrabold">
                  <Coffee className="h-3 w-3" /> SAWERIA
                </span>
                <h3 className="mt-1.5 text-sm font-extrabold text-[#24231F]">Dukung TEMU Tetap Gratis!</h3>
                <p className="text-[11px] text-[#6A6357] mt-0.5 leading-relaxed">
                  Traktir kopi lewat Saweria (QRIS, GoPay, OVO, DANA) biar server voice &amp; game makin ngebut.
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <a
                href={SAWERIA_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => playSfx('open', 0.75)}
                className="flex-1 temu-btn-primary rounded-full py-2 text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
              >
                <Coffee className="h-3.5 w-3.5" /> Traktir Saweria
                <ExternalLink className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={() => setShowSaweriaModal(true)}
                className="temu-btn-secondary rounded-full px-3.5 py-2 text-xs font-bold"
              >
                QR Code
              </button>
            </div>

            {recentDonations.length > 0 && (
              <div className="pt-2.5 border-t border-[#24231F]/10 space-y-1.5">
                <div className="text-[11px] font-extrabold text-[#264A3D] flex items-center gap-1">
                  <Heart className="h-3 w-3 text-[#C96B45]" /> Supporter Terbaru
                </div>
                {recentDonations.slice(0, 3).map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl bg-[#FFFDF9] border border-[#24231F]/8 px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#24231F] truncate">{d.donatorName}</span>
                      <span className="font-extrabold text-[#C96B45] shrink-0">{formatRupiah(d.amount)}</span>
                    </div>
                    {d.message && <p className="text-[10px] text-[#6A6357] truncate">“{d.message}”</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="temu-card p-5">
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Users className="h-4 w-4 text-[#C96B45]" /> Teman Online ({onlineFriends.length})
              </h3>
              <button onClick={() => setRoute('friends')} className="text-xs font-semibold text-[#264A3D]">
                Kelola
              </button>
            </div>
            {onlineFriends.length === 0 ? (
              <div className="text-xs text-[#6A6357] py-3">
                Belum ada teman online.{' '}
                <button onClick={() => setRoute('explore')} className="font-semibold text-[#C96B45] underline">
                  Cari teman di Explore
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {onlineFriends.map((f) => (
                  <div key={f.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative">
                        <TemuAvatar seed={f.avatarSeed} color={f.avatarColor} name={f.displayName} size={36} />
                        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#264A3D] ring-2 ring-[#FFFDF9]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{f.displayName}</div>
                        <div className="text-[11px] text-[#6A6357] truncate">{f.city}</div>
                      </div>
                    </div>
                    <button
                      onClick={() => setRoute('friends')}
                      className="rounded-full bg-[#FFF7E8] border border-[#24231F]/10 px-3 py-1 text-[11px] font-semibold hover:bg-[#F4C66A]/50 transition"
                    >
                      Chat
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="temu-card p-5">
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#264A3D]" /> Event Komunitas ({communityEvents.length})
              </h3>
              {user && (
                <button
                  type="button"
                  onClick={() => setShowCreateEvent((v) => !v)}
                  className="text-xs font-bold text-[#C96B45] hover:underline inline-flex items-center gap-0.5"
                >
                  <Plus className="h-3.5 w-3.5" /> {showCreateEvent ? 'Tutup' : 'Buat Event'}
                </button>
              )}
            </div>

            {showCreateEvent && (
              <form onSubmit={handleCreateEvent} className="mb-3.5 rounded-2xl bg-[#FFF7E8] border border-[#24231F]/10 p-3 space-y-2">
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={90}
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="Nama event (cth. Mabar Impostor Malam Minggu)"
                  className="w-full rounded-xl bg-white border border-[#24231F]/15 px-3 py-1.5 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={evSchedule}
                    onChange={(e) => setEvSchedule(e.target.value)}
                    placeholder="Jadwal (cth. Sabtu, 20:00 WIB)"
                    className="rounded-xl bg-white border border-[#24231F]/15 px-3 py-1.5 text-xs"
                  />
                  <select
                    value={evTag}
                    onChange={(e) => setEvTag(e.target.value)}
                    aria-label="Jenis event"
                    className="rounded-xl bg-white border border-[#24231F]/15 px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="Komunitas">Komunitas</option>
                    <option value="Turnamen">Turnamen</option>
                    <option value="Voice Hangout">Voice Hangout</option>
                    <option value="Mabar">Mabar</option>
                  </select>
                </div>
                {evError && <p className="text-[11px] font-bold text-[#C96B45]">{evError}</p>}
                <button type="submit" className="w-full temu-btn-primary rounded-full py-1.5 text-xs font-extrabold">
                  Publikasikan Event Live
                </button>
              </form>
            )}

            {communityEvents.length === 0 ? (
              <div className="rounded-2xl bg-[#FFF7E8]/70 border border-[#24231F]/6 px-4 py-5 text-center text-xs text-[#6A6357]">
                Belum ada event komunitas saat ini.
              </div>
            ) : (
              <div className="space-y-3">
                {communityEvents.map((ev) => {
                  const joined = Boolean(user && ev.participantIds.includes(user.id));
                  const isHost = Boolean(user && ev.hostId === user.id);
                  return (
                    <div key={ev.id} className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/6 p-3.5">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-[#C96B45]">
                        <span>{ev.tag}</span>
                        <span>{ev.schedule}</span>
                      </div>
                      <div className="mt-1 text-xs font-bold text-[#24231F]">{ev.title}</div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#6A6357]">
                          {ev.participantIds.length} bergabung · {ev.host}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void toggleJoinCommunityEvent(ev.id)}
                            className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold inline-flex items-center gap-1 transition ${
                              joined
                                ? 'bg-[#E9F2EC] text-[#264A3D]'
                                : 'bg-[#264A3D] text-[#FFFDF9] hover:bg-[#1E3B30]'
                            }`}
                          >
                            {joined ? (
                              <>
                                <Check className="h-3 w-3" /> Ikut
                              </>
                            ) : (
                              'Gabung'
                            )}
                          </button>
                          {isHost && (
                            <button
                              type="button"
                              onClick={() => void deleteCommunityEvent(ev.id)}
                              title="Hapus event"
                              className="p-1 rounded-full text-[#C96B45] hover:bg-[#FCEEEF]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <button
              onClick={() => setRoute('explore')}
              className="mt-4 w-full temu-btn-secondary rounded-full py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Compass className="h-3.5 w-3.5" /> Jelajahi Komunitas
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
