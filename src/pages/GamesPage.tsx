import React, { useEffect, useState } from 'react';
import {
  Search,
  Clock,
  ArrowLeft,
  Play,
  RotateCcw,
  Trophy,
  KeyRound,
  Plus,
  Crown,
  Sparkles,
  Music2,
  Mic,
  Users,
  X,
  Link2,
  Check,
  UserPlus,
  Radio,
} from 'lucide-react';
import { GAME_CATEGORIES, GAMES_CATALOG, getGameMeta } from '../../shared/gamesCatalog';
import type { AuthoritativeGameSession, GameCategory, GameId, GameMeta, SessionLength } from '../../shared/types';
import { SESSION_LENGTH_META, clearSoloGameProgress } from '../games/gameUtils';
import { useTemu } from '../context/TemuContext';
import { getSocket } from '../lib/realtime';
import {
  BalapBecakGame,
  BalapKelerengGame,
  MemoryCardGame,
  SuitOnlineGame,
  TangkapCilokGame,
  TapSecepatnyaGame,
  type GameComponentProps,
} from '../games/ArcadeGames';
import {
  GambarDanTebakGame,
  ImpostorNusantaraGame,
  QuizNusantaraGame,
  SambungKataGame,
} from '../games/PartyAndCanvasGames';
import { KartuSatuGame } from '../games/KartuSatuGame';
import { CaturNusantaraGame } from '../games/CaturNusantaraGame';
import { BilyarNusantaraGame } from '../games/BilyarNusantaraGame';
import { BolaKampungGame } from '../games/BolaKampungGame';
import { renderSocialOrDeckGame } from '../games/SocialAndDeckGames';
import { GameIllustration } from '../components/GameIllustrations';
import { Tilt3D } from '../components/Tilt3D';
import { InviteFriendsModal } from '../components/InviteFriendsModal';
import { gameAudio, getBgmForGame, playSfx } from '../games/soundSynth';

// Angie-inspired pastel outer card frame + circular play button accents harmonized with TEMU palette
const CARD_THEME: Record<
  GameMeta['accent'],
  {
    frame: string;
    playBtn: string;
    tagBg: string;
  }
> = {
  terracotta: {
    frame: 'bg-gradient-to-b from-[#FFF9F5] to-[#FDECE2] border-[#EBBCA6] hover:border-[#C96B45]',
    playBtn: 'bg-gradient-to-b from-[#DC7E57] to-[#B45530] text-[#FFFDF9] shadow-[0_3px_0_#8F3E1E,inset_0_1.5px_1px_rgba(255,255,255,0.4)]',
    tagBg: 'bg-[#C96B45] text-[#FFFDF9]',
  },
  yellow: {
    frame: 'bg-gradient-to-b from-[#FFFEF6] to-[#FBF0CE] border-[#ECD084] hover:border-[#D9A73D]',
    playBtn: 'bg-gradient-to-b from-[#EBB144] to-[#BD7F1B] text-[#FFFDF9] shadow-[0_3px_0_#926011,inset_0_1.5px_1px_rgba(255,255,255,0.4)]',
    tagBg: 'bg-[#D9962B] text-[#FFFDF9]',
  },
  forest: {
    frame: 'bg-gradient-to-b from-[#F6FCF8] to-[#E2F2E8] border-[#B2D5BF] hover:border-[#264A3D]',
    playBtn: 'bg-gradient-to-b from-[#346553] to-[#1D3B30] text-[#FFFDF9] shadow-[0_3px_0_#132820,inset_0_1.5px_1px_rgba(255,255,255,0.35)]',
    tagBg: 'bg-[#264A3D] text-[#FFFDF9]',
  },
  pink: {
    frame: 'bg-gradient-to-b from-[#FFF9FA] to-[#FAE5EA] border-[#ECBBC6] hover:border-[#C75D77]',
    playBtn: 'bg-gradient-to-b from-[#DB748D] to-[#AC4760] text-[#FFFDF9] shadow-[0_3px_0_#833146,inset_0_1.5px_1px_rgba(255,255,255,0.4)]',
    tagBg: 'bg-[#C75D77] text-[#FFFDF9]',
  },
};

const POPULAR_RIBBONS: Partial<Record<GameId, { text: string; bg: string }>> = {
  'bola-kampung': { text: 'BARU · BOLA KAMPUNG', bg: 'bg-[#C81E2B]' },
  'bilyar-nusantara': { text: 'BARU · BILYAR 3D', bg: 'bg-[#1D5E44]' },
  'catur-nusantara': { text: 'BARU · CATUR 3D', bg: 'bg-[#264A3D]' },
  'kartu-satu': { text: 'BARU · KARTU UNO', bg: 'bg-[#DC3545]' },
  'impostor-nusantara': { text: '#1 TERPOPULER', bg: 'bg-[#C96B45]' },
  'gambar-dan-tebak': { text: '#2 TERPOPULER', bg: 'bg-[#264A3D]' },
  'tangkap-cilok': { text: '#3 TERPOPULER', bg: 'bg-[#D9962B]' },
  'tebak-kata': { text: 'GRATIS MAIN', bg: 'bg-[#C75D77]' },
  'balap-kelereng': { text: 'MULTIPLAYER', bg: 'bg-[#264A3D]' },
  'quiz-nusantara': { text: 'FAVORIT ID', bg: 'bg-[#C96B45]' },
};

const HANGOUT_DURATIONS = [15, 30, 45, 60, 90] as const;

export function GamesPage() {
  const { activeGameId, openGame, closeGame } = useTemu();
  const [category, setCategory] = useState<GameCategory | 'Semua'>('Semua');
  const [search, setSearch] = useState('');
  const [planMinutes, setPlanMinutes] = useState<number>(45);
  const [generatedPlan, setGeneratedPlan] = useState<GameMeta[] | null>(null);

  if (activeGameId) {
    return <GameArena gameId={activeGameId} onExit={closeGame} />;
  }

  const filtered = GAMES_CATALOG.filter((g) => {
    if (category !== 'Semua' && g.category !== category) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        g.title.toLowerCase().includes(q) ||
        g.tagline.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleBuildPlan = () => {
    playSfx('win', 0.85);
    const count = planMinutes <= 15 ? 2 : planMinutes <= 30 ? 3 : planMinutes <= 60 ? 4 : 5;
    // Curate balanced hangout mix: 1 party + 1 arcade + 1 voice/chill + random
    const picks: GameMeta[] = [];
    const pools = [
      GAMES_CATALOG.filter((g) => g.category === 'Party Games'),
      GAMES_CATALOG.filter((g) => g.category === 'Mini Arcade'),
      GAMES_CATALOG.filter((g) => g.category === 'Social & Voice Games'),
      GAMES_CATALOG.filter((g) => g.category === 'Community & Chill'),
    ];
    for (let i = 0; i < count; i++) {
      const pool = pools[i % pools.length];
      const candidates = pool.filter((g) => !picks.some((p) => p.id === g.id));
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      if (pick) picks.push(pick);
    }
    setGeneratedPlan(picks);
  };

  const handleLaunchGame = (id: GameId) => {
    playSfx('open', 0.9);
    openGame(id);
  };

  return (
    <div className="space-y-7">
      {/* ANGIE-INSPIRED TOP HANGOUT PLANNER STRIP */}
      <section className="rounded-[1.75rem] bg-[#FFFDF9] border border-[#24231F]/8 shadow-[0_14px_34px_-22px_rgba(58,42,24,0.16)] px-5 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#C96B45]">
              <Sparkles className="h-3.5 w-3.5" /> Rencana Mabar Malam Ini
            </span>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#24231F]">
              Mau nongkrong berapa lama?
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {HANGOUT_DURATIONS.map((mins) => {
              const active = planMinutes === mins;
              return (
                <button
                  key={mins}
                  onClick={() => {
                    playSfx('pop', 0.65);
                    setPlanMinutes(mins);
                  }}
                  className={`rounded-full px-4 py-2 text-xs font-bold border transition ${
                    active
                      ? 'bg-[#C96B45] text-[#FFFDF9] border-[#C96B45] shadow-[0_8px_18px_-8px_rgba(201,107,69,0.65)]'
                      : 'bg-[#FFFDF9] text-[#24231F] border-[#24231F]/12 hover:bg-[#FFF7E8]'
                  }`}
                >
                  {mins} mnt
                </button>
              );
            })}
          </div>

          <button
            onClick={handleBuildPlan}
            className="temu-btn-primary rounded-full px-6 py-2.5 text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0"
          >
            <Sparkles className="h-4 w-4" />
            Susun Rencana Mabar
          </button>
        </div>

        {/* Generated Hangout Playlist Drawer */}
        {generatedPlan && (
          <div className="mt-4 pt-4 border-t border-[#24231F]/8">
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs font-bold text-[#264A3D]">
                Rekomendasi {generatedPlan.length} Game Seru untuk Sesi {planMinutes} Menit:
              </div>
              <button
                onClick={() => setGeneratedPlan(null)}
                className="text-xs text-[#6A6357] hover:text-[#24231F] p-1"
                aria-label="Tutup rencana"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {generatedPlan.map((g, i) => (
                <button
                  key={g.id}
                  onClick={() => handleLaunchGame(g.id)}
                  className="flex items-center gap-3 rounded-2xl bg-[#FFF7E8] hover:bg-[#F5E9D6] border border-[#24231F]/8 p-2.5 text-left transition"
                >
                  <div className="w-16 shrink-0">
                    <GameIllustration gameId={g.id} accent={g.accent} compact />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold text-[#C96B45]">Urutan #{i + 1}</span>
                    <div className="text-xs font-bold truncate text-[#24231F]">{g.title}</div>
                    <div className="text-[10px] text-[#6A6357]">{g.durationLabel}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* HEADER: All games (30) + Search + Category Pills */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#24231F]">Semua Game</h1>
            <span className="inline-flex items-center justify-center rounded-full bg-[#F5E9D6] text-[#6A6357] px-3 py-0.5 text-xs font-bold">
              {filtered.length}
            </span>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="h-4 w-4 text-[#6A6357] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari game favoritmu…"
              className="w-full rounded-full bg-[#FFFDF9] border border-[#24231F]/12 pl-10 pr-4 py-2 text-xs font-medium focus:outline-none focus:border-[#C96B45]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['Semua', ...GAME_CATEGORIES] as const).map((cat) => {
            const count =
              cat === 'Semua' ? GAMES_CATALOG.length : GAMES_CATALOG.filter((g) => g.category === cat).length;
            const active = category === cat;
            return (
              <button
                key={cat}
                onClick={() => {
                  playSfx('click', 0.6);
                  setCategory(cat);
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition ${
                  active
                    ? 'bg-[#264A3D] text-[#FFFDF9] border-[#264A3D]'
                    : 'bg-[#FFFDF9] text-[#6A6357] border-[#24231F]/10 hover:text-[#24231F]'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* ANGIE-STYLE VISUAL-FIRST 30-GAME GRID (Pastel Framed Cards + Circular Play Button!) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-5">
        {filtered.map((game) => {
          const theme = CARD_THEME[game.accent];
          const ribbon = POPULAR_RIBBONS[game.id];
          const isVoiceFriendly =
            game.category === 'Social & Voice Games' ||
            game.id === 'impostor-nusantara' ||
            game.id === 'angkringan-deep-talk' ||
            game.id === 'karaoke-room';

          return (
            <Tilt3D
              key={game.id}
              maxTilt={9}
              onClick={() => handleLaunchGame(game.id)}
              onMouseEnter={() => playSfx('tick', 0.2)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handleLaunchGame(game.id)}
              className={`group relative rounded-[24px] border-2 p-2.5 flex flex-col justify-between cursor-pointer shadow-[inset_0_2px_1px_rgba(255,255,255,0.92),0_6px_0_rgba(58,42,24,0.09),0_18px_36px_-18px_rgba(58,42,24,0.25)] ${theme.frame}`}
            >
              {/* Cute 3D Glossy Game Scene Thumbnail */}
              <div className="relative">
                <GameIllustration gameId={game.id} accent={game.accent} />

                {ribbon && (
                  <span
                    className={`absolute top-2 left-2 rounded-full px-2.5 py-0.5 text-[9.5px] font-extrabold tracking-wide text-[#FFFDF9] shadow-[0_3px_8px_rgba(0,0,0,0.25)] ${ribbon.bg}`}
                  >
                    {ribbon.text}
                  </span>
                )}
              </div>

              {/* Clean Minimal Title + Bottom Metadata + 3D Circular Play Orb */}
              <div className="pt-3 pb-1 px-1 flex flex-col justify-between flex-1">
                <h3 className="text-[15px] font-extrabold tracking-tight text-[#24231F] leading-snug line-clamp-1 group-hover:text-[#C96B45] transition">
                  {game.title}
                </h3>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-[#6A6357]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 opacity-75" />
                      {game.durationLabel}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      {isVoiceFriendly ? (
                        <>
                          <Mic className="h-3 w-3 opacity-75" /> Voice seru
                        </>
                      ) : (
                        <>
                          <Users className="h-3 w-3 opacity-75" /> {game.minPlayers}–{game.maxPlayers}
                        </>
                      )}
                    </span>
                  </div>

                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-110 ${theme.playBtn}`}
                    aria-label={`Mainkan ${game.title}`}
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
  );
}

const GAME_ARENA_STORAGE_KEY = 'temu_game_arena_v1';

interface SavedArenaState {
  gameId: GameId;
  phase: 'start' | 'mp-lobby' | 'playing' | 'results';
  sessionLength: SessionLength;
  soloSeed?: number;
}

function readSavedArena(gameId: GameId): SavedArenaState | null {
  try {
    const raw = sessionStorage.getItem(GAME_ARENA_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedArenaState>;
    if (parsed.gameId !== gameId) return null;
    if (parsed.phase === 'playing' || parsed.phase === 'mp-lobby' || parsed.phase === 'start') {
      return {
        gameId,
        phase: parsed.phase,
        sessionLength:
          parsed.sessionLength === 'short' || parsed.sessionLength === 'long' ? parsed.sessionLength : 'medium',
        soloSeed: typeof parsed.soloSeed === 'number' ? parsed.soloSeed : undefined,
      };
    }
  } catch {
    // ignore
  }
  return null;
}

function clearSavedArena() {
  try {
    sessionStorage.removeItem(GAME_ARENA_STORAGE_KEY);
  } catch {
    // ignore
  }
  clearSoloGameProgress();
}

// ============================================================================
// GAME ARENA — Synced Multiplayer Lobby (Invite Link + Invite Friends) & Live Play
// ============================================================================
function GameArena({ gameId, onExit }: { gameId: GameId; onExit: () => void }) {
  const {
    user,
    recordGameResult,
    pendingGameJoinCode,
    clearPendingGameJoinCode,
    setActiveGameSessionCode,
    activeRoom,
    broadcastGameToVoiceRoom,
  } = useTemu();
  const meta = getGameMeta(gameId)!;
  const defaultBgm = getBgmForGame(gameId);

  const savedArena = readSavedArena(gameId);
  const [phase, setPhase] = useState<'start' | 'mp-lobby' | 'playing' | 'results'>(() => {
    if (pendingGameJoinCode) return 'mp-lobby';
    if (savedArena && savedArena.phase === 'playing') return 'playing';
    return 'start';
  });
  const [sessionLength, setSessionLength] = useState<SessionLength>(() => savedArena?.sessionLength ?? 'medium');
  const [soloSeed, setSoloSeed] = useState<number>(
    () => savedArena?.soloSeed ?? Math.floor(Math.random() * 2_000_000_000) + 1
  );
  const [playKey, setPlayKey] = useState(1);
  const [finalScore, setFinalScore] = useState(0);
  const [finalSummary, setFinalSummary] = useState('');
  const [finalWon, setFinalWon] = useState(false);

  // Authoritative Multiplayer Socket.IO state
  const [mpSession, setMpSession] = useState<AuthoritativeGameSession | null>(null);
  const [mpSecret, setMpSecret] = useState<Record<string, unknown>>({});
  const [joinCode, setJoinCode] = useState('');
  const [mpError, setMpError] = useState<string | null>(null);
  const [reconnectingMp, setReconnectingMp] = useState(() => Boolean(pendingGameJoinCode));
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [showInviteFriends, setShowInviteFriends] = useState(false);
  const [invitedVoiceRoom, setInvitedVoiceRoom] = useState(false);

  const currentUserId = user?.id ?? 'guest-local';
  const currentUserName = user?.displayName ?? 'Pemain TEMU';

  // Suggest game-appropriate BGM track without ever stopping global floating BGM on exit!
  useEffect(() => {
    gameAudio.startBgm(defaultBgm.id);
  }, [defaultBgm.id]);

  // Persist solo/MP phase, sessionLength & soloSeed so refreshing during gameplay restores exact stage & score!
  useEffect(() => {
    try {
      const stateToSave: SavedArenaState = {
        gameId,
        phase: phase === 'results' ? 'start' : phase,
        sessionLength,
        soloSeed,
      };
      sessionStorage.setItem(GAME_ARENA_STORAGE_KEY, JSON.stringify(stateToSave));
    } catch {
      // ignore
    }
  }, [gameId, phase, sessionLength, soloSeed]);

  // Only update saved MP session code when a real session is active (never wipe it on initial null mount!)
  useEffect(() => {
    if (mpSession?.code) {
      setActiveGameSessionCode(mpSession.code);
    }
  }, [mpSession?.code, setActiveGameSessionCode]);

  // Auto-join multiplayer room if user arrived via Invite Link (?game=X&code=Y), Friend Invite, or Browser Refresh
  useEffect(() => {
    if (!pendingGameJoinCode) return;
    const code = pendingGameJoinCode;
    clearPendingGameJoinCode();
    setJoinCode(code);
    setMpError(null);
    setReconnectingMp(true);
    getSocket().emit(
      'game:join',
      {
        sessionIdOrCode: code,
        player: {
          userId: currentUserId,
          displayName: currentUserName,
          avatarSeed: user?.avatarSeed ?? currentUserId,
          avatarColor: user?.avatarColor ?? '#264A3D',
        },
      },
      (res: { session?: AuthoritativeGameSession; secret?: Record<string, unknown>; error?: string }) => {
        setReconnectingMp(false);
        if (res?.error) {
          setActiveGameSessionCode(null);
          setMpError(res.error);
          setPhase('start');
        } else if (res?.session) {
          setMpSession(res.session);
          setMpSecret(res.secret ?? {});
          setPhase(res.session.status === 'playing' ? 'playing' : 'mp-lobby');
        }
      }
    );
  }, [pendingGameJoinCode, clearPendingGameJoinCode, setActiveGameSessionCode, currentUserId, currentUserName, user?.avatarSeed, user?.avatarColor]);

  useEffect(() => {
    const socket = getSocket();
    socket.emit('game:identify', { userId: currentUserId });

    const onState = (s: AuthoritativeGameSession) => {
      setMpSession(s);
      if (s.status === 'playing') setPhase('playing');
      if (s.status === 'results') {
        const sorted = [...s.players].sort((a, b) => b.score - a.score);
        const me = s.players.find((p) => p.userId === currentUserId);
        const won = sorted[0]?.userId === currentUserId;
        setFinalScore(me?.score ?? 0);
        setFinalWon(won);
        setFinalSummary(
          `Sesi Multiplayer selesai! Juara #1: ${sorted[0]?.displayName ?? '-'} (${sorted[0]?.score ?? 0} poin).`
        );
        playSfx('win', 0.9);
        recordGameResult(won);
        setPhase('results');
      }
    };
    const onSecret = (sec: Record<string, unknown>) => setMpSecret(sec);

    socket.on('game:state', onState);
    socket.on('game:secret', onSecret);
    return () => {
      socket.off('game:state', onState);
      socket.off('game:secret', onSecret);
    };
  }, [currentUserId, recordGameResult]);

  const leaveMpIfAny = () => {
    setActiveGameSessionCode(null);
    if (mpSession) {
      getSocket().emit('game:leave', { sessionId: mpSession.sessionId });
      setMpSession(null);
      setMpSecret({});
    }
  };

  const handleExit = () => {
    playSfx('back', 0.7);
    clearSavedArena();
    leaveMpIfAny();
    onExit();
  };

  const handleCreateMp = () => {
    playSfx('pop', 0.8);
    setMpError(null);
    getSocket().emit(
      'game:create',
      {
        gameId,
        sessionLength,
        player: {
          userId: currentUserId,
          displayName: currentUserName,
          avatarSeed: user?.avatarSeed ?? currentUserId,
          avatarColor: user?.avatarColor ?? '#C96B45',
        },
      },
      (res: { session?: AuthoritativeGameSession; secret?: Record<string, unknown>; error?: string }) => {
        if (res?.error) setMpError(res.error);
        else if (res?.session) {
          setMpSession(res.session);
          setMpSecret(res.secret ?? {});
          setPhase('mp-lobby');
        }
      }
    );
  };

  const handleJoinMp = (e: React.FormEvent) => {
    e.preventDefault();
    playSfx('pop', 0.8);
    setMpError(null);
    getSocket().emit(
      'game:join',
      {
        sessionIdOrCode: joinCode,
        player: {
          userId: currentUserId,
          displayName: currentUserName,
          avatarSeed: user?.avatarSeed ?? currentUserId,
          avatarColor: user?.avatarColor ?? '#264A3D',
        },
      },
      (res: { session?: AuthoritativeGameSession; secret?: Record<string, unknown>; error?: string }) => {
        if (res?.error) setMpError(res.error);
        else if (res?.session) {
          setMpSession(res.session);
          setMpSecret(res.secret ?? {});
          setPhase(res.session.status === 'playing' ? 'playing' : 'mp-lobby');
        }
      }
    );
  };

  const handleStartMp = () => {
    if (!mpSession) return;
    playSfx('win', 0.75);
    getSocket().emit(
      'game:start',
      { sessionId: mpSession.sessionId },
      (res: { session?: AuthoritativeGameSession; secret?: Record<string, unknown>; error?: string }) => {
        if (res?.error) setMpError(res.error);
        else if (res?.session) {
          setMpSession(res.session);
          setMpSecret(res.secret ?? {});
          setPlayKey((k) => k + 1);
          setPhase('playing');
        }
      }
    );
  };

  const sendMpAction = async (type: string, payload?: Record<string, unknown>) => {
    if (!mpSession) return;
    getSocket().emit(
      'game:action',
      { sessionId: mpSession.sessionId, action: { type, payload } },
      (res: { error?: string }) => {
        if (res?.error) setMpError(res.error);
      }
    );
  };

  const handleFinish = (score: number, summary: string, won = true) => {
    playSfx(won ? 'win' : 'drop', 0.9);
    clearSoloGameProgress();
    if (mpSession) {
      sendMpAction('submit-score', { score, finish: true });
    }
    setFinalScore(score);
    setFinalSummary(summary);
    setFinalWon(won);
    recordGameResult(won);
    setPhase('results');
  };

  const handleReplay = () => {
    playSfx('open', 0.8);
    clearSoloGameProgress();
    if (mpSession && mpSession.hostId === currentUserId) {
      handleStartMp();
      return;
    }
    leaveMpIfAny();
    setSoloSeed(Math.floor(Math.random() * 2_000_000_000) + 1);
    setPlayKey((k) => k + 1);
    setPhase('playing');
  };

  const handleScoreUpdate = (score: number) => {
    if (mpSession) {
      void sendMpAction('sync-score', { score });
    }
  };

  const gameProps: GameComponentProps = {
    onFinish: handleFinish,
    onScoreUpdate: mpSession ? handleScoreUpdate : undefined,
    sessionLength,
    soloSeed,
    mpSession,
    mpSecret,
    sendMpAction: mpSession ? sendMpAction : undefined,
    currentUserId,
    currentUserName,
  };

  const renderGameBody = () => {
    switch (gameId) {
      case 'tangkap-cilok':
        return <TangkapCilokGame key={playKey} {...gameProps} />;
      case 'balap-kelereng':
        return <BalapKelerengGame key={playKey} {...gameProps} />;
      case 'balap-becak':
        return <BalapBecakGame key={playKey} {...gameProps} />;
      case 'tap-secepatnya':
        return <TapSecepatnyaGame key={playKey} {...gameProps} />;
      case 'memory-card':
        return <MemoryCardGame key={playKey} {...gameProps} />;
      case 'suit-online':
        return <SuitOnlineGame key={playKey} {...gameProps} />;
      case 'impostor-nusantara':
        return <ImpostorNusantaraGame key={playKey} {...gameProps} />;
      case 'gambar-dan-tebak':
        return <GambarDanTebakGame key={playKey} {...gameProps} />;
      case 'quiz-nusantara':
        return <QuizNusantaraGame key={playKey} {...gameProps} />;
      case 'sambung-kata':
        return <SambungKataGame key={playKey} {...gameProps} />;
      case 'kartu-satu':
        return <KartuSatuGame key={playKey} {...gameProps} />;
      case 'catur-nusantara':
        return <CaturNusantaraGame key={playKey} {...gameProps} />;
      case 'bilyar-nusantara':
        return <BilyarNusantaraGame key={playKey} {...gameProps} />;
      case 'bola-kampung':
        return <BolaKampungGame key={playKey} {...gameProps} />;
      default:
        return <React.Fragment key={playKey}>{renderSocialOrDeckGame(gameId, gameProps)}</React.Fragment>;
    }
  };

  const gameInviteUrl = mpSession
    ? `${window.location.origin}/?game=${encodeURIComponent(gameId)}&code=${encodeURIComponent(mpSession.code)}`
    : '';

  const handleCopyGameInvite = () => {
    if (!gameInviteUrl) return;
    navigator.clipboard?.writeText(gameInviteUrl).catch(() => {});
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  const handleInviteActiveVoiceRoom = () => {
    if (!mpSession || !activeRoom) return;
    broadcastGameToVoiceRoom(gameId, meta.title, mpSession.code);
    setInvitedVoiceRoom(true);
    setTimeout(() => setInvitedVoiceRoom(false), 2500);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Top Bar: Back */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={handleExit}
          className="temu-btn-secondary rounded-full px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Semua Game
        </button>

        {mpSession && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleCopyGameInvite}
              className="temu-btn-secondary rounded-full px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
            >
              {copiedInvite ? <Check className="h-3.5 w-3.5 text-[#264A3D]" /> : <Link2 className="h-3.5 w-3.5" />}
              {copiedInvite ? 'Link Disalin!' : `Link Invite (${mpSession.code})`}
            </button>
            <button
              onClick={() => setShowInviteFriends(true)}
              className="temu-btn-forest rounded-full px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <UserPlus className="h-3.5 w-3.5" /> Undang Teman
            </button>
          </div>
        )}
      </div>

      {mpSession && (
        <InviteFriendsModal
          open={showInviteFriends}
          onClose={() => setShowInviteFriends(false)}
          kind="game"
          code={mpSession.code}
          name={meta.title}
          gameId={gameId}
          inviteUrl={gameInviteUrl}
        />
      )}

      {mpError && (
        <div className="rounded-2xl bg-[#FCEEEF] border border-[#C96B45]/40 px-4 py-2.5 text-xs font-bold text-[#C96B45]">
          {mpError}
        </div>
      )}

      {reconnectingMp && !mpSession && (
        <div className="temu-card p-8 text-center space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#264A3D]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#C96B45] animate-ping" />
            Menghubungkan kembali ke room game…
          </div>
        </div>
      )}

      {/* START SCREEN & INSTRUCTIONS */}
      {phase === 'start' && (
        <div className="temu-game-arena-3d p-4 sm:p-8 space-y-5 sm:space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6 items-center">
            <div className="md:col-span-5">
              <Tilt3D maxTilt={10} className="rounded-[20px]">
                <GameIllustration gameId={meta.id} accent={meta.accent} />
              </Tilt3D>
            </div>
            <div className="md:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-full bg-[#FBECE4] text-[#C96B45] px-3 py-1 text-[11px] font-bold">
                  {meta.category}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E9F2EC] text-[#264A3D] px-3 py-1 text-[11px] font-semibold">
                  <Music2 className="h-3 w-3" /> {defaultBgm.title}
                </span>
              </div>
              <h1 className="mt-3 text-2xl sm:text-4xl font-extrabold tracking-tight">{meta.title}</h1>
              <p className="mt-1.5 text-sm font-semibold text-[#264A3D]">{meta.tagline}</p>
              <p className="mt-2 text-xs sm:text-sm text-[#6A6357] leading-relaxed">{meta.description}</p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/8 p-4 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#C96B45]">Cara Bermain</h2>
            <ol className="list-decimal list-inside space-y-1.5 text-xs font-medium text-[#24231F]">
              {meta.instructions.map((ins) => (
                <li key={ins}>{ins}</li>
              ))}
            </ol>
          </div>

          {/* Session Length / Stage Count Picker (Responsive: 1 col on mobile, 3 cols on tablet/desktop!) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#264A3D]">
                Pilih Panjang Sesi &amp; Jumlah Stage (Soal Selalu Diacak!)
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(['short', 'medium', 'long'] as const).map((len) => {
                const info = SESSION_LENGTH_META[len];
                const active = sessionLength === len;
                return (
                  <button
                    key={len}
                    type="button"
                    onClick={() => {
                      playSfx('pop', 0.7);
                      setSessionLength(len);
                    }}
                    className={`rounded-2xl p-3.5 text-left border-2 transition ${
                      active
                        ? 'bg-[#264A3D] text-[#FFFDF9] border-[#264A3D] shadow-sm'
                        : 'bg-[#FFFDF9] text-[#24231F] border-[#24231F]/10 hover:border-[#C96B45]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold">{info.label}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold whitespace-nowrap shrink-0 ${
                          active ? 'bg-[#F4C66A] text-[#24231F]' : 'bg-[#FFF7E8] text-[#6A6357]'
                        }`}
                      >
                        {info.badge}
                      </span>
                    </div>
                    <p className={`mt-1 text-[11px] leading-snug ${active ? 'text-[#FFFDF9]/80' : 'text-[#6A6357]'}`}>
                      {info.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="rounded-2xl bg-[#F2F8F4] border border-[#BBD9C6] p-5 flex flex-col justify-between space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[#24231F]">Main Langsung (Solo / Lokal)</h3>
                <p className="text-xs text-[#6A6357] mt-0.5">
                  Langsung main sekarang dengan backsound & efek suara penuh.
                </p>
              </div>
              <button
                onClick={() => {
                  playSfx('win', 0.75);
                  clearSoloGameProgress();
                  leaveMpIfAny();
                  setSoloSeed(Math.floor(Math.random() * 2_000_000_000) + 1);
                  setPlayKey((k) => k + 1);
                  setPhase('playing');
                }}
                className="w-full temu-btn-primary rounded-full py-3 text-xs font-bold inline-flex items-center justify-center gap-2"
              >
                <Play className="h-4 w-4 fill-current" /> Mulai Main Sekarang
              </button>
            </div>

            <div className="rounded-2xl bg-[#FFFBEF] border border-[#F2DC9B] p-5 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[#24231F]">Multiplayer Online (Server Otoritatif)</h3>
                <p className="text-xs text-[#6A6357] mt-0.5">
                  Buat room game berkode atau gabung ke room teman via Socket.IO.
                </p>
              </div>
              <button
                onClick={handleCreateMp}
                className="w-full temu-btn-forest rounded-full py-2.5 text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="h-4 w-4" /> Buat Room Multiplayer
              </button>
              <form onSubmit={handleJoinMp} className="flex gap-1.5">
                <div className="relative flex-1">
                  <KeyRound className="h-3.5 w-3.5 text-[#6A6357] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Kode Game"
                    maxLength={8}
                    className="w-full rounded-full bg-white border border-[#24231F]/15 pl-8 pr-3 py-2 text-xs font-bold uppercase"
                  />
                </div>
                <button type="submit" className="temu-btn-secondary rounded-full px-4 py-2 text-xs font-bold">
                  Gabung
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MULTIPLAYER LOBBY */}
      {phase === 'mp-lobby' && mpSession && (
        <div className="temu-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-[#C96B45]">Lobby Multiplayer · {meta.title}</span>
              <h2 className="text-2xl font-extrabold mt-0.5">Kode Room Game: {mpSession.code}</h2>
              <p className="text-xs text-[#6A6357]">
                Bagikan link invite atau undang teman agar langsung masuk &amp; main dengan soal/tampilan yang sama!
              </p>
            </div>
            {mpSession.hostId === currentUserId ? (
              <button onClick={handleStartMp} className="temu-btn-primary rounded-full px-6 py-3 text-sm font-bold">
                Mulai Game ({mpSession.players.length} Pemain)
              </button>
            ) : (
              <span className="rounded-full bg-[#FDF4DC] px-4 py-2 text-xs font-bold text-[#24231F]">
                Menunggu Host memulai…
              </span>
            )}
          </div>

          {/* Direct Invite Link + Invite from Friends + Broadcast to Active Voice Room */}
          <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/10 p-4 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleCopyGameInvite}
                className="temu-btn-primary rounded-full px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                {copiedInvite ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                {copiedInvite ? 'Link Invite Disalin!' : 'Salin Link Invite'}
              </button>
              <button
                onClick={() => setShowInviteFriends(true)}
                className="temu-btn-forest rounded-full px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <UserPlus className="h-3.5 w-3.5" /> Undang dari Pertemanan
              </button>
              {activeRoom && (
                <button
                  onClick={handleInviteActiveVoiceRoom}
                  className="temu-btn-secondary rounded-full px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  <Radio className="h-3.5 w-3.5 text-[#C96B45]" />
                  {invitedVoiceRoom ? 'Undangan Terkirim ke Voice Room ✓' : `Ajak Semua di "${activeRoom.name}"`}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {mpSession.players.map((p) => (
              <div key={p.userId} className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/8 p-3 text-center">
                <div className="text-xs font-bold flex items-center justify-center gap-1">
                  {p.userId === mpSession.hostId && <Crown className="h-3.5 w-3.5 text-[#C96B45]" />}
                  {p.displayName}
                </div>
                <div className="text-[10px] font-semibold text-[#264A3D] mt-1">Siap Main</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ACTIVE GAMEPLAY — Universal Luxury 3D Game Arena Pedestal */}
      {phase === 'playing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className={`${mpSession ? 'lg:col-span-9' : 'lg:col-span-12'} temu-game-arena-3d p-4 sm:p-6`}>
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#D9B272]/25">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold tracking-tight">{meta.title}</h2>
                <span className="rounded-full bg-gradient-to-b from-[#FDF4DC] to-[#F4D993] border border-[#D9962B]/40 px-2.5 py-0.5 text-[10px] font-black text-[#8F5B0E]">
                  3D ARENA
                </span>
              </div>
              <button
                onClick={() => {
                  playSfx('click', 0.6);
                  setPhase('start');
                }}
                className="text-xs font-semibold text-[#6A6357] hover:text-[#C96B45]"
              >
                Panduan
              </button>
            </div>
            {renderGameBody()}
          </div>

          {mpSession && (
            <div className="lg:col-span-3 temu-card p-4 space-y-3 h-fit">
              <h3 className="text-xs font-black uppercase tracking-wider text-[#264A3D] flex items-center gap-1.5">
                <Crown className="h-3.5 w-3.5 text-[#D9962B]" /> Papan Skor 3D
              </h3>
              {[...mpSession.players]
                .sort((a, b) => b.score - a.score)
                .map((p, i) => {
                  const medalCls =
                    i === 0
                      ? 'bg-gradient-to-r from-[#FFF8DC] to-[#F7DB8C] border-[#D9962B]/60 shadow-[0_3px_0_rgba(182,122,25,0.28)]'
                      : i === 1
                        ? 'bg-gradient-to-r from-[#FFFFFF] to-[#EAEAEA] border-[#A3A3A3]/45 shadow-[0_2px_0_rgba(100,100,100,0.18)]'
                        : i === 2
                          ? 'bg-gradient-to-r from-[#FFF5EC] to-[#F1D2B8] border-[#C96B45]/45 shadow-[0_2px_0_rgba(168,85,48,0.18)]'
                          : 'bg-[#FFF7E8] border-[#24231F]/8';
                  return (
                    <div
                      key={p.userId}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${medalCls}`}
                    >
                      <span className="font-bold truncate">
                        #{i + 1} {p.displayName}
                      </span>
                      <span className="font-black text-[#C96B45]">{p.score}</span>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* RESULTS SCREEN — 3D Floating Gold Trophy Medallion */}
      {phase === 'results' && (
        <div className="temu-game-arena-3d p-8 text-center space-y-5">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl temu-3d-trophy-orb border-2 border-[#FFF8E1]">
            <Trophy className="h-10 w-10 text-[#FFFDF9] drop-shadow-[0_3px_4px_rgba(120,70,8,0.5)]" />
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#C96B45]">
              {finalWon ? 'Luar Biasa! Menang!' : 'Permainan Selesai'}
            </span>
            <h2 className="mt-1 text-3xl font-extrabold">{meta.title}</h2>
            <p className="mt-2 text-sm text-[#6A6357] max-w-md mx-auto">{finalSummary}</p>
          </div>
          <div className="inline-block rounded-full bg-gradient-to-b from-[#336452] to-[#1D3A2F] text-[#FFFDF9] px-8 py-3 text-xl font-extrabold shadow-[0_5px_0_#13261F,0_16px_30px_-10px_rgba(24,52,42,0.55),inset_0_2px_1px_rgba(255,255,255,0.28)]">
            Skor Akhir: {finalScore}
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              onClick={handleReplay}
              className="temu-btn-primary rounded-full px-6 py-3 text-sm font-bold inline-flex items-center gap-2"
            >
              <RotateCcw className="h-4 w-4" /> Main Lagi
            </button>
            <button onClick={handleExit} className="temu-btn-secondary rounded-full px-6 py-3 text-sm font-bold">
              Pilih Game Lain
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
