import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Camera,
  Gamepad2,
  Mic,
  Calendar,
  MapPin,
  ShieldCheck,
  Users,
  Play,
  Clock,
  Sparkles,
  ChevronDown,
  Headphones,
  Coffee,
} from 'lucide-react';
import { GAMES_CATALOG } from '../../shared/gamesCatalog';
import { TESTIMONIALS } from '../../shared/seedData';
import type { GameId } from '../../shared/types';
import { useTemu } from '../context/TemuContext';
import { HeroNusantaraIllustration, TemuAvatar, TemuLogo, VoiceWaveAnimation } from '../components/Illustrations';
import { GameIllustration } from '../components/GameIllustrations';
import { Tilt3D } from '../components/Tilt3D';
import { formatCompactCount } from '../components/OnlineUsersModal';
import { playSfx } from '../games/soundSynth';
import { formatLocalClock, getCurrentTimeVibe } from '../lib/timeVibe';

type VibeKey = 'ngakak' | 'chill' | 'mabar' | 'produktif';

const VIBE_OPTIONS: {
  id: VibeKey;
  label: string;
  chipBg: string;
  mascotQuote: string;
  gameIds: GameId[];
  roomHint: string;
}[] = [
  {
    id: 'ngakak',
    label: 'Pengen Ngakak',
    chipBg: 'bg-[#FFF5EF] border-[#F0C8B5] text-[#C96B45]',
    mascotQuote: 'Gas main Impostor Nusantara atau Debat Receh biar satu tongkrongan ketawa bareng!',
    gameIds: ['impostor-nusantara', 'gambar-dan-tebak', 'debat-receh'],
    roomHint: 'Mabar Santuy',
  },
  {
    id: 'chill',
    label: 'Chill & Deep Talk',
    chipBg: 'bg-[#F2F8F4] border-[#BBD9C6] text-[#264A3D]',
    mascotQuote: 'Seduh wedang jahe dulu, yuk buka Angkringan Deep Talk atau Karaoke Senja santai.',
    gameIds: ['angkringan-deep-talk', 'karaoke-room', 'virtual-nongkrong'],
    roomHint: 'Angkringan Malam',
  },
  {
    id: 'mabar',
    label: 'Adu Refleks',
    chipBg: 'bg-[#FFFBEF] border-[#F2DC9B] text-[#B37819]',
    mascotQuote: 'Siapin jempolmu! Rebut skor tertinggi di Tangkap Cilok & Balap Kelereng Nusantara.',
    gameIds: ['tangkap-cilok', 'balap-kelereng', 'balap-becak'],
    roomHint: 'Mabar Santuy',
  },
  {
    id: 'produktif',
    label: 'Nugas & Trivia',
    chipBg: 'bg-[#FFF4F6] border-[#F1C5CE] text-[#C75D77]',
    mascotQuote: 'Nugas skripsi ditemenin Ruang Produktif Pomodoro, pas break langsung Quiz Nusantara!',
    gameIds: ['quiz-nusantara', 'tebak-daerah', 'memory-card'],
    roomHint: 'Ruang Produktif',
  },
];

const MARQUEE_ITEMS = [
  'Angkringan Tugu',
  'Impostor Nusantara',
  'Open Mic Santuy',
  'Tangkap Cilok',
  'Debat Bubur Diaduk',
  'Karaoke Senja',
  'Bestie LDR Lintas Pulau',
  'Gambar & Tebak Live',
  'Ruang Produktif Skripsi',
  'Balap Kelereng',
  'Bukan Aplikasi Dating',
  'Quiz Nusantara',
];

const FAQ_ITEMS = [
  {
    q: 'Apakah TEMU adalah aplikasi dating?',
    a: 'Bukan. TEMU dirancang murni sebagai tempat nongkrong virtual, voice hangout, dan social gaming untuk mencari teman, main bareng bestie, dan komunitas hobi di seluruh Indonesia — tanpa fitur swipe-to-date.',
  },
  {
    q: 'Apakah gratis dan bisa dimainkan di HP tanpa install?',
    a: 'Ya! TEMU langsung jalan ringan di browser HP Android, iPhone (Safari), tablet, maupun laptop/PC. Kamu juga bisa menambahkannya ke layar utama HP seperti aplikasi (PWA).',
  },
  {
    q: 'Apakah mikrofon otomatis menyala saat masuk Voice Room?',
    a: 'Tidak pernah. Demi keamanan dan kenyamanan, mikrofon selalu mati saat kamu masuk room. Kamu bisa pilih mode Listen-Only dulu atau klik aktifkan mic dengan izin browser secara eksplisit, dan percakapan tidak direkam secara default.',
  },
  {
    q: 'Game apa saja yang bisa dimainkan bareng teman?',
    a: 'Ada 30 game interaktif dalam 4 kategori — termasuk Impostor Nusantara, Gambar & Tebak, Tangkap Cilok, Balap Kelereng, Balap Becak, Quiz Nusantara, Tebak Kata, Sambung Kata, Debat Receh, Karaoke Room, hingga Angkringan Deep Talk.',
  },
];

export function LandingPage() {
  const { user, setRoute, setShowAuthModal, rooms, communityUsers, communityEvents, openVoiceRoom, openGame, setShowGuidelines, serverOnline, liveStats, setShowOnlineModal, setShowSaweriaModal } = useTemu();
  const [selectedVibe, setSelectedVibe] = useState<VibeKey>('ngakak');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [now, setNow] = useState(() => new Date());
  const [mascotTick, setMascotTick] = useState(0);

  useEffect(() => {
    const t1 = setInterval(() => setNow(new Date()), 30_000);
    const t2 = setInterval(() => setMascotTick((n) => n + 1), 6500);
    return () => {
      clearInterval(t1);
      clearInterval(t2);
    };
  }, []);

  const timeVibe = getCurrentTimeVibe(now);
  const liveTimeQuote = timeVibe.quotes[mascotTick % timeVibe.quotes.length];

  const featuredGames = GAMES_CATALOG.filter((g) => g.featured).slice(0, 6);
  const featuredRooms = rooms.slice(0, 4);
  const activeVibe = VIBE_OPTIONS.find((v) => v.id === selectedVibe) ?? VIBE_OPTIONS[0];
  const vibeGames = activeVibe.gameIds
    .map((id) => GAMES_CATALOG.find((g) => g.id === id))
    .filter((g): g is NonNullable<typeof g> => Boolean(g));
  const vibeRoom = rooms.find((r) => r.category === activeVibe.roomHint) ?? rooms[0];

  const handleEnter = () => {
    playSfx('open', 0.8);
    if (user) setRoute('home');
    else setShowAuthModal(true);
  };

  return (
    <div className="min-h-screen bg-transparent text-[#24231F] overflow-x-hidden pb-20 lg:pb-0">
      {/* Luxury 3D Frosted Glass Header */}
      <header className="sticky top-0 z-30 border-b border-[#D9B272]/30 temu-glass-3d">
        <div className="mx-auto max-w-6xl px-3 sm:px-8 h-14 sm:h-18 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 shrink-0">
            <TemuLogo />
            <button
              type="button"
              onClick={() => setShowSaweriaModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF4DC] hover:bg-[#F4C66A] border border-[#E5B85C] px-2.5 py-1 text-[11px] font-extrabold text-[#24231F] whitespace-nowrap shrink-0 transition"
              title="Dukung TEMU di Saweria"
            >
              <Coffee className="h-3.5 w-3.5 text-[#C96B45]" />
              <span className="hidden sm:inline">Saweria</span>
            </button>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-[13.5px] font-semibold text-[#6A6357]" aria-label="Navigasi landing page">
            <button
              type="button"
              onClick={() => setRoute('photobooth')}
              className="hover:text-[#24231F] transition inline-flex items-center gap-1"
            >
              Photobooth
            </button>
            <a href="#trending-games" className="hover:text-[#24231F] transition">
              Games
            </a>
            <a href="#featured-rooms" className="hover:text-[#24231F] transition">
              Voice Rooms
            </a>
            <a href="#faq" className="hover:text-[#24231F] transition">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            {serverOnline && (
              <button
                type="button"
                onClick={() => setShowOnlineModal(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F2EC] border border-[#264A3D]/12 px-3 py-1.5 text-[11px] font-bold text-[#264A3D] whitespace-nowrap shrink-0 cursor-pointer hover:brightness-95 transition"
                title={`Online: ${liveStats.onlineCount} · Di Voice Room: ${liveStats.inRoomsCount} · Sedang main: ${liveStats.playingCount}`}
              >
                <span className="h-2 w-2 rounded-full bg-[#2E7D5B] animate-pulse shrink-0" />
                <span>{formatCompactCount(Math.max(1, liveStats.onlineCount))} online</span>
              </button>
            )}
            <button
              onClick={() => {
                playSfx('click', 0.6);
                setRoute('rooms');
              }}
              className="hidden sm:inline-flex temu-btn-secondary rounded-full px-4 py-2 text-xs font-semibold"
            >
              Jelajahi Room
            </button>
            <button onClick={handleEnter} className="temu-btn-forest rounded-full px-5 py-2 text-xs font-bold">
              {user ? 'Buka Aplikasi' : 'Masuk ke TEMU'}
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* CLEAN, CALM, INSTANTLY-UNDERSTANDABLE HERO */}
        <section className="relative pt-10 pb-14 sm:pt-16 sm:pb-20 px-4 sm:px-8 overflow-hidden">
          <div className="mx-auto max-w-4xl text-center relative">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="inline-flex items-center gap-2 rounded-full bg-[#FFFDF9] border border-[#24231F]/10 px-4 py-1.5 text-xs font-semibold text-[#6A6357] shadow-xs"
            >
              <span className="h-2 w-2 rounded-full bg-[#2E7D5B] animate-pulse" />
              <span>Ruang nongkrong online gratis · Bukan aplikasi dating</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.06 }}
              className="mt-5 text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-[-0.036em] leading-[1.04] text-[#24231F]"
            >
              Teman Jauh,
              <br />
              <span className="font-editorial italic font-normal text-[#C96B45] tracking-normal text-[1.12em]">
                Serasa Dekat.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.12 }}
              className="mt-4 text-sm sm:text-lg text-[#6A6357] max-w-2xl mx-auto leading-relaxed"
            >
              Satu tempat simpel untuk <strong className="text-[#24231F]">foto Photobooth bareng</strong>,{' '}
              <strong className="text-[#24231F]">main {GAMES_CATALOG.length} game mabar</strong>, dan{' '}
              <strong className="text-[#24231F]">ngobrol di Voice Room</strong> bersama pasangan, bestie, atau teman baru — langsung dari browser tanpa install.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.18 }}
              className="mt-7 flex flex-wrap items-center justify-center gap-3"
            >
              <button
                onClick={handleEnter}
                className="temu-btn-primary rounded-full px-7 py-3.5 text-sm font-bold inline-flex items-center gap-2"
              >
                <span>{user ? 'Masuk ke Beranda' : 'Mulai Gratis Sekarang'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => {
                  playSfx('pop', 0.7);
                  setRoute('photobooth');
                }}
                className="temu-btn-secondary rounded-full px-6 py-3.5 text-sm font-semibold inline-flex items-center gap-2"
              >
                <Camera className="h-4 w-4 text-[#D94B7A]" />
                <span>Coba Photobooth</span>
              </button>
            </motion.div>

            {/* 3 Crystal-Clear Pillars (Explains the entire web app in 3 seconds!) */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.24 }}
              className="mt-9 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl mx-auto text-left"
            >
              <button
                type="button"
                onClick={() => setRoute('photobooth')}
                className="rounded-2xl bg-[#FFFDF9] border border-[#24231F]/10 p-4 hover:border-[#D94B7A]/45 hover:-translate-y-0.5 transition shadow-xs"
              >
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDF2F8] text-[#D94B7A] mb-2">
                  <Camera className="h-4.5 w-4.5" />
                </div>
                <div className="text-sm font-extrabold text-[#24231F]">Online Photobooth</div>
                <p className="mt-0.5 text-xs text-[#6A6357] leading-relaxed">
                  Foto strip bareng LDR/bestie, AI background &amp; 40+ stiker lucu.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setRoute('games')}
                className="rounded-2xl bg-[#FFFDF9] border border-[#24231F]/10 p-4 hover:border-[#C96B45]/45 hover:-translate-y-0.5 transition shadow-xs"
              >
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF9E7] text-[#C96B45] mb-2">
                  <Gamepad2 className="h-4.5 w-4.5" />
                </div>
                <div className="text-sm font-extrabold text-[#24231F]">{GAMES_CATALOG.length} Game Mabar</div>
                <p className="mt-0.5 text-xs text-[#6A6357] leading-relaxed">
                  Bola Kampung 3D, Kartu SATU, Impostor, Catur, Bilyar &amp; lainnya.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setRoute('rooms')}
                className="rounded-2xl bg-[#FFFDF9] border border-[#24231F]/10 p-4 hover:border-[#264A3D]/45 hover:-translate-y-0.5 transition shadow-xs"
              >
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#ECF5F0] text-[#264A3D] mb-2">
                  <Mic className="h-4.5 w-4.5" />
                </div>
                <div className="text-sm font-extrabold text-[#24231F]">Voice Hangout</div>
                <p className="mt-0.5 text-xs text-[#6A6357] leading-relaxed">
                  Ngobrol santai atau buka private room khusus tongkronganmu.
                </p>
              </button>
            </motion.div>
          </div>

          {/* Full-breath 3D Interactive Gouache Hero Stage */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.28 }}
            className="mt-10 sm:mt-14 mx-auto max-w-5xl"
          >
            <Tilt3D maxTilt={4} scale={1.008} glareOpacity={0.22} className="rounded-[2.2rem]">
              <HeroNusantaraIllustration />
            </Tilt3D>
          </motion.div>
        </section>

        {/* GEN-Z NUSANTARA VIBE MARQUEE TICKER */}
        <div className="border-y border-[#24231F]/8 bg-[#FFFDF9] py-3.5 overflow-hidden select-none" aria-hidden="true">
          <div className="temu-marquee gap-3">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, i) => (
              <span
                key={`${item}-${i}`}
                className="inline-flex items-center gap-2 rounded-full bg-[#FFF7E8] border border-[#24231F]/8 px-4 py-1.5 text-xs font-bold text-[#24231F] whitespace-nowrap"
              >
                <span className={`h-2 w-2 rounded-full ${i % 3 === 0 ? 'bg-[#C96B45]' : i % 3 === 1 ? 'bg-[#264A3D]' : 'bg-[#D9962B]'}`} />
                {item}
              </span>
            ))}
          </div>
        </div>

        {/* INTERACTIVE GEN-Z "BENTO-PLUS" VIBE CHECK PLAYGROUND */}
        <section id="vibe-check" aria-labelledby="vibe-heading" className="py-16 sm:py-24 px-4 sm:px-8">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#C96B45]">
                  {timeVibe.badge} · {formatLocalClock(now)}
                </span>
                <h2 id="vibe-heading" className="mt-1.5 text-3xl sm:text-4xl font-extrabold tracking-tight">
                  {timeVibe.shortPeriod} ini lagi pengen{' '}
                  <span className="font-editorial italic font-normal text-[#264A3D]">suasana gimana?</span>
                </h2>
              </div>

              {/* Interactive Mood Pills */}
              <div className="flex flex-wrap gap-2">
                {VIBE_OPTIONS.map((v) => {
                  const active = selectedVibe === v.id;
                  return (
                    <button
                      key={v.id}
                      onClick={() => {
                        playSfx('pop', 0.7);
                        setSelectedVibe(v.id);
                      }}
                      className={`rounded-full px-4 py-2 text-xs font-bold border-2 transition ${
                        active
                          ? 'bg-[#24231F] text-[#FFFDF9] border-[#24231F] scale-[1.03]'
                          : `${v.chipBg} hover:scale-[1.02]`
                      }`}
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Asymmetric Bento-Plus Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Mascot Card ("Si Temu") */}
              <div className="lg:col-span-4 rounded-[28px] bg-[#FFFBEF] border-2 border-[#F2DC9B] p-6 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-full bg-[#D9962B] text-[#FFFDF9] px-3 py-0.5 text-[10px] font-extrabold">
                    SI TEMU REKOMENDASI
                  </span>
                  <span className="text-[11px] font-bold text-[#6A6357]">{activeVibe.label}</span>
                </div>

                <div className="my-4 flex justify-center">
                  <img
                    src="/illustrations/temu-mascot.jpg"
                    alt="Si Temu maskot lentera rotan memakai headphone sambil memegang controller dan cangkir kopi"
                    loading="lazy"
                    decoding="async"
                    className="w-40 h-40 object-contain rounded-3xl mix-blend-multiply animate-float-slow"
                  />
                </div>

                <div className="rounded-2xl bg-[#FFFDF9] border border-[#24231F]/8 p-4">
                  <p className="text-xs font-bold text-[#24231F] leading-relaxed">
                    “{mascotTick % 2 === 0 ? activeVibe.mascotQuote : liveTimeQuote.text}”
                  </p>
                  {vibeRoom && (
                    <button
                      onClick={() => openVoiceRoom(vibeRoom)}
                      className="mt-3 w-full rounded-full bg-[#264A3D] hover:bg-[#1E3B30] text-[#FFFDF9] py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <Headphones className="h-3.5 w-3.5" /> Gabung {vibeRoom.category}
                    </button>
                  )}
                </div>
              </div>

              {/* Matching 3 Interactive Game Cards */}
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
                {vibeGames.map((game) => {
                  const frameCls =
                    game.accent === 'terracotta'
                      ? 'bg-[#FFF5EF] border-[#F0C8B5]'
                      : game.accent === 'forest'
                      ? 'bg-[#F2F8F4] border-[#BBD9C6]'
                      : game.accent === 'yellow'
                      ? 'bg-[#FFFBEF] border-[#F2DC9B]'
                      : 'bg-[#FFF4F6] border-[#F1C5CE]';
                  const btnCls =
                    game.accent === 'terracotta'
                      ? 'bg-[#C96B45]'
                      : game.accent === 'forest'
                      ? 'bg-[#264A3D]'
                      : game.accent === 'yellow'
                      ? 'bg-[#D9962B]'
                      : 'bg-[#C75D77]';
                  return (
                    <div
                      key={game.id}
                      onClick={() => {
                        playSfx('open', 0.85);
                        openGame(game.id);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === 'Enter' && openGame(game.id)}
                      className={`group rounded-[26px] border-2 p-3 flex flex-col justify-between cursor-pointer transition-all duration-300 hover:-translate-y-1.5 hover:shadow-lg ${frameCls}`}
                    >
                      <GameIllustration gameId={game.id} accent={game.accent} />
                      <div className="pt-3 pb-1 px-1">
                        <span className="text-[10px] font-bold text-[#6A6357]">{game.category}</span>
                        <h3 className="text-base font-extrabold text-[#24231F] mt-0.5">{game.title}</h3>
                        <p className="text-[11px] text-[#6A6357] mt-0.5 line-clamp-2">{game.tagline}</p>
                        <div className="mt-3 flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-[#6A6357]">{game.durationLabel}</span>
                          <span
                            className={`flex h-8 w-8 items-center justify-center rounded-full text-[#FFFDF9] group-hover:scale-110 transition ${btnCls}`}
                          >
                            <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Wide Bottom Bento Status Bar inside right column */}
                <div className="sm:col-span-3 rounded-[24px] bg-[#264A3D] bg-batik-forest text-[#FFFDF9] p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <VoiceWaveAnimation active color="#F4C66A" />
                    <div>
                      <div className="text-sm font-extrabold">Backsound Lo-Fi &amp; Efek Suara Studio di Setiap Game</div>
                      <div className="text-xs text-[#FFFDF9]/75">
                        Ringan di HP Android/iOS, suara tanpa delay, aman dengan kontrol privasi 13+.
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setRoute('games')}
                    className="rounded-full bg-[#F4C66A] hover:bg-[#FFFDF9] text-[#24231F] px-5 py-2 text-xs font-extrabold transition"
                  >
                    Lihat 30 Game →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* STORYTELLING VOICE HANGOUT BAND + FEATURED ROOMS */}
        <section id="featured-rooms" aria-labelledby="rooms-heading" className="py-18 sm:py-24 px-4 sm:px-8 border-t border-[#24231F]/6 bg-[#FFFDF9]/75">
          <div className="mx-auto max-w-6xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center mb-14">
              <div className="lg:col-span-6">
                <div className="relative rounded-[2rem] bg-[#FFF7E8] border border-[#24231F]/8 p-3 shadow-[0_22px_54px_-28px_rgba(58,42,24,0.2)]">
                  <img
                    src="/illustrations/voice-angkringan.jpg"
                    alt="Ilustrasi meja angkringan virtual dengan lampu rotan hangat, mikrofon retro, headphone, dan wedang jahe"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-auto rounded-[1.5rem] block mix-blend-multiply"
                  />
                </div>
              </div>

              <div className="lg:col-span-6 space-y-5">
                <span className="inline-block text-xs font-bold uppercase tracking-[0.14em] text-[#C96B45]">
                  Voice Rooms · Nongkrong Hangat
                </span>
                <h2 id="rooms-heading" className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.12]">
                  Suasana angkringan malam,{' '}
                  <span className="font-editorial italic font-normal text-[#264A3D]">tanpa perlu keluar rumah.</span>
                </h2>
                <p className="text-sm sm:text-base text-[#6A6357] leading-relaxed">
                  Pilih ruang yang pas dengan mood malam ini — dari <em>Angkringan Malam</em>, <em>Mabar Santuy</em>,{' '}
                  <em>Ruang Produktif</em>, sampai <em>Private Room</em> berkode khusus geng bestie-mu. Mikrofon selalu
                  mati saat masuk sampai kamu sendiri yang mengizinkan.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {['Kapasitas 4–20 orang', 'Privasi Mic Eksplisit', 'Mode Listen-Only', 'Host Moderation'].map(
                    (pill) => (
                      <span
                        key={pill}
                        className="rounded-full bg-[#FFF7E8] border border-[#24231F]/10 px-3.5 py-1.5 text-xs font-semibold text-[#24231F]"
                      >
                        {pill}
                      </span>
                    )
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h3 className="text-xl font-bold">Room yang Sedang Hangat</h3>
                <p className="text-xs text-[#6A6357] mt-0.5">Langsung gabung dengerin dulu atau ikut ngobrol.</p>
              </div>
              <button
                onClick={() => setRoute('rooms')}
                className="text-xs font-bold text-[#264A3D] hover:text-[#C96B45] inline-flex items-center gap-1 transition"
              >
                Lihat semua room <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {featuredRooms.map((room) => (
                <article key={room.id} className="temu-card temu-card-interactive p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#C96B45]">{room.category}</span>
                      <span className="inline-flex items-center gap-1.5 text-[#264A3D] font-bold">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#264A3D] animate-pulse" />
                        {room.participants.length}/{room.capacity}
                      </span>
                    </div>
                    <h4 className="mt-2.5 text-[15px] font-bold leading-snug text-[#24231F]">{room.name}</h4>
                    <p className="mt-1.5 text-xs text-[#6A6357] line-clamp-2 leading-relaxed">{room.description}</p>
                  </div>

                  <div className="mt-5 pt-3.5 border-t border-[#24231F]/6 flex items-center justify-between">
                    <div className="flex -space-x-2">
                      {room.participants.slice(0, 3).map((p) => (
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
                      className="rounded-full bg-[#FFF7E8] border border-[#24231F]/12 px-3.5 py-1.5 text-xs font-bold text-[#24231F] hover:bg-[#264A3D] hover:text-[#FFFDF9] transition"
                    >
                      Gabung
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* TRENDING GAMES IN ANGIE-STYLE PASTEL FRAMES */}
        <section id="trending-games" aria-labelledby="games-heading" className="py-18 sm:py-24 px-4 sm:px-8">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div className="max-w-xl">
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#264A3D]">
                  {GAMES_CATALOG.length} Game 3D Interaktif Nusantara
                </span>
                <h2 id="games-heading" className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight">
                  Main bareng yang{' '}
                  <span className="font-editorial italic font-normal text-[#C96B45]">bikin lupa waktu.</span>
                </h2>
              </div>
              <button
                onClick={() => setRoute('games')}
                className="temu-btn-secondary rounded-full px-5 py-2.5 text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-auto"
              >
                Buka semua {GAMES_CATALOG.length} game <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredGames.map((game) => {
                const frameCls =
                  game.accent === 'terracotta'
                    ? 'bg-gradient-to-b from-[#FFF9F4] to-[#FDECE2] border-[#EBBCA6] hover:border-[#C96B45]'
                    : game.accent === 'forest'
                    ? 'bg-gradient-to-b from-[#F6FCF8] to-[#E3F3E9] border-[#B4D6C1] hover:border-[#264A3D]'
                    : game.accent === 'yellow'
                    ? 'bg-gradient-to-b from-[#FFFEF6] to-[#FBF1D0] border-[#EDD28A] hover:border-[#D9A73D]'
                    : 'bg-gradient-to-b from-[#FFF9FA] to-[#FBE7EC] border-[#EDBDC8] hover:border-[#C75D77]';
                const btnCls =
                  game.accent === 'terracotta'
                    ? 'bg-[#C96B45]'
                    : game.accent === 'forest'
                    ? 'bg-[#264A3D]'
                    : game.accent === 'yellow'
                    ? 'bg-[#D9962B]'
                    : 'bg-[#C75D77]';
                return (
                  <Tilt3D
                    key={game.id}
                    maxTilt={8}
                    onClick={() => {
                      playSfx('open', 0.85);
                      openGame(game.id);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && openGame(game.id)}
                    className={`group rounded-[26px] border-2 p-3 flex flex-col justify-between cursor-pointer shadow-[inset_0_2px_1px_rgba(255,255,255,0.92),0_6px_0_rgba(58,42,24,0.1),0_20px_38px_-18px_rgba(58,42,24,0.26)] ${frameCls}`}
                  >
                    <div className="relative">
                      <GameIllustration gameId={game.id} accent={game.accent} />
                      <span
                        className={`absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold text-[#FFFDF9] shadow-xs ${btnCls}`}
                      >
                        {game.badge}
                      </span>
                    </div>

                    <div className="pt-3.5 pb-1 px-1.5">
                      <h3 className="text-lg font-extrabold text-[#24231F] group-hover:text-[#C96B45] transition">
                        {game.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#6A6357] line-clamp-1">{game.tagline}</p>

                      <div className="mt-3.5 flex items-center justify-between">
                        <div className="flex items-center gap-3 text-[11px] font-medium text-[#6A6357]">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" /> {game.durationLabel}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" /> {game.minPlayers}–{game.maxPlayers}
                          </span>
                        </div>
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-full text-[#FFFDF9] shadow-[0_4px_0_rgba(0,0,0,0.22),inset_0_1.5px_1px_rgba(255,255,255,0.4)] transition-transform group-hover:scale-110 ${btnCls}`}
                        >
                          <Play className="h-4 w-4 fill-current ml-0.5" />
                        </span>
                      </div>
                    </div>
                  </Tilt3D>
                );
              })}
            </div>
          </div>
        </section>

        {/* TEMUKAN TEMAN — POLAROID SCRAPBOOK BAND */}
        <section id="temukan-teman" aria-labelledby="teman-heading" className="py-16 sm:py-24 px-4 sm:px-8">
          <div className="mx-auto max-w-6xl rounded-[2.5rem] bg-[#264A3D] bg-batik-forest text-[#FFFDF9] px-6 py-14 sm:px-12 sm:py-16 shadow-[0_28px_60px_-28px_rgba(38,74,61,0.45)]">
            <div className="max-w-xl">
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#F4C66A]">
                Temukan Teman Sepemikiran
              </span>
              <h2 id="teman-heading" className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                Dari Jogja sampai Makassar,{' '}
                <span className="font-editorial italic font-normal text-[#F4C66A]">satu meja cerita.</span>
              </h2>
              <p className="mt-3 text-sm text-[#FFFDF9]/80 leading-relaxed">
                Cari teman main berdasarkan hobi, jurusan kuliah, atau kota asal. Tanpa fitur swipe-to-date — murni
                pertemanan hangat.
              </p>
            </div>

            {communityUsers.length === 0 ? (
              <div className="mt-8 rounded-3xl bg-[#FFFDF9]/10 border border-[#FFFDF9]/20 p-6 text-center space-y-3">
                <p className="text-sm font-bold text-[#FFFDF9]">
                  Jadilah bagian dari komunitas asli TEMU Nusantara!
                </p>
                <button
                  onClick={handleEnter}
                  className="rounded-full bg-[#F4C66A] text-[#24231F] px-6 py-2.5 text-xs font-extrabold hover:bg-[#FFFDF9] transition"
                >
                  Buat Profil &amp; Temukan Teman
                </button>
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {communityUsers.slice(0, 4).map((person, idx) => {
                  const tilts = ['-1.2deg', '1deg', '-0.8deg', '1.3deg'];
                  return (
                    <div
                      key={person.id}
                      style={{ transform: `rotate(${tilts[idx % tilts.length]})` }}
                      className="relative temu-polaroid text-[#24231F] p-5 flex flex-col justify-between"
                    >
                      <div className="washi-tape" aria-hidden="true" />
                      <div>
                        <div className="flex items-center gap-3 mt-1">
                          <TemuAvatar
                            seed={person.avatarSeed}
                            color={person.avatarColor}
                            name={person.displayName}
                            size={44}
                          />
                          <div className="min-w-0">
                            <h3 className="font-bold text-sm truncate">{person.displayName}</h3>
                            <p className="text-[11px] font-medium text-[#C96B45] flex items-center gap-1">
                              <MapPin className="h-3 w-3" /> {person.city}
                            </p>
                          </div>
                        </div>
                        <p className="mt-3.5 text-xs text-[#6A6357] leading-relaxed line-clamp-3">{person.bio}</p>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {person.interests.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full bg-[#FFF7E8] px-2.5 py-0.5 text-[10px] font-semibold text-[#6A6357]"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      </div>
                      <button
                        onClick={() => (user ? setRoute('explore') : setShowAuthModal(true))}
                        className="mt-4 w-full rounded-full bg-[#FFF7E8] hover:bg-[#264A3D] hover:text-[#FFFDF9] border border-[#24231F]/10 py-2 text-xs font-bold transition"
                      >
                        Sapa di Explore
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* COMMUNITY EVENTS, HOW IT WORKS & TESTIMONIALS */}
        <section id="events" className="py-12 sm:py-20 px-4 sm:px-8">
          <div className="mx-auto max-w-6xl space-y-16">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#C96B45]">Agenda Komunitas</span>
              <h2 className="mt-1.5 text-3xl font-extrabold tracking-tight mb-7">Community Events</h2>
              {communityEvents.length === 0 ? (
                <div className="temu-card p-8 text-center text-sm text-[#6A6357]">
                  Belum ada event komunitas saat ini. Masuk ke TEMU untuk membuat event bareng komunitasmu!
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {communityEvents.map((ev) => (
                    <article key={ev.id} className="temu-card temu-card-interactive p-6 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="rounded-full bg-[#FCEEEF] text-[#C96B45] px-3 py-0.5 font-bold">{ev.tag}</span>
                          <span className="text-[#6A6357] font-medium inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" /> {ev.schedule}
                          </span>
                        </div>
                        <h3 className="mt-4 text-lg font-bold leading-snug">{ev.title}</h3>
                        <p className="mt-1 text-xs text-[#6A6357]">Bersama {ev.host}</p>
                      </div>
                      <div className="mt-6 pt-3.5 border-t border-[#24231F]/6 flex items-center justify-between text-xs">
                        <span className="text-[#6A6357] inline-flex items-center gap-1.5 font-medium">
                          <Users className="h-3.5 w-3.5 text-[#264A3D]" /> {ev.participantIds.length} bergabung
                        </span>
                        <button
                          onClick={() => (user ? setRoute('home') : setShowAuthModal(true))}
                          className="font-bold text-[#C96B45] hover:underline"
                        >
                          Ikut event →
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {/* TESTIMONIALS */}
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#6A6357]">
                Cerita Komunitas (Placeholder)
              </span>
              <h2 className="mt-1.5 text-3xl font-extrabold tracking-tight mb-7">Kata Anak Muda Nusantara</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {TESTIMONIALS.map((t) => (
                  <blockquote key={t.name} className="temu-card p-6 flex flex-col justify-between">
                    <p className="text-sm text-[#24231F] leading-relaxed">“{t.quote}”</p>
                    <footer className="mt-6 pt-3.5 border-t border-[#24231F]/6 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold">{t.name}</div>
                        <div className="text-xs text-[#6A6357]">{t.city}</div>
                      </div>
                      <span className="rounded-full bg-[#FFF7E8] px-3 py-1 text-[11px] font-semibold text-[#6A6357]">
                        {t.tag}
                      </span>
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SEO-RICH FAQ ACCORDION SECTION */}
        <section id="faq" aria-labelledby="faq-heading" className="py-14 sm:py-20 px-4 sm:px-8">
          <div className="mx-auto max-w-3xl">
            <div className="text-center mb-8">
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#264A3D]">Pertanyaan Umum</span>
              <h2 id="faq-heading" className="mt-1.5 text-3xl font-extrabold tracking-tight">
                Penasaran soal TEMU?
              </h2>
            </div>

            <div className="space-y-3">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q} className="temu-card overflow-hidden">
                    <button
                      onClick={() => {
                        playSfx('click', 0.5);
                        setOpenFaqIdx(isOpen ? null : idx);
                      }}
                      aria-expanded={isOpen}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4"
                    >
                      <span className="text-sm font-bold text-[#24231F]">{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#C96B45] transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-xs sm:text-sm text-[#6A6357] leading-relaxed border-t border-[#24231F]/6 pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* WARM CLOSING CTA WITH SI TEMU MASCOT */}
        <section className="py-12 sm:py-20 px-4 sm:px-8">
          <div className="mx-auto max-w-4xl rounded-[2.5rem] bg-[#FBECE4] border-2 border-[#F0C8B5] px-7 py-12 sm:px-14 text-center">
            <img
              src="/illustrations/temu-mascot.jpg"
              alt="Si Temu mengajak nongkrong bareng di TEMU"
              loading="lazy"
              decoding="async"
              className="w-24 h-24 mx-auto rounded-3xl mix-blend-multiply animate-float-slow mb-3"
            />
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight text-[#24231F]">
              {timeVibe.closingHeadline}
              <br />
              <span className="font-editorial italic font-normal text-[#C96B45]">Di TEMU aja.</span>
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#6A6357] max-w-lg mx-auto leading-relaxed">
              Temu Teman. Temu Cerita. Temu Serunya. Ruang bermain &amp; ngobrol sehat usia 13+ dari seluruh Indonesia.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button onClick={handleEnter} className="temu-btn-primary rounded-full px-8 py-3.5 text-sm font-bold">
                Masuk ke TEMU
              </button>
              <button
                onClick={() => setShowGuidelines(true)}
                className="temu-btn-secondary rounded-full px-6 py-3.5 text-sm font-semibold inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="h-4 w-4 text-[#264A3D]" /> Pedoman Keamanan
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* MINIMAL WARM FOOTER */}
      <footer className="border-t border-[#24231F]/8 bg-[#FFF7E8] py-12 px-4 sm:px-8">
        <div className="mx-auto max-w-6xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 shrink-0">
            <TemuLogo />
            <button
              type="button"
              onClick={() => setShowSaweriaModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF4DC] hover:bg-[#F4C66A] border border-[#E5B85C] px-2.5 py-1 text-[11px] font-extrabold text-[#24231F] whitespace-nowrap shrink-0 transition"
              title="Dukung TEMU di Saweria"
            >
              <Coffee className="h-3.5 w-3.5 text-[#C96B45]" />
              <span className="hidden sm:inline">Saweria</span>
            </button>
          </div>
            <p className="mt-2.5 text-xs text-[#6A6357] max-w-sm leading-relaxed">
              Tempat nongkrong virtual orang Indonesia. Teman jauh, serasa dekat. Bukan aplikasi dating — dirancang
              aman untuk usia 13+.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-xs font-semibold text-[#6A6357]">
            <button onClick={() => setRoute('rooms')} className="hover:text-[#24231F]">
              Voice Rooms
            </button>
            <button onClick={() => setRoute('games')} className="hover:text-[#24231F]">
              30 Games
            </button>
            <button onClick={() => setRoute('explore')} className="hover:text-[#24231F]">
              Explore
            </button>
            <button onClick={() => setShowGuidelines(true)} className="hover:text-[#24231F]">
              Pedoman Komunitas
            </button>
            <button onClick={() => setRoute('admin')} className="hover:text-[#C96B45]">
              Panel Pengelola
            </button>
          </div>
          <p className="text-xs text-[#6A6357]">© {new Date().getFullYear()} TEMU Indonesia</p>
        </div>
      </footer>
    </div>
  );
}
