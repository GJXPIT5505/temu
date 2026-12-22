import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Eraser, Send, CheckCircle2 } from 'lucide-react';
import type { GameComponentProps } from './ArcadeGames';
import { playTone } from './soundSynth';
import { DRAW_WORDS_ID, IMPOSTOR_PAIRS_ID, QUIZ_NUSANTARA_POOL } from './gameDecks';
import { getStageCount, pickFreshDeck, shuffleQuizOptions } from './gameUtils';

// ============================================================================
// 1. IMPOSTOR NUSANTARA — Authoritative Multiplayer + Multi-Stage Local Mode
// ============================================================================
export function ImpostorNusantaraGame({
  onFinish,
  mpSession,
  mpSecret,
  sendMpAction,
  currentUserName,
  sessionLength = 'medium',
}: GameComponentProps) {
  const totalStages = getStageCount(sessionLength, { short: 1, medium: 2, long: 4 });
  const [stageIdx, setStageIdx] = useState(0);
  const [stageScore, setStageScore] = useState(0);
  const [clueInput, setClueInput] = useState('');
  const [peekWord, setPeekWord] = useState(true);

  const [pairDeck] = useState(() => pickFreshDeck('impostor-nusantara', IMPOSTOR_PAIRS_ID, totalStages));
  const localPair = pairDeck[stageIdx % pairDeck.length] ?? IMPOSTOR_PAIRS_ID[0];
  const [localImpostorIdx, setLocalImpostorIdx] = useState(() => Math.floor(Math.random() * 4));
  const [localPhase, setLocalPhase] = useState<'clues' | 'vote'>('clues');
  const [localClues, setLocalClues] = useState<{ name: string; clue: string }[]>([]);

  useEffect(() => {
    if (mpSession) return;
    // Generate playful clues for the 3 Nusantara NPCs based on who is impostor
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
      { name: 'Nadia (Jogja)', clue: localImpostorIdx === 1 ? `Rasanya agak beda tipis… (${hintFor(impWord)})` : hintFor(wargaWord) },
      { name: 'Bagas (Bandung)', clue: localImpostorIdx === 2 ? 'Kayaknya ini manis gurih tapi bukan yang biasa.' : 'Paling mantap dinikmati bareng teman.' },
      { name: 'Daffa (Makassar)', clue: localImpostorIdx === 3 ? 'Aku sering pesan ini tapi versinya sedikit lain!' : 'Harganya ramah di kantong mahasiswa.' },
    ]);
  }, [mpSession, localPair, localImpostorIdx]);

  if (mpSession && sendMpAction) {
    const st = mpSession.state as {
      phase: 'clues' | 'vote' | 'reveal';
      clues: { userId: string; displayName: string; clue: string }[];
      votes: Record<string, string>;
      reveal?: { impostorId: string; wargaWon: boolean; citizenWord: string; impostorWord: string };
    };
    const myRole = String(mpSecret?.role ?? 'warga');
    const myWord = String(mpSecret?.word ?? 'Memuat…');

    return (
      <div className="space-y-5">
        <div className="rounded-3xl bg-[#264A3D] text-[#FFF7E8] border-2 border-[#24231F] p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-extrabold uppercase text-[#F4C66A]">Kartu Rahasia Server</span>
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
            <h3 className="text-sm font-extrabold">Babak Clue — Beri 1 petunjuk singkat!</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!clueInput.trim()) return;
                sendMpAction('submit-clue', { clue: clueInput });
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
            <h3 className="text-sm font-extrabold">Babak Voting — Siapa Impostor Nusantara?</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {mpSession.players.map((p) => (
                <button
                  key={p.userId}
                  onClick={() => sendMpAction('cast-vote', { targetId: p.userId })}
                  className="temu-card temu-card-interactive p-3.5 text-left flex items-center justify-between"
                >
                  <span className="font-extrabold text-sm">{p.displayName}</span>
                  <span className="rounded-lg bg-[#C96B45] text-[#FFF7E8] px-2.5 py-1 text-xs font-extrabold">
                    Vote!
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Solo / Local Interactive Mode
  const isMeImpostor = localImpostorIdx === 0;
  const myWord = isMeImpostor ? localPair[1] : localPair[0];
  const suspects = [
    { idx: 0, name: `${currentUserName} (Kamu)` },
    { idx: 1, name: 'Nadia (Jogja)' },
    { idx: 2, name: 'Bagas (Bandung)' },
    { idx: 3, name: 'Daffa (Makassar)' },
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
          <div className="text-2xl font-extrabold mt-1">
            {peekWord ? myWord : '••••••'}
          </div>
          <p className="text-xs text-[#FFF7E8]/75 mt-1">
            {isMeImpostor ? 'Ssst… Kamu Impostornya! Coba menyamar dengan clue cerdas.' : 'Temukan siapa yang punya kata berbeda!'}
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
          <p className="text-xs font-extrabold uppercase text-[#5C574D]">Clue dari Peserta Lain:</p>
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
// 2. GAMBAR & TEBAK — Real HTML5 Canvas Synced over Socket.IO
// ============================================================================
const COLORS = ['#24231F', '#C96B45', '#264A3D', '#F4C66A', '#2563EB', '#DC2626'];

export function GambarDanTebakGame({
  onFinish,
  mpSession,
  mpSecret,
  sendMpAction,
  currentUserId,
  sessionLength = 'medium',
}: GameComponentProps) {
  const soloRounds = getStageCount(sessionLength, { short: 3, medium: 5, long: 9 });
  const [soloDeck] = useState(() => pickFreshDeck('gambar-dan-tebak', DRAW_WORDS_ID, soloRounds));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  const [color, setColor] = useState('#24231F');
  const [size, setSize] = useState(5);
  const [guessInput, setGuessInput] = useState('');
  const [soloIdx, setSoloIdx] = useState(0);
  const [soloScore, setSoloScore] = useState(0);
  const [feedback, setFeedback] = useState('');

  const isDrawer = mpSession ? mpSession.turnUserId === currentUserId : true;
  const targetWord = mpSession
    ? String(mpSecret?.drawWord ?? mpSecret?.wordMask ?? '_ _ _ _')
    : soloDeck[soloIdx % soloDeck.length];

  // Replay strokes from MP server
  useEffect(() => {
    if (!mpSession || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const strokes = (mpSession.state.strokes as { x1: number; y1: number; x2: number; y2: number; color: string; size: number }[]) ?? [];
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
  }, [mpSession?.state?.strokes, mpSession]);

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
    // Skip micro-jitter (<3px) to keep canvas silky and cut MP Socket.IO traffic by ~70%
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
      sendMpAction('stroke', {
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
    if (mpSession && sendMpAction) sendMpAction('clear-canvas');
  };

  const handleSubmitGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guessInput.trim()) return;
    if (mpSession && sendMpAction) {
      sendMpAction('guess', { text: guessInput });
      setGuessInput('');
      return;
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

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#264A3D] text-[#FFF7E8] px-4 py-2.5 text-xs font-extrabold">
        <span>{isDrawer ? `🎨 Gambarlah: ${targetWord}` : `🤔 Tebak gambar (${targetWord})`}</span>
        <div className="flex items-center gap-2">
          {!mpSession && <span>Stage {soloIdx + 1}/{soloRounds} · Skor {soloScore}</span>}
          {mpSession && mpSession.hostId === currentUserId && (
            <button
              onClick={() => sendMpAction?.('next-round')}
              className="rounded-lg bg-[#F4C66A] text-[#24231F] px-2.5 py-1 text-[11px] font-extrabold"
            >
              Ronde Berikutnya →
            </button>
          )}
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={640}
        height={340}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerLeave={handleUp}
        className="w-full h-[300px] sm:h-[340px] rounded-3xl bg-white border-2 border-[#24231F] touch-none cursor-crosshair"
      />

      {isDrawer ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                style={{ backgroundColor: c }}
                className={`h-7 w-7 rounded-full border-2 ${color === c ? 'border-[#F4C66A] scale-110' : 'border-[#24231F]'}`}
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
            <button onClick={clearCanvas} className="temu-btn-secondary rounded-xl px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1">
              <Eraser className="h-3.5 w-3.5" /> Bersihkan
            </button>
          </div>
          {!mpSession && (
            <button onClick={handleSoloComplete} className="temu-btn-primary rounded-xl px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" /> Teman Berhasil Menebak (+100)
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmitGuess} className="flex gap-2">
          <input
            type="text"
            value={guessInput}
            onChange={(e) => setGuessInput(e.target.value)}
            placeholder="Ketik tebakanmu di sini…"
            className="flex-1 rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm"
          />
          <button type="submit" className="temu-btn-primary rounded-xl px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1">
            <Send className="h-3.5 w-3.5" /> Tebak
          </button>
        </form>
      )}
      {feedback && <p className="text-xs font-bold text-[#264A3D]">{feedback}</p>}
    </div>
  );
}

// ============================================================================
// 3. QUIZ NUSANTARA — Randomized Fresh Questions + Shuffled Options + Stages
// ============================================================================
export function QuizNusantaraGame({ onFinish, mpSession, sendMpAction, currentUserId, sessionLength = 'medium' }: GameComponentProps) {
  const totalQuestions = getStageCount(sessionLength, { short: 5, medium: 8, long: 14 });
  const [deck] = useState(() =>
    pickFreshDeck('quiz-nusantara', QUIZ_NUSANTARA_POOL, totalQuestions).map((item) => {
      const shuf = shuffleQuizOptions(item.options, item.answer);
      return { q: item.q, options: shuf.options, answer: shuf.answerIndex, fact: item.fact };
    })
  );
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(18);
  const [picked, setPicked] = useState<number | null>(null);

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
      question: string;
      options: string[];
      lastReveal?: { answerIndex: number; fact: string };
    };
    return (
      <div className="space-y-4">
        <div className="flex justify-between text-xs font-extrabold">
          <span>Soal #{(st.questionIndex ?? 0) + 1} (Authoritative Server)</span>
          {mpSession.hostId === currentUserId && (
            <button
              onClick={() => sendMpAction('next-question')}
              className="rounded-xl bg-[#F4C66A] border border-[#24231F] px-3 py-1"
            >
              Soal Berikutnya →
            </button>
          )}
        </div>
        <div className="rounded-3xl bg-[#264A3D] text-[#FFF7E8] p-6 text-lg font-extrabold">{st.question}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(st.options ?? []).map((opt, i) => (
            <button
              key={opt}
              onClick={() => sendMpAction('answer', { optionIndex: i })}
              className="temu-card temu-card-interactive p-4 text-left font-bold text-sm"
            >
              {String.fromCharCode(65 + i)}. {opt}
            </button>
          ))}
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
        onFinish(nextScore, `Wawasan Nusantara kamu mantap! ${deck.length} stage selesai · Skor: ${nextScore}.`, nextScore >= deck.length * 70);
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
// 4. SAMBUNG KATA — Rapid Indonesian Word-Chain Bomb Game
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

export function SambungKataGame({ onFinish, sessionLength = 'medium' }: GameComponentProps) {
  const targetChain = getStageCount(sessionLength, { short: 5, medium: 9, long: 15 });
  const [chain, setChain] = useState<string[]>(() => pickFreshDeck('sambung-kata', STARTER_WORDS, 1));
  const [input, setInput] = useState('');
  const [timeLeft, setTimeLeft] = useState(15);
  const [error, setError] = useState('');
  const [score, setScore] = useState(0);

  const lastWord = chain[chain.length - 1];
  const requiredPrefix = lastWord.slice(-2).toLowerCase();
  const requiredLastChar = lastWord.slice(-1).toLowerCase();

  useEffect(() => {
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
  }, [chain.length, score, onFinish]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
    const nextChain = [...chain, w];
    const nextScore = score + pts;
    setChain(nextChain);
    setScore(nextScore);
    setTimeLeft(15);
    setInput('');
    playTone(matchesTwo ? 760 : 580, 0.12, 'triangle', 0.14);
    if (nextChain.length - 1 >= targetChain) {
      onFinish(nextScore + 100, `Luar biasa! Kamu menuntaskan target ${targetChain} sambung kata beruntun!`, true);
    }
  };

  return (
    <div className="space-y-4 text-center">
      <div className="flex justify-between text-xs font-extrabold">
        <span className="rounded-xl bg-[#F4C66A] border border-[#24231F] px-3 py-1">
          Stage {chain.length - 1}/{targetChain} · Skor: {score}
        </span>
        <span className={`rounded-xl px-3 py-1 text-white ${timeLeft <= 5 ? 'bg-[#C96B45] animate-pulse' : 'bg-[#264A3D]'}`}>
          💣 {timeLeft}d
        </span>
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
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Ketik kata berawalan ${requiredPrefix} / ${requiredLastChar}…`}
          autoFocus
          className="flex-1 rounded-xl bg-white border-2 border-[#24231F] px-4 py-2.5 text-sm font-bold"
        />
        <button type="submit" className="temu-btn-primary rounded-xl px-5 py-2.5 text-xs font-extrabold">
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
