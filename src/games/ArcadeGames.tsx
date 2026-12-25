import React, { useEffect, useRef, useState } from 'react';
import type { AuthoritativeGameSession, SessionLength } from '../../shared/types';
import { playSfx } from './soundSynth';
import { getMpSeed, getSharedMpState, pickFreshDeck, shuffleArray, useSoloGameState } from './gameUtils';
import { Tilt3D } from '../components/Tilt3D';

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

    let items: (FallingItem & { spin: number; spinV: number })[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; color: string; r: number }[] = [];
    let popups: { x: number; y: number; text: string; color: string; life: number }[] = [];
    let score = 0;
    let lives = maxLives;
    let combo = 0;
    let remainingSec = totalSec;
    let spawnAcc = 0;
    let lastTs = performance.now();
    let lastSecShown = totalSec;
    let bowlBounce = 0;
    let prevBowlX = 0.5;
    let shakeTimer = 0;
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

    const spawnBurst = (nx: number, ny: number, color: string, count: number) => {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 60 + Math.random() * 140;
        particles.push({
          x: nx,
          y: ny,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          life: 0.55 + Math.random() * 0.25,
          color,
          r: 2.5 + Math.random() * 3.5,
        });
      }
    };

    const frame = (now: number) => {
      if (finishedRef.current) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      // Keyboard movement smooth per dt
      if (keysRef.current.left) bowlXRef.current = Math.max(0.1, bowlXRef.current - 0.85 * dt);
      if (keysRef.current.right) bowlXRef.current = Math.min(0.9, bowlXRef.current + 0.85 * dt);

      const bowlVel = (bowlXRef.current - prevBowlX) / Math.max(0.008, dt);
      prevBowlX = bowlXRef.current;
      bowlBounce = Math.max(0, bowlBounce - dt * 5);
      shakeTimer = Math.max(0, shakeTimer - dt);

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
          y: -0.06,
          speed: (0.44 + Math.random() * 0.3) * stInfo.speedMul,
          kind,
          spin: Math.random() * Math.PI * 2,
          spinV: (Math.random() - 0.5) * 3.5,
        });
      }

      const w = canvas.width / dpr;
      const h = canvas.height / dpr;

      // Update items & collision
      const nextItems: typeof items = [];
      let hudDirty = false;
      for (const it of items) {
        it.y += it.speed * dt;
        it.spin += it.spinV * dt;
        if (it.y >= 0.77 && it.y <= 0.92 && Math.abs(it.x - bowlXRef.current) <= 0.13) {
          if (it.kind === 'cabai') {
            playSfx('wrong', 0.85);
            lives -= 1;
            combo = 0;
            shakeTimer = 0.28;
            spawnBurst(it.x * w, it.y * h, '#FF5B4D', 12);
            popups.push({ x: it.x * w, y: it.y * h - 10, text: 'PEDES! -1 ❤️', color: '#FF8A7A', life: 0.9 });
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
            bowlBounce = 1;
            spawnBurst(it.x * w, it.y * h, it.kind === 'kacang' ? '#F4C66A' : '#FFF7E8', 10);
            popups.push({
              x: it.x * w,
              y: it.y * h - 14,
              text: `+${pts}${combo >= 3 ? ` 🔥x${combo}` : ''}`,
              color: '#F4C66A',
              life: 0.85,
            });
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

      // Update 3D particles & floating popups
      particles = particles.filter((p) => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.life -= dt;
        return p.life > 0;
      });
      popups = popups.filter((p) => {
        p.y -= 48 * dt;
        p.life -= dt;
        return p.life > 0;
      });

      // === 3D LIT ANGKRINGAN STAGE RENDER ===
      ctx.save();
      if (shakeTimer > 0) {
        ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6);
      }

      // Rich radial volumetric stage lighting
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.12, 16, w * 0.5, h * 0.55, Math.max(w, h) * 0.85);
      bgGrad.addColorStop(0, '#366956');
      bgGrad.addColorStop(0.55, '#214437');
      bgGrad.addColorStop(1, '#11251E');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Ambient floating 3D warm lantern bokeh orbs in depth
      const lanternXs = [0.16, 0.38, 0.64, 0.85];
      lanternXs.forEach((lx, i) => {
        const cx = lx * w;
        const cy = 42 + Math.sin(now * 0.0014 + i * 1.6) * 7;
        const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
        glow.addColorStop(0, 'rgba(255, 224, 140, 0.45)');
        glow.addColorStop(0.5, 'rgba(244, 198, 106, 0.14)');
        glow.addColorStop(1, 'transparent');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, 34, 0, Math.PI * 2);
        ctx.fill();
      });

      // 3D Perspective wooden Angkringan counter floor at bottom
      const counterTop = h - 66;
      const floorGrad = ctx.createLinearGradient(0, counterTop, 0, h);
      floorGrad.addColorStop(0, '#5C3D25');
      floorGrad.addColorStop(0.25, '#462C1A');
      floorGrad.addColorStop(1, '#2B1A0E');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, counterTop, w, 66);

      // Perspective floor planks converging toward center vanishing point
      ctx.strokeStyle = 'rgba(244, 198, 106, 0.14)';
      ctx.lineWidth = 1;
      for (let i = -4; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + i * (w * 0.09), counterTop);
        ctx.lineTo(w / 2 + i * (w * 0.19), h);
        ctx.stroke();
      }
      // Golden beveled counter edge highlight
      ctx.fillStyle = 'rgba(244, 198, 106, 0.42)';
      ctx.fillRect(0, counterTop, w, 2.5);

      // Helper text
      ctx.fillStyle = 'rgba(255,247,232,0.68)';
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Geser jari / mouse / panah kiri-kanan untuk tangkap cilok 3D!', w / 2, 22);

      // Draw falling 3D glossy orbs (with specular highlight + rim shadow + floor shadow)
      for (const it of items) {
        const px = it.x * w;
        const py = it.y * h;
        const depthScale = 0.84 + Math.max(0, it.y) * 0.24;
        const rad = 22 * depthScale;

        // Ground shadow projection on counter
        const shadowAlpha = Math.max(0.08, Math.min(0.42, it.y * 0.45));
        ctx.fillStyle = `rgba(10, 12, 10, ${shadowAlpha})`;
        ctx.beginPath();
        ctx.ellipse(px, h - 18, rad * 0.85, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        const palette =
          it.kind === 'cilok'
            ? { hi: '#FFFFFF', mid: '#FFF4DC', lo: '#D5BFA0', txt: '#24231F', icon: '🍡', pts: '+10' }
            : it.kind === 'tahu'
            ? { hi: '#FFF8D6', mid: '#F4C66A', lo: '#B37819', txt: '#24231F', icon: '🟡', pts: '+20' }
            : it.kind === 'kacang'
            ? { hi: '#8CE0BA', mid: '#356654', lo: '#173228', txt: '#FFF7E8', icon: '🥣', pts: '+35' }
            : { hi: '#FFA88C', mid: '#DC4C32', lo: '#7A1B10', txt: '#FFF7E8', icon: '🌶️', pts: 'Awas' };

        // 3D sphere shading
        const sphereGrad = ctx.createRadialGradient(px - rad * 0.32, py - rad * 0.34, rad * 0.1, px, py, rad);
        sphereGrad.addColorStop(0, palette.hi);
        sphereGrad.addColorStop(0.45, palette.mid);
        sphereGrad.addColorStop(1, palette.lo);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.sin(it.spin) * 0.14);

        ctx.shadowColor = 'rgba(0,0,0,0.38)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 6;
        ctx.fillStyle = sphereGrad;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowColor = 'transparent';

        // Glossy specular crescent
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(-rad * 0.28, -rad * 0.34, rad * 0.36, rad * 0.18, -0.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = `${Math.round(19 * depthScale)}px sans-serif`;
        ctx.fillText(palette.icon, 0, 3);
        ctx.fillStyle = palette.txt;
        ctx.font = '800 9px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(palette.pts, 0, 15);
        ctx.restore();
      }

      // Draw 3D sculpted terracotta bowl with contact shadow & bounce!
      const bx = bowlXRef.current * w;
      const bounceY = Math.sin(bowlBounce * Math.PI) * 7;
      const by = h - 52 + bounceY;
      const tiltAngle = Math.max(-0.18, Math.min(0.18, bowlVel * 0.08));

      // Floor contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.46)';
      ctx.beginPath();
      ctx.ellipse(bx, h - 12, 52, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(bx, by + 16);
      ctx.rotate(tiltAngle);

      // Bowl outer 3D body gradient
      const bowlGrad = ctx.createLinearGradient(-50, -16, 50, 20);
      bowlGrad.addColorStop(0, '#E28660');
      bowlGrad.addColorStop(0.45, '#C96B45');
      bowlGrad.addColorStop(1, '#7D351A');
      ctx.fillStyle = bowlGrad;
      ctx.beginPath();
      ctx.moveTo(-50, -14);
      ctx.quadraticCurveTo(-46, 22, 0, 24);
      ctx.quadraticCurveTo(46, 22, 50, -14);
      ctx.closePath();
      ctx.fill();

      // Bowl dark recessed 3D rim ellipse (depth opening)
      const rimGrad = ctx.createLinearGradient(0, -22, 0, -6);
      rimGrad.addColorStop(0, '#3D1D11');
      rimGrad.addColorStop(1, '#7A3820');
      ctx.fillStyle = rimGrad;
      ctx.strokeStyle = '#FFF4DF';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, -14, 50, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bowl specular band & label
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.ellipse(-22, 2, 16, 4.5, 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFDF9';
      ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MANGKUK', 0, 11);
      ctx.restore();

      // Draw 3D sparkle burst particles
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating 3D score popups
      for (const pop of popups) {
        ctx.globalAlpha = Math.max(0, Math.min(1, pop.life * 1.4));
        ctx.font = '900 13px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillText(pop.text, pop.x + 1, pop.y + 2);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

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
        className="w-full h-[340px] sm:h-[370px] rounded-3xl border-2 border-[#D9B272]/60 shadow-[0_14px_34px_-12px_rgba(18,38,30,0.6),0_5px_0_#9E7C44] touch-none select-none cursor-ew-resize block"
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
      {/* 3D Carved Wooden Track Lanes + Rolling Glass Marbles */}
      <div
        className="rounded-3xl bg-gradient-to-b from-[#6B4B2E] via-[#533820] to-[#3B2615] border-2 border-[#D9B272]/60 p-4 sm:p-5 space-y-3.5 shadow-[0_8px_0_#26170B,0_20px_38px_-14px_rgba(28,16,6,0.55),inset_0_2px_2px_rgba(255,236,195,0.28)]"
        style={{ perspective: '900px' }}
      >
        {lanes.map((lane) => (
          <div key={lane.id} className="space-y-1">
            <div className="flex justify-between text-xs font-extrabold text-[#FFF7E8]">
              <span>{lane.name}</span>
              <span className="text-[#F4C66A]">{Math.round(lane.pos)}%</span>
            </div>
            <div className="relative h-10 rounded-full bg-gradient-to-b from-[#2A1B0E] via-[#3F2917] to-[#573A21] border border-[#D9B272]/30 shadow-[inset_0_4px_8px_rgba(0,0,0,0.65),inset_0_-1px_1px_rgba(255,232,188,0.25)] overflow-hidden">
              {/* 3D Track Progress Glow Trail */}
              <div
                style={{ width: `${Math.min(96, lane.pos + 5)}%`, background: `linear-gradient(90deg, transparent, ${lane.color}55)` }}
                className="absolute inset-y-0 left-0 transition-all duration-100"
              />
              {/* Checkered 3D Finish Gate */}
              <div className="absolute inset-y-0 right-3 w-2 border-r-2 border-dashed border-[#F4C66A]" />
              {/* Glossy 3D Rolling Glass Marble */}
              <div
                style={{
                  left: `calc(${Math.min(91, lane.pos)}% + 6px)`,
                  background: `radial-gradient(circle at 32% 28%, #FFFFFF 0%, ${lane.color} 45%, #161411 100%)`,
                  transform: `translateY(-50%) rotate(${Math.round(lane.pos * 18)}deg)`,
                }}
                className="temu-3d-marble absolute top-1/2 h-8 w-8 rounded-full transition-all duration-100 flex items-center justify-center"
              >
                <span className="h-3.5 w-1.5 rounded-full bg-white/55 rotate-45 block" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-2.5 text-center">
        <p className="text-xs font-bold text-[#264A3D]">{statusText}</p>
        <div className="relative h-8 rounded-full bg-gradient-to-b from-[#EAE2D2] to-[#FFFDF9] border-2 border-[#D9B272]/50 shadow-[inset_0_3px_6px_rgba(58,42,24,0.18),0_3px_0_rgba(138,104,52,0.16)] overflow-hidden max-w-md mx-auto">
          <div className="absolute inset-y-0 left-[38%] w-[24%] bg-gradient-to-b from-[#34785E]/40 to-[#264A3D]/35 border-x-2 border-[#264A3D]/60" />
          <div
            ref={needleRef}
            style={{ left: '50%' }}
            className="absolute top-0.5 bottom-0.5 w-3.5 -translate-x-1/2 bg-gradient-to-b from-[#E88C64] to-[#A84621] rounded-full shadow-[0_2px_6px_rgba(0,0,0,0.4)] will-change-[left]"
          />
        </div>
        <button
          onPointerDown={(e) => {
            e.preventDefault();
            handleBoost();
          }}
          className="temu-btn-primary rounded-full px-10 py-3.5 text-base font-extrabold touch-manipulation"
        >
          DORONG GUNDU 3D!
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
    let roadPhase = 0;
    let visualLane = 1;
    let flashColor: string | null = null;
    let flashAlpha = 0;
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

      // Smooth 3D steering & lean interpolation
      const laneDiff = laneRef.current - visualLane;
      visualLane += laneDiff * Math.min(1, dt * 14);
      flashAlpha = Math.max(0, flashAlpha - dt * 2.5);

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
        onFinish(score, `Gowes becak 3D selesai sampai ${zone}! Skor kamu: ${score}.`, score >= 150);
        return;
      }

      spawnAcc += dt;
      if (spawnAcc >= Math.max(0.45, 0.68 - zIdx * 0.06)) {
        spawnAcc = 0;
        obs.push({
          lane: Math.floor(Math.random() * 3),
          y: 0.01,
          type: Math.random() < 0.44 ? 'teh' : 'cone',
        });
      }

      const nextObs: typeof obs = [];
      for (const o of obs) {
        o.y += 0.56 * speedMul * dt;
        if (o.y >= 0.78 && o.y <= 0.93 && o.lane === laneRef.current) {
          if (o.type === 'teh') {
            score += 35;
            flashColor = 'rgba(244, 198, 106, 0.35)';
            flashAlpha = 1;
            playSfx('correct', 0.85);
          } else {
            score = Math.max(0, score - 30);
            flashColor = 'rgba(220, 53, 69, 0.38)';
            flashAlpha = 1;
            playSfx('wrong', 0.85);
          }
          setHud({ score, timeLeft: sec, zone });
          continue;
        }
        if (o.y < 1.08) nextObs.push(o);
      }
      obs = nextObs;

      // === TRUE 3D PERSPECTIVE MALIOBORO HIGHWAY RENDER ===
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const horizonY = h * 0.3;
      const roadTopW = w * 0.18;
      const roadBotW = w * 0.96;
      const vanishX = w * 0.5 - (visualLane - 1) * 14; // Subtle camera strafe!
      roadPhase = (roadPhase + 2.4 * speedMul * dt) % 1;

      // Project normalized depth t in [0..1] (0=horizon, 1=camera) with perspective foreshortening
      const projectY = (t: number) => horizonY + Math.pow(Math.max(0, t), 1.65) * (h - horizonY);
      const roadWidthAt = (t: number) => roadTopW + Math.pow(Math.max(0, t), 1.65) * (roadBotW - roadTopW);
      const roadCenterAt = (t: number) => vanishX + Math.pow(Math.max(0, t), 1.65) * (w * 0.5 - vanishX);

      // 1. Golden Nusantara Twilight Sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
      skyGrad.addColorStop(0, '#1B3A30');
      skyGrad.addColorStop(0.58, '#8C4E38');
      skyGrad.addColorStop(1, '#F4C66A');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, horizonY + 2);

      // Glowing setting sun orb on horizon
      const sunGrad = ctx.createRadialGradient(vanishX, horizonY - 8, 4, vanishX, horizonY - 8, 52);
      sunGrad.addColorStop(0, '#FFFDF2');
      sunGrad.addColorStop(0.35, 'rgba(244, 198, 106, 0.85)');
      sunGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(vanishX, horizonY - 8, 52, 0, Math.PI * 2);
      ctx.fill();

      // Distant Tugu Jogja silhouette at horizon
      ctx.fillStyle = '#2A221D';
      ctx.fillRect(vanishX - 4, horizonY - 26, 8, 26);
      ctx.beginPath();
      ctx.moveTo(vanishX - 6, horizonY - 26);
      ctx.lineTo(vanishX, horizonY - 36);
      ctx.lineTo(vanishX + 6, horizonY - 26);
      ctx.fill();

      // 2. Ground grass / Malioboro sidewalk plane
      const groundGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      groundGrad.addColorStop(0, '#234438');
      groundGrad.addColorStop(1, '#142921');
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, horizonY, w, h - horizonY);

      // 3. Perspective 3D Road Trapezoid
      const roadGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      roadGrad.addColorStop(0, '#3C3833');
      roadGrad.addColorStop(1, '#1D1B18');
      ctx.fillStyle = roadGrad;
      ctx.beginPath();
      ctx.moveTo(vanishX - roadTopW / 2, horizonY);
      ctx.lineTo(vanishX + roadTopW / 2, horizonY);
      ctx.lineTo(w * 0.5 + roadBotW / 2, h);
      ctx.lineTo(w * 0.5 - roadBotW / 2, h);
      ctx.closePath();
      ctx.fill();

      // 4. Rushing 3D Curbs, Road Stripes & Streetlamps (painter's order far -> near)
      const segCount = 12;
      for (let i = 0; i < segCount; i++) {
        const t0 = (i + roadPhase) / segCount;
        const t1 = Math.min(1.05, (i + 0.55 + roadPhase) / segCount);
        const y0 = projectY(t0);
        const y1 = projectY(t1);
        const w0 = roadWidthAt(t0);
        const w1 = roadWidthAt(t1);
        const c0 = roadCenterAt(t0);
        const c1 = roadCenterAt(t1);
        const curb0 = Math.max(3, w0 * 0.045);
        const curb1 = Math.max(4, w1 * 0.045);

        // Alternating terracotta / cream 3D road curbs
        ctx.fillStyle = i % 2 === 0 ? '#C96B45' : '#FFF7E8';
        // Left curb
        ctx.beginPath();
        ctx.moveTo(c0 - w0 / 2 - curb0, y0);
        ctx.lineTo(c0 - w0 / 2, y0);
        ctx.lineTo(c1 - w1 / 2, y1);
        ctx.lineTo(c1 - w1 / 2 - curb1, y1);
        ctx.closePath();
        ctx.fill();
        // Right curb
        ctx.beginPath();
        ctx.moveTo(c0 + w0 / 2, y0);
        ctx.lineTo(c0 + w0 / 2 + curb0, y0);
        ctx.lineTo(c1 + w1 / 2 + curb1, y1);
        ctx.lineTo(c1 + w1 / 2, y1);
        ctx.closePath();
        ctx.fill();

        // Perspective lane dividers (1/3 and 2/3 across road)
        ctx.strokeStyle = 'rgba(255, 247, 232, 0.42)';
        ctx.lineWidth = Math.max(1, t0 * 3.2);
        for (const frac of [-1 / 6, 1 / 6]) {
          ctx.beginPath();
          ctx.moveTo(c0 + w0 * frac, y0);
          ctx.lineTo(c1 + w1 * frac, y1);
          ctx.stroke();
        }

        // Glowing warm streetlamps rushing past every 3rd segment
        if (i % 3 === 0 && t0 > 0.08) {
          const poleH = 12 + Math.pow(t0, 1.5) * 62;
          for (const side of [-1, 1]) {
            const lx = c0 + side * (w0 / 2 + curb0 + 8 * t0);
            ctx.strokeStyle = '#181614';
            ctx.lineWidth = Math.max(1.5, t0 * 3.5);
            ctx.beginPath();
            ctx.moveTo(lx, y0);
            ctx.lineTo(lx, y0 - poleH);
            ctx.stroke();

            const lampR = 4 + t0 * 11;
            const lg = ctx.createRadialGradient(lx, y0 - poleH, 1, lx, y0 - poleH, lampR);
            lg.addColorStop(0, '#FFFDF2');
            lg.addColorStop(0.45, 'rgba(244, 198, 106, 0.85)');
            lg.addColorStop(1, 'transparent');
            ctx.fillStyle = lg;
            ctx.beginPath();
            ctx.arc(lx, y0 - poleH, lampR, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 5. Draw Obstacles & Es Teh Pickups in true far->near 3D depth order
      const sortedObs = [...obs].sort((a, b) => a.y - b.y);
      ctx.textAlign = 'center';
      for (const o of sortedObs) {
        const t = Math.max(0.02, o.y);
        const py = projectY(t);
        const rw = roadWidthAt(t);
        const rc = roadCenterAt(t);
        const laneOffset = (o.lane - 1) * (rw / 3);
        const px = rc + laneOffset;
        const sc = 0.28 + Math.pow(t, 1.35) * 1.1;

        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(px, py + 4 * sc, 16 * sc, 5 * sc, 0, 0, Math.PI * 2);
        ctx.fill();

        if (o.type === 'teh') {
          // Glowing golden 3D pickup aura
          const aura = ctx.createRadialGradient(px, py - 10 * sc, 2, px, py - 10 * sc, 24 * sc);
          aura.addColorStop(0, 'rgba(244, 198, 106, 0.72)');
          aura.addColorStop(1, 'transparent');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(px, py - 10 * sc, 24 * sc, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.font = `${Math.round(28 * sc)}px sans-serif`;
        ctx.fillText(o.type === 'teh' ? '🧋' : '🚧', px, py);
      }

      // 6. Draw 3D Becak in foreground with headlight beam, ground shadow & banking tilt
      const bT = 0.88;
      const by = projectY(bT);
      const bRw = roadWidthAt(bT);
      const bRc = roadCenterAt(bT);
      const bx = bRc + (visualLane - 1) * (bRw / 3);

      // Headlight beam cast forward on 3D road
      const beam = ctx.createLinearGradient(bx, by - 12, bx, by - 95);
      beam.addColorStop(0, 'rgba(255, 243, 196, 0.42)');
      beam.addColorStop(1, 'transparent');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(bx - 22, by - 12);
      ctx.lineTo(bx + 22, by - 12);
      ctx.lineTo(bx + 54, by - 95);
      ctx.lineTo(bx - 54, by - 95);
      ctx.closePath();
      ctx.fill();

      // Contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath();
      ctx.ellipse(bx, by + 18, 36, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3D Sculpted Becak body
      ctx.save();
      ctx.translate(bx, by - 4);
      ctx.rotate(Math.max(-0.22, Math.min(0.22, laneDiff * 0.28)));
      const bGrad = ctx.createLinearGradient(-30, -24, 30, 22);
      bGrad.addColorStop(0, '#E3845E');
      bGrad.addColorStop(0.55, '#C96B45');
      bGrad.addColorStop(1, '#7A3317');
      ctx.fillStyle = bGrad;
      ctx.strokeStyle = '#FFF7E8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-30, -22, 60, 42, 14);
      ctx.fill();
      ctx.stroke();

      // Glossy top canopy highlight
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.roundRect(-24, -18, 48, 12, 8);
      ctx.fill();

      ctx.font = '26px sans-serif';
      ctx.fillText('🛺', 0, 9);
      ctx.restore();

      if (flashAlpha > 0 && flashColor) {
        ctx.globalAlpha = flashAlpha;
        ctx.fillStyle = flashColor;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }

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
        className="w-full max-w-md mx-auto h-[350px] rounded-3xl border-2 border-[#D9B272]/60 shadow-[0_14px_34px_-12px_rgba(18,38,30,0.6),0_5px_0_#9E7C44] touch-none select-none cursor-pointer block"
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

      <div className="mx-auto w-full max-w-md rounded-[2.6rem] bg-gradient-to-b from-[#EBD5A7] via-[#CFA964] to-[#9E7837] p-3 shadow-[0_10px_0_#6E5020,0_24px_46px_-14px_rgba(42,28,12,0.45),inset_0_2px_2px_rgba(255,250,235,0.85)]">
        <button
          onPointerDown={(e) => {
            e.preventDefault();
            handleAction();
          }}
          className={`temu-3d-buzzer w-full h-52 rounded-[2rem] border-2 border-[#FFFDF9]/50 text-2xl font-black tracking-wide touch-manipulation select-none ${
            phase === 'wait'
              ? 'bg-gradient-to-b from-[#FCEEEF] to-[#F3C7C7] text-[#24231F]'
              : phase === 'go'
              ? 'bg-gradient-to-b from-[#3A7A63] to-[#1D4033] text-[#FFFDF9]'
              : 'bg-gradient-to-b from-[#E6845C] to-[#AD4822] text-[#FFFDF9]'
          }`}
        >
          {phase === 'wait' && 'TUNGGU LAMPU HIJAU…'}
          {phase === 'go' && 'TAP SEKARANG!'}
          {phase === 'sprint' && `TAP TERUS! (${taps})`}
        </button>
      </div>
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
      <div className="grid grid-cols-4 gap-3 max-w-md mx-auto">
        {baseCards.map((c) => {
          const isMatched = matchedIds.includes(c.uid);
          const isFlipped = flippedIds.includes(c.uid);
          const revealed = isFlipped || isMatched;
          return (
            <button
              key={c.uid}
              disabled={!isMyTurn}
              onClick={() => handleFlip(c.uid)}
              className="temu-3d-flip-scene aspect-square touch-manipulation focus:outline-none group"
              aria-label={revealed ? c.label : 'Kartu tertutup'}
            >
              <div className={`temu-3d-flip-card ${revealed ? 'is-flipped' : 'group-hover:-translate-y-1'}`}>
                {/* Back Face (Embossed Luxury Emerald + Gold Star) */}
                <div className="temu-3d-flip-face temu-3d-flip-back">
                  <div className="w-[78%] h-[78%] rounded-xl border border-[#F4C66A]/40 flex items-center justify-center">
                    <span className="text-xl font-black text-[#F4C66A] drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">✦</span>
                  </div>
                </div>
                {/* Front Face (Sculpted Porcelain / Liquid Gold when Matched) */}
                <div className={`temu-3d-flip-face temu-3d-flip-front ${isMatched ? 'is-matched' : ''}`}>
                  <span className="text-2xl sm:text-3xl drop-shadow-[0_4px_4px_rgba(36,35,31,0.22)]">{c.emoji}</span>
                  <span className="text-[10px] font-extrabold text-[#24231F] mt-0.5">{c.label}</span>
                </div>
              </div>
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

      <div className="grid grid-cols-3 gap-3.5 max-w-lg mx-auto">
        {moves.map((m) => (
          <Tilt3D
            key={m.id}
            maxTilt={12}
            onClick={() => !iLocked && handlePick(m.id)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && !iLocked && handlePick(m.id)}
            className={`temu-card p-4 sm:p-5 flex flex-col items-center gap-2 touch-manipulation cursor-pointer hover:border-[#D9962B] ${
              iLocked ? 'opacity-50 pointer-events-none' : ''
            }`}
          >
            <span className="text-4xl sm:text-5xl drop-shadow-[0_6px_8px_rgba(36,35,31,0.25)]">{m.emoji}</span>
            <span className="text-xs font-extrabold">{m.label}</span>
          </Tilt3D>
        ))}
      </div>
    </div>
  );
}
