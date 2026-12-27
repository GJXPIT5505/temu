import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Crop,
  Frame,
  Maximize2,
  Paintbrush,
  Redo2,
  RotateCw,
  Sliders,
  Sparkles,
  Type,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import {
  DIE_CUT_STICKERS,
  FILTER_PRESETS,
  PHOTOBOOTH_TEMPLATES,
  QUICK_TEXT_CHIPS,
  SONG_LYRIC_PACKS,
  STRIP_LAYOUTS,
  type CapturedPhotoItem,
  type DieCutStickerSpec,
  type DoodleStroke,
  type OverlayFontFamily,
  type PhotoboothEditorState,
  type PhotoboothTemplateId,
  type StickerCategory,
  type StripLayoutId,
} from '../../shared/photoboothTypes';
import { renderStripToCanvas, type StripMetrics } from './stripRenderer';

type EditorTab = 'stickers' | 'doodle' | 'text' | 'adjust' | 'crop' | 'template';

interface PhotoEditorProps {
  photos: CapturedPhotoItem[];
  onPhotosChange: (next: CapturedPhotoItem[]) => void;
  editorState: PhotoboothEditorState;
  onEditorStateChange: (next: PhotoboothEditorState, broadcast?: boolean) => void;
  isCollaborative?: boolean;
  collaboratorNote?: string;
  onBackToCamera: () => void;
  onFinishToDone: () => void;
}

const DOODLE_COLORS = [
  '#F472B6',
  '#EF4444',
  '#FB923C',
  '#FACC15',
  '#4ADE80',
  '#3B82F6',
  '#A855F7',
  '#92400E',
  '#18181B',
  '#FFFDF9',
];
const BG_SWATCHES = [null, '#1E1D1B', '#FFFDF9', '#FDE4EC', '#DCE8F5', '#EFE8D8', '#FFF2CC', '#7F1D1D', '#F7E7FF'];

const STICKER_CATEGORIES: { id: 'all' | StickerCategory; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'cute', label: 'Cute' },
  { id: 'party', label: 'Party' },
  { id: 'cozy', label: 'Cozy' },
  { id: 'animals', label: 'Lucu' },
  { id: 'badges', label: 'Badge' },
];

export function PhotoEditor({
  photos,
  onPhotosChange,
  editorState,
  onEditorStateChange,
  isCollaborative = false,
  collaboratorNote,
  onBackToCamera,
  onFinishToDone,
}: PhotoEditorProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>('stickers');
  const [stickerCat, setStickerCat] = useState<'all' | StickerCategory>('all');

  // Undo / Redo immutable history stacks
  const [undoStack, setUndoStack] = useState<PhotoboothEditorState[]>([]);
  const [redoStack, setRedoStack] = useState<PhotoboothEditorState[]>([]);

  const [cropPhotoIdx, setCropPhotoIdx] = useState(0);
  const [selectedOverlay, setSelectedOverlay] = useState<{ kind: 'sticker' | 'text'; id: string } | null>(null);
  const [newTextInput, setNewTextInput] = useState('');
  const [newTextColor, setNewTextColor] = useState('#FFFDF9');
  const [newTextSize, setNewTextSize] = useState(32);
  const [newTextFont, setNewTextFont] = useState<OverlayFontFamily>('bold');

  const [doodleColor, setDoodleColor] = useState('#EC4899');
  const [doodleWidth, setDoodleWidth] = useState(10);

  const drawingStrokeRef = useRef<DoodleStroke | null>(null);
  const draggingOverlayRef = useRef<{ kind: 'sticker' | 'text'; id: string } | null>(null);
  const resizingOverlayRef = useRef<{
    kind: 'sticker' | 'text';
    id: string;
    startDist: number;
    startScale: number;
    cx: number;
    cy: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const metricsRef = useRef<StripMetrics | null>(null);

  const commitEditor = useCallback(
    (updater: (prev: PhotoboothEditorState) => PhotoboothEditorState) => {
      setUndoStack((u) => [...u.slice(-29), editorState]);
      setRedoStack([]);
      const next = updater(editorState);
      onEditorStateChange(next, true);
    },
    [editorState, onEditorStateChange]
  );

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, editorState]);
    onEditorStateChange(prev, true);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, editorState]);
    onEditorStateChange(next, true);
  };

  // Re-render live Canvas whenever photos or editorState change
  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    void renderStripToCanvas(canvas, photos, editorState, 1).then((m) => {
      if (!cancelled) metricsRef.current = m;
    });
    return () => {
      cancelled = true;
    };
  }, [photos, editorState]);

  const getNormalizedCanvasPos = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0.5, y: 0.5 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getNormalizedCanvasPos(e.clientX, e.clientY);

    if (activeTab === 'doodle') {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const stroke: DoodleStroke = {
        id: `d-${Date.now()}`,
        color: doodleColor,
        width: doodleWidth,
        points: [pt],
      };
      drawingStrokeRef.current = stroke;
      setUndoStack((u) => [...u.slice(-29), editorState]);
      setRedoStack([]);
      onEditorStateChange({ ...editorState, doodles: [...editorState.doodles, stroke] }, false);
      return;
    }

    // Hit-test existing text or sticker overlays
    for (let i = editorState.texts.length - 1; i >= 0; i--) {
      const t = editorState.texts[i];
      if (Math.hypot(t.x - pt.x, t.y - pt.y) < 0.11) {
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setSelectedOverlay({ kind: 'text', id: t.id });
        draggingOverlayRef.current = { kind: 'text', id: t.id };
        return;
      }
    }
    for (let i = editorState.stickers.length - 1; i >= 0; i--) {
      const s = editorState.stickers[i];
      if (Math.hypot(s.x - pt.x, s.y - pt.y) < 0.09) {
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setSelectedOverlay({ kind: 'sticker', id: s.id });
        draggingOverlayRef.current = { kind: 'sticker', id: s.id };
        return;
      }
    }
    setSelectedOverlay(null);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getNormalizedCanvasPos(e.clientX, e.clientY);

    if (drawingStrokeRef.current) {
      e.preventDefault();
      const updatedStroke: DoodleStroke = {
        ...drawingStrokeRef.current,
        points: [...drawingStrokeRef.current.points, pt],
      };
      drawingStrokeRef.current = updatedStroke;
      onEditorStateChange(
        {
          ...editorState,
          doodles: editorState.doodles.map((d) => (d.id === updatedStroke.id ? updatedStroke : d)),
        },
        false
      );
      return;
    }

    if (draggingOverlayRef.current) {
      e.preventDefault();
      const drag = draggingOverlayRef.current;
      if (drag.kind === 'sticker') {
        onEditorStateChange(
          {
            ...editorState,
            stickers: editorState.stickers.map((s) => (s.id === drag.id ? { ...s, x: pt.x, y: pt.y } : s)),
          },
          false
        );
      } else {
        onEditorStateChange(
          {
            ...editorState,
            texts: editorState.texts.map((t) => (t.id === drag.id ? { ...t, x: pt.x, y: pt.y } : t)),
          },
          false
        );
      }
    }
  };

  const handleCanvasPointerUp = () => {
    if (drawingStrokeRef.current || draggingOverlayRef.current) {
      drawingStrokeRef.current = null;
      draggingOverlayRef.current = null;
      onEditorStateChange({ ...editorState }, true);
    }
  };

  // Drag corner resize handle on bounding box (just like Screenshot 4!)
  const startCornerResize = (e: React.PointerEvent, kind: 'sticker' | 'text', id: string) => {
    e.stopPropagation();
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const item =
      kind === 'sticker'
        ? editorState.stickers.find((s) => s.id === id)
        : editorState.texts.find((t) => t.id === id);
    if (!item) return;

    const cx = rect.left + item.x * rect.width;
    const cy = rect.top + item.y * rect.height;
    const startDist = Math.max(18, Math.hypot(e.clientX - cx, e.clientY - cy));
    const startScale = kind === 'sticker' ? (item as { scale: number }).scale : (item as { size: number }).size;

    resizingOverlayRef.current = { kind, id, startDist, startScale, cx, cy };

    const onMove = (ev: PointerEvent) => {
      const r = resizingOverlayRef.current;
      if (!r) return;
      const dist = Math.max(12, Math.hypot(ev.clientX - r.cx, ev.clientY - r.cy));
      const ratio = dist / r.startDist;
      if (r.kind === 'sticker') {
        const nextScale = Math.max(0.45, Math.min(2.4, Number((r.startScale * ratio).toFixed(2))));
        onEditorStateChange(
          {
            ...editorState,
            stickers: editorState.stickers.map((s) => (s.id === r.id ? { ...s, scale: nextScale } : s)),
          },
          false
        );
      } else {
        const nextSize = Math.max(16, Math.min(64, Math.round(r.startScale * ratio)));
        onEditorStateChange(
          {
            ...editorState,
            texts: editorState.texts.map((t) => (t.id === r.id ? { ...t, size: nextSize } : t)),
          },
          false
        );
      }
    };
    const onUp = () => {
      resizingOverlayRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      onEditorStateChange({ ...editorState }, true);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const addDieCutSticker = (spec: DieCutStickerSpec) => {
    const id = `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    commitEditor((prev) => ({
      ...prev,
      stickers: [
        ...prev.stickers,
        {
          id,
          emoji: spec.emojiFallback,
          imageUrl: spec.imageUrl,
          badgeText: spec.badgeText,
          badgeBg: spec.badgeBg,
          badgeFg: spec.badgeFg,
          x: 0.25 + Math.random() * 0.5,
          y: 0.18 + Math.random() * 0.58,
          scale: 1,
          rotation: Math.round((Math.random() - 0.5) * 18),
        },
      ],
    }));
    setSelectedOverlay({ kind: 'sticker', id });
  };

  const addTextOverlay = (presetText?: string) => {
    const trimmed = (presetText ?? newTextInput).trim();
    if (!trimmed) return;
    const id = `tx-${Date.now()}`;
    commitEditor((prev) => ({
      ...prev,
      texts: [
        ...prev.texts,
        {
          id,
          text: trimmed.slice(0, 48),
          x: 0.5,
          y: 0.16 + Math.min(0.65, prev.texts.length * 0.14),
          color: newTextColor,
          size: newTextSize,
          bold: true,
          fontFamily: newTextFont,
        },
      ],
    }));
    if (!presetText) setNewTextInput('');
    setSelectedOverlay({ kind: 'text', id });
  };

  const deleteSelectedOverlay = () => {
    if (!selectedOverlay) return;
    if (selectedOverlay.kind === 'sticker') {
      commitEditor((prev) => ({
        ...prev,
        stickers: prev.stickers.filter((s) => s.id !== selectedOverlay.id),
      }));
    } else {
      commitEditor((prev) => ({
        ...prev,
        texts: prev.texts.filter((t) => t.id !== selectedOverlay.id),
      }));
    }
    setSelectedOverlay(null);
  };

  const activeCropPhoto = photos[Math.min(cropPhotoIdx, Math.max(0, photos.length - 1))];
  const updateCropPhoto = (patch: Partial<CapturedPhotoItem['crop']>) => {
    if (!activeCropPhoto) return;
    onPhotosChange(
      photos.map((p) => (p.id === activeCropPhoto.id ? { ...p, crop: { ...p.crop, ...patch } } : p))
    );
  };

  const selectedObj =
    selectedOverlay?.kind === 'sticker'
      ? editorState.stickers.find((s) => s.id === selectedOverlay.id)
      : selectedOverlay?.kind === 'text'
        ? editorState.texts.find((t) => t.id === selectedOverlay.id)
        : null;

  const filteredStickers =
    stickerCat === 'all' ? DIE_CUT_STICKERS : DIE_CUT_STICKERS.filter((s) => s.category === stickerCat);

  const TABS: { id: EditorTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'stickers', label: 'Stickers', icon: Sparkles },
    { id: 'doodle', label: 'Draw', icon: Paintbrush },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'adjust', label: 'Filter', icon: Sliders },
    { id: 'crop', label: 'Crop', icon: Crop },
    { id: 'template', label: 'Frame', icon: Frame },
  ];

  return (
    <div className="space-y-4">
      {/* Header Title + Undo/Redo + Collaborative Badge (Screenshot 4 Vibe!) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToCamera}
            className="rounded-full bg-[#FFFDF9] hover:bg-[#F5E9D6] border border-[#24231F]/12 px-3.5 py-1.5 text-xs font-bold text-[#24231F] inline-flex items-center gap-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali
          </button>
          <div className="inline-flex items-center gap-1 rounded-full bg-[#FFFDF9] border border-[#24231F]/10 p-0.5">
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              title="Undo"
              className="rounded-full p-1.5 hover:bg-[#FFF7E8] disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              title="Redo"
              className="rounded-full p-1.5 hover:bg-[#FFF7E8] disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>
          {isCollaborative && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E9F2EC] px-2.5 py-1 text-[10.5px] font-bold text-[#264A3D]">
              <Users className="h-3 w-3" />
              {collaboratorNote || 'Edit Bersama Aktif'}
            </span>
          )}
        </div>

        <div className="text-center hidden md:block">
          <h2 className="text-xl font-extrabold text-[#24231F]">Decorate Strip Kamu</h2>
          <p className="text-xs text-[#6A6357]">Tempel stiker lucu, coretan doodle, filter, atau langsung cetak!</p>
        </div>

        <button
          type="button"
          onClick={onFinishToDone}
          className="rounded-full bg-gradient-to-r from-[#C96B45] to-[#D94B7A] hover:brightness-105 text-white px-6 py-2.5 text-xs sm:text-sm font-black shadow-[0_8px_20px_-6px_rgba(217,75,122,0.55)] inline-flex items-center gap-1.5"
        >
          Selesai &amp; Cetak
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Main Decorate Split Layout: Compact Preview + Tools Visible Together on Mobile! */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-5 items-start">
        {/* Live Strip Canvas with Real Bounding Box + Pink X & Blue Resize Handle (Screenshot 4!) */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="relative inline-block">
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              className={`max-h-[40dvh] lg:max-h-[68vh] w-auto max-w-full rounded-2xl shadow-[0_16px_36px_-14px_rgba(36,35,31,0.42)] touch-none ${
                activeTab === 'doodle' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
              }`}
            />

            {/* Interactive Dashed Bounding Box with Delete (X) & Resize Handle */}
            {selectedOverlay && selectedObj && activeTab !== 'doodle' && (
              <div
                style={{
                  left: `${selectedObj.x * 100}%`,
                  top: `${selectedObj.y * 100}%`,
                  width:
                    selectedOverlay.kind === 'sticker'
                      ? `${Math.max(46, Math.round(68 * (selectedObj as { scale: number }).scale))}px`
                      : '130px',
                  height:
                    selectedOverlay.kind === 'sticker'
                      ? `${Math.max(46, Math.round(68 * (selectedObj as { scale: number }).scale))}px`
                      : '44px',
                  transform: 'translate(-50%, -50%)',
                }}
                className="pointer-events-none absolute border-2 border-dashed border-[#24231F] rounded-xl bg-white/10"
              >
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    deleteSelectedOverlay();
                  }}
                  title="Hapus item"
                  className="pointer-events-auto absolute -top-3 -left-3 h-6 w-6 rounded-full bg-[#EC4899] text-white border-2 border-white shadow-md flex items-center justify-center hover:scale-110 transition"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => startCornerResize(e, selectedOverlay.kind, selectedOverlay.id)}
                  title="Tarik untuk ubah ukuran"
                  className="pointer-events-auto absolute -bottom-3 -right-3 h-6 w-6 rounded-full bg-[#3B82F6] text-white border-2 border-white shadow-md flex items-center justify-center cursor-nwse-resize hover:scale-110 transition touch-none"
                >
                  <Maximize2 className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>

          <p className="mt-2.5 text-[11px] font-semibold text-[#6A6357] text-center">
            {activeTab === 'doodle'
              ? 'Coret langsung di atas strip foto!'
              : 'Tap stiker/teks di strip untuk geser, ubah ukuran (biru), atau hapus (pink ×).'}
          </p>
        </div>

        {/* Right Tool Deck */}
        <div className="lg:col-span-7 rounded-2xl sm:rounded-3xl bg-[#FFFDF9] border border-[#24231F]/10 p-3 sm:p-5 space-y-3 sm:space-y-4 shadow-sm">
          {/* Playful Segmented Pill Tabs */}
          <div className="grid grid-cols-6 gap-1 rounded-2xl bg-[#F5E9D6]/75 p-1">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl py-1.5 sm:py-2 px-1 sm:px-2 text-[10px] sm:text-xs font-extrabold transition ${
                    active
                      ? 'bg-gradient-to-r from-[#C96B45] to-[#D94B7A] text-white shadow-sm'
                      : 'text-[#6A6357] hover:text-[#24231F]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: 40 GLOSSY DIE-CUT 3D STICKERS & GRAPHIC BADGES (Screenshot 4!) */}
          {activeTab === 'stickers' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {STICKER_CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setStickerCat(c.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-extrabold border transition ${
                      stickerCat === c.id
                        ? 'bg-[#264A3D] text-[#FFFDF9] border-[#264A3D]'
                        : 'bg-[#FFF7E8] text-[#6A6357] border-[#24231F]/10 hover:text-[#24231F]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-5 gap-2 max-h-[210px] sm:max-h-[340px] overflow-y-auto pr-1">
                {filteredStickers.map((spec) => (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => addDieCutSticker(spec)}
                    title={spec.label}
                    className="group aspect-square rounded-2xl bg-white hover:bg-[#FFF7E8] border border-[#24231F]/10 hover:border-[#C96B45]/50 p-2 flex items-center justify-center shadow-xs transition hover:-translate-y-0.5 active:scale-95"
                  >
                    {spec.imageUrl ? (
                      <img
                        src={spec.imageUrl}
                        alt={spec.label}
                        loading="lazy"
                        className="h-12 w-12 object-contain drop-shadow-[0_2px_0_#fff] group-hover:scale-110 transition-transform"
                      />
                    ) : spec.badgeText ? (
                      <span
                        style={{ backgroundColor: spec.badgeBg, color: spec.badgeFg }}
                        className="rounded-full px-2 py-1 text-[9.5px] font-black leading-tight text-center shadow-sm border-2 border-white"
                      >
                        {spec.badgeText}
                      </span>
                    ) : (
                      <span className="text-2xl">{spec.emojiFallback}</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: DOODLE DRAWING */}
          {activeTab === 'doodle' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/10 p-3 text-xs font-semibold text-[#6A6357]">
                Mode <strong>Draw Aktif!</strong> Coret langsung di atas photo strip di sebelah kiri dengan jari atau mouse.
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {DOODLE_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setDoodleColor(c)}
                    style={{ backgroundColor: c }}
                    className={`h-8 w-8 rounded-full border-2 transition ${
                      doodleColor === c ? 'border-[#C96B45] scale-110' : 'border-[#24231F]/25'
                    }`}
                  />
                ))}
              </div>
              <div>
                <div className="flex justify-between text-[11px] font-bold mb-1">
                  <span>Tebal Kuas</span>
                  <span>{doodleWidth}px</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={28}
                  value={doodleWidth}
                  onChange={(e) => setDoodleWidth(Number(e.target.value))}
                  className="w-full accent-[#C96B45]"
                />
              </div>
              {editorState.doodles.length > 0 && (
                <button
                  type="button"
                  onClick={() => commitEditor((prev) => ({ ...prev, doodles: [] }))}
                  className="rounded-full bg-[#FCEEEF] text-[#C96B45] px-4 py-1.5 text-xs font-bold"
                >
                  Hapus Semua Coretan
                </button>
              )}
            </div>
          )}

          {/* TAB 3: TEXT EDITOR + VIRAL CHIPS + FONT CARDS + SONG LYRICS (Screenshot 3!) */}
          {activeTab === 'text' && (
            <div className="space-y-4">
              {/* Quick Viral Phrase Chips */}
              <div className="flex flex-wrap gap-1.5">
                {QUICK_TEXT_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => addTextOverlay(chip)}
                    className="rounded-full bg-[#F5E9D6]/80 hover:bg-[#FCE7F3] border border-[#24231F]/10 hover:border-[#D94B7A]/40 px-3 py-1 text-[11px] font-bold text-[#24231F] transition"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTextInput}
                  maxLength={48}
                  onChange={(e) => setNewTextInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addTextOverlay()}
                  placeholder="Atau ketik teks bebas di sini…"
                  className="flex-1 rounded-xl bg-[#FFF7E8] border border-[#24231F]/12 px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#D94B7A]"
                />
                <button
                  type="button"
                  onClick={() => addTextOverlay()}
                  className="temu-btn-primary rounded-xl px-4 py-2 text-xs font-extrabold"
                >
                  Tambah
                </button>
              </div>

              {/* COLOUR Swatches */}
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#6A6357]">COLOUR</div>
                <div className="flex flex-wrap items-center gap-2">
                  {DOODLE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setNewTextColor(c);
                        if (selectedOverlay?.kind === 'text') {
                          onEditorStateChange(
                            {
                              ...editorState,
                              texts: editorState.texts.map((t) =>
                                t.id === selectedOverlay.id ? { ...t, color: c } : t
                              ),
                            },
                            true
                          );
                        }
                      }}
                      style={{ backgroundColor: c }}
                      className={`h-7 w-7 rounded-full border-2 transition ${
                        newTextColor === c ? 'border-[#D94B7A] scale-110 ring-2 ring-[#D94B7A]/30' : 'border-[#24231F]/20'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* FONT Picker Cards (Bold / Serif / Typewriter) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#6A6357]">FONT</span>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold">
                    <span>Ukuran:</span>
                    <input
                      type="range"
                      min={18}
                      max={56}
                      value={newTextSize}
                      onChange={(e) => setNewTextSize(Number(e.target.value))}
                      className="w-20 accent-[#264A3D]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'bold', label: 'Bold', sampleClass: 'font-sans font-extrabold' },
                      { id: 'serif', label: 'Serif', sampleClass: 'font-serif font-semibold' },
                      { id: 'typewriter', label: 'Typewriter', sampleClass: 'font-mono font-bold' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setNewTextFont(f.id);
                        if (selectedOverlay?.kind === 'text') {
                          onEditorStateChange(
                            {
                              ...editorState,
                              texts: editorState.texts.map((t) =>
                                t.id === selectedOverlay.id ? { ...t, fontFamily: f.id } : t
                              ),
                            },
                            true
                          );
                        }
                      }}
                      className={`rounded-2xl border-2 py-2 px-2 flex flex-col items-center justify-center transition ${
                        newTextFont === f.id
                          ? 'border-[#D94B7A] bg-[#FDF2F8] text-[#24231F]'
                          : 'border-[#24231F]/10 bg-white text-[#6A6357]'
                      }`}
                    >
                      <span className={`text-base ${f.sampleClass}`}>Aa</span>
                      <span className="text-[10px] font-bold">{f.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Song Lyrics on Photo Frames */}
              <div className="pt-2 border-t border-[#24231F]/8 space-y-2">
                <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#C96B45]">
                  🎵 LIRIK LAGU DI TIAP FOTO
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SONG_LYRIC_PACKS.map((pack) => {
                    const isPicked =
                      (pack.lines.length === 0 && (editorState.songLyricLines?.length ?? 0) === 0) ||
                      (pack.lines.length > 0 && editorState.songLyricLines?.[0] === pack.lines[0]);
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => commitEditor((prev) => ({ ...prev, songLyricLines: pack.lines }))}
                        className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold border transition ${
                          isPicked
                            ? 'bg-[#264A3D] text-[#F4C66A] border-[#264A3D]'
                            : 'bg-[#FFF7E8] text-[#24231F] border-[#24231F]/12'
                        }`}
                      >
                        {pack.title}
                      </button>
                    );
                  })}
                </div>
                {(editorState.songLyricLines?.length ?? 0) > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {editorState.songLyricLines.slice(0, Math.max(1, photos.length)).map((line, i) => (
                      <input
                        key={i}
                        type="text"
                        value={line}
                        maxLength={60}
                        onChange={(e) => {
                          const nextLines = [...editorState.songLyricLines];
                          nextLines[i] = e.target.value;
                          onEditorStateChange({ ...editorState, songLyricLines: nextLines }, true);
                        }}
                        placeholder={`Lirik foto #${i + 1}`}
                        className="rounded-lg bg-[#FFF7E8] border border-[#24231F]/12 px-2.5 py-1 text-[11px] font-mono"
                      />
                    ))}
                  </div>
                )}
              </div>

              {editorState.texts.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[#24231F]/8">
                  {editorState.texts.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-xl bg-[#FFF7E8] px-3 py-1.5 text-xs font-bold"
                    >
                      <span className="truncate">{t.text}</span>
                      <button
                        type="button"
                        onClick={() =>
                          commitEditor((prev) => ({
                            ...prev,
                            texts: prev.texts.filter((x) => x.id !== t.id),
                          }))
                        }
                        className="text-[#C96B45] hover:underline"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: FILTERS & ADJUSTMENTS */}
          {activeTab === 'adjust' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {FILTER_PRESETS.map((fp) => (
                  <button
                    key={fp.id}
                    type="button"
                    onClick={() =>
                      commitEditor((prev) => ({
                        ...prev,
                        adjustments: { ...prev.adjustments, filter: fp.id },
                      }))
                    }
                    className={`rounded-xl border py-2 text-xs font-extrabold transition ${
                      editorState.adjustments.filter === fp.id
                        ? 'bg-[#C96B45] text-white border-[#C96B45]'
                        : 'bg-white text-[#24231F] border-[#24231F]/12'
                    }`}
                  >
                    {fp.label}
                  </button>
                ))}
              </div>
              <div className="space-y-2.5">
                {[
                  { key: 'brightness' as const, label: 'Brightness', min: 50, max: 160, unit: '%' },
                  { key: 'contrast' as const, label: 'Contrast', min: 50, max: 160, unit: '%' },
                  { key: 'saturation' as const, label: 'Saturation', min: 0, max: 180, unit: '%' },
                  { key: 'blur' as const, label: 'Soft Blur', min: 0, max: 8, unit: 'px' },
                ].map((sl) => (
                  <div key={sl.key}>
                    <div className="flex justify-between text-[11px] font-bold text-[#24231F] mb-1">
                      <span>{sl.label}</span>
                      <span className="text-[#C96B45]">
                        {editorState.adjustments[sl.key]}
                        {sl.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={sl.min}
                      max={sl.max}
                      step={sl.key === 'blur' ? 0.5 : 1}
                      value={editorState.adjustments[sl.key]}
                      onChange={(e) =>
                        onEditorStateChange(
                          {
                            ...editorState,
                            adjustments: { ...editorState.adjustments, [sl.key]: Number(e.target.value) },
                          },
                          true
                        )
                      }
                      className="w-full accent-[#264A3D]"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    commitEditor((prev) => ({
                      ...prev,
                      adjustments: { brightness: 100, contrast: 100, saturation: 100, blur: 0, filter: 'none' },
                    }))
                  }
                  className="text-xs font-bold text-[#C96B45] hover:underline"
                >
                  Reset Filter
                </button>
              </div>
            </div>
          )}

          {/* TAB 5: CROP & ROTATE */}
          {activeTab === 'crop' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {photos.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setCropPhotoIdx(idx)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-extrabold border ${
                      cropPhotoIdx === idx
                        ? 'bg-[#264A3D] text-white border-[#264A3D]'
                        : 'bg-white text-[#24231F] border-[#24231F]/12'
                    }`}
                  >
                    Pose #{idx + 1}
                  </button>
                ))}
              </div>
              {activeCropPhoto && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#24231F]">Putar Foto</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateCropPhoto({
                          rotate: (((activeCropPhoto.crop.rotate + 90) % 360) as 0 | 90 | 180 | 270),
                        })
                      }
                      className="temu-btn-secondary rounded-full px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <RotateCw className="h-3.5 w-3.5" /> Putar 90° ({activeCropPhoto.crop.rotate}°)
                    </button>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <span>Zoom / Crop</span>
                      <span>{activeCropPhoto.crop.zoom.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={2.4}
                      step={0.05}
                      value={activeCropPhoto.crop.zoom}
                      onChange={(e) => updateCropPhoto({ zoom: Number(e.target.value) })}
                      className="w-full accent-[#C96B45]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-[11px] font-bold mb-1">
                        <span>Geser X</span>
                        <span>{Math.round(activeCropPhoto.crop.offsetX * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={-0.45}
                        max={0.45}
                        step={0.02}
                        value={activeCropPhoto.crop.offsetX}
                        onChange={(e) => updateCropPhoto({ offsetX: Number(e.target.value) })}
                        className="w-full accent-[#264A3D]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-bold mb-1">
                        <span>Geser Y</span>
                        <span>{Math.round(activeCropPhoto.crop.offsetY * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={-0.45}
                        max={0.45}
                        step={0.02}
                        value={activeCropPhoto.crop.offsetY}
                        onChange={(e) => updateCropPhoto({ offsetY: Number(e.target.value) })}
                        className="w-full accent-[#264A3D]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: FRAME, TEMPLATE, LAYOUT & BACKGROUND */}
          {activeTab === 'template' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
                {PHOTOBOOTH_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() =>
                      commitEditor((prev) => ({
                        ...prev,
                        templateId: tpl.id as PhotoboothTemplateId,
                        customBgColor: null,
                        caption: tpl.footerText,
                      }))
                    }
                    className={`flex items-center gap-2 rounded-xl border p-2 text-left transition ${
                      editorState.templateId === tpl.id
                        ? 'border-[#C96B45] bg-[#FFF7E8]'
                        : 'border-[#24231F]/10 bg-white'
                    }`}
                  >
                    <span
                      style={{ background: tpl.bgColor, borderColor: tpl.borderColor }}
                      className="h-7 w-7 rounded-lg border-2 shrink-0 flex items-center justify-center text-[10px]"
                    >
                      <span style={{ color: tpl.accentColor }}>✦</span>
                    </span>
                    <span className="text-[11px] font-extrabold text-[#24231F] truncate">{tpl.name}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {STRIP_LAYOUTS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => commitEditor((prev) => ({ ...prev, layoutId: l.id as StripLayoutId }))}
                    className={`rounded-xl border py-1.5 text-[11px] font-extrabold ${
                      editorState.layoutId === l.id
                        ? 'bg-[#264A3D] text-white border-[#264A3D]'
                        : 'bg-white text-[#24231F] border-[#24231F]/12'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold mb-1">Custom Caption</label>
                  <input
                    type="text"
                    value={editorState.caption}
                    maxLength={60}
                    onChange={(e) => onEditorStateChange({ ...editorState, caption: e.target.value }, true)}
                    className="w-full rounded-xl bg-[#FFF7E8] border border-[#24231F]/12 px-3 py-1.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold mb-1">
                    Frame Padding ({Math.round(editorState.framePadding * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={70}
                    max={140}
                    value={Math.round(editorState.framePadding * 100)}
                    onChange={(e) =>
                      onEditorStateChange({ ...editorState, framePadding: Number(e.target.value) / 100 }, true)
                    }
                    className="w-full accent-[#C96B45]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {BG_SWATCHES.map((hex, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => commitEditor((prev) => ({ ...prev, customBgColor: hex }))}
                    style={{ backgroundColor: hex ?? '#FFF7E8' }}
                    className={`h-7 w-7 rounded-full border-2 ${
                      editorState.customBgColor === hex ? 'border-[#C96B45] scale-110' : 'border-[#24231F]/20'
                    }`}
                  >
                    {hex === null && <span className="text-[8.5px] font-black text-[#6A6357]">Auto</span>}
                  </button>
                ))}
                <label className="inline-flex items-center gap-1 rounded-full bg-[#FFF7E8] border border-[#24231F]/12 px-2.5 py-1 text-[10.5px] font-bold cursor-pointer">
                  <span>Custom</span>
                  <input
                    type="color"
                    value={editorState.customBgColor ?? '#FFF7E8'}
                    onChange={(e) => onEditorStateChange({ ...editorState, customBgColor: e.target.value }, true)}
                    className="h-4 w-4 border-0 bg-transparent cursor-pointer"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-[#24231F]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editorState.showDate}
                    onChange={(e) => commitEditor((prev) => ({ ...prev, showDate: e.target.checked }))}
                    className="accent-[#264A3D]"
                  />
                  Tanggal
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editorState.showLogo}
                    onChange={(e) => commitEditor((prev) => ({ ...prev, showLogo: e.target.checked }))}
                    className="accent-[#264A3D]"
                  />
                  Logo TemuKuy
                </label>
              </div>
            </div>
          )}

          {/* Bottom Full-Width Finish Button (Just like Screenshot 4!) */}
          <button
            type="button"
            onClick={onFinishToDone}
            className="w-full rounded-full bg-gradient-to-r from-[#C96B45] via-[#D94B7A] to-[#C96B45] hover:brightness-105 text-white py-3 text-sm font-black shadow-[0_8px_22px_-6px_rgba(217,75,122,0.5)] transition"
          >
            Finish &amp; Cetak Photo Strip ✨
          </button>
        </div>
      </div>
    </div>
  );
}
