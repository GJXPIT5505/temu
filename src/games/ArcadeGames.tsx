import React, { useEffect, useRef, useState } from 'react';
import type { AuthoritativeGameSession, SessionLength } from '../../shared/types';
import { playSfx } from './soundSynth';
import { getMpSeed, getSharedMpState, pickFreshDeck, shuffleArray, useSoloGameState } from './gameUtils';

export interface GameComponentProps {
  onFinish: (score: number, summary: string, won?: boolean) => void;
  onScoreUpdate?: (score: number) => void;
  sessionLength?: SessionLength;
  soloSeed?: number;
  mpSession?: AuthoritativeGameSession | null;
  mpSecret?: Record<string, unknown>;
  sendMpAction?: (type: string, payload?: Record<string, unknown>) => Promise<void>;
  currentUserId: string;
  currentUserName: string;
}

// ============================================================================
// 1. TANGKAP CILOK — 60fps Hardware-Accelerated Canvas + Delta-Time Physics
//    Zero React DOM re-renders per frame -> silky smooth on low-end phones!
// ============================================================================
interface FallingItem {
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  speed: number; // normalized height / sec
  kind: 'cilok' | 'tahu' | 'kacang' | 'cabai';
}

export function TangkapCilokGame({ onFinish, onScoreUpdate, sessionLength = 'medium' }: GameComponentProps) {
  const totalSec = sessionLength === 'short' ? 25 : sessionLength === 'long' ? 70 : 45;
  const maxLives = sessionLength === 'long' ? 4 : 3;
  const [hud, setHud] = useState({ score: 0, lives: maxLives, timeLeft: totalSec, combo: 0, stage: 1, stageName: 'Stage 1 · Gerobak Sore' });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bowlXRef = useRef(0.5);
  const keysRef = useRef({ left: false, right: false });
  const finishedRef = useRef(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') keysRef.current.right = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') keysRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(300, Math.round(rect.width * dpr));
      canvas.height = Math.max(260, Math.round(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let items: FallingItem[] = [];
    let score = 0;
    let lives = maxLives;
    let combo = 0;
    let remainingSec = totalSec;
    let spawnAcc = 0;
    let lastTs = performance.now();
    let lastSecShown = totalSec;
    let rafId = 0;
    const stageNames = [
      'Stage 1 · Gerobak Sore',
      'Stage 2 · Jam Ramai Kampus',
      'Stage 3 · Rush Hour Malam Minggu',
      'Stage 4 · Festival Jajanan Nusantara',
    ];

    const getStageInfo = (elapsed: number) => {
      const idx = Math.min(stageNames.length - 1, Math.floor(elapsed / 16));
      return { stage: idx + 1, stageName: stageNames[idx], speedMul: 1 + idx * 0.16, spawnEvery: Math.max(0.28, 0.44 - idx * 0.05) };
    };

    const drawRoundRect = (x: number, y: number, w: number, h: number, r: number | number[]) => {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fill();
      ctx.stroke();
    };

    const frame = (now: number) => {
      if (finishedRef.current) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      // Keyboard movement smooth per dt
      if (keysRef.current.left) bowlXRef.current = Math.max(0.1, bowlXRef.current - 0.85 * dt);
      if (keysRef.current.right) bowlXRef.current = Math.min(0.9, bowlXRef.current + 0.85 * dt);

      remainingSec -= dt;
      const elapsed = totalSec - remainingSec;
      const stInfo = getStageInfo(elapsed);
      const secCeil = Math.max(0, Math.ceil(remainingSec));
      if (secCeil !== lastSecShown) {
        lastSecShown = secCeil;
        setHud({ score, lives, timeLeft: secCeil, combo, stage: stInfo.stage, stageName: stInfo.stageName });
      }
      if (remainingSec <= 0) {
        finishedRef.current = true;
        onFinish(score, `Berhasil menaklukkan sampai ${stInfo.stageName} dengan skor ${score}!`, score >= 120);
        return;
      }

      // Spawn items smoothly scaled by stage
      spawnAcc += dt;
      if (spawnAcc >= stInfo.spawnEvery) {
        spawnAcc = 0;
        const r = Math.random();
        const kind: FallingItem['kind'] =
          r < 0.24 ? 'cabai' : r < 0.37 ? 'kacang' : r < 0.64 ? 'tahu' : 'cilok';
        items.push({
          x: 0.1 + Math.random() * 0.8,
          y: -0.05,
          speed: (0.44 + Math.random() * 0.3) * stInfo.speedMul,
          kind,
        });
      }

      // Update items & collision
      const nextItems: FallingItem[] = [];
      let hudDirty = false;
      for (const it of items) {
        it.y += it.speed * dt;
        if (it.y >= 0.78 && it.y <= 0.92 && Math.abs(it.x - bowlXRef.current) <= 0.125) {
          if (it.kind === 'cabai') {
            playSfx('wrong', 0.85);
            lives -= 1;
            combo = 0;
            hudDirty = true;
            if (lives <= 0) {
              finishedRef.current = true;
              setHud({ score, lives: 0, timeLeft: secCeil, combo: 0, stage: stInfo.stage, stageName: stInfo.stageName });
              onFinish(score, `Kepedesan cabai gosong di ${stInfo.stageName}! Refleks kamu keren banget.`, score >= 100);
              return;
            }
          } else {
            const pts = it.kind === 'kacang' ? 35 : it.kind === 'tahu' ? 20 : 10;
            score += pts;
            combo += 1;
            hudDirty = true;
            onScoreUpdate?.(score);
            playSfx(it.kind === 'kacang' ? 'glass' : 'pop', 0.8);
          }
          continue;
        }
        if (it.y < 1.08) nextItems.push(it);
      }
      items = nextItems;
      if (hudDirty) setHud({ score, lives, timeLeft: secCeil, combo, stage: stInfo.stage, stageName: stInfo.stageName });

      // Render on Canvas (60fps smooth)
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#264A3D');
      grad.addColorStop(1, '#1A332A');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Helper text
      ctx.fillStyle = 'rgba(255,247,232,0.55)';
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Geser jari / mouse / panah kiri-kanan untuk menangkap cilok!', w / 2, 22);

      // Draw falling food pills
      for (const it of items) {
        const px = it.x * w;
        const py = it.y * h;
        const style =
          it.kind === 'cilok'
            ? { bg: '#FFF7E8', txt: '#24231F', icon: '🍡', pts: '+10' }
            : it.kind === 'tahu'
            ? { bg: '#F4C66A', txt: '#24231F', icon: '🟡', pts: '+20' }
            : it.kind === 'kacang'
            ? { bg: '#356654', txt: '#FFF7E8', icon: '🥣', pts: '+35' }
            : { bg: '#C96B45', txt: '#FFF7E8', icon: '🌶️', pts: 'Awas' };

        ctx.fillStyle = style.bg;
        ctx.strokeStyle = '#24231F';
        ctx.lineWidth = 1.6;
        drawRoundRect(px - 22, py - 22, 44, 44, 14);

        ctx.font = '20px sans-serif';
        ctx.fillText(style.icon, px, py + 2);
        ctx.fillStyle = style.txt;
        ctx.font = '800 9px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(style.pts, px, py + 15);
      }

      // Draw gerobak bowl
      const bx = bowlXRef.current * w;
      const by = h - 46;
      ctx.fillStyle = '#C96B45';
      ctx.strokeStyle = '#FFF7E8';
      ctx.lineWidth = 2;
      drawRoundRect(bx - 48, by, 96, 36, [8, 8, 22, 22]);
      ctx.fillStyle = '#FFF7E8';
      ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('MANGKUK', bx, by + 22);

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [onFinish, onScoreUpdate, maxLives, totalSec]);

  const updatePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    bowlXRef.current = Math.max(0.1, Math.min(0.9, (e.clientX - rect.left) / rect.width));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <div className="flex items-center gap-2.5">
          <span className="rounded-full bg-[#E9F2EC] text-[#264A3D] px-3 py-1">{hud.stageName}</span>
          <span className="rounded-full bg-[#FDF4DC] border border-[#F2DC9B] px-3.5 py-1">Skor: {hud.score}</span>
          <span className="rounded-full bg-[#FCEEEF] border border-[#F1C5CE] px-3.5 py-1">
            Nyawa: {'❤️'.repeat(Math.max(0, hud.lives))}
          </span>
          {hud.combo >= 3 && (
            <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3 py-1">Combo x{hud.combo}!</span>
          )}
        </div>
        <span className="rounded-full bg-[#24231F] text-[#FFFDF9] px-3.5 py-1">⏱️ {hud.timeLeft}d</span>
      </div>

      <canvas
        ref={canvasRef}
        onPointerDown={updatePointer}
        onPointerMove={updatePointer}
        className="w-full h-[340px] sm:h-[370px] rounded-3xl border border-[#24231F]/15 touch-none select-none cursor-ew-resize block"
      />
    </div>
  );
}

// ============================================================================
// 2. BALAP KELERENG — Delta-Time Smooth Timing Bar + MP Socket.IO Sync
// ============================================================================
const MARBLE_RIVAL_CITIES = [
  'Gundu Jogja',
  'Gundu Bandung',
  'Gundu Makassar',
  'Gundu Surabaya',
  'Gundu Medan',
  'Gundu Denpasar',
  'Gundu Malang',
  'Gundu Palembang',
  'Gundu Manado',
  'Gundu Solo',
  'Gundu Padang',
  'Gundu Jayapura',
];

export function BalapKelerengGame({ onFinish, mpSession, sendMpAction, currentUserId, currentUserName }: GameComponentProps) {
  const needleRef = useRef<HTMLDivElement | null>(null);
  const meterValRef = useRef(50);
  const [soloPositions, setSoloPositions] = useState(() => {
    const rivals = pickFreshDeck('balap-kelereng-rivals', MARBLE_RIVAL_CITIES, 3);
    const colors = ['#264A3D', '#D9962B', '#C75D77'];
    return [
      { id: currentUserId, name: `${currentUserName} (Kamu)`, pos: 0, color: '#C96B45' },
      ...rivals.map((name, i) => ({ id: `bot-${i + 1}`, name, pos: 0, color: colors[i] })),
    ];
  });
  const [statusText, setStatusText] = useState('Tap DORONG saat jarum di zona HIJAU untuk Turbo Boost!');
  const finishedRef = useRef(false);

  // 60fps direct-DOM rAF needle movement (ZERO React re-renders per frame!)
  useEffect(() => {
    let dir = 1;
    let last = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      meterValRef.current += dir * 125 * dt;
      if (meterValRef.current >= 96) {
        meterValRef.current = 96;
        dir = -1;
      } else if (meterValRef.current <= 4) {
        meterValRef.current = 4;
        dir = 1;
      }
      if (needleRef.current) {
        needleRef.current.style.left = `${meterValRef.current}%`;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (mpSession) return;
    const iv = setInterval(() => {
      if (finishedRef.current) return;
      setSoloPositions((prev) => {
        const next = prev.map((r) =>
          r.id === currentUserId ? r : { ...r, pos: Math.min(100, r.pos + 1.5 + Math.random() * 2.3) }
        );
        const winner = next.find((r) => r.pos >= 100);
        if (winner && !finishedRef.current) {
          finishedRef.current = true;
          const won = winner.id === currentUserId;
          onFinish(won ? 300 : 120, won ? 'Gundu kamu finis PERTAMA!' : `${winner.name} lebih dulu menyentuh garis finis.`, won);
        }
        return next;
      });
    }, 200);
    return () => clearInterval(iv);
  }, [mpSession, currentUserId, onFinish]);

  const handleBoost = () => {
    const perfect = meterValRef.current >= 38 && meterValRef.current <= 62;
    playSfx(perfect ? 'correct' : 'pop', 0.85);
    setStatusText(perfect ? 'PERFECT BOOST! Gundu melesat kencang!' : 'Dorongan standar — bidik zona hijau tengah!');

    if (mpSession && sendMpAction) {
      sendMpAction('boost', { perfect });
      return;
    }

    setSoloPositions((prev) => {
      const next = prev.map((r) =>
        r.id === currentUserId ? { ...r, pos: Math.min(100, r.pos + (perfect ? 9 : 4.5)) } : r
      );
      const me = next.find((r) => r.id === currentUserId);
      if (me && me.pos >= 100 && !finishedRef.current) {
        finishedRef.current = true;
        onFinish(300, 'Gundu kamu menjuarai Balap Kelereng Nusantara!', true);
      }
      return next;
    });
  };

  const lanes = mpSession
    ? mpSession.players.map((p, i) => ({
        id: p.userId,
        name: p.displayName,
        pos: Number(((mpSession.state.positions as Record<string, number>) ?? {})[p.userId] ?? 0),
        color: ['#C96B45', '#264A3D', '#D9962B', '#C75D77'][i % 4],
      }))
    : soloPositions;

  return (
    <div className="space-y-5">
      <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/10 p-5 space-y-3.5">
        {lanes.map((lane) => (
          <div key={lane.id} className="space-y-1">
            <div className="flex justify-between text-xs font-bold">
              <span>{lane.name}</span>
              <span>{Math.round(lane.pos)}%</span>
            </div>
            <div className="relative h-9 rounded-full bg-[#FFFDF9] border border-[#24231F]/12 overflow-hidden">
              <div className="absolute inset-y-0 right-3 w-1.5 border-r-2 border-dashed border-[#C96B45]" />
              <div
                style={{ left: `calc(${Math.min(92, lane.pos)}% + 6px)`, backgroundColor: lane.color }}
                className="absolute top-1/2 -translate-y-1/2 h-7 w-7 rounded-full border-2 border-[#FFFDF9] shadow-sm transition-all duration-100 flex items-center justify-center text-[10px] font-extrabold text-white"
              >
                ●
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-2.5 text-center">
        <p className="text-xs font-bold text-[#264A3D]">{statusText}</p>
        <div className="relative h-7 rounded-full bg-white border border-[#24231F]/15 overflow-hidden max-w-md mx-auto">
          <div className="absolute inset-y-0 left-[38%] w-[24%] bg-[#264A3D]/25 border-x border-[#264A3D]/50" />
          <div
            ref={needleRef}
            style={{ left: '50%' }}
            className="absolute top-0 bottom-0 w-3 -translate-x-1/2 bg-[#C96B45] rounded-full will-change-[left]"
          />
        </div>
        <button
          onPointerDown={(e) => {
            e.preventDefault();
            handleBoost();
          }}
          className="temu-btn-primary rounded-full px-10 py-3.5 text-base font-extrabold touch-manipulation"
        >
          DORONG GUNDU!
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// 3. BALAP BECAK — 60fps Hardware-Accelerated Canvas 3-Lane Malioboro Racer
// ============================================================================
export function BalapBecakGame({ onFinish, onScoreUpdate, sessionLength = 'medium' }: GameComponentProps) {
  const totalSec = sessionLength === 'short' ? 25 : sessionLength === 'long' ? 70 : 45;
  const [hud, setHud] = useState({ score: 0, timeLeft: totalSec, zone: 'Stage 1 · Alun-Alun' });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const laneRef = useRef(1);
  const finishedRef = useRef(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') {
        laneRef.current = Math.max(0, laneRef.current - 1);
        playSfx('tick', 0.4);
      }
      if (e.key === 'ArrowRight' || e.key === 'd') {
        laneRef.current = Math.min(2, laneRef.current + 1);
        playSfx('tick', 0.4);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(260, Math.round(rect.width * dpr));
      canvas.height = Math.max(280, Math.round(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let obs: { lane: number; y: number; type: 'cone' | 'teh' }[] = [];
    let score = 0;
    let scoreAcc = 0;
    let spawnAcc = 0;
    let remaining = totalSec;
    let lastSec = totalSec;
    let roadOffset = 0;
    let lastTs = performance.now();
    let raf = 0;
    const zones = ['Stage 1 · Alun-Alun', 'Stage 2 · Malioboro', 'Stage 3 · Tugu Jogja', 'Stage 4 · Parangtritis'];

    const frame = (now: number) => {
      if (finishedRef.current) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      remaining -= dt;
      const elapsed = totalSec - remaining;
      const zIdx = Math.min(zones.length - 1, Math.floor(elapsed / 16));
      const zone = zones[zIdx];
      const speedMul = 1 + zIdx * 0.18;

      scoreAcc += dt * 18;
      if (scoreAcc >= 1) {
        score += Math.floor(scoreAcc);
        scoreAcc %= 1;
      }

      const sec = Math.max(0, Math.ceil(remaining));
      if (sec !== lastSec) {
        lastSec = sec;
        setHud({ score, timeLeft: sec, zone });
        onScoreUpdate?.(score);
      }
      if (remaining <= 0) {
        finishedRef.current = true;
        onFinish(score, `Gowes becak selesai sampai ${zone}! Skor kamu: ${score}.`, score >= 150);
        return;
      }

      spawnAcc += dt;
      if (spawnAcc >= Math.max(0.45, 0.68 - zIdx * 0.06)) {
        spawnAcc = 0;
        obs.push({
          lane: Math.floor(Math.random() * 3),
          y: -0.08,
          type: Math.random() < 0.42 ? 'teh' : 'cone',
        });
      }

      const nextObs: typeof obs = [];
      for (const o of obs) {
        o.y += 0.62 * speedMul * dt;
        if (o.y >= 0.74 && o.y <= 0.9 && o.lane === laneRef.current) {
          if (o.type === 'teh') {
            score += 35;
            playSfx('correct', 0.85);
          } else {
            score = Math.max(0, score - 30);
            playSfx('wrong', 0.85);
          }
          setHud({ score, timeLeft: sec, zone });
          continue;
        }
        if (o.y < 1.08) nextObs.push(o);
      }
      obs = nextObs;

      // Render road
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      roadOffset = (roadOffset + 220 * dt) % 44;

      ctx.fillStyle = '#2A2824';
      ctx.fillRect(0, 0, w, h);

      // Dashed lane dividers
      ctx.strokeStyle = 'rgba(255,247,232,0.28)';
      ctx.lineWidth = 2;
      ctx.setLineDash([20, 24]);
      ctx.lineDashOffset = -roadOffset;
      for (const x of [w / 3, (w * 2) / 3]) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Draw pickups & cones
      ctx.textAlign = 'center';
      ctx.font = '28px sans-serif';
      for (const o of obs) {
        const px = (o.lane + 0.5) * (w / 3);
        const py = o.y * h;
        ctx.fillText(o.type === 'teh' ? '🧋' : '🚧', px, py);
      }

      // Draw Becak
      const bx = (laneRef.current + 0.5) * (w / 3);
      const by = h - 54;
      ctx.fillStyle = '#C96B45';
      ctx.strokeStyle = '#FFF7E8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx - 28, by, 56, 42, 14);
      ctx.fill();
      ctx.stroke();
      ctx.font = '24px sans-serif';
      ctx.fillText('🛺', bx, by + 30);

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [onFinish, onScoreUpdate, totalSec]);

  const handleTapLane = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const rel = (e.clientX - rect.left) / rect.width;
    const targetLane = rel < 1 / 3 ? 0 : rel < 2 / 3 ? 1 : 2;
    if (targetLane !== laneRef.current) {
      laneRef.current = targetLane;
      playSfx('tick', 0.45);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2 text-xs font-extrabold">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#E9F2EC] text-[#264A3D] px-3 py-1">{hud.zone}</span>
          <span className="rounded-full bg-[#FDF4DC] border border-[#F2DC9B] px-3.5 py-1">Skor: {hud.score}</span>
        </div>
        <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">⏱️ {hud.timeLeft}d</span>
      </div>
      <canvas
        ref={canvasRef}
        onPointerDown={handleTapLane}
        className="w-full max-w-md mx-auto h-[340px] rounded-3xl border border-[#24231F]/15 touch-none select-none cursor-pointer block"
      />
      <p className="text-center text-xs text-[#6A6357] font-medium">
        Sentuh jalur kiri/tengah/kanan atau Panah Kiri/Kanan · 🧋 Es Teh (+35) · 🚧 Rintangan (-30)
      </p>
    </div>
  );
}

// ============================================================================
// 4. TAP SECEPATNYA — Zero-Delay PointerDown Reflex + 10s Turbo Sprint
// ============================================================================
export function TapSecepatnyaGame({ onFinish, onScoreUpdate }: GameComponentProps) {
  const [phase, setPhase] = useState<'wait' | 'go' | 'sprint'>('wait');
  const [goAt, setGoAt] = useState<number>(0);
  const [reactionMs, setReactionMs] = useState<number | null>(null);
  const [taps, setTaps] = useState(0);
  const [sprintLeft, setSprintLeft] = useState(10);
  const tapsRef = useRef(0);

  useEffect(() => {
    if (phase !== 'wait') return;
    const delay = 1500 + Math.random() * 2200;
    const t = setTimeout(() => {
      setPhase('go');
      setGoAt(performance.now());
      playSfx('glass', 0.9);
    }, delay);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'sprint') return;
    const iv = setInterval(() => {
      setSprintLeft((s) => {
        if (s <= 1) {
          clearInterval(iv);
          const count = tapsRef.current;
          const bonus = reactionMs ? Math.max(20, Math.round(350 - reactionMs / 2)) : 50;
          const total = count * 8 + bonus;
          onFinish(
            total,
            `Reaksi: ${reactionMs ?? '-'} ms · Kecepatan: ${count} tap / 10 detik (${(count / 10).toFixed(1)} TPS)!`,
            total >= 350
          );
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [phase, reactionMs, onFinish]);

  const handleAction = () => {
    if (phase === 'wait') {
      playSfx('wrong', 0.7);
      return;
    }
    if (phase === 'go') {
      const ms = Math.round(performance.now() - goAt);
      setReactionMs(ms);
      setPhase('sprint');
      tapsRef.current = 1;
      setTaps(1);
      playSfx('correct', 0.85);
      return;
    }
    tapsRef.current += 1;
    setTaps(tapsRef.current);
    if (tapsRef.current % 5 === 0) onScoreUpdate?.(tapsRef.current * 8);
    playSfx(tapsRef.current % 2 === 0 ? 'pop' : 'pop2', 0.65);
  };

  return (
    <div className="text-center space-y-5 py-4">
      <div className="flex flex-wrap justify-center gap-2.5 text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] border border-[#F2DC9B] px-3.5 py-1">
          Reaksi: {reactionMs ? `${reactionMs} ms` : 'Menunggu…'}
        </span>
        <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">Tap: {taps}</span>
        {phase === 'sprint' && (
          <span className="rounded-full bg-[#C96B45] text-[#FFFDF9] px-3.5 py-1">⏱️ {sprintLeft}d</span>
        )}
      </div>

      <button
        onPointerDown={(e) => {
          e.preventDefault();
          handleAction();
        }}
        className={`w-full max-w-md h-56 rounded-[2rem] border border-[#24231F]/12 shadow-lg text-2xl font-extrabold transition active:scale-[0.98] touch-manipulation select-none ${
          phase === 'wait'
            ? 'bg-[#FCEEEF] text-[#24231F]'
            : phase === 'go'
            ? 'bg-[#264A3D] text-[#FFFDF9]'
            : 'bg-[#C96B45] text-[#FFFDF9]'
        }`}
      >
        {phase === 'wait' && 'TUNGGU LAMPU HIJAU…'}
        {phase === 'go' && 'TAP SEKARANG!'}
        {phase === 'sprint' && `TAP TERUS! (${taps})`}
      </button>
    </div>
  );
}

// ============================================================================
// 5. MEMORY CARD — Nusantara Kartu Remi Matching Game
// ============================================================================
const MEMORY_ICONS = [
  { key: 'wayang', emoji: '🎭', label: 'Wayang' },
  { key: 'rendang', emoji: '🍛', label: 'Rendang' },
  { key: 'kopi', emoji: '☕', label: 'Kopi' },
  { key: 'komodo', emoji: '🦎', label: 'Komodo' },
  { key: 'angklung', emoji: '🎋', label: 'Angklung' },
  { key: 'batik', emoji: '🧣', label: 'Batik' },
  { key: 'becak', emoji: '🛺', label: 'Becak' },
  { key: 'candi', emoji: '🛕', label: 'Candi' },
  { key: 'sate', emoji: '🍢', label: 'Sate' },
  { key: 'pinisi', emoji: '⛵', label: 'Pinisi' },
  { key: 'durian', emoji: '🍈', label: 'Durian' },
  { key: 'garuda', emoji: '🦅', label: 'Garuda' },
  { key: 'lentera', emoji: '🏮', label: 'Lentera' },
  { key: 'gitar', emoji: '🎸', label: 'Akustik' },
];

export function MemoryCardGame({
  onFinish,
  mpSession,
  sendMpAction,
  currentUserId,
  sessionLength = 'medium',
  soloSeed,
}: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const seed = getMpSeed(mpSession) ?? soloSeed;
  const pairCount = effectiveLen === 'short' ? 6 : effectiveLen === 'long' ? 10 : 8;

  const [baseCards] = useState(() => {
    const selected = pickFreshDeck('memory-card', MEMORY_ICONS, pairCount, seed);
    const doubled = [...selected, ...selected];
    const shuffled = shuffleArray(doubled, seed !== undefined ? seed + 77 : undefined);
    return shuffled.map((c, idx) => ({ ...c, uid: idx }));
  });

  const [localFlipped, setLocalFlipped] = useState<number[]>([]);
  const [localMatched, setLocalMatched] = useSoloGameState<number[]>('memory:matched', [], !mpSession);
  const [moves, setMoves] = useSoloGameState<number>('memory:moves', 0, !mpSession);
  const [locked, setLocked] = useState(false);

  const shared = getSharedMpState(mpSession);
  const activePlayer = mpSession ? mpSession.players[shared.turnIdx % mpSession.players.length] : null;
  const isMyTurn = !mpSession || mpSession.players.length <= 1 || activePlayer?.userId === currentUserId;

  const mpFlipped = Array.isArray(shared.data.flippedIds) ? (shared.data.flippedIds as number[]) : [];
  const mpMatched = Array.isArray(shared.data.matchedIds) ? (shared.data.matchedIds as number[]) : [];

  const flippedIds = mpSession ? mpFlipped : localFlipped;
  const matchedIds = mpSession ? mpMatched : localMatched;

  const handleFlip = (uid: number) => {
    if (locked || !isMyTurn) return;
    if (flippedIds.includes(uid) || matchedIds.includes(uid)) return;

    playSfx('pop', 0.65);
    const nextPicked = [...flippedIds, uid];

    if (mpSession && sendMpAction) {
      if (nextPicked.length < 2) {
        void sendMpAction('sync-state', { patch: { flippedIds: nextPicked, matchedIds } });
        return;
      }
      setLocked(true);
      void sendMpAction('sync-state', { patch: { flippedIds: nextPicked, matchedIds } });
      const [aId, bId] = nextPicked;
      const a = baseCards[aId];
      const b = baseCards[bId];
      if (a && b && a.key === b.key) {
        playSfx('correct', 0.85);
        const nextMatched = Array.from(new Set([...matchedIds, aId, bId]));
        const allDone = nextMatched.length >= baseCards.length;
        setTimeout(() => {
          void sendMpAction('sync-state', {
            patch: { flippedIds: [], matchedIds: nextMatched },
            scoreDelta: 100,
            finish: allDone,
          });
          setLocked(false);
        }, 420);
      } else {
        setTimeout(() => {
          void sendMpAction('sync-state', {
            patch: { flippedIds: [], matchedIds },
            rotateTurn: true,
          });
          setLocked(false);
        }, 680);
      }
      return;
    }

    setLocalFlipped(nextPicked);
    if (nextPicked.length === 2) {
      setMoves((m) => m + 1);
      setLocked(true);
      const [aId, bId] = nextPicked;
      const a = baseCards[aId];
      const b = baseCards[bId];
      if (a && b && a.key === b.key) {
        playSfx('correct', 0.85);
        setTimeout(() => {
          const nextMatched = Array.from(new Set([...localMatched, aId, bId]));
          setLocalMatched(nextMatched);
          setLocalFlipped([]);
          setLocked(false);
          if (nextMatched.length >= baseCards.length) {
            const score = Math.max(100, pairCount * 55 - moves * 10);
            onFinish(score, `Semua ${pairCount} pasangan kartu Nusantara cocok dalam ${moves + 1} langkah!`, true);
          }
        }, 300);
      } else {
        setTimeout(() => {
          setLocalFlipped([]);
          setLocked(false);
        }, 620);
      }
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-2 text-xs font-extrabold">
        {mpSession && activePlayer ? (
          <span className="rounded-full bg-[#FDF4DC] border border-[#F2DC9B] px-3.5 py-1">
            Giliran: {activePlayer.displayName} {isMyTurn ? '(Kamu!)' : ''}
          </span>
        ) : (
          <span className="rounded-full bg-[#FDF4DC] border border-[#F2DC9B] px-3.5 py-1">Langkah: {moves}</span>
        )}
        <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-3.5 py-1">
          Cocok: {matchedIds.length / 2} / {pairCount}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-2.5 max-w-md mx-auto">
        {baseCards.map((c) => {
          const isMatched = matchedIds.includes(c.uid);
          const isFlipped = flippedIds.includes(c.uid);
          return (
            <button
              key={c.uid}
              disabled={!isMyTurn}
              onClick={() => handleFlip(c.uid)}
              className={`aspect-square rounded-2xl border flex flex-col items-center justify-center transition touch-manipulation ${
                isFlipped || isMatched
                  ? isMatched
                    ? 'bg-[#FDF4DC] border-[#F2DC9B] scale-95'
                    : 'bg-[#FFFDF9] border-[#24231F]/15'
                  : 'bg-[#264A3D] text-[#FFFDF9] border-[#264A3D] hover:bg-[#356654] shadow-sm'
              }`}
            >
              {isFlipped || isMatched ? (
                <>
                  <span className="text-2xl">{c.emoji}</span>
                  <span className="text-[10px] font-bold mt-0.5">{c.label}</span>
                </>
              ) : (
                <span className="text-lg font-extrabold text-[#F4C66A]">✦</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// 6. SUIT ONLINE — Synchronized Suit Nusantara & Batu-Gunting-Kertas
// ============================================================================
export function SuitOnlineGame({
  onFinish,
  mpSession,
  sendMpAction,
  currentUserId,
  sessionLength = 'medium',
}: GameComponentProps) {
  const maxRounds = mpSession ? mpSession.maxRounds : sessionLength === 'short' ? 3 : sessionLength === 'long' ? 9 : 5;
  const winsNeeded = Math.ceil(maxRounds / 2);
  const [localVariant, setLocalVariant] = useSoloGameState<'nusantara' | 'klasik'>('suit:var', 'nusantara', !mpSession);
  const [round, setRound] = useSoloGameState<number>('suit:round', 1, !mpSession);
  const [myWins, setMyWins] = useSoloGameState<number>('suit:my', 0, !mpSession);
  const [oppWins, setOppWins] = useSoloGameState<number>('suit:opp', 0, !mpSession);
  const [lastLog, setLastLog] = useState<string>('Pilih jurusmu untuk ronde 1!');

  const variant: 'nusantara' | 'klasik' =
    mpSession && mpSession.state.variant === 'klasik'
      ? 'klasik'
      : mpSession
      ? 'nusantara'
      : localVariant;

  const mpLocked = (mpSession?.state?.lockedUserIds as string[] | undefined) ?? [];
  const iLocked = Boolean(mpSession && mpLocked.includes(currentUserId));
  const lastOutcome = mpSession?.state?.lastOutcome as
    | { moves: Record<string, string>; winnerId: string | null; round: number }
    | null
    | undefined;

  const moves =
    variant === 'nusantara'
      ? [
          { id: 'gajah', label: 'Gajah (Jempol)', emoji: '🐘', beats: 'manusia' },
          { id: 'manusia', label: 'Manusia (Telunjuk)', emoji: '🧍', beats: 'semut' },
          { id: 'semut', label: 'Semut (Kelingking)', emoji: '🐜', beats: 'gajah' },
        ]
      : [
          { id: 'batu', label: 'Batu', emoji: '✊', beats: 'gunting' },
          { id: 'gunting', label: 'Gunting', emoji: '✌️', beats: 'kertas' },
          { id: 'kertas', label: 'Kertas', emoji: '✋', beats: 'batu' },
        ];

  const handleSetVariant = (v: 'nusantara' | 'klasik') => {
    if (mpSession && sendMpAction) {
      void sendMpAction('set-variant', { variant: v });
    } else {
      setLocalVariant(v);
    }
  };

  const handlePick = (moveId: string) => {
    if (mpSession && sendMpAction) {
      if (iLocked) return;
      playSfx('pop', 0.75);
      void sendMpAction('pick-move', { move: moveId });
      setLastLog(`Pilihan "${moveId}" dikunci! Menunggu pemain lain…`);
      return;
    }

    const ai = moves[Math.floor(Math.random() * moves.length)];
    const me = moves.find((m) => m.id === moveId)!;
    let nextMy = myWins;
    let nextOpp = oppWins;

    if (me.id === ai.id) {
      playSfx('drop', 0.65);
      setLastLog(`Seri! Keduanya memilih ${me.emoji} ${me.label}.`);
    } else if (me.beats === ai.id) {
      nextMy += 1;
      setMyWins(nextMy);
      playSfx('correct', 0.85);
      setLastLog(`Menang ronde! ${me.emoji} mengalahkan ${ai.emoji}.`);
    } else {
      nextOpp += 1;
      setOppWins(nextOpp);
      playSfx('wrong', 0.8);
      setLastLog(`Kalah ronde! ${ai.emoji} mengalahkan ${me.emoji}.`);
    }

    if (nextMy >= winsNeeded || nextOpp >= winsNeeded || round >= maxRounds) {
      const won = nextMy >= nextOpp;
      onFinish(nextMy * 100, `Skor akhir Suit (${maxRounds} ronde): Kamu ${nextMy} — ${nextOpp} Lawan`, won);
    } else {
      setRound((r) => r + 1);
    }
  };

  const winnerName = lastOutcome?.winnerId
    ? mpSession?.players.find((p) => p.userId === lastOutcome.winnerId)?.displayName ?? 'Pemenang'
    : null;

  return (
    <div className="space-y-5 text-center">
      <div className="flex flex-wrap justify-center gap-2">
        <button
          onClick={() => handleSetVariant('nusantara')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
            variant === 'nusantara' ? 'bg-[#FDF4DC] border-[#D9962B]' : 'bg-white border-[#24231F]/15'
          }`}
        >
          Suit Nusantara (Gajah-Manusia-Semut)
        </button>
        <button
          onClick={() => handleSetVariant('klasik')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
            variant === 'klasik' ? 'bg-[#FDF4DC] border-[#D9962B]' : 'bg-white border-[#24231F]/15'
          }`}
        >
          Batu-Gunting-Kertas
        </button>
      </div>

      <div className="inline-flex items-center gap-4 rounded-full bg-[#264A3D] text-[#FFFDF9] px-6 py-2.5 font-extrabold text-sm">
        <span>Ronde {mpSession ? mpSession.round : round}/{maxRounds}</span>
        <span>·</span>
        <span>
          {mpSession ? `${mpLocked.length}/${mpSession.players.length} siap` : `Skor: ${myWins} — ${oppWins}`}
        </span>
      </div>

      {mpSession && lastOutcome ? (
        <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/10 p-3 text-xs font-bold">
          Ronde #{lastOutcome.round}:{' '}
          {Object.entries(lastOutcome.moves)
            .map(([uid, mv]) => {
              const name = mpSession.players.find((p) => p.userId === uid)?.displayName ?? 'Pemain';
              return `${name} (${mv})`;
            })
            .join(' vs ')}{' '}
          — <span className="text-[#C96B45]">{winnerName ? `${winnerName} menang!` : 'Seri!'}</span>
        </div>
      ) : (
        <p className="text-sm font-bold text-[#C96B45]">{lastLog}</p>
      )}

      <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto">
        {moves.map((m) => (
          <button
            key={m.id}
            disabled={iLocked}
            onClick={() => handlePick(m.id)}
            className="temu-card temu-card-interactive p-4 sm:p-5 flex flex-col items-center gap-2 touch-manipulation disabled:opacity-50"
          >
            <span className="text-4xl">{m.emoji}</span>
            <span className="text-xs font-bold">{m.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
