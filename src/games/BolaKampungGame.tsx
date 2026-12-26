import React, { useEffect, useRef, useState } from 'react';
import { Camera, Maximize2, Minimize2, Pause, Play, Sparkles, Volume2, VolumeX, Zap, Shuffle } from 'lucide-react';
import type { GameComponentProps } from './ArcadeGames';
import { playSfx, playTone } from './soundSynth';
import { bolaAudio, type BolaSfxKey } from './bolaAudio';
import type { BolaKampung3DWorld, CameraMode3D, JedaCutscene3D } from './BolaKampung3DScene';
import {
  DIFFICULTY_META,
  GOAL_STYLE_META,
  JEDA_LUCU_EVENTS,
  JURUS_SPESIAL_LIST,
  KAMPUNG_TEAMS,
  WEATHER_META,
  type BolaDifficulty,
  type GoalStyleId,
  type JedaCutsceneKind,
  type JurusSpec,
  type KampungTeam,
  type WeatherId,
} from '../../shared/bolaKampungData';

// 3D Pitch World Coordinates: X in [-500..500], Y in [-230..230], Z >= 0 (height)
const PITCH_HALF_W = 500;
const PITCH_HALF_H = 230;
const GOAL_HALF_H = 66;
const GOAL_HEIGHT = 56;

const NEXT_CAM: Record<CameraMode3D, CameraMode3D> = {
  tv: 'belakang',
  belakang: 'dinamis',
  dinamis: 'tv',
};

const CAM_LABELS: Record<CameraMode3D, string> = {
  tv: 'Siaran TV',
  belakang: 'Belakang Pemain',
  dinamis: 'Dinamis',
};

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
  diveTimer: number;
  diveDir: number;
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
  jedaLucu: { kind: JedaCutsceneKind; title: string; subtitle: string; emoji: string; stall: string } | null;
}

interface MpSnapshotPayload {
  ball: { x: number; y: number; z: number; vx: number; vy: number; jurusId: string | null };
  players: {
    id: string;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    f: number;
    w: number;
    k: number;
    sk: number;
    st: number;
    dt: number;
    dd: number;
  }[];
  critters: { kind: 'chicken' | 'duck'; x: number; y: number; vx: number; vy: number; hop: number; color: string }[];
  homeGoals: number;
  awayGoals: number;
  minute: number;
  homeCtrlId: string;
  awayCtrlId: string;
  awayEnergy: number;
  awayStamina: number;
  awayJurusIdx: number;
  goalBanner: HudSnapshot['goalBanner'];
  jurusBanner: HudSnapshot['jurusBanner'];
  jedaLucu: HudSnapshot['jedaLucu'];
  jedaCutscene: JedaCutscene3D | null;
  sfxEvent: { key: BolaSfxKey; vol: number; seq: number } | null;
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
      diveTimer: 0,
      diveDir: 1,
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
      diveTimer: 0,
      diveDir: 1,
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
    p.diveTimer = 0;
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
  const [cameraMode, setCameraMode] = useState<CameraMode3D>('tv');
  const [paused, setPaused] = useState(false);
  const [sfxMuted, setSfxMuted] = useState(false);
  const [expandedView, setExpandedView] = useState(false);
  const [loading3D, setLoading3D] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);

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
        guestInput?: {
          dx: number;
          dy: number;
          sprint: boolean;
          action: string | null;
          actionSeq?: number;
          seq: number;
        };
        snapshot?: MpSnapshotPayload | null;
      }
    | undefined;

  const mpSessionId = mpSession?.sessionId ?? null;
  const isMpGuest = Boolean(mpSession && mpRaw?.awayUserId && currentUserId === mpRaw.awayUserId);
  const isMpHost = Boolean(mpSession && !isMpGuest);
  const homePlayerLabel =
    mpSession?.players.find((p) => p.userId === mpRaw?.homeUserId)?.displayName ?? homeTeam.shortName;
  const awayPlayerLabel =
    (mpRaw?.awayUserId ? mpSession?.players.find((p) => p.userId === mpRaw.awayUserId)?.displayName : null) ??
    awayTeam.shortName;

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stageWrapperRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const joyVecRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const touchSprintRef = useRef(false);
  const pendingActionRef = useRef<string | null>(null);
  const chargingShotRef = useRef(false);
  const chargeValRef = useRef(0);
  const jedaResumeRef = useRef(false);
  const pausedRef = useRef(false);
  const cameraModeRef = useRef<CameraMode3D>('tv');
  const guestInputRef = useRef<{
    dx: number;
    dy: number;
    sprint: boolean;
    action: string | null;
    actionSeq: number;
    seq: number;
  }>({
    dx: 0,
    dy: 0,
    sprint: false,
    action: null,
    actionSeq: 0,
    seq: 0,
  });
  const lastGuestActionSeqProcessedRef = useRef(0);
  const lastGuestSfxSeqPlayedRef = useRef(0);
  const remoteSnapshotRef = useRef<MpSnapshotPayload | null>(mpRaw?.snapshot ?? null);

  // Refs for callbacks & live MP flags so Three.js WebGL NEVER resets on every MP state broadcast!
  const hasMpGuestRef = useRef(Boolean(mpSession && mpRaw?.awayUserId));
  const isMpGuestRef = useRef(isMpGuest);
  const isMpHostRef = useRef(isMpHost);
  const sendMpActionRef = useRef(sendMpAction);
  const onFinishRef = useRef(onFinish);
  const onScoreUpdateRef = useRef(onScoreUpdate);
  const guestSeqCounterRef = useRef(0);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) bolaAudio.pauseAmbient();
    else bolaAudio.resumeAmbient();
  }, [paused]);

  useEffect(() => {
    cameraModeRef.current = cameraMode;
  }, [cameraMode]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) setExpandedView(false);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    hasMpGuestRef.current = Boolean(mpSession && mpRaw?.awayUserId);
    isMpGuestRef.current = isMpGuest;
    isMpHostRef.current = isMpHost;
    sendMpActionRef.current = sendMpAction;
    onFinishRef.current = onFinish;
    onScoreUpdateRef.current = onScoreUpdate;
  }, [mpSession, mpRaw?.awayUserId, isMpGuest, isMpHost, sendMpAction, onFinish, onScoreUpdate]);

  useEffect(() => {
    if (mpRaw?.guestInput) {
      guestInputRef.current = {
        dx: mpRaw.guestInput.dx ?? 0,
        dy: mpRaw.guestInput.dy ?? 0,
        sprint: Boolean(mpRaw.guestInput.sprint),
        action: mpRaw.guestInput.action ?? null,
        actionSeq: mpRaw.guestInput.actionSeq ?? mpRaw.guestInput.seq ?? 0,
        seq: mpRaw.guestInput.seq ?? 0,
      };
    }
    if (mpRaw?.snapshot) remoteSnapshotRef.current = mpRaw.snapshot;
  }, [mpRaw?.guestInput, mpRaw?.snapshot]);

  const computeGuestMoveVector = () => {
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
    if (cameraModeRef.current === 'belakang') {
      const wdx = dy;
      const wdy = -dx;
      dx = wdx;
      dy = wdy;
    }
    const sprint = Boolean(keysRef.current['shift'] || touchSprintRef.current);
    return { dx: Number(dx.toFixed(2)), dy: Number(dy.toFixed(2)), sprint };
  };

  // Unified action trigger: unlocks mobile audio on gesture + queues locally OR relays IMMEDIATELY for MP Guest
  const dispatchAction = (action: 'pass' | 'shoot' | 'skill' | 'jurus' | 'switch') => {
    bolaAudio.unlock();
    if (isMpGuestRef.current && sendMpActionRef.current) {
      const { dx, dy, sprint } = computeGuestMoveVector();
      guestSeqCounterRef.current += 1;
      void sendMpActionRef.current('guest-input', {
        dx,
        dy,
        sprint,
        action,
        seq: guestSeqCounterRef.current,
      });
    } else {
      pendingActionRef.current = action;
    }
  };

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
      if (k === 'j') dispatchAction('pass');
      if (k === 'q') dispatchAction('skill');
      if (k === ' ' || k === 'u' || k === 'k') dispatchAction('jurus');
      if (k === 'e') dispatchAction('switch');
      if (k === 'c') setCameraMode((m) => NEXT_CAM[m]);
      if (k === 'escape') setPaused((p) => !p);
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current[k] = false;
      if (k === 'enter' && chargingShotRef.current) {
        chargingShotRef.current = false;
        dispatchAction('shoot');
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [setupDone]);

  // Guest movement relay in 1v1 Multiplayer (~13Hz when active, zero idle spam!)
  useEffect(() => {
    if (!setupDone || !isMpGuest) return;
    let lastSent = { dx: 0, dy: 0, sprint: false };
    const iv = window.setInterval(() => {
      const send = sendMpActionRef.current;
      if (!send) return;
      const { dx, dy, sprint } = computeGuestMoveVector();
      const moving = Math.abs(dx) > 0.02 || Math.abs(dy) > 0.02;
      const changed =
        Math.abs(dx - lastSent.dx) > 0.03 ||
        Math.abs(dy - lastSent.dy) > 0.03 ||
        sprint !== lastSent.sprint;
      if (!moving && !changed) return;
      lastSent = { dx, dy, sprint };
      guestSeqCounterRef.current += 1;
      void send('guest-input', { dx, dy, sprint, action: null, seq: guestSeqCounterRef.current });
    }, 75);
    return () => window.clearInterval(iv);
  }, [setupDone, isMpGuest]);

  // Master 60fps Three.js WebGL 3D Match Engine & Renderer
  useEffect(() => {
    if (!setupDone) return;
    const container = viewportRef.current;
    if (!container) return;

    let cancelled = false;
    let world: BolaKampung3DWorld | null = null;
    setLoading3D(true);
    setWebglError(null);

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

    let homeCtrlId = 'h4';
    let awayCtrlId = 'a4';
    let homeGoals = 0;
    let awayGoals = 0;
    let energy = 40;
    let jurusIdx = Math.floor(Math.random() * JURUS_SPESIAL_LIST.length);
    let awayEnergy = 40;
    let awayJurusIdx = (jurusIdx + 2) % JURUS_SPESIAL_LIST.length;
    let elapsedSec = 0;
    let goalFreezeTimer = 0;
    let slowMoTimer = 0;
    let shakeTimer = 0;
    let jurusBannerTimer = 0;
    let jedaTimer = 0;
    const JEDA_DURATION = 4.8;
    let jedaActorId = 'h3';
    let jedaTriggered = false;
    let goalBanner: HudSnapshot['goalBanner'] = null;
    let jurusBanner: HudSnapshot['jurusBanner'] = null;
    let jedaLucu: HudSnapshot['jedaLucu'] = null;
    let sfxSeq = 0;
    let latestSfxEvent: { key: BolaSfxKey; vol: number; seq: number } | null = null;
    let lastTs = performance.now();
    let hudTimer = 0;
    let mpSyncTimer = 0;
    let chickenSoundCooldown = 0;
    let finished = false;
    let rafId = 0;

    const emitSfx = (key: BolaSfxKey, vol = 0.78) => {
      bolaAudio.play(key, vol);
      sfxSeq += 1;
      latestSfxEvent = { key, vol, seq: sfxSeq };
    };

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
      p.kickAnim = 0.24;

      if (jurus) {
        ball.activeJurus = jurus;
        ball.jurusTimer = 1.4;
        slowMoTimer = 0.24;
        shakeTimer = 0.35;
        jurusBanner = { text: jurus.name.toUpperCase() + '!', emoji: jurus.emoji, color: jurus.color };
        jurusBannerTimer = 1.6;
        emitSfx('jurus', 0.88);
      } else {
        ball.activeJurus = null;
        emitSfx(powerNorm >= 0.55 ? 'kick' : 'pass', powerNorm >= 0.55 ? 0.88 : 0.7);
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
          if (p.team === 0) {
            energy = Math.min(100, energy + 9);
            homeCtrlId = bestMate.id;
          } else {
            awayEnergy = Math.min(100, awayEnergy + 9);
            awayCtrlId = bestMate.id;
          }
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
            else awayEnergy = Math.min(100, awayEnergy + 12);
            emitSfx('pass', 0.72);
          } else if (!ball.ownerId) {
            ball.ownerId = p.id;
            emitSfx('pass', 0.55);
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
      if (isMpGuestRef.current) {
        const snap = remoteSnapshotRef.current;
        let guestJedaCutscene: JedaCutscene3D | null = null;
        if (snap) {
          ball.x += (snap.ball.x - ball.x) * 0.4;
          ball.y += (snap.ball.y - ball.y) * 0.4;
          ball.z += (snap.ball.z - ball.z) * 0.4;
          ball.vx = snap.ball.vx ?? 0;
          ball.vy = snap.ball.vy ?? 0;
          ball.activeJurus = snap.ball.jurusId
            ? JURUS_SPESIAL_LIST.find((j) => j.id === snap.ball.jurusId) ?? null
            : null;
          if (ball.activeJurus) {
            ball.trail.push({ x: ball.x, y: ball.y, z: ball.z, color: ball.activeJurus.color, alpha: 1 });
            if (ball.trail.length > 16) ball.trail.shift();
          }
          for (const tr of ball.trail) tr.alpha -= rawDt * 2.4;
          ball.trail = ball.trail.filter((tr) => tr.alpha > 0.05);

          for (const sp of snap.players) {
            const lp = players.find((p) => p.id === sp.id);
            if (lp) {
              lp.x += (sp.x - lp.x) * 0.42;
              lp.y += (sp.y - lp.y) * 0.42;
              lp.z += (sp.z - lp.z) * 0.5;
              lp.vx = sp.vx ?? 0;
              lp.vy = sp.vy ?? 0;
              lp.facing = sp.f;
              lp.walkPhase = sp.w;
              lp.kickAnim = sp.k ?? 0;
              lp.skillTimer = sp.sk ?? 0;
              lp.stunTimer = sp.st ?? 0;
              lp.diveTimer = sp.dt ?? 0;
              lp.diveDir = sp.dd ?? 1;
            }
          }
          if (snap.critters && snap.critters.length > 0) {
            for (let ci = 0; ci < Math.min(critters.length, snap.critters.length); ci++) {
              const sc = snap.critters[ci];
              critters[ci].x += (sc.x - critters[ci].x) * 0.35;
              critters[ci].y += (sc.y - critters[ci].y) * 0.35;
              critters[ci].vx = sc.vx;
              critters[ci].vy = sc.vy;
              critters[ci].hop = sc.hop;
            }
          }
          if (snap.sfxEvent && snap.sfxEvent.seq > lastGuestSfxSeqPlayedRef.current) {
            lastGuestSfxSeqPlayedRef.current = snap.sfxEvent.seq;
            bolaAudio.play(snap.sfxEvent.key, snap.sfxEvent.vol);
          }

          homeCtrlId = snap.homeCtrlId;
          awayCtrlId = snap.awayCtrlId;
          homeGoals = snap.homeGoals;
          awayGoals = snap.awayGoals;
          goalBanner = snap.goalBanner;
          jurusBanner = snap.jurusBanner;
          jedaLucu = snap.jedaLucu ?? null;
          guestJedaCutscene = snap.jedaCutscene ?? null;
          hudTimer += rawDt;
          if (hudTimer > 0.1) {
            hudTimer = 0;
            const me = players.find((p) => p.id === awayCtrlId) ?? players[9];
            setHud((prev) => ({
              ...prev,
              homeGoals,
              awayGoals,
              minute: snap.minute,
              energy: snap.awayEnergy ?? prev.energy,
              stamina: snap.awayStamina ?? prev.stamina,
              jurusIdx: snap.awayJurusIdx ?? prev.jurusIdx,
              activePlayerName: me.name,
              activePlayerNum: me.num,
              goalBanner,
              jurusBanner,
              jedaLucu,
            }));
          }
        }
        world?.render({
          players,
          ball: {
            x: ball.x,
            y: ball.y,
            z: ball.z,
            vx: ball.vx,
            vy: ball.vy,
            jurusColor: ball.activeJurus?.color ?? null,
            trail: ball.trail,
          },
          critters,
          ctrlId: awayCtrlId,
          guestCtrlId: homeCtrlId,
          cameraMode: cameraModeRef.current,
          viewerTeam: 1,
          shakeAmount: 0,
          celebrating: Boolean(goalBanner),
          jedaCutscene: guestJedaCutscene,
          nowMs: now,
          dt: rawDt,
        });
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
            emitSfx('whistle', 0.62);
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
              emitSfx('whistle', 0.65);
            }
          } else {
            elapsedSec += rawDt;
            const matchMinute = Math.min(90, Math.floor((elapsedSec / matchDurationSec) * 90));

            // Trigger 1 Hilarious 3D Animated Jeda Lucu mid-match (Solo & Multiplayer!)
            if (
              enableJedaLucu &&
              !jedaTriggered &&
              matchMinute >= 34 &&
              Math.abs(ball.x) < 280
            ) {
              jedaTriggered = true;
              const ev = JEDA_LUCU_EVENTS[Math.floor(Math.random() * JEDA_LUCU_EVENTS.length)];
              const actor = players.find((p) => p.id === homeCtrlId) ?? players[3];
              jedaActorId = actor.id;
              jedaLucu = {
                kind: ev.kind,
                title: ev.title,
                subtitle: ev.subtitle(actor.name),
                emoji: ev.emoji,
                stall: ev.stall,
              };
              jedaTimer = JEDA_DURATION;
              emitSfx('whistle', 0.72);
              if (ev.kind === 'ayam-lewat') emitSfx('chicken', 0.78);
            }

            // Full Time Check! Immediately silence ALL match audio so zero SFX leaks after game ends!
            if (elapsedSec >= matchDurationSec) {
              finished = true;
              bolaAudio.stopAll();
              if (isMpHostRef.current && sendMpActionRef.current) {
                void sendMpActionRef.current('sync-match', { homeGoals, awayGoals, finish: true });
              } else {
                const won = homeGoals >= awayGoals;
                const finalScore = homeGoals * 120 + (homeGoals > awayGoals ? 150 : homeGoals === awayGoals ? 75 : 40);
                onFinishRef.current(
                  finalScore,
                  `Laga selesai! ${homeTeam.name} ${homeGoals} – ${awayGoals} ${awayTeam.name}.`,
                  won
                );
              }
            }

            // Passive energy trickle for both teams
            energy = Math.min(100, energy + dt * 2.6);
            awayEnergy = Math.min(100, awayEnergy + dt * 2.6);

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
            // In 3rd-person Behind-Player camera (looking toward +X goal), Up runs forward (+X)!
            if (cameraModeRef.current === 'belakang') {
              const wdx = -dy;
              const wdy = dx;
              dx = wdx;
              dy = wdy;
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
            const hasMpGuest = hasMpGuestRef.current;
            const activeAway = players.find((p) => p.id === awayCtrlId) ?? players[9];
            if (hasMpGuest) {
              const gi = guestInputRef.current;
              if (gi.action && gi.actionSeq > lastGuestActionSeqProcessedRef.current) {
                lastGuestActionSeqProcessedRef.current = gi.actionSeq;
                if (gi.action === 'pass') {
                  performPassOrSteal(activeAway);
                } else if (gi.action === 'skill' && activeAway.stamina >= 15) {
                  activeAway.skillTimer = 0.45;
                  activeAway.stamina = Math.max(0, activeAway.stamina - 16);
                  activeAway.vx += Math.cos(activeAway.facing) * 210;
                  activeAway.vy += Math.sin(activeAway.facing) * 210;
                } else if (gi.action === 'shoot') {
                  if (ball.ownerId === activeAway.id || Math.hypot(ball.x - activeAway.x, ball.y - activeAway.y) < 38) {
                    const ang = Math.atan2(gi.dy * 65 - activeAway.y, -PITCH_HALF_W - activeAway.x);
                    triggerKick(activeAway, 0.82, ang, null);
                    awayEnergy = Math.min(100, awayEnergy + 14);
                  }
                } else if (gi.action === 'jurus') {
                  const spec = JURUS_SPESIAL_LIST[awayJurusIdx];
                  if (
                    awayEnergy >= spec.cost &&
                    (ball.ownerId === activeAway.id || Math.hypot(ball.x - activeAway.x, ball.y - activeAway.y) < 42)
                  ) {
                    awayEnergy = Math.max(0, awayEnergy - spec.cost);
                    const ang = Math.atan2(gi.dy * 55 - activeAway.y, -PITCH_HALF_W - activeAway.x);
                    triggerKick(activeAway, 0.95, ang, spec);
                    awayJurusIdx = (awayJurusIdx + 1) % JURUS_SPESIAL_LIST.length;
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

            // Auto-switch to nearest home/away player if ball is loose and far away
            if (!ball.ownerId && Math.hypot(activeHome.x - ball.x, activeHome.y - ball.y) > 175) {
              const nearest = players
                .filter((p) => p.team === 0 && p.role !== 'gk')
                .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))[0];
              if (nearest && Math.hypot(nearest.x - ball.x, nearest.y - ball.y) + 45 < Math.hypot(activeHome.x - ball.x, activeHome.y - ball.y)) {
                homeCtrlId = nearest.id;
              }
            }
            if (hasMpGuest && !ball.ownerId && Math.hypot(activeAway.x - ball.x, activeAway.y - ball.y) > 175) {
              const nearestAway = players
                .filter((p) => p.team === 1 && p.role !== 'gk')
                .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))[0];
              if (
                nearestAway &&
                Math.hypot(nearestAway.x - ball.x, nearestAway.y - ball.y) + 45 <
                  Math.hypot(activeAway.x - ball.x, activeAway.y - ball.y)
              ) {
                awayCtrlId = nearestAway.id;
              }
            }

            // Update all 10 Players (Controlled + Teammate AI + Opponent AI + Goalkeepers)
            for (const p of players) {
              if (p.skillTimer > 0) p.skillTimer = Math.max(0, p.skillTimer - dt);
              if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
              if (p.kickAnim > 0) p.kickAnim = Math.max(0, p.kickAnim - dt);
              if (p.diveTimer > 0) p.diveTimer = Math.max(0, p.diveTimer - dt);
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
                const boost = gi.sprint && p.stamina > 4 ? 1.42 : 1;
                const baseSpd = 185 * boost;
                tvx = gi.dx * baseSpd;
                tvy = gi.dy * baseSpd;
                if (gi.sprint && (gi.dx !== 0 || gi.dy !== 0)) p.stamina = Math.max(0, p.stamina - dt * 28);
                else p.stamina = Math.min(100, p.stamina + dt * 16);
              } else if (p.role === 'gk') {
                // Goalkeeper tracks ball Y along goal line + proactive mid-air diving saves!
                const goalX = p.team === 0 ? -PITCH_HALF_W + 26 : PITCH_HALF_W - 26;
                const targetY = Math.max(-GOAL_HALF_H + 8, Math.min(GOAL_HALF_H - 8, ball.y * 0.88));
                const shotApproaching =
                  !ball.ownerId &&
                  Math.abs(ball.x - goalX) < 195 &&
                  Math.abs(ball.y) < GOAL_HALF_H + 35 &&
                  (p.team === 0 ? ball.vx < -200 : ball.vx > 200);

                if (shotApproaching && p.diveTimer <= 0 && Math.abs(ball.y - p.y) > 16) {
                  p.diveTimer = 0.58;
                  const dirSign = Math.sign(ball.y - p.y) || 1;
                  // Dive direction in GK local right/left coordinates
                  p.diveDir = p.team === 0 ? -dirSign : dirSign;
                  p.vy = dirSign * 225 * diffCfg.aiReaction;
                  playSfx('tick', 0.45);
                }

                if (p.diveTimer > 0) {
                  tvx = (goalX - p.x) * 2.5;
                  tvy = p.vy * 0.92;
                } else {
                  tvx = (goalX - p.x) * 4;
                  tvy = (targetY - p.y) * (3.8 * diffCfg.aiReaction);
                }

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
                  onScoreUpdateRef.current?.(homeGoals * 120);
                  goalBanner = {
                    scorer: ball.lastTouchName.toUpperCase(),
                    teamName: homeTeam.name,
                    minute: Math.max(1, matchMinute),
                  };
                  goalFreezeTimer = 2.4;
                  shakeTimer = 0.4;
                  emitSfx('whistle', 0.7);
                  emitSfx('goal-cheer', 0.88);
                } else {
                  ball.x = PITCH_HALF_W - 6;
                  ball.vx = -Math.abs(ball.vx) * 0.65;
                }
              } else if (ball.x < -PITCH_HALF_W - 6) {
                if (inGoalMouth) {
                  awayGoals += 1;
                  awayEnergy = Math.min(100, awayEnergy + 25);
                  goalBanner = {
                    scorer: ball.lastTouchName.toUpperCase(),
                    teamName: awayTeam.name,
                    minute: Math.max(1, matchMinute),
                  };
                  goalFreezeTimer = 2.4;
                  shakeTimer = 0.4;
                  emitSfx('whistle', 0.7);
                  emitSfx('goal-cheer', 0.65);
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
                      p.diveTimer = 0.58;
                      p.diveDir = ball.vy >= 0 ? 1 : -1;
                      jurusBanner = { text: 'TANGAN PETIR KIPER!', emoji: '🧤⚡', color: '#38BDF8' };
                      jurusBannerTimer = 1.4;
                      emitSfx('jurus', 0.82);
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
            if (chickenSoundCooldown > 0) chickenSoundCooldown -= rawDt;
            for (const cr of critters) {
              cr.x += cr.vx * dt;
              cr.y += cr.vy * dt;
              cr.hop += dt * 9;
              if (Math.hypot(cr.x - ball.x, cr.y - ball.y) < 65) {
                const awayAng = Math.atan2(cr.y - ball.y, cr.x - ball.x);
                cr.vx = Math.cos(awayAng) * 75;
                cr.vy = Math.sin(awayAng) * 75;
                if (chickenSoundCooldown <= 0) {
                  chickenSoundCooldown = 4.5;
                  emitSfx('chicken', 0.55);
                }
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

      const activeJedaCutscene: JedaCutscene3D | null = jedaLucu
        ? {
            kind: jedaLucu.kind,
            actorId: jedaActorId,
            progress: Math.max(0, Math.min(1, 1 - jedaTimer / JEDA_DURATION)),
          }
        : null;

      // ===== RENDER TRUE 3D WEBGL SCENE =====
      world?.render({
        players,
        ball: {
          x: ball.x,
          y: ball.y,
          z: ball.z,
          vx: ball.vx,
          vy: ball.vy,
          jurusColor: ball.activeJurus?.color ?? null,
          trail: ball.trail,
        },
        critters,
        ctrlId: homeCtrlId,
        guestCtrlId: hasMpGuestRef.current ? awayCtrlId : null,
        cameraMode: cameraModeRef.current,
        viewerTeam: 0,
        shakeAmount: shakeTimer > 0 ? 1 : 0,
        celebrating: Boolean(goalBanner),
        jedaCutscene: activeJedaCutscene,
        nowMs: now,
        dt: rawDt,
      });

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

      // Host Multiplayer State Broadcast (~10Hz)
      if (isMpHostRef.current && sendMpActionRef.current && !finished) {
        mpSyncTimer += rawDt;
        if (mpSyncTimer >= 0.1) {
          mpSyncTimer = 0;
          const awayCtrl = players.find((p) => p.id === awayCtrlId) ?? players[9];
          const snapPayload: MpSnapshotPayload = {
            ball: {
              x: Math.round(ball.x),
              y: Math.round(ball.y),
              z: Math.round(ball.z),
              vx: Math.round(ball.vx),
              vy: Math.round(ball.vy),
              jurusId: ball.activeJurus?.id ?? null,
            },
            players: players.map((p) => ({
              id: p.id,
              x: Math.round(p.x),
              y: Math.round(p.y),
              z: Math.round(p.z),
              vx: Math.round(p.vx),
              vy: Math.round(p.vy),
              f: Number(p.facing.toFixed(2)),
              w: Number(p.walkPhase.toFixed(1)),
              k: Number(p.kickAnim.toFixed(2)),
              sk: Number(p.skillTimer.toFixed(2)),
              st: Number(p.stunTimer.toFixed(2)),
              dt: Number(p.diveTimer.toFixed(2)),
              dd: p.diveDir,
            })),
            critters: critters.map((c) => ({
              kind: c.kind,
              x: Math.round(c.x),
              y: Math.round(c.y),
              vx: Math.round(c.vx),
              vy: Math.round(c.vy),
              hop: Number(c.hop.toFixed(1)),
              color: c.color,
            })),
            homeGoals,
            awayGoals,
            minute: Math.min(90, Math.floor((elapsedSec / matchDurationSec) * 90)),
            homeCtrlId,
            awayCtrlId,
            awayEnergy: Math.round(awayEnergy),
            awayStamina: Math.round(awayCtrl.stamina),
            awayJurusIdx,
            goalBanner,
            jurusBanner,
            jedaLucu,
            jedaCutscene: activeJedaCutscene,
            sfxEvent: latestSfxEvent,
          };
          void sendMpActionRef.current('sync-match', {
            homeGoals,
            awayGoals,
            snapshot: snapPayload,
          });
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    // Start strict audio session so stopAll() on exit/finish silences 100% of audio
    bolaAudio.startSession();

    // Lazy-load Three.js WebGL 3D world only when match starts
    void import('./BolaKampung3DScene')
      .then(({ BolaKampung3DWorld }) => {
        if (cancelled) return;
        try {
          world = new BolaKampung3DWorld(container, homeTeam, awayTeam, goalStyle, weather, players);
          setLoading3D(false);
          bolaAudio.play('whistle', 0.72);
          bolaAudio.startAmbient(0.14);
          lastTs = performance.now();
          rafId = requestAnimationFrame(frame);
        } catch (err) {
          setWebglError(`WebGL 3D tidak tersedia di browser ini: ${String(err)}`);
          setLoading3D(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setWebglError(`Gagal memuat mesin 3D: ${String(err)}`);
          setLoading3D(false);
        }
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      bolaAudio.stopAll();
      world?.dispose();
    };
  }, [
    setupDone,
    homeTeam,
    awayTeam,
    difficulty,
    goalStyle,
    weather,
    enableJedaLucu,
    matchDurationSec,
    mpSessionId,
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
          <h3 className="font-bola-display text-2xl sm:text-4xl tracking-wide text-[#FAF0D7] drop-shadow-[0_3px_0_rgba(0,0,0,0.45)]">
            MAIN BOLA <span className="text-[#FFC107]">KAMPUNG</span>
          </h3>
          <p className="text-xs font-semibold text-[#FAF0D7]/85">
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
              bolaAudio.startSession();
              bolaAudio.unlock();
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

  const setJoystickVisual = (dx: number, dy: number) => {
    if (!joyKnobRef.current) return;
    joyKnobRef.current.style.transform = `translate3d(${Math.round(dx * 28)}px, ${Math.round(dy * 28)}px, 0)`;
  };

  const handleJoystickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.4;
    let dx = (e.clientX - cx) / maxR;
    let dy = (e.clientY - cy) / maxR;
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }
    joyVecRef.current = { dx, dy };
    setJoystickVisual(dx, dy);
  };

  const toggleExpandedView = () => {
    bolaAudio.unlock();
    const next = !expandedView;
    setExpandedView(next);
    // Use native fullscreen where supported (Android Chrome / Desktop), and CSS overlay fallback on iOS Safari!
    const el = stageWrapperRef.current as (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> }) | null;
    if (next) {
      if (el?.requestFullscreen) el.requestFullscreen().catch(() => {});
      else if (el?.webkitRequestFullscreen) el.webkitRequestFullscreen().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <div
      ref={stageWrapperRef}
      onPointerDown={() => bolaAudio.unlock()}
      onContextMenu={(e) => e.preventDefault()}
      style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }}
      className={
        expandedView
          ? 'fixed inset-0 z-[120] bg-[#14281C] p-2 sm:p-4 flex flex-col justify-between gap-2 select-none overflow-hidden'
          : 'space-y-2.5 sm:space-y-3 select-none overflow-x-hidden'
      }
    >
      {/* True 3D WebGL Broadcast Stadium Viewport with Authentic Kampung HUD Overlays */}
      <div
        className={`relative rounded-[1.25rem] sm:rounded-[1.6rem] overflow-hidden border-[2.5px] sm:border-[3px] border-[#D9B272] shadow-[0_8px_0_#1A2E20,0_20px_38px_-14px_rgba(16,32,20,0.6)] bg-[#58A829] ${
          expandedView ? 'flex-1 min-h-0 flex' : ''
        }`}
      >
        <div
          ref={viewportRef}
          className={
            expandedView
              ? 'w-full h-full block touch-none'
              : 'w-full aspect-[4/3] sm:aspect-[16/9] min-h-[235px] max-h-[62dvh] block touch-none'
          }
        />
        {loading3D && !webglError && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#1C5E3A]/85 text-[#FAF0D7] text-xs font-extrabold">
            Memuat stadion kampung 3D WebGL…
          </div>
        )}
        {webglError && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#18181B]/92 p-4 text-center text-xs font-bold text-[#FFC107]">
            <span>{webglError}</span>
            <span className="text-[11px] text-white/75">
              Pastikan akselerasi perangkat keras (WebGL) aktif di browser HP/desktop kamu.
            </span>
          </div>
        )}

        {/* TOP-LEFT: Authentic Cream Scoreboard Bar + Weather & 1v1 Team Pill */}
        <div className="absolute top-1.5 left-1.5 sm:top-3 sm:left-3 flex flex-col items-start gap-1 pointer-events-none max-w-[66%] sm:max-w-none">
          <div className="font-bola-hud flex items-center rounded-lg sm:rounded-xl bg-[#FAF0D7]/95 border border-[#24231F]/25 shadow-md overflow-hidden text-[11px] sm:text-base font-extrabold tracking-wide text-[#24231F]">
            <span className="px-1.5 sm:px-3 py-0.5 sm:py-1 uppercase truncate max-w-[58px] sm:max-w-[140px] italic">
              {mpSession ? homePlayerLabel : homeTeam.shortName}
            </span>
            <span className="bg-[#1C5E3A] text-white px-2 sm:px-2.5 py-0.5 sm:py-1 min-w-[22px] sm:min-w-[28px] text-center">
              {hud.homeGoals}
            </span>
            <span className="bg-[#C81E2B] text-white px-2 sm:px-2.5 py-0.5 sm:py-1 min-w-[22px] sm:min-w-[28px] text-center">
              {hud.awayGoals}
            </span>
            <span className="px-1.5 sm:px-3 py-0.5 sm:py-1 uppercase truncate max-w-[58px] sm:max-w-[140px] italic">
              {mpSession ? (mpRaw?.awayUserId ? awayPlayerLabel : `${awayTeam.shortName} (AI)`) : awayTeam.shortName}
            </span>
            <span className="bg-[#24231F] text-[#FFC107] px-1.5 sm:px-2.5 py-0.5 sm:py-1">{hud.minute}&apos;</span>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <span className="hidden xs:inline-block sm:inline-block rounded-lg bg-[#24231F]/80 text-[#FAF0D7] px-2 py-0.5 text-[9px] sm:text-[9.5px] font-bold">
              {WEATHER_META[weather].icon} {WEATHER_META[weather].label}
              <span className="hidden sm:inline"> · {GOAL_STYLE_META[goalStyle]}</span>
            </span>
            {mpSession && (
              <span
                className={`rounded-lg px-2 py-0.5 text-[9px] sm:text-[9.5px] font-black shadow ${
                  isMpGuest
                    ? 'bg-[#C81E2B] text-[#FAF0D7]'
                    : 'bg-[#1C5E3A] text-[#FFC107]'
                }`}
              >
                {isMpGuest
                  ? `1v1 · ${awayTeam.shortName} (←)`
                  : mpRaw?.awayUserId
                    ? `1v1 · ${homeTeam.shortName} (→)`
                    : `MP · Menunggu lawan`}
              </span>
            )}
          </div>
        </div>

        {/* TOP-RIGHT: Sound Mute, Camera Switch (C), Fullscreen & Pause (Esc) */}
        <div className="absolute top-1.5 right-1.5 sm:top-3 sm:right-3 flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => {
              const next = !sfxMuted;
              setSfxMuted(next);
              bolaAudio.setMuted(next);
            }}
            title={sfxMuted ? 'Nyalakan Efek Suara Bola' : 'Bisukan Efek Suara Bola'}
            className="rounded-lg sm:rounded-xl bg-[#FAF0D7]/95 hover:bg-[#FFC107] border border-[#24231F]/25 p-1.5 text-[#24231F] shadow"
          >
            {sfxMuted ? <VolumeX className="h-3.5 w-3.5 text-[#C81E2B]" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              playSfx('tick', 0.45);
              setCameraMode((m) => NEXT_CAM[m]);
            }}
            title="Ganti Kamera 3D (C)"
            className="rounded-lg sm:rounded-xl bg-[#C81E2B] hover:bg-[#B01824] border border-[#FAF0D7]/50 px-2 sm:px-2.5 py-1.5 text-[10px] sm:text-xs font-extrabold text-white shadow inline-flex items-center gap-1"
          >
            <Camera className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{CAM_LABELS[cameraMode]}</span>
          </button>
          <button
            type="button"
            onClick={toggleExpandedView}
            title={expandedView ? 'Keluar Layar Penuh' : 'Mode Layar Penuh (Nyaman di HP)'}
            className="rounded-lg sm:rounded-xl bg-[#FAF0D7]/95 hover:bg-[#FFC107] border border-[#24231F]/25 p-1.5 text-[#24231F] shadow"
          >
            {expandedView ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            title="Jeda (Esc)"
            className="rounded-lg sm:rounded-xl bg-[#FAF0D7]/95 hover:bg-[#FFC107] border border-[#24231F]/25 p-1.5 text-[#24231F] shadow"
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
          onClick={() => dispatchAction('jurus')}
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
              <span className="font-bola-display text-4xl sm:text-6xl tracking-wide text-[#18181B]">GOL!</span>
            </div>
            <div className="font-bola-display mt-2 text-2xl sm:text-4xl text-white drop-shadow-[0_4px_6px_rgba(0,0,0,0.85)]">
              {hud.goalBanner.scorer}
            </div>
            <span className="mt-1 rounded-full bg-[#18181B]/90 border border-[#FFC107] px-4 py-1 text-xs font-extrabold text-[#FFC107]">
              {hud.goalBanner.teamName} · menit {hud.goalBanner.minute}&apos; · SIUUU!
            </span>
          </div>
        )}

        {/* LIVE 3D ANIMATED "JEDA LUCU" BROADCAST TICKER (Keeps 3D Cutscene 100% Visible!) */}
        {hud.jedaLucu && (
          <div className="absolute inset-x-2 sm:inset-x-4 bottom-2 sm:bottom-3 z-20 flex justify-center pointer-events-none">
            <div className="pointer-events-auto max-w-xl w-full rounded-2xl bg-[#FAF0D7]/95 border-2 border-[#C81E2B] px-3.5 py-2.5 shadow-2xl flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl bg-[#C81E2B]/12 border border-[#C81E2B]/30 flex items-center justify-center text-2xl shrink-0 animate-bounce">
                {hud.jedaLucu.emoji}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="rounded-full bg-[#C81E2B] text-white px-2 py-0.5 text-[9px] font-black uppercase tracking-wider">
                    JEDA 3D · {hud.jedaLucu.stall}
                  </span>
                  <h4 className="font-bola-display text-xs sm:text-sm text-[#24231F] truncate">
                    {hud.jedaLucu.title}
                  </h4>
                </div>
                <p className="text-[11px] font-bold text-[#6A6357] leading-snug mt-0.5">
                  {hud.jedaLucu.subtitle}
                </p>
              </div>
              {!isMpGuest && (
                <button
                  type="button"
                  onClick={() => {
                    jedaResumeRef.current = true;
                  }}
                  className="shrink-0 rounded-full bg-[#1C5E3A] hover:bg-[#154A2D] text-[#FFC107] px-3 py-1.5 text-[11px] font-black shadow transition"
                >
                  Lanjut →
                </button>
              )}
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

      {/* MOBILE & TOUCH GAMEPAD CONTROLS + DESKTOP SHORTCUT BAR (True Multi-Touch Safe!) */}
      <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/12 p-2.5 sm:p-3.5 touch-none shrink-0">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3">
          {/* Virtual 360° Multi-Touch Analog Joystick (Ergonomic for Phones & Tablets) */}
          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
            <div
              onPointerDown={(e) => {
                e.preventDefault();
                bolaAudio.unlock();
                if (joyPointerIdRef.current !== null) return;
                joyPointerIdRef.current = e.pointerId;
                e.currentTarget.setPointerCapture?.(e.pointerId);
                handleJoystickMove(e);
              }}
              onPointerMove={(e) => {
                if (joyPointerIdRef.current === e.pointerId) {
                  e.preventDefault();
                  handleJoystickMove(e);
                }
              }}
              onPointerUp={(e) => {
                if (joyPointerIdRef.current === e.pointerId) {
                  joyPointerIdRef.current = null;
                  joyVecRef.current = { dx: 0, dy: 0 };
                  setJoystickVisual(0, 0);
                }
              }}
              onPointerCancel={(e) => {
                if (joyPointerIdRef.current === e.pointerId) {
                  joyPointerIdRef.current = null;
                  joyVecRef.current = { dx: 0, dy: 0 };
                  setJoystickVisual(0, 0);
                }
              }}
              className="relative h-[96px] w-[96px] sm:h-24 sm:w-24 rounded-full bg-gradient-to-b from-[#E9DEC8] to-[#D4C4A4] border-2 border-[#264A3D]/35 shadow-[inset_0_4px_10px_rgba(36,35,31,0.2)] flex items-center justify-center touch-none shrink-0"
              aria-label="Joystick gerak pemain"
            >
              <div
                ref={joyKnobRef}
                className="h-11 w-11 rounded-full bg-gradient-to-b from-[#336452] to-[#1D3A2F] border-2 border-[#F4C66A] shadow-md flex items-center justify-center text-[10px] font-black text-[#FFFDF9] pointer-events-none transition-transform duration-75"
              >
                GERAK
              </div>
            </div>

            {/* Compact Mobile Energy/Stamina readout */}
            <div className="sm:hidden flex-1 space-y-1.5 text-[11px] font-extrabold min-w-0">
              <div className="flex items-center justify-between gap-1 text-[#24231F]">
                <span className="truncate">
                  #{hud.activePlayerNum} {hud.activePlayerName}
                </span>
                {hud.chargePct > 0 && <span className="text-[#C81E2B] shrink-0">{hud.chargePct}%</span>}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-[#B45309] shrink-0">Energi {hud.energy}%</span>
                <div className="flex-1 h-2 rounded-full bg-[#24231F]/15 overflow-hidden">
                  <div style={{ width: `${hud.energy}%` }} className="h-full bg-[#F59E0B]" />
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-[#15803D] shrink-0">Stamina</span>
                <div className="flex-1 h-2 rounded-full bg-[#24231F]/15 overflow-hidden">
                  <div style={{ width: `${hud.stamina}%` }} className="h-full bg-[#22C55E]" />
                </div>
              </div>
            </div>
          </div>

          {/* 3D Tactile Multi-Touch Action Buttons (44px+ Thumb Targets!) */}
          <div className="grid grid-cols-3 sm:flex flex-wrap items-center gap-2 w-full sm:w-auto touch-none">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                dispatchAction('pass');
              }}
              className="temu-btn-forest rounded-full px-3 sm:px-3.5 min-h-[42px] py-2 text-[11px] sm:text-xs font-black touch-none"
            >
              Oper / Rebut
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                bolaAudio.unlock();
                e.currentTarget.setPointerCapture?.(e.pointerId);
                chargingShotRef.current = true;
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                if (chargingShotRef.current) {
                  chargingShotRef.current = false;
                  dispatchAction('shoot');
                }
              }}
              onPointerCancel={() => {
                if (chargingShotRef.current) {
                  chargingShotRef.current = false;
                  dispatchAction('shoot');
                }
              }}
              className="temu-btn-primary rounded-full px-3.5 sm:px-4 min-h-[42px] py-2 text-[11px] sm:text-xs font-black touch-none"
            >
              Tembak!
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                dispatchAction('skill');
              }}
              className="temu-btn-secondary rounded-full px-3 min-h-[42px] py-2 text-[11px] sm:text-xs font-extrabold touch-none"
            >
              Gocek
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                bolaAudio.unlock();
                e.currentTarget.setPointerCapture?.(e.pointerId);
                touchSprintRef.current = true;
              }}
              onPointerUp={() => {
                touchSprintRef.current = false;
              }}
              onPointerCancel={() => {
                touchSprintRef.current = false;
              }}
              className="temu-btn-secondary rounded-full px-3 min-h-[42px] py-2 text-[11px] sm:text-xs font-extrabold touch-none"
            >
              Lari
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                dispatchAction('switch');
              }}
              className="temu-btn-secondary rounded-full px-3 min-h-[42px] py-2 text-[11px] sm:text-xs font-extrabold touch-none"
            >
              Ganti
            </button>
            <button
              type="button"
              disabled={!jurusReady}
              onPointerDown={(e) => {
                e.preventDefault();
                if (jurusReady) dispatchAction('jurus');
              }}
              className={`rounded-full px-3 sm:px-3.5 min-h-[42px] py-2 text-[11px] sm:text-xs font-black inline-flex items-center justify-center gap-1 border-2 transition touch-none ${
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
