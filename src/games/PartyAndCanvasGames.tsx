import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Eraser, Send, CheckCircle2, Palette, RefreshCw } from 'lucide-react';
import type { GameComponentProps } from './ArcadeGames';
import { playTone, playSfx } from './soundSynth';
import { DRAW_WORDS_ID, IMPOSTOR_PAIRS_ID, QUIZ_NUSANTARA_POOL } from './gameDecks';
import { getMpSeed, getSharedMpState, getStageCount, pickFreshDeck, shuffleQuizOptions, useSoloGameState } from './gameUtils';

// ============================================================================
// 1. IMPOSTOR NUSANTARA — Authoritative Multiplayer + Solo Practice Mode
// ============================================================================
export function ImpostorNusantaraGame({
  onFinish,
  mpSession,
  mpSecret,
  sendMpAction,
  currentUserId,
  currentUserName,
  sessionLength = 'medium',
  soloSeed,
}: GameComponentProps) {
  const totalStages = getStageCount(sessionLength, { short: 1, medium: 2, long: 4 });
  const [stageIdx, setStageIdx] = useSoloGameState<number>('impostor:idx', 0, !mpSession);
  const [stageScore, setStageScore] = useSoloGameState<number>('impostor:score', 0, !mpSession);
  const [clueInput, setClueInput] = useState('');
  const [peekWord, setPeekWord] = useState(true);

  const [pairDeck] = useState(() => pickFreshDeck('impostor-nusantara', IMPOSTOR_PAIRS_ID, totalStages, soloSeed));
  const localPair = pairDeck[stageIdx % pairDeck.length] ?? IMPOSTOR_PAIRS_ID[0];
  const [localImpostorIdx, setLocalImpostorIdx] = useState(() => Math.floor(Math.random() * 4));
  const [localPhase, setLocalPhase] = useState<'clues' | 'vote'>('clues');
  const [localClues, setLocalClues] = useState<{ name: string; clue: string }[]>([]);

  useEffect(() => {
    if (mpSession) return;
    const [wargaWord, impWord] = localPair;
    const hintFor = (w: string) =>
      w.includes('Nasi')
        ? 'Sering dicari pas lapar malam hari.'
        : w.includes('Angkringan') || w.includes('Warkop')
        ? 'Tempat nongkrong andalan anak muda!'
        : w.includes('Es')
        ? 'Segar banget diminum siang bolong.'
        : 'Kuliner favorit sejuta umat di Indonesia.';

    setLocalClues([
      { name: 'Bot Latihan 1', clue: localImpostorIdx === 1 ? `Rasanya agak beda tipis… (${hintFor(impWord)})` : hintFor(wargaWord) },
      { name: 'Bot Latihan 2', clue: localImpostorIdx === 2 ? 'Kayaknya ini manis gurih tapi bukan yang biasa.' : 'Paling mantap dinikmati bareng teman.' },
      { name: 'Bot Latihan 3', clue: localImpostorIdx === 3 ? 'Aku sering pesan ini tapi versinya sedikit lain!' : 'Harganya ramah di kantong mahasiswa.' },
    ]);
  }, [mpSession, localPair, localImpostorIdx]);

  if (mpSession && sendMpAction) {
    const st = mpSession.state as {
      phase: 'clues' | 'vote' | 'reveal';
      clues: { userId: string; displayName: string; clue: string }[];
      votes: Record<string, string>;
      reveal?: { impostorId: string; impostorName?: string; wargaWon: boolean; citizenWord: string; impostorWord: string };
    };
    const myRole = String(mpSecret?.role ?? 'warga');
    const myWord = String(mpSecret?.word ?? 'Memuat…');
    const alreadySubmittedClue = (st.clues ?? []).some((c) => c.userId === currentUserId);
    const alreadyVoted = Boolean(st.votes?.[currentUserId]);

    return (
      <div className="space-y-5">
        <div className="rounded-3xl bg-[#264A3D] text-[#FFF7E8] border-2 border-[#24231F] p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-extrabold uppercase text-[#F4C66A]">
              Kartu Rahasia Server ({mpSession.players.length} Pemain)
            </span>
            <div className="mt-1 text-2xl font-extrabold">
              {peekWord ? `${myWord} (${myRole === 'impostor' ? 'IMPOSTOR 🕵️' : 'WARGA'})` : '••••••••••'}
            </div>
          </div>
          <button
            onClick={() => setPeekWord((v) => !v)}
            className="rounded-xl bg-[#FFF7E8]/15 px-3 py-2 text-xs font-bold inline-flex items-center gap-1.5"
          >
            {peekWord ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {peekWord ? 'Sembunyikan' : 'Intip Kata'}
          </button>
        </div>

        {st.phase === 'clues' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">Babak Clue — Beri 1 petunjuk singkat!</h3>
              <span className="text-xs font-bold text-[#6A6357]">
                {(st.clues ?? []).length}/{mpSession.players.length} sudah kirim
              </span>
            </div>
            {!alreadySubmittedClue ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!clueInput.trim()) return;
                  void sendMpAction('submit-clue', { clue: clueInput });
                  setClueInput('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={clueInput}
                  onChange={(e) => setClueInput(e.target.value)}
                  placeholder="Tulis clue 1 kalimat tanpa menyebut kata aslinya…"
                  className="flex-1 rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm"
                />
                <button type="submit" className="temu-btn-primary rounded-xl px-4 py-2 text-xs font-extrabold">
                  Kirim Clue
                </button>
              </form>
            ) : (
              <p className="text-xs font-bold text-[#264A3D]">Clue kamu sudah terkirim! Menunggu pemain lain…</p>
            )}
            <div className="space-y-2">
              {(st.clues ?? []).map((c) => (
                <div key={c.userId} className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/12 p-3 text-xs">
                  <strong className="text-[#C96B45]">{c.displayName}:</strong> {c.clue}
                </div>
              ))}
            </div>
          </div>
        )}

        {st.phase === 'vote' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">Babak Voting — Siapa Impostor Nusantara?</h3>
              <span className="text-xs font-bold text-[#6A6357]">
                {Object.keys(st.votes ?? {}).length}/{mpSession.players.length} sudah vote
              </span>
            </div>
            <div className="space-y-2 mb-3">
              {(st.clues ?? []).map((c) => (
                <div key={c.userId} className="rounded-xl bg-[#FFF7E8] border border-[#24231F]/8 px-3 py-2 text-xs">
                  <strong className="text-[#C96B45]">{c.displayName}:</strong> “{c.clue}”
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {mpSession.players.map((p) => (
                <button
                  key={p.userId}
                  disabled={alreadyVoted}
                  onClick={() => void sendMpAction('cast-vote', { targetId: p.userId })}
                  className={`temu-card temu-card-interactive p-3.5 text-left flex items-center justify-between ${
                    st.votes?.[currentUserId] === p.userId ? 'ring-2 ring-[#C96B45]' : ''
                  }`}
                >
                  <span className="font-extrabold text-sm">{p.displayName}</span>
                  <span className="rounded-lg bg-[#C96B45] text-[#FFF7E8] px-2.5 py-1 text-xs font-extrabold">
                    {st.votes?.[currentUserId] === p.userId ? 'Dipilih ✓' : 'Vote!'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Solo Practice Mode
  const isMeImpostor = localImpostorIdx === 0;
  const myWord = isMeImpostor ? localPair[1] : localPair[0];
  const suspects = [
    { idx: 0, name: `${currentUserName} (Kamu)` },
    { idx: 1, name: 'Bot Latihan 1' },
    { idx: 2, name: 'Bot Latihan 2' },
    { idx: 3, name: 'Bot Latihan 3' },
  ];

  const handleLocalVote = (suspectIdx: number) => {
    const caught = suspectIdx === localImpostorIdx;
    const impName = suspects[localImpostorIdx].name;
    const gained = caught ? 200 : 70;
    const nextTotal = stageScore + gained;
    playTone(caught ? 700 : 240, 0.2, 'triangle', 0.16);

    if (stageIdx + 1 >= totalStages) {
      onFinish(
        nextTotal,
        `Stage terakhir: Impostornya ${impName} ("${localPair[0]}" vs "${localPair[1]}"). Total ${totalStages} stage selesai!`,
        nextTotal >= totalStages * 140
      );
    } else {
      setStageScore(nextTotal);
      setStageIdx((s) => s + 1);
      setLocalImpostorIdx(Math.floor(Math.random() * 4));
      setLocalPhase('clues');
      setClueInput('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-3xl bg-[#264A3D] text-[#FFF7E8] border-2 border-[#24231F] p-5 flex items-center justify-between">
        <div>
          <span className="text-[11px] font-extrabold uppercase text-[#F4C66A]">
            Stage {stageIdx + 1}/{totalStages} · Kata Rahasiamu · Skor {stageScore}
          </span>
          <div className="text-2xl font-extrabold mt-1">{peekWord ? myWord : '••••••'}</div>
          <p className="text-xs text-[#FFF7E8]/75 mt-1">
            {isMeImpostor
              ? 'Ssst… Kamu Impostornya! Coba menyamar dengan clue cerdas.'
              : 'Temukan siapa yang punya kata berbeda!'}
          </p>
        </div>
        <button
          onClick={() => setPeekWord((v) => !v)}
          className="rounded-xl bg-[#FFF7E8]/15 px-3 py-2 text-xs font-bold"
        >
          {peekWord ? 'Tutup' : 'Intip'}
        </button>
      </div>

      {localPhase === 'clues' ? (
        <div className="space-y-3">
          <p className="text-xs font-extrabold uppercase text-[#5C574D]">Clue dari Pemain Latihan:</p>
          {localClues.map((c) => (
            <div key={c.name} className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/12 p-3 text-xs">
              <strong className="text-[#C96B45]">{c.name}:</strong> “{c.clue}”
            </div>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!clueInput.trim()) return;
              setLocalPhase('vote');
            }}
            className="flex gap-2 pt-2"
          >
            <input
              type="text"
              value={clueInput}
              onChange={(e) => setClueInput(e.target.value)}
              placeholder="Tulis clue milikmu untuk masuk ke babak voting…"
              className="flex-1 rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm"
            />
            <button type="submit" className="temu-btn-primary rounded-xl px-4 py-2 text-xs font-extrabold">
              Lanjut Voting
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-3">
          <h3 className="text-sm font-extrabold">Vote siapa Impostor Nusantara!</h3>
          <div className="grid grid-cols-2 gap-3">
            {suspects.map((s) => (
              <button
                key={s.idx}
                onClick={() => handleLocalVote(s.idx)}
                className="temu-card temu-card-interactive p-4 text-left font-extrabold text-sm hover:bg-[#F4C66A]/40"
              >
                🕵️ {s.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. GAMBAR & TEBAK — Real-Time Synced Canvas + Live Guesses + Drawer Rotation
// ============================================================================
const COLORS = ['#24231F', '#C96B45', '#264A3D', '#F4C66A', '#2563EB', '#DC2626'];

export function GambarDanTebakGame({
  onFinish,
  mpSession,
  mpSecret,
  sendMpAction,
  currentUserId,
  sessionLength = 'medium',
  soloSeed,
}: GameComponentProps) {
  const soloRounds = getStageCount(sessionLength, { short: 3, medium: 5, long: 9 });
  const [soloDeck] = useState(() => pickFreshDeck('gambar-dan-tebak', DRAW_WORDS_ID, soloRounds, soloSeed));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  const [color, setColor] = useState('#24231F');
  const [size, setSize] = useState(5);
  const [guessInput, setGuessInput] = useState('');
  const [soloIdx, setSoloIdx] = useSoloGameState<number>('gambar:idx', 0, !mpSession);
  const [soloScore, setSoloScore] = useSoloGameState<number>('gambar:score', 0, !mpSession);
  const [feedback, setFeedback] = useState('');

  const mpState = (mpSession?.state ?? {}) as {
    drawerId?: string;
    drawerName?: string;
    wordLength?: number;
    guessedUserIds?: string[];
    allGuessed?: boolean;
    lastWordReveal?: string | null;
    guesses?: { id?: string; userId: string; displayName: string; text: string; correct: boolean }[];
    strokes?: { x1: number; y1: number; x2: number; y2: number; color: string; size: number }[];
  };

  const isDrawer = mpSession ? mpSession.turnUserId === currentUserId : true;
  const canAdvanceRound = Boolean(mpSession && (mpSession.hostId === currentUserId || isDrawer));
  const alreadyGuessed = Boolean(mpSession && mpState.guessedUserIds?.includes(currentUserId));
  const drawerName =
    mpState.drawerName ||
    mpSession?.players.find((p) => p.userId === mpSession.turnUserId)?.displayName ||
    'Penggambar';

  const targetWord = mpSession
    ? isDrawer
      ? String(mpSecret?.drawWord ?? 'Memuat kata…')
      : String(mpSecret?.wordMask ?? '_ '.repeat(mpState.wordLength ?? 5).trim())
    : soloDeck[soloIdx % soloDeck.length];

  // Replay live strokes from MP server on EVERY player's canvas (drawer & guessers stay 100% in sync!)
  useEffect(() => {
    if (!mpSession || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const strokes = mpState.strokes ?? [];
    ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    for (const s of strokes) {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
  }, [mpState.strokes, mpSession?.round, mpSession]);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvasRef.current!.width,
      y: ((e.clientY - rect.top) / rect.height) * canvasRef.current!.height,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawer) return;
    drawingRef.current = true;
    lastPtRef.current = getPos(e);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawer || !drawingRef.current || !lastPtRef.current || !canvasRef.current) return;
    const pt = getPos(e);
    const dx = pt.x - lastPtRef.current.x;
    const dy = pt.y - lastPtRef.current.y;
    if (dx * dx + dy * dy < 9) return;

    const ctx = canvasRef.current.getContext('2d')!;
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    if (mpSession && sendMpAction) {
      void sendMpAction('stroke', {
        x1: Math.round(lastPtRef.current.x),
        y1: Math.round(lastPtRef.current.y),
        x2: Math.round(pt.x),
        y2: Math.round(pt.y),
        color,
        size,
      });
    }
    lastPtRef.current = pt;
  };

  const handleUp = () => {
    drawingRef.current = false;
    lastPtRef.current = null;
  };

  const clearCanvas = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx && canvasRef.current) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    if (mpSession && sendMpAction) void sendMpAction('clear-canvas');
  };

  const handleSubmitGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guessInput.trim() || alreadyGuessed) return;
    if (mpSession && sendMpAction) {
      playSfx('pop', 0.7);
      void sendMpAction('guess', { text: guessInput });
      setGuessInput('');
    }
  };

  const handleSoloComplete = () => {
    const nextScore = soloScore + 100;
    setSoloScore(nextScore);
    playTone(680, 0.14, 'triangle', 0.14);
    clearCanvas();
    if (soloIdx + 1 >= soloRounds) {
      onFinish(nextScore, `Keren! Kamu menyelesaikan ${soloRounds} karya Gambar & Tebak dengan skor ${nextScore}!`, true);
    } else {
      setSoloIdx((i) => i + 1);
      setFeedback('Lanjut gambar berikutnya! Biar teman di sebelahmu menebak.');
    }
  };

  const guesses = mpState.guesses ?? [];

  return (
    <div className="space-y-3">
      {/* Synchronized Role & Turn Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#264A3D] text-[#FFF7E8] px-4 py-2.5 text-xs font-extrabold">
        <div className="flex flex-wrap items-center gap-2">
          {mpSession && (
            <span className="rounded-full bg-[#F4C66A] text-[#24231F] px-2.5 py-0.5 text-[11px] font-extrabold inline-flex items-center gap-1">
              <Palette className="h-3 w-3" /> Ronde {mpSession.round}/{mpSession.maxRounds} · Penggambar: {drawerName}
            </span>
          )}
          <span>
            {isDrawer ? `🎨 Gambarlah: ${targetWord}` : `🤔 Tebak gambar (${targetWord})`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!mpSession && (
            <span>
              Stage {soloIdx + 1}/{soloRounds} · Skor {soloScore}
            </span>
          )}
          {canAdvanceRound && (
            <button
              onClick={() => {
                playSfx('switch', 0.7);
                void sendMpAction?.('next-round');
              }}
              className="rounded-full bg-[#F4C66A] hover:bg-[#FFFDF9] text-[#24231F] px-3 py-1 text-[11px] font-extrabold inline-flex items-center gap-1 transition"
            >
              <RefreshCw className="h-3 w-3" />
              {mpSession && mpSession.round >= mpSession.maxRounds ? 'Selesai & Lihat Skor' : 'Ganti Penggambar →'}
            </button>
          )}
        </div>
      </div>

      {mpSession && mpState.lastWordReveal && (
        <div className="rounded-xl bg-[#FDF4DC] border border-[#F2DC9B] px-3.5 py-2 text-xs font-bold text-[#24231F]">
          Kata ronde sebelumnya: <span className="text-[#C96B45] font-extrabold">{mpState.lastWordReveal}</span> — Giliran{' '}
          <span className="text-[#264A3D] font-extrabold">{drawerName}</span> menggambar sekarang!
        </div>
      )}

      {mpSession && mpState.allGuessed && (
        <div className="rounded-xl bg-[#E9F2EC] border border-[#264A3D]/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-[#264A3D]">
          <span>🎉 Semua pemain berhasil menebak! Yuk ganti penggambar untuk ronde berikutnya.</span>
          {canAdvanceRound && (
            <button
              onClick={() => void sendMpAction?.('next-round')}
              className="temu-btn-primary rounded-full px-4 py-1.5 text-xs font-extrabold"
            >
              Lanjut &amp; Ganti Penggambar →
            </button>
          )}
        </div>
      )}

      <div className="rounded-[2rem] bg-gradient-to-b from-[#EBD5B0] via-[#D9BC8C] to-[#BA9660] p-2.5 sm:p-3 shadow-[0_8px_0_#8E6D3E,0_22px_40px_-14px_rgba(42,28,12,0.42),inset_0_2px_2px_rgba(255,250,238,0.85)]">
        <canvas
          ref={canvasRef}
          width={640}
          height={340}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerLeave={handleUp}
          className={`w-full h-[300px] sm:h-[340px] rounded-[1.45rem] bg-[#FFFDF9] border border-[#24231F]/20 shadow-[inset_0_3px_10px_rgba(36,35,31,0.12)] touch-none ${
            isDrawer ? 'cursor-crosshair' : 'cursor-default'
          }`}
        />
      </div>

      {isDrawer ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                style={{ backgroundColor: c }}
                className={`temu-3d-marble h-7 w-7 rounded-full border-2 transition-transform ${
                  color === c ? 'border-[#F4C66A] scale-120' : 'border-[#FFFDF9] hover:scale-110'
                }`}
                aria-label={`Warna ${c}`}
              />
            ))}
            <input
              type="range"
              min={2}
              max={16}
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
              className="w-20 accent-[#C96B45]"
              aria-label="Ukuran kuas"
            />
            <button
              onClick={clearCanvas}
              className="temu-btn-secondary rounded-xl px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1"
            >
              <Eraser className="h-3.5 w-3.5" /> Bersihkan
            </button>
          </div>
          {!mpSession && (
            <button
              onClick={handleSoloComplete}
              className="temu-btn-primary rounded-xl px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4" /> Teman Berhasil Menebak (+100)
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmitGuess} className="flex gap-2">
          <input
            type="text"
            value={guessInput}
            disabled={alreadyGuessed}
            onChange={(e) => setGuessInput(e.target.value)}
            placeholder={
              alreadyGuessed ? 'Kamu sudah menebak BENAR! Menunggu giliran berikutnya…' : 'Ketik tebakanmu di sini…'
            }
            className="flex-1 rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm disabled:bg-[#E9F2EC]"
          />
          <button
            type="submit"
            disabled={alreadyGuessed}
            className="temu-btn-primary rounded-xl px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" /> Tebak
          </button>
        </form>
      )}

      {/* Live Group Guess Chat Feed (visible to both Drawer & Guessers!) */}
      {mpSession && (
        <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/10 p-3 space-y-1.5 max-h-40 overflow-y-auto">
          <div className="text-[11px] font-extrabold text-[#264A3D]">
            Tebakan Live ({guesses.length})
          </div>
          {guesses.length === 0 ? (
            <p className="text-[11px] text-[#6A6357]">
              {isDrawer
                ? 'Mulai menggambar — teman satu kelompok melihat goresanmu secara langsung!'
                : `Perhatikan gambar dari ${drawerName} dan ketik tebakanmu!`}
            </p>
          ) : (
            guesses.map((g, i) => (
              <div
                key={g.id ?? `${g.userId}-${i}`}
                className={`rounded-xl px-2.5 py-1 text-xs ${
                  g.correct ? 'bg-[#E9F2EC] text-[#264A3D] font-extrabold' : 'bg-white text-[#24231F]'
                }`}
              >
                <strong className="text-[#C96B45]">{g.displayName}:</strong> {g.text}
              </div>
            ))
          )}
        </div>
      )}

      {feedback && <p className="text-xs font-bold text-[#264A3D]">{feedback}</p>}
    </div>
  );
}

// ============================================================================
// 3. QUIZ NUSANTARA — Synchronized Authoritative Multiplayer + Randomized Solo
// ============================================================================
export function QuizNusantaraGame({
  onFinish,
  mpSession,
  sendMpAction,
  currentUserId,
  sessionLength = 'medium',
  soloSeed,
}: GameComponentProps) {
  const totalQuestions = getStageCount(sessionLength, { short: 5, medium: 8, long: 14 });
  const [deck] = useState(() =>
    pickFreshDeck('quiz-nusantara', QUIZ_NUSANTARA_POOL, totalQuestions, soloSeed).map((item, i) => {
      const shuf = shuffleQuizOptions(item.options, item.answer, soloSeed !== undefined ? soloSeed + i * 13 : undefined);
      return { q: item.q, options: shuf.options, answer: shuf.answerIndex, fact: item.fact };
    })
  );
  const [idx, setIdx] = useSoloGameState<number>('quiz:idx', 0, !mpSession);
  const [score, setScore] = useSoloGameState<number>('quiz:score', 0, !mpSession);
  const [timeLeft, setTimeLeft] = useState(18);
  const [picked, setPicked] = useState<number | null>(null);
  const [mpPicked, setMpPicked] = useState<number | null>(null);

  const mpQIdx = (mpSession?.state?.questionIndex as number | undefined) ?? 0;
  useEffect(() => {
    setMpPicked(null);
  }, [mpQIdx]);

  useEffect(() => {
    if (mpSession || picked !== null) return;
    const iv = setInterval(() => {
      setTimeLeft((t) => (t <= 1 ? 0 : t - 1));
    }, 1000);
    return () => clearInterval(iv);
  }, [idx, picked, mpSession]);

  if (mpSession && sendMpAction) {
    const st = mpSession.state as {
      questionIndex: number;
      totalQuestions?: number;
      question: string;
      options: string[];
      answeredCount?: number;
      answeredUserIds?: string[];
      lastReveal?: { answerIndex: number; fact: string };
    };
    const alreadyAnswered = Boolean(st.answeredUserIds?.includes(currentUserId)) || mpPicked !== null;

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
          <span className="rounded-full bg-[#FDF4DC] border border-[#F2DC9B] px-3 py-1">
            Soal {(st.questionIndex ?? 0) + 1}/{st.totalQuestions ?? mpSession.maxRounds} ·{' '}
            {st.answeredCount ?? 0}/{mpSession.players.length} menjawab
          </span>
          {mpSession.hostId === currentUserId && (
            <button
              onClick={() => void sendMpAction('next-question')}
              className="rounded-full bg-[#F4C66A] border border-[#24231F] px-3.5 py-1 text-xs font-extrabold"
            >
              Soal Berikutnya →
            </button>
          )}
        </div>
        <div className="rounded-3xl bg-[#264A3D] text-[#FFF7E8] p-6 text-lg font-extrabold">{st.question}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(st.options ?? []).map((opt, i) => {
            let cls = 'bg-white border-[#24231F]/20 hover:border-[#C96B45]';
            if (st.lastReveal) {
              if (i === st.lastReveal.answerIndex) cls = 'bg-[#264A3D] text-[#FFF7E8] border-[#24231F]';
              else if (i === mpPicked) cls = 'bg-[#F3C7C7] border-[#C96B45]';
            } else if (i === mpPicked) {
              cls = 'bg-[#FDF4DC] border-[#D9962B]';
            }
            return (
              <button
                key={opt}
                disabled={alreadyAnswered}
                onClick={() => {
                  setMpPicked(i);
                  playSfx('pop', 0.75);
                  void sendMpAction('answer', { optionIndex: i });
                }}
                className={`rounded-2xl border-2 p-4 text-left font-bold text-sm transition ${cls}`}
              >
                {String.fromCharCode(65 + i)}. {opt}
              </button>
            );
          })}
        </div>
        {st.lastReveal && (
          <div className="rounded-2xl bg-[#F4C66A]/45 border border-[#24231F]/20 p-3 text-xs font-bold">
            💡 {st.lastReveal.fact}
          </div>
        )}
      </div>
    );
  }

  const current = deck[idx];
  const handlePick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    const correct = i === current.answer;
    const gained = correct ? 100 + timeLeft * 5 : 0;
    const nextScore = score + gained;
    setScore(nextScore);
    playTone(correct ? 720 : 210, 0.16, 'triangle', 0.14);

    setTimeout(() => {
      if (idx + 1 >= deck.length) {
        onFinish(
          nextScore,
          `Wawasan Nusantara kamu mantap! ${deck.length} stage selesai · Skor: ${nextScore}.`,
          nextScore >= deck.length * 70
        );
      } else {
        setIdx((k) => k + 1);
        setPicked(null);
        setTimeLeft(18);
      }
    }, 1350);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between text-xs font-extrabold">
        <span className="rounded-xl bg-[#F4C66A] border border-[#24231F] px-3 py-1">
          Stage {idx + 1}/{deck.length} · Skor {score}
        </span>
        <span className="rounded-xl bg-[#24231F] text-[#FFF7E8] px-3 py-1">⏱️ {timeLeft}d</span>
      </div>
      <div className="rounded-3xl bg-[#264A3D] text-[#FFF7E8] border-2 border-[#24231F] p-6 text-lg font-extrabold leading-snug">
        {current.q}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {current.options.map((opt, i) => {
          let cls = 'bg-white border-[#24231F]/20 hover:border-[#C96B45]';
          if (picked !== null) {
            if (i === current.answer) cls = 'bg-[#264A3D] text-[#FFF7E8] border-[#24231F]';
            else if (i === picked) cls = 'bg-[#F3C7C7] border-[#C96B45]';
          }
          return (
            <button
              key={opt}
              onClick={() => handlePick(i)}
              className={`rounded-2xl border-2 p-4 text-left text-sm font-extrabold transition ${cls}`}
            >
              {String.fromCharCode(65 + i)}. {opt}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className="rounded-2xl bg-[#F4C66A]/45 border border-[#24231F]/20 p-3 text-xs font-bold">
          💡 {current.fact}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 4. SAMBUNG KATA — Synchronized Turn-Rotating Word-Chain Bomb Game
// ============================================================================
const STARTER_WORDS = [
  'angkringan',
  'nusantara',
  'kopi',
  'senja',
  'batik',
  'rendang',
  'seblak',
  'wayang',
  'pantai',
  'kelereng',
  'martabak',
  'pelangi',
  'gamelan',
  'lentera',
];

export function SambungKataGame({
  onFinish,
  mpSession,
  sendMpAction,
  currentUserId,
  sessionLength = 'medium',
  soloSeed,
}: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const seed = getMpSeed(mpSession) ?? soloSeed;
  const targetChain = getStageCount(effectiveLen, { short: 5, medium: 9, long: 15 });
  const [starter] = useState(() => pickFreshDeck('sambung-kata', STARTER_WORDS, 1, seed)[0]);
  const [localChain, setLocalChain] = useSoloGameState<string[]>('sambung:chain', [starter], !mpSession);
  const [input, setInput] = useState('');
  const [timeLeft, setTimeLeft] = useState(15);
  const [error, setError] = useState('');
  const [score, setScore] = useSoloGameState<number>('sambung:score', 0, !mpSession);

  const shared = getSharedMpState(mpSession);
  const chain = mpSession ? [starter, ...shared.entries.map((e) => e.text)] : localChain;
  const activePlayer = mpSession
    ? mpSession.players[shared.turnIdx % mpSession.players.length]
    : null;
  const isMyTurn = !mpSession || mpSession.players.length <= 1 || activePlayer?.userId === currentUserId;

  const lastWord = chain[chain.length - 1];
  const requiredPrefix = lastWord.slice(-2).toLowerCase();
  const requiredLastChar = lastWord.slice(-1).toLowerCase();

  useEffect(() => {
    if (mpSession) {
      setTimeLeft(15);
      return;
    }
    const iv = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(iv);
          onFinish(score, `Bom waktu meledak! Kamu merangkai ${chain.length - 1} kata beruntun.`, score >= 150);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [chain.length, score, onFinish, mpSession]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMyTurn) return;
    const w = input.trim().toLowerCase();
    setError('');
    if (w.length < 3 || !/^[a-z]+$/.test(w)) {
      setError('Masukkan 1 kata huruf alfabet minimal 3 huruf.');
      return;
    }
    if (chain.includes(w)) {
      setError('Kata ini sudah pernah dipakai! Cari kata lain.');
      return;
    }
    const matchesTwo = w.startsWith(requiredPrefix);
    const matchesOne = w.startsWith(requiredLastChar);
    if (!matchesTwo && !matchesOne) {
      setError(`Kata harus diawali "${requiredPrefix.toUpperCase()}" atau huruf "${requiredLastChar.toUpperCase()}"!`);
      playTone(200, 0.15, 'sawtooth', 0.12);
      return;
    }
    const pts = matchesTwo ? 60 : 35;
    playTone(matchesTwo ? 760 : 580, 0.12, 'triangle', 0.14);
    setInput('');

    if (mpSession && sendMpAction) {
      const done = chain.length >= targetChain;
      void sendMpAction('sync-state', {
        appendEntry: { text: w },
        scoreDelta: pts,
        rotateTurn: true,
        finish: done,
      });
      return;
    }

    const nextChain = [...localChain, w];
    const nextScore = score + pts;
    setLocalChain(nextChain);
    setScore(nextScore);
    setTimeLeft(15);
    if (nextChain.length - 1 >= targetChain) {
      onFinish(nextScore + 100, `Luar biasa! Kamu menuntaskan target ${targetChain} sambung kata beruntun!`, true);
    }
  };

  return (
    <div className="space-y-4 text-center">
      <div className="flex flex-wrap justify-between gap-2 text-xs font-extrabold">
        <span className="rounded-xl bg-[#F4C66A] border border-[#24231F] px-3 py-1">
          Stage {chain.length - 1}/{targetChain} {!mpSession ? `· Skor: ${score}` : ''}
        </span>
        {mpSession && activePlayer ? (
          <span className="rounded-xl bg-[#264A3D] text-[#FFF7E8] px-3 py-1">
            Giliran: {activePlayer.displayName} {isMyTurn ? '(Kamu!)' : ''}
          </span>
        ) : (
          <span className={`rounded-xl px-3 py-1 text-white ${timeLeft <= 5 ? 'bg-[#C96B45] animate-pulse' : 'bg-[#264A3D]'}`}>
            💣 {timeLeft}d
          </span>
        )}
      </div>

      <div className="rounded-3xl bg-[#FFF7E8] border-2 border-[#24231F] p-6">
        <span className="text-xs font-bold text-[#5C574D]">Kata Saat Ini</span>
        <div className="mt-1 text-3xl font-extrabold uppercase tracking-wider text-[#264A3D]">
          {lastWord.slice(0, -2)}
          <span className="text-[#C96B45] underline">{requiredPrefix}</span>
        </div>
        <p className="mt-2 text-xs text-[#5C574D]">
          Sambung dengan awalan <strong>{requiredPrefix.toUpperCase()}</strong> (+60) atau huruf{' '}
          <strong>{requiredLastChar.toUpperCase()}</strong> (+35)
        </p>
      </div>

      {error && <p className="text-xs font-extrabold text-[#C96B45]">{error}</p>}

      <form onSubmit={handleSubmit} className="flex gap-2 max-w-md mx-auto">
        <input
          type="text"
          value={input}
          disabled={!isMyTurn}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            isMyTurn
              ? `Ketik kata berawalan ${requiredPrefix} / ${requiredLastChar}…`
              : `Menunggu ${activePlayer?.displayName ?? 'pemain lain'}…`
          }
          autoFocus
          className="flex-1 rounded-xl bg-white border-2 border-[#24231F] px-4 py-2.5 text-sm font-bold disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!isMyTurn}
          className="temu-btn-primary rounded-xl px-5 py-2.5 text-xs font-extrabold disabled:opacity-50"
        >
          Kirim!
        </button>
      </form>

      <div className="flex flex-wrap justify-center gap-1.5 pt-2">
        {chain.map((w, i) => (
          <span key={`${w}-${i}`} className="rounded-full bg-[#F6E9D2] px-3 py-1 text-xs font-bold">
            {w}
          </span>
        ))}
      </div>
    </div>
  );
}
