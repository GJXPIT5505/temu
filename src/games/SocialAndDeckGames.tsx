import React, { useEffect, useRef, useState } from 'react';
import { Volume2, Upload, Eye, EyeOff, ArrowUp, ArrowDown, Heart, Music, Sparkles, Check, X, Shuffle, Square } from 'lucide-react';
import type { GameId } from '../../shared/types';
import type { GameComponentProps } from './ArcadeGames';
import { playMelody, playSfx, playTone } from './soundSynth';
import { VoiceWaveAnimation } from '../components/Illustrations';
import {
  DAERAH_POOL,
  DEBAT_POOL,
  DEEP_TALK_POOL,
  EMOJI_POOL,
  HOT_SEAT_POOL,
  KARAOKE_POOL,
  MISSIONS_POOL,
  NONGKRONG_POLLS,
  RANKING_POOL,
  REBUS_POOL,
  SFX_POOL,
  SIAPA_AKU_POOL,
  SI_PALING_POOL,
  SONG_POOL,
  STORY_SCENARIOS,
  STORY_STARTERS_POOL,
  TABOO_POOL,
  TEBAK_KATA_POOL,
  TOD_POOL,
  WYR_POOL,
} from './gameDecks';
import {
  getMpSeed,
  getSharedMpState,
  getStageCount,
  pickFreshDeck,
  shuffleArray,
  shuffleQuizOptions,
  useSoloGameState,
} from './gameUtils';
import { isAnswerMatch } from '../../shared/answerMatch';

// Helper to resolve active turn player in Multiplayer
function getActiveTurnPlayer(mpSession: GameComponentProps['mpSession'], turnIdx: number) {
  if (!mpSession || mpSession.players.length === 0) return null;
  return mpSession.players[turnIdx % mpSession.players.length];
}

// 1. TEBAK KATA — Synchronized Stage, Clues, Fuzzy Matching & 3-Strike Reveal
function TebakKataGame({ onFinish, mpSession, sendMpAction, currentUserId, sessionLength = 'medium', soloSeed }: GameComponentProps) {
  const MAX_WRONG = 3;
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const count = getStageCount(effectiveLen, { short: 4, medium: 7, long: 12 });
  const [deck] = useState(() => pickFreshDeck('tebak-kata', TEBAK_KATA_POOL, count, mpSeed));

  const [localIdx, setLocalIdx] = useSoloGameState<number>('tebak-kata:idx', 0, !mpSession);
  const [localClueCount, setLocalClueCount] = useSoloGameState<number>('tebak-kata:clue', 1, !mpSession);
  const [localWrongCount, setLocalWrongCount] = useSoloGameState<number>('tebak-kata:wrong', 0, !mpSession);
  const [localRevealed, setLocalRevealed] = useState<string | null>(null);
  const [guess, setGuess] = useState('');
  const [score, setScore] = useSoloGameState<number>('tebak-kata:score', 0, !mpSession);
  const [msg, setMsg] = useState('');
  const advancingStageRef = useRef<number | null>(null);

  const shared = getSharedMpState(mpSession);
  const idx = mpSession ? Math.min(shared.stageIdx, deck.length - 1) : localIdx;
  const clueCount = mpSession ? Math.max(1, Number(shared.data.clueCount ?? 1)) : localClueCount;
  const wrongCount = mpSession ? Math.max(0, Number(shared.data.wrongCount ?? 0)) : localWrongCount;
  const revealedAnswer = mpSession ? String(shared.data.revealedAnswer ?? '') || null : localRevealed;
  const revealedBy = mpSession ? String(shared.data.revealedBy ?? '') : currentUserId;
  const current = deck[idx];
  const lastBanner = mpSession ? String(shared.data.lastBanner ?? '') : msg;

  const advanceAfterReveal = () => {
    if (advancingStageRef.current === idx) return;
    advancingStageRef.current = idx;
    const isLast = idx + 1 >= deck.length;
    setGuess('');
    if (mpSession && sendMpAction) {
      void sendMpAction('sync-state', {
        advanceStage: !isLast,
        resetData: {
          clueCount: 1,
          wrongCount: 0,
          revealedAnswer: '',
          revealedBy: '',
          lastBanner: `Jawaban soal sebelumnya: ${current.word}`,
        },
        finish: isLast,
      });
      return;
    }
    setLocalRevealed(null);
    setLocalWrongCount(0);
    setLocalClueCount(1);
    setMsg(`Jawaban soal sebelumnya: ${current.word}`);
    if (isLast) {
      onFinish(score, `Sesi ${deck.length} stage Tebak Kata selesai! Skor: ${score}`, score >= 200);
    } else {
      setLocalIdx((i) => i + 1);
    }
  };

  useEffect(() => {
    advancingStageRef.current = null;
  }, [idx]);

  useEffect(() => {
    if (!revealedAnswer) return;
    // In MP only the player who triggered the 3rd strike (or host) schedules the single auto-advance
    if (mpSession && revealedBy !== currentUserId && mpSession.hostId !== currentUserId) return;
    const t = window.setTimeout(() => advanceAfterReveal(), 2200);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealedAnswer, idx]);

  const handleOpenClue = () => {
    if (revealedAnswer) return;
    const nextClue = Math.min(current.clues.length, clueCount + 1);
    if (mpSession && sendMpAction) {
      void sendMpAction('sync-state', { patch: { clueCount: nextClue } });
    } else {
      setLocalClueCount(nextClue);
    }
  };

  const handleGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guess.trim() || revealedAnswer) return;
    if (isAnswerMatch(guess, current.word)) {
      const pts = 180 - (clueCount - 1) * 40;
      playTone(720, 0.14);
      setGuess('');
      if (mpSession && sendMpAction) {
        const isLast = idx + 1 >= deck.length;
        void sendMpAction('sync-state', {
          scoreDelta: pts,
          advanceStage: !isLast,
          resetData: {
            clueCount: 1,
            wrongCount: 0,
            revealedAnswer: '',
            revealedBy: '',
            lastBanner: `Jawaban benar: ${current.word} (+${pts})`,
          },
          finish: isLast,
        });
        return;
      }
      const nextScore = score + pts;
      setScore(nextScore);
      setLocalClueCount(1);
      setLocalWrongCount(0);
      setMsg(`Tepat! (${current.word}) +${pts} poin`);
      if (idx + 1 >= deck.length) {
        onFinish(nextScore, `Semua ${deck.length} stage Tebak Kata selesai dengan skor ${nextScore}!`, true);
      } else setLocalIdx((i) => i + 1);
    } else {
      playTone(210, 0.15, 'sawtooth');
      const nextWrong = wrongCount + 1;
      if (nextWrong >= MAX_WRONG) {
        setGuess('');
        if (mpSession && sendMpAction) {
          void sendMpAction('sync-state', {
            patch: {
              wrongCount: nextWrong,
              revealedAnswer: current.word,
              revealedBy: currentUserId,
              lastBanner: `3x salah! Jawabannya adalah ${current.word}. Lanjut ke soal berikutnya…`,
            },
          });
        } else {
          setLocalWrongCount(nextWrong);
          setLocalRevealed(current.word);
          setMsg('');
        }
      } else {
        const rem = MAX_WRONG - nextWrong;
        const hintMsg = `Belum pas! (Salah ${nextWrong}/${MAX_WRONG} · sisa ${rem} kesempatan). Coba buka clue tambahan atau tebak lagi.`;
        if (mpSession && sendMpAction) {
          void sendMpAction('sync-state', { patch: { wrongCount: nextWrong, lastBanner: hintMsg } });
        } else {
          setLocalWrongCount(nextWrong);
          setMsg(hintMsg);
        }
      }
    }
  };

  const handleSkip = () => {
    if (mpSession && sendMpAction) {
      const isLast = idx + 1 >= deck.length;
      void sendMpAction('sync-state', {
        advanceStage: !isLast,
        resetData: {
          clueCount: 1,
          wrongCount: 0,
          revealedAnswer: '',
          revealedBy: '',
          lastBanner: `Stage dilewati — jawaban: ${current.word}`,
        },
        finish: isLast,
      });
      return;
    }
    setLocalRevealed(null);
    setLocalWrongCount(0);
    if (idx + 1 >= deck.length) onFinish(score, `Sesi ${deck.length} stage selesai! Skor: ${score}`, score >= 200);
    else {
      setLocalIdx((i) => i + 1);
      setLocalClueCount(1);
      setMsg(`Jawaban sebelumnya: ${current.word}`);
    }
  };

  const remainingTries = Math.max(0, MAX_WRONG - wrongCount);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#FDF4DC] border border-[#F2DC9B] px-3.5 py-1">
            Stage {idx + 1}/{deck.length}
          </span>
          <span
            className={`rounded-full px-3 py-1 border ${
              remainingTries <= 1
                ? 'bg-[#FCE8E6] border-[#C96B45]/40 text-[#A84824]'
                : 'bg-white border-[#24231F]/15 text-[#24231F]'
            }`}
          >
            Kesempatan: {remainingTries}/{MAX_WRONG}
          </span>
        </div>
        <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">
          {mpSession ? 'Rebutan Kelompok' : `Skor: ${score}`}
        </span>
      </div>
      <div className="rounded-3xl bg-[#264A3D] text-[#FFFDF9] p-5 space-y-2.5">
        <p className="text-xs font-bold uppercase text-[#F4C66A]">Petunjuk Terbuka</p>
        {current.clues.slice(0, clueCount).map((c, i) => (
          <div key={c} className="rounded-xl bg-[#FFFDF9]/12 px-3.5 py-2 text-sm font-semibold">
            {i + 1}. {c}
          </div>
        ))}
        {clueCount < current.clues.length && !revealedAnswer && (
          <button onClick={handleOpenClue} className="text-xs font-bold text-[#F4C66A] underline">
            + Buka Clue Berikutnya (-40 bonus)
          </button>
        )}
      </div>

      {revealedAnswer ? (
        <div className="rounded-2xl bg-[#FDF4DC] border-2 border-[#C96B45]/50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold text-[#A84824]">Salah 3x! Jawabannya adalah:</p>
            <p className="text-lg font-black text-[#264A3D] tracking-wide mt-0.5">{revealedAnswer}</p>
            <p className="text-[11px] font-semibold text-[#6A6357]">Otomatis lanjut ke soal berikutnya…</p>
          </div>
          {(!mpSession || revealedBy === currentUserId || mpSession.hostId === currentUserId) && (
            <button
              type="button"
              onClick={advanceAfterReveal}
              className="temu-btn-primary rounded-full px-4 py-2 text-xs font-bold"
            >
              Lanjut →
            </button>
          )}
        </div>
      ) : (
        lastBanner && <p className="text-xs font-bold text-[#C96B45]">{lastBanner}</p>
      )}

      <form onSubmit={handleGuess} className="flex gap-2">
        <input
          value={guess}
          disabled={Boolean(revealedAnswer)}
          onChange={(e) => setGuess(e.target.value)}
          placeholder="Ketik tebakan katamu…"
          className="flex-1 rounded-xl bg-white border border-[#24231F]/20 px-3.5 py-2.5 text-sm font-bold disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={Boolean(revealedAnswer)}
          className="temu-btn-primary rounded-full px-5 py-2.5 text-xs font-bold disabled:opacity-50"
        >
          Tebak
        </button>
      </form>
      {(!mpSession || mpSession.hostId === currentUserId) && !revealedAnswer && (
        <button onClick={handleSkip} className="text-xs font-semibold text-[#6A6357] underline">
          Lewati stage ini →
        </button>
      )}
    </div>
  );
}

// 2. SIAPA AKU? — Synchronized Clues, Options & Answers
function SiapaAkuGame({ onFinish, mpSession, sendMpAction, currentUserId, sessionLength = 'medium', soloSeed }: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const count = getStageCount(effectiveLen, { short: 3, medium: 6, long: 10 });
  const [deck] = useState(() =>
    pickFreshDeck('siapa-aku', SIAPA_AKU_POOL, count, mpSeed).map((card, i) => ({
      ...card,
      options: shuffleArray(card.options, mpSeed !== undefined ? mpSeed + i * 19 : undefined),
    }))
  );
  const [localIdx, setLocalIdx] = useSoloGameState<number>('siapa-aku:idx', 0, !mpSession);
  const [localRevealed, setLocalRevealed] = useSoloGameState<number[]>('siapa-aku:rev', [0], !mpSession);
  const [score, setScore] = useSoloGameState<number>('siapa-aku:score', 0, !mpSession);

  const shared = getSharedMpState(mpSession);
  const idx = mpSession ? Math.min(shared.stageIdx, deck.length - 1) : localIdx;
  const revealed = mpSession
    ? Array.isArray(shared.data.revealed)
      ? (shared.data.revealed as number[])
      : [0]
    : localRevealed;
  const card = deck[idx];
  const myMpAnswer = mpSession ? (shared.answers[currentUserId] as string | undefined) : undefined;
  const answeredCount = mpSession ? Object.keys(shared.answers).length : 0;

  const revealQA = (i: number) => {
    if (revealed.includes(i)) return;
    playSfx('pop', 0.65);
    const next = [...revealed, i];
    if (mpSession && sendMpAction) {
      void sendMpAction('sync-state', { patch: { revealed: next } });
    } else {
      setLocalRevealed(next);
    }
  };

  const pickOption = (opt: string) => {
    const ok = opt === card.answer;
    const pts = ok ? Math.max(40, 150 - (revealed.length - 1) * 30) : 0;
    playTone(ok ? 700 : 220, 0.16);

    if (mpSession && sendMpAction) {
      if (myMpAnswer) return;
      const willAllAnswer = answeredCount + 1 >= mpSession.players.length;
      const isLast = idx + 1 >= deck.length;
      void sendMpAction('sync-state', {
        answer: opt,
        scoreDelta: pts,
        advanceStage: willAllAnswer && !isLast,
        resetData: willAllAnswer ? { revealed: [0] } : undefined,
        finish: willAllAnswer && isLast,
      });
      return;
    }

    const nextScore = score + pts;
    setScore(nextScore);
    if (idx + 1 >= deck.length) {
      onFinish(nextScore, `Kamu menyelesaikan ${deck.length} stage Siapa Aku dengan skor ${nextScore}!`, nextScore >= deck.length * 70);
    } else {
      setLocalIdx((i) => i + 1);
      setLocalRevealed([0]);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-2 text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] px-3.5 py-1">
          Stage {idx + 1}/{deck.length} {mpSession ? `· ${answeredCount}/${mpSession.players.length} menjawab` : ''}
        </span>
        {mpSession && mpSession.hostId === currentUserId ? (
          <button
            onClick={() =>
              void sendMpAction?.('sync-state', {
                advanceStage: idx + 1 < deck.length,
                resetData: { revealed: [0] },
                finish: idx + 1 >= deck.length,
              })
            }
            className="rounded-full bg-[#F4C66A] text-[#24231F] px-3.5 py-1"
          >
            Lanjut Stage →
          </button>
        ) : (
          <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">Skor: {score}</span>
        )}
      </div>
      <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 p-5 space-y-2.5">
        <p className="text-xs font-bold text-[#C96B45]">Tanya Jawab Ya/Tidak — Klik untuk bertanya:</p>
        {card.qa.map((item, i) => {
          const isOpen = revealed.includes(i);
          return (
            <button
              key={item.q}
              onClick={() => revealQA(i)}
              className="w-full text-left rounded-xl bg-white border border-[#24231F]/12 px-3.5 py-2.5 text-xs font-bold flex justify-between items-center"
            >
              <span>{item.q}</span>
              <span className="rounded-full bg-[#FDF4DC] px-2.5 py-0.5 text-[11px] font-bold">
                {isOpen ? item.a : 'Tanya'}
              </span>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {card.options.map((opt) => (
          <button
            key={opt}
            disabled={Boolean(myMpAnswer)}
            onClick={() => pickOption(opt)}
            className={`rounded-2xl py-3 text-xs font-bold transition ${
              myMpAnswer === opt ? 'bg-[#264A3D] text-[#FFFDF9]' : 'temu-btn-secondary disabled:opacity-60'
            }`}
          >
            Aku adalah {opt}!
          </button>
        ))}
      </div>
    </div>
  );
}

// 3. TRUTH OR DARE — Synchronized Rotating Turn & Shared Active Card
function TruthOrDareGame({ onFinish, mpSession, sendMpAction, currentUserId, sessionLength = 'medium', soloSeed }: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const targetCards = getStageCount(effectiveLen, { short: 4, medium: 7, long: 12 });
  const [truthPool] = useState(() => pickFreshDeck('tod-truth', TOD_POOL.truth, targetCards + 6, mpSeed));
  const [darePool] = useState(() => pickFreshDeck('tod-dare', TOD_POOL.dare, targetCards + 6, mpSeed));

  const [localCard, setLocalCard] = useSoloGameState<{ type: 'truth' | 'dare'; text: string } | null>('tod:card', null, !mpSession);
  const [localDrawIdx, setLocalDrawIdx] = useSoloGameState<number>('tod:draw', 0, !mpSession);
  const [localCompleted, setLocalCompleted] = useSoloGameState<number>('tod:comp', 0, !mpSession);
  const [score, setScore] = useSoloGameState<number>('tod:score', 0, !mpSession);

  const shared = getSharedMpState(mpSession);
  const activePlayer = getActiveTurnPlayer(mpSession, shared.turnIdx);
  const isMyTurn = !mpSession || mpSession.players.length <= 1 || activePlayer?.userId === currentUserId;
  const completed = mpSession ? shared.stageIdx : localCompleted;
  const drawIdx = mpSession ? Number(shared.data.drawIdx ?? 0) : localDrawIdx;
  const card = mpSession
    ? (shared.data.card as { type: 'truth' | 'dare'; text: string } | null) ?? null
    : localCard;

  const draw = (type: 'truth' | 'dare') => {
    if (!isMyTurn) return;
    playSfx('pop', 0.8);
    const list = type === 'truth' ? truthPool : darePool;
    const picked = { type, text: list[drawIdx % list.length] };
    if (mpSession && sendMpAction) {
      void sendMpAction('sync-state', { patch: { card: picked, drawIdx: drawIdx + 1 } });
    } else {
      setLocalCard(picked);
      setLocalDrawIdx((d) => d + 1);
    }
  };

  const completeCard = () => {
    playSfx('correct', 0.85);
    if (mpSession && sendMpAction) {
      const done = completed + 1 >= targetCards;
      void sendMpAction('sync-state', {
        scoreDelta: 80,
        advanceStage: !done,
        resetData: { card: null, drawIdx: drawIdx + 1 },
        finish: done,
      });
      return;
    }
    const nextS = score + 80;
    const nextC = localCompleted + 1;
    setScore(nextS);
    setLocalCompleted(nextC);
    setLocalCard(null);
    if (nextC >= targetCards) onFinish(nextS, `Hebat! Kamu menuntaskan ${targetCards} kartu Truth or Dare!`, true);
  };

  return (
    <div className="space-y-5 text-center">
      <div className="flex flex-wrap justify-between gap-2 text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] px-3.5 py-1">
          Stage {Math.min(completed + 1, targetCards)}/{targetCards}
        </span>
        {mpSession && activePlayer ? (
          <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">
            Giliran: {activePlayer.displayName} {isMyTurn ? '(Kamu!)' : ''}
          </span>
        ) : (
          <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">Skor Keberanian: {score}</span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
        <button
          disabled={!isMyTurn}
          onClick={() => draw('truth')}
          className="temu-btn-forest rounded-full py-3.5 text-sm font-bold disabled:opacity-50"
        >
          Pilih TRUTH
        </button>
        <button
          disabled={!isMyTurn}
          onClick={() => draw('dare')}
          className="temu-btn-primary rounded-full py-3.5 text-sm font-bold disabled:opacity-50"
        >
          Pilih DARE
        </button>
      </div>

      {card ? (
        <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 p-6 space-y-4">
          <span className="inline-block rounded-full bg-[#F4C66A] px-3.5 py-0.5 text-xs font-extrabold uppercase">
            {card.type} {mpSession && activePlayer ? `· Untuk ${activePlayer.displayName}` : ''}
          </span>
          <p className="text-lg font-extrabold leading-snug">{card.text}</p>
          {(isMyTurn || mpSession?.hostId === currentUserId) && (
            <div className="flex justify-center gap-3">
              <button onClick={completeCard} className="temu-btn-forest rounded-full px-5 py-2 text-xs font-bold">
                Selesai (+80) &amp; Ganti Giliran
              </button>
              <button onClick={() => draw(card.type)} className="temu-btn-secondary rounded-full px-4 py-2 text-xs font-bold">
                Acak Kartu Lain
              </button>
            </div>
          )}
        </div>
      ) : (
        mpSession &&
        activePlayer && (
          <p className="text-xs font-semibold text-[#6A6357]">
            {isMyTurn ? 'Pilih TRUTH atau DARE untuk membuka kartu!' : `Menunggu ${activePlayer.displayName} memilih Truth atau Dare…`}
          </p>
        )
      )}
    </div>
  );
}

// 4. KATA TERLARANG — Rotating Explainer (only explainer sees the secret word + forbidden words!)
function KataTerlarangGame({ onFinish, mpSession, sendMpAction, currentUserId, sessionLength = 'medium', soloSeed }: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const totalSec = effectiveLen === 'short' ? 35 : effectiveLen === 'long' ? 90 : 55;
  const mpTargetCards = getStageCount(effectiveLen, { short: 5, medium: 8, long: 14 });
  const [deck] = useState(() => pickFreshDeck('kata-terlarang', TABOO_POOL, TABOO_POOL.length, mpSeed));
  const [localIdx, setLocalIdx] = useSoloGameState<number>('taboo:idx', 0, !mpSession);
  const [score, setScore] = useSoloGameState<number>('taboo:score', 0, !mpSession);
  const [timeLeft, setTimeLeft] = useState(totalSec);

  const shared = getSharedMpState(mpSession);
  const idx = mpSession ? shared.stageIdx : localIdx;
  const card = deck[idx % deck.length];
  const explainer = getActiveTurnPlayer(mpSession, shared.turnIdx);
  const isExplainer = !mpSession || mpSession.players.length <= 1 || explainer?.userId === currentUserId;

  useEffect(() => {
    if (mpSession) return;
    const iv = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(iv);
          onFinish(score, `Waktu habis! Kamu melewati ${localIdx} kartu dengan skor ${score}.`, score >= 150);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [score, localIdx, onFinish, mpSession]);

  const handleStep = (success: boolean) => {
    playSfx(success ? 'correct' : 'wrong', 0.85);
    if (mpSession && sendMpAction) {
      const done = idx + 1 >= mpTargetCards;
      void sendMpAction('sync-state', {
        scoreDelta: success ? 100 : -30,
        advanceStage: !done,
        finish: done,
      });
      return;
    }
    setScore((s) => Math.max(0, s + (success ? 100 : -30)));
    setLocalIdx((i) => i + 1);
  };

  return (
    <div className="space-y-4 text-center">
      <div className="flex flex-wrap justify-between gap-2 text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] px-3.5 py-1">
          Kartu #{idx + 1} {mpSession ? `/ ${mpTargetCards}` : `· Skor: ${score}`}
        </span>
        {mpSession && explainer ? (
          <span className="rounded-full bg-[#24231F] text-[#FFFDF9] px-3.5 py-1">
            Penjelas: {explainer.displayName} {isExplainer ? '(Kamu!)' : ''}
          </span>
        ) : (
          <span className="rounded-full bg-[#24231F] text-[#FFFDF9] px-3.5 py-1">⏱️ {timeLeft}d</span>
        )}
      </div>

      {isExplainer ? (
        <>
          <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 p-6 max-w-md mx-auto">
            <span className="text-[11px] font-bold uppercase text-[#6A6357]">Jelaskan Kata Ini ke Kelompokmu</span>
            <div className="text-3xl font-extrabold text-[#264A3D] mt-1">{card.target}</div>
            <div className="mt-4 pt-4 border-t border-[#24231F]/10">
              <p className="text-xs font-bold text-[#C96B45] mb-2">JANGAN SEBUT KATA INI:</p>
              <div className="flex justify-center flex-wrap gap-2">
                {card.forbidden.map((f) => (
                  <span key={f} className="rounded-full bg-[#FCEEEF] border border-[#F1C5CE] px-3.5 py-1 text-xs font-bold">
                    {f}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-center gap-3">
            <button
              onClick={() => handleStep(false)}
              className="rounded-full bg-[#FCEEEF] border border-[#F1C5CE] px-5 py-2.5 text-xs font-bold text-[#C96B45]"
            >
              Kena Tabu (-30)
            </button>
            <button onClick={() => handleStep(true)} className="temu-btn-forest rounded-full px-6 py-2.5 text-xs font-bold">
              Berhasil Ditebak (+100)
            </button>
          </div>
        </>
      ) : (
        <div className="rounded-3xl bg-[#264A3D] text-[#FFFDF9] p-8 max-w-md mx-auto space-y-2">
          <div className="text-xs font-bold uppercase text-[#F4C66A]">Giliran Menebak!</div>
          <p className="text-base font-extrabold">
            Dengarkan {explainer?.displayName} menjelaskan kata rahasianya di Voice Room, lalu tebak bersama!
          </p>
          <p className="text-xs opacity-75">Peran penjelas otomatis bergantian tiap kartu.</p>
        </div>
      )}
    </div>
  );
}

// 5. RANKING TEMAN — Synchronized Prompt & Live Group Rankings
function RankingTemanGame({ onFinish, mpSession, sendMpAction, currentUserId, sessionLength = 'medium', soloSeed }: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const count = getStageCount(effectiveLen, { short: 3, medium: 5, long: 8 });
  const [deck] = useState(() =>
    pickFreshDeck('ranking-teman', RANKING_POOL, count, mpSeed).map((p, i) => ({
      prompt: p.prompt,
      items: shuffleArray(p.items, mpSeed !== undefined ? mpSeed + i * 31 : undefined),
    }))
  );
  const [localIdx, setLocalIdx] = useSoloGameState<number>('ranking:idx', 0, !mpSession);
  const shared = getSharedMpState(mpSession);
  const pIdx = mpSession ? Math.min(shared.stageIdx, deck.length - 1) : localIdx;

  const [order, setOrder] = useState<string[]>(deck[pIdx]?.items ?? deck[0].items);
  const [score, setScore] = useSoloGameState<number>('ranking:score', 0, !mpSession);

  useEffect(() => {
    setOrder(deck[pIdx].items);
  }, [pIdx, deck]);

  const mySubmitted = Boolean(mpSession && shared.answers[currentUserId]);
  const submittedCount = mpSession ? Object.keys(shared.answers).length : 0;

  const move = (index: number, delta: -1 | 1) => {
    if (mySubmitted) return;
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    playSfx('tick', 0.5);
    const copy = [...order];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setOrder(copy);
  };

  const lockRanking = () => {
    playSfx('correct', 0.8);
    if (mpSession && sendMpAction) {
      const willAllFinish = submittedCount + 1 >= mpSession.players.length;
      const isLast = pIdx + 1 >= deck.length;
      void sendMpAction('sync-state', {
        answer: order[0],
        scoreDelta: 120,
        advanceStage: willAllFinish && !isLast,
        finish: willAllFinish && isLast,
      });
      return;
    }
    const nextScore = score + 120;
    setScore(nextScore);
    if (pIdx + 1 >= deck.length) {
      onFinish(nextScore, `Semua ${deck.length} stage ranking selesai! #1 pilihan terakhir: "${order[0]}".`, true);
    } else {
      setLocalIdx(pIdx + 1);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between text-xs font-bold text-[#6A6357]">
        <span>
          Stage {pIdx + 1}/{deck.length}{' '}
          {mpSession ? `· ${submittedCount}/${mpSession.players.length} terkunci` : ''}
        </span>
        {mpSession && mpSession.hostId === currentUserId ? (
          <button
            onClick={() =>
              void sendMpAction?.('sync-state', {
                advanceStage: pIdx + 1 < deck.length,
                finish: pIdx + 1 >= deck.length,
              })
            }
            className="text-[#C96B45] font-extrabold underline"
          >
            Lanjut Stage →
          </button>
        ) : (
          <span>Skor: {score}</span>
        )}
      </div>
      <div className="rounded-2xl bg-[#264A3D] text-[#FFFDF9] p-4 text-sm font-bold">{deck[pIdx].prompt}</div>
      <div className="space-y-2.5">
        {order.map((item, i) => (
          <div key={item} className="temu-card p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FDF4DC] border border-[#F2DC9B] font-extrabold text-sm">
                #{i + 1}
              </span>
              <span className="text-sm font-bold">{item}</span>
            </div>
            <div className="flex gap-1">
              <button onClick={() => move(i, -1)} className="rounded-lg bg-[#FFF7E8] border p-1.5" aria-label="Naik">
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button onClick={() => move(i, 1)} className="rounded-lg bg-[#FFF7E8] border p-1.5" aria-label="Turun">
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
      <button
        disabled={mySubmitted}
        onClick={lockRanking}
        className="w-full temu-btn-primary rounded-full py-3 text-sm font-bold disabled:opacity-55"
      >
        {mySubmitted ? 'Peringkat Terkunci! Menunggu teman lain…' : 'Kunci Peringkat & Lanjut!'}
      </button>
    </div>
  );
}

// 6. TEBAK EMOJI — Synchronized Questions, Shuffled Options & Group Progression
function TebakEmojiGame({ onFinish, mpSession, sendMpAction, currentUserId, sessionLength = 'medium', soloSeed }: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const count = getStageCount(effectiveLen, { short: 5, medium: 8, long: 14 });
  const [deck] = useState(() =>
    pickFreshDeck('tebak-emoji', EMOJI_POOL, count, mpSeed).map((it, idx) => {
      const shuf = shuffleQuizOptions(it.options, it.ans, mpSeed !== undefined ? mpSeed + idx * 17 : undefined);
      return { emoji: it.emoji, options: shuf.options, ans: shuf.answerIndex };
    })
  );
  const [localIdx, setLocalIdx] = useSoloGameState<number>('emoji:idx', 0, !mpSession);
  const [score, setScore] = useSoloGameState<number>('emoji:score', 0, !mpSession);

  const shared = getSharedMpState(mpSession);
  const idx = mpSession ? Math.min(shared.stageIdx, deck.length - 1) : localIdx;
  const item = deck[idx];
  const myAnswer = mpSession ? (shared.answers[currentUserId] as number | undefined) : undefined;
  const answeredCount = mpSession ? Object.keys(shared.answers).length : 0;

  const pick = (i: number) => {
    const ok = i === item.ans;
    playTone(ok ? 720 : 210, 0.14);
    if (mpSession && sendMpAction) {
      if (myAnswer !== undefined) return;
      const allDone = answeredCount + 1 >= mpSession.players.length;
      const isLast = idx + 1 >= deck.length;
      void sendMpAction('sync-state', {
        answer: i,
        scoreDelta: ok ? 100 : 0,
        advanceStage: allDone && !isLast,
        finish: allDone && isLast,
      });
      return;
    }
    const next = score + (ok ? 100 : 0);
    setScore(next);
    if (idx + 1 >= deck.length) onFinish(next, `Skor Tebak Emoji (${deck.length} stage): ${next}/${deck.length * 100}!`, next >= deck.length * 60);
    else setLocalIdx((k) => k + 1);
  };

  return (
    <div className="space-y-5 text-center">
      <div className="flex flex-wrap justify-between gap-2 text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] px-3.5 py-1">
          Stage {idx + 1}/{deck.length} {mpSession ? `· ${answeredCount}/${mpSession.players.length} menjawab` : ''}
        </span>
        {mpSession && mpSession.hostId === currentUserId ? (
          <button
            onClick={() =>
              void sendMpAction?.('sync-state', {
                advanceStage: idx + 1 < deck.length,
                finish: idx + 1 >= deck.length,
              })
            }
            className="rounded-full bg-[#F4C66A] text-[#24231F] px-3.5 py-1"
          >
            Soal Berikutnya →
          </button>
        ) : (
          <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">Skor {score}</span>
        )}
      </div>
      <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 py-8 text-5xl tracking-widest">
        {item.emoji}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {item.options.map((o, i) => (
          <button
            key={o}
            disabled={myAnswer !== undefined}
            onClick={() => pick(i)}
            className={`rounded-2xl py-3.5 text-sm font-bold transition ${
              myAnswer === i ? 'bg-[#264A3D] text-[#FFFDF9]' : 'temu-btn-secondary disabled:opacity-60'
            }`}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

// 7. WOULD YOU RATHER — Real Synchronized Group Poll Percentages!
function WouldYouRatherGame({ onFinish, mpSession, sendMpAction, currentUserId, sessionLength = 'medium', soloSeed }: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const count = getStageCount(effectiveLen, { short: 4, medium: 7, long: 12 });
  const [deck] = useState(() => pickFreshDeck('would-you-rather', WYR_POOL, count, mpSeed));
  const [localIdx, setLocalIdx] = useSoloGameState<number>('wyr:idx', 0, !mpSession);
  const [localChosen, setLocalChosen] = useSoloGameState<'a' | 'b' | null>('wyr:chosen', null, !mpSession);

  const shared = getSharedMpState(mpSession);
  const idx = mpSession ? Math.min(shared.stageIdx, deck.length - 1) : localIdx;
  const item = deck[idx];

  const chosen = mpSession ? ((shared.votes[currentUserId] as 'a' | 'b' | undefined) ?? null) : localChosen;
  const voteEntries = Object.values(shared.votes);
  const votesA = voteEntries.filter((v) => v === 'a').length;
  const votesB = voteEntries.filter((v) => v === 'b').length;
  const totalVotes = votesA + votesB;
  const pctA = mpSession && totalVotes > 0 ? Math.round((votesA / totalVotes) * 100) : item.pctA;

  const choose = (val: 'a' | 'b') => {
    playSfx(val === 'a' ? 'pop' : 'pop2', 0.8);
    if (mpSession && sendMpAction) {
      void sendMpAction('sync-state', { vote: val, scoreDelta: chosen ? 0 : 50 });
    } else {
      setLocalChosen(val);
    }
  };

  return (
    <div className="space-y-4">
      <div className="text-xs font-extrabold text-center text-[#6A6357]">
        Stage {idx + 1}/{deck.length} {mpSession ? `· ${totalVotes}/${mpSession.players.length} memilih` : ''}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          onClick={() => choose('a')}
          className={`rounded-3xl p-6 border-2 text-left transition ${
            chosen === 'a' ? 'bg-[#C96B45] text-[#FFFDF9] border-[#C96B45]' : 'bg-[#FFF5EF] border-[#F0C8B5] hover:border-[#C96B45]'
          }`}
        >
          <span className="text-xs font-bold uppercase opacity-75">Pilihan A</span>
          <p className="mt-2 text-base font-extrabold">{item.a}</p>
          {chosen && (
            <div className="mt-3 text-xl font-extrabold">
              {pctA}% {mpSession ? `(${votesA} suara)` : 'memilih ini'}
            </div>
          )}
        </button>
        <button
          onClick={() => choose('b')}
          className={`rounded-3xl p-6 border-2 text-left transition ${
            chosen === 'b' ? 'bg-[#264A3D] text-[#FFFDF9] border-[#264A3D]' : 'bg-[#F2F8F4] border-[#BBD9C6] hover:border-[#264A3D]'
          }`}
        >
          <span className="text-xs font-bold uppercase opacity-75">Pilihan B</span>
          <p className="mt-2 text-base font-extrabold">{item.b}</p>
          {chosen && (
            <div className="mt-3 text-xl font-extrabold">
              {100 - pctA}% {mpSession ? `(${votesB} suara)` : 'memilih ini'}
            </div>
          )}
        </button>
      </div>
      {chosen && (!mpSession || mpSession.hostId === currentUserId || totalVotes >= mpSession.players.length) && (
        <button
          onClick={() => {
            if (mpSession && sendMpAction) {
              const isLast = idx + 1 >= deck.length;
              void sendMpAction('sync-state', { advanceStage: !isLast, finish: isLast });
              return;
            }
            if (idx + 1 >= deck.length) onFinish(deck.length * 50, `Semua ${deck.length} dilema Nusantara sudah kamu pilih!`, true);
            else {
              setLocalIdx((i) => i + 1);
              setLocalChosen(null);
            }
          }}
          className="w-full temu-btn-primary rounded-full py-3 text-sm font-bold"
        >
          {idx + 1 >= deck.length ? 'Lihat Ringkasan' : 'Dilema Berikutnya →'}
        </button>
      )}
    </div>
  );
}

// 8. TEBAK LAGU — Synchronized Melody & Group Answers
function TebakLaguGame({ onFinish, mpSession, sendMpAction, currentUserId, sessionLength = 'medium', soloSeed }: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const count = getStageCount(effectiveLen, { short: 3, medium: 5, long: 8 });
  const [deck] = useState(() =>
    pickFreshDeck('tebak-lagu', SONG_POOL, count, mpSeed).map((s, i) => ({
      ...s,
      options: shuffleArray(s.options, mpSeed !== undefined ? mpSeed + i * 23 : undefined),
    }))
  );
  const [localIdx, setLocalIdx] = useSoloGameState<number>('lagu:idx', 0, !mpSession);
  const [score, setScore] = useSoloGameState<number>('lagu:score', 0, !mpSession);
  const [customAudioUrl, setCustomAudioUrl] = useState<string | null>(null);

  const shared = getSharedMpState(mpSession);
  const idx = mpSession ? Math.min(shared.stageIdx, deck.length - 1) : localIdx;
  const song = deck[idx];
  const myAnswer = mpSession ? (shared.answers[currentUserId] as string | undefined) : undefined;
  const answeredCount = mpSession ? Object.keys(shared.answers).length : 0;

  return (
    <div className="space-y-4 text-center">
      <div className="flex flex-wrap justify-between gap-2 text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] px-3.5 py-1">
          Stage {idx + 1}/{deck.length} {mpSession ? `· ${answeredCount}/${mpSession.players.length} menjawab` : ''}
        </span>
        {mpSession && mpSession.hostId === currentUserId ? (
          <button
            onClick={() =>
              void sendMpAction?.('sync-state', {
                advanceStage: idx + 1 < deck.length,
                finish: idx + 1 >= deck.length,
              })
            }
            className="rounded-full bg-[#F4C66A] text-[#24231F] px-3.5 py-1"
          >
            Lagu Berikutnya →
          </button>
        ) : (
          <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">Skor: {score}</span>
        )}
      </div>
      <div className="rounded-3xl bg-[#264A3D] text-[#FFFDF9] p-6 space-y-3">
        <Music className="h-8 w-8 mx-auto text-[#F4C66A]" />
        <p className="text-xs text-[#FFFDF9]/80">Melodi bebas royalti dimainkan dengan warm electric-piano Web Audio:</p>
        <button
          onClick={() => playMelody(song.notes, 250)}
          className="rounded-full bg-[#F4C66A] text-[#24231F] px-6 py-2.5 text-sm font-extrabold inline-flex items-center gap-2"
        >
          <Volume2 className="h-4 w-4" /> Putar Cuplikan Melodi
        </button>
        <div className="pt-2 border-t border-[#FFFDF9]/15">
          <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#F4C66A] cursor-pointer hover:underline">
            <Upload className="h-3.5 w-3.5" /> Atau unggah audio lokalmu sendiri (mode Host)
            <input
              type="file"
              accept="audio/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setCustomAudioUrl(URL.createObjectURL(f));
              }}
              className="hidden"
            />
          </label>
          {customAudioUrl && <audio controls src={customAudioUrl} className="mx-auto mt-2 h-8" />}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {song.options.map((opt) => (
          <button
            key={opt}
            disabled={Boolean(myAnswer)}
            onClick={() => {
              const ok = opt === song.title;
              playTone(ok ? 740 : 200, 0.15);
              if (mpSession && sendMpAction) {
                const allDone = answeredCount + 1 >= mpSession.players.length;
                const isLast = idx + 1 >= deck.length;
                void sendMpAction('sync-state', {
                  answer: opt,
                  scoreDelta: ok ? 120 : 0,
                  advanceStage: allDone && !isLast,
                  finish: allDone && isLast,
                });
                return;
              }
              const next = score + (ok ? 120 : 0);
              setScore(next);
              if (idx + 1 >= deck.length) onFinish(next, `Skor Tebak Lagu (${deck.length} stage): ${next}!`, next >= deck.length * 70);
              else setLocalIdx((i) => i + 1);
            }}
            className={`rounded-2xl py-3 text-xs font-bold transition ${
              myAnswer === opt ? 'bg-[#264A3D] text-[#FFFDF9]' : 'temu-btn-secondary disabled:opacity-60'
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}

// 9. TEBAK GAMBAR — Synchronized Rebus Visual Race, Fuzzy Matching & 3-Strike Reveal
function TebakGambarGame({ onFinish, mpSession, sendMpAction, currentUserId, sessionLength = 'medium', soloSeed }: GameComponentProps) {
  const MAX_WRONG = 3;
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const count = getStageCount(effectiveLen, { short: 4, medium: 7, long: 12 });
  const [deck] = useState(() => pickFreshDeck('tebak-gambar', REBUS_POOL, count, mpSeed));
  const [localIdx, setLocalIdx] = useSoloGameState<number>('rebus:idx', 0, !mpSession);
  const [input, setInput] = useState('');
  const [localShowHint, setLocalShowHint] = useSoloGameState<boolean>('rebus:hint', false, !mpSession);
  const [localWrongCount, setLocalWrongCount] = useSoloGameState<number>('rebus:wrong', 0, !mpSession);
  const [localRevealed, setLocalRevealed] = useState<string | null>(null);
  const [score, setScore] = useSoloGameState<number>('rebus:score', 0, !mpSession);
  const [err, setErr] = useState('');
  const advancingStageRef = useRef<number | null>(null);

  const shared = getSharedMpState(mpSession);
  const idx = mpSession ? Math.min(shared.stageIdx, deck.length - 1) : localIdx;
  const showHint = mpSession ? Boolean(shared.data.showHint) : localShowHint;
  const wrongCount = mpSession ? Math.max(0, Number(shared.data.wrongCount ?? 0)) : localWrongCount;
  const revealedAnswer = mpSession ? String(shared.data.revealedAnswer ?? '') || null : localRevealed;
  const revealedBy = mpSession ? String(shared.data.revealedBy ?? '') : currentUserId;
  const lastBanner = mpSession ? String(shared.data.lastBanner ?? '') : err;
  const item = deck[idx];

  const advanceAfterReveal = () => {
    if (advancingStageRef.current === idx) return;
    advancingStageRef.current = idx;
    const isLast = idx + 1 >= deck.length;
    setInput('');
    if (mpSession && sendMpAction) {
      void sendMpAction('sync-state', {
        advanceStage: !isLast,
        resetData: {
          showHint: false,
          wrongCount: 0,
          revealedAnswer: '',
          revealedBy: '',
          lastBanner: `Jawaban soal sebelumnya: ${item.answer}`,
        },
        finish: isLast,
      });
      return;
    }
    setLocalRevealed(null);
    setLocalWrongCount(0);
    setLocalShowHint(false);
    setErr(`Jawaban soal sebelumnya: ${item.answer}`);
    if (isLast) onFinish(score, `Tebak gambar selesai! Skor: ${score}`, score >= 160);
    else setLocalIdx((i) => i + 1);
  };

  useEffect(() => {
    advancingStageRef.current = null;
  }, [idx]);

  useEffect(() => {
    if (!revealedAnswer) return;
    if (mpSession && revealedBy !== currentUserId && mpSession.hostId !== currentUserId) return;
    const t = window.setTimeout(() => advanceAfterReveal(), 2200);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealedAnswer, idx]);

  const check = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || revealedAnswer) return;
    if (isAnswerMatch(input, item.answer)) {
      const pts = showHint ? 80 : 120;
      setInput('');
      setErr('');
      playSfx('correct', 0.85);
      if (mpSession && sendMpAction) {
        const isLast = idx + 1 >= deck.length;
        void sendMpAction('sync-state', {
          scoreDelta: pts,
          advanceStage: !isLast,
          resetData: {
            showHint: false,
            wrongCount: 0,
            revealedAnswer: '',
            revealedBy: '',
            lastBanner: `Benar! (${item.answer}) +${pts}`,
          },
          finish: isLast,
        });
        return;
      }
      const next = score + pts;
      setScore(next);
      setLocalShowHint(false);
      setLocalWrongCount(0);
      setErr(`Tepat! (${item.answer}) +${pts} poin`);
      if (idx + 1 >= deck.length) onFinish(next, `Semua ${deck.length} stage Tebak Gambar terpecahkan! Skor: ${next}`, true);
      else setLocalIdx((i) => i + 1);
    } else {
      playSfx('wrong', 0.7);
      const nextWrong = wrongCount + 1;
      if (nextWrong >= MAX_WRONG) {
        setInput('');
        if (mpSession && sendMpAction) {
          void sendMpAction('sync-state', {
            patch: {
              wrongCount: nextWrong,
              revealedAnswer: item.answer,
              revealedBy: currentUserId,
              lastBanner: `3x salah! Jawabannya adalah ${item.answer}.`,
            },
          });
        } else {
          setLocalWrongCount(nextWrong);
          setLocalRevealed(item.answer);
          setErr('');
        }
      } else {
        const rem = MAX_WRONG - nextWrong;
        const msgText = `Belum tepat! (Salah ${nextWrong}/${MAX_WRONG} · sisa ${rem} kesempatan) — perhatikan gabungan ikonnya.`;
        if (mpSession && sendMpAction) {
          void sendMpAction('sync-state', { patch: { wrongCount: nextWrong, lastBanner: msgText } });
        } else {
          setLocalWrongCount(nextWrong);
          setErr(msgText);
        }
      }
    }
  };

  const remainingTries = Math.max(0, MAX_WRONG - wrongCount);

  return (
    <div className="space-y-4 text-center">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#FDF4DC] px-3.5 py-1">Stage {idx + 1}/{deck.length}</span>
          <span
            className={`rounded-full px-3 py-1 border ${
              remainingTries <= 1
                ? 'bg-[#FCE8E6] border-[#C96B45]/40 text-[#A84824]'
                : 'bg-white border-[#24231F]/15 text-[#24231F]'
            }`}
          >
            Kesempatan: {remainingTries}/{MAX_WRONG}
          </span>
        </div>
        <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">
          {mpSession ? 'Rebutan Cepat' : `Skor ${score}`}
        </span>
      </div>
      <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 p-8">
        <div className="text-4xl font-extrabold">{item.visual}</div>
        {showHint ? (
          <p className="mt-3 text-xs font-bold text-[#264A3D]">Hint: {item.hint}</p>
        ) : (
          !revealedAnswer && (
            <button
              onClick={() => {
                if (mpSession && sendMpAction) void sendMpAction('sync-state', { patch: { showHint: true } });
                else setLocalShowHint(true);
              }}
              className="mt-3 text-xs font-bold text-[#C96B45] underline"
            >
              Buka Hint (-40 poin)
            </button>
          )
        )}
      </div>

      {revealedAnswer ? (
        <div className="rounded-2xl bg-[#FDF4DC] border-2 border-[#C96B45]/50 p-4 text-left flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold text-[#A84824]">Salah 3x! Jawabannya adalah:</p>
            <p className="text-lg font-black text-[#264A3D] tracking-wide mt-0.5">{revealedAnswer}</p>
            <p className="text-[11px] font-semibold text-[#6A6357]">Otomatis lanjut ke soal berikutnya…</p>
          </div>
          {(!mpSession || revealedBy === currentUserId || mpSession.hostId === currentUserId) && (
            <button
              type="button"
              onClick={advanceAfterReveal}
              className="temu-btn-primary rounded-full px-4 py-2 text-xs font-bold"
            >
              Lanjut →
            </button>
          )}
        </div>
      ) : (
        lastBanner && <p className="text-xs font-bold text-[#C96B45]">{lastBanner}</p>
      )}

      <form onSubmit={check} className="flex gap-2">
        <input
          value={input}
          disabled={Boolean(revealedAnswer)}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Tulis frasa jawaban…"
          className="flex-1 rounded-xl bg-white border border-[#24231F]/20 px-3.5 py-2.5 text-sm font-bold uppercase disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={Boolean(revealedAnswer)}
          className="temu-btn-primary rounded-full px-5 text-xs font-bold disabled:opacity-50"
        >
          Cek
        </button>
      </form>
      {(!mpSession || mpSession.hostId === currentUserId) && !revealedAnswer && (
        <button
          onClick={() => {
            setErr('');
            setLocalRevealed(null);
            setLocalWrongCount(0);
            if (mpSession && sendMpAction) {
              const isLast = idx + 1 >= deck.length;
              void sendMpAction('sync-state', {
                advanceStage: !isLast,
                resetData: {
                  showHint: false,
                  wrongCount: 0,
                  revealedAnswer: '',
                  revealedBy: '',
                  lastBanner: `Stage dilewati — jawaban: ${item.answer}`,
                },
                finish: isLast,
              });
              return;
            }
            setLocalShowHint(false);
            if (idx + 1 >= deck.length) onFinish(score, `Tebak gambar selesai! Skor: ${score}`, score >= 160);
            else {
              setErr(`Jawaban sebelumnya: ${item.answer}`);
              setLocalIdx((i) => i + 1);
            }
          }}
          className="text-xs text-[#6A6357] underline font-semibold"
        >
          Lewati stage ini
        </button>
      )}
    </div>
  );
}

// 10. CERITA BERANTAI — Synchronized Group Story with Rotating Turns
function CeritaBerantaiGame({
  onFinish,
  mpSession,
  sendMpAction,
  currentUserId,
  currentUserName,
  sessionLength = 'medium',
  soloSeed,
}: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const maxLines = getStageCount(effectiveLen, { short: 4, medium: 7, long: 11 });
  const [starter] = useState(() => pickFreshDeck('cerita-berantai', STORY_STARTERS_POOL, 1, mpSeed)[0]);
  const [localSentences, setLocalSentences] = useSoloGameState<{ author: string; text: string }[]>(
    'cerita:lines',
    [{ author: 'TEMU Narrator', text: starter }],
    !mpSession
  );
  const [draft, setDraft] = useState('');

  const shared = getSharedMpState(mpSession);
  const activePlayer = getActiveTurnPlayer(mpSession, shared.turnIdx);
  const isMyTurn = !mpSession || mpSession.players.length <= 1 || activePlayer?.userId === currentUserId;
  const sentences = mpSession
    ? [
        { author: 'TEMU Narrator', text: starter },
        ...shared.entries.map((e) => ({ author: e.displayName, text: e.text })),
      ]
    : localSentences;

  const addSentence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !isMyTurn) return;
    playSfx('pop', 0.8);
    const trimmed = draft.trim();
    setDraft('');
    if (mpSession && sendMpAction) {
      const done = sentences.length + 1 >= maxLines;
      void sendMpAction('sync-state', {
        appendEntry: { text: trimmed },
        scoreDelta: 40,
        rotateTurn: true,
        finish: done,
      });
      return;
    }
    const next = [...localSentences, { author: currentUserName, text: trimmed }];
    setLocalSentences(next);
    if (next.length >= maxLines) {
      onFinish(maxLines * 40, `Cerita berantai ${maxLines} babak selesai! Kisah absurd yang seru tercipta.`, true);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-2 text-xs font-extrabold">
        <span>
          Babak {sentences.length}/{maxLines} — Lanjutkan kisahnya dengan 1 kalimat kocak!
        </span>
        {mpSession && activePlayer && (
          <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3 py-0.5">
            Giliran: {activePlayer.displayName} {isMyTurn ? '(Kamu!)' : ''}
          </span>
        )}
      </div>
      <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 p-5 space-y-2.5 max-h-64 overflow-y-auto">
        {sentences.map((s, i) => (
          <p key={i} className="text-sm leading-relaxed">
            <strong className="text-[#C96B45]">{s.author}:</strong> {s.text}
          </p>
        ))}
      </div>
      <form onSubmit={addSentence} className="flex gap-2">
        <input
          value={draft}
          disabled={!isMyTurn}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={
            isMyTurn ? 'Tulis 1 kalimat lanjutan cerita…' : `Menunggu giliran ${activePlayer?.displayName ?? 'teman'}…`
          }
          className="flex-1 rounded-xl bg-white border border-[#24231F]/20 px-3.5 py-2.5 text-sm disabled:opacity-60"
        />
        <button type="submit" disabled={!isMyTurn} className="temu-btn-primary rounded-full px-5 text-xs font-bold disabled:opacity-50">
          Sambung!
        </button>
      </form>
    </div>
  );
}

// 11. DEBAT RECEH — Synchronized Motion & Live PRO/KONTRA Group Arguments
function DebatRecehGame({ onFinish, mpSession, sendMpAction, currentUserId, sessionLength = 'medium', soloSeed }: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const count = getStageCount(effectiveLen, { short: 2, medium: 4, long: 7 });
  const [deck] = useState(() => pickFreshDeck('debat-receh', DEBAT_POOL, count, mpSeed));
  const [localIdx, setLocalIdx] = useSoloGameState<number>('debat:idx', 0, !mpSession);
  const [side, setSide] = useState<'pro' | 'kontra'>('pro');
  const [arg, setArg] = useState('');
  const [localArgs, setLocalArgs] = useSoloGameState<{ author?: string; side: string; text: string }[]>('debat:args', [], !mpSession);
  const [totalArgs, setTotalArgs] = useSoloGameState<number>('debat:total', 0, !mpSession);

  const shared = getSharedMpState(mpSession);
  const mIdx = mpSession ? Math.min(shared.stageIdx, deck.length - 1) : localIdx;
  const args = mpSession
    ? shared.entries.map((e) => ({ author: e.displayName, side: e.tag ?? 'PRO', text: e.text }))
    : localArgs;

  const submitArg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!arg.trim()) return;
    playSfx('pop', 0.75);
    const trimmed = arg.trim();
    setArg('');
    if (mpSession && sendMpAction) {
      void sendMpAction('sync-state', {
        appendEntry: { text: trimmed, tag: side === 'pro' ? 'PRO' : 'KONTRA' },
        scoreDelta: 40,
      });
      return;
    }
    setLocalArgs((a) => [...a, { side: side === 'pro' ? 'PRO' : 'KONTRA', text: trimmed }]);
    setTotalArgs((n) => n + 1);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-[#264A3D] text-[#FFFDF9] p-5">
        <span className="text-[11px] font-bold text-[#F4C66A] uppercase">
          Mosi Debat Stage {mIdx + 1}/{deck.length}
        </span>
        <p className="mt-1 text-lg font-extrabold">“{deck[mIdx]}”</p>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => setSide('pro')}
          className={`flex-1 rounded-full py-2 text-xs font-bold border ${
            side === 'pro' ? 'bg-[#264A3D] text-white border-[#264A3D]' : 'bg-white border-[#24231F]/15'
          }`}
        >
          Kubu PRO
        </button>
        <button
          onClick={() => setSide('kontra')}
          className={`flex-1 rounded-full py-2 text-xs font-bold border ${
            side === 'kontra' ? 'bg-[#C96B45] text-white border-[#C96B45]' : 'bg-white border-[#24231F]/15'
          }`}
        >
          Kubu KONTRA
        </button>
      </div>
      <form onSubmit={submitArg} className="flex gap-2">
        <input
          value={arg}
          onChange={(e) => setArg(e.target.value)}
          placeholder="Tulis argumen receh terbaikmu…"
          className="flex-1 rounded-xl bg-white border border-[#24231F]/20 px-3 py-2 text-sm"
        />
        <button type="submit" className="temu-btn-primary rounded-full px-4 text-xs font-bold">
          Lempar Argumen
        </button>
      </form>
      <div className="space-y-1.5 max-h-52 overflow-y-auto">
        {args.map((a, i) => (
          <div key={i} className="rounded-xl bg-[#FFF7E8] border border-[#24231F]/8 px-3 py-2 text-xs">
            <strong className="text-[#C96B45]">
              [{a.side}] {a.author ? `${a.author}:` : ''}
            </strong>{' '}
            {a.text}
          </div>
        ))}
      </div>
      {(!mpSession || mpSession.hostId === currentUserId) && (
        <div className="flex justify-between pt-2">
          {mIdx + 1 < deck.length ? (
            <button
              onClick={() => {
                playSfx('switch', 0.7);
                if (mpSession && sendMpAction) {
                  void sendMpAction('sync-state', { advanceStage: true, clearEntries: true });
                } else {
                  setLocalIdx((m) => m + 1);
                  setLocalArgs([]);
                }
              }}
              className="temu-btn-secondary rounded-full px-4 py-2 text-xs font-bold"
            >
              Lanjut Mosi Berikutnya →
            </button>
          ) : (
            <span />
          )}
          <button
            onClick={() => {
              if (mpSession && sendMpAction) {
                void sendMpAction('sync-state', { finish: true });
              } else {
                onFinish(
                  150 + totalArgs * 40,
                  `Sidang Debat Receh (${mIdx + 1} mosi) selesai dengan ${totalArgs} argumen!`,
                  true
                );
              }
            }}
            className="temu-btn-forest rounded-full px-5 py-2 text-xs font-bold"
          >
            Selesaikan Sidang
          </button>
        </div>
      )}
    </div>
  );
}

// 12. HOT SEAT — Rotating Seat Holder + Shared Question Queue
function HotSeatGame({
  onFinish,
  mpSession,
  sendMpAction,
  currentUserId,
  currentUserName,
  sessionLength = 'medium',
  soloSeed,
}: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const totalSec = effectiveLen === 'short' ? 40 : effectiveLen === 'long' ? 100 : 65;
  const mpTarget = getStageCount(effectiveLen, { short: 5, medium: 8, long: 14 });
  const [baseQueue] = useState(() => pickFreshDeck('hot-seat', HOT_SEAT_POOL, HOT_SEAT_POOL.length, mpSeed));
  const [localQueue, setLocalQueue] = useState(baseQueue);
  const [localIdx, setLocalIdx] = useSoloGameState<number>('hotseat:idx', 0, !mpSession);
  const [customQ, setCustomQ] = useState('');
  const [timeLeft, setTimeLeft] = useState(totalSec);
  const [answered, setAnswered] = useSoloGameState<number>('hotseat:ans', 0, !mpSession);

  const shared = getSharedMpState(mpSession);
  const seatPlayer = getActiveTurnPlayer(mpSession, shared.turnIdx);
  const isOnSeat = !mpSession || mpSession.players.length <= 1 || seatPlayer?.userId === currentUserId;
  const mpCustomQs = shared.entries.map((e) => e.text);
  const queue = mpSession ? [...mpCustomQs, ...baseQueue] : localQueue;
  const idx = mpSession ? shared.stageIdx : localIdx;

  useEffect(() => {
    if (mpSession) return;
    const iv = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(iv);
          onFinish(answered * 50, `${currentUserName} menjawab ${answered} pertanyaan di Kursi Panas!`, answered >= 3);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [answered, currentUserName, onFinish, mpSession]);

  return (
    <div className="space-y-4 text-center">
      <div className="flex flex-wrap justify-between gap-2 text-xs font-extrabold">
        <span>
          Di Kursi Panas: {mpSession ? seatPlayer?.displayName : currentUserName} ·{' '}
          {mpSession ? `Stage ${idx + 1}/${mpTarget}` : `Dijawab: ${answered}`}
        </span>
        {!mpSession && <span className="rounded-full bg-[#C96B45] text-white px-3.5 py-1">⏱️ {timeLeft}d</span>}
      </div>
      <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 p-7">
        <p className="text-xl font-extrabold">{queue[idx % queue.length]}</p>
      </div>
      {(isOnSeat || mpSession?.hostId === currentUserId) && (
        <button
          onClick={() => {
            playSfx('correct', 0.8);
            if (mpSession && sendMpAction) {
              const done = idx + 1 >= mpTarget;
              void sendMpAction('sync-state', {
                scoreDelta: 50,
                advanceStage: !done,
                finish: done,
              });
            } else {
              setAnswered((a) => a + 1);
              setLocalIdx((i) => i + 1);
            }
          }}
          className="temu-btn-primary rounded-full px-7 py-3 text-sm font-bold"
        >
          Sudah Dijawab! Ganti Giliran (+50)
        </button>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!customQ.trim()) return;
          const q = customQ.trim();
          setCustomQ('');
          playSfx('pop', 0.65);
          if (mpSession && sendMpAction) {
            void sendMpAction('sync-state', { appendEntry: { text: q } });
          } else {
            setLocalQueue((prev) => [prev[idx % prev.length], q, ...prev.slice(1)]);
          }
        }}
        className="flex gap-2 pt-2"
      >
        <input
          value={customQ}
          onChange={(e) => setCustomQ(e.target.value)}
          placeholder="Peserta lain: tambah pertanyaan ke antrean Hot Seat…"
          className="flex-1 rounded-xl bg-white border border-[#24231F]/15 px-3 py-2 text-xs"
        />
        <button type="submit" className="temu-btn-secondary rounded-full px-4 text-xs font-bold">
          Tambah
        </button>
      </form>
    </div>
  );
}

// 13. TEBAK SUARA — Synchronized Field Recordings & Group Answers
function TebakSuaraGame({ onFinish, mpSession, sendMpAction, currentUserId, sessionLength = 'medium', soloSeed }: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const count = getStageCount(effectiveLen, { short: 5, medium: 8, long: 14 });
  const [deck] = useState(() =>
    pickFreshDeck('tebak-suara-real', SFX_POOL, count, mpSeed).map((s, i) => ({
      ...s,
      options: shuffleArray(s.options, mpSeed !== undefined ? mpSeed + i * 29 : undefined),
    }))
  );
  const [localIdx, setLocalIdx] = useSoloGameState<number>('suara:idx', 0, !mpSession);
  const [score, setScore] = useSoloGameState<number>('suara:score', 0, !mpSession);
  const [isPlaying, setIsPlaying] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const shared = getSharedMpState(mpSession);
  const idx = mpSession ? Math.min(shared.stageIdx, deck.length - 1) : localIdx;
  const item = deck[idx];
  const mpPicked = mpSession ? (shared.answers[currentUserId] as string | undefined) : undefined;
  const answeredCount = mpSession ? Object.keys(shared.answers).length : 0;

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setIsPlaying(false);
  };

  useEffect(() => {
    setPicked(null);
    return () => stopAudio();
  }, [idx]);

  const handlePlayRealSound = () => {
    if (isPlaying) {
      stopAudio();
      return;
    }
    stopAudio();
    const audio = new Audio(item.src);
    audio.volume = 0.95;
    audio.onended = () => setIsPlaying(false);
    audio.onerror = () => setIsPlaying(false);
    audioRef.current = audio;
    setIsPlaying(true);
    audio.play().catch(() => setIsPlaying(false));
  };

  const handleAnswer = (opt: string) => {
    if (mpSession && sendMpAction) {
      if (mpPicked) return;
      stopAudio();
      const ok = opt === item.answer;
      playSfx(ok ? 'correct' : 'wrong', 0.85);
      const allDone = answeredCount + 1 >= mpSession.players.length;
      const isLast = idx + 1 >= deck.length;
      void sendMpAction('sync-state', {
        answer: opt,
        scoreDelta: ok ? 100 : 0,
        advanceStage: allDone && !isLast,
        finish: allDone && isLast,
      });
      return;
    }

    if (picked !== null) return;
    stopAudio();
    setPicked(opt);
    const ok = opt === item.answer;
    const next = score + (ok ? 100 : 0);
    setScore(next);
    playSfx(ok ? 'correct' : 'wrong', 0.85);

    setTimeout(() => {
      if (idx + 1 >= deck.length) {
        onFinish(
          next,
          `Telinga tajam! Skor Tebak Suara Asli (${deck.length} stage): ${next}/${deck.length * 100}.`,
          next >= deck.length * 60
        );
      } else {
        setLocalIdx((i) => i + 1);
        setPicked(null);
      }
    }, 950);
  };

  const activePicked = mpSession ? mpPicked ?? null : picked;

  return (
    <div className="space-y-4 text-center">
      <div className="flex flex-wrap justify-between gap-2 text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] border border-[#F2DC9B] px-3.5 py-1">
          Stage {idx + 1}/{deck.length} · {item.category}{' '}
          {mpSession ? `· ${answeredCount}/${mpSession.players.length} menjawab` : ''}
        </span>
        {mpSession && mpSession.hostId === currentUserId ? (
          <button
            onClick={() =>
              void sendMpAction?.('sync-state', {
                advanceStage: idx + 1 < deck.length,
                finish: idx + 1 >= deck.length,
              })
            }
            className="rounded-full bg-[#F4C66A] text-[#24231F] px-3.5 py-1"
          >
            Suara Berikutnya →
          </button>
        ) : (
          <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">Skor {score}</span>
        )}
      </div>

      <div className="rounded-3xl bg-[#264A3D] bg-batik-forest text-[#FFFDF9] p-7 space-y-4">
        <p className="text-xs font-semibold text-[#F4C66A]">Rekaman Suara Asli · Dengarkan baik-baik!</p>
        <div className="flex flex-col items-center gap-3">
          <button
            onClick={handlePlayRealSound}
            className="rounded-full bg-[#F4C66A] hover:bg-[#FFFDF9] text-[#24231F] px-7 py-3.5 text-sm font-extrabold inline-flex items-center gap-2 transition shadow-md"
          >
            {isPlaying ? <Square className="h-4 w-4 fill-current" /> : <Volume2 className="h-5 w-5" />}
            {isPlaying ? 'Berhenti Memutar' : 'Putar Rekaman Suara Asli'}
          </button>
          <VoiceWaveAnimation active={isPlaying} color="#F4C66A" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {item.options.map((opt) => {
          let cls = 'temu-btn-secondary';
          if (activePicked !== null) {
            if (opt === item.answer) cls = 'bg-[#264A3D] text-[#FFFDF9] border-[#264A3D]';
            else if (opt === activePicked) cls = 'bg-[#FCEEEF] text-[#C96B45] border-[#C96B45]';
          }
          return (
            <button
              key={opt}
              disabled={activePicked !== null}
              onClick={() => handleAnswer(opt)}
              className={`rounded-2xl border py-3.5 px-3 text-xs sm:text-sm font-bold transition ${cls}`}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// 14. SI PALING... — Synchronized Real-Player Group Voting (Zero Dummy NPCs!)
function SiPalingGame({ onFinish, mpSession, sendMpAction, currentUserId, currentUserName, sessionLength = 'medium', soloSeed }: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const count = getStageCount(effectiveLen, { short: 4, medium: 7, long: 12 });
  const [deck] = useState(() => pickFreshDeck('si-paling', SI_PALING_POOL, count, mpSeed));
  const [localIdx, setLocalIdx] = useSoloGameState<number>('sipaling:idx', 0, !mpSession);
  const [tally, setTally] = useSoloGameState<Record<string, number>>('sipaling:tally', {}, !mpSession);

  const shared = getSharedMpState(mpSession);
  const idx = mpSession ? Math.min(shared.stageIdx, deck.length - 1) : localIdx;
  const candidates = mpSession
    ? mpSession.players.map((p) => p.displayName)
    : [currentUserName, 'Teman 1', 'Teman 2', 'Teman 3'];

  const myVote = mpSession ? shared.votes[currentUserId] : undefined;
  const voteCount = mpSession ? Object.keys(shared.votes).length : 0;

  const vote = (name: string) => {
    playSfx('pop', 0.8);
    if (mpSession && sendMpAction) {
      if (myVote) return;
      const allVoted = voteCount + 1 >= mpSession.players.length;
      const isLast = idx + 1 >= deck.length;
      void sendMpAction('sync-state', {
        vote: name,
        scoreDelta: 40,
        advanceStage: allVoted && !isLast,
        finish: allVoted && isLast,
      });
      return;
    }
    const next = { ...tally, [name]: (tally[name] ?? 0) + 1 };
    setTally(next);
    if (idx + 1 >= deck.length) {
      const top = Object.entries(next).sort((a, b) => b[1] - a[1])[0];
      onFinish(
        deck.length * 40,
        `Pemenang gelar terbanyak (${deck.length} babak): ${top?.[0] ?? currentUserName} (${top?.[1] ?? 1} gelar)!`,
        true
      );
    } else setLocalIdx((i) => i + 1);
  };

  return (
    <div className="space-y-4 text-center">
      <div className="flex justify-between text-xs font-extrabold text-[#6A6357]">
        <span>
          Stage {idx + 1}/{deck.length} {mpSession ? `· ${voteCount}/${mpSession.players.length} vote` : ''}
        </span>
        {mpSession && mpSession.hostId === currentUserId && (
          <button
            onClick={() =>
              void sendMpAction?.('sync-state', {
                advanceStage: idx + 1 < deck.length,
                finish: idx + 1 >= deck.length,
              })
            }
            className="text-[#C96B45] underline"
          >
            Lanjut →
          </button>
        )}
      </div>
      <div className="rounded-3xl bg-[#FDF4DC] border-2 border-[#F2DC9B] p-6 text-xl font-extrabold text-[#24231F]">
        {deck[idx]}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {candidates.map((c) => (
          <button
            key={c}
            disabled={Boolean(myVote)}
            onClick={() => vote(c)}
            className={`temu-card temu-card-interactive p-4 font-bold text-sm ${
              myVote === c ? 'ring-2 ring-[#C96B45]' : ''
            }`}
          >
            Vote {c}
          </button>
        ))}
      </div>
    </div>
  );
}

// 15. MISI RAHASIA — Unique Secret Mission Per Player in MP + Synchronized Rounds
function MisiRahasiaGame({ onFinish, mpSession, sendMpAction, currentUserId, sessionLength = 'medium', soloSeed }: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const count = getStageCount(effectiveLen, { short: 1, medium: 3, long: 5 });
  const [deck] = useState(() => pickFreshDeck('misi-rahasia', MISSIONS_POOL, MISSIONS_POOL.length, mpSeed));
  const [localIdx, setLocalIdx] = useSoloGameState<number>('misi:idx', 0, !mpSession);
  const [score, setScore] = useSoloGameState<number>('misi:score', 0, !mpSession);
  const [open, setOpen] = useState(false);

  const shared = getSharedMpState(mpSession);
  const idx = mpSession ? Math.min(shared.stageIdx, count - 1) : localIdx;
  const playerIdx = mpSession ? Math.max(0, mpSession.players.findIndex((p) => p.userId === currentUserId)) : 0;
  const playerCount = mpSession ? Math.max(1, mpSession.players.length) : 1;
  const myMission = deck[(idx * playerCount + playerIdx) % deck.length];
  const myResolved = Boolean(mpSession && shared.answers[currentUserId]);

  const resolveMission = (success: boolean) => {
    playSfx(success ? 'correct' : 'drop', 0.85);
    setOpen(false);
    if (mpSession && sendMpAction) {
      if (myResolved) return;
      const doneCount = Object.keys(shared.answers).length + 1;
      const allDone = doneCount >= mpSession.players.length;
      const isLast = idx + 1 >= count;
      void sendMpAction('sync-state', {
        answer: success ? 'ok' : 'caught',
        scoreDelta: success ? 200 : 50,
        advanceStage: allDone && !isLast,
        finish: allDone && isLast,
      });
      return;
    }
    const nextScore = score + (success ? 200 : 50);
    setScore(nextScore);
    if (idx + 1 >= count) {
      onFinish(nextScore, `${count} misi rahasia selesai dijalankan! Skor agen: ${nextScore}.`, nextScore >= count * 120);
    } else {
      setLocalIdx((i) => i + 1);
    }
  };

  return (
    <div className="space-y-5 text-center">
      <div className="flex justify-between text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] px-3.5 py-1">
          Misi {idx + 1}/{count}
        </span>
        <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">
          {mpSession ? `${Object.keys(shared.answers).length}/${mpSession.players.length} selesai` : `Skor: ${score}`}
        </span>
      </div>
      <div className="rounded-3xl bg-[#264A3D] text-[#FFFDF9] p-7 space-y-4">
        <span className="text-xs font-bold uppercase text-[#F4C66A]">Amplop Agen Rahasia #{idx + 1}</span>
        <p className="text-lg font-extrabold">
          {open ? myMission : 'Klik tombol di bawah untuk mengintip Misi Rahasiamu secara privat'}
        </p>
        <button
          onClick={() => {
            playSfx('open', 0.7);
            setOpen((v) => !v);
          }}
          className="rounded-full bg-[#FFFDF9] text-[#24231F] px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5"
        >
          {open ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          {open ? 'Sembunyikan Amplop' : 'Buka Misi Rahasia'}
        </button>
      </div>
      <div className="flex justify-center gap-3">
        <button
          disabled={myResolved}
          onClick={() => resolveMission(true)}
          className="temu-btn-primary rounded-full px-6 py-3 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <Check className="h-4 w-4" /> Misi Sukses (+200)
        </button>
        <button
          disabled={myResolved}
          onClick={() => resolveMission(false)}
          className="temu-btn-secondary rounded-full px-5 py-3 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <X className="h-4 w-4" /> Ketahuan (+50)
        </button>
      </div>
    </div>
  );
}

// 16. ANGKRINGAN DEEP TALK — Synchronized Active Mood & Card Across Room
function AngkringanDeepTalkGame({ onFinish, mpSession, sendMpAction, sessionLength = 'medium', soloSeed }: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const targetCards = getStageCount(effectiveLen, { short: 4, medium: 7, long: 12 });
  const [localMood, setLocalMood] = useSoloGameState<'Hangat' | 'Nostalgia' | 'Refleksi'>('deeptalk:mood', 'Hangat', !mpSession);
  const [decks] = useState(() => ({
    Hangat: pickFreshDeck('deeptalk-hangat', DEEP_TALK_POOL.Hangat, Math.min(targetCards, DEEP_TALK_POOL.Hangat.length), mpSeed),
    Nostalgia: pickFreshDeck('deeptalk-nostalgia', DEEP_TALK_POOL.Nostalgia, Math.min(targetCards, DEEP_TALK_POOL.Nostalgia.length), mpSeed),
    Refleksi: pickFreshDeck('deeptalk-refleksi', DEEP_TALK_POOL.Refleksi, Math.min(targetCards, DEEP_TALK_POOL.Refleksi.length), mpSeed),
  }));
  const [localIdx, setLocalIdx] = useSoloGameState<number>('deeptalk:idx', 0, !mpSession);
  const [drawnCount, setDrawnCount] = useSoloGameState<number>('deeptalk:drawn', 1, !mpSession);
  const [saved, setSaved] = useSoloGameState<string[]>('deeptalk:saved', [], !mpSession);

  const shared = getSharedMpState(mpSession);
  const mood = mpSession
    ? ((shared.data.mood as 'Hangat' | 'Nostalgia' | 'Refleksi' | undefined) ?? 'Hangat')
    : localMood;
  const idx = mpSession ? shared.stageIdx : localIdx;
  const cards = decks[mood];
  const current = cards[idx % cards.length];

  return (
    <div className="space-y-5 text-center">
      <div className="flex flex-wrap justify-center gap-2">
        {(['Hangat', 'Nostalgia', 'Refleksi'] as const).map((m) => (
          <button
            key={m}
            onClick={() => {
              playSfx('switch', 0.6);
              if (mpSession && sendMpAction) {
                void sendMpAction('sync-state', { patch: { mood: m }, setStageIdx: 0 });
              } else {
                setLocalMood(m);
                setLocalIdx(0);
              }
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-bold border ${
              mood === m ? 'bg-[#C96B45] text-[#FFFDF9] border-[#C96B45]' : 'bg-white border-[#24231F]/15'
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      <div className="rounded-[2rem] bg-[#264A3D] bg-batik-forest text-[#FFFDF9] p-8 min-h-[190px] flex flex-col justify-center">
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#F4C66A]">
          Kartu {mpSession ? idx + 1 : drawnCount}/{targetCards} · {mood}
        </span>
        <p className="mt-3 text-xl font-extrabold leading-relaxed">“{current}”</p>
      </div>

      <div className="flex flex-wrap justify-center gap-2.5">
        <button
          onClick={() => {
            playSfx('pop', 0.7);
            setSaved((s) => (s.includes(current) ? s : [...s, current]));
          }}
          className="temu-btn-secondary rounded-full px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Heart className="h-3.5 w-3.5 text-[#C96B45]" /> Simpan ({saved.length})
        </button>
        <button
          onClick={() => {
            playSfx('open', 0.7);
            if (mpSession && sendMpAction) {
              void sendMpAction('sync-state', { advanceStage: true, scoreDelta: 20 });
            } else {
              setLocalIdx((i) => i + 1);
              setDrawnCount((c) => c + 1);
            }
          }}
          className="temu-btn-primary rounded-full px-5 py-2 text-xs font-bold"
        >
          Kartu Berikutnya →
        </button>
        <button
          onClick={() => {
            if (mpSession && sendMpAction) void sendMpAction('sync-state', { finish: true });
            else onFinish(100 + drawnCount * 20, `Sesi Angkringan Deep Talk selesai (${drawnCount} kartu dibahas, ${saved.length} disimpan).`, true);
          }}
          className="temu-btn-forest rounded-full px-4 py-2 text-xs font-bold"
        >
          Tutup Sesi
        </button>
      </div>
    </div>
  );
}

// 17. KARAOKE ROOM — Synchronized Active Track, Lyrics Line & Group Claps
function KaraokeRoomGame({ onFinish, mpSession, sendMpAction, soloSeed }: GameComponentProps) {
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const [tracks] = useState(() => pickFreshDeck('karaoke-room', KARAOKE_POOL, KARAOKE_POOL.length, mpSeed));
  const [localTrackIdx, setLocalTrackIdx] = useSoloGameState<number>('karaoke:track', 0, !mpSession);
  const [lineIdx, setLineIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [localClaps, setLocalClaps] = useSoloGameState<number>('karaoke:claps', 0, !mpSession);
  const [customUrl, setCustomUrl] = useState<string | null>(null);

  const shared = getSharedMpState(mpSession);
  const trackIdx = mpSession ? Number(shared.data.trackIdx ?? 0) % tracks.length : localTrackIdx;
  const claps = mpSession ? Number(shared.data.claps ?? 0) : localClaps;
  const track = tracks[trackIdx];

  useEffect(() => {
    if (!playing) return;
    const iv = setInterval(() => {
      playSfx('tick', 0.35);
      setLineIdx((l) => (l + 1) % track.lines.length);
    }, 2400);
    return () => clearInterval(iv);
  }, [playing, track.lines.length]);

  return (
    <div className="space-y-4 text-center">
      <div className="flex flex-wrap justify-center gap-1.5">
        {tracks.map((t, i) => (
          <button
            key={t.title}
            onClick={() => {
              playSfx('click', 0.6);
              setLineIdx(0);
              if (mpSession && sendMpAction) void sendMpAction('sync-state', { patch: { trackIdx: i } });
              else setLocalTrackIdx(i);
            }}
            className={`px-3 py-1 rounded-full text-xs font-bold border ${
              trackIdx === i ? 'bg-[#FDF4DC] border-[#D9962B]' : 'bg-white border-[#24231F]/15'
            }`}
          >
            {t.title.split('(')[0]}
          </button>
        ))}
      </div>

      <div className="rounded-3xl bg-[#24231F] text-[#FFFDF9] p-6 space-y-2">
        <p className="text-[11px] font-bold text-[#F4C66A]">{track.title}</p>
        {track.lines.map((line, i) => (
          <p
            key={line}
            className={`text-base sm:text-lg transition ${
              i === lineIdx ? 'font-extrabold text-[#F4C66A] scale-105' : 'text-[#FFFDF9]/45'
            }`}
          >
            {line}
          </p>
        ))}
      </div>

      <div className="flex flex-wrap justify-center items-center gap-2.5">
        <button onClick={() => setPlaying((p) => !p)} className="temu-btn-primary rounded-full px-5 py-2.5 text-xs font-bold">
          {playing ? 'Jeda Lirik' : 'Mulai Panduan Lirik'}
        </button>
        <button
          onClick={() => {
            playSfx('glass', 0.7);
            if (mpSession && sendMpAction) {
              void sendMpAction('sync-state', { patch: { claps: claps + 1 }, scoreDelta: 15 });
            } else {
              setLocalClaps((c) => c + 1);
            }
          }}
          className="temu-btn-secondary rounded-full px-4 py-2.5 text-xs font-bold"
        >
          Tepuk Tangan ({claps})
        </button>
        <label className="temu-btn-secondary rounded-full px-4 py-2.5 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
          <Upload className="h-3.5 w-3.5" /> Track Lokal
          <input
            type="file"
            accept="audio/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setCustomUrl(URL.createObjectURL(f));
            }}
            className="hidden"
          />
        </label>
        <button
          onClick={() => {
            if (mpSession && sendMpAction) void sendMpAction('sync-state', { finish: true });
            else onFinish(120 + claps * 15, `Penampilan karaoke sukses! Dapat ${claps} tepuk tangan.`, true);
          }}
          className="temu-btn-forest rounded-full px-4 py-2.5 text-xs font-bold"
        >
          Selesai Nyanyi
        </button>
      </div>
      {customUrl && <audio controls src={customUrl} className="mx-auto" />}
    </div>
  );
}

// 18. TEBAK DAERAH — Synchronized Clues, Options & Group Scoring
function TebakDaerahGame({ onFinish, mpSession, sendMpAction, currentUserId, sessionLength = 'medium', soloSeed }: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const count = getStageCount(effectiveLen, { short: 4, medium: 7, long: 11 });
  const [deck] = useState(() =>
    pickFreshDeck('tebak-daerah', DAERAH_POOL, count, mpSeed).map((d, i) => ({
      ...d,
      options: shuffleArray(d.options, mpSeed !== undefined ? mpSeed + i * 37 : undefined),
    }))
  );
  const [localIdx, setLocalIdx] = useSoloGameState<number>('daerah:idx', 0, !mpSession);
  const [localTier, setLocalTier] = useSoloGameState<number>('daerah:tier', 1, !mpSession);
  const [score, setScore] = useSoloGameState<number>('daerah:score', 0, !mpSession);

  const shared = getSharedMpState(mpSession);
  const idx = mpSession ? Math.min(shared.stageIdx, deck.length - 1) : localIdx;
  const tier = mpSession ? Math.max(1, Number(shared.data.tier ?? 1)) : localTier;
  const item = deck[idx];
  const myAnswer = mpSession ? (shared.answers[currentUserId] as string | undefined) : undefined;
  const answeredCount = mpSession ? Object.keys(shared.answers).length : 0;

  const pick = (opt: string) => {
    const ok = opt === item.answer;
    const pts = ok ? (tier === 1 ? 150 : tier === 2 ? 100 : 60) : 0;
    playTone(ok ? 720 : 210, 0.14);

    if (mpSession && sendMpAction) {
      if (myAnswer) return;
      const allDone = answeredCount + 1 >= mpSession.players.length;
      const isLast = idx + 1 >= deck.length;
      void sendMpAction('sync-state', {
        answer: opt,
        scoreDelta: pts,
        advanceStage: allDone && !isLast,
        resetData: allDone ? { tier: 1 } : undefined,
        finish: allDone && isLast,
      });
      return;
    }

    const next = score + pts;
    setScore(next);
    if (idx + 1 >= deck.length) onFinish(next, `Keliling ${deck.length} kota Nusantara selesai! Skor: ${next}.`, next >= deck.length * 75);
    else {
      setLocalIdx((i) => i + 1);
      setLocalTier(1);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-2 text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] px-3.5 py-1">
          Stage {idx + 1}/{deck.length} {mpSession ? `· ${answeredCount}/${mpSession.players.length} menjawab` : ''}
        </span>
        {mpSession && mpSession.hostId === currentUserId ? (
          <button
            onClick={() =>
              void sendMpAction?.('sync-state', {
                advanceStage: idx + 1 < deck.length,
                resetData: { tier: 1 },
                finish: idx + 1 >= deck.length,
              })
            }
            className="rounded-full bg-[#F4C66A] text-[#24231F] px-3.5 py-1"
          >
            Kota Berikutnya →
          </button>
        ) : (
          <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">Skor: {score}</span>
        )}
      </div>
      <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 p-5 space-y-2">
        {item.clues.slice(0, tier).map((c, i) => (
          <div key={c} className="rounded-xl bg-white border border-[#24231F]/10 px-3.5 py-2 text-sm font-bold">
            Clue #{i + 1}: {c}
          </div>
        ))}
        {tier < 3 && (
          <button
            onClick={() => {
              if (mpSession && sendMpAction) void sendMpAction('sync-state', { patch: { tier: tier + 1 } });
              else setLocalTier((t) => t + 1);
            }}
            className="text-xs font-bold text-[#C96B45] underline"
          >
            + Buka Clue #{tier + 1} (Poin jadi {tier === 1 ? 100 : 60})
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {item.options.map((o) => (
          <button
            key={o}
            disabled={Boolean(myAnswer)}
            onClick={() => pick(o)}
            className={`rounded-2xl py-3 text-sm font-bold transition ${
              myAnswer === o ? 'bg-[#264A3D] text-[#FFFDF9]' : 'temu-btn-secondary disabled:opacity-60'
            }`}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

// 19. VIRTUAL NONGKRONG — Synchronized Shared Table & Live Group Poll
function VirtualNongkrongGame({ onFinish, mpSession, sendMpAction, soloSeed }: GameComponentProps) {
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const [localTableItems, setLocalTableItems] = useSoloGameState<string[]>('nongkrong:table', ['☕ Wedang Jahe'], !mpSession);
  const [pollDeck] = useState(() => pickFreshDeck('nongkrong-poll', NONGKRONG_POLLS, NONGKRONG_POLLS.length, mpSeed));
  const [localPollIdx, setLocalPollIdx] = useSoloGameState<number>('nongkrong:poll', 0, !mpSession);
  const [localPollVotes, setLocalPollVotes] = useSoloGameState<{ a: number; b: number }>('nongkrong:votes', { a: 0, b: 0 }, !mpSession);
  const ambientRef = useRef<HTMLAudioElement | null>(null);
  const [activeAmbient, setActiveAmbient] = useState<string | null>(null);
  const menu = ['☕ Wedang Jahe', '🧋 Es Kopi Susu', '🍢 Sate Usus', '🍌 Pisang Bakar', '🍜 Indomie Telor', '🥟 Mendoan'];

  const shared = getSharedMpState(mpSession);
  const tableItems = mpSession
    ? ['☕ Wedang Jahe', ...shared.entries.map((e) => e.text)].slice(-10)
    : localTableItems;
  const pollIdx = mpSession ? shared.stageIdx : localPollIdx;
  const poll = pollDeck[pollIdx % pollDeck.length];
  const pollVotes = mpSession
    ? {
        a: Object.values(shared.votes).filter((v) => v === 'a').length,
        b: Object.values(shared.votes).filter((v) => v === 'b').length,
      }
    : localPollVotes;

  useEffect(() => {
    return () => {
      if (ambientRef.current) {
        ambientRef.current.pause();
        ambientRef.current = null;
      }
    };
  }, []);

  const toggleAmbient = (key: string, src: string) => {
    if (ambientRef.current) {
      ambientRef.current.pause();
      ambientRef.current = null;
    }
    if (activeAmbient === key) {
      setActiveAmbient(null);
      return;
    }
    const a = new Audio(src);
    a.loop = true;
    a.volume = 0.55;
    a.play().catch(() => {});
    ambientRef.current = a;
    setActiveAmbient(key);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-3xl bg-[#264A3D] bg-batik-forest text-[#FFFDF9] p-6 text-center">
        <span className="text-xs font-bold uppercase text-[#F4C66A]">Meja Angkringan Virtual</span>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {tableItems.map((it, i) => (
            <span key={`${it}-${i}`} className="rounded-full bg-[#FFFDF9] text-[#24231F] px-3.5 py-1.5 text-xs font-bold">
              {it}
            </span>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-1.5">
          {menu.map((m) => (
            <button
              key={m}
              onClick={() => {
                playSfx('pop', 0.7);
                if (mpSession && sendMpAction) {
                  void sendMpAction('sync-state', { appendEntry: { text: m }, scoreDelta: 15 });
                } else {
                  setLocalTableItems((prev) => [...prev.slice(-7), m]);
                }
              }}
              className="rounded-full bg-[#FFFDF9]/15 hover:bg-[#F4C66A] hover:text-[#24231F] px-3 py-1 text-[11px] font-bold transition"
            >
              + {m}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="temu-card p-4 space-y-2">
          <div className="text-xs font-bold">Suasana Ambient Asli (Loop)</div>
          <div className="flex flex-wrap gap-2">
            {[
              { k: 'hujan', label: 'Hujan', src: '/audio/tebak-suara/hujan.wav' },
              { k: 'jangkrik', label: 'Malam Desa', src: '/audio/tebak-suara/jangkrik.wav' },
              { k: 'api', label: 'Api Unggun', src: '/audio/tebak-suara/api-unggun.wav' },
              { k: 'ombak', label: 'Ombak Pantai', src: '/audio/tebak-suara/ombak-pantai.wav' },
            ].map((amb) => (
              <button
                key={amb.k}
                onClick={() => toggleAmbient(amb.k, amb.src)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition ${
                  activeAmbient === amb.k ? 'bg-[#264A3D] text-[#FFFDF9] border-[#264A3D]' : 'temu-btn-secondary'
                }`}
              >
                {activeAmbient === amb.k ? `■ ${amb.label}` : amb.label}
              </button>
            ))}
          </div>
        </div>
        <div className="temu-card p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>Poll: {poll.q}</span>
            <button
              onClick={() => {
                playSfx('switch', 0.6);
                if (mpSession && sendMpAction) {
                  void sendMpAction('sync-state', { advanceStage: true });
                } else {
                  setLocalPollIdx((p) => (p + 1) % NONGKRONG_POLLS.length);
                  setLocalPollVotes({ a: 0, b: 0 });
                }
              }}
              className="text-[#C96B45] inline-flex items-center gap-1 text-[11px]"
            >
              <Shuffle className="h-3 w-3" /> Acak
            </button>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => {
                playSfx('pop', 0.7);
                if (mpSession && sendMpAction) void sendMpAction('sync-state', { vote: 'a' });
                else setLocalPollVotes((p) => ({ ...p, a: p.a + 1 }));
              }}
              className="flex-1 rounded-full bg-[#FDF4DC] border border-[#F2DC9B] py-1.5 text-xs font-bold"
            >
              {poll.a} ({pollVotes.a})
            </button>
            <button
              onClick={() => {
                playSfx('pop2', 0.7);
                if (mpSession && sendMpAction) void sendMpAction('sync-state', { vote: 'b' });
                else setLocalPollVotes((p) => ({ ...p, b: p.b + 1 }));
              }}
              className="flex-1 rounded-full bg-[#FCEEEF] border border-[#F1C5CE] py-1.5 text-xs font-bold"
            >
              {poll.b} ({pollVotes.b})
            </button>
          </div>
        </div>
      </div>

      <button
        onClick={() => {
          if (mpSession && sendMpAction) void sendMpAction('sync-state', { finish: true });
          else onFinish(100 + tableItems.length * 15, `Nongkrong santai selesai dengan ${tableItems.length} suguhan di meja!`, true);
        }}
        className="w-full temu-btn-forest rounded-full py-2.5 text-xs font-bold"
      >
        Beres Nongkrong &amp; Simpan Kenangan
      </button>
    </div>
  );
}

// 20. BIKIN CERITA BARENG — Synchronized Interactive Story Branching Across Room
function BikinCeritaBarengGame({ onFinish, mpSession, sendMpAction, soloSeed }: GameComponentProps) {
  const mpSeed = getMpSeed(mpSession) ?? soloSeed;
  const [initialScenario] = useState(() => pickFreshDeck('bikin-cerita-bareng', STORY_SCENARIOS, 1, mpSeed)[0]);
  const defaultIdx = Math.max(0, STORY_SCENARIOS.findIndex((s) => s.title === initialScenario.title));
  const [localScenarioIdx, setLocalScenarioIdx] = useSoloGameState<number>('bikin:sc', defaultIdx, !mpSession);
  const [localNodeIdx, setLocalNodeIdx] = useSoloGameState<number>('bikin:node', 0, !mpSession);
  const [localLog, setLocalLog] = useSoloGameState<string[]>(
    'bikin:log',
    [STORY_SCENARIOS[defaultIdx].nodes[0].text],
    !mpSession
  );

  const shared = getSharedMpState(mpSession);
  const scenarioIdx = mpSession ? Number(shared.data.scenarioIdx ?? defaultIdx) % STORY_SCENARIOS.length : localScenarioIdx;
  const scenario = STORY_SCENARIOS[scenarioIdx];
  const nodeIdx = mpSession ? Number(shared.data.nodeIdx ?? 0) : localNodeIdx;
  const node = scenario.nodes[nodeIdx] ?? scenario.nodes[0];
  const log = mpSession
    ? [scenario.nodes[0].text, ...shared.entries.map((e) => e.text)]
    : localLog;

  const switchScenario = (nextIdx: number) => {
    playSfx('switch', 0.7);
    if (mpSession && sendMpAction) {
      void sendMpAction('sync-state', { patch: { scenarioIdx: nextIdx, nodeIdx: 0 }, clearEntries: true });
    } else {
      setLocalScenarioIdx(nextIdx);
      setLocalNodeIdx(0);
      setLocalLog([STORY_SCENARIOS[nextIdx].nodes[0].text]);
    }
  };

  const pick = (choice: { label: string; next: number }) => {
    const nextNode = scenario.nodes[choice.next];
    playSfx('pop', 0.8);
    if (mpSession && sendMpAction) {
      void sendMpAction('sync-state', {
        patch: { scenarioIdx, nodeIdx: choice.next },
        appendEntry: { text: `Pilihan Room: ${choice.label} → ${nextNode.text}` },
        scoreDelta: 60,
      });
      return;
    }
    setLocalNodeIdx(choice.next);
    setLocalLog((prev) => [...prev, `Pilihan Room: ${choice.label}`, nextNode.text]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-[#264A3D]">{scenario.title}</span>
        <div className="flex gap-1.5">
          {STORY_SCENARIOS.map((sc, i) => (
            <button
              key={sc.title}
              onClick={() => switchScenario(i)}
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold border ${
                i === scenarioIdx ? 'bg-[#C96B45] text-white border-[#C96B45]' : 'bg-white border-[#24231F]/15'
              }`}
            >
              Cerita #{i + 1}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 p-5 space-y-2.5 max-h-64 overflow-y-auto">
        {log.map((line, i) => (
          <p key={i} className={`text-sm leading-relaxed ${line.startsWith('Pilihan Room:') ? 'font-bold text-[#C96B45]' : ''}`}>
            {line}
          </p>
        ))}
      </div>
      {node.choices.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {node.choices.map((c) => (
            <button key={c.label} onClick={() => pick(c)} className="temu-btn-secondary rounded-2xl p-4 text-left text-xs font-bold">
              <Sparkles className="h-3.5 w-3.5 text-[#C96B45] mb-1" />
              {c.label}
            </button>
          ))}
        </div>
      ) : (
        <button
          onClick={() => {
            if (mpSession && sendMpAction) void sendMpAction('sync-state', { finish: true });
            else onFinish(220, `Kisah "${scenario.title}" selesai ditulis bersama!`, true);
          }}
          className="w-full temu-btn-primary rounded-full py-3 text-sm font-bold"
        >
          Simpan Naskah &amp; Lihat Hasil
        </button>
      )}
    </div>
  );
}

export function renderSocialOrDeckGame(gameId: GameId, props: GameComponentProps): React.ReactNode {
  switch (gameId) {
    case 'tebak-kata':
      return <TebakKataGame {...props} />;
    case 'siapa-aku':
      return <SiapaAkuGame {...props} />;
    case 'truth-or-dare':
      return <TruthOrDareGame {...props} />;
    case 'kata-terlarang':
      return <KataTerlarangGame {...props} />;
    case 'ranking-teman':
      return <RankingTemanGame {...props} />;
    case 'tebak-emoji':
      return <TebakEmojiGame {...props} />;
    case 'would-you-rather':
      return <WouldYouRatherGame {...props} />;
    case 'tebak-lagu':
      return <TebakLaguGame {...props} />;
    case 'tebak-gambar':
      return <TebakGambarGame {...props} />;
    case 'cerita-berantai':
      return <CeritaBerantaiGame {...props} />;
    case 'debat-receh':
      return <DebatRecehGame {...props} />;
    case 'hot-seat':
      return <HotSeatGame {...props} />;
    case 'tebak-suara':
      return <TebakSuaraGame {...props} />;
    case 'si-paling':
      return <SiPalingGame {...props} />;
    case 'misi-rahasia':
      return <MisiRahasiaGame {...props} />;
    case 'angkringan-deep-talk':
      return <AngkringanDeepTalkGame {...props} />;
    case 'karaoke-room':
      return <KaraokeRoomGame {...props} />;
    case 'tebak-daerah':
      return <TebakDaerahGame {...props} />;
    case 'virtual-nongkrong':
      return <VirtualNongkrongGame {...props} />;
    case 'bikin-cerita-bareng':
      return <BikinCeritaBarengGame {...props} />;
    default:
      return null;
  }
}
