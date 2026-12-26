// Deterministic 8-Ball Billiards Physics Engine & Ghost-Ball AI Bot.
// Shared between Solo frontend (60fps Canvas) and Authoritative Multiplayer (Node + Cloudflare Worker).

export const TABLE_W = 800;
export const TABLE_H = 440;
export const RAIL = 38;
export const BALL_R = 13;
export const POCKET_R = 24;
export const MAX_SHOT_SPEED = 24;

export const POCKETS: readonly { x: number; y: number }[] = [
  { x: RAIL + 3, y: RAIL + 3 },
  { x: TABLE_W / 2, y: RAIL - 4 },
  { x: TABLE_W - RAIL - 3, y: RAIL + 3 },
  { x: RAIL + 3, y: TABLE_H - RAIL - 3 },
  { x: TABLE_W / 2, y: TABLE_H - RAIL + 4 },
  { x: TABLE_W - RAIL - 3, y: TABLE_H - RAIL - 3 },
];

export type BallGroup = 'solid' | 'stripe';

export interface BilliardBall {
  id: number; // 0 = cue, 1..7 = solid, 8 = black 8-ball, 9..15 = stripe
  x: number;
  y: number;
  vx: number;
  vy: number;
  pocketed: boolean;
}

export interface BilliardsState {
  balls: BilliardBall[];
  turn: 0 | 1; // 0 = Player 1 (Host / Human), 1 = Player 2 (Guest / AI Bot)
  groups: [BallGroup | null, BallGroup | null];
  scores: [number, number];
  shotCount: number;
  status: 'playing' | 'finished';
  winner: 0 | 1 | null;
  lastMessage: string;
}

export interface ShotPlayback {
  shotId: number;
  shooter: 0 | 1;
  vx: number;
  vy: number;
  startBalls: BilliardBall[];
}

export const BALL_COLORS: Record<number, { hex: string; stripe: boolean }> = {
  0: { hex: '#FFFDF9', stripe: false },
  1: { hex: '#F4C21D', stripe: false },
  2: { hex: '#1E64D8', stripe: false },
  3: { hex: '#DC2626', stripe: false },
  4: { hex: '#6D28D9', stripe: false },
  5: { hex: '#EA580C', stripe: false },
  6: { hex: '#15803D', stripe: false },
  7: { hex: '#881337', stripe: false },
  8: { hex: '#1A1A1A', stripe: false },
  9: { hex: '#F4C21D', stripe: true },
  10: { hex: '#1E64D8', stripe: true },
  11: { hex: '#DC2626', stripe: true },
  12: { hex: '#6D28D9', stripe: true },
  13: { hex: '#EA580C', stripe: true },
  14: { hex: '#15803D', stripe: true },
  15: { hex: '#881337', stripe: true },
};

export function getBallGroup(id: number): BallGroup | 'cue' | 'eight' {
  if (id === 0) return 'cue';
  if (id === 8) return 'eight';
  return id >= 1 && id <= 7 ? 'solid' : 'stripe';
}

export function cloneBalls(balls: readonly BilliardBall[]): BilliardBall[] {
  return balls.map((b) => ({ ...b }));
}

export function createInitialBilliardsState(compact = false): BilliardsState {
  const balls: BilliardBall[] = [
    { id: 0, x: 218, y: TABLE_H / 2, vx: 0, vy: 0, pocketed: false },
  ];

  const apexX = 568;
  const apexY = TABLE_H / 2;
  const gap = BALL_R * 2 + 0.8;
  const dx = gap * Math.cos(Math.PI / 6);

  if (compact) {
    // Snappy 7-ball diamond rack (3 Solids: 1,2,3 + 3 Stripes: 9,10,11 + 8-Ball center)
    const layout: { id: number; col: number; rowOffset: number }[] = [
      { id: 1, col: 0, rowOffset: 0 },
      { id: 9, col: 1, rowOffset: -0.5 },
      { id: 2, col: 1, rowOffset: 0.5 },
      { id: 10, col: 2, rowOffset: -1 },
      { id: 8, col: 2, rowOffset: 0 },
      { id: 3, col: 2, rowOffset: 1 },
      { id: 11, col: 3, rowOffset: 0 },
    ];
    for (const item of layout) {
      balls.push({
        id: item.id,
        x: apexX + item.col * dx,
        y: apexY + item.rowOffset * gap,
        vx: 0,
        vy: 0,
        pocketed: false,
      });
    }
  } else {
    // Classic 15-Ball 8-Ball Triangle Rack (8-ball center of row 3, solid/stripe corners)
    const order = [
      1,
      9, 2,
      3, 8, 10,
      11, 4, 12, 5,
      6, 13, 7, 14, 15,
    ];
    let idx = 0;
    for (let col = 0; col < 5; col++) {
      for (let row = 0; row <= col; row++) {
        const id = order[idx++];
        balls.push({
          id,
          x: apexX + col * dx,
          y: apexY + (row - col / 2) * gap,
          vx: 0,
          vy: 0,
          pocketed: false,
        });
      }
    }
  }

  return {
    balls,
    turn: 0,
    groups: [null, null],
    scores: [0, 0],
    shotCount: 0,
    status: 'playing',
    winner: null,
    lastMessage: 'Break pembuka! Arahkan stik lalu tekan SODOK!',
  };
}

export interface FrameStepResult {
  moving: boolean;
  newlyPocketed: number[];
  hadCollision: boolean;
  hadRailHit: boolean;
}

/**
 * Advances billiards physics by 1 frame (60Hz) using 4 deterministic substeps.
 * Mutates `balls` in place for zero GC allocation during 60fps canvas animation.
 */
export function stepBilliardsFrame(balls: BilliardBall[]): FrameStepResult {
  const SUBSTEPS = 4;
  const subDt = 1 / SUBSTEPS;
  const newlyPocketed: number[] = [];
  let hadCollision = false;
  let hadRailHit = false;

  const minX = RAIL + BALL_R;
  const maxX = TABLE_W - RAIL - BALL_R;
  const minY = RAIL + BALL_R;
  const maxY = TABLE_H - RAIL - BALL_R;

  for (let s = 0; s < SUBSTEPS; s++) {
    // 1. Move & check pockets + cushion rails
    for (const b of balls) {
      if (b.pocketed) continue;
      b.x += b.vx * subDt;
      b.y += b.vy * subDt;

      // Pocket capture check
      let fell = false;
      for (const p of POCKETS) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        if (dx * dx + dy * dy <= POCKET_R * POCKET_R) {
          b.pocketed = true;
          b.vx = 0;
          b.vy = 0;
          newlyPocketed.push(b.id);
          fell = true;
          break;
        }
      }
      if (fell) continue;

      // Rail cushion bounces
      if (b.x < minX) {
        b.x = minX;
        b.vx = Math.abs(b.vx) * 0.84;
        hadRailHit = true;
      } else if (b.x > maxX) {
        b.x = maxX;
        b.vx = -Math.abs(b.vx) * 0.84;
        hadRailHit = true;
      }
      if (b.y < minY) {
        b.y = minY;
        b.vy = Math.abs(b.vy) * 0.84;
        hadRailHit = true;
      } else if (b.y > maxY) {
        b.y = maxY;
        b.vy = -Math.abs(b.vy) * 0.84;
        hadRailHit = true;
      }
    }

    // 2. Elastic ball-ball collisions with exact positional separation
    const minDist = BALL_R * 2;
    const minDistSq = minDist * minDist;
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.pocketed) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.pocketed) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dSq = dx * dx + dy * dy;
        if (dSq > 0 && dSq < minDistSq) {
          const dist = Math.sqrt(dSq);
          const nx = dx / dist;
          const ny = dy / dist;

          // Separate overlapping balls equally
          const overlap = (minDist - dist) * 0.505;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          // Relative velocity along normal
          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const restitution = 0.94;
            const impulse = (-(1 + restitution) * vn) / 2;
            a.vx -= impulse * nx;
            a.vy -= impulse * ny;
            b.vx += impulse * nx;
            b.vy += impulse * ny;
            hadCollision = true;
          }
        }
      }
    }
  }

  // 3. Smooth felt friction (once per frame)
  let moving = false;
  for (const b of balls) {
    if (b.pocketed) continue;
    b.vx *= 0.986;
    b.vy *= 0.986;
    const spd = Math.hypot(b.vx, b.vy);
    if (spd < 0.095) {
      b.vx = 0;
      b.vy = 0;
    } else {
      moving = true;
    }
  }

  return { moving, newlyPocketed, hadCollision, hadRailHit };
}

function respawnCueBall(balls: BilliardBall[]): void {
  const cue = balls.find((b) => b.id === 0);
  if (!cue) return;
  cue.pocketed = false;
  cue.vx = 0;
  cue.vy = 0;
  // Try head spot, nudge slightly if another ball occupies it
  const candidates = [
    { x: 218, y: TABLE_H / 2 },
    { x: 218, y: TABLE_H / 2 - 42 },
    { x: 218, y: TABLE_H / 2 + 42 },
    { x: 165, y: TABLE_H / 2 },
    { x: 265, y: TABLE_H / 2 },
  ];
  for (const spot of candidates) {
    const blocked = balls.some(
      (b) => b.id !== 0 && !b.pocketed && Math.hypot(b.x - spot.x, b.y - spot.y) < BALL_R * 2.2
    );
    if (!blocked) {
      cue.x = spot.x;
      cue.y = spot.y;
      return;
    }
  }
  cue.x = 218;
  cue.y = TABLE_H / 2;
}

export function clampShotVelocity(vx: number, vy: number): { vx: number; vy: number } {
  const spd = Math.hypot(vx, vy);
  if (!Number.isFinite(spd) || spd < 0.4) return { vx: 0, vy: 0 };
  if (spd > MAX_SHOT_SPEED) {
    const scale = MAX_SHOT_SPEED / spd;
    return { vx: vx * scale, vy: vy * scale };
  }
  return { vx, vy };
}

export function remainingGroupCount(balls: readonly BilliardBall[], group: BallGroup): number {
  return balls.filter((b) => !b.pocketed && getBallGroup(b.id) === group).length;
}

/**
 * Resolves a completed shot's pocketed balls against 8-Ball rules to produce the next state.
 */
export function resolveBilliardsTurn(
  prevState: BilliardsState,
  settledBalls: BilliardBall[],
  pocketedThisShot: number[],
  playerNames: [string, string] = ['Pemain 1', 'Pemain 2']
): BilliardsState {
  const shooter = prevState.turn;
  const opp: 0 | 1 = shooter === 0 ? 1 : 0;
  const balls = cloneBalls(settledBalls);
  const groups: [BallGroup | null, BallGroup | null] = [...prevState.groups];
  const scores: [number, number] = [...prevState.scores];

  const scratched = pocketedThisShot.includes(0);
  const pocketedEight = pocketedThisShot.includes(8);
  const pocketedObjects = pocketedThisShot.filter((id) => id !== 0 && id !== 8);

  if (scratched) {
    respawnCueBall(balls);
  }

  // Check if shooter's group was already cleared BEFORE this shot
  const myGroupBefore = groups[shooter];
  const hadClearedOwnGroup =
    myGroupBefore !== null
      ? remainingGroupCount(prevState.balls, myGroupBefore) === 0
      : prevState.balls.every((b) => b.id === 0 || b.id === 8 || b.pocketed);

  // 8-Ball pocketed -> ends match immediately!
  if (pocketedEight) {
    if (hadClearedOwnGroup && !scratched) {
      scores[shooter] += 150;
      return {
        balls,
        turn: shooter,
        groups,
        scores,
        shotCount: prevState.shotCount + 1,
        status: 'finished',
        winner: shooter,
        lastMessage: `🎱 BOLA 8 MASUK! ${playerNames[shooter]} MENANG!`,
      };
    } else {
      scores[opp] += 150;
      return {
        balls,
        turn: opp,
        groups,
        scores,
        shotCount: prevState.shotCount + 1,
        status: 'finished',
        winner: opp,
        lastMessage: scratched
          ? `Foul! Bola putih & Bola 8 masuk bersamaan — ${playerNames[opp]} menang!`
          : `Bola 8 masuk terlalu cepat! ${playerNames[opp]} menang!`,
      };
    }
  }

  // Assign Solid / Stripe groups on first legal object ball potted
  let justAssigned: BallGroup | null = null;
  if (groups[0] === null && !scratched && pocketedObjects.length > 0) {
    const firstGrp = getBallGroup(pocketedObjects[0]);
    if (firstGrp === 'solid' || firstGrp === 'stripe') {
      groups[shooter] = firstGrp;
      groups[opp] = firstGrp === 'solid' ? 'stripe' : 'solid';
      justAssigned = firstGrp;
    }
  }

  // Score potted balls
  let ownPottedCount = 0;
  for (const id of pocketedObjects) {
    const grp = getBallGroup(id);
    if (groups[shooter] === null || grp === groups[shooter]) {
      ownPottedCount++;
      scores[shooter] += 50;
    } else {
      scores[opp] += 40;
    }
  }

  if (scratched) {
    return {
      balls,
      turn: opp,
      groups,
      scores,
      shotCount: prevState.shotCount + 1,
      status: 'playing',
      winner: null,
      lastMessage: `Foul! Bola putih masuk lubang. Giliran ${playerNames[opp]}.`,
    };
  }

  if (ownPottedCount > 0) {
    const grpNote = justAssigned
      ? ` (${playerNames[shooter]} dapat Bola ${justAssigned === 'solid' ? 'Polos 1–7' : 'Belang 9–15'})`
      : '';
    return {
      balls,
      turn: shooter,
      groups,
      scores,
      shotCount: prevState.shotCount + 1,
      status: 'playing',
      winner: null,
      lastMessage: `Mantap! ${playerNames[shooter]} memasukkan ${ownPottedCount} bola${grpNote} — lanjut sodok!`,
    };
  }

  return {
    balls,
    turn: opp,
    groups,
    scores,
    shotCount: prevState.shotCount + 1,
    status: 'playing',
    winner: null,
    lastMessage: `Belum masuk. Giliran ${playerNames[opp]}.`,
  };
}

/**
 * Runs a full deterministic shot simulation until all balls come to rest.
 * Used authoritatively by Server & Cloudflare Worker to validate MP shots!
 */
export function simulateFullBilliardsShot(
  state: BilliardsState,
  rawVx: number,
  rawVy: number,
  playerNames: [string, string] = ['Pemain 1', 'Pemain 2']
): { nextState: BilliardsState; startBalls: BilliardBall[]; vx: number; vy: number } | { error: string } {
  if (state.status !== 'playing') return { error: 'Permainan bilyar sudah selesai.' };
  const clamped = clampShotVelocity(rawVx, rawVy);
  if (clamped.vx === 0 && clamped.vy === 0) return { error: 'Kekuatan sodokan terlalu lemah.' };

  const startBalls = cloneBalls(state.balls);
  const simBalls = cloneBalls(state.balls);
  const cue = simBalls.find((b) => b.id === 0);
  if (!cue || cue.pocketed) return { error: 'Bola putih tidak tersedia.' };

  cue.vx = clamped.vx;
  cue.vy = clamped.vy;

  const pocketedThisShot: number[] = [];
  for (let tick = 0; tick < 1200; tick++) {
    const res = stepBilliardsFrame(simBalls);
    if (res.newlyPocketed.length > 0) {
      pocketedThisShot.push(...res.newlyPocketed);
    }
    if (!res.moving) break;
  }

  const nextState = resolveBilliardsTurn(state, simBalls, pocketedThisShot, playerNames);
  return { nextState, startBalls, vx: clamped.vx, vy: clamped.vy };
}

// ============================================================================
// GHOST-BALL BILLIARDS AI BOT (For Solo Mode)
// ============================================================================

function isPathClear(
  balls: readonly BilliardBall[],
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  ignoreIds: number[]
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1) return true;
  const clearance = BALL_R * 1.92;
  const clearanceSq = clearance * clearance;

  for (const b of balls) {
    if (b.pocketed || ignoreIds.includes(b.id)) continue;
    const t = Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / lenSq));
    const px = x1 + t * dx;
    const py = y1 + t * dy;
    const ox = b.x - px;
    const oy = b.y - py;
    if (ox * ox + oy * oy < clearanceSq) return false;
  }
  return true;
}

export function chooseBestBilliardsShot(
  state: BilliardsState,
  difficulty: 'easy' | 'medium' | 'hard' = 'medium'
): { vx: number; vy: number } {
  const cue = state.balls.find((b) => b.id === 0 && !b.pocketed);
  if (!cue) return { vx: 12, vy: 0 };

  const botGroup = state.groups[state.turn];
  const groupLeft = botGroup ? remainingGroupCount(state.balls, botGroup) : 1;

  let targets = state.balls.filter((b) => {
    if (b.pocketed || b.id === 0) return false;
    if (botGroup) {
      return groupLeft === 0 ? b.id === 8 : getBallGroup(b.id) === botGroup;
    }
    return b.id !== 8;
  });

  if (targets.length === 0) {
    targets = state.balls.filter((b) => !b.pocketed && b.id !== 0);
  }

  let bestScore = -Infinity;
  let bestAngle = 0;
  let bestPower = 15;

  for (const ball of targets) {
    for (const pocket of POCKETS) {
      const toPocketX = pocket.x - ball.x;
      const toPocketY = pocket.y - ball.y;
      const distToPocket = Math.hypot(toPocketX, toPocketY);
      if (distToPocket < 1) continue;
      const pnx = toPocketX / distToPocket;
      const pny = toPocketY / distToPocket;

      // Exact ghost ball position behind target ball
      const ghostX = ball.x - pnx * (BALL_R * 2);
      const ghostY = ball.y - pny * (BALL_R * 2);

      const toGhostX = ghostX - cue.x;
      const toGhostY = ghostY - cue.y;
      const distCueToGhost = Math.hypot(toGhostX, toGhostY);
      if (distCueToGhost < 1) continue;
      const cnx = toGhostX / distCueToGhost;
      const cny = toGhostY / distCueToGhost;

      // Cut alignment dot product (1.0 = dead straight, <= 0 = impossible back-cut)
      const align = cnx * pnx + cny * pny;
      if (align < 0.22) continue;

      const clearCue = isPathClear(state.balls, cue.x, cue.y, ghostX, ghostY, [0, ball.id]);
      const clearBall = isPathClear(state.balls, ball.x, ball.y, pocket.x, pocket.y, [0, ball.id]);

      const score =
        align * 120 -
        (distToPocket + distCueToGhost) * 0.12 +
        (clearCue ? 85 : -70) +
        (clearBall ? 85 : -95);

      if (score > bestScore) {
        bestScore = score;
        bestAngle = Math.atan2(toGhostY, toGhostX);
        bestPower = Math.max(9, Math.min(20, 7.5 + (distToPocket + distCueToGhost) * 0.022));
      }
    }
  }

  // Fallback: hit closest target directly if all pockets are blocked
  if (bestScore === -Infinity && targets.length > 0) {
    const t = targets[0];
    bestAngle = Math.atan2(t.y - cue.y, t.x - cue.x);
    bestPower = 15;
  }

  // Human-like jitter scaled by difficulty
  const jitterRad = difficulty === 'easy' ? 0.075 : difficulty === 'hard' ? 0.012 : 0.032;
  const finalAngle = bestAngle + (Math.random() - 0.5) * jitterRad * 2;
  return clampShotVelocity(Math.cos(finalAngle) * bestPower, Math.sin(finalAngle) * bestPower);
}
