import * as THREE from 'three';
import type { GoalStyleId, JedaCutsceneKind, KampungTeam, WeatherId } from '../../shared/bolaKampungData';

// World scale: Simulation X ∈ [-500..500], Y ∈ [-230..230], Z >= 0
// Maps to Three.js: worldX = sim.x * S (60m pitch), worldZ = sim.y * S (27.6m), worldY = sim.z * S
const S = 0.06;
const PITCH_W = 1000 * S; // 60
const PITCH_D = 460 * S; // 27.6
const GOAL_HALF_D = 66 * S; // 3.96
const GOAL_H = 56 * S; // 3.36

export type CameraMode3D = 'tv' | 'belakang' | 'dinamis';

export interface RenderPlayer3D {
  id: string;
  team: 0 | 1;
  num: number;
  name: string;
  role: 'gk' | 'def' | 'mid' | 'fwd';
  barefoot?: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  facing: number;
  walkPhase: number;
  kickAnim: number;
  skillTimer: number;
  stunTimer: number;
  diveTimer?: number;
  diveDir?: number;
}

export interface RenderBall3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  jurusColor: string | null;
  trail: { x: number; y: number; z: number; color: string; alpha: number }[];
}

export interface RenderCritter3D {
  kind: 'chicken' | 'duck';
  x: number;
  y: number;
  vx: number;
  vy: number;
  hop: number;
  color: string;
}

export interface JedaCutscene3D {
  kind: JedaCutsceneKind;
  actorId: string;
  progress: number; // 0..1
}

export interface Frame3DInput {
  players: RenderPlayer3D[];
  ball: RenderBall3D;
  critters: RenderCritter3D[];
  ctrlId: string;
  guestCtrlId: string | null;
  cameraMode: CameraMode3D;
  viewerTeam: 0 | 1;
  shakeAmount: number;
  celebrating: boolean;
  jedaCutscene?: JedaCutscene3D | null;
  nowMs: number;
  dt: number;
}

interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  upperBody: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightLeg: THREE.Group;
  rightKnee: THREE.Group;
  leftArm: THREE.Group;
  leftElbow: THREE.Group;
  rightArm: THREE.Group;
  rightElbow: THREE.Group;
  skillHalo: THREE.Mesh;
  smoothYaw: number;
  phaseOffset: number;
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

// ============================================================================
// PROCEDURAL CANVAS TEXTURES (Crisp, Zero External Asset Requests!)
// ============================================================================

function makeSignTexture(
  title: string,
  subtitle: string | null,
  bgHex: string,
  textHex: string,
  accentHex?: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, c.width, c.height);
  if (accentHex) {
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, c.width, 16);
    ctx.fillRect(0, c.height - 16, c.width, 16);
  }
  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 54px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(title, c.width / 2, subtitle ? 64 : 82);
  if (subtitle) {
    ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(subtitle, c.width / 2, 118);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePitchTexture(weather: WeatherId): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Sun-drenched Indonesian kampung grass base (warm golden-green + emerald patches!)
  const baseGreen = weather === 'hujan' ? '#24663B' : weather === 'senja' ? '#4C8B32' : '#58A829';
  ctx.fillStyle = baseGreen;
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle mowed stripes
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 240, 120, 0.09)' : 'rgba(10, 60, 20, 0.08)';
    ctx.fillRect((i * c.width) / stripes, 0, c.width / stripes, c.height);
  }

  // Organic sun-kissed yellow-green & lush deep-green kampung grass mottling (matches reference!)
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 240; i++) {
    const x = rand() * c.width;
    const y = rand() * c.height;
    const rx = 20 + rand() * 75;
    const ry = 14 + rand() * 52;
    const warm = rand() > 0.45;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, rx);
    if (warm) {
      grad.addColorStop(0, weather === 'hujan' ? 'rgba(130,180,90,0.14)' : 'rgba(195,232,62,0.34)');
    } else {
      grad.addColorStop(0, 'rgba(22, 92, 34, 0.28)');
    }
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Worn sandy patches near penalty spots
  for (const px of [58, c.width - 58]) {
    const g = ctx.createRadialGradient(px, c.height / 2, 8, px, c.height / 2, 72);
    g.addColorStop(0, 'rgba(186, 152, 88, 0.36)');
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(px - 80, c.height / 2 - 80, 160, 160);
  }

  // Crisp White Chalk Pitch Markings
  const m = 14;
  ctx.strokeStyle = 'rgba(255, 253, 245, 0.92)';
  ctx.lineWidth = 6;
  ctx.strokeRect(m, m, c.width - m * 2, c.height - m * 2);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(c.width / 2, m);
  ctx.lineTo(c.width / 2, c.height - m);
  ctx.stroke();

  // Center circle & spot
  ctx.beginPath();
  ctx.arc(c.width / 2, c.height / 2, 76, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#FFFDF9';
  ctx.beginPath();
  ctx.arc(c.width / 2, c.height / 2, 7, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes & 6-yard boxes
  const boxW = 152;
  const boxH = 264;
  ctx.strokeRect(m, (c.height - boxH) / 2, boxW, boxH);
  ctx.strokeRect(c.width - m - boxW, (c.height - boxH) / 2, boxW, boxH);

  const smW = 58;
  const smH = 138;
  ctx.strokeRect(m, (c.height - smH) / 2, smW, smH);
  ctx.strokeRect(c.width - m - smW, (c.height - smH) / 2, smW, smH);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeJerseyTexture(
  primary: string,
  secondary: string,
  num: number,
  checkered: boolean
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  if (checkered) {
    const step = 16;
    for (let y = 0; y < 128; y += step) {
      for (let x = 0; x < 128; x += step) {
        ctx.fillStyle = ((x / step + y / step) % 2 === 0) ? primary : '#FFFDF9';
        ctx.fillRect(x, y, step, step);
      }
    }
  } else {
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, 128, 128);
    // Collar & sleeve stripe
    ctx.fillStyle = secondary;
    ctx.fillRect(0, 0, 128, 12);
    ctx.fillRect(0, 114, 128, 14);
  }

  // Bold jersey number
  ctx.fillStyle = checkered ? '#18181B' : secondary;
  ctx.strokeStyle = checkered ? '#FFFFFF' : '#18181B';
  ctx.lineWidth = 5;
  ctx.font = '900 58px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(String(num), 64, 68);
  ctx.fillText(String(num), 64, 68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSoccerBallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#18181B';
  const spots = [
    [32, 32],
    [96, 32],
    [160, 32],
    [224, 32],
    [64, 92],
    [128, 92],
    [192, 92],
    [0, 92],
    [256, 92],
  ];
  for (const [x, y] of spots) {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const px = x + Math.cos(a) * 16;
      const py = y + Math.sin(a) * 16;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// MAIN THREE.JS 3D KAMPUNG WORLD CLASS
// ============================================================================

export class BolaKampung3DWorld {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private resizeObserver: ResizeObserver;
  private container: HTMLElement;

  private playerRigs = new Map<string, PlayerRig>();
  private ctrlRing: THREE.Mesh;
  private ctrlArrow: THREE.Mesh;
  private guestRing: THREE.Mesh;
  private guestArrow: THREE.Mesh;

  private ballMesh: THREE.Mesh;
  private ballShadow: THREE.Mesh;
  private ballJurusAura: THREE.Mesh;
  private trailPool: THREE.Mesh[] = [];

  private critterMeshes: THREE.Group[] = [];
  private spectators: { mesh: THREE.Group; baseY: number; phase: number }[] = [];
  private clouds: THREE.Group[] = [];
  private flagMesh: THREE.Mesh | null = null;
  private rainPoints: THREE.Points | null = null;
  private tahuBulatTruck: THREE.Group | null = null;
  private tahuSoundRing: THREE.Mesh | null = null;
  private esTehProp: THREE.Group;
  private galahProp: THREE.Group;

  private camPos = new THREE.Vector3(0, 18, 25);
  private camLook = new THREE.Vector3(0, 0.5, 0);
  private texturesToDispose: THREE.Texture[] = [];
  private contextLost = false;
  private onContextLost: (e: Event) => void;
  private onContextRestored: () => void;
  private onWindowResize: () => void;

  constructor(
    container: HTMLElement,
    homeTeam: KampungTeam,
    awayTeam: KampungTeam,
    goalStyle: GoalStyleId,
    weather: WeatherId,
    initialPlayers: RenderPlayer3D[]
  ) {
    this.container = container;

    const isMobileGpu =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !isMobileGpu,
      alpha: false,
      powerPreference: isMobileGpu ? 'default' : 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileGpu ? 1.35 : 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = isMobileGpu ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = weather === 'senja' ? 1.05 : weather === 'hujan' ? 0.92 : 1.12;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.onContextLost = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this.onContextRestored = () => {
      this.contextLost = false;
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored, false);

    this.scene = new THREE.Scene();
    const skyHex = weather === 'senja' ? 0xd97757 : weather === 'hujan' ? 0x64748b : 0x76c7ff;
    this.scene.background = new THREE.Color(skyHex);
    this.scene.fog = new THREE.Fog(skyHex, 65, 165);

    const w = Math.max(240, container.clientWidth);
    const h = Math.max(180, container.clientHeight);
    const aspect = w / h;
    // Slightly wider FOV on portrait/narrow phone screens so sidelines stay visible!
    this.camera = new THREE.PerspectiveCamera(aspect < 1.45 ? 52 : 44, aspect, 0.4, 240);
    this.renderer.setSize(w, h, false);

    const applyResize = () => {
      const nw = Math.max(240, container.clientWidth);
      const nh = Math.max(160, container.clientHeight);
      const na = nw / nh;
      this.camera.aspect = na;
      this.camera.fov = na < 1.45 ? 52 : 44;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(nw, nh, false);
    };

    this.resizeObserver = new ResizeObserver(applyResize);
    this.resizeObserver.observe(container);
    this.onWindowResize = () => {
      window.setTimeout(applyResize, 80);
    };
    window.addEventListener('orientationchange', this.onWindowResize);
    window.addEventListener('resize', this.onWindowResize);

    // 1. Lighting (Warm Indonesian Afternoon Sun + Grass Bounce)
    const hemi = new THREE.HemisphereLight(
      weather === 'senja' ? 0xffd5a5 : weather === 'hujan' ? 0xcbd5e1 : 0xdbeafe,
      0x3a6b28,
      weather === 'hujan' ? 0.85 : 1.05
    );
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(
      weather === 'senja' ? 0xffa952 : weather === 'hujan' ? 0x94a3b8 : 0xfff6d6,
      weather === 'hujan' ? 0.9 : 1.85
    );
    sun.position.set(-22, 34, 18);
    sun.castShadow = true;
    const shadowRes = isMobileGpu ? 512 : 1024;
    sun.shadow.mapSize.set(shadowRes, shadowRes);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 115;
    sun.shadow.camera.left = -42;
    sun.shadow.camera.right = 42;
    sun.shadow.camera.top = 28;
    sun.shadow.camera.bottom = -28;
    sun.shadow.bias = -0.0008;
    this.scene.add(sun);

    // 2. Build 360° Kampung Rolling Terrain + Pitch + Grass Tufts
    this.buildTerrainAndPitch(weather);

    // 3. Build 3D Goals (Sandal Swallow / Tiang Bambu / Gawang Jaring)
    this.buildGoal(-1, goalStyle);
    this.buildGoal(1, goalStyle);

    // 4. Build Rich Kampung Landmarks, Warungs, Trees, Flag, Musholla & Spectators
    this.buildKampungWorld(weather);

    // 5. Build 3D Low-Poly Players
    for (const p of initialPlayers) {
      const team = p.team === 0 ? homeTeam : awayTeam;
      const rig = this.buildPlayerRig(p, team, p.team === 1);
      this.playerRigs.set(p.id, rig);
      this.scene.add(rig.root);
    }

    // 6. Controlled Player Yellow Ring + Floating Arrow (+ Cyan for P2 Guest)
    const makeRing = (hex: number) => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.68, 0.9, 28),
        new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.05;
      return m;
    };
    const makeArrow = (hex: number) => {
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.62, 4),
        new THREE.MeshBasicMaterial({ color: hex })
      );
      m.rotation.x = Math.PI;
      return m;
    };
    this.ctrlRing = makeRing(0xfacc15);
    this.ctrlArrow = makeArrow(0xfacc15);
    this.guestRing = makeRing(0x38bdf8);
    this.guestArrow = makeArrow(0x38bdf8);
    this.guestRing.visible = false;
    this.guestArrow.visible = false;
    this.scene.add(this.ctrlRing, this.ctrlArrow, this.guestRing, this.guestArrow);

    // 7. 3D Rolling Soccer Ball + Contact Shadow + Jurus Aura + Trail Pool
    const ballTex = makeSoccerBallTexture();
    this.texturesToDispose.push(ballTex);
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 20, 16),
      new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.42, metalness: 0.05 })
    );
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);

    this.ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.48, 18),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false })
    );
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.03;
    this.scene.add(this.ballShadow);

    this.ballJurusAura = new THREE.Mesh(
      new THREE.SphereGeometry(0.82, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.42, depthWrite: false })
    );
    this.ballJurusAura.visible = false;
    this.scene.add(this.ballJurusAura);

    const trailGeo = new THREE.SphereGeometry(0.36, 10, 8);
    for (let i = 0; i < 18; i++) {
      const tm = new THREE.Mesh(
        trailGeo,
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.5, depthWrite: false })
      );
      tm.visible = false;
      this.trailPool.push(tm);
      this.scene.add(tm);
    }

    // 8. 3D Chickens & Ducks (5 critters for funny pitch parade!)
    const critterSpecs: ['chicken' | 'duck', number][] = [
      ['chicken', 0xfffdf9],
      ['chicken', 0xea580c],
      ['duck', 0xfef08a],
      ['chicken', 0xfffdf9],
      ['duck', 0xfef08a],
    ];
    for (const [kind, col] of critterSpecs) {
      const cMesh = this.buildCritter(kind, col);
      this.critterMeshes.push(cMesh);
      this.scene.add(cMesh);
    }

    // 8b. 3D Cutscene Props: Es Teh Solo Plastikan + Pink Straw & Galah Bambu Pak RT
    this.esTehProp = new THREE.Group();
    const teaBag = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.44, 8),
      new THREE.MeshLambertMaterial({ color: 0xb45309, transparent: true, opacity: 0.92 })
    );
    const plasticTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.17, 0.16, 8),
      new THREE.MeshLambertMaterial({ color: 0xfffdf9, transparent: true, opacity: 0.72 })
    );
    plasticTop.position.y = 0.28;
    const pinkStraw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6),
      new THREE.MeshBasicMaterial({ color: 0xf472b6 })
    );
    pinkStraw.position.set(0.04, 0.36, 0);
    pinkStraw.rotation.z = -0.22;
    this.esTehProp.add(teaBag, plasticTop, pinkStraw);
    this.esTehProp.visible = false;
    this.scene.add(this.esTehProp);

    this.galahProp = new THREE.Group();
    const bambooPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.07, 4.6, 8),
      new THREE.MeshLambertMaterial({ color: 0xc2a159 })
    );
    bambooPole.position.y = 2.3;
    this.galahProp.add(bambooPole);
    this.galahProp.visible = false;
    this.scene.add(this.galahProp);

    // 9. Optional 3D Falling Rain Particles
    if (weather === 'hujan') {
      const count = 420;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 90;
        positions[i * 3 + 1] = Math.random() * 28;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 60;
      }
      const rainGeo = new THREE.BufferGeometry();
      rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      this.rainPoints = new THREE.Points(
        rainGeo,
        new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.24, transparent: true, opacity: 0.68 })
      );
      this.scene.add(this.rainPoints);
    }
  }

  private buildTerrainAndPitch(weather: WeatherId) {
    // Surrounding 360° rolling kampung meadow & distant hills
    const terrainGeo = new THREE.PlaneGeometry(240, 200, 48, 40);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // Keep pitch + immediate sidelines flat (|x| < 38, |z| < 21)
      const dx = Math.max(0, Math.abs(x) - 36);
      const dz = Math.max(0, Math.abs(z) - 20);
      const edge = Math.hypot(dx, dz);
      const hill =
        edge > 0
          ? Math.min(14, edge * 0.22) *
            (0.65 + 0.35 * Math.sin(x * 0.06) * Math.cos(z * 0.07) + 0.2 * Math.sin((x + z) * 0.04))
          : 0;
      pos.setY(i, hill - 0.06);
    }
    terrainGeo.computeVertexNormals();
    const terrainMat = new THREE.MeshLambertMaterial({
      color: weather === 'hujan' ? 0x2a6637 : weather === 'senja' ? 0x5c962b : 0x6cb828,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // Main Flat 3D Pitch Surface with Procedural Sunlit Grass + Chalk Lines
    const pitchTex = makePitchTexture(weather);
    this.texturesToDispose.push(pitchTex);
    const pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(PITCH_W + 2.2, PITCH_D + 2.2),
      new THREE.MeshLambertMaterial({ map: pitchTex })
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.y = 0.01;
    pitch.receiveShadow = true;
    this.scene.add(pitch);

    // Scattered 3D Low-Poly Grass Tufts across the field (InstancedMesh -> 1 draw call!)
    const tuftGeo = new THREE.ConeGeometry(0.14, 0.42, 3);
    const tuftMat = new THREE.MeshLambertMaterial({ color: 0x3b8724 });
    const tuftCount = 130;
    const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < tuftCount; i++) {
      dummy.position.set((Math.random() - 0.5) * 66, 0.16, (Math.random() - 0.5) * 32);
      dummy.rotation.set(0, Math.random() * Math.PI, (Math.random() - 0.5) * 0.3);
      const sc = 0.7 + Math.random() * 0.7;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      tufts.setMatrixAt(i, dummy.matrix);
    }
    this.scene.add(tufts);
  }

  private buildGoal(side: -1 | 1, style: GoalStyleId) {
    const gx = side * (PITCH_W / 2);
    const group = new THREE.Group();

    if (style === 'sandal-swallow') {
      // GIANT ICONIC SANDAL SWALLOW FLIP-FLOPS STACKED ON BOTH POSTS!
      for (const [idx, gz] of [-GOAL_HALF_D, GOAL_HALF_D].entries()) {
        const stack = new THREE.Group();
        stack.position.set(gx, 0, gz);
        const strapColor = idx === 0 ? 0x1d4ed8 : 0xdc2626;
        // Stack 2 pairs of flip-flops vertically like the screenshot!
        for (let k = 0; k < 2; k++) {
          const sole = new THREE.Mesh(
            new THREE.BoxGeometry(0.62, 0.24, 1.35),
            new THREE.MeshLambertMaterial({ color: 0xffffff })
          );
          sole.position.y = 0.14 + k * 0.36;
          sole.rotation.y = side * (k === 0 ? 0.18 : -0.15);
          sole.castShadow = true;
          stack.add(sole);

          const strap = new THREE.Mesh(
            new THREE.TorusGeometry(0.26, 0.06, 6, 12, Math.PI),
            new THREE.MeshLambertMaterial({ color: strapColor })
          );
          strap.position.set(0, 0.26 + k * 0.36, 0.12);
          strap.rotation.y = Math.PI / 2;
          stack.add(strap);
        }
        // Standing Swallow Sandal upright behind stack for clear visibility!
        const upright = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 1.45, 0.62),
          new THREE.MeshLambertMaterial({ color: 0xffffff })
        );
        upright.position.set(side * 0.25, 0.72, 0);
        upright.castShadow = true;
        stack.add(upright);

        const upStrap = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.55, 0.16),
          new THREE.MeshLambertMaterial({ color: strapColor })
        );
        upStrap.position.set(side * 0.25, 0.9, 0);
        stack.add(upStrap);

        group.add(stack);
      }
      this.scene.add(group);
      return;
    }

    const postColor = style === 'tiang-bambu' ? 0xc2a159 : 0xffffff;
    const postMat = new THREE.MeshLambertMaterial({ color: postColor });
    const postGeo = new THREE.CylinderGeometry(0.14, 0.16, GOAL_H, 8);

    const p1 = new THREE.Mesh(postGeo, postMat);
    p1.position.set(gx, GOAL_H / 2, -GOAL_HALF_D);
    p1.castShadow = true;
    const p2 = new THREE.Mesh(postGeo, postMat);
    p2.position.set(gx, GOAL_H / 2, GOAL_HALF_D);
    p2.castShadow = true;

    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, GOAL_HALF_D * 2 + 0.3, 8), postMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(gx, GOAL_H, 0);
    bar.castShadow = true;
    group.add(p1, p2, bar);

    if (style === 'gawang-jaring') {
      const depth = 2.4;
      const netMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        wireframe: true,
        transparent: true,
        opacity: 0.48,
      });
      const backNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_HALF_D * 2, GOAL_H, 10, 6), netMat);
      backNet.rotation.y = Math.PI / 2;
      backNet.position.set(gx + side * depth, GOAL_H / 2, 0);

      const topNet = new THREE.Mesh(new THREE.PlaneGeometry(depth, GOAL_HALF_D * 2, 4, 10), netMat);
      topNet.rotation.x = Math.PI / 2;
      topNet.position.set(gx + side * (depth / 2), GOAL_H, 0);

      const sideNetGeo = new THREE.PlaneGeometry(depth, GOAL_H, 4, 6);
      const leftNet = new THREE.Mesh(sideNetGeo, netMat);
      leftNet.position.set(gx + side * (depth / 2), GOAL_H / 2, -GOAL_HALF_D);
      const rightNet = new THREE.Mesh(sideNetGeo, netMat);
      rightNet.position.set(gx + side * (depth / 2), GOAL_H / 2, GOAL_HALF_D);
      group.add(backNet, topNet, leftNet, rightNet);
    }

    this.scene.add(group);
  }

  private addTree(x: number, z: number, style: 'green' | 'autumn' | 'palm') {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    if (style === 'palm') {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.42, 8.5, 6),
        new THREE.MeshLambertMaterial({ color: 0x7c5332 })
      );
      trunk.position.y = 4.2;
      trunk.rotation.z = 0.08;
      trunk.castShadow = true;
      g.add(trunk);

      const frondMat = new THREE.MeshLambertMaterial({ color: 0x2e8b3c });
      for (let i = 0; i < 6; i++) {
        const frond = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 0.75), frondMat);
        const ang = (i * Math.PI * 2) / 6;
        frond.position.set(0.35 + Math.cos(ang) * 1.4, 8.3, Math.sin(ang) * 1.4);
        frond.rotation.y = -ang;
        frond.rotation.z = -0.32;
        g.add(frond);
      }
    } else {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.7, 5.2, 6),
        new THREE.MeshLambertMaterial({ color: 0x5c3d22 })
      );
      trunk.position.y = 2.6;
      trunk.castShadow = true;
      g.add(trunk);

      const leafColor = style === 'autumn' ? 0xd97706 : 0x227a34;
      const leafColor2 = style === 'autumn' ? 0xf59e0b : 0x3da337;
      const clusters = [
        [0, 6.2, 0, 2.6, leafColor],
        [-1.6, 5.4, 0.8, 1.9, leafColor2],
        [1.7, 5.6, -0.6, 2.0, leafColor2],
        [0.2, 7.6, 0.3, 1.8, leafColor],
      ] as const;
      for (const [cx, cy, cz, r, col] of clusters) {
        const crown = new THREE.Mesh(
          new THREE.DodecahedronGeometry(r, 0),
          new THREE.MeshLambertMaterial({ color: col })
        );
        crown.position.set(cx, cy, cz);
        crown.castShadow = true;
        g.add(crown);
      }
    }

    this.scene.add(g);
  }

  private addWarung(
    x: number,
    z: number,
    title: string,
    bodyHex: number,
    roofHex: number,
    signBg: string,
    signText: string,
    hasSachets = false
  ) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 1.3, 1.8),
      new THREE.MeshLambertMaterial({ color: bodyHex })
    );
    counter.position.y = 0.65;
    counter.castShadow = true;
    g.add(counter);

    const poleMat = new THREE.MeshLambertMaterial({ color: 0x4b3520 });
    for (const [px, pz] of [
      [-1.9, -0.75],
      [1.9, -0.75],
      [-1.9, 0.75],
      [1.9, 0.75],
    ]) {
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.8, 0.16), poleMat);
      pole.position.set(px, 1.4, pz);
      g.add(pole);
    }

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 0.25, 2.5),
      new THREE.MeshLambertMaterial({ color: roofHex })
    );
    roof.position.y = 2.85;
    roof.rotation.x = 0.12;
    roof.castShadow = true;
    g.add(roof);

    const signTex = makeSignTexture(title, null, signBg, signText);
    this.texturesToDispose.push(signTex);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.1, 0.85),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sign.position.set(0, 2.65, 1.28);
    g.add(sign);

    if (hasSachets) {
      const cols = [0xdc2626, 0x16a34a, 0xf59e0b, 0x2563eb, 0xea580c];
      for (let i = 0; i < 10; i++) {
        const s = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.36, 0.08),
          new THREE.MeshLambertMaterial({ color: cols[i % cols.length] })
        );
        s.position.set(-1.6 + i * 0.35, 2.05, 0.92);
        g.add(s);
      }
    }

    this.scene.add(g);
  }

  private buildKampungWorld(weather: WeatherId) {
    // 1. KOPDES MERAH PUTIH Building + Waving Indonesian Flag (Back-Right)
    {
      const kop = new THREE.Group();
      kop.position.set(16, 0, -21);

      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(10.5, 4.6, 5.5),
        new THREE.MeshLambertMaterial({ color: 0xfaf7f0 })
      );
      wall.position.y = 2.3;
      wall.castShadow = true;
      wall.receiveShadow = true;
      kop.add(wall);

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(11.4, 0.6, 6.2),
        new THREE.MeshLambertMaterial({ color: 0xc81e2b })
      );
      roof.position.y = 4.9;
      roof.castShadow = true;
      kop.add(roof);

      const signTex = makeSignTexture('KOPDES MERAH PUTIH', 'Koperasi Desa · Sembako', '#C81E2B', '#FFFFFF');
      this.texturesToDispose.push(signTex);
      const board = new THREE.Mesh(
        new THREE.PlaneGeometry(9.6, 2.2),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      board.position.set(0, 3.6, 2.8);
      kop.add(board);

      // Door & windows
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 2.2, 0.15),
        new THREE.MeshLambertMaterial({ color: 0x3b2617 })
      );
      door.position.set(0, 1.1, 2.78);
      kop.add(door);

      this.scene.add(kop);

      // Flagpole + Waving Merah Putih!
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.1, 10.5, 6),
        new THREE.MeshLambertMaterial({ color: 0xe5e7eb })
      );
      pole.position.set(24.5, 5.25, -18.5);
      this.scene.add(pole);

      const fc = document.createElement('canvas');
      fc.width = 128;
      fc.height = 80;
      const fctx = fc.getContext('2d')!;
      fctx.fillStyle = '#DC2626';
      fctx.fillRect(0, 0, 128, 40);
      fctx.fillStyle = '#FFFFFF';
      fctx.fillRect(0, 40, 128, 40);
      const fTex = new THREE.CanvasTexture(fc);
      fTex.colorSpace = THREE.SRGBColorSpace;
      this.texturesToDispose.push(fTex);
      this.flagMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 1.5, 6, 2),
        new THREE.MeshLambertMaterial({ map: fTex, side: THREE.DoubleSide })
      );
      this.flagMesh.position.set(25.8, 9.6, -18.5);
      this.scene.add(this.flagMesh);
    }

    // 2. Green-Domed MUSHOLLA Behind Far Right Goal (Visible in Screenshot 2 & 3!)
    {
      const m = new THREE.Group();
      m.position.set(39, 0, -2.5);
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 3.8, 6.8),
        new THREE.MeshLambertMaterial({ color: 0xf5f5f0 })
      );
      body.position.y = 1.9;
      body.castShadow = true;
      m.add(body);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(5.6, 2.4, 4),
        new THREE.MeshLambertMaterial({ color: 0x264a3d })
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 4.9;
      roof.castShadow = true;
      m.add(roof);

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.4, 12, 10),
        new THREE.MeshLambertMaterial({ color: 0x15803d })
      );
      dome.position.y = 6.2;
      m.add(dome);
      this.scene.add(m);
    }

    // 3. Traditional Kampung Brick House + Joglo Angkringan (Back-Left & Center)
    {
      const house = new THREE.Group();
      house.position.set(-28, 0, -18);
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(8.2, 3.8, 6.2),
        new THREE.MeshLambertMaterial({ color: 0x9c5533 })
      );
      wall.position.y = 1.9;
      wall.castShadow = true;
      house.add(wall);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(6.6, 2.8, 4),
        new THREE.MeshLambertMaterial({ color: 0x6b2f1a })
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 5.1;
      roof.castShadow = true;
      house.add(roof);
      this.scene.add(house);
    }

    // 4. Iconic Street-Food Stalls Lining the Touchline!
    this.addWarung(-18, -17.5, 'MAINAN ANAK', 0x9333ea, 0xfacc15, '#7C3AED', '#FEF08A');
    this.addWarung(-10, -17.5, 'ES TEH SOLO', 0x0f766e, 0x38bdf8, '#0E7490', '#FFFFFF');
    this.addWarung(-2.5, -17.5, 'ANGKRINGAN', 0x78350f, 0xea580c, '#EA580C', '#FFFDF9');
    this.addWarung(5.5, -17.5, 'WARMINDO', 0xd97706, 0xc81e2b, '#FACC15', '#B91C1C', true);

    // 5. TAHU BULAT Black Pickup Truck!
    {
      const truck = new THREE.Group();
      truck.position.set(14, 0, -16.8);
      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 1.3, 1.9),
        new THREE.MeshLambertMaterial({ color: 0x18181b })
      );
      bed.position.set(0.6, 0.95, 0);
      bed.castShadow = true;
      truck.add(bed);
      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 1.8, 1.85),
        new THREE.MeshLambertMaterial({ color: 0x27272a })
      );
      cab.position.set(-1.8, 1.2, 0);
      cab.castShadow = true;
      truck.add(cab);
      const tbTex = makeSignTexture('TAHU BULAT', null, '#F59E0B', '#18181B');
      this.texturesToDispose.push(tbTex);
      const banner = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 0.85),
        new THREE.MeshBasicMaterial({ map: tbTex })
      );
      banner.position.set(0.6, 2.25, 0.96);
      truck.add(banner);
      const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10);
      wheelGeo.rotateX(Math.PI / 2);
      const wheelMat = new THREE.MeshLambertMaterial({ color: 0x09090b });
      for (const [wx, wz] of [
        [-1.6, 0.95],
        [1.6, 0.95],
        [-1.6, -0.95],
        [1.6, -0.95],
      ]) {
        const wh = new THREE.Mesh(wheelGeo, wheelMat);
        wh.position.set(wx, 0.42, wz);
        truck.add(wh);
      }
      // Roof TOA loudspeaker + pulsing golden soundwave ring!
      const toa = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.52, 8),
        new THREE.MeshLambertMaterial({ color: 0xf5f5f5 })
      );
      toa.rotation.z = -Math.PI / 2;
      toa.position.set(-1.5, 2.35, 0);
      truck.add(toa);

      const sRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.8, 0.08, 8, 22),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85 })
      );
      sRing.position.set(-1.5, 2.4, 0.5);
      sRing.visible = false;
      truck.add(sRing);
      this.tahuSoundRing = sRing;
      this.tahuBulatTruck = truck;
      this.scene.add(truck);
    }

    // 6. Trees & Coconut Palms around the whole 360° perimeter
    this.addTree(-22, -24, 'autumn');
    this.addTree(-12, -25, 'green');
    this.addTree(8, -24, 'autumn');
    this.addTree(28, -22, 'green');
    this.addTree(36, -14, 'palm');
    this.addTree(41, 9, 'green');
    this.addTree(34, 17, 'palm');
    this.addTree(-36, -6, 'green');
    this.addTree(-38, 10, 'palm');
    this.addTree(14, 24, 'palm');
    this.addTree(-16, 25, 'green');

    // 7. Cheering Kampung Spectators in Sarung / Peci / Hijab
    const shirtCols = [0xc81e2b, 0x1d4ed8, 0x15803d, 0xea580c, 0x9333ea, 0xf59e0b, 0xec4899, 0x0f766e];
    for (let i = 0; i < 24; i++) {
      const sp = new THREE.Group();
      const sideX = -25 + i * 2.25 + (i % 2) * 0.4;
      const sideZ = -15.3 - (i % 3) * 0.65;
      sp.position.set(sideX, 0, sideZ);

      const sarung = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.95, 0.42),
        new THREE.MeshLambertMaterial({ color: shirtCols[(i + 3) % shirtCols.length] })
      );
      sarung.position.y = 0.48;
      sarung.castShadow = true;
      sp.add(sarung);

      const torso = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.72, 0.44),
        new THREE.MeshLambertMaterial({ color: shirtCols[i % shirtCols.length] })
      );
      torso.position.y = 1.28;
      torso.castShadow = true;
      sp.add(torso);

      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 10, 8),
        new THREE.MeshLambertMaterial({ color: 0xd6a074 })
      );
      head.position.y = 1.92;
      sp.add(head);

      if (i % 3 === 0) {
        // Peci
        const peci = new THREE.Mesh(
          new THREE.CylinderGeometry(0.29, 0.31, 0.22, 8),
          new THREE.MeshLambertMaterial({ color: 0x18181b })
        );
        peci.position.y = 2.18;
        sp.add(peci);
      }

      this.spectators.push({ mesh: sp, baseY: 0, phase: i * 0.7 });
      this.scene.add(sp);
    }

    // 8. Fluffy Painted Clouds in the Sky
    const cloudMat = new THREE.MeshBasicMaterial({
      color: weather === 'hujan' ? 0x94a3b8 : weather === 'senja' ? 0xffdfc2 : 0xffffff,
      transparent: true,
      opacity: 0.88,
    });
    for (let i = 0; i < 10; i++) {
      const cl = new THREE.Group();
      cl.position.set(-70 + i * 16, 26 + (i % 3) * 4, -48 - (i % 3) * 14);
      for (const [ox, oy, oz, r] of [
        [0, 0, 0, 3.6],
        [3.1, -0.4, 0.5, 2.8],
        [-3.0, -0.5, -0.3, 2.7],
      ]) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
        puff.position.set(ox, oy, oz);
        puff.scale.set(1.3, 0.65, 0.9);
        cl.add(puff);
      }
      this.clouds.push(cl);
      this.scene.add(cl);
    }
  }

  private buildPlayerRig(p: RenderPlayer3D, team: KampungTeam, checkeredAway: boolean): PlayerRig {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const upperBody = new THREE.Group();
    upperBody.position.y = 1.02; // Waist pivot for natural lean, twist & breathing
    body.add(upperBody);

    const skinMat = new THREE.MeshLambertMaterial({ color: 0xd89f72 });
    const shortsMat = new THREE.MeshLambertMaterial({ color: team.shorts });
    const shoeMat = new THREE.MeshLambertMaterial({ color: p.barefoot ? 0xd89f72 : 0x18181b });
    const gloveMat = new THREE.MeshLambertMaterial({ color: 0xfffdf9 });
    const isGk = p.role === 'gk';

    const jerseyTex = makeJerseyTexture(
      isGk ? '#B4F02B' : team.primary,
      isGk ? '#18181B' : team.secondary,
      p.num,
      checkeredAway && !isGk
    );
    this.texturesToDispose.push(jerseyTex);
    const jerseyMat = new THREE.MeshLambertMaterial({ map: jerseyTex });

    // Pelvis / Shorts at hip height
    const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.42, 0.44), shortsMat);
    shorts.position.y = 0.88;
    shorts.castShadow = true;
    body.add(shorts);

    // Torso attached to upperBody waist pivot
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.9, 0.44), jerseyMat);
    torso.position.y = 0.46;
    torso.castShadow = true;
    upperBody.add(torso);

    // Head Group (can independently turn to track the ball!)
    const headGroup = new THREE.Group();
    headGroup.position.y = 1.3;
    upperBody.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), skinMat);
    head.castShadow = true;
    headGroup.add(head);

    // Expressive eyes on front (+Z)
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x18181b });
    const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), eyeMat);
    leftEye.position.set(-0.15, 0.04, 0.41);
    const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), eyeMat);
    rightEye.position.set(0.15, 0.04, 0.41);
    headGroup.add(leftEye, rightEye);

    // Hair cap (mix of dark hair & grey-haired bapak-bapak!)
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.47, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
      new THREE.MeshLambertMaterial({ color: p.num % 4 === 0 ? 0x9ca3af : 0x1c1917 })
    );
    hair.position.y = 0.04;
    headGroup.add(hair);

    // Red headband for Goalkeeper & star players
    if (isGk || p.num === 4) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, 0.13, 12),
        new THREE.MeshLambertMaterial({ color: 0xdc2626 })
      );
      band.position.y = 0.1;
      headGroup.add(band);
    }

    // 2-Joint Articulated Legs (Hip + Bending Knee + Foot)
    const makeLeg = (xOff: number) => {
      const hip = new THREE.Group();
      hip.position.set(xOff, 0.72, 0);

      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.24), skinMat);
      thigh.position.y = -0.17;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.34;
      hip.add(knee);

      const shin = new THREE.Mesh(
        new THREE.BoxGeometry(0.21, 0.32, 0.21),
        p.barefoot ? skinMat : new THREE.MeshLambertMaterial({ color: isGk ? 0x18181b : team.secondary })
      );
      shin.position.y = -0.16;
      shin.castShadow = true;

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.36), shoeMat);
      foot.position.set(0, -0.34, 0.07);
      foot.castShadow = true;
      knee.add(shin, foot);

      return { hip, knee };
    };
    const lLeg = makeLeg(-0.2);
    const rLeg = makeLeg(0.2);
    body.add(lLeg.hip, rLeg.hip);

    // 2-Joint Articulated Arms (Shoulder + Bending Elbow + Hand / Goalkeeper Gloves!)
    const makeArm = (xOff: number) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(xOff, 0.82, 0);

      const sleeve = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.34, 0.23),
        new THREE.MeshLambertMaterial({ color: isGk ? 0xb4f02b : team.primary })
      );
      sleeve.position.y = -0.15;
      sleeve.castShadow = true;
      shoulder.add(sleeve);

      const elbow = new THREE.Group();
      elbow.position.y = -0.32;
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.34, 0.17), skinMat);
      forearm.position.y = -0.17;
      forearm.castShadow = true;
      elbow.add(forearm);

      if (isGk) {
        // Chunky padded white & crimson Goalkeeper Gloves!
        const glove = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.26), gloveMat);
        glove.position.y = -0.38;
        glove.castShadow = true;
        const cuff = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.08, 0.22),
          new THREE.MeshLambertMaterial({ color: 0xdc2626 })
        );
        cuff.position.y = -0.27;
        elbow.add(glove, cuff);
      } else {
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), skinMat);
        hand.position.y = -0.35;
        elbow.add(hand);
      }

      return { shoulder, elbow };
    };
    const lArm = makeArm(-0.48);
    const rArm = makeArm(0.48);
    upperBody.add(lArm.shoulder, rArm.shoulder);

    // Skill dribble golden spin ring
    const skillHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.07, 8, 22),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    skillHalo.rotation.x = Math.PI / 2;
    skillHalo.position.y = 1.1;
    skillHalo.visible = false;
    body.add(skillHalo);

    return {
      root,
      body,
      upperBody,
      headGroup,
      leftLeg: lLeg.hip,
      leftKnee: lLeg.knee,
      rightLeg: rLeg.hip,
      rightKnee: rLeg.knee,
      leftArm: lArm.shoulder,
      leftElbow: lArm.elbow,
      rightArm: rArm.shoulder,
      rightElbow: rArm.elbow,
      skillHalo,
      smoothYaw: Math.PI / 2 - p.facing,
      phaseOffset: p.num * 0.63,
    };
  }

  private buildCritter(kind: 'chicken' | 'duck', bodyHex: number): THREE.Group {
    const g = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: bodyHex });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.36, 0.36), mat);
    body.position.y = 0.32;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.24), mat);
    head.position.set(0.26, 0.54, 0);
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.18, 4),
      new THREE.MeshLambertMaterial({ color: 0xf59e0b })
    );
    beak.rotation.z = -Math.PI / 2;
    beak.position.set(0.46, 0.52, 0);
    g.add(body, head, beak);

    if (kind === 'chicken') {
      const comb = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.12, 0.08),
        new THREE.MeshLambertMaterial({ color: 0xdc2626 })
      );
      comb.position.set(0.26, 0.72, 0);
      g.add(comb);
    }
    return g;
  }

  public render(input: Frame3DInput): void {
    const { players, ball, critters, ctrlId, guestCtrlId, cameraMode, viewerTeam, shakeAmount, celebrating, nowMs, dt } =
      input;

    // 1. Update All 10 Fluid 2-Joint Articulated 3D Players & Expressive Goalkeepers!
    let ctrlPlayer: RenderPlayer3D | null = null;
    const tSec = nowMs * 0.001;
    const smoothLerp = Math.min(1, dt * 15);

    for (const p of players) {
      const rig = this.playerRigs.get(p.id);
      if (!rig) continue;
      const wx = p.x * S;
      const wz = p.y * S;
      const wy = p.z * S;
      const spd = Math.hypot(p.vx, p.vy);
      const speedNorm = Math.min(1.25, spd / 185);
      const isGk = p.role === 'gk';

      // Smooth angular facing (GK always faces outward toward the ball!)
      const desiredFacing = isGk
        ? Math.atan2(ball.y - p.y, ball.x - p.x)
        : p.facing;
      const targetYaw = Math.PI / 2 - desiredFacing;
      rig.smoothYaw = lerpAngle(rig.smoothYaw, targetYaw, Math.min(1, dt * 13));

      // Compute turn angular delta for natural banking into turns
      let turnDelta = ((targetYaw - rig.smoothYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (turnDelta < -Math.PI) turnDelta += Math.PI * 2;

      rig.root.position.set(wx, wy, wz);

      // Default neutral pose targets
      let bodyY = 0;
      let bodyRotX = 0;
      let bodyRotZ = 0;
      let upperRotX = 0;
      let upperRotY = 0;
      let lHipX = 0;
      let lKneeX = 0;
      let rHipX = 0;
      let rKneeX = 0;
      let lArmX = 0;
      let lArmZ = 0.14;
      let lElbowX = -0.22;
      let rArmX = 0;
      let rArmZ = -0.14;
      let rElbowX = -0.22;

      const diveTimer = p.diveTimer ?? 0;
      const diveDir = p.diveDir ?? 1;

      if (isGk && diveTimer > 0) {
        // === DRAMATIC GOALKEEPER MID-AIR SIDEWAYS DIVING SAVE ===
        const prog = 1 - Math.min(1, diveTimer / 0.58);
        const arc = Math.sin(prog * Math.PI);
        bodyY = 0.25 + arc * 1.15;
        bodyRotZ = diveDir * arc * 1.32;
        bodyRotX = 0.18;
        // Outstretched diving arms reaching overhead for the ball!
        lArmX = -2.65;
        rArmX = -2.65;
        lArmZ = 0.22;
        rArmZ = -0.22;
        lElbowX = -0.12;
        rElbowX = -0.12;
        lHipX = 0.35;
        rHipX = -0.2;
        lKneeX = 0.65;
        rKneeX = 0.45;
      } else if (celebrating && p.z > 1.5) {
        // === GOAL CELEBRATION "SIUUU!" MID-AIR SPIN & WIDE ARMS ===
        bodyY = 0.1;
        upperRotX = -0.22; // Proud arched chest
        lArmZ = 1.95;
        rArmZ = -1.95;
        lArmX = -0.35;
        rArmX = -0.35;
        lElbowX = -0.15;
        rElbowX = -0.15;
        lHipX = -0.28;
        rHipX = -0.28;
        lKneeX = 0.55;
        rKneeX = 0.55;
      } else if (p.stunTimer > 0) {
        // === STUMBLED / TACKLED KNOCKBACK ===
        const wob = Math.sin(tSec * 24) * 0.24;
        upperRotX = -0.34;
        bodyRotZ = wob;
        lArmX = -1.1;
        rArmX = -1.1;
        lArmZ = 0.65;
        rArmZ = -0.65;
        lKneeX = 0.32;
        rKneeX = 0.32;
      } else if (isGk) {
        // === ATHLETIC GOALKEEPER READY CROUCH & SIDE-SHUFFLE ===
        const alertBob = Math.sin(tSec * 6.5 + rig.phaseOffset) * 0.05;
        const shuffle = spd > 10 ? Math.sin(p.walkPhase * 1.15) : 0;
        bodyY = -0.16 + Math.abs(shuffle) * 0.08 + alertBob;
        upperRotX = 0.28; // Athletic forward crouch lean
        lHipX = -0.38 + shuffle * 0.32;
        rHipX = -0.38 - shuffle * 0.32;
        lKneeX = 0.72;
        rKneeX = 0.72;
        // Gloved hands held out wide & ready at chest/waist!
        lArmX = -0.82;
        rArmX = -0.82;
        lArmZ = 0.52;
        rArmZ = -0.52;
        lElbowX = -0.78;
        rElbowX = -0.78;
      } else if (spd > 12) {
        // === FLUID 2-JOINT RUNNING CYCLE (Bending Knees + Pumping Elbows + Stride Bounce) ===
        const s = Math.sin(p.walkPhase);
        const c = Math.cos(p.walkPhase);
        bodyY = Math.abs(s) * 0.14 * speedNorm;
        upperRotX = 0.16 + speedNorm * 0.14; // Forward sprint lean
        upperRotY = -s * 0.18 * speedNorm; // Natural shoulder counter-twist!
        bodyRotZ = Math.max(-0.22, Math.min(0.22, turnDelta * 0.5)); // Banking into turns!

        const strideAmp = 0.62 + speedNorm * 0.32;
        lHipX = s * strideAmp;
        rHipX = -s * strideAmp;
        // Knees bend naturally as each leg lifts behind & swings through!
        lKneeX = Math.max(0.08, (c * 0.5 + 0.55) * 0.92 * speedNorm);
        rKneeX = Math.max(0.08, (-c * 0.5 + 0.55) * 0.92 * speedNorm);

        // Opposite-phase arm pump with bent elbows!
        lArmX = -s * 0.72 * speedNorm;
        rArmX = s * 0.72 * speedNorm;
        lArmZ = 0.18;
        rArmZ = -0.18;
        lElbowX = -0.78 - Math.max(0, -s) * 0.35;
        rElbowX = -0.78 - Math.max(0, s) * 0.35;
      } else {
        // === RELAXED BREATHING IDLE STANCE (Never Frozen!) ===
        const breath = Math.sin(tSec * 2.8 + rig.phaseOffset);
        bodyY = breath * 0.025;
        upperRotX = 0.06 + breath * 0.02;
        lKneeX = 0.12;
        rKneeX = 0.12;
        lArmZ = 0.16 + breath * 0.03;
        rArmZ = -0.16 - breath * 0.03;
        lElbowX = -0.25;
        rElbowX = -0.25;
      }

      // === 2-PHASE KICK ANIMATION OVERLAY (Wind-Up Backswing -> Follow-Through Snap!) ===
      if (p.kickAnim > 0) {
        const kProg = 1 - p.kickAnim / 0.22;
        if (kProg < 0.35) {
          // Wind-up backswing
          rHipX = 0.85;
          rKneeX = 1.1;
          upperRotY = -0.35;
          lArmX = -0.55;
        } else {
          // Explosive strike follow-through
          rHipX = -1.28;
          rKneeX = 0.15;
          upperRotY = 0.42;
          upperRotX = -0.1;
          lArmZ = 0.85;
          rArmX = 0.45;
        }
      }

      // Apply smooth interpolated rotations to rig joints
      const spinExtra = p.skillTimer > 0 ? (1 - p.skillTimer / 0.45) * Math.PI * 2 : 0;
      rig.body.rotation.y = rig.smoothYaw + spinExtra;
      rig.body.position.y += (bodyY - rig.body.position.y) * smoothLerp;
      rig.body.rotation.x += (bodyRotX - rig.body.rotation.x) * smoothLerp;
      rig.body.rotation.z += (bodyRotZ - rig.body.rotation.z) * smoothLerp;

      rig.upperBody.rotation.x += (upperRotX - rig.upperBody.rotation.x) * smoothLerp;
      rig.upperBody.rotation.y += (upperRotY - rig.upperBody.rotation.y) * smoothLerp;

      rig.leftLeg.rotation.x += (lHipX - rig.leftLeg.rotation.x) * smoothLerp;
      rig.leftKnee.rotation.x += (lKneeX - rig.leftKnee.rotation.x) * smoothLerp;
      rig.rightLeg.rotation.x += (rHipX - rig.rightLeg.rotation.x) * smoothLerp;
      rig.rightKnee.rotation.x += (rKneeX - rig.rightKnee.rotation.x) * smoothLerp;

      rig.leftArm.rotation.x += (lArmX - rig.leftArm.rotation.x) * smoothLerp;
      rig.leftArm.rotation.z += (lArmZ - rig.leftArm.rotation.z) * smoothLerp;
      rig.leftElbow.rotation.x += (lElbowX - rig.leftElbow.rotation.x) * smoothLerp;
      rig.rightArm.rotation.x += (rArmX - rig.rightArm.rotation.x) * smoothLerp;
      rig.rightArm.rotation.z += (rArmZ - rig.rightArm.rotation.z) * smoothLerp;
      rig.rightElbow.rotation.x += (rElbowX - rig.rightElbow.rotation.x) * smoothLerp;

      // Subtle Head Tracking toward the Ball!
      const ballYaw = Math.PI / 2 - Math.atan2(ball.y - p.y, ball.x - p.x);
      let headRel = ((ballYaw - rig.smoothYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (headRel < -Math.PI) headRel += Math.PI * 2;
      const clampedHeadY = Math.max(-0.55, Math.min(0.55, headRel));
      rig.headGroup.rotation.y += (clampedHeadY - rig.headGroup.rotation.y) * Math.min(1, dt * 8);

      rig.skillHalo.visible = p.skillTimer > 0;
      if (p.skillTimer > 0) rig.skillHalo.rotation.z += dt * 12;

      if (p.id === ctrlId) {
        ctrlPlayer = p;
        this.ctrlRing.position.set(wx, 0.05, wz);
        this.ctrlArrow.position.set(wx, wy + 3.45 + Math.sin(nowMs * 0.008) * 0.18, wz);
        this.ctrlArrow.rotation.y += dt * 3;
      }
      if (guestCtrlId && p.id === guestCtrlId) {
        this.guestRing.visible = true;
        this.guestArrow.visible = true;
        this.guestRing.position.set(wx, 0.05, wz);
        this.guestArrow.position.set(wx, wy + 3.45 + Math.sin(nowMs * 0.008) * 0.18, wz);
      }
    }
    if (!guestCtrlId) {
      this.guestRing.visible = false;
      this.guestArrow.visible = false;
    }

    // 2. Update 3D Rolling Soccer Ball + Jurus Aura + Trail Orbs
    const bx = ball.x * S;
    const bz = ball.y * S;
    const by = 0.46 + ball.z * S;
    this.ballMesh.position.set(bx, by, bz);
    this.ballMesh.rotation.z -= ball.vx * S * dt * 2.1;
    this.ballMesh.rotation.x += ball.vy * S * dt * 2.1;

    this.ballShadow.position.set(bx, 0.03, bz);
    const shScale = Math.max(0.45, 1 - by * 0.08);
    this.ballShadow.scale.set(shScale, shScale, 1);

    if (ball.jurusColor) {
      this.ballJurusAura.visible = true;
      this.ballJurusAura.position.set(bx, by, bz);
      (this.ballJurusAura.material as THREE.MeshBasicMaterial).color.set(ball.jurusColor);
      const pulse = 1 + Math.sin(nowMs * 0.03) * 0.18;
      this.ballJurusAura.scale.set(pulse, pulse, pulse);
    } else {
      this.ballJurusAura.visible = false;
    }

    for (let i = 0; i < this.trailPool.length; i++) {
      const tm = this.trailPool[i];
      const tr = ball.trail[i];
      if (tr) {
        tm.visible = true;
        tm.position.set(tr.x * S, 0.46 + tr.z * S, tr.y * S);
        const sc = Math.max(0.25, tr.alpha * 1.3);
        tm.scale.set(sc, sc, sc);
        const mat = tm.material as THREE.MeshBasicMaterial;
        mat.color.set(tr.color);
        mat.opacity = tr.alpha * 0.65;
      } else {
        tm.visible = false;
      }
    }

    // 3. Update 3D Chickens & Ducks (Normal wander OR animated parade during 'ayam-lewat' cutscene!)
    const jeda = input.jedaCutscene ?? null;
    this.esTehProp.visible = false;
    this.galahProp.visible = false;
    if (this.tahuBulatTruck) this.tahuBulatTruck.position.y = 0;
    if (this.tahuSoundRing) this.tahuSoundRing.visible = false;

    for (let i = 0; i < this.critterMeshes.length; i++) {
      const cm = this.critterMeshes[i];
      if (jeda?.kind === 'ayam-lewat') {
        cm.visible = true;
        const laneX = -10 + jeda.progress * 20 - i * 1.9;
        const laneZ = Math.sin(tSec * 4 + i * 1.3) * 1.4 + (i - 2) * 0.9;
        cm.position.set(laneX, Math.abs(Math.sin(tSec * 12 + i)) * 0.36, laneZ);
        cm.rotation.y = 0;
      } else {
        const cr = critters[i];
        if (!cr) {
          cm.visible = false;
          continue;
        }
        cm.visible = true;
        cm.position.set(cr.x * S, Math.abs(Math.sin(cr.hop)) * 0.18, cr.y * S);
        cm.rotation.y = -Math.atan2(cr.vy, cr.vx);
      }
    }

    // 3b. REAL 3D ANIMATED JEDA LUCU CUTSCENES!
    if (jeda) {
      const actorRig = this.playerRigs.get(jeda.actorId) ?? this.playerRigs.get(ctrlId);
      if (jeda.kind === 'es-teh' && actorRig) {
        // Player squats (jongkok!) right in front of ES TEH SOLO stall sipping plastic iced tea!
        const slurp = Math.sin(tSec * 7.5);
        actorRig.root.position.set(-10, 0, -14.8);
        actorRig.body.rotation.set(0.18, 0.35, 0);
        actorRig.body.position.y = -0.34;
        actorRig.leftLeg.rotation.x = -1.25;
        actorRig.leftKnee.rotation.x = 1.95;
        actorRig.rightLeg.rotation.x = -1.25;
        actorRig.rightKnee.rotation.x = 1.95;
        actorRig.upperBody.rotation.x = 0.25 + slurp * 0.06;
        actorRig.rightArm.rotation.x = -1.35 + slurp * 0.12;
        actorRig.rightElbow.rotation.x = -0.85;
        actorRig.leftArm.rotation.x = -0.5;
        actorRig.headGroup.rotation.x = -0.08 + slurp * 0.08;

        this.esTehProp.visible = true;
        this.esTehProp.position.set(-9.62, 1.48 + slurp * 0.06, -14.32);
        this.esTehProp.rotation.z = 0.12 + slurp * 0.06;
      } else if (jeda.kind === 'tahu-bulat' && this.tahuBulatTruck) {
        // Tahu Bulat pickup bounces rhythmically & TOA loudspeaker emits golden rings!
        const bounce = Math.abs(Math.sin(tSec * 10)) * 0.24;
        this.tahuBulatTruck.position.y = bounce;
        if (this.tahuSoundRing) {
          this.tahuSoundRing.visible = true;
          const wave = (tSec * 2.2) % 1;
          const sc = 0.6 + wave * 2.6;
          this.tahuSoundRing.scale.set(sc, sc, sc);
          (this.tahuSoundRing.material as THREE.MeshBasicMaterial).opacity = 1 - wave;
        }
      } else if (jeda.kind === 'genteng' && actorRig) {
        // Soccer ball stuck on brick Kampung House roof while player pokes it with 3D bamboo pole!
        const poke = Math.sin(tSec * 8);
        this.ballMesh.position.set(-26.6, 5.15 + Math.max(0, poke) * 0.22, -15.4);
        this.ballShadow.position.set(-26.6, 0.03, -15.4);

        actorRig.root.position.set(-26.8, 0, -13.1);
        actorRig.body.rotation.set(0, Math.PI, 0);
        actorRig.body.position.y = 0;
        actorRig.upperBody.rotation.x = -0.22;
        actorRig.rightArm.rotation.x = -2.2 + poke * 0.25;
        actorRig.leftArm.rotation.x = -1.9 + poke * 0.2;
        actorRig.headGroup.rotation.x = -0.45;

        this.galahProp.visible = true;
        this.galahProp.position.set(-26.65, 1.3 + poke * 0.35, -13.4);
        this.galahProp.rotation.x = -0.35;
      }
    }

    // 4. Animate Waving Flag, Cheering Spectators, Floating Clouds & Rain
    if (this.flagMesh) {
      this.flagMesh.rotation.y = Math.sin(nowMs * 0.006) * 0.25;
    }
    for (const sp of this.spectators) {
      sp.mesh.position.y = celebrating
        ? Math.abs(Math.sin(nowMs * 0.015 + sp.phase)) * 0.75
        : Math.abs(Math.sin(nowMs * 0.003 + sp.phase)) * 0.06;
    }
    for (const cl of this.clouds) {
      cl.position.x += dt * 0.55;
      if (cl.position.x > 85) cl.position.x = -85;
    }
    if (this.rainPoints) {
      const arr = this.rainPoints.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] -= dt * 5;
        arr[i + 1] -= dt * 26;
        if (arr[i + 1] < 0) {
          arr[i + 1] = 26;
          arr[i] = (Math.random() - 0.5) * 90;
        }
      }
      this.rainPoints.geometry.attributes.position.needsUpdate = true;
    }

    // 5. Update True 3D Perspective Camera (Cutscene Camera OR 3 Match Cameras!)
    const targetPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3();

    if (jeda?.kind === 'es-teh') {
      targetPos.set(-12.6 + Math.sin(tSec * 0.9) * 0.8, 2.7, -10.5);
      targetLook.set(-10, 1.45, -15.4);
    } else if (jeda?.kind === 'ayam-lewat') {
      targetPos.set(-1.5, 2.5, 9.8);
      targetLook.set(-2 + jeda.progress * 4, 0.65, 0);
    } else if (jeda?.kind === 'tahu-bulat') {
      targetPos.set(11.5 + Math.sin(tSec * 1.1) * 1.2, 3.6, -10.4);
      targetLook.set(14, 1.65, -16.8);
    } else if (jeda?.kind === 'genteng') {
      targetPos.set(-21.5, 4.4, -7.8);
      targetLook.set(-26.8, 3.4, -15.6);
    } else if (cameraMode === 'belakang' && ctrlPlayer) {
      // 3rd-Person Behind-Player Chase Cam looking downfield toward opponent's goal!
      const atkDir = viewerTeam === 0 ? 1 : -1;
      const px = ctrlPlayer.x * S;
      const pz = ctrlPlayer.y * S;
      targetPos.set(px - atkDir * 10.5, 5.2, pz * 0.72 + 1.8);
      targetLook.set(px + atkDir * 14, 1.4, pz * 0.55);
    } else if (cameraMode === 'dinamis') {
      // Closer Dynamic Angled 3D Camera
      const cx = Math.max(-20, Math.min(20, bx * 0.75));
      const cz = Math.max(-6, Math.min(6, bz * 0.45));
      targetPos.set(cx, 12.5, cz + 17.5);
      targetLook.set(bx * 0.85, 0.8, bz * 0.55);
    } else {
      // Elevated 3D Broadcast TV Camera (Screenshot 1!)
      const cx = Math.max(-18, Math.min(18, bx * 0.66));
      targetPos.set(cx, 15.5, 22.5);
      targetLook.set(cx * 0.95, 0.5, -1.5);
    }

    const lerpRate = Math.min(1, dt * 6.5);
    this.camPos.lerp(targetPos, lerpRate);
    this.camLook.lerp(targetLook, lerpRate);

    this.camera.position.copy(this.camPos);
    if (shakeAmount > 0) {
      this.camera.position.x += (Math.random() - 0.5) * shakeAmount * 0.75;
      this.camera.position.y += (Math.random() - 0.5) * shakeAmount * 0.55;
    }
    this.camera.lookAt(this.camLook);

    if (!this.contextLost) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    this.resizeObserver.disconnect();
    window.removeEventListener('orientationchange', this.onWindowResize);
    window.removeEventListener('resize', this.onWindowResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
      }
    });
    for (const tex of this.texturesToDispose) tex.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
