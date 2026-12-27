import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Camera,
  CameraOff,
  Check,
  FlipHorizontal2,
  Hand,
  Image as ImageIcon,
  Music,
  PersonStanding,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sparkles,
  SwitchCamera,
  Timer,
  Users,
  Volume2,
  VolumeX,
  Zap,
  ZapOff,
} from 'lucide-react';
import {
  CAMERA_AR_PROPS,
  CAMERA_FACE_FILTERS,
  PHOTOBOOTH_SCENES,
  POSE_PROMPTS,
  SONG_LYRIC_PACKS,
  type CameraArPropId,
  type CameraFaceFilterId,
  type CameraSceneId,
  type CameraStatus,
  type CapturedPhotoItem,
  type PhotoboothMode,
  type PhotoboothRoomState,
} from '../../shared/photoboothTypes';
import type { FaceLandmarker, ImageSegmenter } from '@mediapipe/tasks-vision';
import { getLiveFaceLandmarker, getLivePersonSegmenter } from './liveSegmenter';
import { photoboothAudio } from './shutterAudio';
import { TemuAvatar } from '../components/Illustrations';

interface CameraStudioProps {
  mode: PhotoboothMode;
  captureCount: 1 | 2 | 4 | 6;
  onCaptureCountChange?: (count: 1 | 2 | 4 | 6) => void;
  songLyricLines: string[];
  onSongLyricLinesChange: (lines: string[]) => void;
  currentUserId: string;
  currentUserName: string;
  onSoloComplete: (photos: CapturedPhotoItem[]) => void;
  room?: PhotoboothRoomState | null;
  partnerPreviews?: Record<string, string>;
  onRoomCameraStatus?: (status: CameraStatus) => void;
  onRoomPreviewFrame?: (dataUrl: string) => void;
  onRoomStartCountdown?: (shotIndex?: number, countdownSec?: number) => void;
  onRoomSubmitShot?: (shotIndex: number, dataUrl: string) => void;
  onRoomProceedEditor?: () => void;
}

interface TrackedFaceBox {
  foreheadX: number;
  foreheadY: number;
  eyeCenterX: number;
  eyeCenterY: number;
  leftCheekX: number;
  leftCheekY: number;
  rightCheekX: number;
  rightCheekY: number;
  headWidth: number;
  roll: number;
}

/** Draws illustrated face-tracked headwear, ears, sunglasses & blush following exact head position & tilt! */
function drawFaceTrackedArProp(
  ctx: CanvasRenderingContext2D,
  propId: CameraArPropId,
  face: TrackedFaceBox,
  nowMs: number
) {
  if (propId === 'none') return;
  const hw = face.headWidth;

  ctx.save();
  if (propId === 'sunglasses') {
    ctx.translate(face.eyeCenterX, face.eyeCenterY);
    ctx.rotate(face.roll);
    const gw = hw * 0.44;
    const gh = hw * 0.24;
    const bridge = hw * 0.08;
    ctx.fillStyle = '#18181B';
    ctx.strokeStyle = '#F4C66A';
    ctx.lineWidth = Math.max(2, hw * 0.02);
    // Left lens
    ctx.beginPath();
    ctx.roundRect(-bridge / 2 - gw, -gh / 2, gw, gh, gh * 0.35);
    ctx.fill();
    ctx.stroke();
    // Right lens
    ctx.beginPath();
    ctx.roundRect(bridge / 2, -gh / 2, gw, gh, gh * 0.35);
    ctx.fill();
    ctx.stroke();
    // Bridge
    ctx.beginPath();
    ctx.moveTo(-bridge / 2, -gh * 0.12);
    ctx.lineTo(bridge / 2, -gh * 0.12);
    ctx.stroke();
    // Gloss reflection streak
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(-bridge / 2 - gw * 0.78, -gh * 0.3, gw * 0.22, gh * 0.55);
    ctx.fillRect(bridge / 2 + gw * 0.18, -gh * 0.3, gw * 0.22, gh * 0.55);
    ctx.restore();
    return;
  }

  if (propId === 'blush-cute') {
    const drawCheek = (cx: number, cy: number) => {
      const r = hw * 0.22;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
      g.addColorStop(0, 'rgba(255, 118, 162, 0.58)');
      g.addColorStop(1, 'rgba(255, 118, 162, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    };
    drawCheek(face.leftCheekX, face.leftCheekY);
    drawCheek(face.rightCheekX, face.rightCheekY);
    ctx.restore();
    return;
  }

  // Head-mounted props anchor right onto the tracked forehead and tilt with head roll!
  ctx.translate(face.foreheadX, face.foreheadY);
  ctx.rotate(face.roll);

  if (propId === 'elf-hat') {
    // Festive watercolor green Elf Hat with red-and-white striped brim & jingling golden bell (Screenshot 2!)
    const sway = Math.sin(nowMs * 0.005) * 0.06;
    // Hat cone
    ctx.save();
    ctx.rotate(sway);
    const grad = ctx.createLinearGradient(-hw * 0.4, -hw * 0.9, hw * 0.5, 0);
    grad.addColorStop(0, '#4ADE80');
    grad.addColorStop(0.6, '#22C55E');
    grad.addColorStop(1, '#15803D');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.52, hw * 0.08);
    ctx.quadraticCurveTo(-hw * 0.35, -hw * 0.78, hw * 0.22, -hw * 0.95);
    ctx.quadraticCurveTo(hw * 0.65, -hw * 0.95, hw * 0.56, -hw * 0.58);
    ctx.quadraticCurveTo(hw * 0.32, -hw * 0.68, hw * 0.52, hw * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#14532D';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Jingling golden bell at tip
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#A16207';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(hw * 0.56, -hw * 0.54, hw * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(hw * 0.52, -hw * 0.58, hw * 0.035, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Red-and-white striped cozy cuff brim
    const brimW = hw * 1.18;
    const brimH = hw * 0.28;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-brimW / 2, -brimH * 0.45, brimW, brimH, brimH * 0.45);
    ctx.clip();
    ctx.fillStyle = '#FFFDF9';
    ctx.fillRect(-brimW / 2, -brimH * 0.45, brimW, brimH);
    ctx.fillStyle = '#DC2626';
    const stripes = 8;
    const sw = brimW / stripes;
    for (let i = 0; i < stripes; i += 2) {
      ctx.fillRect(-brimW / 2 + i * sw, -brimH * 0.45, sw * 0.58, brimH);
    }
    ctx.restore();
    ctx.strokeStyle = '#991B1B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-brimW / 2, -brimH * 0.45, brimW, brimH, brimH * 0.45);
    ctx.stroke();
  } else if (propId === 'santa-hat') {
    const grad = ctx.createLinearGradient(0, -hw * 0.9, 0, 0);
    grad.addColorStop(0, '#EF4444');
    grad.addColorStop(1, '#B91C1C');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.54, hw * 0.05);
    ctx.quadraticCurveTo(-hw * 0.15, -hw * 0.92, hw * 0.62, -hw * 0.42);
    ctx.quadraticCurveTo(hw * 0.44, -hw * 0.15, hw * 0.54, hw * 0.05);
    ctx.closePath();
    ctx.fill();
    // Fluffy white pom-pom
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(hw * 0.62, -hw * 0.42, hw * 0.13, 0, Math.PI * 2);
    ctx.fill();
    // Fluffy white brim
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath();
      ctx.arc(i * hw * 0.13, hw * 0.02, hw * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (propId === 'reindeer') {
    // Antlers + cute red bow headband
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = Math.max(6, hw * 0.065);
    ctx.lineCap = 'round';
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(side * hw * 0.28, -hw * 0.05);
      ctx.quadraticCurveTo(side * hw * 0.48, -hw * 0.42, side * hw * 0.54, -hw * 0.72);
      ctx.moveTo(side * hw * 0.44, -hw * 0.38);
      ctx.lineTo(side * hw * 0.68, -hw * 0.48);
      ctx.moveTo(side * hw * 0.48, -hw * 0.54);
      ctx.lineTo(side * hw * 0.28, -hw * 0.66);
      ctx.stroke();
    }
    // Holly & berries center
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.ellipse(-hw * 0.12, -hw * 0.05, hw * 0.11, hw * 0.055, -0.3, 0, Math.PI * 2);
    ctx.ellipse(hw * 0.12, -hw * 0.05, hw * 0.11, hw * 0.055, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(0, -hw * 0.06, hw * 0.055, 0, Math.PI * 2);
    ctx.arc(-hw * 0.06, -hw * 0.01, hw * 0.045, 0, Math.PI * 2);
    ctx.arc(hw * 0.06, -hw * 0.01, hw * 0.045, 0, Math.PI * 2);
    ctx.fill();
  } else if (propId === 'pink-beanie') {
    // Cozy knitted pastel pink beanie with pom-pom
    ctx.fillStyle = '#FBCFE8';
    ctx.strokeStyle = '#F472B6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -hw * 0.02, hw * 0.56, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Pom-pom
    ctx.fillStyle = '#FFFDF9';
    ctx.beginPath();
    ctx.arc(0, -hw * 0.6, hw * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Ribbed cuff
    ctx.fillStyle = '#F9A8D4';
    ctx.beginPath();
    ctx.roundRect(-hw * 0.6, -hw * 0.08, hw * 1.2, hw * 0.24, hw * 0.12);
    ctx.fill();
    ctx.stroke();
  } else if (propId === 'flower-crown') {
    const items = [-0.42, -0.21, 0, 0.21, 0.42];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    items.forEach((off, i) => {
      const sz = Math.round(hw * (i === 2 ? 0.3 : 0.24));
      ctx.font = `${sz}px "Apple Color Emoji","Segoe UI Emoji",sans-serif`;
      ctx.fillText(i % 2 === 0 ? '🌸' : '🌼', off * hw, Math.abs(off) * hw * 0.22 - hw * 0.08);
    });
  } else if (propId === 'cat-ears') {
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(side * hw * 0.36, -hw * 0.1);
      ctx.rotate(side * 0.24);
      ctx.fillStyle = '#24231F';
      ctx.beginPath();
      ctx.moveTo(0, -hw * 0.38);
      ctx.lineTo(-hw * 0.22, hw * 0.12);
      ctx.lineTo(hw * 0.22, hw * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F9A8D4';
      ctx.beginPath();
      ctx.moveTo(0, -hw * 0.24);
      ctx.lineTo(-hw * 0.12, hw * 0.06);
      ctx.lineTo(hw * 0.12, hw * 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (propId === 'bunny-ears') {
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(side * hw * 0.26, -hw * 0.12);
      ctx.rotate(side * (0.14 + Math.sin(nowMs * 0.004) * 0.04));
      ctx.fillStyle = '#FFFDF9';
      ctx.strokeStyle = '#F9A8D4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, -hw * 0.34, hw * 0.14, hw * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FBCFE8';
      ctx.beginPath();
      ctx.ellipse(0, -hw * 0.32, hw * 0.07, hw * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (propId === 'dog-ears') {
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(side * hw * 0.5, hw * 0.05);
      ctx.rotate(side * 0.38);
      ctx.fillStyle = '#D99B66';
      ctx.strokeStyle = '#925B2E';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, hw * 0.18, hw * 0.16, hw * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (propId === 'bear-ears') {
    for (const side of [-1, 1] as const) {
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.arc(side * hw * 0.42, -hw * 0.18, hw * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.arc(side * hw * 0.42, -hw * 0.18, hw * 0.11, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (propId === 'heart-crown') {
    const offs = [-0.42, -0.21, 0, 0.21, 0.42];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    offs.forEach((off, i) => {
      const bob = Math.sin(nowMs * 0.005 + i) * 4;
      const sz = Math.round(hw * (i === 2 ? 0.3 : 0.22));
      ctx.font = `${sz}px "Apple Color Emoji","Segoe UI Emoji",sans-serif`;
      ctx.fillText(i % 2 === 0 ? '💖' : '✨', off * hw, Math.abs(off) * hw * 0.2 - hw * 0.14 + bob);
    });
  }

  ctx.restore();
}

export function CameraStudio({
  mode,
  captureCount,
  onCaptureCountChange,
  songLyricLines,
  onSongLyricLinesChange,
  currentUserId,
  currentUserName,
  onSoloComplete,
  room,
  partnerPreviews = {},
  onRoomCameraStatus,
  onRoomPreviewFrame,
  onRoomStartCountdown,
  onRoomSubmitShot,
  onRoomProceedEditor,
}: CameraStudioProps) {
  const isMultiplayer = mode !== 'solo' && Boolean(room);
  const isHost = !room || room.hostId === currentUserId;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const personCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const segmenterRef = useRef<ImageSegmenter | null>(null);
  const faceLandmarkerRef = useRef<FaceLandmarker | null>(null);
  const sceneImgMapRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const smoothFaceRef = useRef<TrackedFaceBox | null>(null);

  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('off');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirrored, setMirrored] = useState(true);
  const [muted, setMuted] = useState(false);

  // Studio Tabs: Background vs Face Filter + Song Lyrics drawer
  const [studioPanelTab, setStudioPanelTab] = useState<'background' | 'filter'>('background');
  const [showSongDrawer, setShowSongDrawer] = useState(false);
  const [selectedSongId, setSelectedSongId] = useState<string>('none');
  const [sceneId, setSceneId] = useState<CameraSceneId>('none');
  const [aiLoadingLabel, setAiLoadingLabel] = useState<string | null>(null);
  const [faceFilterId, setFaceFilterId] = useState<CameraFaceFilterId>('natural');
  const [arPropId, setArPropId] = useState<CameraArPropId>('none');

  // Quick Studio Toggles (3s/5s, 1by1/Auto, Guide, Flash, Flip, Song)
  const [timerSec, setTimerSec] = useState<3 | 5>(3);
  const [shootMode, setShootMode] = useState<'auto' | 'one-by-one'>('one-by-one');
  const [showPoseGuide, setShowPoseGuide] = useState(false);
  const [flashEnabled, setFlashEnabled] = useState(true);
  const [poseIdx, setPoseIdx] = useState(0);

  const [countdownNum, setCountdownNum] = useState<number | null>(null);
  const [flashActive, setFlashActive] = useState(false);
  const [autoRunning, setAutoRunning] = useState(false);

  const [soloPhotos, setSoloPhotos] = useState<(CapturedPhotoItem | null)[]>(() =>
    Array.from({ length: captureCount }, () => null)
  );
  const [activeSlot, setActiveSlot] = useState(0);
  const [selectedSlotIds, setSelectedSlotIds] = useState<string[]>([]);

  const lastTriggeredCountdownRef = useRef<number>(0);
  const autoAbortRef = useRef(false);

  const sceneIdRef = useRef<CameraSceneId>(sceneId);
  const faceFilterRef = useRef<CameraFaceFilterId>(faceFilterId);
  const arPropRef = useRef<CameraArPropId>(arPropId);
  const mirroredRef = useRef(mirrored);

  useEffect(() => {
    sceneIdRef.current = sceneId;
  }, [sceneId]);
  useEffect(() => {
    faceFilterRef.current = faceFilterId;
  }, [faceFilterId]);
  useEffect(() => {
    arPropRef.current = arPropId;
  }, [arPropId]);
  useEffect(() => {
    mirroredRef.current = mirrored;
  }, [mirrored]);

  // Lazy-load AI Person Segmenter only when a virtual background scene is chosen
  useEffect(() => {
    if (sceneId === 'none') return;
    const spec = PHOTOBOOTH_SCENES.find((s) => s.id === sceneId);
    if (spec?.imageUrl && !sceneImgMapRef.current.has(sceneId)) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => sceneImgMapRef.current.set(sceneId, img);
      img.src = spec.imageUrl;
    }
    if (!segmenterRef.current) {
      setAiLoadingLabel('Memuat AI Background…');
      void getLivePersonSegmenter().then((seg) => {
        segmenterRef.current = seg;
        setAiLoadingLabel(null);
      });
    }
  }, [sceneId]);

  // Lazy-load AI FaceLandmarker only when an AR face filter is chosen so it tracks head position & tilt!
  useEffect(() => {
    if (arPropId === 'none') return;
    if (!faceLandmarkerRef.current) {
      setAiLoadingLabel('Memuat Face Tracking…');
      void getLiveFaceLandmarker().then((fl) => {
        faceLandmarkerRef.current = fl;
        setAiLoadingLabel(null);
      });
    }
  }, [arPropId]);

  useEffect(() => {
    if (isMultiplayer) return;
    setSoloPhotos((prev) => Array.from({ length: captureCount }, (_, i) => prev[i] ?? null));
    setActiveSlot((prev) => Math.min(prev, captureCount - 1));
  }, [captureCount, isMultiplayer]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraStatus('off');
    onRoomCameraStatus?.('off');
  }, [onRoomCameraStatus]);

  const startCamera = useCallback(
    async (desiredFacing: 'user' | 'environment' = facingMode) => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('Browser ini belum mendukung akses kamera (MediaDevices API). Pastikan mengakses via HTTPS.');
        setCameraStatus('error');
        onRoomCameraStatus?.('error');
        return;
      }

      stopCamera();
      setCameraError(null);
      setCameraStatus('requesting');
      onRoomCameraStatus?.('requesting');

      const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: desiredFacing },
              width: { ideal: isMobile ? 640 : 960 },
              height: { ideal: isMobile ? 480 : 720 },
            },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setFacingMode(desiredFacing);
        setMirrored(desiredFacing === 'user');
        setCameraStatus('ready');
        onRoomCameraStatus?.('ready');
      } catch (err) {
        const msg =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser lalu coba lagi.'
            : err instanceof DOMException && err.name === 'NotFoundError'
              ? 'Kamera tidak ditemukan pada perangkat ini.'
              : 'Gagal membuka kamera. Pastikan tidak ada aplikasi lain yang sedang memakai kamera.';
        setCameraError(msg);
        setCameraStatus('error');
        onRoomCameraStatus?.('error');
      }
    },
    [facingMode, onRoomCameraStatus, stopCamera]
  );

  useEffect(() => {
    return () => {
      autoAbortRef.current = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // Real-Time Mobile-Safe Compositor Loop (AI Virtual Background + Real Face-Tracked AR Filters!)
  useEffect(() => {
    if (cameraStatus !== 'ready') return;
    let rafId = 0;
    let lastVideoTime = -1;
    let lastAiAt = 0;

    const isMobile =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768);
    const w = isMobile ? 480 : 640;
    const h = isMobile ? 360 : 480;
    const aiIntervalMs = isMobile ? 55 : 33; // ~18fps AI tracking on phones, ~30fps on desktop

    if (!personCanvasRef.current) personCanvasRef.current = document.createElement('canvas');
    if (!maskCanvasRef.current) maskCanvasRef.current = document.createElement('canvas');

    const renderLoop = (now: number) => {
      const video = videoRef.current;
      const outCanvas = previewCanvasRef.current;
      if (video && outCanvas && video.readyState >= 2 && video.videoWidth > 0) {
        if (outCanvas.width !== w || outCanvas.height !== h) {
          outCanvas.width = w;
          outCanvas.height = h;
        }
        const ctx = outCanvas.getContext('2d')!;
        const fSpec = CAMERA_FACE_FILTERS.find((f) => f.id === faceFilterRef.current) ?? CAMERA_FACE_FILTERS[0];
        const activeScene = sceneIdRef.current;
        const sceneImg = activeScene !== 'none' ? sceneImgMapRef.current.get(activeScene) : null;
        const activeProp = arPropRef.current;

        const vScale = Math.max(w / video.videoWidth, h / video.videoHeight);
        const vw = video.videoWidth * vScale;
        const vh = video.videoHeight * vScale;
        const vx = (w - vw) / 2;
        const vy = (h - vh) / 2;

        // Helper: map normalized MediaPipe video landmark (0..1) into output canvas pixels (respecting cover crop & mirror!)
        const mapLm = (nx: number, ny: number) => {
          const rawX = vx + nx * vw;
          const mappedX = mirroredRef.current ? w - rawX : rawX;
          const mappedY = vy + ny * vh;
          return { x: mappedX, y: mappedY };
        };

        const shouldRunAi = video.currentTime !== lastVideoTime && now - lastAiAt >= aiIntervalMs;
        if (shouldRunAi) {
          lastVideoTime = video.currentTime;
          lastAiAt = now;
        }

        const drawVideoFiltered = (targetCtx: CanvasRenderingContext2D) => {
          targetCtx.save();
          if ('filter' in targetCtx) targetCtx.filter = fSpec.css;
          if (mirroredRef.current) {
            targetCtx.translate(w, 0);
            targetCtx.scale(-1, 1);
          }
          targetCtx.drawImage(video, vx, vy, vw, vh);
          targetCtx.restore();
        };

        // 1. Background Replacement (or normal video)
        if (sceneImg) {
          const sScale = Math.max(w / sceneImg.width, h / sceneImg.height);
          const sw = sceneImg.width * sScale;
          const sh = sceneImg.height * sScale;
          ctx.drawImage(sceneImg, (w - sw) / 2, (h - sh) / 2, sw, sh);

          const seg = segmenterRef.current;
          const pCanvas = personCanvasRef.current!;
          if (pCanvas.width !== w || pCanvas.height !== h) {
            pCanvas.width = w;
            pCanvas.height = h;
          }
          const pCtx = pCanvas.getContext('2d')!;
          pCtx.clearRect(0, 0, w, h);
          drawVideoFiltered(pCtx);

          if (seg && shouldRunAi) {
            try {
              const res = seg.segmentForVideo(video, now);
              const conf = res.confidenceMasks?.[0];
              if (conf) {
                const mw = conf.width;
                const mh = conf.height;
                const data = conf.getAsFloat32Array();
                const mCanvas = maskCanvasRef.current!;
                if (mCanvas.width !== mw || mCanvas.height !== mh) {
                  mCanvas.width = mw;
                  mCanvas.height = mh;
                }
                const mCtx = mCanvas.getContext('2d')!;
                const imgData = mCtx.createImageData(mw, mh);
                const out = imgData.data;
                for (let i = 0; i < data.length; i++) {
                  const c = data[i];
                  const alpha = c <= 0.35 ? 0 : c >= 0.65 ? 255 : Math.round(((c - 0.35) / 0.3) * 255);
                  out[i * 4 + 3] = alpha;
                }
                mCtx.putImageData(imgData, 0, 0);
                conf.close();
                res.close();
              }
            } catch {
              // keep previous mask smoothly
            }
          }

          if (seg && maskCanvasRef.current && maskCanvasRef.current.width > 0) {
            pCtx.save();
            pCtx.globalCompositeOperation = 'destination-in';
            if (mirroredRef.current) {
              pCtx.translate(w, 0);
              pCtx.scale(-1, 1);
            }
            pCtx.drawImage(maskCanvasRef.current, vx, vy, vw, vh);
            pCtx.restore();
            ctx.drawImage(pCanvas, 0, 0);
          } else {
            pCtx.save();
            pCtx.globalCompositeOperation = 'destination-in';
            const rad = pCtx.createRadialGradient(w * 0.5, h * 0.58, w * 0.18, w * 0.5, h * 0.58, w * 0.42);
            rad.addColorStop(0, 'rgba(0,0,0,1)');
            rad.addColorStop(0.72, 'rgba(0,0,0,0.92)');
            rad.addColorStop(1, 'rgba(0,0,0,0)');
            pCtx.fillStyle = rad;
            pCtx.fillRect(0, 0, w, h);
            pCtx.restore();
            ctx.drawImage(pCanvas, 0, 0);
          }
        } else {
          drawVideoFiltered(ctx);
        }

        if (fSpec.tint) {
          ctx.fillStyle = fSpec.tint;
          ctx.fillRect(0, 0, w, h);
        }

        // 2. Real-Time Face Landmark Tracking for AR Hats, Ears, Sunglasses & Blush!
        if (activeProp !== 'none') {
          const fl = faceLandmarkerRef.current;
          if (fl && shouldRunAi) {
            try {
              const det = fl.detectForVideo(video, now);
              const lms = det.faceLandmarks?.[0];
              if (lms && lms.length > 454) {
                const forehead = mapLm(lms[10].x, lms[10].y);
                const leftTemple = mapLm(lms[234].x, lms[234].y);
                const rightTemple = mapLm(lms[454].x, lms[454].y);
                const leftEye = mapLm(lms[33].x, lms[33].y);
                const rightEye = mapLm(lms[263].x, lms[263].y);
                const leftCheek = mapLm(lms[50].x, lms[50].y);
                const rightCheek = mapLm(lms[280].x, lms[280].y);

                // Ensure left/right ordering is consistent regardless of mirroring
                const pL = leftTemple.x <= rightTemple.x ? leftTemple : rightTemple;
                const pR = leftTemple.x <= rightTemple.x ? rightTemple : leftTemple;
                const headWidth = Math.max(60, Math.hypot(pR.x - pL.x, pR.y - pL.y) * 1.18);
                const roll = Math.atan2(pR.y - pL.y, pR.x - pL.x);

                const target: TrackedFaceBox = {
                  foreheadX: forehead.x,
                  foreheadY: forehead.y - headWidth * 0.08,
                  eyeCenterX: (leftEye.x + rightEye.x) / 2,
                  eyeCenterY: (leftEye.y + rightEye.y) / 2,
                  leftCheekX: leftCheek.x,
                  leftCheekY: leftCheek.y,
                  rightCheekX: rightCheek.x,
                  rightCheekY: rightCheek.y,
                  headWidth,
                  roll,
                };

                if (!smoothFaceRef.current) {
                  smoothFaceRef.current = target;
                } else {
                  const s = smoothFaceRef.current;
                  const a = 0.42;
                  smoothFaceRef.current = {
                    foreheadX: s.foreheadX + (target.foreheadX - s.foreheadX) * a,
                    foreheadY: s.foreheadY + (target.foreheadY - s.foreheadY) * a,
                    eyeCenterX: s.eyeCenterX + (target.eyeCenterX - s.eyeCenterX) * a,
                    eyeCenterY: s.eyeCenterY + (target.eyeCenterY - s.eyeCenterY) * a,
                    leftCheekX: s.leftCheekX + (target.leftCheekX - s.leftCheekX) * a,
                    leftCheekY: s.leftCheekY + (target.leftCheekY - s.leftCheekY) * a,
                    rightCheekX: s.rightCheekX + (target.rightCheekX - s.rightCheekX) * a,
                    rightCheekY: s.rightCheekY + (target.rightCheekY - s.rightCheekY) * a,
                    headWidth: s.headWidth + (target.headWidth - s.headWidth) * a,
                    roll: s.roll + (target.roll - s.roll) * a,
                  };
                }
              }
            } catch {
              // keep last tracked position
            }
          }

          const box: TrackedFaceBox = smoothFaceRef.current ?? {
            foreheadX: w * 0.5,
            foreheadY: h * 0.25,
            eyeCenterX: w * 0.5,
            eyeCenterY: h * 0.45,
            leftCheekX: w * 0.36,
            leftCheekY: h * 0.56,
            rightCheekX: w * 0.64,
            rightCheekY: h * 0.56,
            headWidth: w * 0.36,
            roll: 0,
          };
          drawFaceTrackedArProp(ctx, activeProp, box, now);
        }
      }

      rafId = window.requestAnimationFrame(renderLoop);
    };

    rafId = window.requestAnimationFrame(renderLoop);
    return () => window.cancelAnimationFrame(rafId);
  }, [cameraStatus]);

  const captureCurrentFrame = useCallback((maxWidth = 840, quality = 0.88): string | null => {
    const src = previewCanvasRef.current;
    if (!src || src.width === 0) return null;
    if (src.width <= maxWidth) return src.toDataURL('image/jpeg', quality);
    const ratio = src.height / src.width;
    const tmp = document.createElement('canvas');
    tmp.width = maxWidth;
    tmp.height = Math.round(maxWidth * ratio);
    tmp.getContext('2d')?.drawImage(src, 0, 0, tmp.width, tmp.height);
    return tmp.toDataURL('image/jpeg', quality);
  }, []);

  useEffect(() => {
    if (!isMultiplayer || cameraStatus !== 'ready' || !onRoomPreviewFrame) return;
    const sendThumb = () => {
      const thumb = captureCurrentFrame(320, 0.56);
      if (thumb) onRoomPreviewFrame(thumb);
    };
    sendThumb();
    const iv = window.setInterval(sendThumb, 850);
    return () => window.clearInterval(iv);
  }, [isMultiplayer, cameraStatus, onRoomPreviewFrame, captureCurrentFrame]);

  const triggerFlashAndShutter = useCallback(() => {
    photoboothAudio.playShutter();
    if (flashEnabled) {
      setFlashActive(true);
      window.setTimeout(() => setFlashActive(false), 260);
    }
  }, [flashEnabled]);

  // Multiplayer synchronized countdown
  useEffect(() => {
    if (!isMultiplayer || !room || room.status !== 'countdown' || !room.countdownEndsAt) return;
    if (lastTriggeredCountdownRef.current === room.countdownEndsAt) return;
    lastTriggeredCountdownRef.current = room.countdownEndsAt;

    const clockOffset = room.serverNow - Date.now();
    const targetLocalMs = room.countdownEndsAt - clockOffset;
    const shotIdx = room.currentShotIndex;

    let lastSecShown = -1;
    let fired = false;

    const tick = () => {
      const remMs = targetLocalMs - Date.now();
      if (remMs <= 40) {
        if (!fired) {
          fired = true;
          setCountdownNum(null);
          triggerFlashAndShutter();
          const shotData = captureCurrentFrame(800, 0.85);
          if (shotData) onRoomSubmitShot?.(shotIdx, shotData);
          setPoseIdx((i) => i + 1);
        }
        return;
      }
      const sec = Math.ceil(remMs / 1000);
      if (sec !== lastSecShown) {
        lastSecShown = sec;
        setCountdownNum(sec);
        photoboothAudio.playCountdownTick(sec === 1);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    let rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      setCountdownNum(null);
    };
  }, [isMultiplayer, room, triggerFlashAndShutter, captureCurrentFrame, onRoomSubmitShot]);

  const runSoloShot = useCallback(
    async (slotIdx: number) => {
      if (cameraStatus !== 'ready') return;
      for (let n: number = timerSec; n >= 1; n--) {
        if (autoAbortRef.current) return;
        setCountdownNum(n);
        photoboothAudio.playCountdownTick(n === 1);
        await new Promise((r) => window.setTimeout(r, 850));
      }
      if (autoAbortRef.current) return;
      setCountdownNum(null);
      triggerFlashAndShutter();
      const dataUrl = captureCurrentFrame(960, 0.9);
      if (!dataUrl) return;
      const item: CapturedPhotoItem = {
        id: `shot-${slotIdx}-${Date.now()}`,
        dataUrl,
        slotIndex: slotIdx,
        authorId: currentUserId,
        authorName: currentUserName,
        createdAt: Date.now(),
        crop: { zoom: 1, offsetX: 0, offsetY: 0, rotate: 0 },
      };
      setSoloPhotos((prev) => {
        const copy = [...prev];
        copy[slotIdx] = item;
        return copy;
      });
      setSelectedSlotIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
      setPoseIdx((i) => i + 1);
      if (slotIdx + 1 < captureCount) setActiveSlot(slotIdx + 1);
    },
    [cameraStatus, timerSec, captureCurrentFrame, currentUserId, currentUserName, triggerFlashAndShutter, captureCount]
  );

  const handlePrimaryShootClick = async () => {
    if (cameraStatus !== 'ready' || autoRunning || countdownNum !== null) return;
    if (isMultiplayer) {
      onRoomStartCountdown?.(room?.currentShotIndex ?? 0, timerSec);
      return;
    }
    if (shootMode === 'one-by-one') {
      await runSoloShot(activeSlot);
      return;
    }
    autoAbortRef.current = false;
    setAutoRunning(true);
    for (let i = 0; i < captureCount; i++) {
      if (autoAbortRef.current) break;
      if (soloPhotos[i]) continue;
      setActiveSlot(i);
      await runSoloShot(i);
      if (i < captureCount - 1) await new Promise((r) => window.setTimeout(r, 650));
    }
    setAutoRunning(false);
  };

  const filledSoloPhotos = soloPhotos.filter((p): p is CapturedPhotoItem => Boolean(p));
  const roomShotIndicesDone = room
    ? Array.from(new Set(room.shots.map((s) => s.shotIndex))).sort((a, b) => a - b)
    : [];
  const promptPool = isMultiplayer ? POSE_PROMPTS.together : POSE_PROMPTS.solo;
  const activePrompt = promptPool[poseIdx % promptPool.length];
  const currentPreviewLyric =
    songLyricLines[isMultiplayer ? room?.currentShotIndex ?? 0 : activeSlot] ?? songLyricLines[0] ?? '';

  return (
    <div className="space-y-2.5 sm:space-y-4">
      <video ref={videoRef} autoPlay playsInline muted className="hidden" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-5 items-start">
        {/* LEFT: Live Viewfinder + Mobile Immediate Shutter Bar + Pose Prompt + Shot Slots */}
        <div className="lg:col-span-7 space-y-2.5 sm:space-y-3">
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative aspect-[4/3] max-h-[42dvh] lg:max-h-none w-full overflow-hidden rounded-[1.4rem] sm:rounded-[1.85rem] bg-[#1A1A18] border-[2.5px] sm:border-[3px] border-[#D9B272]/70 shadow-[0_14px_34px_-14px_rgba(36,35,31,0.45)]"
          >
            <canvas
              ref={previewCanvasRef}
              className={`h-full w-full object-cover ${cameraStatus === 'ready' ? 'opacity-100' : 'opacity-0'}`}
            />

            {cameraStatus === 'ready' && showPoseGuide && (
              <svg
                viewBox="0 0 400 300"
                className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
                fill="none"
              >
                <circle cx="200" cy="112" r="52" stroke="#FFF7E8" strokeWidth="3" strokeDasharray="8 6" />
                <path
                  d="M110 295 C115 215, 285 215, 290 295"
                  stroke="#FFF7E8"
                  strokeWidth="3"
                  strokeDasharray="8 6"
                />
              </svg>
            )}

            {/* User Badge + AI Status (Top-Left) */}
            {cameraStatus === 'ready' && (
              <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-[#D94B7A] px-2.5 py-0.5 text-[10.5px] font-extrabold text-white shadow-md">
                  {currentUserName}
                </span>
                {aiLoadingLabel && (
                  <span className="rounded-full bg-black/65 px-2 py-0.5 text-[9.5px] font-bold text-[#F4C66A]">
                    {aiLoadingLabel}
                  </span>
                )}
              </div>
            )}

            {/* Mobile-Only Floating Camera Quick Icons (Top-Right of viewfinder -> saves vertical space!) */}
            {cameraStatus === 'ready' && (
              <div className="lg:hidden absolute top-2.5 right-2.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => startCamera(facingMode === 'user' ? 'environment' : 'user')}
                  className="h-8 w-8 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur-xs"
                  title="Ganti kamera depan / belakang"
                >
                  <SwitchCamera className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !muted;
                    setMuted(next);
                    photoboothAudio.setMuted(next);
                  }}
                  className="h-8 w-8 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur-xs"
                  title="Suara shutter"
                >
                  {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="h-8 w-8 rounded-full bg-rose-600/80 text-white flex items-center justify-center backdrop-blur-xs"
                  title="Matikan kamera"
                >
                  <CameraOff className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Live Song Lyric Preview Pill at Bottom of Camera! */}
            {cameraStatus === 'ready' && currentPreviewLyric && (
              <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex justify-center">
                <span className="-rotate-1 rounded-lg bg-[#FFFDF9]/95 px-2.5 py-0.5 text-[10.5px] font-mono font-bold text-[#1E1D1A] shadow-md max-w-[92%] truncate">
                  🎵 {currentPreviewLyric}
                </span>
              </div>
            )}

            {cameraStatus !== 'ready' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-4 sm:p-6 text-center bg-gradient-to-br from-[#264A3D] via-[#1C382E] to-[#152821] text-[#FFF7E8]">
                <div className="h-11 w-11 sm:h-14 sm:w-14 rounded-2xl bg-[#F4C66A]/18 border border-[#F4C66A]/45 flex items-center justify-center mb-2 sm:mb-3">
                  <Camera className="h-6 w-6 sm:h-7 sm:w-7 text-[#F4C66A]" />
                </div>
                <h3 className="text-sm sm:text-lg font-extrabold">
                  {cameraStatus === 'requesting'
                    ? 'Meminta Izin Kamera…'
                    : cameraError
                      ? 'Kamera Belum Dapat Diakses'
                      : 'Aktifkan Kameramu'}
                </h3>
                <p className="mt-1 max-w-xs sm:max-w-sm text-[11px] sm:text-xs text-[#FFF7E8]/80 leading-relaxed">
                  {cameraError ??
                    'Kamera hanya menyala setelah kamu izinkan. Coba Virtual Background AI & Face Filter!'}
                </p>
                <button
                  type="button"
                  disabled={cameraStatus === 'requesting'}
                  onClick={() => startCamera(facingMode)}
                  className="mt-3 temu-btn-primary rounded-full px-5 py-2 text-xs font-extrabold inline-flex items-center gap-2"
                >
                  <Camera className="h-4 w-4" />
                  {cameraStatus === 'requesting' ? 'Menghubungkan…' : 'Izinkan & Buka Kamera'}
                </button>
              </div>
            )}

            <AnimatePresence>
              {countdownNum !== null && (
                <motion.div
                  key={countdownNum}
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1.1, opacity: 1 }}
                  exit={{ scale: 1.5, opacity: 0 }}
                  transition={{ duration: 0.35 }}
                  className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/25 backdrop-blur-[1px]"
                >
                  <span className="font-bola-display text-6xl sm:text-8xl text-[#FFF7E8] drop-shadow-[0_8px_24px_rgba(0,0,0,0.65)]">
                    {countdownNum}
                  </span>
                  <span className="mt-1.5 rounded-full bg-[#24231F]/85 px-3 py-0.5 text-[11px] font-extrabold text-[#F4C66A]">
                    {isMultiplayer ? 'Senyum bareng!' : 'Siap bergaya!'}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {flashActive && (
                <motion.div
                  initial={{ opacity: 0.95 }}
                  animate={{ opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.28 }}
                  className="pointer-events-none absolute inset-0 bg-white z-30"
                />
              )}
            </AnimatePresence>
          </motion.div>

          {/* MOBILE ZERO-SCROLL SHUTTER BAR (Directly beneath camera — tap to shoot immediately!) */}
          <div className="lg:hidden flex items-center gap-2">
            {!isMultiplayer || isHost ? (
              <button
                type="button"
                disabled={cameraStatus !== 'ready' || autoRunning || countdownNum !== null}
                onClick={handlePrimaryShootClick}
                className="flex-1 rounded-full bg-gradient-to-r from-[#C96B45] via-[#D94B7A] to-[#C96B45] active:scale-[0.98] text-white py-3 px-4 text-xs font-black shadow-[0_8px_20px_-6px_rgba(217,75,122,0.55)] transition disabled:opacity-45"
              >
                {countdownNum !== null
                  ? `Bersiap… ${countdownNum}`
                  : isMultiplayer
                    ? `📸 Foto #${(room?.currentShotIndex ?? 0) + 1} Bersama`
                    : shootMode === 'auto'
                      ? `📸 Auto ${captureCount} Foto (${timerSec}s)`
                      : soloPhotos[activeSlot]
                        ? `🔄 Retake #${activeSlot + 1}`
                        : `📸 Jepret Pose #${activeSlot + 1}!`}
              </button>
            ) : (
              <div className="flex-1 rounded-full bg-[#FFF7E8] border border-[#D9B272]/40 py-2.5 px-3 text-center text-[11px] font-bold text-[#264A3D]">
                Menunggu Host jepret…
              </div>
            )}

            {!isMultiplayer && filledSoloPhotos.length > 0 && (
              <button
                type="button"
                disabled={autoRunning || countdownNum !== null}
                onClick={() => {
                  const chosen =
                    selectedSlotIds.length > 0
                      ? filledSoloPhotos.filter((p) => selectedSlotIds.includes(p.id))
                      : filledSoloPhotos;
                  stopCamera();
                  onSoloComplete(chosen.length > 0 ? chosen : filledSoloPhotos);
                }}
                className="shrink-0 temu-btn-forest rounded-full py-3 px-4 text-xs font-extrabold inline-flex items-center gap-1"
              >
                Lanjut ({filledSoloPhotos.length}) <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}

            {isMultiplayer && isHost && roomShotIndicesDone.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  onRoomProceedEditor?.();
                }}
                className="shrink-0 temu-btn-forest rounded-full py-3 px-3.5 text-xs font-extrabold inline-flex items-center gap-1"
              >
                Edit ({roomShotIndicesDone.length}) <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Compact Shot Slots + Pose Prompt */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
              {Array.from({ length: captureCount }, (_, idx) => {
                const soloItem = !isMultiplayer ? soloPhotos[idx] : null;
                const roomSubs = isMultiplayer && room ? room.shots.filter((s) => s.shotIndex === idx) : [];
                const filled = isMultiplayer ? roomSubs.length > 0 : Boolean(soloItem);
                const isCur = isMultiplayer ? room?.currentShotIndex === idx : activeSlot === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => !isMultiplayer && setActiveSlot(idx)}
                    className={`relative h-10 w-12 sm:h-14 sm:w-16 rounded-lg sm:rounded-xl border-2 overflow-hidden flex items-center justify-center text-[11px] sm:text-xs font-extrabold shrink-0 transition ${
                      isCur
                        ? 'border-[#D94B7A] bg-[#FFF7E8] text-[#D94B7A] shadow-sm'
                        : filled
                          ? 'border-[#264A3D]/40 bg-white'
                          : 'border-dashed border-[#24231F]/20 bg-[#FFFDF9] text-[#6A6357]'
                    }`}
                  >
                    {soloItem ? (
                      <img src={soloItem.dataUrl} alt={`Pose ${idx + 1}`} className="h-full w-full object-cover" />
                    ) : roomSubs[0] ? (
                      <img src={roomSubs[0].dataUrl} alt={`Pose ${idx + 1}`} className="h-full w-full object-cover" />
                    ) : (
                      <span>{idx + 1}</span>
                    )}
                    {filled && (
                      <span className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full bg-[#264A3D] text-[#F4C66A] flex items-center justify-center">
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {!isMultiplayer && filledSoloPhotos.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSoloPhotos(Array.from({ length: captureCount }, () => null));
                  setSelectedSlotIds([]);
                  setActiveSlot(0);
                }}
                className="lg:hidden shrink-0 rounded-full bg-[#FFF7E8] border border-[#24231F]/12 px-2.5 py-1.5 text-[10.5px] font-bold text-[#6A6357] inline-flex items-center gap-1"
              >
                <RefreshCw className="h-3 w-3" /> Reset
              </button>
            )}
          </div>

          {/* Pose Idea Prompt */}
          <div className="flex items-center justify-between gap-2 rounded-xl sm:rounded-2xl bg-[#FFFDF9] border border-[#24231F]/10 px-3 py-1.5 sm:py-2.5">
            <div className="text-[11px] sm:text-xs font-bold text-[#24231F] flex items-center gap-1.5 min-w-0">
              <span className="rounded-md bg-[#F5E9D6] px-1.5 py-0.5 text-[9.5px] font-black uppercase text-[#C96B45] shrink-0">
                TRY
              </span>
              <span className="truncate">{activePrompt}</span>
            </div>
            <button
              type="button"
              onClick={() => setPoseIdx((i) => i + 1)}
              className="rounded-full p-1 hover:bg-[#FFF7E8] text-[#6A6357] shrink-0"
              title="Ide pose lain"
            >
              <Shuffle className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* RIGHT: Background / Face-Tracked AR Filters + Quick Toggles (Compact horizontal scroll on Mobile!) */}
        <div className="lg:col-span-5 space-y-2.5 sm:space-y-3">
          <div className="rounded-2xl sm:rounded-3xl bg-[#FFFDF9] border border-[#24231F]/10 p-3 sm:p-4 space-y-2.5 sm:space-y-3 shadow-xs">
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F5E9D6]/75 p-1">
              <button
                type="button"
                onClick={() => {
                  setShowSongDrawer(false);
                  setStudioPanelTab('background');
                }}
                className={`rounded-xl py-2 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                  !showSongDrawer && studioPanelTab === 'background'
                    ? 'bg-white text-[#24231F] shadow-sm'
                    : 'text-[#6A6357] hover:text-[#24231F]'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5 text-[#C96B45]" />
                Background
                {sceneId !== 'none' && <span className="h-2 w-2 rounded-full bg-[#D94B7A]" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSongDrawer(false);
                  setStudioPanelTab('filter');
                }}
                className={`rounded-xl py-2 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                  !showSongDrawer && studioPanelTab === 'filter'
                    ? 'bg-white text-[#24231F] shadow-sm'
                    : 'text-[#6A6357] hover:text-[#24231F]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#264A3D]" />
                Face Filter
                {(faceFilterId !== 'natural' || arPropId !== 'none') && (
                  <span className="h-2 w-2 rounded-full bg-[#D94B7A]" />
                )}
              </button>
            </div>

            {showSongDrawer ? (
              /* SONG LYRICS PICKER (Puts real song lyric lines onto each photo frame!) */
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#C96B45]">
                    🎵 LIRIK LAGU DI FOTO STRIP
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSongDrawer(false)}
                    className="text-[11px] font-bold text-[#6A6357] underline"
                  >
                    Tutup
                  </button>
                </div>
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {SONG_LYRIC_PACKS.map((pack) => {
                    const active = selectedSongId === pack.id;
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => {
                          setSelectedSongId(pack.id);
                          onSongLyricLinesChange(pack.lines);
                        }}
                        className={`w-full text-left rounded-2xl border p-2.5 transition ${
                          active
                            ? 'border-[#D94B7A] bg-[#FDF2F8]'
                            : 'border-[#24231F]/10 bg-[#FFF7E8]/60 hover:bg-[#FFF7E8]'
                        }`}
                      >
                        <div className="text-xs font-extrabold text-[#24231F]">{pack.title}</div>
                        <div className="text-[10px] font-semibold text-[#6A6357]">{pack.artist}</div>
                        {pack.lines[0] && (
                          <div className="text-[10px] font-mono text-[#9D174D] mt-0.5 truncate">
                            “{pack.lines[0]}”
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : studioPanelTab === 'background' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#6A6357]">
                    SCENES · VIRTUAL BACKGROUND
                  </span>
                  <span className="text-[10px] font-bold text-[#264A3D]">
                    {PHOTOBOOTH_SCENES.find((s) => s.id === sceneId)?.name}
                  </span>
                </div>
                <div className="flex overflow-x-auto gap-2.5 pb-1 lg:grid lg:grid-cols-4 lg:overflow-visible">
                  {PHOTOBOOTH_SCENES.map((sc) => {
                    const active = sceneId === sc.id;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => setSceneId(sc.id)}
                        className="flex flex-col items-center gap-1 group shrink-0"
                      >
                        <div
                          style={{ backgroundColor: sc.previewBg }}
                          className={`h-12 w-12 lg:h-14 lg:w-14 rounded-full overflow-hidden border-[2.5px] flex items-center justify-center transition ${
                            active
                              ? 'border-[#24231F] ring-2 ring-[#D94B7A] scale-105'
                              : 'border-[#24231F]/15 group-hover:scale-105'
                          }`}
                        >
                          {sc.imageUrl ? (
                            <img src={sc.imageUrl} alt={sc.name} className="h-full w-full object-cover" />
                          ) : (
                            <span className="text-base font-bold text-[#6A6357]">✕</span>
                          )}
                        </div>
                        <span className="text-[9.5px] lg:text-[10px] font-bold text-[#6A6357] truncate max-w-[60px]">
                          {sc.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#6A6357]">
                      FACE FILTERS (IKUT GERAK WAJAH!)
                    </span>
                    <span className="text-[10px] font-bold text-[#D94B7A]">AI Tracking</span>
                  </div>
                  <div className="flex overflow-x-auto gap-2 pb-1 lg:grid lg:grid-cols-4 lg:max-h-44 lg:overflow-y-auto lg:overflow-x-hidden pr-1">
                    {CAMERA_AR_PROPS.map((p) => {
                      const active = arPropId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setArPropId(p.id)}
                          className="flex flex-col items-center gap-1 group shrink-0"
                        >
                          <div
                            style={{ backgroundColor: p.accent }}
                            className={`h-11 w-11 lg:h-12 lg:w-12 rounded-full border-2 flex items-center justify-center text-lg lg:text-xl transition ${
                              active
                                ? 'border-[#24231F] ring-2 ring-[#D94B7A] scale-105'
                                : 'border-[#24231F]/12 group-hover:scale-105'
                            }`}
                          >
                            {p.emoji}
                          </div>
                          <span className="text-[9.5px] font-bold text-[#6A6357] truncate max-w-[56px]">
                            {p.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#6A6357] mb-1.5">
                    TONE &amp; BEAUTY FILTER
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {CAMERA_FACE_FILTERS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFaceFilterId(f.id)}
                        className={`rounded-xl border py-1.5 px-1 text-[10px] font-extrabold transition ${
                          faceFilterId === f.id
                            ? 'bg-[#C96B45] text-white border-[#C96B45]'
                            : 'bg-[#FFF7E8] text-[#24231F] border-[#24231F]/10'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Quick Studio Toggle Row: 3s, 1 by 1, Guide, Flash, Flip, Song! (Screenshot 2!) */}
            <div className="grid grid-cols-6 gap-1.5 pt-2 border-t border-[#24231F]/8">
              <button
                type="button"
                onClick={() => setTimerSec((t) => (t === 3 ? 5 : 3))}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-[#24231F]/12 bg-[#FFF7E8] py-2 text-[10px] font-extrabold text-[#24231F]"
              >
                <Timer className="h-3.5 w-3.5" />
                <span>{timerSec}s</span>
              </button>

              {!isMultiplayer ? (
                <button
                  type="button"
                  onClick={() => setShootMode((m) => (m === 'one-by-one' ? 'auto' : 'one-by-one'))}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border py-2 text-[10px] font-extrabold ${
                    shootMode === 'one-by-one'
                      ? 'border-[#D94B7A] bg-[#FDF2F8] text-[#D94B7A]'
                      : 'border-[#264A3D] bg-[#E9F2EC] text-[#264A3D]'
                  }`}
                >
                  <Hand className="h-3.5 w-3.5" />
                  <span>{shootMode === 'one-by-one' ? '1 by 1' : 'Auto'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => startCamera(facingMode === 'user' ? 'environment' : 'user')}
                  className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-[#24231F]/12 bg-[#FFF7E8] py-2 text-[10px] font-extrabold text-[#24231F]"
                >
                  <SwitchCamera className="h-3.5 w-3.5" />
                  <span>Cam</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowPoseGuide((g) => !g)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border py-2 text-[10px] font-extrabold ${
                  showPoseGuide
                    ? 'border-[#264A3D] bg-[#E9F2EC] text-[#264A3D]'
                    : 'border-[#24231F]/12 bg-[#FFF7E8] text-[#6A6357]'
                }`}
              >
                <PersonStanding className="h-3.5 w-3.5" />
                <span>Guide</span>
              </button>

              <button
                type="button"
                onClick={() => setFlashEnabled((f) => !f)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border py-2 text-[10px] font-extrabold ${
                  flashEnabled
                    ? 'border-[#F4C66A] bg-[#FFF2CC] text-[#24231F]'
                    : 'border-[#24231F]/12 bg-[#FFF7E8] text-[#6A6357]'
                }`}
              >
                {flashEnabled ? <Zap className="h-3.5 w-3.5" /> : <ZapOff className="h-3.5 w-3.5" />}
                <span>Flash</span>
              </button>

              <button
                type="button"
                onClick={() => setMirrored((m) => !m)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border py-2 text-[10px] font-extrabold ${
                  mirrored
                    ? 'border-[#264A3D]/35 bg-[#E9F2EC] text-[#264A3D]'
                    : 'border-[#24231F]/12 bg-[#FFF7E8] text-[#6A6357]'
                }`}
              >
                <FlipHorizontal2 className="h-3.5 w-3.5" />
                <span>Flip</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSongDrawer((s) => !s)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border py-2 text-[10px] font-extrabold ${
                  songLyricLines.length > 0 || showSongDrawer
                    ? 'border-[#D94B7A] bg-[#FDF2F8] text-[#D94B7A]'
                    : 'border-[#24231F]/12 bg-[#FFF7E8] text-[#24231F]'
                }`}
                title="Tambah potongan lirik lagu ke foto"
              >
                <Music className="h-3.5 w-3.5" />
                <span>Song</span>
              </button>
            </div>

            {/* Extra Camera Utility Row: Pose Count + Front/Rear Switch + Shutter Sound + Camera Off */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              {!isMultiplayer && onCaptureCountChange ? (
                <div className="inline-flex rounded-full bg-[#FFF7E8] border border-[#24231F]/10 p-0.5 font-bold">
                  {([1, 2, 4, 6] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      disabled={autoRunning}
                      onClick={() => onCaptureCountChange(cnt)}
                      className={`rounded-full px-2 py-0.5 transition ${
                        captureCount === cnt ? 'bg-[#264A3D] text-[#FFFDF9]' : 'text-[#6A6357]'
                      }`}
                    >
                      {cnt}×
                    </button>
                  ))}
                </div>
              ) : (
                <span className="font-bold text-[#6A6357]">
                  {roomShotIndicesDone.length}/{room?.captureCount ?? captureCount} pose
                </span>
              )}

              <div className="hidden lg:flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const next = !muted;
                    setMuted(next);
                    photoboothAudio.setMuted(next);
                  }}
                  className="rounded-full bg-[#FFF7E8] border border-[#24231F]/12 p-1.5 text-[#24231F]"
                  title={muted ? 'Nyalakan suara shutter' : 'Bisukan shutter'}
                >
                  {muted ? <VolumeX className="h-3 w-3 text-[#C96B45]" /> : <Volume2 className="h-3 w-3" />}
                </button>
                {cameraStatus === 'ready' && (
                  <>
                    <button
                      type="button"
                      onClick={() => startCamera(facingMode === 'user' ? 'environment' : 'user')}
                      className="rounded-full bg-[#FFF7E8] border border-[#24231F]/12 px-2.5 py-1 font-bold text-[#24231F] inline-flex items-center gap-1"
                    >
                      <SwitchCamera className="h-3 w-3" /> {facingMode === 'user' ? 'Belakang' : 'Depan'}
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="rounded-full bg-[#FCEEEF] px-2.5 py-1 font-bold text-[#C96B45] inline-flex items-center gap-1"
                    >
                      <CameraOff className="h-3 w-3" /> Off
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Desktop Primary CTA & Next Buttons (Mobile uses the Zero-Scroll bar directly below camera!) */}
            <div className="hidden lg:block space-y-2.5">
              {!isMultiplayer || isHost ? (
                <button
                  type="button"
                  disabled={cameraStatus !== 'ready' || autoRunning || countdownNum !== null}
                  onClick={handlePrimaryShootClick}
                  className="w-full rounded-full bg-gradient-to-r from-[#C96B45] via-[#D94B7A] to-[#C96B45] hover:brightness-105 text-white py-3.5 text-sm font-black shadow-[0_8px_22px_-6px_rgba(217,75,122,0.55)] active:translate-y-0.5 transition disabled:opacity-45"
                >
                  {countdownNum !== null
                    ? `Bersiap… ${countdownNum}`
                    : isMultiplayer
                      ? `📸 Ambil Pose #${(room?.currentShotIndex ?? 0) + 1} Bersama!`
                      : shootMode === 'auto'
                        ? `📸 Siap! Auto ${captureCount} Foto (${timerSec}s)`
                        : soloPhotos[activeSlot]
                          ? `🔄 Retake Pose #${activeSlot + 1}`
                          : `📸 Jepret Pose #${activeSlot + 1}!`}
                </button>
              ) : (
                <div className="rounded-2xl bg-[#FFF7E8] border border-[#D9B272]/40 p-3 text-center text-xs font-bold text-[#264A3D]">
                  Kamera kamu siap! Menunggu Host memulai hitung mundur bersama…
                </div>
              )}

              {!isMultiplayer && filledSoloPhotos.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSoloPhotos(Array.from({ length: captureCount }, () => null));
                      setSelectedSlotIds([]);
                      setActiveSlot(0);
                    }}
                    className="rounded-full bg-[#FFF7E8] border border-[#24231F]/12 px-3.5 py-2.5 text-xs font-bold text-[#6A6357] inline-flex items-center gap-1"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Reset
                  </button>
                  <button
                    type="button"
                    disabled={autoRunning || countdownNum !== null}
                    onClick={() => {
                      const chosen =
                        selectedSlotIds.length > 0
                          ? filledSoloPhotos.filter((p) => selectedSlotIds.includes(p.id))
                          : filledSoloPhotos;
                      stopCamera();
                      onSoloComplete(chosen.length > 0 ? chosen : filledSoloPhotos);
                    }}
                    className="flex-1 temu-btn-forest rounded-full py-2.5 text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                  >
                    Lanjut Pilih &amp; Hias ({filledSoloPhotos.length})
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {isMultiplayer && isHost && roomShotIndicesDone.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    onRoomProceedEditor?.();
                  }}
                  className="w-full temu-btn-forest rounded-full py-2.5 text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                >
                  Lanjut Hias &amp; Cetak Bersama ({roomShotIndicesDone.length} Pose)
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {isMultiplayer && room && (
            <div className="rounded-3xl bg-[#FFFDF9] border border-[#24231F]/10 p-3.5 space-y-2.5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase text-[#264A3D] inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> Kamera Teman ({room.participants.length})
                </span>
                <span className="text-[10px] font-bold text-[#C96B45]">Sinkron Realtime</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {room.participants
                  .filter((p) => p.userId !== currentUserId)
                  .map((p) => {
                    const thumb = partnerPreviews[p.userId] ?? p.lastPreviewUrl;
                    return (
                      <div
                        key={p.userId}
                        className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-[#1E1D1B] border border-[#24231F]/15 flex items-center justify-center"
                      >
                        {thumb ? (
                          <img src={thumb} alt={p.displayName} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex flex-col items-center gap-1 p-2 text-center">
                            <TemuAvatar seed={p.avatarSeed} color={p.avatarColor} name={p.displayName} size={32} />
                            <span className="text-[9.5px] font-semibold text-[#FFF7E8]/70">
                              {p.cameraStatus === 'ready' ? 'Menyiapkan…' : 'Kamera mati'}
                            </span>
                          </div>
                        )}
                        <span className="absolute bottom-1 left-1 rounded-full bg-black/60 px-2 py-0.5 text-[9.5px] font-bold text-white truncate max-w-[85%]">
                          {p.displayName}
                        </span>
                      </div>
                    );
                  })}
                {room.participants.length === 1 && (
                  <div className="col-span-2 rounded-2xl border border-dashed border-[#C96B45]/40 bg-[#FFF7E8] p-3 text-center text-[11px] text-[#6A6357]">
                    Bagikan kode <strong className="text-[#264A3D]">{room.roomCode}</strong> agar temanmu ikut tampil di sini!
                  </div>
                )}
              </div>

              {isHost && roomShotIndicesDone.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {roomShotIndicesDone.map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onRoomStartCountdown?.(idx, timerSec)}
                      className="rounded-full bg-[#FFF7E8] border border-[#24231F]/12 px-2.5 py-0.5 text-[10px] font-bold text-[#C96B45] inline-flex items-center gap-1"
                    >
                      <RotateCcw className="h-2.5 w-2.5" /> Retake #{idx + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
