import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera,
  CameraOff,
  Check,
  FlipHorizontal2,
  Hand,
  Image as ImageIcon,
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
  ArrowRight,
  PersonStanding,
} from 'lucide-react';
import {
  CAMERA_AR_PROPS,
  CAMERA_FACE_FILTERS,
  PHOTOBOOTH_SCENES,
  POSE_PROMPTS,
  type CameraArPropId,
  type CameraFaceFilterId,
  type CameraSceneId,
  type CameraStatus,
  type CapturedPhotoItem,
  type PhotoboothMode,
  type PhotoboothRoomState,
} from '../../shared/photoboothTypes';
import type { ImageSegmenter } from '@mediapipe/tasks-vision';
import { getLivePersonSegmenter } from './liveSegmenter';
import { photoboothAudio } from './shutterAudio';
import { TemuAvatar } from '../components/Illustrations';

interface CameraStudioProps {
  mode: PhotoboothMode;
  captureCount: 4 | 6;
  onCaptureCountChange?: (count: 4 | 6) => void;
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

function drawCuteArProp(
  ctx: CanvasRenderingContext2D,
  propId: CameraArPropId,
  w: number,
  h: number,
  nowMs: number
) {
  if (propId === 'none') return;
  ctx.save();
  const cx = w * 0.5;
  const topY = h * 0.16;

  if (propId === 'cat-ears') {
    const drawEar = (side: -1 | 1) => {
      ctx.save();
      ctx.translate(cx + side * w * 0.18, topY + h * 0.04);
      ctx.rotate(side * 0.22);
      ctx.fillStyle = '#24231F';
      ctx.beginPath();
      ctx.moveTo(0, -h * 0.13);
      ctx.lineTo(-w * 0.09, h * 0.05);
      ctx.lineTo(w * 0.09, h * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F9A8D4';
      ctx.beginPath();
      ctx.moveTo(0, -h * 0.09);
      ctx.lineTo(-w * 0.05, h * 0.03);
      ctx.lineTo(w * 0.05, h * 0.03);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawEar(-1);
    drawEar(1);
  } else if (propId === 'bunny-ears') {
    const drawBunny = (side: -1 | 1) => {
      ctx.save();
      ctx.translate(cx + side * w * 0.13, topY + h * 0.02);
      ctx.rotate(side * (0.14 + Math.sin(nowMs * 0.004) * 0.04));
      ctx.fillStyle = '#FFFDF9';
      ctx.strokeStyle = '#F3C7C7';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.08, w * 0.055, h * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FBCFE8';
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.075, w * 0.028, h * 0.095, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawBunny(-1);
    drawBunny(1);
  } else if (propId === 'heart-crown') {
    const hearts = [-0.22, -0.11, 0, 0.11, 0.22];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    hearts.forEach((off, i) => {
      const bob = Math.sin(nowMs * 0.005 + i) * 5;
      const sz = i === 2 ? Math.round(w * 0.085) : Math.round(w * 0.062);
      ctx.font = `${sz}px "Apple Color Emoji","Segoe UI Emoji",sans-serif`;
      ctx.fillText(i % 2 === 0 ? '💖' : '🌸', cx + off * w, topY + Math.abs(off) * h * 0.22 + bob);
    });
  } else if (propId === 'sparkle-aura') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const spots = [
      [0.14, 0.16, '✨'],
      [0.86, 0.18, '🌟'],
      [0.12, 0.78, '💫'],
      [0.88, 0.76, '✨'],
      [0.24, 0.1, '⭐'],
      [0.76, 0.11, '💖'],
    ] as const;
    spots.forEach(([sx, sy, em], i) => {
      const pulse = 0.88 + Math.sin(nowMs * 0.006 + i * 1.3) * 0.18;
      ctx.font = `${Math.round(w * 0.065 * pulse)}px "Apple Color Emoji","Segoe UI Emoji",sans-serif`;
      ctx.fillText(em, sx * w, sy * h);
    });
  } else if (propId === 'blush-cute') {
    const drawCheek = (xPos: number) => {
      const grad = ctx.createRadialGradient(xPos, h * 0.56, 4, xPos, h * 0.56, w * 0.09);
      grad.addColorStop(0, 'rgba(255, 132, 168, 0.55)');
      grad.addColorStop(1, 'rgba(255, 132, 168, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(xPos, h * 0.56, w * 0.09, 0, Math.PI * 2);
      ctx.fill();
    };
    drawCheek(w * 0.34);
    drawCheek(w * 0.66);
  }
  ctx.restore();
}

export function CameraStudio({
  mode,
  captureCount,
  onCaptureCountChange,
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
  const sceneImgMapRef = useRef<Map<string, HTMLImageElement>>(new Map());

  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('off');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirrored, setMirrored] = useState(true);
  const [muted, setMuted] = useState(false);

  // Studio Creative Tabs (Reference Screenshot 2!)
  const [studioPanelTab, setStudioPanelTab] = useState<'background' | 'filter'>('background');
  const [sceneId, setSceneId] = useState<CameraSceneId>('none');
  const [segmenterLoading, setSegmenterLoading] = useState(false);
  const [faceFilterId, setFaceFilterId] = useState<CameraFaceFilterId>('natural');
  const [arPropId, setArPropId] = useState<CameraArPropId>('none');

  // Quick Studio Toggles (3s/5s, Auto/1by1, Guide, Flash, Flip, Sound)
  const [timerSec, setTimerSec] = useState<3 | 5>(3);
  const [shootMode, setShootMode] = useState<'auto' | 'one-by-one'>('one-by-one');
  const [showPoseGuide, setShowPoseGuide] = useState(false);
  const [flashEnabled, setFlashEnabled] = useState(true);
  const [poseIdx, setPoseIdx] = useState(0);

  const [countdownNum, setCountdownNum] = useState<number | null>(null);
  const [flashActive, setFlashActive] = useState(false);
  const [autoRunning, setAutoRunning] = useState(false);

  // Solo captured photos
  const [soloPhotos, setSoloPhotos] = useState<(CapturedPhotoItem | null)[]>(() =>
    Array.from({ length: captureCount }, () => null)
  );
  const [activeSlot, setActiveSlot] = useState(0);
  const [selectedSlotIds, setSelectedSlotIds] = useState<string[]>([]);

  const lastTriggeredCountdownRef = useRef<number>(0);
  const autoAbortRef = useRef(false);

  // Live settings refs for smooth 30fps canvas compositor loop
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

  // Preload chosen virtual scene image & lazy-init MediaPipe AI segmenter when user selects a scene!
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
      setSegmenterLoading(true);
      void getLivePersonSegmenter().then((seg) => {
        segmenterRef.current = seg;
        setSegmenterLoading(false);
      });
    }
  }, [sceneId]);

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

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: desiredFacing },
              width: { ideal: 960 },
              height: { ideal: 720 },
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

  // Privacy guarantee: ALWAYS stop camera hardware immediately on unmount!
  useEffect(() => {
    return () => {
      autoAbortRef.current = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // Real-Time Live Canvas Compositor (Renders Video + Virtual AI Scene + Face Filter + AR Props!)
  useEffect(() => {
    if (cameraStatus !== 'ready') return;
    let rafId = 0;
    let lastVideoTime = -1;

    if (!personCanvasRef.current) personCanvasRef.current = document.createElement('canvas');
    if (!maskCanvasRef.current) maskCanvasRef.current = document.createElement('canvas');

    const renderLoop = (now: number) => {
      const video = videoRef.current;
      const outCanvas = previewCanvasRef.current;
      if (video && outCanvas && video.readyState >= 2 && video.videoWidth > 0) {
        const w = 640;
        const h = 480;
        if (outCanvas.width !== w || outCanvas.height !== h) {
          outCanvas.width = w;
          outCanvas.height = h;
        }
        const ctx = outCanvas.getContext('2d')!;
        const fSpec = CAMERA_FACE_FILTERS.find((f) => f.id === faceFilterRef.current) ?? CAMERA_FACE_FILTERS[0];
        const activeScene = sceneIdRef.current;
        const sceneImg = activeScene !== 'none' ? sceneImgMapRef.current.get(activeScene) : null;

        // Compute object-fit cover draw dimensions for webcam video
        const vScale = Math.max(w / video.videoWidth, h / video.videoHeight);
        const vw = video.videoWidth * vScale;
        const vh = video.videoHeight * vScale;
        const vx = (w - vw) / 2;
        const vy = (h - vh) / 2;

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

        if (sceneImg) {
          // 1. Draw chosen virtual scene background full-bleed
          const sScale = Math.max(w / sceneImg.width, h / sceneImg.height);
          const sw = sceneImg.width * sScale;
          const sh = sceneImg.height * sScale;
          ctx.drawImage(sceneImg, (w - sw) / 2, (h - sh) / 2, sw, sh);

          // 2. Real-time MediaPipe SelfieSegmenter cutout (or graceful oval portrait fallback)
          const seg = segmenterRef.current;
          const pCanvas = personCanvasRef.current!;
          if (pCanvas.width !== w || pCanvas.height !== h) {
            pCanvas.width = w;
            pCanvas.height = h;
          }
          const pCtx = pCanvas.getContext('2d')!;
          pCtx.clearRect(0, 0, w, h);
          drawVideoFiltered(pCtx);

          let usedAiMask = false;
          if (seg && video.currentTime !== lastVideoTime) {
            lastVideoTime = video.currentTime;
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
                  // Smooth feathered alpha around person edges!
                  const c = data[i];
                  const alpha = c <= 0.35 ? 0 : c >= 0.65 ? 255 : Math.round(((c - 0.35) / 0.3) * 255);
                  out[i * 4 + 3] = alpha;
                }
                mCtx.putImageData(imgData, 0, 0);
                conf.close();
                res.close();
                usedAiMask = true;
              }
            } catch {
              usedAiMask = false;
            }
          }

          if (usedAiMask || (seg && maskCanvasRef.current && maskCanvasRef.current.width > 0)) {
            pCtx.save();
            pCtx.globalCompositeOperation = 'destination-in';
            if (mirroredRef.current) {
              pCtx.translate(w, 0);
              pCtx.scale(-1, 1);
            }
            pCtx.drawImage(maskCanvasRef.current!, vx, vy, vw, vh);
            pCtx.restore();
            ctx.drawImage(pCanvas, 0, 0);
          } else {
            // Soft portrait cutout fallback while model initializes or on non-WASM browsers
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
          // Normal full-frame webcam with selected Face Filter
          drawVideoFiltered(ctx);
        }

        // Optional subtle Face Filter tint overlay
        if (fSpec.tint) {
          ctx.fillStyle = fSpec.tint;
          ctx.fillRect(0, 0, w, h);
        }

        // Live Cute AR Props overlay (baked into captured photos too!)
        drawCuteArProp(ctx, arPropRef.current, w, h, now);
      }

      rafId = window.requestAnimationFrame(renderLoop);
    };

    rafId = window.requestAnimationFrame(renderLoop);
    return () => window.cancelAnimationFrame(rafId);
  }, [cameraStatus]);

  // Capture from the LIVE composited canvas (includes Virtual Background + Face Filter + AR Props!)
  const captureCurrentFrame = useCallback((maxWidth = 840, quality = 0.88): string | null => {
    const src = previewCanvasRef.current;
    if (!src || src.width === 0) return null;
    if (src.width <= maxWidth) {
      return src.toDataURL('image/jpeg', quality);
    }
    const ratio = src.height / src.width;
    const tmp = document.createElement('canvas');
    tmp.width = maxWidth;
    tmp.height = Math.round(maxWidth * ratio);
    tmp.getContext('2d')?.drawImage(src, 0, 0, tmp.width, tmp.height);
    return tmp.toDataURL('image/jpeg', quality);
  }, []);

  // Couple & Group Mode: Stream live composited thumbnails (~1.2fps) so partners see your background & filter too!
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

  // Couple & Group Mode: Synchronized Server Countdown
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

  // Solo Mode: Countdown & capture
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

  return (
    <div className="space-y-4">
      {/* Hidden source video element feeding the real-time compositor canvas */}
      <video ref={videoRef} autoPlay playsInline muted className="hidden" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Live Viewfinder + Pose Prompt + Shot Slot Dots (Reference Screenshot 2!) */}
        <div className="lg:col-span-7 space-y-3">
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative aspect-[4/3] w-full overflow-hidden rounded-[1.85rem] bg-[#1A1A18] border-[3px] border-[#D9B272]/70 shadow-[0_18px_40px_-14px_rgba(36,35,31,0.45)]"
          >
            <canvas
              ref={previewCanvasRef}
              className={`h-full w-full object-cover ${cameraStatus === 'ready' ? 'opacity-100' : 'opacity-0'}`}
            />

            {/* Optional Silhouette Pose Guide Overlay */}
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

            {/* User Name Pill Bottom-Left (Just like Screenshot 2!) */}
            {cameraStatus === 'ready' && (
              <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5">
                <span className="rounded-full bg-[#C96B45] px-3 py-1 text-xs font-extrabold text-[#FFFDF9] shadow-md">
                  {currentUserName}
                </span>
                {segmenterLoading && (
                  <span className="rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-bold text-[#F4C66A]">
                    Memuat AI Background…
                  </span>
                )}
              </div>
            )}

            {/* Camera Off / Permission Gate */}
            {cameraStatus !== 'ready' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#264A3D] via-[#1C382E] to-[#152821] text-[#FFF7E8]">
                <div className="h-14 w-14 rounded-2xl bg-[#F4C66A]/18 border border-[#F4C66A]/45 flex items-center justify-center mb-3">
                  <Camera className="h-7 w-7 text-[#F4C66A]" />
                </div>
                <h3 className="text-base sm:text-lg font-extrabold">
                  {cameraStatus === 'requesting'
                    ? 'Meminta Izin Kamera…'
                    : cameraError
                      ? 'Kamera Belum Dapat Diakses'
                      : 'Aktifkan Kameramu'}
                </h3>
                <p className="mt-1.5 max-w-sm text-xs text-[#FFF7E8]/80 leading-relaxed">
                  {cameraError ??
                    'Kamera hanya menyala setelah kamu izinkan dan otomatis mati saat sesi ditutup. Kamu bisa pasang virtual background & filter langsung!'}
                </p>
                <button
                  type="button"
                  disabled={cameraStatus === 'requesting'}
                  onClick={() => startCamera(facingMode)}
                  className="mt-4 temu-btn-primary rounded-full px-6 py-2.5 text-xs font-extrabold inline-flex items-center gap-2"
                >
                  <Camera className="h-4 w-4" />
                  {cameraStatus === 'requesting' ? 'Menghubungkan…' : 'Izinkan & Buka Kamera'}
                </button>
              </div>
            )}

            {/* Animated Countdown 3-2-1 */}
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
                  <span className="font-bola-display text-7xl sm:text-8xl text-[#FFF7E8] drop-shadow-[0_8px_24px_rgba(0,0,0,0.65)]">
                    {countdownNum}
                  </span>
                  <span className="mt-2 rounded-full bg-[#24231F]/85 px-3.5 py-1 text-xs font-extrabold text-[#F4C66A]">
                    {isMultiplayer ? 'Senyum bareng!' : 'Siap bergaya!'}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Camera Flash Burst */}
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

          {/* Pose Idea Prompt ("TRY: half a heart each..." from Screenshot 2!) */}
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#FFFDF9] border border-[#24231F]/10 px-4 py-2.5">
            <div className="text-xs font-bold text-[#24231F] flex items-center gap-2 min-w-0">
              <span className="rounded-md bg-[#F5E9D6] px-1.5 py-0.5 text-[10px] font-black uppercase text-[#C96B45] shrink-0">
                COBA POSE
              </span>
              <span className="truncate">{activePrompt}</span>
            </div>
            <button
              type="button"
              onClick={() => setPoseIdx((i) => i + 1)}
              className="rounded-full p-1.5 hover:bg-[#FFF7E8] text-[#6A6357] shrink-0"
              title="Ide pose lain"
            >
              <Shuffle className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Shot Progress Numbered Boxes (1, 2, 3, 4...) */}
          <div className="flex flex-wrap items-center justify-center gap-2">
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
                  className={`relative h-14 w-16 rounded-xl border-2 overflow-hidden flex items-center justify-center text-xs font-extrabold transition ${
                    isCur
                      ? 'border-[#C96B45] bg-[#FFF7E8] text-[#C96B45] shadow-sm scale-105'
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
                    <span className="absolute bottom-0.5 right-0.5 h-4 w-4 rounded-full bg-[#264A3D] text-[#F4C66A] flex items-center justify-center">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: Background Scenes + Face Filter Tabs + Quick Studio Pill Row + Big CTA! */}
        <div className="lg:col-span-5 space-y-3">
          {/* Background / Face Filter Segmented Tabs */}
          <div className="rounded-3xl bg-[#FFFDF9] border border-[#24231F]/10 p-4 space-y-3 shadow-xs">
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F5E9D6]/75 p-1">
              <button
                type="button"
                onClick={() => setStudioPanelTab('background')}
                className={`rounded-xl py-2 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                  studioPanelTab === 'background'
                    ? 'bg-white text-[#24231F] shadow-sm'
                    : 'text-[#6A6357] hover:text-[#24231F]'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5 text-[#C96B45]" />
                Background
                {sceneId !== 'none' && <span className="h-2 w-2 rounded-full bg-[#C96B45]" />}
              </button>
              <button
                type="button"
                onClick={() => setStudioPanelTab('filter')}
                className={`rounded-xl py-2 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                  studioPanelTab === 'filter'
                    ? 'bg-white text-[#24231F] shadow-sm'
                    : 'text-[#6A6357] hover:text-[#24231F]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#264A3D]" />
                Face Filter
                {(faceFilterId !== 'natural' || arPropId !== 'none') && (
                  <span className="h-2 w-2 rounded-full bg-[#264A3D]" />
                )}
              </button>
            </div>

            {studioPanelTab === 'background' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#6A6357]">
                    SCENES · VIRTUAL BACKGROUND
                  </span>
                  <span className="text-[10px] font-bold text-[#264A3D]">
                    {PHOTOBOOTH_SCENES.find((s) => s.id === sceneId)?.name}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2.5">
                  {PHOTOBOOTH_SCENES.map((sc) => {
                    const active = sceneId === sc.id;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => setSceneId(sc.id)}
                        className="flex flex-col items-center gap-1 group"
                        title={sc.name}
                      >
                        <div
                          style={{ backgroundColor: sc.previewBg }}
                          className={`h-14 w-14 rounded-full overflow-hidden border-[2.5px] flex items-center justify-center transition ${
                            active
                              ? 'border-[#24231F] ring-2 ring-[#C96B45] scale-105'
                              : 'border-[#24231F]/15 group-hover:scale-105'
                          }`}
                        >
                          {sc.imageUrl ? (
                            <img src={sc.imageUrl} alt={sc.name} className="h-full w-full object-cover" />
                          ) : (
                            <span className="text-base font-bold text-[#6A6357]">✕</span>
                          )}
                        </div>
                        <span className="text-[10px] font-bold text-[#6A6357] truncate max-w-[62px]">{sc.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#6A6357] mb-1.5">
                    WARNA &amp; BEAUTY FILTER
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {CAMERA_FACE_FILTERS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFaceFilterId(f.id)}
                        className={`rounded-xl border py-1.5 px-1 text-[10.5px] font-extrabold transition ${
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
                <div>
                  <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#6A6357] mb-1.5">
                    AKSESORIS LUCU LIVE (AR)
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {CAMERA_AR_PROPS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setArPropId(p.id)}
                        className={`rounded-xl border py-1.5 px-2 text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 transition ${
                          arPropId === p.id
                            ? 'bg-[#264A3D] text-[#F4C66A] border-[#264A3D]'
                            : 'bg-[#FFF7E8] text-[#24231F] border-[#24231F]/10'
                        }`}
                      >
                        <span>{p.emoji}</span>
                        <span className="truncate">{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Compact Studio Quick-Toggle Pill Row (3s, 1 by 1, Guide, Flash, Flip, Sound) */}
            <div className="grid grid-cols-6 gap-1.5 pt-2 border-t border-[#24231F]/8">
              <button
                type="button"
                onClick={() => setTimerSec((t) => (t === 3 ? 5 : 3))}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-[#24231F]/12 bg-[#FFF7E8] hover:bg-[#F5E9D6] py-2 text-[10px] font-extrabold text-[#24231F]"
                title="Durasi countdown"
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
                      ? 'border-[#C96B45] bg-[#FCEEEF] text-[#C96B45]'
                      : 'border-[#264A3D] bg-[#E9F2EC] text-[#264A3D]'
                  }`}
                  title="Mode ambil 1 per 1 atau otomatis"
                >
                  <Hand className="h-3.5 w-3.5" />
                  <span>{shootMode === 'one-by-one' ? '1 by 1' : 'Auto'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => startCamera(facingMode === 'user' ? 'environment' : 'user')}
                  className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-[#24231F]/12 bg-[#FFF7E8] py-2 text-[10px] font-extrabold text-[#24231F]"
                  title="Ganti kamera depan/belakang"
                >
                  <SwitchCamera className="h-3.5 w-3.5" />
                  <span>Kamera</span>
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
                title="Panduan posisi wajah"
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
                title="Efek flash kamera"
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
                title="Flip / mirror kamera"
              >
                <FlipHorizontal2 className="h-3.5 w-3.5" />
                <span>Flip</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  photoboothAudio.setMuted(next);
                }}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-[#24231F]/12 bg-[#FFF7E8] py-2 text-[10px] font-extrabold text-[#24231F]"
                title="Suara shutter"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5 text-[#C96B45]" /> : <Volume2 className="h-3.5 w-3.5" />}
                <span>Sound</span>
              </button>
            </div>

            {/* Extra Camera Utility Row (4/6 foto + Switch Front/Rear + Turn Off) */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              {!isMultiplayer && onCaptureCountChange ? (
                <div className="inline-flex rounded-full bg-[#FFF7E8] border border-[#24231F]/10 p-0.5 font-bold">
                  {([4, 6] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      disabled={autoRunning}
                      onClick={() => onCaptureCountChange(cnt)}
                      className={`rounded-full px-2.5 py-0.5 transition ${
                        captureCount === cnt ? 'bg-[#264A3D] text-[#FFFDF9]' : 'text-[#6A6357]'
                      }`}
                    >
                      {cnt} Pose
                    </button>
                  ))}
                </div>
              ) : (
                <span className="font-bold text-[#6A6357]">
                  {roomShotIndicesDone.length}/{room?.captureCount ?? captureCount} pose tersimpan
                </span>
              )}

              {cameraStatus === 'ready' && (
                <div className="flex items-center gap-1.5">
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
                </div>
              )}
            </div>

            {/* BIG VIBRANT PRIMARY CTA ("I'm ready" / "Jepret Pose #X") */}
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

            {/* Next Step Button: Pick / Decorate */}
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

          {/* Partner Live Camera Grid in Couple / Group Mode */}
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
