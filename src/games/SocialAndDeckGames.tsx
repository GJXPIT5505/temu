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
import { getStageCount, pickFreshDeck, shuffleArray, shuffleQuizOptions } from './gameUtils';

// 1. TEBAK KATA (16+ kata acak no-repeat + multi-stage)
function TebakKataGame({ onFinish, sessionLength = 'medium' }: GameComponentProps) {
  const count = getStageCount(sessionLength, { short: 4, medium: 7, long: 12 });
  const [deck] = useState(() => pickFreshDeck('tebak-kata', TEBAK_KATA_POOL, count));
  const [idx, setIdx] = useState(0);
  const [clueCount, setClueCount] = useState(1);
  const [guess, setGuess] = useState('');
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState('');
  const current = deck[idx];

  const handleGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (guess.trim().toUpperCase() === current.word) {
      const pts = 180 - (clueCount - 1) * 40;
      const nextScore = score + pts;
      setScore(nextScore);
      playTone(720, 0.14);
      setGuess('');
      setClueCount(1);
      setMsg(`Tepat! +${pts} poin`);
      if (idx + 1 >= deck.length) {
        onFinish(nextScore, `Semua ${deck.length} stage Tebak Kata selesai dengan skor ${nextScore}!`, true);
      } else setIdx((i) => i + 1);
    } else {
      playTone(210, 0.15, 'sawtooth');
      setMsg('Belum pas! Coba buka clue tambahan atau tebak lagi.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] border border-[#F2DC9B] px-3.5 py-1">
          Stage {idx + 1}/{deck.length}
        </span>
        <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">Skor: {score}</span>
      </div>
      <div className="rounded-3xl bg-[#264A3D] text-[#FFFDF9] p-5 space-y-2.5">
        <p className="text-xs font-bold uppercase text-[#F4C66A]">Petunjuk Terbuka</p>
        {current.clues.slice(0, clueCount).map((c, i) => (
          <div key={c} className="rounded-xl bg-[#FFFDF9]/12 px-3.5 py-2 text-sm font-semibold">
            {i + 1}. {c}
          </div>
        ))}
        {clueCount < current.clues.length && (
          <button onClick={() => setClueCount((c) => c + 1)} className="text-xs font-bold text-[#F4C66A] underline">
            + Buka Clue Berikutnya (-40 bonus)
          </button>
        )}
      </div>
      {msg && <p className="text-xs font-bold text-[#C96B45]">{msg}</p>}
      <form onSubmit={handleGuess} className="flex gap-2">
        <input
          value={guess}
          onChange={(e) => setGuess(e.target.value)}
          placeholder="Ketik tebakan katamu…"
          className="flex-1 rounded-xl bg-white border border-[#24231F]/20 px-3.5 py-2.5 text-sm font-bold"
        />
        <button type="submit" className="temu-btn-primary rounded-full px-5 py-2.5 text-xs font-bold">
          Tebak
        </button>
      </form>
      <button
        onClick={() => {
          if (idx + 1 >= deck.length) onFinish(score, `Sesi ${deck.length} stage selesai! Skor: ${score}`, score >= 200);
          else {
            setIdx((i) => i + 1);
            setClueCount(1);
            setMsg(`Jawaban sebelumnya: ${current.word}`);
          }
        }}
        className="text-xs font-semibold text-[#6A6357] underline"
      >
        Lewati stage ini →
      </button>
    </div>
  );
}

// 2. SIAPA AKU? (12 identitas acak + pilihan diacak)
function SiapaAkuGame({ onFinish, sessionLength = 'medium' }: GameComponentProps) {
  const count = getStageCount(sessionLength, { short: 3, medium: 6, long: 10 });
  const [deck] = useState(() =>
    pickFreshDeck('siapa-aku', SIAPA_AKU_POOL, count).map((card) => ({
      ...card,
      options: shuffleArray(card.options),
    }))
  );
  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState<number[]>([0]);
  const [score, setScore] = useState(0);
  const card = deck[idx];

  const pickOption = (opt: string) => {
    const ok = opt === card.answer;
    const nextScore = score + (ok ? 150 - (revealed.length - 1) * 30 : 0);
    setScore(nextScore);
    playTone(ok ? 700 : 220, 0.16);
    if (idx + 1 >= deck.length) {
      onFinish(nextScore, `Kamu menyelesaikan ${deck.length} stage Siapa Aku dengan skor ${nextScore}!`, nextScore >= deck.length * 70);
    } else {
      setIdx((i) => i + 1);
      setRevealed([0]);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] px-3.5 py-1">Stage {idx + 1}/{deck.length}</span>
        <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">Skor: {score}</span>
      </div>
      <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 p-5 space-y-2.5">
        <p className="text-xs font-bold text-[#C96B45]">Tanya Jawab Ya/Tidak — Klik untuk bertanya:</p>
        {card.qa.map((item, i) => {
          const isOpen = revealed.includes(i);
          return (
            <button
              key={item.q}
              onClick={() => {
                if (!isOpen) {
                  playSfx('pop', 0.65);
                  setRevealed((r) => [...r, i]);
                }
              }}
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
          <button key={opt} onClick={() => pickOption(opt)} className="temu-btn-secondary rounded-2xl py-3 text-xs font-bold">
            Aku adalah {opt}!
          </button>
        ))}
      </div>
    </div>
  );
}

// 3. TRUTH OR DARE (Shoe-shuffled no-repeat + panjang sesi)
function TruthOrDareGame({ onFinish, sessionLength = 'medium' }: GameComponentProps) {
  const targetCards = getStageCount(sessionLength, { short: 4, medium: 7, long: 12 });
  const [truthQueue, setTruthQueue] = useState(() => pickFreshDeck('tod-truth', TOD_POOL.truth, targetCards));
  const [dareQueue, setDareQueue] = useState(() => pickFreshDeck('tod-dare', TOD_POOL.dare, targetCards));
  const [card, setCard] = useState<{ type: 'truth' | 'dare'; text: string } | null>(null);
  const [completed, setCompleted] = useState(0);
  const [score, setScore] = useState(0);

  const draw = (type: 'truth' | 'dare') => {
    playSfx('pop', 0.8);
    if (type === 'truth') {
      const pool = truthQueue.length > 0 ? truthQueue : pickFreshDeck('tod-truth', TOD_POOL.truth, targetCards);
      const [first, ...rest] = pool;
      setTruthQueue(rest);
      setCard({ type: 'truth', text: first });
    } else {
      const pool = dareQueue.length > 0 ? dareQueue : pickFreshDeck('tod-dare', TOD_POOL.dare, targetCards);
      const [first, ...rest] = pool;
      setDareQueue(rest);
      setCard({ type: 'dare', text: first });
    }
  };

  return (
    <div className="space-y-5 text-center">
      <div className="flex justify-between text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] px-3.5 py-1">Stage {completed}/{targetCards}</span>
        <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">Skor Keberanian: {score}</span>
      </div>

      <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
        <button onClick={() => draw('truth')} className="temu-btn-forest rounded-full py-3.5 text-sm font-bold">
          Pilih TRUTH
        </button>
        <button onClick={() => draw('dare')} className="temu-btn-primary rounded-full py-3.5 text-sm font-bold">
          Pilih DARE
        </button>
      </div>

      {card && (
        <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 p-6 space-y-4">
          <span className="inline-block rounded-full bg-[#F4C66A] px-3.5 py-0.5 text-xs font-extrabold uppercase">
            {card.type}
          </span>
          <p className="text-lg font-extrabold leading-snug">{card.text}</p>
          <div className="flex justify-center gap-3">
            <button
              onClick={() => {
                playSfx('correct', 0.85);
                const nextS = score + 80;
                const nextC = completed + 1;
                setScore(nextS);
                setCompleted(nextC);
                setCard(null);
                if (nextC >= targetCards) onFinish(nextS, `Hebat! Kamu menuntaskan ${targetCards} kartu Truth or Dare!`, true);
              }}
              className="temu-btn-forest rounded-full px-5 py-2 text-xs font-bold"
            >
              Selesai (+80)
            </button>
            <button onClick={() => draw(card.type)} className="temu-btn-secondary rounded-full px-4 py-2 text-xs font-bold">
              Acak Kartu Lain
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// 4. KATA TERLARANG (16 kartu acak + timer sesuai panjang sesi)
function KataTerlarangGame({ onFinish, sessionLength = 'medium' }: GameComponentProps) {
  const totalSec = sessionLength === 'short' ? 35 : sessionLength === 'long' ? 90 : 55;
  const [deck] = useState(() => pickFreshDeck('kata-terlarang', TABOO_POOL, TABOO_POOL.length));
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(totalSec);
  const card = deck[idx % deck.length];

  useEffect(() => {
    const iv = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(iv);
          onFinish(score, `Waktu habis! Kamu melewati ${idx} kartu dengan skor ${score}.`, score >= 150);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [score, idx, onFinish]);

  return (
    <div className="space-y-4 text-center">
      <div className="flex justify-between text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] px-3.5 py-1">Kartu #{idx + 1} · Skor: {score}</span>
        <span className="rounded-full bg-[#24231F] text-[#FFFDF9] px-3.5 py-1">⏱️ {timeLeft}d</span>
      </div>
      <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 p-6 max-w-md mx-auto">
        <span className="text-[11px] font-bold uppercase text-[#6A6357]">Jelaskan Kata Ini</span>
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
          onClick={() => {
            setScore((s) => Math.max(0, s - 30));
            setIdx((i) => i + 1);
            playSfx('wrong', 0.85);
          }}
          className="rounded-full bg-[#FCEEEF] border border-[#F1C5CE] px-5 py-2.5 text-xs font-bold text-[#C96B45]"
        >
          Kena Tabu (-30)
        </button>
        <button
          onClick={() => {
            setScore((s) => s + 100);
            setIdx((i) => i + 1);
            playSfx('correct', 0.85);
          }}
          className="temu-btn-forest rounded-full px-6 py-2.5 text-xs font-bold"
        >
          Berhasil Ditebak (+100)
        </button>
      </div>
    </div>
  );
}

// 5. RANKING TEMAN (10 prompt kocak acak + urutan item diacak)
function RankingTemanGame({ onFinish, sessionLength = 'medium' }: GameComponentProps) {
  const count = getStageCount(sessionLength, { short: 3, medium: 5, long: 8 });
  const [deck] = useState(() =>
    pickFreshDeck('ranking-teman', RANKING_POOL, count).map((p) => ({
      prompt: p.prompt,
      items: shuffleArray(p.items),
    }))
  );
  const [pIdx, setPIdx] = useState(0);
  const [order, setOrder] = useState<string[]>(deck[0].items);
  const [score, setScore] = useState(0);

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    playSfx('tick', 0.5);
    const copy = [...order];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setOrder(copy);
  };

  const lockRanking = () => {
    const nextScore = score + 120;
    setScore(nextScore);
    playSfx('correct', 0.8);
    if (pIdx + 1 >= deck.length) {
      onFinish(nextScore, `Semua ${deck.length} stage ranking selesai! #1 pilihan terakhir: "${order[0]}".`, true);
    } else {
      const next = pIdx + 1;
      setPIdx(next);
      setOrder(deck[next].items);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between text-xs font-bold text-[#6A6357]">
        <span>Stage {pIdx + 1}/{deck.length}</span>
        <span>Skor: {score}</span>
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
      <button onClick={lockRanking} className="w-full temu-btn-primary rounded-full py-3 text-sm font-bold">
        Kunci Peringkat &amp; Lanjut!
      </button>
    </div>
  );
}

// 6. TEBAK EMOJI (16 teka-teki acak + opsi A/B/C/D diacak)
function TebakEmojiGame({ onFinish, sessionLength = 'medium' }: GameComponentProps) {
  const count = getStageCount(sessionLength, { short: 5, medium: 8, long: 14 });
  const [deck] = useState(() =>
    pickFreshDeck('tebak-emoji', EMOJI_POOL, count).map((it) => {
      const shuf = shuffleQuizOptions(it.options, it.ans);
      return { emoji: it.emoji, options: shuf.options, ans: shuf.answerIndex };
    })
  );
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const item = deck[idx];

  const pick = (i: number) => {
    const ok = i === item.ans;
    const next = score + (ok ? 100 : 0);
    setScore(next);
    playTone(ok ? 720 : 210, 0.14);
    if (idx + 1 >= deck.length) onFinish(next, `Skor Tebak Emoji (${deck.length} stage): ${next}/${deck.length * 100}!`, next >= deck.length * 60);
    else setIdx((k) => k + 1);
  };

  return (
    <div className="space-y-5 text-center">
      <div className="flex justify-between text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] px-3.5 py-1">Stage {idx + 1}/{deck.length}</span>
        <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">Skor {score}</span>
      </div>
      <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 py-8 text-5xl tracking-widest">
        {item.emoji}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {item.options.map((o, i) => (
          <button key={o} onClick={() => pick(i)} className="temu-btn-secondary rounded-2xl py-3.5 text-sm font-bold">
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

// 7. WOULD YOU RATHER (14 dilema Indonesia acak + multi-stage)
function WouldYouRatherGame({ onFinish, sessionLength = 'medium' }: GameComponentProps) {
  const count = getStageCount(sessionLength, { short: 4, medium: 7, long: 12 });
  const [deck] = useState(() => pickFreshDeck('would-you-rather', WYR_POOL, count));
  const [idx, setIdx] = useState(0);
  const [chosen, setChosen] = useState<'a' | 'b' | null>(null);
  const item = deck[idx];

  return (
    <div className="space-y-4">
      <div className="text-xs font-extrabold text-center text-[#6A6357]">Stage {idx + 1}/{deck.length}</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          onClick={() => {
            setChosen('a');
            playSfx('pop', 0.8);
          }}
          className={`rounded-3xl p-6 border-2 text-left transition ${
            chosen === 'a' ? 'bg-[#C96B45] text-[#FFFDF9] border-[#C96B45]' : 'bg-[#FFF5EF] border-[#F0C8B5] hover:border-[#C96B45]'
          }`}
        >
          <span className="text-xs font-bold uppercase opacity-75">Pilihan A</span>
          <p className="mt-2 text-base font-extrabold">{item.a}</p>
          {chosen && <div className="mt-3 text-xl font-extrabold">{item.pctA}% memilih ini</div>}
        </button>
        <button
          onClick={() => {
            setChosen('b');
            playSfx('pop2', 0.8);
          }}
          className={`rounded-3xl p-6 border-2 text-left transition ${
            chosen === 'b' ? 'bg-[#264A3D] text-[#FFFDF9] border-[#264A3D]' : 'bg-[#F2F8F4] border-[#BBD9C6] hover:border-[#264A3D]'
          }`}
        >
          <span className="text-xs font-bold uppercase opacity-75">Pilihan B</span>
          <p className="mt-2 text-base font-extrabold">{item.b}</p>
          {chosen && <div className="mt-3 text-xl font-extrabold">{100 - item.pctA}% memilih ini</div>}
        </button>
      </div>
      {chosen && (
        <button
          onClick={() => {
            if (idx + 1 >= deck.length) onFinish(deck.length * 50, `Semua ${deck.length} dilema Nusantara sudah kamu pilih!`, true);
            else {
              setIdx((i) => i + 1);
              setChosen(null);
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

// 8. TEBAK LAGU (8 melodi Nusantara bebas royalti acak + pilihan diacak)
function TebakLaguGame({ onFinish, sessionLength = 'medium' }: GameComponentProps) {
  const count = getStageCount(sessionLength, { short: 3, medium: 5, long: 8 });
  const [deck] = useState(() =>
    pickFreshDeck('tebak-lagu', SONG_POOL, count).map((s) => ({
      ...s,
      options: shuffleArray(s.options),
    }))
  );
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [customAudioUrl, setCustomAudioUrl] = useState<string | null>(null);
  const song = deck[idx];

  return (
    <div className="space-y-4 text-center">
      <div className="flex justify-between text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] px-3.5 py-1">Stage {idx + 1}/{deck.length}</span>
        <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">Skor: {score}</span>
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
            onClick={() => {
              const ok = opt === song.title;
              const next = score + (ok ? 120 : 0);
              setScore(next);
              playTone(ok ? 740 : 200, 0.15);
              if (idx + 1 >= deck.length) onFinish(next, `Skor Tebak Lagu (${deck.length} stage): ${next}!`, next >= deck.length * 70);
              else setIdx((i) => i + 1);
            }}
            className="temu-btn-secondary rounded-2xl py-3 text-xs font-bold"
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}

// 9. TEBAK GAMBAR (14 rebus visual acak + multi-stage)
function TebakGambarGame({ onFinish, sessionLength = 'medium' }: GameComponentProps) {
  const count = getStageCount(sessionLength, { short: 4, medium: 7, long: 12 });
  const [deck] = useState(() => pickFreshDeck('tebak-gambar', REBUS_POOL, count));
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState(0);
  const [err, setErr] = useState('');
  const item = deck[idx];

  const check = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim().toUpperCase() === item.answer) {
      const next = score + (showHint ? 80 : 120);
      setScore(next);
      setInput('');
      setShowHint(false);
      setErr('');
      playSfx('correct', 0.85);
      if (idx + 1 >= deck.length) onFinish(next, `Semua ${deck.length} stage Tebak Gambar terpecahkan! Skor: ${next}`, true);
      else setIdx((i) => i + 1);
    } else {
      playSfx('wrong', 0.7);
      setErr('Belum tepat — perhatikan gabungan ikonnya!');
    }
  };

  return (
    <div className="space-y-4 text-center">
      <div className="flex justify-between text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] px-3.5 py-1">Stage {idx + 1}/{deck.length}</span>
        <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">Skor {score}</span>
      </div>
      <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 p-8">
        <div className="text-4xl font-extrabold">{item.visual}</div>
        {showHint ? (
          <p className="mt-3 text-xs font-bold text-[#264A3D]">Hint: {item.hint}</p>
        ) : (
          <button onClick={() => setShowHint(true)} className="mt-3 text-xs font-bold text-[#C96B45] underline">
            Buka Hint (-40 poin)
          </button>
        )}
      </div>
      {err && <p className="text-xs font-bold text-[#C96B45]">{err}</p>}
      <form onSubmit={check} className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Tulis frasa jawaban…"
          className="flex-1 rounded-xl bg-white border border-[#24231F]/20 px-3.5 py-2.5 text-sm font-bold uppercase"
        />
        <button type="submit" className="temu-btn-primary rounded-full px-5 text-xs font-bold">
          Cek
        </button>
      </form>
      <button
        onClick={() => {
          setShowHint(false);
          setErr('');
          if (idx + 1 >= deck.length) onFinish(score, `Tebak gambar selesai! Skor: ${score}`, score >= 160);
          else setIdx((i) => i + 1);
        }}
        className="text-xs text-[#6A6357] underline font-semibold"
      >
        Lewati stage ini (Jawaban: {showHint ? item.answer : 'lewati'})
      </button>
    </div>
  );
}

// 10. CERITA BERANTAI (8 premis acak + target babak sesuai Cepat/Sedang/Panjang)
function CeritaBerantaiGame({ onFinish, currentUserName, sessionLength = 'medium' }: GameComponentProps) {
  const maxLines = getStageCount(sessionLength, { short: 4, medium: 7, long: 11 });
  const [starter] = useState(() => pickFreshDeck('cerita-berantai', STORY_STARTERS_POOL, 1)[0]);
  const [sentences, setSentences] = useState<{ author: string; text: string }[]>([
    { author: 'TEMU Narrator', text: starter },
  ]);
  const [draft, setDraft] = useState('');

  const addSentence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    const next = [...sentences, { author: currentUserName, text: draft.trim() }];
    setSentences(next);
    setDraft('');
    playSfx('pop', 0.8);
    if (next.length >= maxLines) {
      onFinish(maxLines * 40, `Cerita berantai ${maxLines} babak selesai! Kisah absurd yang seru tercipta.`, true);
    }
  };

  return (
    <div className="space-y-4">
      <div className="text-xs font-extrabold">
        Babak {sentences.length}/{maxLines} — Lanjutkan kisahnya dengan 1 kalimat kocak!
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
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Tulis 1 kalimat lanjutan cerita…"
          className="flex-1 rounded-xl bg-white border border-[#24231F]/20 px-3.5 py-2.5 text-sm"
        />
        <button type="submit" className="temu-btn-primary rounded-full px-5 text-xs font-bold">
          Sambung!
        </button>
      </form>
    </div>
  );
}

// 11. DEBAT RECEH (12 mosi acak + multi-ronde)
function DebatRecehGame({ onFinish, sessionLength = 'medium' }: GameComponentProps) {
  const count = getStageCount(sessionLength, { short: 2, medium: 4, long: 7 });
  const [deck] = useState(() => pickFreshDeck('debat-receh', DEBAT_POOL, count));
  const [mIdx, setMIdx] = useState(0);
  const [side, setSide] = useState<'pro' | 'kontra'>('pro');
  const [arg, setArg] = useState('');
  const [args, setArgs] = useState<{ side: string; text: string }[]>([]);
  const [totalArgs, setTotalArgs] = useState(0);

  const submitArg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!arg.trim()) return;
    setArgs((a) => [...a, { side: side === 'pro' ? 'PRO' : 'KONTRA', text: arg.trim() }]);
    setTotalArgs((n) => n + 1);
    setArg('');
    playSfx('pop', 0.75);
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
      <div className="space-y-1.5">
        {args.map((a, i) => (
          <div key={i} className="rounded-xl bg-[#FFF7E8] border border-[#24231F]/8 px-3 py-2 text-xs">
            <strong className="text-[#C96B45]">{a.side}:</strong> {a.text}
          </div>
        ))}
      </div>
      <div className="flex justify-between pt-2">
        {mIdx + 1 < deck.length ? (
          <button
            onClick={() => {
              playSfx('switch', 0.7);
              setMIdx((m) => m + 1);
              setArgs([]);
            }}
            className="temu-btn-secondary rounded-full px-4 py-2 text-xs font-bold"
          >
            Lanjut Mosi Berikutnya →
          </button>
        ) : (
          <span />
        )}
        <button
          onClick={() =>
            onFinish(150 + totalArgs * 40, `Sidang Debat Receh (${mIdx + 1} mosi) selesai dengan ${totalArgs} argumen!`, true)
          }
          className="temu-btn-forest rounded-full px-5 py-2 text-xs font-bold"
        >
          Selesaikan Sidang
        </button>
      </div>
    </div>
  );
}

// 12. HOT SEAT (15 pertanyaan acak + timer Cepat/Sedang/Panjang)
function HotSeatGame({ onFinish, currentUserName, sessionLength = 'medium' }: GameComponentProps) {
  const totalSec = sessionLength === 'short' ? 40 : sessionLength === 'long' ? 100 : 65;
  const [queue, setQueue] = useState(() => pickFreshDeck('hot-seat', HOT_SEAT_POOL, HOT_SEAT_POOL.length));
  const [idx, setIdx] = useState(0);
  const [customQ, setCustomQ] = useState('');
  const [timeLeft, setTimeLeft] = useState(totalSec);
  const [answered, setAnswered] = useState(0);

  useEffect(() => {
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
  }, [answered, currentUserName, onFinish]);

  return (
    <div className="space-y-4 text-center">
      <div className="flex justify-between text-xs font-extrabold">
        <span>Di Kursi Panas: {currentUserName} · Dijawab: {answered}</span>
        <span className="rounded-full bg-[#C96B45] text-white px-3.5 py-1">⏱️ {timeLeft}d</span>
      </div>
      <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 p-7">
        <p className="text-xl font-extrabold">{queue[idx % queue.length]}</p>
      </div>
      <button
        onClick={() => {
          setAnswered((a) => a + 1);
          setIdx((i) => i + 1);
          playSfx('correct', 0.8);
        }}
        className="temu-btn-primary rounded-full px-7 py-3 text-sm font-bold"
      >
        Sudah Dijawab! Pertanyaan Berikutnya (+50)
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!customQ.trim()) return;
          setQueue((q) => [q[idx % q.length], customQ.trim(), ...q.slice(1)]);
          setCustomQ('');
          playSfx('pop', 0.65);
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

// 13. TEBAK SUARA — 20 Rekaman Suara Asli (Real Field Audio!) + Anti-Ulang
function TebakSuaraGame({ onFinish, sessionLength = 'medium' }: GameComponentProps) {
  const count = getStageCount(sessionLength, { short: 5, medium: 8, long: 14 });
  const [deck] = useState(() =>
    pickFreshDeck('tebak-suara-real', SFX_POOL, count).map((s) => ({
      ...s,
      options: shuffleArray(s.options),
    }))
  );
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const item = deck[idx];

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setIsPlaying(false);
  };

  useEffect(() => {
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
    if (picked !== null) return;
    stopAudio();
    setPicked(opt);
    const ok = opt === item.answer;
    const next = score + (ok ? 100 : 0);
    setScore(next);
    playSfx(ok ? 'correct' : 'wrong', 0.85);

    setTimeout(() => {
      if (idx + 1 >= deck.length) {
        onFinish(next, `Telinga tajam! Skor Tebak Suara Asli (${deck.length} stage): ${next}/${deck.length * 100}.`, next >= deck.length * 60);
      } else {
        setIdx((i) => i + 1);
        setPicked(null);
      }
    }, 950);
  };

  return (
    <div className="space-y-4 text-center">
      <div className="flex justify-between text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] border border-[#F2DC9B] px-3.5 py-1">
          Stage {idx + 1}/{deck.length} · {item.category}
        </span>
        <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">Skor {score}</span>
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
          if (picked !== null) {
            if (opt === item.answer) cls = 'bg-[#264A3D] text-[#FFFDF9] border-[#264A3D]';
            else if (opt === picked) cls = 'bg-[#FCEEEF] text-[#C96B45] border-[#C96B45]';
          }
          return (
            <button
              key={opt}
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

// 14. SI PALING... (14 julukan Gen Z acak + multi-stage)
function SiPalingGame({ onFinish, mpSession, currentUserName, sessionLength = 'medium' }: GameComponentProps) {
  const count = getStageCount(sessionLength, { short: 4, medium: 7, long: 12 });
  const [deck] = useState(() => pickFreshDeck('si-paling', SI_PALING_POOL, count));
  const [idx, setIdx] = useState(0);
  const [tally, setTally] = useState<Record<string, number>>({});
  const candidates = mpSession
    ? mpSession.players.map((p) => p.displayName)
    : [currentUserName, 'Nadia (Jogja)', 'Bagas (Bandung)', 'Daffa (Makassar)'];

  const vote = (name: string) => {
    const next = { ...tally, [name]: (tally[name] ?? 0) + 1 };
    setTally(next);
    playSfx('pop', 0.8);
    if (idx + 1 >= deck.length) {
      const top = Object.entries(next).sort((a, b) => b[1] - a[1])[0];
      onFinish(deck.length * 40, `Pemenang gelar terbanyak (${deck.length} babak): ${top?.[0] ?? currentUserName} (${top?.[1] ?? 1} gelar)!`, true);
    } else setIdx((i) => i + 1);
  };

  return (
    <div className="space-y-4 text-center">
      <div className="text-xs font-extrabold text-[#6A6357]">Stage {idx + 1}/{deck.length}</div>
      <div className="rounded-3xl bg-[#FDF4DC] border-2 border-[#F2DC9B] p-6 text-xl font-extrabold text-[#24231F]">
        {deck[idx]}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {candidates.map((c) => (
          <button key={c} onClick={() => vote(c)} className="temu-card temu-card-interactive p-4 font-bold text-sm">
            Vote {c}
          </button>
        ))}
      </div>
    </div>
  );
}

// 15. MISI RAHASIA (12 misi acak + multi-misi sesuai panjang sesi)
function MisiRahasiaGame({ onFinish, sessionLength = 'medium' }: GameComponentProps) {
  const count = getStageCount(sessionLength, { short: 1, medium: 3, long: 5 });
  const [deck] = useState(() => pickFreshDeck('misi-rahasia', MISSIONS_POOL, count));
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [open, setOpen] = useState(false);

  const resolveMission = (success: boolean) => {
    const nextScore = score + (success ? 200 : 50);
    setScore(nextScore);
    playSfx(success ? 'correct' : 'drop', 0.85);
    setOpen(false);
    if (idx + 1 >= deck.length) {
      onFinish(nextScore, `${deck.length} misi rahasia selesai dijalankan! Skor agen: ${nextScore}.`, nextScore >= deck.length * 120);
    } else {
      setIdx((i) => i + 1);
    }
  };

  return (
    <div className="space-y-5 text-center">
      <div className="flex justify-between text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] px-3.5 py-1">Misi {idx + 1}/{deck.length}</span>
        <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">Skor: {score}</span>
      </div>
      <div className="rounded-3xl bg-[#264A3D] text-[#FFFDF9] p-7 space-y-4">
        <span className="text-xs font-bold uppercase text-[#F4C66A]">Amplop Agen Rahasia #{idx + 1}</span>
        <p className="text-lg font-extrabold">
          {open ? deck[idx] : 'Klik tombol di bawah untuk mengintip Misi Rahasiamu secara privat'}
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
        <button onClick={() => resolveMission(true)} className="temu-btn-primary rounded-full px-6 py-3 text-xs font-bold inline-flex items-center gap-1.5">
          <Check className="h-4 w-4" /> Misi Sukses (+200)
        </button>
        <button onClick={() => resolveMission(false)} className="temu-btn-secondary rounded-full px-5 py-3 text-xs font-bold inline-flex items-center gap-1.5">
          <X className="h-4 w-4" /> Ketahuan (+50)
        </button>
      </div>
    </div>
  );
}

// 16. ANGKRINGAN DEEP TALK (Shoe-shuffled per mood)
function AngkringanDeepTalkGame({ onFinish, sessionLength = 'medium' }: GameComponentProps) {
  const targetCards = getStageCount(sessionLength, { short: 4, medium: 7, long: 12 });
  const [mood, setMood] = useState<'Hangat' | 'Nostalgia' | 'Refleksi'>('Hangat');
  const [decks] = useState(() => ({
    Hangat: pickFreshDeck('deeptalk-hangat', DEEP_TALK_POOL.Hangat, Math.min(targetCards, DEEP_TALK_POOL.Hangat.length)),
    Nostalgia: pickFreshDeck('deeptalk-nostalgia', DEEP_TALK_POOL.Nostalgia, Math.min(targetCards, DEEP_TALK_POOL.Nostalgia.length)),
    Refleksi: pickFreshDeck('deeptalk-refleksi', DEEP_TALK_POOL.Refleksi, Math.min(targetCards, DEEP_TALK_POOL.Refleksi.length)),
  }));
  const [idx, setIdx] = useState(0);
  const [drawnCount, setDrawnCount] = useState(1);
  const [saved, setSaved] = useState<string[]>([]);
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
              setMood(m);
              setIdx(0);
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
          Kartu {drawnCount}/{targetCards} · {mood}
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
            setIdx((i) => i + 1);
            setDrawnCount((c) => c + 1);
          }}
          className="temu-btn-primary rounded-full px-5 py-2 text-xs font-bold"
        >
          Kartu Berikutnya →
        </button>
        <button
          onClick={() => onFinish(100 + drawnCount * 20, `Sesi Angkringan Deep Talk selesai (${drawnCount} kartu dibahas, ${saved.length} disimpan).`, true)}
          className="temu-btn-forest rounded-full px-4 py-2 text-xs font-bold"
        >
          Tutup Sesi
        </button>
      </div>
    </div>
  );
}

// 17. KARAOKE ROOM (5 lagu daerah Nusantara shoe-shuffled + track lokal)
function KaraokeRoomGame({ onFinish }: GameComponentProps) {
  const [tracks] = useState(() => pickFreshDeck('karaoke-room', KARAOKE_POOL, KARAOKE_POOL.length));
  const [trackIdx, setTrackIdx] = useState(0);
  const [lineIdx, setLineIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [claps, setClaps] = useState(0);
  const [customUrl, setCustomUrl] = useState<string | null>(null);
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
              setTrackIdx(i);
              setLineIdx(0);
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
            setClaps((c) => c + 1);
            playSfx('glass', 0.7);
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
          onClick={() => onFinish(120 + claps * 15, `Penampilan karaoke sukses! Dapat ${claps} tepuk tangan.`, true)}
          className="temu-btn-forest rounded-full px-4 py-2.5 text-xs font-bold"
        >
          Selesai Nyanyi
        </button>
      </div>
      {customUrl && <audio controls src={customUrl} className="mx-auto" />}
    </div>
  );
}

// 18. TEBAK DAERAH (12 kota dari Sabang-Merauke acak + pilihan diacak)
function TebakDaerahGame({ onFinish, sessionLength = 'medium' }: GameComponentProps) {
  const count = getStageCount(sessionLength, { short: 4, medium: 7, long: 11 });
  const [deck] = useState(() =>
    pickFreshDeck('tebak-daerah', DAERAH_POOL, count).map((d) => ({
      ...d,
      options: shuffleArray(d.options),
    }))
  );
  const [idx, setIdx] = useState(0);
  const [tier, setTier] = useState(1);
  const [score, setScore] = useState(0);
  const item = deck[idx];

  const pick = (opt: string) => {
    const ok = opt === item.answer;
    const pts = ok ? (tier === 1 ? 150 : tier === 2 ? 100 : 60) : 0;
    const next = score + pts;
    setScore(next);
    playTone(ok ? 720 : 210, 0.14);
    if (idx + 1 >= deck.length) onFinish(next, `Keliling ${deck.length} kota Nusantara selesai! Skor: ${next}.`, next >= deck.length * 75);
    else {
      setIdx((i) => i + 1);
      setTier(1);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] px-3.5 py-1">Stage {idx + 1}/{deck.length}</span>
        <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">Skor: {score}</span>
      </div>
      <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 p-5 space-y-2">
        {item.clues.slice(0, tier).map((c, i) => (
          <div key={c} className="rounded-xl bg-white border border-[#24231F]/10 px-3.5 py-2 text-sm font-bold">
            Clue #{i + 1}: {c}
          </div>
        ))}
        {tier < 3 && (
          <button onClick={() => setTier((t) => t + 1)} className="text-xs font-bold text-[#C96B45] underline">
            + Buka Clue #{tier + 1} (Poin jadi {tier === 1 ? 100 : 60})
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {item.options.map((o) => (
          <button key={o} onClick={() => pick(o)} className="temu-btn-secondary rounded-2xl py-3 text-sm font-bold">
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

// 19. VIRTUAL NONGKRONG (Menu lengkap + suara ambient real + mini poll shoe-shuffled!)
function VirtualNongkrongGame({ onFinish }: GameComponentProps) {
  const [tableItems, setTableItems] = useState<string[]>(['☕ Wedang Jahe']);
  const [pollDeck] = useState(() => pickFreshDeck('nongkrong-poll', NONGKRONG_POLLS, NONGKRONG_POLLS.length));
  const [pollIdx, setPollIdx] = useState(0);
  const [pollVotes, setPollVotes] = useState({ a: 3, b: 2 });
  const ambientRef = useRef<HTMLAudioElement | null>(null);
  const [activeAmbient, setActiveAmbient] = useState<string | null>(null);
  const menu = ['☕ Wedang Jahe', '🧋 Es Kopi Susu', '🍢 Sate Usus', '🍌 Pisang Bakar', '🍜 Indomie Telor', '🥟 Mendoan'];
  const poll = pollDeck[pollIdx % pollDeck.length];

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
                setTableItems((prev) => [...prev.slice(-7), m]);
                playSfx('pop', 0.7);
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
                  activeAmbient === amb.k
                    ? 'bg-[#264A3D] text-[#FFFDF9] border-[#264A3D]'
                    : 'temu-btn-secondary'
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
                setPollIdx((p) => (p + 1) % NONGKRONG_POLLS.length);
                setPollVotes({ a: 2, b: 2 });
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
                setPollVotes((p) => ({ ...p, a: p.a + 1 }));
              }}
              className="flex-1 rounded-full bg-[#FDF4DC] border border-[#F2DC9B] py-1.5 text-xs font-bold"
            >
              {poll.a} ({pollVotes.a})
            </button>
            <button
              onClick={() => {
                playSfx('pop2', 0.7);
                setPollVotes((p) => ({ ...p, b: p.b + 1 }));
              }}
              className="flex-1 rounded-full bg-[#FCEEEF] border border-[#F1C5CE] py-1.5 text-xs font-bold"
            >
              {poll.b} ({pollVotes.b})
            </button>
          </div>
        </div>
      </div>

      <button
        onClick={() => onFinish(100 + tableItems.length * 15, `Nongkrong santai selesai dengan ${tableItems.length} suguhan di meja!`, true)}
        className="w-full temu-btn-forest rounded-full py-2.5 text-xs font-bold"
      >
        Beres Nongkrong &amp; Simpan Kenangan
      </button>
    </div>
  );
}

// 20. BIKIN CERITA BARENG (Shoe-shuffled skenario agar tidak mengulang cerita yang sama!)
function BikinCeritaBarengGame({ onFinish }: GameComponentProps) {
  const [initialScenario] = useState(() => pickFreshDeck('bikin-cerita-bareng', STORY_SCENARIOS, 1)[0]);
  const [scenarioIdx, setScenarioIdx] = useState(() =>
    Math.max(0, STORY_SCENARIOS.findIndex((s) => s.title === initialScenario.title))
  );
  const scenario = STORY_SCENARIOS[scenarioIdx];
  const [nodeIdx, setNodeIdx] = useState(0);
  const [log, setLog] = useState<string[]>([scenario.nodes[0].text]);
  const node = scenario.nodes[nodeIdx];

  const switchScenario = (nextIdx: number) => {
    playSfx('switch', 0.7);
    setScenarioIdx(nextIdx);
    setNodeIdx(0);
    setLog([STORY_SCENARIOS[nextIdx].nodes[0].text]);
  };

  const pick = (choice: { label: string; next: number }) => {
    const nextNode = scenario.nodes[choice.next];
    setNodeIdx(choice.next);
    setLog((prev) => [...prev, `Pilihan Room: ${choice.label}`, nextNode.text]);
    playSfx('pop', 0.8);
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
          onClick={() => onFinish(220, `Kisah "${scenario.title}" selesai ditulis bersama!`, true)}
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
