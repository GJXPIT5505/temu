import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Flame, Flag, Sparkles } from 'lucide-react';
import type { GameComponentProps } from './ArcadeGames';
import { playSfx, playTone } from './soundSynth';
import { useSoloGameState } from './gameUtils';
import {
  BALL_COLORS,
  BALL_R,
  MAX_SHOT_SPEED,
  POCKET_R,
  POCKETS,
  RAIL,
  TABLE_H,
  TABLE_W,
  chooseBestBilliardsShot,
  clampShotVelocity,
  cloneBalls,
  createInitialBilliardsState,
  getBallGroup,
  resolveBilliardsTurn,
  stepBilliardsFrame,
  type BallGroup,
  type BilliardBall,
  type BilliardsState,
  type ShotPlayback,
} from '../../shared/billiardsEngine';

function computeAimRaycast(
  balls: readonly BilliardBall[],
  cue: BilliardBall,
  angle: number
): {
  hitX: number;
  hitY: number;
  targetBall: BilliardBall | null;
  deflectAngle: number | null;
} {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let bestT = 1200;
  let targetBall: BilliardBall | null = null;

  // Check ray intersection against walls (offset by BALL_R)
  const minX = RAIL + BALL_R;
  const maxX = TABLE_W - RAIL - BALL_R;
  const minY = RAIL + BALL_R;
  const maxY = TABLE_H - RAIL - BALL_R;
  if (dx > 0.0001) bestT = Math.min(bestT, (maxX - cue.x) / dx);
  if (dx < -0.0001) bestT = Math.min(bestT, (minX - cue.x) / dx);
  if (dy > 0.0001) bestT = Math.min(bestT, (maxY - cue.y) / dy);
  if (dy < -0.0001) bestT = Math.min(bestT, (minY - cue.y) / dy);

  // Check ray intersection against each non-pocketed ball (radius = 2 * BALL_R)
  const hitR = BALL_R * 2;
  const hitRSq = hitR * hitR;
  for (const b of balls) {
    if (b.pocketed || b.id === 0) continue;
    const fx = cue.x - b.x;
    const fy = cue.y - b.y;
    const bCoef = 2 * (fx * dx + fy * dy);
    const cCoef = fx * fx + fy * fy - hitRSq;
    const disc = bCoef * bCoef - 4 * cCoef;
    if (disc >= 0) {
      const t = (-bCoef - Math.sqrt(disc)) / 2;
      if (t > 0.5 && t < bestT) {
        bestT = t;
        targetBall = b;
      }
    }
  }

  const hitX = cue.x + dx * bestT;
  const hitY = cue.y + dy * bestT;
  const deflectAngle = targetBall ? Math.atan2(targetBall.y - hitY, targetBall.x - hitX) : null;
  return { hitX, hitY, targetBall, deflectAngle };
}

function draw3DBall(ctx: CanvasRenderingContext2D, b: BilliardBall) {
  const info = BALL_COLORS[b.id] ?? { hex: '#FFFDF9', stripe: false };
  const r = BALL_R;

  // Directional soft contact shadow on emerald felt
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(b.x + 3.2, b.y + 4.2, r * 0.96, r * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
  ctx.clip();

  if (info.stripe) {
    // Ivory base + bold colored stripe band
    ctx.fillStyle = '#FFFDF8';
    ctx.fillRect(b.x - r, b.y - r, r * 2, r * 2);
    ctx.fillStyle = info.hex;
    ctx.fillRect(b.x - r, b.y - r * 0.56, r * 2, r * 1.12);
  } else {
    ctx.fillStyle = info.hex;
    ctx.fillRect(b.x - r, b.y - r, r * 2, r * 2);
  }

  // Number circle for balls 1..15
  if (b.id > 0) {
    ctx.fillStyle = '#FFFDF9';
    ctx.beginPath();
    ctx.arc(b.x, b.y, r * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#18181B';
    ctx.font = '900 8.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(b.id), b.x, b.y + 0.5);
  }

  // 3D spherical lighting overlay (top-left bright gloss + bottom-right curved shadow)
  const shade = ctx.createRadialGradient(b.x - r * 0.34, b.y - r * 0.36, r * 0.08, b.x, b.y, r * 1.05);
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.58)');
  shade.addColorStop(0.28, 'rgba(255, 255, 255, 0.08)');
  shade.addColorStop(0.72, 'rgba(0, 0, 0, 0.06)');
  shade.addColorStop(1, 'rgba(0, 0, 0, 0.44)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
  ctx.fill();

  // Sharp glass specular dot
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.beginPath();
  ctx.ellipse(b.x - r * 0.36, b.y - r * 0.38, r * 0.24, r * 0.14, -0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function draw3DCueStick(
  ctx: CanvasRenderingContext2D,
  cueX: number,
  cueY: number,
  angle: number,
  pullBack: number
) {
  ctx.save();
  ctx.translate(cueX, cueY);
  ctx.rotate(angle + Math.PI); // Extend backward behind cue ball

  const startX = BALL_R + 7 + pullBack;
  const stickLen = 225;

  // Cue stick floor shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.moveTo(startX, 5);
  ctx.lineTo(startX + stickLen, 8);
  ctx.lineTo(startX + stickLen, 14);
  ctx.lineTo(startX, 9);
  ctx.closePath();
  ctx.fill();

  // Blue chalk tip
  ctx.fillStyle = '#3B82F6';
  ctx.fillRect(startX, -2.5, 4, 5);

  // Ivory ferrule
  ctx.fillStyle = '#FFF7E8';
  ctx.fillRect(startX + 4, -2.7, 7, 5.4);

  // Tapered maple wood shaft -> mahogany butt
  const shaftGrad = ctx.createLinearGradient(startX + 11, 0, startX + stickLen, 0);
  shaftGrad.addColorStop(0, '#F5DFB0');
  shaftGrad.addColorStop(0.45, '#D7A561');
  shaftGrad.addColorStop(0.55, '#5C2C16');
  shaftGrad.addColorStop(0.84, '#241D1A');
  shaftGrad.addColorStop(1, '#4A2512');

  ctx.fillStyle = shaftGrad;
  ctx.beginPath();
  ctx.moveTo(startX + 11, -2.7);
  ctx.lineTo(startX + stickLen, -5.6);
  ctx.lineTo(startX + stickLen, 5.6);
  ctx.lineTo(startX + 11, 2.7);
  ctx.closePath();
  ctx.fill();

  // Gold decorative ring collar
  ctx.fillStyle = '#F4C66A';
  ctx.fillRect(startX + stickLen * 0.52, -4.4, 5, 8.8);
  ctx.fillRect(startX + stickLen - 6, -5.5, 4, 11);

  // Top gloss sheen along cue shaft
  ctx.strokeStyle = 'rgba(255,255,255,0.38)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(startX + 12, -1.4);
  ctx.lineTo(startX + stickLen - 4, -3.2);
  ctx.stroke();

  ctx.restore();
}

function draw3DBilliardsTable(ctx: CanvasRenderingContext2D) {
  // 1. Sculpted Mahogany outer wood rail frame
  const railGrad = ctx.createLinearGradient(0, 0, 0, TABLE_H);
  railGrad.addColorStop(0, '#784828');
  railGrad.addColorStop(0.5, '#522E17');
  railGrad.addColorStop(1, '#311A0C');
  ctx.fillStyle = railGrad;
  ctx.beginPath();
  ctx.roundRect(0, 0, TABLE_W, TABLE_H, 24);
  ctx.fill();

  // Brushed Gold-Brass outer & inner trim bevel
  ctx.strokeStyle = '#D9B272';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(2, 2, TABLE_W - 4, TABLE_H - 4, 22);
  ctx.stroke();

  // Brass corner accent plates
  ctx.fillStyle = '#D9A74A';
  const corners = [
    [0, 0],
    [TABLE_W - 34, 0],
    [0, TABLE_H - 34],
    [TABLE_W - 34, TABLE_H - 34],
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.roundRect(cx + 4, cy + 4, 26, 26, 8);
    ctx.fill();
  }

  // 2. Cushion inner rim (dark forest edge)
  ctx.fillStyle = '#183C2E';
  ctx.beginPath();
  ctx.roundRect(RAIL - 7, RAIL - 7, TABLE_W - (RAIL - 7) * 2, TABLE_H - (RAIL - 7) * 2, 12);
  ctx.fill();

  // 3. Tournament 3D Lit Emerald Felt
  const feltGrad = ctx.createRadialGradient(
    TABLE_W * 0.5,
    TABLE_H * 0.45,
    30,
    TABLE_W * 0.5,
    TABLE_H * 0.5,
    TABLE_W * 0.62
  );
  feltGrad.addColorStop(0, '#277957');
  feltGrad.addColorStop(0.58, '#1D5E44');
  feltGrad.addColorStop(1, '#123D2B');
  ctx.fillStyle = feltGrad;
  ctx.fillRect(RAIL, RAIL, TABLE_W - RAIL * 2, TABLE_H - RAIL * 2);

  // Recessed inner shadow cast by rails onto felt
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.lineWidth = 8;
  ctx.strokeRect(RAIL + 2, RAIL + 2, TABLE_W - RAIL * 2 - 4, TABLE_H - RAIL * 2 - 4);

  // Baulk line & Head/Foot spots
  ctx.strokeStyle = 'rgba(255, 247, 232, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(218, RAIL + 4);
  ctx.lineTo(218, TABLE_H - RAIL - 4);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 247, 232, 0.35)';
  ctx.beginPath();
  ctx.arc(218, TABLE_H / 2, 3.5, 0, Math.PI * 2);
  ctx.arc(568, TABLE_H / 2, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Ivory Diamond Rail Sights (classic tournament markers)
  ctx.fillStyle = '#F8E6BE';
  const railXs = [150, 275, 525, 650];
  for (const rx of railXs) {
    for (const ry of [18, TABLE_H - 18]) {
      ctx.beginPath();
      ctx.moveTo(rx, ry - 4);
      ctx.lineTo(rx + 4, ry);
      ctx.lineTo(rx, ry + 4);
      ctx.lineTo(rx - 4, ry);
      ctx.closePath();
      ctx.fill();
    }
  }
  for (const ry of [135, 220, 305]) {
    for (const rx of [18, TABLE_W - 18]) {
      ctx.beginPath();
      ctx.moveTo(rx, ry - 4);
      ctx.lineTo(rx + 4, ry);
      ctx.lineTo(rx, ry + 4);
      ctx.lineTo(rx - 4, ry);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 4. Six Deep Recessed Leather Pockets with Brass Rim
  for (const p of POCKETS) {
    const rimGrad = ctx.createRadialGradient(p.x, p.y, POCKET_R * 0.5, p.x, p.y, POCKET_R + 4);
    rimGrad.addColorStop(0, '#070707');
    rimGrad.addColorStop(0.78, '#171411');
    rimGrad.addColorStop(0.92, '#B6893E');
    rimGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, POCKET_R + 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#090909';
    ctx.beginPath();
    ctx.arc(p.x, p.y, POCKET_R - 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function BilyarNusantaraGame({
  onFinish,
  onScoreUpdate,
  sessionLength = 'medium',
  mpSession,
  sendMpAction,
  currentUserId,
  currentUserName,
}: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const compactRack = effectiveLen === 'short';
  const aiDifficulty: 'easy' | 'medium' | 'hard' =
    effectiveLen === 'short' ? 'easy' : effectiveLen === 'long' ? 'hard' : 'medium';
  const aiLabel =
    aiDifficulty === 'easy' ? 'Bot Santai' : aiDifficulty === 'hard' ? 'Bot Pro' : 'Bot Menantang';

  const [soloState, setSoloState] = useSoloGameState<BilliardsState>(
    'bilyar-nusantara:state',
    () => createInitialBilliardsState(compactRack),
    !mpSession
  );

  const [powerPct, setPowerPct] = useState(72);
  const [isAnimating, setIsAnimating] = useState(false);
  const [botAiming, setBotAiming] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const aimAngleRef = useRef(0);
  const powerRef = useRef(0.72);
  const draggingRef = useRef(false);
  const animBallsRef = useRef<BilliardBall[] | null>(null);
  const pocketedThisAnimRef = useRef<number[]>([]);
  const lastPlayedMpShotIdRef = useRef<number>(0);
  const finishedReportedRef = useRef(false);
  const soundCooldownRef = useRef(0);

  // Keep powerRef in sync with slider state
  useEffect(() => {
    powerRef.current = powerPct / 100;
  }, [powerPct]);

  // Resolve Multiplayer vs Solo State
  const mpRaw = mpSession?.state as
    | {
        playerIds?: [string, string | null];
        billiards?: BilliardsState;
        lastShot?: ShotPlayback | null;
      }
    | undefined;

  const billiards: BilliardsState = mpSession && mpRaw?.billiards ? mpRaw.billiards : soloState;
  const p0Id = mpSession ? mpRaw?.playerIds?.[0] ?? mpSession.players[0]?.userId : currentUserId;
  const p1Id = mpSession ? mpRaw?.playerIds?.[1] ?? null : 'bot-ai';
  const isTwoPlayerMp = Boolean(mpSession && p1Id && p1Id !== p0Id);

  const p0Name = mpSession
    ? mpSession.players.find((p) => p.userId === p0Id)?.displayName ?? 'Pemain 1'
    : currentUserName;
  const p1Name = mpSession
    ? mpSession.players.find((p) => p.userId === p1Id)?.displayName ?? 'Latihan 2 Sisi'
    : aiLabel;

  const mySeat: 0 | 1 | 'spectator' = !mpSession
    ? 0
    : currentUserId === p0Id
      ? 0
      : currentUserId === p1Id
        ? 1
        : 'spectator';

  const canIShootNow =
    billiards.status === 'playing' &&
    !isAnimating &&
    !botAiming &&
    (!mpSession
      ? billiards.turn === 0
      : isTwoPlayerMp
        ? mySeat === billiards.turn
        : currentUserId === p0Id);

  // Trigger synchronized 60fps shot playback whenever Multiplayer receives a new server shot
  useEffect(() => {
    if (!mpSession || !mpRaw?.lastShot) return;
    const shot = mpRaw.lastShot;
    if (shot.shotId <= lastPlayedMpShotIdRef.current) return;
    lastPlayedMpShotIdRef.current = shot.shotId;

    const startBalls = cloneBalls(shot.startBalls);
    const cue = startBalls.find((b) => b.id === 0);
    if (cue) {
      cue.vx = shot.vx;
      cue.vy = shot.vy;
    }
    aimAngleRef.current = Math.atan2(shot.vy, shot.vx);
    animBallsRef.current = startBalls;
    pocketedThisAnimRef.current = [];
    setIsAnimating(true);
    playSfx('drop', 0.9);
  }, [mpSession, mpRaw?.lastShot]);

  // Solo AI Bot Turn (visually aims cue stick for 550ms then shoots live!)
  useEffect(() => {
    if (mpSession || billiards.status !== 'playing' || billiards.turn !== 1 || isAnimating) return;
    setBotAiming(true);
    const shot = chooseBestBilliardsShot(soloState, aiDifficulty);
    aimAngleRef.current = Math.atan2(shot.vy, shot.vx);
    const spd = Math.hypot(shot.vx, shot.vy);
    powerRef.current = Math.min(1, Math.max(0.25, spd / MAX_SHOT_SPEED));

    const t = window.setTimeout(() => {
      setBotAiming(false);
      const simBalls = cloneBalls(soloState.balls);
      const cue = simBalls.find((b) => b.id === 0);
      if (cue && !cue.pocketed) {
        cue.vx = shot.vx;
        cue.vy = shot.vy;
      }
      animBallsRef.current = simBalls;
      pocketedThisAnimRef.current = [];
      setIsAnimating(true);
      playSfx('drop', 0.85);
    }, 680);

    return () => window.clearTimeout(t);
  }, [mpSession, billiards.status, billiards.turn, isAnimating, soloState, aiDifficulty]);

  // Report Solo completion cleanly to Results Screen
  useEffect(() => {
    if (mpSession || billiards.status !== 'finished' || isAnimating || finishedReportedRef.current) return;
    finishedReportedRef.current = true;
    const t = window.setTimeout(() => {
      const won = billiards.winner === 0;
      const finalScore = Math.max(80, billiards.scores[0] + (won ? 150 : 0));
      onFinish(finalScore, billiards.lastMessage, won);
    }, 1400);
    return () => window.clearTimeout(t);
  }, [mpSession, billiards.status, billiards.winner, billiards.scores, billiards.lastMessage, isAnimating, onFinish]);

  // Master 60fps 3D Billiards Canvas Loop (Animation + Live Aiming)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = TABLE_W * dpr;
    canvas.height = TABLE_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;

    const render = (now: number) => {
      // 1. Step active shot physics if animating
      if (animBallsRef.current) {
        const res = stepBilliardsFrame(animBallsRef.current);
        if (res.newlyPocketed.length > 0) {
          pocketedThisAnimRef.current.push(...res.newlyPocketed);
          if (res.newlyPocketed.includes(0)) playSfx('wrong', 0.8);
          else playSfx('correct', 0.85);
        } else if ((res.hadCollision || res.hadRailHit) && now - soundCooldownRef.current > 65) {
          soundCooldownRef.current = now;
          playSfx('tick', res.hadCollision ? 0.55 : 0.32);
        }

        if (!res.moving) {
          const settled = animBallsRef.current;
          const potted = [...pocketedThisAnimRef.current];
          animBallsRef.current = null;
          pocketedThisAnimRef.current = [];
          setIsAnimating(false);

          if (!mpSession) {
            setSoloState((prev) => {
              const next = resolveBilliardsTurn(prev, settled, potted, [p0Name, p1Name]);
              onScoreUpdate?.(next.scores[0]);
              return next;
            });
          }
        }
      }

      const displayBalls = animBallsRef.current ?? billiards.balls;

      // 2. Render 3D Table
      ctx.clearRect(0, 0, TABLE_W, TABLE_H);
      draw3DBilliardsTable(ctx);

      // 3. Draw Aiming Laser, Ghost Ball & Target Deflection Guide when ready
      const showAim = !animBallsRef.current && billiards.status === 'playing' && (canIShootNow || botAiming);
      const cue = displayBalls.find((b) => b.id === 0 && !b.pocketed);
      if (showAim && cue) {
        const ray = computeAimRaycast(displayBalls, cue, aimAngleRef.current);

        // Main laser aim line
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 250, 224, 0.82)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(cue.x, cue.y);
        ctx.lineTo(ray.hitX, ray.hitY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Ghost ball impact circle
        ctx.strokeStyle = '#F4C66A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ray.hitX, ray.hitY, BALL_R, 0, Math.PI * 2);
        ctx.stroke();

        // Predicted target ball deflection line
        if (ray.targetBall && ray.deflectAngle !== null) {
          const tx = ray.targetBall.x;
          const ty = ray.targetBall.y;
          ctx.strokeStyle = '#F4C66A';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx + Math.cos(ray.deflectAngle) * 78, ty + Math.sin(ray.deflectAngle) * 78);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. Draw all non-pocketed 3D Glossy Balls
      for (const b of displayBalls) {
        if (!b.pocketed) draw3DBall(ctx, b);
      }

      // 5. Draw 3D Wooden Cue Stick behind Cue Ball
      if (showAim && cue) {
        draw3DCueStick(ctx, cue.x, cue.y, aimAngleRef.current, powerRef.current * 44);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [billiards, canIShootNow, botAiming, mpSession, onScoreUpdate, p0Name, p1Name, setSoloState]);

  // Convert pointer position on canvas to aim angle from cue ball
  const updateAimFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canIShootNow) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * TABLE_W;
    const y = ((e.clientY - rect.top) / rect.height) * TABLE_H;
    const cue = billiards.balls.find((b) => b.id === 0 && !b.pocketed);
    if (!cue) return;
    const dx = x - cue.x;
    const dy = y - cue.y;
    if (Math.hypot(dx, dy) > 8) {
      aimAngleRef.current = Math.atan2(dy, dx);
    }
  };

  const handleFireShot = () => {
    if (!canIShootNow) return;
    const speed = Math.max(4, powerRef.current * MAX_SHOT_SPEED);
    const { vx, vy } = clampShotVelocity(
      Math.cos(aimAngleRef.current) * speed,
      Math.sin(aimAngleRef.current) * speed
    );

    if (mpSession && sendMpAction) {
      void sendMpAction('shoot', { vx, vy });
      return;
    }

    const simBalls = cloneBalls(soloState.balls);
    const cue = simBalls.find((b) => b.id === 0);
    if (!cue || cue.pocketed) return;
    cue.vx = vx;
    cue.vy = vy;
    animBallsRef.current = simBalls;
    pocketedThisAnimRef.current = [];
    setIsAnimating(true);
    playSfx('drop', 0.9);
  };

  const handleNudgeAngle = (deltaDeg: number) => {
    if (!canIShootNow) return;
    aimAngleRef.current += (deltaDeg * Math.PI) / 180;
    playTone(540, 0.04, 'sine', 0.06);
  };

  const handleResign = () => {
    if (billiards.status !== 'playing') return;
    playSfx('wrong', 0.75);
    if (mpSession && sendMpAction) {
      void sendMpAction('resign');
      return;
    }
    finishedReportedRef.current = true;
    onFinish(Math.max(40, billiards.scores[0]), 'Kamu menyerah. Latih bidikanmu dan coba break lagi!', false);
  };

  const renderPlayerCard = (seat: 0 | 1) => {
    const name = seat === 0 ? p0Name : p1Name;
    const group: BallGroup | null = billiards.groups[seat];
    const isTurn = billiards.status === 'playing' && billiards.turn === seat;
    const remainingIds = billiards.balls
      .filter((b) => !b.pocketed && b.id !== 0 && (group ? getBallGroup(b.id) === group : b.id !== 8))
      .map((b) => b.id)
      .sort((a, b) => a - b);

    return (
      <div
        className={`rounded-2xl px-3.5 py-2.5 border transition flex flex-col gap-1.5 ${
          isTurn
            ? 'bg-gradient-to-r from-[#FDF4DC] to-[#FFFDF8] border-[#D9962B] shadow-[0_3px_0_rgba(182,122,25,0.28)]'
            : 'bg-[#FFF7E8] border-[#24231F]/10'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {isTurn && <span className="h-2 w-2 rounded-full bg-[#C96B45] animate-ping shrink-0" />}
            <span className="text-xs font-extrabold truncate text-[#24231F]">{name}</span>
            <span className="rounded-full bg-[#264A3D]/10 text-[#264A3D] px-2 py-0.5 text-[9.5px] font-black whitespace-nowrap">
              {group === 'solid' ? 'Polos 1–7' : group === 'stripe' ? 'Belang 9–15' : 'Terbuka'}
            </span>
          </div>
          <span className="text-xs font-black text-[#C96B45] shrink-0">{billiards.scores[seat]} pts</span>
        </div>

        {/* Remaining target balls preview */}
        {group && (
          <div className="flex flex-wrap items-center gap-1">
            {remainingIds.length === 0 ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-black text-[#24231F]">
                <span className="h-4 w-4 rounded-full bg-[#1A1A1A] text-white text-[9px] flex items-center justify-center">
                  8
                </span>
                Target: Masukkan Bola 8!
              </span>
            ) : (
              remainingIds.map((id) => {
                const info = BALL_COLORS[id];
                return (
                  <span
                    key={id}
                    style={{
                      background: info.stripe
                        ? `linear-gradient(180deg, #FFFDF8 22%, ${info.hex} 22%, ${info.hex} 78%, #FFFDF8 78%)`
                        : info.hex,
                    }}
                    className="h-4.5 w-4.5 rounded-full border border-[#24231F]/40 flex items-center justify-center text-[8.5px] font-black text-[#18181B] shadow-xs"
                  >
                    <span className="h-2.5 w-2.5 rounded-full bg-white/95 flex items-center justify-center leading-none">
                      {id}
                    </span>
                  </span>
                );
              })
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3.5">
      {/* Players Status Header */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {renderPlayerCard(0)}
        {renderPlayerCard(1)}
      </div>

      {/* Live Commentary / Turn Status */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <span className="rounded-full bg-[#FDF4DC] border border-[#F2DC9B] px-3.5 py-1 text-[#24231F]">
          {botAiming ? `${aiLabel} sedang membidik…` : billiards.lastMessage}
        </span>
        {!mpSession && (
          <span className="rounded-full bg-[#E9F2EC] text-[#264A3D] px-3 py-1">
            <Sparkles className="h-3 w-3 inline mr-1" />
            {compactRack ? 'Mode Cepat (7 Bola)' : `8-Ball Penuh · ${aiLabel}`}
          </span>
        )}
      </div>

      {/* 3D LUXURY BILLIARDS CANVAS TABLE */}
      <div className="rounded-[1.75rem] p-1 sm:p-1.5 bg-gradient-to-b from-[#D9B272] via-[#8E6533] to-[#4A2E14] shadow-[0_10px_0_#2A1809,0_26px_48px_-16px_rgba(24,14,6,0.65)]">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            if (!canIShootNow) return;
            draggingRef.current = true;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            updateAimFromPointer(e);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            updateAimFromPointer(e);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
          className={`w-full aspect-[800/440] rounded-[1.45rem] block touch-none select-none ${
            canIShootNow ? 'cursor-crosshair' : 'cursor-default'
          }`}
        />
      </div>

      {/* Precision Aim & 3D Cue Power Controls */}
      <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/12 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#6A6357]">
          <span className="inline-flex items-center gap-1.5 text-[#264A3D] font-extrabold">
            <Crosshair className="h-3.5 w-3.5 text-[#C96B45]" />
            Geser/sentuh meja untuk bidik, atur tenaga, lalu klik SODOK!
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!canIShootNow}
              onClick={() => handleNudgeAngle(-1.2)}
              className="rounded-full bg-white border border-[#24231F]/15 px-2.5 py-1 text-[11px] font-extrabold text-[#24231F] disabled:opacity-45"
            >
              ↺ Halus
            </button>
            <button
              type="button"
              disabled={!canIShootNow}
              onClick={() => handleNudgeAngle(1.2)}
              className="rounded-full bg-white border border-[#24231F]/15 px-2.5 py-1 text-[11px] font-extrabold text-[#24231F] disabled:opacity-45"
            >
              Halus ↻
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Power Slider */}
          <div className="flex-1 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-extrabold">
              <span className="text-[#24231F]">Tenaga Stik</span>
              <span className="text-[#C96B45]">{powerPct}%</span>
            </div>
            <input
              type="range"
              min={15}
              max={100}
              value={powerPct}
              disabled={!canIShootNow}
              onChange={(e) => setPowerPct(Number(e.target.value))}
              className="w-full accent-[#C96B45] cursor-pointer disabled:opacity-50"
              aria-label="Tenaga sodokan stik bilyar"
            />
            <div className="flex justify-between gap-1.5">
              {[
                { label: 'Pelan', val: 32 },
                { label: 'Sedang', val: 62 },
                { label: 'Kencang', val: 84 },
                { label: 'BREAK!', val: 100 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  disabled={!canIShootNow}
                  onClick={() => setPowerPct(preset.val)}
                  className={`flex-1 rounded-full py-0.5 text-[10px] font-extrabold border transition ${
                    Math.abs(powerPct - preset.val) <= 6
                      ? 'bg-[#264A3D] text-[#FFFDF9] border-[#264A3D]'
                      : 'bg-white text-[#6A6357] border-[#24231F]/12'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Primary 3D Shoot Button + Resign */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!canIShootNow}
              onClick={handleFireShot}
              className="flex-1 sm:flex-none temu-btn-primary rounded-full px-7 py-3 text-sm font-black inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
            >
              <Flame className="h-4 w-4" />
              {isAnimating ? 'Bola Meluncur…' : 'SODOK!'}
            </button>
            {mySeat !== 'spectator' && billiards.status === 'playing' && (
              <button
                type="button"
                onClick={handleResign}
                title="Menyerah"
                className="rounded-full bg-[#FCE8E6] hover:bg-[#F7D0CC] text-[#A83226] border border-[#C96B45]/35 p-3 transition"
                aria-label="Menyerah"
              >
                <Flag className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
