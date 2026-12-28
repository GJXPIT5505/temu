import React, { useState } from 'react';
import {
  Mic,
  Gamepad2,
  Camera,
  Users,
  ArrowRight,
  Calendar,
  Coffee,
  ExternalLink,
  Plus,
  Trash2,
  Check,
  Sparkles,
  Heart,
} from 'lucide-react';
import { GAMES_CATALOG } from '../../shared/gamesCatalog';
import { useTemu } from '../context/TemuContext';
import { TemuAvatar } from '../components/Illustrations';
import { GameIllustration } from '../components/GameIllustrations';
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

  const onlineFriends = communityUsers.filter((u) => friendIds.includes(u.id) && u.online);
  const quickGames = GAMES_CATALOG.filter((g) => g.featured).slice(0, 4);

  return (
    <div className="space-y-8 sm:space-y-10 max-w-5xl mx-auto">
      {/* 1. CLEAN, CRYSTAL-CLEAR WELCOME HEADER (Instant clarity for new users!) */}
      <section className="text-center space-y-3 pt-2 sm:pt-4">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#FFFDF9] border border-[#24231F]/10 px-3.5 py-1 text-[11px] font-semibold text-[#6A6357] shadow-xs">
          <span
            className={`h-2 w-2 rounded-full ${
              serverOnline ? 'bg-[#2E7D5B] animate-pulse' : 'bg-[#C96B45]'
            }`}
          />
          <button
            type="button"
            onClick={() => setShowOnlineModal(true)}
            className="hover:text-[#24231F] transition"
          >
            {serverOnline
              ? `${Math.max(1, liveStats.onlineCount).toLocaleString('id-ID')} teman sedang online`
              : 'TemuKuy Nusantara'}
          </button>
          <span className="text-[#24231F]/20">·</span>
          <span>100% Gratis di Browser</span>
        </div>

        <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.14] text-[#24231F]">
          Halo{user?.displayName ? `, ${user.displayName}` : ''}!{' '}
          <span className="font-editorial italic font-normal text-[#C96B45]">Mau seru-seruan apa?</span>
        </h1>

        <p className="mx-auto max-w-xl text-sm sm:text-[15px] text-[#6A6357] leading-relaxed">
          <strong className="text-[#24231F]">TemuKuy</strong> adalah ruang nongkrong online untuk{' '}
          <strong className="text-[#24231F]">foto Photobooth bareng</strong>,{' '}
          <strong className="text-[#24231F]">main {GAMES_CATALOG.length} game mabar</strong>, dan{' '}
          <strong className="text-[#24231F]">ngobrol di Voice Room</strong> bersama pasangan, bestie, atau teman baru dari mana saja.
        </p>
      </section>

      {/* 2. THREE CLEAN, AIRY PRIMARY ACTIVITY CARDS (Simple, visual, instant understanding!) */}
      <section aria-label="Pilih aktivitas utama" className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: Online Photobooth */}
        <div
          onClick={() => {
            playSfx('pop', 0.65);
            setRoute('photobooth');
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setRoute('photobooth')}
          className="group rounded-[1.85rem] bg-[#FFFDF9] border border-[#24231F]/10 overflow-hidden shadow-[0_14px_34px_-18px_rgba(36,35,31,0.18)] hover:shadow-[0_22px_42px_-16px_rgba(217,75,122,0.28)] hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between"
        >
          <div
            style={{
              backgroundImage: 'radial-gradient(rgba(217,75,122,0.16) 1.5px, transparent 1.5px)',
              backgroundSize: '15px 15px',
            }}
            className="relative h-44 bg-[#FDF2F8] flex items-center justify-center p-4 overflow-hidden"
          >
            <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#9D174D] shadow-xs">
              <Sparkles className="h-3 w-3" /> Favorit Baru
            </span>
            <div className="flex items-center gap-3">
              <div className="-rotate-6 w-16 rounded-lg bg-white border border-[#F472B6]/40 p-1.5 shadow-md space-y-1 group-hover:-rotate-3 transition-transform">
                {['🥰', '✌️', '🫶'].map((em, i) => (
                  <div key={i} className="aspect-[4/3] rounded-xs bg-[#FCE7F3] flex items-center justify-center text-xs">
                    {em}
                  </div>
                ))}
              </div>
              <div className="rotate-6 w-16 rounded-lg bg-[#1E1D1B] border border-[#F4C66A] p-1.5 shadow-md space-y-1 group-hover:rotate-3 transition-transform">
                {['😎', '💖', '✨'].map((em, i) => (
                  <div key={i} className="aspect-[4/3] rounded-xs bg-[#FFF7E8] flex items-center justify-center text-xs">
                    {em}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#D94B7A]">Solo · Couple · Group</div>
              <h2 className="text-lg font-extrabold text-[#24231F]">Online Photobooth</h2>
              <p className="text-xs text-[#6A6357] leading-relaxed">
                Foto strip bareng meski beda kota! Pakai AI background, filter wajah lucu, lirik lagu, &amp; 40+ stiker 3D gratis.
              </p>
            </div>
            <div className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#C96B45] to-[#D94B7A] text-white py-2.5 px-4 text-xs font-extrabold shadow-sm group-hover:brightness-105 transition">
              <Camera className="h-3.5 w-3.5" />
              Buka Photobooth
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </div>
        </div>

        {/* Card 2: 30+ Game Mabar */}
        <div
          onClick={() => {
            playSfx('pop', 0.65);
            setRoute('games');
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setRoute('games')}
          className="group rounded-[1.85rem] bg-[#FFFDF9] border border-[#24231F]/10 overflow-hidden shadow-[0_14px_34px_-18px_rgba(36,35,31,0.18)] hover:shadow-[0_22px_42px_-16px_rgba(201,107,69,0.28)] hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between"
        >
          <div
            style={{
              backgroundImage: 'radial-gradient(rgba(217,150,43,0.18) 1.5px, transparent 1.5px)',
              backgroundSize: '15px 15px',
            }}
            className="relative h-44 bg-[#FEF9E7] flex items-center justify-center p-4 overflow-hidden"
          >
            <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#B45309] shadow-xs">
              {GAMES_CATALOG.length} Game Gratis
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { em: '⚽', label: 'Bola 3D', bg: 'bg-[#DCFCE7]' },
                { em: '🃏', label: 'Kartu SATU', bg: 'bg-[#DBEAFE]' },
                { em: '♟️', label: 'Catur 3D', bg: 'bg-[#FEF3C7]' },
                { em: '🕵️', label: 'Impostor', bg: 'bg-[#FCE7F3]' },
              ].map((it) => (
                <div
                  key={it.label}
                  className={`${it.bg} rounded-xl border border-white px-3 py-2 flex items-center gap-1.5 shadow-sm group-hover:scale-105 transition-transform`}
                >
                  <span className="text-base">{it.em}</span>
                  <span className="text-[10.5px] font-extrabold text-[#24231F]">{it.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C96B45]">Main Sendiri / Bareng</div>
              <h2 className="text-lg font-extrabold text-[#24231F]">Game Mabar 3D</h2>
              <p className="text-xs text-[#6A6357] leading-relaxed">
                Buat room mabar lalu kirim link ke teman! Ada Bola Kampung 3D, Kartu SATU, Bilyar, Catur, Tebak Gambar &amp; lainnya.
              </p>
            </div>
            <div className="inline-flex items-center justify-center gap-2 rounded-full bg-[#24231F] text-[#FFFDF9] py-2.5 px-4 text-xs font-extrabold shadow-sm group-hover:bg-[#383630] transition">
              <Gamepad2 className="h-3.5 w-3.5 text-[#F4C66A]" />
              Pilih Game
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </div>
        </div>

        {/* Card 3: Voice Hangout Rooms */}
        <div
          onClick={() => {
            playSfx('pop', 0.65);
            setRoute('rooms');
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setRoute('rooms')}
          className="group rounded-[1.85rem] bg-[#FFFDF9] border border-[#24231F]/10 overflow-hidden shadow-[0_14px_34px_-18px_rgba(36,35,31,0.18)] hover:shadow-[0_22px_42px_-16px_rgba(38,74,61,0.28)] hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between"
        >
          <div
            style={{
              backgroundImage: 'radial-gradient(rgba(38,74,61,0.15) 1.5px, transparent 1.5px)',
              backgroundSize: '15px 15px',
            }}
            className="relative h-44 bg-[#ECF5F0] flex flex-col items-center justify-center p-4 gap-2.5 overflow-hidden"
          >
            <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#264A3D] shadow-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2E7D5B] animate-pulse" />
              {rooms.length > 0 ? `${rooms.length} Room Aktif` : 'Siap Buat Room'}
            </span>
            <div className="h-14 w-14 rounded-2xl bg-[#264A3D] text-[#F4C66A] flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
              <Mic className="h-7 w-7" />
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[10.5px] font-bold text-[#264A3D] shadow-xs">
              <span>Angkringan</span>
              <span>·</span>
              <span>Mabar</span>
              <span>·</span>
              <span>Private Room</span>
            </div>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#264A3D]">Open Mic · Listen Only</div>
              <h2 className="text-lg font-extrabold text-[#24231F]">Voice Room Santai</h2>
              <p className="text-xs text-[#6A6357] leading-relaxed">
                Ngobrol langsung sambil main game atau foto bareng. Mic tetap aman — bisa dengar dulu atau ngobrol di private room.
              </p>
            </div>
            <div className="inline-flex items-center justify-center gap-2 rounded-full bg-[#264A3D] text-[#FFFDF9] py-2.5 px-4 text-xs font-extrabold shadow-sm group-hover:bg-[#1D3A2F] transition">
              <Mic className="h-3.5 w-3.5 text-[#F4C66A]" />
              Masuk Voice Room
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </div>
        </div>
      </section>

      {/* 3. ACTIVE VOICE ROOMS (Only appears prominently if rooms are actually live!) */}
      {rooms.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-extrabold text-[#24231F]">Voice Room Sedang Ramai</h2>
            <button
              onClick={() => setRoute('rooms')}
              className="text-xs font-bold text-[#264A3D] hover:text-[#C96B45] inline-flex items-center gap-1"
            >
              Semua room <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {rooms.slice(0, 2).map((room) => (
              <div
                key={room.id}
                className="rounded-3xl bg-[#FFFDF9] border border-[#24231F]/10 p-4 flex items-center justify-between gap-3 shadow-xs hover:border-[#264A3D]/35 transition"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-[10.5px] font-bold">
                    <span className="text-[#C96B45]">{room.category}</span>
                    <span className="text-[#264A3D]">
                      · {room.participants.length}/{room.capacity} orang
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-[#24231F] truncate">{room.name}</h3>
                  <div className="flex -space-x-1.5 pt-0.5">
                    {room.participants.slice(0, 4).map((p) => (
                      <TemuAvatar
                        key={p.userId}
                        seed={p.avatarSeed}
                        color={p.avatarColor}
                        name={p.displayName}
                        size={24}
                        speaking={p.isSpeaking}
                      />
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => openVoiceRoom(room)}
                  className="shrink-0 rounded-full bg-[#FFF7E8] hover:bg-[#264A3D] hover:text-white border border-[#24231F]/12 px-4 py-2 text-xs font-extrabold transition"
                >
                  Gabung
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. QUICK GAME PICKS (Clean 4-item row instead of dense 6-card wall) */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-extrabold text-[#24231F]">Populer Minggu Ini</h2>
          <button
            onClick={() => setRoute('games')}
            className="text-xs font-bold text-[#C96B45] hover:underline inline-flex items-center gap-1"
          >
            Semua {GAMES_CATALOG.length} game <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {quickGames.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => openGame(game.id)}
              className="group rounded-3xl bg-[#FFFDF9] border border-[#24231F]/10 p-3 text-left hover:border-[#C96B45]/45 hover:-translate-y-0.5 transition shadow-xs"
            >
              <GameIllustration gameId={game.id} accent={game.accent} compact />
              <div className="mt-2.5 text-xs sm:text-sm font-extrabold text-[#24231F] group-hover:text-[#C96B45] truncate transition">
                {game.title}
              </div>
              <div className="text-[10.5px] text-[#6A6357] truncate">{game.durationLabel}</div>
            </button>
          ))}
        </div>
      </section>

      {/* 5. CALM BOTTOM STRIP: Friends Online + Real-Time Community Events + Compact Saweria Support */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-[#24231F]/8">
        {/* Friends Online */}
        <div className="rounded-3xl bg-[#FFFDF9] border border-[#24231F]/8 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-[#24231F] inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-[#C96B45]" /> Teman Online ({onlineFriends.length})
            </h3>
            <button onClick={() => setRoute('friends')} className="text-[11px] font-bold text-[#264A3D] hover:underline">
              Cari Teman
            </button>
          </div>
          {onlineFriends.length === 0 ? (
            <p className="text-[11.5px] text-[#6A6357] leading-relaxed">
              Belum ada teman yang online.{' '}
              <button onClick={() => setRoute('explore')} className="font-bold text-[#C96B45] underline">
                Kenalan di Explore
              </button>
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {onlineFriends.slice(0, 4).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setRoute('friends')}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF7E8] border border-[#24231F]/10 pl-1 pr-2.5 py-1 text-[11px] font-bold hover:bg-[#F5E9D6]"
                >
                  <TemuAvatar seed={f.avatarSeed} color={f.avatarColor} name={f.displayName} size={22} />
                  <span className="max-w-[90px] truncate">{f.displayName}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Real-Time Community Events */}
        <div className="rounded-3xl bg-[#FFFDF9] border border-[#24231F]/8 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-[#24231F] inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#264A3D]" /> Event Komunitas ({communityEvents.length})
            </h3>
            {user && (
              <button
                type="button"
                onClick={() => setShowCreateEvent((v) => !v)}
                className="text-[11px] font-bold text-[#C96B45] hover:underline inline-flex items-center gap-0.5"
              >
                <Plus className="h-3 w-3" /> {showCreateEvent ? 'Tutup' : 'Buat'}
              </button>
            )}
          </div>

          {showCreateEvent && (
            <form onSubmit={handleCreateEvent} className="rounded-2xl bg-[#FFF7E8] p-2.5 space-y-2">
              <input
                type="text"
                required
                minLength={3}
                maxLength={90}
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="Nama event…"
                className="w-full rounded-xl bg-white border border-[#24231F]/12 px-2.5 py-1.5 text-xs"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={evSchedule}
                  onChange={(e) => setEvSchedule(e.target.value)}
                  placeholder="Sabtu, 20:00 WIB"
                  className="rounded-xl bg-white border border-[#24231F]/12 px-2.5 py-1.5 text-xs"
                />
                <select
                  value={evTag}
                  onChange={(e) => setEvTag(e.target.value)}
                  aria-label="Jenis event"
                  className="rounded-xl bg-white border border-[#24231F]/12 px-2 py-1.5 text-xs font-semibold"
                >
                  <option value="Komunitas">Komunitas</option>
                  <option value="Turnamen">Turnamen</option>
                  <option value="Voice Hangout">Voice</option>
                  <option value="Mabar">Mabar</option>
                </select>
              </div>
              {evError && <p className="text-[10.5px] font-bold text-[#C96B45]">{evError}</p>}
              <button type="submit" className="w-full temu-btn-primary rounded-full py-1.5 text-xs font-extrabold">
                Publikasikan
              </button>
            </form>
          )}

          {communityEvents.length === 0 ? (
            <p className="text-[11.5px] text-[#6A6357]">Belum ada event aktif saat ini.</p>
          ) : (
            <div className="space-y-2">
              {communityEvents.slice(0, 2).map((ev) => {
                const joined = Boolean(user && ev.participantIds.includes(user.id));
                const isHost = Boolean(user && ev.hostId === user.id);
                return (
                  <div key={ev.id} className="rounded-2xl bg-[#FFF7E8] px-3 py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-bold text-[#24231F] truncate">{ev.title}</div>
                      <div className="text-[10px] text-[#6A6357] truncate">
                        {ev.schedule} · {ev.participantIds.length} ikut
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void toggleJoinCommunityEvent(ev.id)}
                        className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold inline-flex items-center gap-0.5 ${
                          joined ? 'bg-[#E9F2EC] text-[#264A3D]' : 'bg-[#264A3D] text-white'
                        }`}
                      >
                        {joined ? <Check className="h-3 w-3" /> : 'Ikut'}
                      </button>
                      {isHost && (
                        <button
                          type="button"
                          onClick={() => void deleteCommunityEvent(ev.id)}
                          className="p-1 text-[#C96B45]"
                          title="Hapus event"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Compact Saweria Support */}
        <div className="rounded-3xl bg-[#FFFDF9] border border-[#24231F]/8 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-xs font-extrabold text-[#24231F] inline-flex items-center gap-1.5">
              <Coffee className="h-3.5 w-3.5 text-[#D9962B]" /> Dukung TemuKuy Gratis
            </h3>
            <p className="text-[11.5px] text-[#6A6357] leading-relaxed">
              Traktir kopi via Saweria agar server voice, game 3D &amp; photobooth tetap bebas iklan.
            </p>
            {recentDonations[0] && (
              <p className="text-[10.5px] font-semibold text-[#264A3D] inline-flex items-center gap-1 pt-0.5">
                <Heart className="h-3 w-3 text-[#C96B45]" /> Terbaru: {recentDonations[0].donatorName} ({formatRupiah(recentDonations[0].amount)})
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <a
              href={SAWERIA_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => playSfx('open', 0.75)}
              className="flex-1 rounded-full bg-[#FDF4DC] hover:bg-[#F4C66A] border border-[#E5B85C] py-1.5 text-[11px] font-extrabold text-[#24231F] inline-flex items-center justify-center gap-1 transition"
            >
              Traktir Saweria <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              onClick={() => setShowSaweriaModal(true)}
              className="rounded-full bg-[#FFF7E8] border border-[#24231F]/12 px-3 py-1.5 text-[11px] font-bold text-[#6A6357]"
            >
              QR
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
