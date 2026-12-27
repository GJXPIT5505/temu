import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Crop,
  Download,
  Frame,
  Paintbrush,
  Printer,
  Redo2,
  RotateCw,
  Share2,
  Sliders,
  Smile,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Users,
  ArrowLeft,
} from 'lucide-react';
import {
  FILTER_PRESETS,
  PHOTOBOOTH_STICKERS,
  PHOTOBOOTH_TEMPLATES,
  STRIP_LAYOUTS,
  type CapturedPhotoItem,
  type DoodleStroke,
  type PhotoboothEditorState,
  type PhotoboothTemplateId,
  type StripLayoutId,
} from '../../shared/photoboothTypes';
import {
  exportStripBlob,
  renderStripToCanvas,
  triggerFileDownload,
  type StripMetrics,
} from './stripRenderer';
import { photoboothAudio } from './shutterAudio';

type EditorTab = 'template' | 'adjust' | 'crop' | 'stickers' | 'text' | 'doodle';

interface PhotoEditorProps {
  photos: CapturedPhotoItem[];
  onPhotosChange: (next: CapturedPhotoItem[]) => void;
  editorState: PhotoboothEditorState;
  onEditorStateChange: (next: PhotoboothEditorState, broadcast?: boolean) => void;
  isCollaborative?: boolean;
  collaboratorNote?: string;
  onBackToCamera: () => void;
}

const DOODLE_COLORS = ['#FFFDF9', '#18181B', '#C96B45', '#F4C66A', '#EC4899', '#38BDF8', '#22C55E', '#A855F7'];
const BG_SWATCHES = [null, '#1E1D1B', '#FFFDF9', '#FDE4EC', '#DCE8F5', '#EFE8D8', '#FFF2CC', '#1B4332', '#F7E7FF'];

export function PhotoEditor({
  photos,
  onPhotosChange,
  editorState,
  onEditorStateChange,
  isCollaborative = false,
  collaboratorNote,
  onBackToCamera,
}: PhotoEditorProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>('template');
  const [printingAnim, setPrintingAnim] = useState(true);
  const [exporting, setExporting] = useState<'png' | 'jpg' | 'share' | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  // Undo / Redo immutable history stacks
  const [undoStack, setUndoStack] = useState<PhotoboothEditorState[]>([]);
  const [redoStack, setRedoStack] = useState<PhotoboothEditorState[]>([]);

  // Per-photo crop target
  const [cropPhotoIdx, setCropPhotoIdx] = useState(0);

  // Selected overlay item for dragging / deleting
  const [selectedOverlay, setSelectedOverlay] = useState<{ kind: 'sticker' | 'text'; id: string } | null>(null);
  const [newTextInput, setNewTextInput] = useState('');
  const [newTextColor, setNewTextColor] = useState('#FFFDF9');
  const [newTextSize, setNewTextSize] = useState(32);

  // Doodle drawing controls
  const [doodleColor, setDoodleColor] = useState('#EC4899');
  const [doodleWidth, setDoodleWidth] = useState(10);
  const drawingStrokeRef = useRef<DoodleStroke | null>(null);
  const draggingOverlayRef = useRef<{ kind: 'sticker' | 'text'; id: string } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const metricsRef = useRef<StripMetrics | null>(null);

  // Photobooth Printing Machine Entrance Animation (~1.7s)
  useEffect(() => {
    photoboothAudio.playPrintComplete();
    const t = window.setTimeout(() => setPrintingAnim(false), 1650);
    return () => window.clearTimeout(t);
  }, []);

  // Commit state change with Undo/Redo snapshot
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

  const getNormalizedCanvasPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getNormalizedCanvasPos(e);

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

    // Hit-test existing text or sticker overlays to drag them
    for (let i = editorState.texts.length - 1; i >= 0; i--) {
      const t = editorState.texts[i];
      if (Math.hypot(t.x - pt.x, t.y - pt.y) < 0.1) {
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setSelectedOverlay({ kind: 'text', id: t.id });
        draggingOverlayRef.current = { kind: 'text', id: t.id };
        return;
      }
    }
    for (let i = editorState.stickers.length - 1; i >= 0; i--) {
      const s = editorState.stickers[i];
      if (Math.hypot(s.x - pt.x, s.y - pt.y) < 0.08) {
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
    const pt = getNormalizedCanvasPos(e);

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
      // Broadcast final gesture once cleanly in collaborative mode
      onEditorStateChange({ ...editorState }, true);
    }
  };

  const handleDownload = async (format: 'png' | 'jpg') => {
    setExporting(format);
    setShareFeedback(null);
    try {
      const { blob, filename } = await exportStripBlob(photos, editorState, format);
      triggerFileDownload(blob, filename);
      setShareFeedback(`Berhasil mengunduh HD ${format.toUpperCase()}!`);
    } catch {
      setShareFeedback('Gagal mengunduh gambar. Coba lagi.');
    } finally {
      setExporting(null);
    }
  };

  const handleWebShare = async () => {
    setExporting('share');
    setShareFeedback(null);
    try {
      const { blob, filename } = await exportStripBlob(photos, editorState, 'png');
      const file = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'TemuKuy Photobooth Strip',
          text: 'Lihat hasil foto strip dari TemuKuy Photobooth! https://temukuy.my.id/photobooth',
          files: [file],
        });
        setShareFeedback('Foto strip berhasil dibagikan!');
      } else {
        triggerFileDownload(blob, filename);
        setShareFeedback('Browser belum mendukung Web Share file — otomatis mengunduh PNG HD!');
      }
    } catch {
      // User cancelled share sheet
    } finally {
      setExporting(null);
    }
  };

  const activeCropPhoto = photos[Math.min(cropPhotoIdx, Math.max(0, photos.length - 1))];
  const updateCropPhoto = (patch: Partial<CapturedPhotoItem['crop']>) => {
    if (!activeCropPhoto) return;
    onPhotosChange(
      photos.map((p) => (p.id === activeCropPhoto.id ? { ...p, crop: { ...p.crop, ...patch } } : p))
    );
  };

  const addSticker = (emoji: string) => {
    const id = `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    commitEditor((prev) => ({
      ...prev,
      stickers: [
        ...prev.stickers,
        {
          id,
          emoji,
          x: 0.25 + Math.random() * 0.5,
          y: 0.2 + Math.random() * 0.55,
          scale: 1,
          rotation: Math.round((Math.random() - 0.5) * 24),
        },
      ],
    }));
    setSelectedOverlay({ kind: 'sticker', id });
  };

  const addTextOverlay = () => {
    const trimmed = newTextInput.trim();
    if (!trimmed) return;
    const id = `tx-${Date.now()}`;
    commitEditor((prev) => ({
      ...prev,
      texts: [
        ...prev.texts,
        { id, text: trimmed.slice(0, 48), x: 0.5, y: 0.5, color: newTextColor, size: newTextSize, bold: true },
      ],
    }));
    setNewTextInput('');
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

  const TABS: { id: EditorTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'template', label: 'Template', icon: Frame },
    { id: 'adjust', label: 'Filter', icon: Sliders },
    { id: 'crop', label: 'Crop', icon: Crop },
    { id: 'stickers', label: 'Stiker', icon: Smile },
    { id: 'text', label: 'Teks', icon: Type },
    { id: 'doodle', label: 'Doodle', icon: Paintbrush },
  ];

  return (
    <div className="space-y-4">
      {/* Top Toolbar: Back, Collaborative Badge, Undo/Redo, HD Export */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-[#FFFDF9] border border-[#24231F]/10 px-4 py-3 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToCamera}
            className="rounded-full bg-[#FFF7E8] hover:bg-[#F5E9D6] border border-[#24231F]/12 px-3 py-1.5 text-xs font-bold text-[#24231F] inline-flex items-center gap-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Foto Ulang
          </button>

          <div className="inline-flex items-center gap-1 rounded-full bg-[#FFF7E8] border border-[#24231F]/10 p-0.5">
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              title="Undo"
              className="rounded-full p-1.5 hover:bg-white disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              title="Redo"
              className="rounded-full p-1.5 hover:bg-white disabled:opacity-35"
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPrintingAnim(true);
              photoboothAudio.playPrintComplete();
              window.setTimeout(() => setPrintingAnim(false), 1600);
            }}
            className="rounded-full bg-[#FFF7E8] hover:bg-[#F5E9D6] border border-[#24231F]/12 px-3 py-1.5 text-[11px] font-bold text-[#6A6357] inline-flex items-center gap-1"
            title="Putar ulang animasi cetak mesin photobooth"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Cetak Ulang</span>
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleDownload('png')}
            className="temu-btn-primary rounded-full px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting === 'png' ? 'Menyiapkan…' : 'PNG HD'}
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleDownload('jpg')}
            className="temu-btn-forest rounded-full px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting === 'jpg' ? 'Menyiapkan…' : 'JPG HD'}
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={handleWebShare}
            className="temu-btn-secondary rounded-full px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Share2 className="h-3.5 w-3.5" />
            Bagikan
          </button>
        </div>
      </div>

      {shareFeedback && (
        <div className="rounded-2xl bg-[#E9F2EC] border border-[#264A3D]/20 px-4 py-2 text-xs font-bold text-[#264A3D] text-center">
          ✨ {shareFeedback}
        </div>
      )}

      {/* Editor Two-Column Workspace: Left = Photobooth Machine & Live Canvas | Right = Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Live High-Res Strip Canvas + Photobooth Printer Slot Animation */}
        <div className="lg:col-span-6 flex flex-col items-center">
          {/* Authentic Vintage Booth Paper Dispenser Slot */}
          <div className="w-full max-w-[420px] rounded-t-3xl bg-gradient-to-b from-[#264A3D] to-[#1A342A] border-2 border-[#D9B272]/60 px-5 py-3 shadow-lg">
            <div className="flex items-center justify-between text-[11px] font-extrabold text-[#F4C66A]">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" /> TEMUKUY PRINT BOOTH
              </span>
              <span className="inline-flex items-center gap-1 text-[#FFF7E8]/80">
                <span className={`h-2 w-2 rounded-full ${printingAnim ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'}`} />
                {printingAnim ? 'Mencetak…' : 'Siap Unduh'}
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full rounded-full bg-[#0C1813] shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)]" />
          </div>

          {/* Sliding Printed Strip Container */}
          <div className="w-full max-w-[420px] overflow-hidden rounded-b-3xl bg-[#F5E9D6]/70 border-x-2 border-b-2 border-[#24231F]/10 p-4 flex flex-col items-center">
            <AnimatePresence mode="wait">
              <motion.div
                key={printingAnim ? 'printing' : 'ready'}
                initial={printingAnim ? { y: -260, opacity: 0.4 } : false}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 1.35, ease: [0.22, 1, 0.36, 1] }}
                className="relative w-full flex justify-center"
              >
                <canvas
                  ref={canvasRef}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                  className={`max-h-[68vh] w-auto max-w-full rounded-xl shadow-[0_18px_40px_-14px_rgba(36,35,31,0.45)] touch-none ${
                    activeTab === 'doodle' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
                  }`}
                />
              </motion.div>
            </AnimatePresence>

            <p className="mt-3 text-[11px] font-semibold text-[#6A6357] text-center">
              {activeTab === 'doodle'
                ? 'Coret langsung di atas photo strip dengan jari atau mouse!'
                : 'Geser stiker atau teks langsung di atas preview untuk mengatur posisi.'}
            </p>
          </div>
        </div>

        {/* Right Controls Panel */}
        <div className="lg:col-span-6 rounded-3xl bg-[#FFFDF9] border border-[#24231F]/10 p-4 sm:p-5 space-y-4 shadow-sm">
          {/* Control Tabs */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 rounded-2xl bg-[#FFF7E8] p-1 border border-[#24231F]/8">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[10.5px] font-extrabold transition ${
                    active ? 'bg-[#264A3D] text-[#FFFDF9] shadow-sm' : 'text-[#6A6357] hover:text-[#24231F]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: TEMPLATE, LAYOUT, CAPTION & BACKGROUND */}
          {activeTab === 'template' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-extrabold text-[#24231F] mb-2">Pilih Template (10 Gaya Original)</div>
                <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {PHOTOBOOTH_TEMPLATES.map((tpl) => {
                    const active = editorState.templateId === tpl.id;
                    return (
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
                        className={`flex items-center gap-2.5 rounded-2xl border p-2 text-left transition ${
                          active
                            ? 'border-[#C96B45] bg-[#FFF7E8] shadow-xs'
                            : 'border-[#24231F]/10 bg-white hover:bg-[#FFF7E8]/60'
                        }`}
                      >
                        <span
                          style={{ background: tpl.bgColor, borderColor: tpl.borderColor }}
                          className="h-8 w-8 rounded-xl border-2 shrink-0 flex items-center justify-center text-[10px] font-black"
                        >
                          <span style={{ color: tpl.accentColor }}>✦</span>
                        </span>
                        <div className="min-w-0">
                          <div className="text-[11.5px] font-extrabold text-[#24231F] truncate">{tpl.name}</div>
                          <div className="text-[9.5px] font-semibold text-[#6A6357]">{tpl.badge}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-extrabold text-[#24231F] mb-2">Format Photo Strip</div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {STRIP_LAYOUTS.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => commitEditor((prev) => ({ ...prev, layoutId: l.id as StripLayoutId }))}
                      className={`rounded-xl border py-2 px-1.5 text-[11px] font-extrabold transition ${
                        editorState.layoutId === l.id
                          ? 'bg-[#264A3D] text-[#FFFDF9] border-[#264A3D]'
                          : 'bg-white text-[#24231F] border-[#24231F]/12'
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold text-[#24231F] mb-1">Custom Caption</label>
                  <input
                    type="text"
                    value={editorState.caption}
                    maxLength={60}
                    onChange={(e) => onEditorStateChange({ ...editorState, caption: e.target.value }, true)}
                    placeholder="Tulis kenanganmu di sini…"
                    className="w-full rounded-xl bg-[#FFF7E8] border border-[#24231F]/12 px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#C96B45]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold text-[#24231F] mb-1">
                    Ketebalan Frame ({Math.round(editorState.framePadding * 100)}%)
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

              <div>
                <div className="text-[11px] font-extrabold text-[#24231F] mb-1.5">Warna Background Custom</div>
                <div className="flex flex-wrap items-center gap-2">
                  {BG_SWATCHES.map((hex, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => commitEditor((prev) => ({ ...prev, customBgColor: hex }))}
                      style={{ backgroundColor: hex ?? '#FFF7E8' }}
                      className={`h-7 w-7 rounded-full border-2 transition ${
                        editorState.customBgColor === hex ? 'border-[#C96B45] scale-110' : 'border-[#24231F]/20'
                      }`}
                      title={hex ? hex : 'Default Template'}
                    >
                      {hex === null && <span className="text-[9px] font-black text-[#6A6357]">Auto</span>}
                    </button>
                  ))}
                  <label className="inline-flex items-center gap-1 rounded-full bg-[#FFF7E8] border border-[#24231F]/12 px-2.5 py-1 text-[10.5px] font-bold cursor-pointer">
                    <span>Pilih Warna</span>
                    <input
                      type="color"
                      value={editorState.customBgColor ?? '#FFF7E8'}
                      onChange={(e) => onEditorStateChange({ ...editorState, customBgColor: e.target.value }, true)}
                      className="h-4 w-4 border-0 bg-transparent cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-bold text-[#24231F]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editorState.showDate}
                    onChange={(e) => commitEditor((prev) => ({ ...prev, showDate: e.target.checked }))}
                    className="accent-[#264A3D]"
                  />
                  Tampilkan Tanggal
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

          {/* TAB 2: FILTERS & ADJUSTMENTS */}
          {activeTab === 'adjust' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-extrabold text-[#24231F] mb-2">Filter Preset</div>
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
              </div>

              <div className="space-y-3">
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
                            adjustments: {
                              ...editorState.adjustments,
                              [sl.key]: Number(e.target.value),
                            },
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
                  Reset Semua Warna &amp; Filter
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: CROP & ROTATE PER PHOTO */}
          {activeTab === 'crop' && (
            <div className="space-y-4">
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
                    <span className="text-xs font-extrabold text-[#24231F]">Putar Foto (Rotate)</span>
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
                        <span>Geser Horizontal</span>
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
                        <span>Geser Vertikal</span>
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

                  <button
                    type="button"
                    onClick={() => updateCropPhoto({ zoom: 1, offsetX: 0, offsetY: 0, rotate: 0 })}
                    className="text-xs font-bold text-[#C96B45] hover:underline"
                  >
                    Reset Crop Foto Ini
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: STICKERS & EMOJI LIBRARY */}
          {activeTab === 'stickers' && (
            <div className="space-y-3">
              <div className="text-xs font-extrabold text-[#24231F]">
                Tap stiker untuk menempel, lalu geser di atas photo strip:
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-8 gap-2">
                {PHOTOBOOTH_STICKERS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => addSticker(em)}
                    className="h-10 rounded-xl bg-[#FFF7E8] hover:bg-[#F4C66A]/40 border border-[#24231F]/10 text-xl flex items-center justify-center transition hover:scale-110"
                  >
                    {em}
                  </button>
                ))}
              </div>

              {selectedOverlay?.kind === 'sticker' && (
                <div className="rounded-2xl bg-[#FFF7E8] border border-[#C96B45]/30 p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <span>Ukuran:</span>
                    <input
                      type="range"
                      min={0.5}
                      max={2.2}
                      step={0.1}
                      value={editorState.stickers.find((s) => s.id === selectedOverlay.id)?.scale ?? 1}
                      onChange={(e) =>
                        onEditorStateChange(
                          {
                            ...editorState,
                            stickers: editorState.stickers.map((s) =>
                              s.id === selectedOverlay.id ? { ...s, scale: Number(e.target.value) } : s
                            ),
                          },
                          true
                        )
                      }
                      className="w-24 accent-[#C96B45]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={deleteSelectedOverlay}
                    className="rounded-full bg-[#FCEEEF] text-[#C96B45] px-3 py-1 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Hapus Stiker
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: TEXT EDITOR */}
          {activeTab === 'text' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTextInput}
                  maxLength={48}
                  onChange={(e) => setNewTextInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addTextOverlay()}
                  placeholder="Tulis teks lucu (mis: Bestie 4ever!)"
                  className="flex-1 rounded-xl bg-[#FFF7E8] border border-[#24231F]/12 px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#C96B45]"
                />
                <button
                  type="button"
                  onClick={addTextOverlay}
                  className="temu-btn-primary rounded-xl px-4 py-2 text-xs font-extrabold"
                >
                  Tambah
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  {DOODLE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewTextColor(c)}
                      style={{ backgroundColor: c }}
                      className={`h-6 w-6 rounded-full border-2 ${
                        newTextColor === c ? 'border-[#C96B45] scale-110' : 'border-[#24231F]/20'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <span>Ukuran:</span>
                  <input
                    type="range"
                    min={18}
                    max={56}
                    value={newTextSize}
                    onChange={(e) => setNewTextSize(Number(e.target.value))}
                    className="w-24 accent-[#264A3D]"
                  />
                </div>
              </div>

              {editorState.texts.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[#24231F]/8">
                  <div className="text-[11px] font-extrabold text-[#6A6357]">Teks di Photo Strip:</div>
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

          {/* TAB 6: DOODLE DRAWING */}
          {activeTab === 'doodle' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/10 p-3 text-xs font-semibold text-[#6A6357]">
                Mode <strong>Doodle Aktif</strong>! Coret langsung di atas gambar photo strip di sebelah kiri.
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {DOODLE_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setDoodleColor(c)}
                    style={{ backgroundColor: c }}
                    className={`h-7 w-7 rounded-full border-2 ${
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
                  className="rounded-full bg-[#FCEEEF] text-[#C96B45] px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Bersihkan Semua Coretan
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
