import React, { useEffect, useRef, useState } from 'react';
import { Camera, Pause, Play, Sparkles, Volume2, Zap, Shuffle } from 'lucide-react';
import type { GameComponentProps } from './ArcadeGames';
import { playSfx, playTone } from './soundSynth';
import {
  DIFFICULTY_META,
  GOAL_STYLE_META,
  JEDA_LUCU_EVENTS,
  JURUS_SPESIAL_LIST,
  KAMPUNG_TEAMS,
  WEATHER_META,
  type BolaDifficulty,
  type GoalStyleId,
  type JurusSpec,
  type KampungTeam,
  type WeatherId,
} from '../../shared/bolaKampungData';

// Logical canvas dimensions (16:9 broadcast TV feel)
const CW = 960;
const CH = 520;

// 3D Pitch World Coordinates: X in [-500..500], Y in [-230..230], Z >= 0 (height)
const PITCH_HALF_W = 500;
const PITCH_HALF_H = 230;
const GOAL_HALF_H = 66;
const GOAL_HEIGHT = 56;

interface SimPlayer {
  id: string;
  team: 0 | 1; // 0 = Home (attacks Right +X), 1 = Away (attacks Left -X)
  num: number;
  name: string;
  role: 'gk' | 'def' | 'mid' | 'fwd';
  barefoot?: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  facing: number;
  stamina: number;
  homeX: number;
  homeY: number;
  skillTimer: number;
  stunTimer: number;
  kickAnim: number;
  walkPhase: number;
}

interface SimBall {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  ownerId: string | null;
  lastTouchTeam: 0 | 1;
  lastTouchName: string;
  activeJurus: JurusSpec | null;
  jurusTimer: number;
  trail: { x: number; y: number; z: number; color: string; alpha: number }[];
}

interface Critter {
  kind: 'chicken' | 'duck';
  x: number;
  y: number;
  vx: number;
  vy: number;
  hop: number;
  color: string;
}

interface HudSnapshot {
  homeGoals: number;
  awayGoals: number;
  minute: number;
  energy: number;
  stamina: number;
  activePlayerName: string;
  activePlayerNum: number;
  jurusIdx: number;
  chargePct: number;
  goalBanner: { scorer: string; teamName: string; minute: number } | null;
  jurusBanner: { text: string; emoji: string; color: string } | null;
  jedaLucu: { title: string; subtitle: string; emoji: string; stall: string } | null;
}

// 3D Perspective projection: maps pitch (x, y, z) -> screen (sx, sy, scale)
function project3D(
  x: number,
  y: number,
  z: number,
  camX: number,
  zoom: number
): { sx: number; sy: number; sc: number } {
  const depthT = (y + PITCH_HALF_H) / (PITCH_HALF_H * 2); // 0 = far top touchline, 1 = near bottom touchline
  const persp = 0.72 + depthT * 0.42; // Far edge narrower (0.72x), near edge wider (1.14x)
  const sc = persp * zoom;
  const horizonY = 172;
  const nearY = 478;
  const sy = horizonY + Math.pow(Math.max(0, Math.min(1.2, depthT)), 1.08) * (nearY - horizonY) - z * sc * 1.15;
  const sx = CW * 0.5 + (x - camX) * 0.92 * sc;
  return { sx, sy, sc };
}

function createTeamPlayers(homeTeam: KampungTeam, awayTeam: KampungTeam): SimPlayer[] {
  const homeForm: [number, number][] = [
    [-455, 0],
    [-250, -85],
    [-160, 75],
    [-60, -70],
    [-45, 50],
  ];
  const awayForm: [number, number][] = [
    [455, 0],
    [250, 85],
    [160, -75],
    [60, 70],
    [45, -50],
  ];

  const list: SimPlayer[] = [];
  homeTeam.roster.forEach((r, i) => {
    const [hx, hy] = homeForm[i];
    list.push({
      id: `h${i}`,
      team: 0,
      num: r.num,
      name: r.name,
      role: r.role,
      barefoot: r.barefoot,
      x: hx,
      y: hy,
      vx: 0,
      vy: 0,
      z: 0,
      vz: 0,
      facing: 0,
      stamina: 100,
      homeX: hx,
      homeY: hy,
      skillTimer: 0,
      stunTimer: 0,
      kickAnim: 0,
      walkPhase: i * 1.1,
    });
  });
  awayTeam.roster.forEach((r, i) => {
    const [ax, ay] = awayForm[i];
    list.push({
      id: `a${i}`,
      team: 1,
      num: r.num,
      name: r.name,
      role: r.role,
      barefoot: r.barefoot,
      x: ax,
      y: ay,
      vx: 0,
      vy: 0,
      z: 0,
      vz: 0,
      facing: Math.PI,
      stamina: 100,
      homeX: ax,
      homeY: ay,
      skillTimer: 0,
      stunTimer: 0,
      kickAnim: 0,
      walkPhase: i * 1.4,
    });
  });
  return list;
}

function resetPositionsForKickoff(players: SimPlayer[], ball: SimBall) {
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.z = 0;
    p.vz = 0;
    p.stunTimer = 0;
    p.skillTimer = 0;
    p.facing = p.team === 0 ? 0 : Math.PI;
  }
  ball.x = 0;
  ball.y = 0;
  ball.z = 12;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.ownerId = null;
  ball.activeJurus = null;
  ball.jurusTimer = 0;
  ball.trail = [];
}

function drawKampungScenery(
  ctx: CanvasRenderingContext2D,
  camX: number,
  weather: WeatherId,
  now: number,
  celebrating: boolean
) {
  // 1. Sky gradient per weather
  const sky = ctx.createLinearGradient(0, 0, 0, 180);
  if (weather === 'senja') {
    sky.addColorStop(0, '#3D2B56');
    sky.addColorStop(0.5, '#C96B45');
    sky.addColorStop(1, '#F6C96E');
  } else if (weather === 'hujan') {
    sky.addColorStop(0, '#334155');
    sky.addColorStop(0.6, '#64748B');
    sky.addColorStop(1, '#94A3B8');
  } else {
    sky.addColorStop(0, '#3B82F6');
    sky.addColorStop(0.6, '#7DD3FC');
    sky.addColorStop(1, '#FEF3C7');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CW, 182);

  // Afternoon sun / sunset orb
  if (weather !== 'hujan') {
    const sunX = 160 - camX * 0.08;
    const sunY = weather === 'senja' ? 92 : 52;
    const sg = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 58);
    sg.addColorStop(0, '#FFFDF5');
    sg.addColorStop(0.35, 'rgba(255, 224, 130, 0.85)');
    sg.addColorStop(1, 'transparent');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 58, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft fluffy painted clouds
  ctx.fillStyle = weather === 'hujan' ? 'rgba(203, 213, 225, 0.55)' : 'rgba(255, 253, 245, 0.82)';
  const cloudSpots = [120, 360, 620, 860];
  cloudSpots.forEach((cx, i) => {
    const x = ((cx - camX * 0.12 + now * 0.004 * (i % 2 === 0 ? 1 : 0.7)) % (CW + 160)) - 80;
    const y = 36 + (i % 2) * 20;
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.arc(x + 22, y - 6, 26, 0, Math.PI * 2);
    ctx.arc(x + 48, y, 20, 0, Math.PI * 2);
    ctx.fill();
  });

  // 2. Rolling Green Kampung Hills
  ctx.fillStyle = weather === 'senja' ? '#36583E' : weather === 'hujan' ? '#2F4F3E' : '#3E8E41';
  ctx.beginPath();
  ctx.moveTo(0, 178);
  for (let x = 0; x <= CW; x += 60) {
    const wx = x + camX * 0.25;
    const hy = 132 + Math.sin(wx * 0.008) * 18 + Math.cos(wx * 0.015) * 10;
    ctx.lineTo(x, hy);
  }
  ctx.lineTo(CW, 178);
  ctx.closePath();
  ctx.fill();

  // 3. Village Landmarks & Iconic Street Food Warungs along touchline (parallax 0.55x)
  const ox = CW * 0.5 - camX * 0.62;
  const baseY = 166;

  // Coconut palms
  for (const px of [-460, -210, 40, 290, 480]) {
    const x = ox + px;
    ctx.strokeStyle = '#6B4423';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + 8, baseY - 38, x + 14, baseY - 72);
    ctx.stroke();

    // Palm fronds swaying gently
    const sway = Math.sin(now * 0.002 + px) * 3;
    ctx.fillStyle = '#1E6B3A';
    for (const ang of [-2.4, -1.7, -0.7, 0.2, 0.9]) {
      ctx.save();
      ctx.translate(x + 14, baseY - 72);
      ctx.rotate(ang + sway * 0.02);
      ctx.beginPath();
      ctx.ellipse(16, 0, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // KOPDES MERAH PUTIH + Waving Indonesian Flag
  {
    const x = ox - 360;
    ctx.fillStyle = '#FFFDF9';
    ctx.fillRect(x, baseY - 52, 92, 52);
    ctx.fillStyle = '#C81E2B';
    ctx.fillRect(x - 4, baseY - 62, 100, 14);
    ctx.fillStyle = '#FFFDF9';
    ctx.font = '900 7.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KOPDES MERAH PUTIH', x + 46, baseY - 52);
    // Flagpole & waving Merah Putih
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 102, baseY);
    ctx.lineTo(x + 102, baseY - 82);
    ctx.stroke();
    const wave = Math.sin(now * 0.008) * 2.5;
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(x + 103, baseY - 81, 22, 7 + wave * 0.2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x + 103, baseY - 74, 22, 7 - wave * 0.2);
  }

  // WARMINDO Stall
  {
    const x = ox - 155;
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(x, baseY - 40, 78, 40);
    ctx.fillStyle = '#C81E2B';
    ctx.fillRect(x - 4, baseY - 50, 86, 13);
    ctx.fillStyle = '#FFFDF9';
    ctx.font = '900 8.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WARMINDO', x + 39, baseY - 40.5);
    // Tiny hanging instant noodle sachets
    const sachetColors = ['#DC2626', '#16A34A', '#EA580C', '#2563EB', '#F59E0B'];
    sachetColors.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(x + 10 + i * 12, baseY - 34, 8, 10);
    });
  }

  // ES TEH SOLO Cart
  {
    const x = ox - 45;
    ctx.fillStyle = '#14532D';
    ctx.fillRect(x, baseY - 36, 62, 36);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(x - 3, baseY - 45, 68, 11);
    ctx.fillStyle = '#18181B';
    ctx.font = '900 7.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ES TEH SOLO', x + 31, baseY - 37);
  }

  // TAHU BULAT Black Pickup Truck with Roof TOA Loudspeaker
  {
    const x = ox + 75;
    ctx.fillStyle = '#1F2937';
    ctx.beginPath();
    ctx.roundRect(x, baseY - 28, 76, 24, 5);
    ctx.fill();
    ctx.fillStyle = '#93C5FD';
    ctx.fillRect(x + 52, baseY - 24, 18, 10);
    // Banner + TOA loudspeaker
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(x + 4, baseY - 24, 42, 11);
    ctx.fillStyle = '#18181B';
    ctx.font = '900 7px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TAHU BULAT', x + 25, baseY - 16);
    // Wheels
    ctx.fillStyle = '#09090B';
    ctx.beginPath();
    ctx.arc(x + 16, baseY - 4, 6.5, 0, Math.PI * 2);
    ctx.arc(x + 60, baseY - 4, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // ANGKRINGAN JOGJA Stall
  {
    const x = ox + 190;
    ctx.fillStyle = '#78350F';
    ctx.fillRect(x, baseY - 38, 76, 38);
    ctx.fillStyle = '#9A3412';
    ctx.beginPath();
    ctx.moveTo(x - 6, baseY - 36);
    ctx.lineTo(x + 38, baseY - 54);
    ctx.lineTo(x + 82, baseY - 36);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FEF3C7';
    ctx.font = '900 7.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ANGKRINGAN', x + 38, baseY - 24);
  }

  // Green-Domed Musholla Landmark on Far Right
  {
    const x = ox + 320;
    ctx.fillStyle = '#FAF5E8';
    ctx.fillRect(x, baseY - 46, 82, 46);
    ctx.fillStyle = '#15803D';
    ctx.beginPath();
    ctx.arc(x + 41, baseY - 46, 26, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#F4C66A';
    ctx.beginPath();
    ctx.arc(x + 41, baseY - 74, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cheering Kampung Spectators in Sarung / Peci / Hijab lining touchline
  const fanColors = ['#C81E2B', '#1D4ED8', '#15803D', '#EA580C', '#7C3AED', '#F59E0B', '#EC4899'];
  for (let i = -9; i <= 9; i++) {
    const fx = ox + i * 48 + 14;
    if (fx < -20 || fx > CW + 20) continue;
    const bounce = celebrating ? Math.abs(Math.sin(now * 0.015 + i)) * 9 : Math.sin(now * 0.004 + i) * 1.2;
    const fy = baseY + 2 - bounce;
    // Sarung / Shirt body
    ctx.fillStyle = fanColors[Math.abs(i) % fanColors.length];
    ctx.fillRect(fx - 5, fy - 14, 10, 14);
    // Head
    ctx.fillStyle = '#D6A47C';
    ctx.beginPath();
    ctx.arc(fx, fy - 18, 4.8, 0, Math.PI * 2);
    ctx.fill();
    // Peci or Hijab
    if (i % 3 === 0) {
      ctx.fillStyle = '#18181B';
      ctx.fillRect(fx - 4.5, fy - 24, 9, 4);
    }
  }
}

function draw3DPitch(ctx: CanvasRenderingContext2D, camX: number, zoom: number, weather: WeatherId) {
  // Ground skirt under pitch
  ctx.fillStyle = weather === 'hujan' ? '#1E3A2A' : '#2C5E2E';
  ctx.fillRect(0, 166, CW, CH - 166);

  const tl = project3D(-PITCH_HALF_W, -PITCH_HALF_H, 0, camX, zoom);
  const tr = project3D(PITCH_HALF_W, -PITCH_HALF_H, 0, camX, zoom);
  const br = project3D(PITCH_HALF_W, PITCH_HALF_H, 0, camX, zoom);
  const bl = project3D(-PITCH_HALF_W, PITCH_HALF_H, 0, camX, zoom);

  // Perspective Grass Stripes (10 alternating bands)
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    const x0 = -PITCH_HALF_W + (i * PITCH_HALF_W * 2) / stripes;
    const x1 = -PITCH_HALF_W + ((i + 1) * PITCH_HALF_W * 2) / stripes;
    const p0 = project3D(x0, -PITCH_HALF_H, 0, camX, zoom);
    const p1 = project3D(x1, -PITCH_HALF_H, 0, camX, zoom);
    const p2 = project3D(x1, PITCH_HALF_H, 0, camX, zoom);
    const p3 = project3D(x0, PITCH_HALF_H, 0, camX, zoom);
    ctx.fillStyle =
      weather === 'hujan'
        ? i % 2 === 0
          ? '#1F5C38'
          : '#1A4F30'
        : weather === 'senja'
          ? i % 2 === 0
            ? '#3B7A3B'
            : '#326A33'
          : i % 2 === 0
            ? '#398A3F'
            : '#317937';
    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.lineTo(p3.sx, p3.sy);
    ctx.closePath();
    ctx.fill();
  }

  // Worn sandy kampung earth patches in front of both goals!
  for (const gx of [-PITCH_HALF_W + 45, PITCH_HALF_W - 45]) {
    const gp = project3D(gx, 0, 0, camX, zoom);
    ctx.fillStyle = 'rgba(196, 154, 92, 0.34)';
    ctx.beginPath();
    ctx.ellipse(gp.sx, gp.sy, 44 * gp.sc, 28 * gp.sc, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // White Chalk Pitch Lines
  ctx.strokeStyle = 'rgba(255, 253, 245, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(tl.sx, tl.sy);
  ctx.lineTo(tr.sx, tr.sy);
  ctx.lineTo(br.sx, br.sy);
  ctx.lineTo(bl.sx, bl.sy);
  ctx.closePath();
  ctx.stroke();

  // Halfway Line
  const ht = project3D(0, -PITCH_HALF_H, 0, camX, zoom);
  const hb = project3D(0, PITCH_HALF_H, 0, camX, zoom);
  ctx.beginPath();
  ctx.moveTo(ht.sx, ht.sy);
  ctx.lineTo(hb.sx, hb.sy);
  ctx.stroke();

  // Center Circle (projected ellipse)
  const cc = project3D(0, 0, 0, camX, zoom);
  ctx.beginPath();
  ctx.ellipse(cc.sx, cc.sy, 72 * cc.sc, 42 * cc.sc, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Penalty Boxes
  for (const side of [-1, 1]) {
    const xOuter = side * PITCH_HALF_W;
    const xInner = side * (PITCH_HALF_W - 145);
    const a = project3D(xOuter, -120, 0, camX, zoom);
    const b = project3D(xInner, -120, 0, camX, zoom);
    const c = project3D(xInner, 120, 0, camX, zoom);
    const d = project3D(xOuter, 120, 0, camX, zoom);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.lineTo(c.sx, c.sy);
    ctx.lineTo(d.sx, d.sy);
    ctx.stroke();
  }
}

function draw3DGoal(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  style: GoalStyleId,
  camX: number,
  zoom: number
) {
  const gx = side * PITCH_HALF_W;
  const backX = side * (PITCH_HALF_W + 40);
  const pTopBase = project3D(gx, -GOAL_HALF_H, 0, camX, zoom);
  const pBotBase = project3D(gx, GOAL_HALF_H, 0, camX, zoom);
  const pTopHead = project3D(gx, -GOAL_HALF_H, GOAL_HEIGHT, camX, zoom);
  const pBotHead = project3D(gx, GOAL_HALF_H, GOAL_HEIGHT, camX, zoom);

  if (style === 'sandal-swallow') {
    // ICONIC GIANT SANDAL SWALLOW FLIP-FLOPS ON GOAL LINE!
    for (const [idx, pt] of [pTopBase, pBotBase].entries()) {
      const h = 34 * pt.sc;
      const w = 15 * pt.sc;
      ctx.save();
      ctx.translate(pt.sx, pt.sy);
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(3, 2, w * 0.9, 5 * pt.sc, 0, 0, Math.PI * 2);
      ctx.fill();
      // White Swallow Rubber Sole standing upright
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h, w, h, w * 0.45);
      ctx.fill();
      ctx.stroke();
      // Iconic Blue or Red Swallow Strap (Y-shape)
      ctx.strokeStyle = idx === 0 ? '#1D4ED8' : '#DC2626';
      ctx.lineWidth = 3.2 * pt.sc;
      ctx.beginPath();
      ctx.moveTo(-w * 0.35, -h * 0.3);
      ctx.lineTo(0, -h * 0.72);
      ctx.lineTo(w * 0.35, -h * 0.3);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  if (style === 'tiang-bambu') {
    ctx.strokeStyle = '#B89B5E';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pTopBase.sx, pTopBase.sy);
    ctx.lineTo(pTopHead.sx, pTopHead.sy);
    ctx.lineTo(pBotHead.sx, pBotHead.sy);
    ctx.lineTo(pBotBase.sx, pBotBase.sy);
    ctx.stroke();
    return;
  }

  // Full 3D Goal with Translucent Net Mesh
  const bTopBase = project3D(backX, -GOAL_HALF_H, 0, camX, zoom);
  const bBotBase = project3D(backX, GOAL_HALF_H, 0, camX, zoom);
  const bTopHead = project3D(backX, -GOAL_HALF_H, GOAL_HEIGHT, camX, zoom);
  const bBotHead = project3D(backX, GOAL_HALF_H, GOAL_HEIGHT, camX, zoom);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.moveTo(pTopHead.sx, pTopHead.sy);
  ctx.lineTo(bTopHead.sx, bTopHead.sy);
  ctx.lineTo(bBotHead.sx, bBotHead.sy);
  ctx.lineTo(pBotHead.sx, pBotHead.sy);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(bTopBase.sx, bTopBase.sy);
  ctx.lineTo(bTopHead.sx, bTopHead.sy);
  ctx.lineTo(bBotHead.sx, bBotHead.sy);
  ctx.lineTo(bBotBase.sx, bBotBase.sy);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(pTopBase.sx, pTopBase.sy);
  ctx.lineTo(pTopHead.sx, pTopHead.sy);
  ctx.lineTo(pBotHead.sx, pBotHead.sy);
  ctx.lineTo(pBotBase.sx, pBotBase.sy);
  ctx.stroke();
}

function draw3DKampungPlayer(
  ctx: CanvasRenderingContext2D,
  p: SimPlayer,
  team: KampungTeam,
  isControlled: boolean,
  isGuestControlled: boolean,
  camX: number,
  zoom: number
) {
  const ground = project3D(p.x, p.y, 0, camX, zoom);
  const pos = project3D(p.x, p.y, p.z, camX, zoom);
  const sc = pos.sc;

  // Ground contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(ground.sx, ground.sy + 2, 13 * sc, 5.5 * sc, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glowing Yellow Controlled Ring (or Cyan ring for P2 Guest in MP)
  if (isControlled || isGuestControlled) {
    ctx.strokeStyle = isControlled ? '#FACC15' : '#38BDF8';
    ctx.lineWidth = 3 * sc;
    ctx.beginPath();
    ctx.ellipse(ground.sx, ground.sy + 1, 18 * sc, 8 * sc, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(pos.sx, pos.sy);

  // Skill dribble spin aura
  if (p.skillTimer > 0) {
    ctx.strokeStyle = '#F4C66A';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -20 * sc, 20 * sc, 0, Math.PI * 2);
    ctx.stroke();
  }

  const stride = Math.sin(p.walkPhase) * 5 * sc;
  const jerseyCol = p.role === 'gk' ? '#EC4899' : team.primary;
  const trimCol = team.secondary;

  // Legs (Barefoot nyeker vs Cleats!)
  ctx.lineWidth = 4.2 * sc;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#C9926B';
  ctx.beginPath();
  ctx.moveTo(-4 * sc, -13 * sc);
  ctx.lineTo(-4 * sc - stride, -2 * sc);
  ctx.moveTo(4 * sc, -13 * sc);
  ctx.lineTo(4 * sc + stride, -2 * sc);
  ctx.stroke();

  if (!p.barefoot) {
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.ellipse(-4 * sc - stride, -1 * sc, 4 * sc, 2.5 * sc, 0, 0, Math.PI * 2);
    ctx.ellipse(4 * sc + stride, -1 * sc, 4 * sc, 2.5 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shorts
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.roundRect(-8 * sc, -19 * sc, 16 * sc, 8 * sc, 3 * sc);
  ctx.fill();

  // Jersey torso
  ctx.fillStyle = jerseyCol;
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-9.5 * sc, -34 * sc, 19 * sc, 17 * sc, 5 * sc);
  ctx.fill();
  ctx.stroke();

  // Jersey number
  ctx.fillStyle = trimCol;
  ctx.font = `900 ${Math.max(8, Math.round(9.5 * sc))}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(String(p.num), 0, -22.5 * sc);

  // Big stylized Kampung Head
  ctx.fillStyle = '#D9A178';
  ctx.beginPath();
  ctx.arc(0, -42 * sc, 9.5 * sc, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair / GK Headband
  ctx.fillStyle = p.num % 4 === 0 ? '#9CA3AF' : '#18181B'; // Mix of kids & grey-haired bapak-bapak!
  ctx.beginPath();
  ctx.arc(0, -45 * sc, 9.4 * sc, Math.PI, 0);
  ctx.fill();

  if (p.role === 'gk') {
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-9 * sc, -46 * sc, 18 * sc, 2.8 * sc);
  }

  // Eyes facing direction
  const eyeShift = Math.cos(p.facing) * 2.8 * sc;
  ctx.fillStyle = '#18181B';
  ctx.beginPath();
  ctx.arc(-2.5 * sc + eyeShift, -41 * sc, 1.4 * sc, 0, Math.PI * 2);
  ctx.arc(2.5 * sc + eyeShift, -41 * sc, 1.4 * sc, 0, Math.PI * 2);
  ctx.fill();

  // Floating Yellow Downward Arrow over Controlled Player
  if (isControlled || isGuestControlled) {
    const arrowY = -58 * sc;
    ctx.fillStyle = isControlled ? '#FACC15' : '#38BDF8';
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, arrowY + 7 * sc);
    ctx.lineTo(-6 * sc, arrowY - 2 * sc);
    ctx.lineTo(6 * sc, arrowY - 2 * sc);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Compact dark name pill below feet for controlled players
  if (isControlled || isGuestControlled) {
    ctx.fillStyle = 'rgba(24, 24, 27, 0.84)';
    ctx.beginPath();
    ctx.roundRect(-26, 7, 52, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#FFFDF9';
    ctx.font = '800 9px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.name, 0, 17);
  }

  ctx.restore();
}

function draw3DBall(ctx: CanvasRenderingContext2D, ball: SimBall, camX: number, zoom: number) {
  // Draw Jurus VFX Trail!
  for (const tr of ball.trail) {
    const tp = project3D(tr.x, tr.y, tr.z, camX, zoom);
    ctx.globalAlpha = tr.alpha * 0.72;
    ctx.fillStyle = tr.color;
    ctx.beginPath();
    ctx.arc(tp.sx, tp.sy, 10 * tp.sc * tr.alpha, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const g = project3D(ball.x, ball.y, 0, camX, zoom);
  const p = project3D(ball.x, ball.y, ball.z, camX, zoom);
  const r = 8.8 * p.sc;

  // Ground shadow shrinks as ball rises in height z
  const shadowScale = Math.max(0.4, 1 - ball.z / 160);
  ctx.fillStyle = 'rgba(0,0,0,0.36)';
  ctx.beginPath();
  ctx.ellipse(g.sx, g.sy + 2, r * 1.15 * shadowScale, r * 0.55 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Active Jurus glowing aura
  if (ball.activeJurus) {
    const aura = ctx.createRadialGradient(p.sx, p.sy, 2, p.sx, p.sy, r * 2.8);
    aura.addColorStop(0, ball.activeJurus.glow);
    aura.addColorStop(0.5, ball.activeJurus.color);
    aura.addColorStop(1, 'transparent');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r * 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Classic hexagonal soccer ball
  ctx.save();
  ctx.translate(p.sx, p.sy);
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.7, '#E5E7EB');
  grad.addColorStop(1, '#9CA3AF');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pentagon patches
  ctx.fillStyle = '#18181B';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
  ctx.arc(-r * 0.52, -r * 0.36, r * 0.2, 0, Math.PI * 2);
  ctx.arc(r * 0.52, r * 0.32, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function BolaKampungGame({
  onFinish,
  onScoreUpdate,
  sessionLength = 'medium',
  mpSession,
  sendMpAction,
  currentUserId,
}: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const matchDurationSec = effectiveLen === 'short' ? 90 : effectiveLen === 'long' ? 210 : 140;

  // Pre-match customization (skipped automatically in MP so both start instantly!)
  const [setupDone, setSetupDone] = useState(Boolean(mpSession));
  const [homeTeamIdx, setHomeTeamIdx] = useState(0);
  const [awayTeamIdx, setAwayTeamIdx] = useState(1);
  const [difficulty, setDifficulty] = useState<BolaDifficulty>('mudah');
  const [goalStyle, setGoalStyle] = useState<GoalStyleId>('sandal-swallow');
  const [weather, setWeather] = useState<WeatherId>('cerah');
  const [enableJedaLucu, setEnableJedaLucu] = useState(true);
  const [cameraMode, setCameraMode] = useState<'tv' | 'dinamis'>('tv');
  const [paused, setPaused] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>({
    homeGoals: 0,
    awayGoals: 0,
    minute: 0,
    energy: 35,
    stamina: 100,
    activePlayerName: KAMPUNG_TEAMS[0].roster[4].name,
    activePlayerNum: KAMPUNG_TEAMS[0].roster[4].num,
    jurusIdx: 0,
    chargePct: 0,
    goalBanner: null,
    jurusBanner: null,
    jedaLucu: null,
  });

  const homeTeam = KAMPUNG_TEAMS[homeTeamIdx];
  const awayTeam = KAMPUNG_TEAMS[awayTeamIdx];

  const mpRaw = mpSession?.state as
    | {
        homeUserId?: string;
        awayUserId?: string | null;
        guestInput?: { dx: number; dy: number; sprint: boolean; action: string | null; seq: number };
        snapshot?: {
          ball: { x: number; y: number; z: number; jurusId: string | null };
          players: { id: string; x: number; y: number; z: number; f: number; w: number }[];
          homeGoals: number;
          awayGoals: number;
          minute: number;
          homeCtrlId: string;
          awayCtrlId: string;
          goalBanner: HudSnapshot['goalBanner'];
          jurusBanner: HudSnapshot['jurusBanner'];
        } | null;
      }
    | undefined;

  const isMpGuest = Boolean(mpSession && mpRaw?.awayUserId && currentUserId === mpRaw.awayUserId);
  const isMpHost = Boolean(mpSession && !isMpGuest);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const joyVecRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const touchSprintRef = useRef(false);
  const pendingActionRef = useRef<string | null>(null);
  const chargingShotRef = useRef(false);
  const chargeValRef = useRef(0);
  const jedaResumeRef = useRef(false);
  const pausedRef = useRef(false);
  const cameraModeRef = useRef<'tv' | 'dinamis'>('tv');
  const guestInputRef = useRef<{ dx: number; dy: number; sprint: boolean; action: string | null; seq: number }>({
    dx: 0,
    dy: 0,
    sprint: false,
    action: null,
    seq: 0,
  });
  const lastGuestSeqProcessedRef = useRef(0);
  const remoteSnapshotRef = useRef(mpRaw?.snapshot ?? null);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    cameraModeRef.current = cameraMode;
  }, [cameraMode]);

  useEffect(() => {
    if (mpRaw?.guestInput) guestInputRef.current = mpRaw.guestInput;
    if (mpRaw?.snapshot) remoteSnapshotRef.current = mpRaw.snapshot;
  }, [mpRaw?.guestInput, mpRaw?.snapshot]);

  // Keyboard Controls
  useEffect(() => {
    if (!setupDone) return;
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      keysRef.current[k] = true;
      if (k === 'enter') chargingShotRef.current = true;
      if (k === 'j') pendingActionRef.current = 'pass';
      if (k === 'q') pendingActionRef.current = 'skill';
      if (k === ' ' || k === 'u' || k === 'k') pendingActionRef.current = 'jurus';
      if (k === 'e') pendingActionRef.current = 'switch';
      if (k === 'c') setCameraMode((m) => (m === 'tv' ? 'dinamis' : 'tv'));
      if (k === 'escape') setPaused((p) => !p);
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current[k] = false;
      if (k === 'enter' && chargingShotRef.current) {
        chargingShotRef.current = false;
        pendingActionRef.current = 'shoot';
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [setupDone]);

  // Guest input relay in 1v1 Multiplayer (~12Hz)
  useEffect(() => {
    if (!setupDone || !isMpGuest || !sendMpAction) return;
    let seq = 0;
    const iv = window.setInterval(() => {
      let dx = joyVecRef.current.dx;
      let dy = joyVecRef.current.dy;
      if (keysRef.current['arrowleft'] || keysRef.current['a']) dx -= 1;
      if (keysRef.current['arrowright'] || keysRef.current['d']) dx += 1;
      if (keysRef.current['arrowup'] || keysRef.current['w']) dy -= 1;
      if (keysRef.current['arrowdown'] || keysRef.current['s']) dy += 1;
      const len = Math.hypot(dx, dy);
      if (len > 1) {
        dx /= len;
        dy /= len;
      }
      const sprint = Boolean(keysRef.current['shift'] || touchSprintRef.current);
      const act = pendingActionRef.current;
      pendingActionRef.current = null;
      seq += 1;
      void sendMpAction('guest-input', { dx, dy, sprint, action: act, seq });
    }, 85);
    return () => window.clearInterval(iv);
  }, [setupDone, isMpGuest, sendMpAction]);

  // Master 60fps 3D Match Engine & Renderer
  useEffect(() => {
    if (!setupDone) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CW * dpr;
    canvas.height = CH * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const players = createTeamPlayers(homeTeam, awayTeam);
    const ball: SimBall = {
      x: 0,
      y: 0,
      z: 10,
      vx: 0,
      vy: 0,
      vz: 0,
      ownerId: null,
      lastTouchTeam: 0,
      lastTouchName: homeTeam.roster[4].name,
      activeJurus: null,
      jurusTimer: 0,
      trail: [],
    };
    const critters: Critter[] = [
      { kind: 'chicken', x: -160, y: -155, vx: 18, vy: 5, hop: 0, color: '#FFFDF9' },
      { kind: 'chicken', x: 210, y: 140, vx: -15, vy: -6, hop: 1.5, color: '#EA580C' },
      { kind: 'duck', x: 60, y: -175, vx: 12, vy: 7, hop: 3, color: '#FEF08A' },
    ];
    const raindrops = Array.from({ length: 65 }, () => ({
      x: Math.random() * CW,
      y: Math.random() * CH,
      len: 10 + Math.random() * 14,
    }));

    let homeCtrlId = 'h4';
    let awayCtrlId = 'a4';
    let homeGoals = 0;
    let awayGoals = 0;
    let energy = 40;
    let jurusIdx = Math.floor(Math.random() * JURUS_SPESIAL_LIST.length);
    let elapsedSec = 0;
    let goalFreezeTimer = 0;
    let slowMoTimer = 0;
    let shakeTimer = 0;
    let jurusBannerTimer = 0;
    let jedaTimer = 0;
    let jedaTriggered = false;
    let goalBanner: HudSnapshot['goalBanner'] = null;
    let jurusBanner: HudSnapshot['jurusBanner'] = null;
    let jedaLucu: HudSnapshot['jedaLucu'] = null;
    let camX = 0;
    let lastTs = performance.now();
    let hudTimer = 0;
    let mpSyncTimer = 0;
    let finished = false;
    let rafId = 0;

    const diffCfg = DIFFICULTY_META[difficulty];

    const triggerKick = (
      p: SimPlayer,
      powerNorm: number,
      targetAngle: number,
      jurus?: JurusSpec | null
    ) => {
      const spd = (340 + powerNorm * 270) * (jurus ? jurus.speedMul : 1);
      ball.ownerId = null;
      ball.vx = Math.cos(targetAngle) * spd;
      ball.vy = Math.sin(targetAngle) * spd;
      ball.vz = jurus ? jurus.loft * 36 : 75 + powerNorm * 95;
      ball.lastTouchTeam = p.team;
      ball.lastTouchName = p.name;
      p.kickAnim = 0.22;

      if (jurus) {
        ball.activeJurus = jurus;
        ball.jurusTimer = 1.4;
        slowMoTimer = 0.24;
        shakeTimer = 0.35;
        jurusBanner = { text: jurus.name.toUpperCase() + '!', emoji: jurus.emoji, color: jurus.color };
        jurusBannerTimer = 1.6;
        playSfx('win', 0.9);
      } else {
        ball.activeJurus = null;
        playSfx('drop', 0.85);
      }
    };

    const performPassOrSteal = (p: SimPlayer) => {
      if (ball.ownerId === p.id) {
        // Pass to best forward teammate!
        const mates = players.filter((m) => m.team === p.team && m.id !== p.id && m.role !== 'gk');
        let bestMate = mates[0];
        let bestScore = -Infinity;
        for (const m of mates) {
          const dx = m.x - p.x;
          const dy = m.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 20) continue;
          const forwardBonus = p.team === 0 ? dx * 0.4 : -dx * 0.4;
          const align = (dx * Math.cos(p.facing) + dy * Math.sin(p.facing)) / dist;
          const sc = align * 120 + forwardBonus - dist * 0.15;
          if (sc > bestScore) {
            bestScore = sc;
            bestMate = m;
          }
        }
        if (bestMate) {
          const ang = Math.atan2(bestMate.y - p.y, bestMate.x - p.x);
          triggerKick(p, 0.38, ang, null);
          if (p.team === 0) energy = Math.min(100, energy + 9);
          if (p.team === 0) homeCtrlId = bestMate.id;
          else awayCtrlId = bestMate.id;
        }
      } else {
        // Attempt steal/tackle!
        const d = Math.hypot(ball.x - p.x, ball.y - p.y);
        if (d < 44 && ball.z < 30) {
          const prevOwner = players.find((o) => o.id === ball.ownerId);
          if (prevOwner && prevOwner.team !== p.team && prevOwner.skillTimer <= 0) {
            prevOwner.stunTimer = 0.45;
            ball.ownerId = p.id;
            ball.lastTouchTeam = p.team;
            ball.lastTouchName = p.name;
            if (p.team === 0) energy = Math.min(100, energy + 12);
            playSfx('pop2', 0.8);
          } else if (!ball.ownerId) {
            ball.ownerId = p.id;
            playSfx('tick', 0.6);
          }
        } else {
          // Small lunge forward
          p.vx += Math.cos(p.facing) * 140;
          p.vy += Math.sin(p.facing) * 140;
          playSfx('tick', 0.45);
        }
      }
    };

    const frame = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      // ===== GUEST RENDER-ONLY MODE IN MULTIPLAYER =====
      if (isMpGuest) {
        const snap = remoteSnapshotRef.current;
        if (snap) {
          ball.x += (snap.ball.x - ball.x) * 0.35;
          ball.y += (snap.ball.y - ball.y) * 0.35;
          ball.z += (snap.ball.z - ball.z) * 0.35;
          ball.activeJurus = snap.ball.jurusId
            ? JURUS_SPESIAL_LIST.find((j) => j.id === snap.ball.jurusId) ?? null
            : null;
          for (const sp of snap.players) {
            const lp = players.find((p) => p.id === sp.id);
            if (lp) {
              lp.x += (sp.x - lp.x) * 0.35;
              lp.y += (sp.y - lp.y) * 0.35;
              lp.z = sp.z;
              lp.facing = sp.f;
              lp.walkPhase = sp.w;
            }
          }
          homeCtrlId = snap.homeCtrlId;
          awayCtrlId = snap.awayCtrlId;
          homeGoals = snap.homeGoals;
          awayGoals = snap.awayGoals;
          goalBanner = snap.goalBanner;
          jurusBanner = snap.jurusBanner;
          hudTimer += rawDt;
          if (hudTimer > 0.12) {
            hudTimer = 0;
            const me = players.find((p) => p.id === awayCtrlId) ?? players[9];
            setHud((prev) => ({
              ...prev,
              homeGoals,
              awayGoals,
              minute: snap.minute,
              activePlayerName: me.name,
              activePlayerNum: me.num,
              goalBanner,
              jurusBanner,
            }));
          }
        }
        camX += (Math.max(-240, Math.min(240, ball.x * 0.65)) - camX) * 0.1;
        const zoom = cameraModeRef.current === 'dinamis' ? 1.12 : 0.94;
        ctx.clearRect(0, 0, CW, CH);
        drawKampungScenery(ctx, camX, weather, now, Boolean(goalBanner));
        draw3DPitch(ctx, camX, zoom, weather);
        draw3DGoal(ctx, -1, goalStyle, camX, zoom);
        draw3DGoal(ctx, 1, goalStyle, camX, zoom);
        [...players].sort((a, b) => a.y - b.y).forEach((p) => {
          draw3DKampungPlayer(ctx, p, p.team === 0 ? homeTeam : awayTeam, p.id === awayCtrlId, p.id === homeCtrlId, camX, zoom);
        });
        draw3DBall(ctx, ball, camX, zoom);
        rafId = requestAnimationFrame(frame);
        return;
      }

      // ===== HOST / SOLO AUTHORITATIVE 60FPS SIMULATION =====
      if (!pausedRef.current && !finished) {
        if (jedaTimer > 0) {
          jedaTimer -= rawDt;
          if (jedaResumeRef.current || jedaTimer <= 0) {
            jedaTimer = 0;
            jedaLucu = null;
            jedaResumeRef.current = false;
          }
        } else {
          const dt = slowMoTimer > 0 ? rawDt * 0.35 : rawDt;
          if (slowMoTimer > 0) slowMoTimer = Math.max(0, slowMoTimer - rawDt);
          if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - rawDt);
          if (jurusBannerTimer > 0) {
            jurusBannerTimer -= rawDt;
            if (jurusBannerTimer <= 0) jurusBanner = null;
          }

          if (goalFreezeTimer > 0) {
            goalFreezeTimer -= rawDt;
            // SIUUU celebration jump for scoring team!
            for (const p of players) {
              if (p.team === ball.lastTouchTeam) {
                p.z = Math.abs(Math.sin(now * 0.015)) * 22;
              }
            }
            if (goalFreezeTimer <= 0) {
              goalBanner = null;
              resetPositionsForKickoff(players, ball);
            }
          } else {
            elapsedSec += rawDt;
            const matchMinute = Math.min(90, Math.floor((elapsedSec / matchDurationSec) * 90));

            // Trigger 1 Hilarious Jeda Lucu mid-match (Solo only, when enabled!)
            if (
              !mpSession &&
              enableJedaLucu &&
              !jedaTriggered &&
              matchMinute >= 34 &&
              Math.abs(ball.x) < 260
            ) {
              jedaTriggered = true;
              const ev = JEDA_LUCU_EVENTS[Math.floor(Math.random() * JEDA_LUCU_EVENTS.length)];
              const star = homeTeam.roster[3]?.name ?? 'Egy';
              jedaLucu = {
                title: ev.title,
                subtitle: ev.subtitle(star),
                emoji: ev.emoji,
                stall: ev.stall,
              };
              jedaTimer = 4.2;
              playSfx('pop', 0.85);
            }

            // Full Time Check!
            if (elapsedSec >= matchDurationSec) {
              finished = true;
              playSfx('win', 0.95);
              if (isMpHost && sendMpAction) {
                void sendMpAction('sync-match', { homeGoals, awayGoals, finish: true });
              } else {
                const won = homeGoals >= awayGoals;
                const finalScore = homeGoals * 120 + (homeGoals > awayGoals ? 150 : homeGoals === awayGoals ? 75 : 40);
                onFinish(
                  finalScore,
                  `Laga selesai! ${homeTeam.name} ${homeGoals} – ${awayGoals} ${awayTeam.name}.`,
                  won
                );
              }
            }

            // Passive energy trickle
            energy = Math.min(100, energy + dt * 2.6);

            // Shot power charging
            if (chargingShotRef.current) {
              chargeValRef.current = Math.min(1, chargeValRef.current + dt * 1.65);
            }

            // Resolve Local Player 1 (Home) Input
            let dx = joyVecRef.current.dx;
            let dy = joyVecRef.current.dy;
            if (keysRef.current['arrowleft'] || keysRef.current['a']) dx -= 1;
            if (keysRef.current['arrowright'] || keysRef.current['d']) dx += 1;
            if (keysRef.current['arrowup'] || keysRef.current['w']) dy -= 1;
            if (keysRef.current['arrowdown'] || keysRef.current['s']) dy += 1;
            const dLen = Math.hypot(dx, dy);
            if (dLen > 1) {
              dx /= dLen;
              dy /= dLen;
            }
            const sprinting = Boolean(keysRef.current['shift'] || touchSprintRef.current);

            const activeHome = players.find((p) => p.id === homeCtrlId) ?? players[4];

            // Handle discrete actions for Player 1
            const act = pendingActionRef.current;
            pendingActionRef.current = null;
            if (act === 'switch') {
              const cands = players.filter((p) => p.team === 0 && p.role !== 'gk' && p.id !== homeCtrlId);
              cands.sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
              if (cands[0]) homeCtrlId = cands[0].id;
              playSfx('tick', 0.5);
            } else if (act === 'pass') {
              performPassOrSteal(activeHome);
            } else if (act === 'skill' && activeHome.stamina >= 15) {
              activeHome.skillTimer = 0.45;
              activeHome.stamina = Math.max(0, activeHome.stamina - 16);
              activeHome.vx += Math.cos(activeHome.facing) * 210;
              activeHome.vy += Math.sin(activeHome.facing) * 210;
              playSfx('pop', 0.8);
            } else if (act === 'shoot') {
              const pwr = Math.max(0.35, chargeValRef.current || 0.72);
              chargeValRef.current = 0;
              if (ball.ownerId === activeHome.id || Math.hypot(ball.x - activeHome.x, ball.y - activeHome.y) < 34) {
                const aimY = dy * 65;
                const ang = Math.atan2(aimY - activeHome.y, PITCH_HALF_W - activeHome.x);
                triggerKick(activeHome, pwr, ang, null);
                energy = Math.min(100, energy + 14);
              }
            } else if (act === 'jurus') {
              const spec = JURUS_SPESIAL_LIST[jurusIdx];
              if (
                energy >= spec.cost &&
                (ball.ownerId === activeHome.id || Math.hypot(ball.x - activeHome.x, ball.y - activeHome.y) < 40)
              ) {
                energy = Math.max(0, energy - spec.cost);
                const aimY = dy * 55;
                const ang = Math.atan2(aimY - activeHome.y, PITCH_HALF_W - activeHome.x);
                triggerKick(activeHome, 0.95, ang, spec);
                jurusIdx = (jurusIdx + 1) % JURUS_SPESIAL_LIST.length;
              } else {
                playTone(210, 0.1, 'sawtooth', 0.08);
              }
            }

            // Handle MP Guest (Away Team) Input if 2P MP!
            const hasMpGuest = Boolean(mpSession && mpRaw?.awayUserId);
            const activeAway = players.find((p) => p.id === awayCtrlId) ?? players[9];
            if (hasMpGuest) {
              const gi = guestInputRef.current;
              if (gi.seq > lastGuestSeqProcessedRef.current) {
                lastGuestSeqProcessedRef.current = gi.seq;
                if (gi.action === 'pass') performPassOrSteal(activeAway);
                else if (gi.action === 'skill') {
                  activeAway.skillTimer = 0.45;
                  activeAway.vx += Math.cos(activeAway.facing) * 190;
                } else if (gi.action === 'shoot' || gi.action === 'jurus') {
                  if (ball.ownerId === activeAway.id || Math.hypot(ball.x - activeAway.x, ball.y - activeAway.y) < 36) {
                    const ang = Math.atan2(gi.dy * 60 - activeAway.y, -PITCH_HALF_W - activeAway.x);
                    const spec = gi.action === 'jurus' ? JURUS_SPESIAL_LIST[(jurusIdx + 2) % JURUS_SPESIAL_LIST.length] : null;
                    triggerKick(activeAway, 0.82, ang, spec);
                  }
                } else if (gi.action === 'switch') {
                  const cands = players.filter((p) => p.team === 1 && p.role !== 'gk' && p.id !== awayCtrlId);
                  cands.sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
                  if (cands[0]) awayCtrlId = cands[0].id;
                }
              }
            }

            // Slippery rain physics!
            const grip = weather === 'hujan' ? 4.2 : 11.5;

            // Auto-switch to nearest home player if ball is loose and far away
            if (!ball.ownerId && Math.hypot(activeHome.x - ball.x, activeHome.y - ball.y) > 175) {
              const nearest = players
                .filter((p) => p.team === 0 && p.role !== 'gk')
                .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))[0];
              if (nearest && Math.hypot(nearest.x - ball.x, nearest.y - ball.y) + 45 < Math.hypot(activeHome.x - ball.x, activeHome.y - ball.y)) {
                homeCtrlId = nearest.id;
              }
            }

            // Update all 10 Players (Controlled + Teammate AI + Opponent AI + Goalkeepers)
            for (const p of players) {
              if (p.skillTimer > 0) p.skillTimer = Math.max(0, p.skillTimer - dt);
              if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
              if (p.kickAnim > 0) p.kickAnim = Math.max(0, p.kickAnim - dt);
              if (p.z > 0 || p.vz > 0) {
                p.z += p.vz * dt;
                p.vz -= 620 * dt;
                if (p.z < 0) {
                  p.z = 0;
                  p.vz = 0;
                }
              }

              let tvx = 0;
              let tvy = 0;
              const isMine = p.id === homeCtrlId;
              const isGuest = hasMpGuest && p.id === awayCtrlId;

              if (p.stunTimer > 0) {
                tvx = 0;
                tvy = 0;
              } else if (isMine) {
                const boost = sprinting && p.stamina > 4 ? 1.42 : 1;
                const baseSpd = 185 * boost;
                tvx = dx * baseSpd;
                tvy = dy * baseSpd;
                if (sprinting && (dx !== 0 || dy !== 0)) p.stamina = Math.max(0, p.stamina - dt * 28);
                else p.stamina = Math.min(100, p.stamina + dt * 16);
              } else if (isGuest) {
                const gi = guestInputRef.current;
                const baseSpd = 185 * (gi.sprint ? 1.38 : 1);
                tvx = gi.dx * baseSpd;
                tvy = gi.dy * baseSpd;
              } else if (p.role === 'gk') {
                // Goalkeeper tracks ball Y along goal line!
                const goalX = p.team === 0 ? -PITCH_HALF_W + 26 : PITCH_HALF_W - 26;
                const targetY = Math.max(-GOAL_HALF_H + 10, Math.min(GOAL_HALF_H - 10, ball.y * 0.85));
                tvx = (goalX - p.x) * 4;
                tvy = (targetY - p.y) * (3.6 * diffCfg.aiReaction);
                // If goalkeeper holds ball, clear it upfield quickly!
                if (ball.ownerId === p.id) {
                  const dir = p.team === 0 ? 0 : Math.PI;
                  triggerKick(p, 0.72, dir + (Math.random() - 0.5) * 0.5, null);
                }
              } else {
                // Smart Field AI (Teammates support attack; Opponents chase/shoot!)
                const teamFactor = p.team === 1 ? diffCfg.aiSpeed : 0.92;
                const closestMate = players
                  .filter((m) => m.team === p.team && m.role !== 'gk')
                  .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))[0];

                if (ball.ownerId === p.id) {
                  // AI has the ball -> dribble toward opponent goal and shoot in range!
                  const targetGoalX = p.team === 0 ? PITCH_HALF_W : -PITCH_HALF_W;
                  const ang = Math.atan2(-p.y * 0.25, targetGoalX - p.x);
                  tvx = Math.cos(ang) * 162 * teamFactor;
                  tvy = Math.sin(ang) * 162 * teamFactor;
                  const distGoal = Math.hypot(targetGoalX - p.x, p.y);
                  if (distGoal < 245 && Math.random() < dt * (2.2 * diffCfg.aiReaction)) {
                    const shotAng = Math.atan2((Math.random() - 0.5) * 84 - p.y, targetGoalX - p.x);
                    const aiJurus =
                      p.team === 1 && difficulty === 'wni' && Math.random() < 0.25
                        ? JURUS_SPESIAL_LIST[Math.floor(Math.random() * JURUS_SPESIAL_LIST.length)]
                        : null;
                    triggerKick(p, 0.75, shotAng, aiJurus);
                  }
                } else if (closestMate?.id === p.id && (p.team === 1 || !ball.ownerId)) {
                  // Chase the ball
                  const ang = Math.atan2(ball.y - p.y, ball.x - p.x);
                  tvx = Math.cos(ang) * 165 * teamFactor;
                  tvy = Math.sin(ang) * 165 * teamFactor;
                  // AI Steal attempt when close to opponent ball carrier
                  if (
                    ball.ownerId &&
                    Math.hypot(ball.x - p.x, ball.y - p.y) < 28 &&
                    Math.random() < dt * (2.6 * diffCfg.aiReaction)
                  ) {
                    performPassOrSteal(p);
                  }
                } else {
                  // Hold dynamic tactical formation relative to ball X
                  const shiftX = ball.x * 0.38;
                  const tx = Math.max(-PITCH_HALF_W + 70, Math.min(PITCH_HALF_W - 70, p.homeX + shiftX));
                  const ty = p.homeY + ball.y * 0.22;
                  const dist = Math.hypot(tx - p.x, ty - p.y);
                  if (dist > 14) {
                    const ang = Math.atan2(ty - p.y, tx - p.x);
                    tvx = Math.cos(ang) * 130 * teamFactor;
                    tvy = Math.sin(ang) * 130 * teamFactor;
                  }
                }
              }

              p.vx += (tvx - p.vx) * Math.min(1, grip * dt);
              p.vy += (tvy - p.vy) * Math.min(1, grip * dt);
              p.x = Math.max(-PITCH_HALF_W + 14, Math.min(PITCH_HALF_W - 14, p.x + p.vx * dt));
              p.y = Math.max(-PITCH_HALF_H + 12, Math.min(PITCH_HALF_H - 12, p.y + p.vy * dt));

              const spd = Math.hypot(p.vx, p.vy);
              if (spd > 15) {
                p.facing = Math.atan2(p.vy, p.vx);
                p.walkPhase += spd * dt * 0.085;
              }
            }

            // Update Ball Physics + Dribble Lock + Jurus Curve + Goal Detection
            if (ball.ownerId) {
              const owner = players.find((p) => p.id === ball.ownerId);
              if (owner) {
                ball.x = owner.x + Math.cos(owner.facing) * 17;
                ball.y = owner.y + Math.sin(owner.facing) * 14;
                ball.z = 0;
                ball.vx = owner.vx;
                ball.vy = owner.vy;
                ball.vz = 0;
              } else {
                ball.ownerId = null;
              }
            } else {
              // Apply Jurus lateral curve & meteor drop!
              if (ball.activeJurus && ball.jurusTimer > 0) {
                ball.jurusTimer -= dt;
                if (ball.activeJurus.curve !== 0) {
                  ball.vy += ball.activeJurus.curve * 420 * dt;
                }
                if (ball.activeJurus.id === 'meteor' && ball.jurusTimer < 0.7) {
                  ball.vz -= 520 * dt;
                }
                ball.trail.push({
                  x: ball.x,
                  y: ball.y,
                  z: ball.z,
                  color: ball.activeJurus.color,
                  alpha: 1,
                });
                if (ball.trail.length > 18) ball.trail.shift();
              } else {
                ball.activeJurus = null;
              }

              ball.x += ball.vx * dt;
              ball.y += ball.vy * dt;
              ball.z += ball.vz * dt;
              if (ball.z > 0 || ball.vz > 0) {
                ball.vz -= 460 * dt;
                if (ball.z <= 0) {
                  ball.z = 0;
                  ball.vz = Math.abs(ball.vz) > 65 ? -ball.vz * 0.52 : 0;
                }
              }

              const drag = ball.z > 2 ? 0.992 : 0.974;
              ball.vx *= Math.pow(drag, dt * 60);
              ball.vy *= Math.pow(drag, dt * 60);

              // Touchline bounce (arcade kampung flow — no boring throw-ins!)
              if (ball.y < -PITCH_HALF_H + 8) {
                ball.y = -PITCH_HALF_H + 8;
                ball.vy = Math.abs(ball.vy) * 0.72;
              } else if (ball.y > PITCH_HALF_H - 8) {
                ball.y = PITCH_HALF_H - 8;
                ball.vy = -Math.abs(ball.vy) * 0.72;
              }

              // Goal Line Check!
              const inGoalMouth = Math.abs(ball.y) < GOAL_HALF_H - 4 && ball.z < GOAL_HEIGHT + 16;
              if (ball.x > PITCH_HALF_W + 6) {
                if (inGoalMouth) {
                  homeGoals += 1;
                  energy = Math.min(100, energy + 25);
                  onScoreUpdate?.(homeGoals * 120);
                  goalBanner = {
                    scorer: ball.lastTouchName.toUpperCase(),
                    teamName: homeTeam.name,
                    minute: Math.max(1, matchMinute),
                  };
                  goalFreezeTimer = 2.4;
                  shakeTimer = 0.4;
                  playSfx('win', 0.95);
                } else {
                  ball.x = PITCH_HALF_W - 6;
                  ball.vx = -Math.abs(ball.vx) * 0.65;
                }
              } else if (ball.x < -PITCH_HALF_W - 6) {
                if (inGoalMouth) {
                  awayGoals += 1;
                  goalBanner = {
                    scorer: ball.lastTouchName.toUpperCase(),
                    teamName: awayTeam.name,
                    minute: Math.max(1, matchMinute),
                  };
                  goalFreezeTimer = 2.4;
                  shakeTimer = 0.4;
                  playSfx('wrong', 0.85);
                } else {
                  ball.x = -PITCH_HALF_W + 6;
                  ball.vx = Math.abs(ball.vx) * 0.65;
                }
              }

              // Pickup / Interception / Goalkeeper Tangan Petir!
              if (goalFreezeTimer <= 0 && ball.z < 28) {
                for (const p of players) {
                  if (p.kickAnim > 0 || p.stunTimer > 0) continue;
                  const dist = Math.hypot(p.x - ball.x, p.y - ball.y);
                  const pickupR = p.role === 'gk' ? 28 : 20;
                  if (dist < pickupR) {
                    // Ghost shot phases through outfield defenders!
                    if (ball.activeJurus?.ghost && p.role !== 'gk' && p.team !== ball.lastTouchTeam) {
                      continue;
                    }
                    // High-power Jurus knocks non-GK defender back!
                    if (ball.activeJurus && p.role !== 'gk' && p.team !== ball.lastTouchTeam && Math.hypot(ball.vx, ball.vy) > 360) {
                      p.stunTimer = 0.65;
                      p.vx = ball.vx * 0.35;
                      p.vy = ball.vy * 0.35;
                      continue;
                    }
                    // GK "Tangan Petir" deflection chance on Jurus!
                    if (p.role === 'gk' && ball.activeJurus && p.team !== ball.lastTouchTeam && Math.random() < 0.28) {
                      ball.vx = -ball.vx * 0.65;
                      ball.vy = (Math.random() - 0.5) * 240;
                      ball.activeJurus = null;
                      jurusBanner = { text: 'TANGAN PETIR KIPER!', emoji: '🧤⚡', color: '#38BDF8' };
                      jurusBannerTimer = 1.4;
                      playSfx('glass', 0.9);
                      break;
                    }
                    ball.ownerId = p.id;
                    ball.activeJurus = null;
                    ball.lastTouchTeam = p.team;
                    ball.lastTouchName = p.name;
                    if (p.team === 0 && p.role !== 'gk') homeCtrlId = p.id;
                    if (p.team === 1 && p.role !== 'gk' && hasMpGuest) awayCtrlId = p.id;
                    break;
                  }
                }
              }
            }

            // Fade ball trail
            for (const tr of ball.trail) tr.alpha -= rawDt * 2.4;
            ball.trail = ball.trail.filter((tr) => tr.alpha > 0.05);

            // Update wandering Kampung Chickens & Ducks!
            for (const cr of critters) {
              cr.x += cr.vx * dt;
              cr.y += cr.vy * dt;
              cr.hop += dt * 9;
              if (Math.hypot(cr.x - ball.x, cr.y - ball.y) < 65) {
                const awayAng = Math.atan2(cr.y - ball.y, cr.x - ball.x);
                cr.vx = Math.cos(awayAng) * 75;
                cr.vy = Math.sin(awayAng) * 75;
              } else {
                cr.vx *= 0.99;
                cr.vy *= 0.99;
                if (Math.hypot(cr.vx, cr.vy) < 12) {
                  const ang = Math.random() * Math.PI * 2;
                  cr.vx = Math.cos(ang) * 20;
                  cr.vy = Math.sin(ang) * 14;
                }
              }
              if (cr.x < -PITCH_HALF_W + 30 || cr.x > PITCH_HALF_W - 30) cr.vx = -cr.vx;
              if (cr.y < -PITCH_HALF_H + 20 || cr.y > PITCH_HALF_H - 20) cr.vy = -cr.vy;
            }
          }
        }
      }

      // Smooth 3D Broadcast Camera tracking ball
      const targetCamX = Math.max(-240, Math.min(240, ball.x * 0.68));
      camX += (targetCamX - camX) * 0.09;
      const zoom = cameraModeRef.current === 'dinamis' ? 1.12 : 0.94;

      // ===== RENDER 3D BROADCAST SCENE =====
      ctx.save();
      if (shakeTimer > 0) {
        ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 8);
      }
      ctx.clearRect(0, 0, CW, CH);
      drawKampungScenery(ctx, camX, weather, now, Boolean(goalBanner));
      draw3DPitch(ctx, camX, zoom, weather);
      draw3DGoal(ctx, -1, goalStyle, camX, zoom);
      draw3DGoal(ctx, 1, goalStyle, camX, zoom);

      // Draw Chickens & Ducks on Pitch
      for (const cr of critters) {
        const cp = project3D(cr.x, cr.y, Math.abs(Math.sin(cr.hop)) * 4, camX, zoom);
        ctx.font = `${Math.round(16 * cp.sc)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(cr.kind === 'chicken' ? '🐔' : '🦆', cp.sx, cp.sy);
      }

      // Draw all 10 Players back-to-front by Y depth
      const sortedPlayers = [...players].sort((a, b) => a.y - b.y);
      for (const p of sortedPlayers) {
        draw3DKampungPlayer(
          ctx,
          p,
          p.team === 0 ? homeTeam : awayTeam,
          p.id === homeCtrlId,
          Boolean(mpSession && mpRaw?.awayUserId && p.id === awayCtrlId),
          camX,
          zoom
        );
      }

      // Draw Soccer Ball + Jurus Trails
      draw3DBall(ctx, ball, camX, zoom);

      // Weather Rain Streaks Overlay
      if (weather === 'hujan') {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
        ctx.lineWidth = 1.4;
        for (const r of raindrops) {
          r.x -= 4;
          r.y += 14;
          if (r.y > CH) {
            r.y = -10;
            r.x = Math.random() * CW;
          }
          if (r.x < 0) r.x = CW;
          ctx.beginPath();
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x - 4, r.y + r.len);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Update React HUD at ~10Hz (zero per-frame React lag!)
      hudTimer += rawDt;
      if (hudTimer >= 0.1) {
        hudTimer = 0;
        const ctrl = players.find((p) => p.id === homeCtrlId) ?? players[4];
        setHud({
          homeGoals,
          awayGoals,
          minute: Math.min(90, Math.floor((elapsedSec / matchDurationSec) * 90)),
          energy: Math.round(energy),
          stamina: Math.round(ctrl.stamina),
          activePlayerName: ctrl.name,
          activePlayerNum: ctrl.num,
          jurusIdx,
          chargePct: Math.round(chargeValRef.current * 100),
          goalBanner,
          jurusBanner,
          jedaLucu,
        });
      }

      // Host Multiplayer State Broadcast (~8Hz)
      if (isMpHost && sendMpAction && !finished) {
        mpSyncTimer += rawDt;
        if (mpSyncTimer >= 0.13) {
          mpSyncTimer = 0;
          void sendMpAction('sync-match', {
            homeGoals,
            awayGoals,
            snapshot: {
              ball: {
                x: Math.round(ball.x),
                y: Math.round(ball.y),
                z: Math.round(ball.z),
                jurusId: ball.activeJurus?.id ?? null,
              },
              players: players.map((p) => ({
                id: p.id,
                x: Math.round(p.x),
                y: Math.round(p.y),
                z: Math.round(p.z),
                f: Number(p.facing.toFixed(2)),
                w: Number(p.walkPhase.toFixed(1)),
              })),
              homeGoals,
              awayGoals,
              minute: Math.min(90, Math.floor((elapsedSec / matchDurationSec) * 90)),
              homeCtrlId,
              awayCtrlId,
              goalBanner,
              jurusBanner,
            },
          });
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [
    setupDone,
    homeTeam,
    awayTeam,
    difficulty,
    goalStyle,
    weather,
    enableJedaLucu,
    matchDurationSec,
    mpSession,
    isMpGuest,
    isMpHost,
    sendMpAction,
    mpRaw?.awayUserId,
    onFinish,
    onScoreUpdate,
  ]);

  // ===== PRE-MATCH KAMPUNG SETUP SCREEN (Faithful to Main Bola Kampung!) =====
  if (!setupDone) {
    return (
      <div className="space-y-4">
        {/* Retro Festive Kampung Banner */}
        <div className="rounded-3xl bg-gradient-to-br from-[#1C5E3A] via-[#154A2D] to-[#0E331F] border-2 border-[#FFC107] p-5 text-center space-y-2 shadow-lg">
          <div className="inline-block -rotate-2 rounded-md bg-[#C81E2B] border border-[#FFC107] px-3.5 py-1 text-[10px] font-black tracking-widest text-[#FFF7E8] uppercase">
            Dari Kampung Mengguncang Dunia!
          </div>
          <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-[#FAF0D7] drop-shadow">
            MAIN BOLA <span className="text-[#FFC107]">KAMPUNG</span>
          </h3>
          <p className="text-xs font-semibold text-[#FAF0D7]/80">
            Aturan kampung: tidak ada offside · 5 lawan 5 · 8 Jurus Spesial · Ayam &amp; Bebek di lapangan!
          </p>
        </div>

        {/* Team Picker */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { label: 'Tuan Rumah (Kamu)', idx: homeTeamIdx, setter: setHomeTeamIdx, other: awayTeamIdx },
            { label: 'Tim Lawan (AI)', idx: awayTeamIdx, setter: setAwayTeamIdx, other: homeTeamIdx },
          ].map((slot) => {
            const t = KAMPUNG_TEAMS[slot.idx];
            return (
              <div key={slot.label} className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/12 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-extrabold text-[#6A6357]">
                  <span>{slot.label}</span>
                  <span className="text-[#C81E2B]">OVR {t.rating}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      style={{ backgroundColor: t.primary, borderColor: t.secondary }}
                      className="h-9 w-9 rounded-xl border-2 flex items-center justify-center text-xs font-black text-white shadow-sm"
                    >
                      {t.shortName.slice(0, 2)}
                    </span>
                    <div>
                      <div className="text-sm font-extrabold text-[#24231F]">{t.name}</div>
                      <div className="text-[10px] font-semibold text-[#6A6357]">
                        {t.roster.map((r) => r.name).join(' · ')}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('pop', 0.65);
                      let nxt = (slot.idx + 1) % KAMPUNG_TEAMS.length;
                      if (nxt === slot.other) nxt = (nxt + 1) % KAMPUNG_TEAMS.length;
                      slot.setter(nxt);
                    }}
                    className="rounded-full bg-white border border-[#24231F]/15 px-2.5 py-1 text-[11px] font-bold hover:bg-[#FDF4DC]"
                  >
                    Ganti
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Difficulty, Goal Style & Weather Pickers */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/12 p-3 space-y-2">
            <span className="text-[11px] font-extrabold uppercase text-[#264A3D]">Tingkat Lawan</span>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(DIFFICULTY_META) as BolaDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`rounded-xl py-1.5 text-[11px] font-extrabold border ${
                    difficulty === d
                      ? 'bg-[#C81E2B] text-white border-[#C81E2B]'
                      : 'bg-white text-[#24231F] border-[#24231F]/12'
                  }`}
                >
                  {DIFFICULTY_META[d].label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/12 p-3 space-y-2">
            <span className="text-[11px] font-extrabold uppercase text-[#264A3D]">Gaya Gawang</span>
            <div className="flex flex-col gap-1.5">
              {(Object.keys(GOAL_STYLE_META) as GoalStyleId[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGoalStyle(g)}
                  className={`rounded-xl py-1.5 px-2.5 text-[11px] font-extrabold border text-left ${
                    goalStyle === g
                      ? 'bg-[#264A3D] text-white border-[#264A3D]'
                      : 'bg-white text-[#24231F] border-[#24231F]/12'
                  }`}
                >
                  {GOAL_STYLE_META[g]} {g === 'sandal-swallow' ? '🩴' : g === 'tiang-bambu' ? '🎋' : '🥅'}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/12 p-3 space-y-2">
            <span className="text-[11px] font-extrabold uppercase text-[#264A3D]">Cuaca &amp; Jeda Lucu</span>
            <div className="grid grid-cols-3 gap-1">
              {(Object.keys(WEATHER_META) as WeatherId[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWeather(w)}
                  className={`rounded-xl py-1.5 text-[10.5px] font-extrabold border ${
                    weather === w
                      ? 'bg-[#F0B400] text-[#18181B] border-[#B47B00]'
                      : 'bg-white text-[#24231F] border-[#24231F]/12'
                  }`}
                >
                  {WEATHER_META[w].icon} {WEATHER_META[w].label.split(' ')[0]}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 pt-1 text-[11px] font-bold text-[#24231F] cursor-pointer">
              <input
                type="checkbox"
                checked={enableJedaLucu}
                onChange={(e) => setEnableJedaLucu(e.target.checked)}
                className="accent-[#C81E2B]"
              />
              Jeda lucu (Es Teh Solo &amp; Ayam)
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              const a = Math.floor(Math.random() * KAMPUNG_TEAMS.length);
              let b = Math.floor(Math.random() * KAMPUNG_TEAMS.length);
              if (b === a) b = (a + 1) % KAMPUNG_TEAMS.length;
              setHomeTeamIdx(a);
              setAwayTeamIdx(b);
              playSfx('pop', 0.7);
            }}
            className="temu-btn-secondary rounded-full px-4 py-2.5 text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <Shuffle className="h-3.5 w-3.5" /> Acak Tim
          </button>
          <button
            type="button"
            onClick={() => {
              playSfx('win', 0.85);
              setSetupDone(true);
            }}
            className="rounded-full bg-gradient-to-b from-[#FFD24C] to-[#E5A300] text-[#18181B] border-2 border-[#9A6B00] px-8 py-3 text-sm font-black shadow-[0_5px_0_#8C5D00,0_14px_26px_-8px_rgba(229,163,0,0.65)] hover:-translate-y-0.5 active:translate-y-1 transition inline-flex items-center gap-2"
          >
            <Play className="h-4 w-4 fill-current" /> MULAI LAGA!
          </button>
        </div>
      </div>
    );
  }

  // ===== ACTIVE MATCH UI + 3D BROADCAST CANVAS + MOBILE & DESKTOP CONTROLS =====
  const currentJurus = JURUS_SPESIAL_LIST[hud.jurusIdx];
  const jurusReady = hud.energy >= currentJurus.cost;

  const handleJoystickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;
    let dx = (e.clientX - cx) / maxR;
    let dy = (e.clientY - cy) / maxR;
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }
    joyVecRef.current = { dx, dy };
  };

  return (
    <div className="space-y-3 select-none">
      {/* 3D Broadcast Stadium Viewport with Authentic Kampung HUD Overlays */}
      <div className="relative rounded-[1.6rem] overflow-hidden border-[3px] border-[#D9B272] shadow-[0_10px_0_#1A2E20,0_24px_46px_-14px_rgba(16,32,20,0.65)] bg-[#143D24]">
        <canvas ref={canvasRef} className="w-full aspect-[960/520] block touch-none" />

        {/* TOP-LEFT: Authentic Cream Scoreboard Bar + Weather Pill */}
        <div className="absolute top-2 left-2 sm:top-3 sm:left-3 flex flex-col items-start gap-1 pointer-events-none">
          <div className="flex items-center rounded-xl bg-[#FAF0D7]/95 border border-[#24231F]/25 shadow-md overflow-hidden text-[10px] sm:text-xs font-black text-[#24231F]">
            <span className="px-2 sm:px-2.5 py-1 uppercase truncate max-w-[85px] sm:max-w-none">
              {homeTeam.shortName}
            </span>
            <span className="bg-[#1C5E3A] text-white px-2 py-1 min-w-[24px] text-center">{hud.homeGoals}</span>
            <span className="bg-[#C81E2B] text-white px-2 py-1 min-w-[24px] text-center">{hud.awayGoals}</span>
            <span className="px-2 sm:px-2.5 py-1 uppercase truncate max-w-[85px] sm:max-w-none">
              {awayTeam.shortName}
            </span>
            <span className="bg-[#24231F] text-[#FFC107] px-2 py-1">{hud.minute}&apos;</span>
          </div>
          <span className="rounded-lg bg-[#24231F]/80 text-[#FAF0D7] px-2 py-0.5 text-[9.5px] font-bold">
            {WEATHER_META[weather].icon} {WEATHER_META[weather].label} · {GOAL_STYLE_META[goalStyle]}
          </span>
        </div>

        {/* TOP-RIGHT: Camera Switch (C) & Pause (Esc) */}
        <div className="absolute top-2 right-2 sm:top-3 sm:right-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              playSfx('tick', 0.45);
              setCameraMode((m) => (m === 'tv' ? 'dinamis' : 'tv'));
            }}
            title="Ganti Kamera (C)"
            className="rounded-xl bg-[#FAF0D7]/95 hover:bg-[#FFC107] border border-[#24231F]/25 px-2.5 py-1.5 text-[10px] sm:text-xs font-extrabold text-[#24231F] shadow inline-flex items-center gap-1"
          >
            <Camera className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{cameraMode === 'tv' ? 'Siaran TV' : 'Dinamis'}</span>
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            title="Jeda (Esc)"
            className="rounded-xl bg-[#FAF0D7]/95 hover:bg-[#FFC107] border border-[#24231F]/25 p-1.5 text-[#24231F] shadow"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* BOTTOM-LEFT: Active Player Energy & Stamina Card (Desktop Overlay) */}
        <div className="hidden sm:flex absolute bottom-3 left-3 flex-col gap-1 rounded-xl bg-[#FAF0D7]/94 border border-[#24231F]/25 px-3 py-2 shadow-md min-w-[165px] pointer-events-none">
          <div className="flex items-center justify-between text-[11px] font-black text-[#24231F]">
            <span>
              {hud.activePlayerNum} {hud.activePlayerName}
            </span>
            {hud.chargePct > 0 && <span className="text-[#C81E2B]">Power {hud.chargePct}%</span>}
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-extrabold text-[#B45309] w-11">Energi</span>
              <div className="flex-1 h-2 rounded-full bg-[#24231F]/15 overflow-hidden">
                <div
                  style={{ width: `${hud.energy}%` }}
                  className="h-full bg-gradient-to-r from-[#F59E0B] to-[#EA580C] transition-all"
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-extrabold text-[#15803D] w-11">Stamina</span>
              <div className="flex-1 h-2 rounded-full bg-[#24231F]/15 overflow-hidden">
                <div
                  style={{ width: `${hud.stamina}%` }}
                  className="h-full bg-gradient-to-r from-[#22C55E] to-[#15803D] transition-all"
                />
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM-RIGHT: Dynamic Jurus Spesial Badge (Desktop Overlay) */}
        <button
          type="button"
          onClick={() => {
            pendingActionRef.current = 'jurus';
          }}
          className={`hidden sm:inline-flex absolute bottom-3 right-3 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black border-2 transition shadow-lg ${
            jurusReady
              ? 'bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] text-white border-[#FEF08A] animate-pulse cursor-pointer'
              : 'bg-[#24231F]/80 text-white/75 border-white/25 cursor-default'
          }`}
        >
          <span>{currentJurus.emoji}</span>
          <span>
            {currentJurus.name} · U · {currentJurus.cost}%
          </span>
        </button>

        {/* JURUS SPESIAL ANNOUNCEMENT BANNER */}
        {hud.jurusBanner && (
          <div className="pointer-events-none absolute inset-x-0 top-14 flex justify-center">
            <div
              style={{ borderColor: hud.jurusBanner.color }}
              className="rounded-2xl bg-[#18181B]/90 border-2 px-5 py-2 text-center shadow-2xl animate-bounce"
            >
              <span className="text-base sm:text-xl font-black tracking-wide text-[#FFC107]">
                {hud.jurusBanner.emoji} {hud.jurusBanner.text}
              </span>
            </div>
          </div>
        )}

        {/* GIANT TILTED GOLD "GOL!" CELEBRATION OVERLAY */}
        {hud.goalBanner && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/25">
            <div className="-rotate-6 rounded-2xl bg-gradient-to-b from-[#FFE066] to-[#F59E0B] border-4 border-[#18181B] px-7 py-2 shadow-2xl">
              <span className="text-4xl sm:text-6xl font-black tracking-tight text-[#18181B]">GOL!</span>
            </div>
            <div className="mt-2 text-2xl sm:text-4xl font-black text-white drop-shadow-[0_4px_6px_rgba(0,0,0,0.85)]">
              {hud.goalBanner.scorer}
            </div>
            <span className="mt-1 rounded-full bg-[#18181B]/90 border border-[#FFC107] px-4 py-1 text-xs font-extrabold text-[#FFC107]">
              {hud.goalBanner.teamName} · menit {hud.goalBanner.minute}&apos; · SIUUU!
            </span>
          </div>
        )}

        {/* HILARIOUS KAMPUNG "JEDA LUCU" CARD */}
        {hud.jedaLucu && (
          <div
            onClick={() => {
              jedaResumeRef.current = true;
            }}
            className="absolute inset-0 z-20 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
          >
            <div className="max-w-sm w-full rounded-3xl bg-[#FAF0D7] border-[3px] border-[#C81E2B] p-5 text-center space-y-2.5 shadow-2xl">
              <div className="text-4xl">{hud.jedaLucu.emoji}</div>
              <span className="inline-block rounded-full bg-[#C81E2B] text-white px-3 py-0.5 text-[10px] font-black uppercase">
                {hud.jedaLucu.stall}
              </span>
              <h4 className="text-xl font-black text-[#24231F]">{hud.jedaLucu.title}</h4>
              <p className="text-xs font-bold text-[#6A6357]">{hud.jedaLucu.subtitle}</p>
              <span className="inline-block pt-1 text-[11px] font-black text-[#1C5E3A] underline">
                Klik di mana saja untuk lanjut main →
              </span>
            </div>
          </div>
        )}

        {/* PAUSE OVERLAY */}
        {paused && (
          <div className="absolute inset-0 z-20 bg-black/55 backdrop-blur-xs flex items-center justify-center">
            <button
              type="button"
              onClick={() => setPaused(false)}
              className="temu-btn-primary rounded-full px-7 py-3 text-sm font-black inline-flex items-center gap-2"
            >
              <Play className="h-4 w-4 fill-current" /> Lanjutkan Laga
            </button>
          </div>
        )}
      </div>

      {/* MOBILE & TOUCH GAMEPAD CONTROLS + DESKTOP SHORTCUT BAR */}
      <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/12 p-3 sm:p-3.5">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Virtual 360° Touch Joystick (Ergonomic for Phones & Tablets) */}
          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
            <div
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId);
                handleJoystickMove(e);
              }}
              onPointerMove={(e) => {
                if (e.buttons > 0 || e.pointerType === 'touch') handleJoystickMove(e);
              }}
              onPointerUp={() => {
                joyVecRef.current = { dx: 0, dy: 0 };
              }}
              onPointerCancel={() => {
                joyVecRef.current = { dx: 0, dy: 0 };
              }}
              className="relative h-24 w-24 rounded-full bg-gradient-to-b from-[#E9DEC8] to-[#D4C4A4] border-2 border-[#264A3D]/35 shadow-[inset_0_4px_10px_rgba(36,35,31,0.2)] flex items-center justify-center touch-none shrink-0"
              aria-label="Joystick gerak pemain"
            >
              <div className="h-10 w-10 rounded-full bg-gradient-to-b from-[#336452] to-[#1D3A2F] border-2 border-[#F4C66A] shadow-md flex items-center justify-center text-[10px] font-black text-[#FFFDF9]">
                GERAK
              </div>
            </div>

            {/* Compact Mobile Energy/Stamina readout */}
            <div className="sm:hidden flex-1 space-y-1.5 text-[11px] font-extrabold">
              <div className="text-[#24231F]">
                #{hud.activePlayerNum} {hud.activePlayerName}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-[#B45309]">Energi {hud.energy}%</span>
                <div className="flex-1 h-2 rounded-full bg-[#24231F]/15 overflow-hidden">
                  <div style={{ width: `${hud.energy}%` }} className="h-full bg-[#F59E0B]" />
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-[#15803D]">Stamina</span>
                <div className="flex-1 h-2 rounded-full bg-[#24231F]/15 overflow-hidden">
                  <div style={{ width: `${hud.stamina}%` }} className="h-full bg-[#22C55E]" />
                </div>
              </div>
            </div>
          </div>

          {/* 3D Tactile Action Buttons */}
          <div className="grid grid-cols-3 sm:flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onPointerDown={() => {
                pendingActionRef.current = 'pass';
              }}
              className="temu-btn-forest rounded-full px-3.5 py-2.5 text-xs font-black"
            >
              Oper / Rebut
            </button>
            <button
              type="button"
              onPointerDown={() => {
                chargingShotRef.current = true;
              }}
              onPointerUp={() => {
                if (chargingShotRef.current) {
                  chargingShotRef.current = false;
                  pendingActionRef.current = 'shoot';
                }
              }}
              onPointerLeave={() => {
                if (chargingShotRef.current) {
                  chargingShotRef.current = false;
                  pendingActionRef.current = 'shoot';
                }
              }}
              className="temu-btn-primary rounded-full px-4 py-2.5 text-xs font-black"
            >
              Tembak!
            </button>
            <button
              type="button"
              onPointerDown={() => {
                pendingActionRef.current = 'skill';
              }}
              className="temu-btn-secondary rounded-full px-3 py-2.5 text-xs font-extrabold"
            >
              Gocek
            </button>
            <button
              type="button"
              onPointerDown={() => {
                touchSprintRef.current = true;
              }}
              onPointerUp={() => {
                touchSprintRef.current = false;
              }}
              onPointerLeave={() => {
                touchSprintRef.current = false;
              }}
              className="temu-btn-secondary rounded-full px-3 py-2.5 text-xs font-extrabold"
            >
              Lari
            </button>
            <button
              type="button"
              onPointerDown={() => {
                pendingActionRef.current = 'switch';
              }}
              className="temu-btn-secondary rounded-full px-3 py-2.5 text-xs font-extrabold"
            >
              Ganti
            </button>
            <button
              type="button"
              disabled={!jurusReady}
              onPointerDown={() => {
                pendingActionRef.current = 'jurus';
              }}
              className={`rounded-full px-3.5 py-2.5 text-xs font-black inline-flex items-center justify-center gap-1 border-2 transition ${
                jurusReady
                  ? 'bg-gradient-to-b from-[#38BDF8] to-[#0284C7] text-white border-[#FEF08A] shadow-md animate-pulse'
                  : 'bg-[#24231F]/15 text-[#6A6357] border-transparent opacity-60'
              }`}
            >
              <Zap className="h-3.5 w-3.5" /> {currentJurus.emoji} Jurus
            </button>
          </div>
        </div>

        <p className="hidden md:flex items-center justify-between mt-2.5 pt-2 border-t border-[#24231F]/8 text-[11px] font-semibold text-[#6A6357]">
          <span>
            <Sparkles className="h-3 w-3 inline mr-1 text-[#C81E2B]" />
            Keyboard: <strong>WASD/Panah</strong> Gerak · <strong>Enter (tahan)</strong> Tembak · <strong>J</strong> Oper/Rebut ·{' '}
            <strong>Q</strong> Gocek · <strong>Shift</strong> Lari · <strong>Spasi/U</strong> Jurus · <strong>E</strong> Ganti ·{' '}
            <strong>C</strong> Kamera
          </span>
          <span className="inline-flex items-center gap-1 text-[#1C5E3A] font-bold">
            <Volume2 className="h-3 w-3" /> Tidak ada offside!
          </span>
        </p>
      </div>
    </div>
  );
}
