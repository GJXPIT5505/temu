import {
  getPhotoboothTemplate,
  type CapturedPhotoItem,
  type FilterPresetId,
  type PhotoAdjustments,
  type PhotoboothEditorState,
  type PhotoboothTemplate,
  type StickerOverlayItem,
  type StripLayoutId,
} from '../../shared/photoboothTypes';

export interface StripSlotRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StripMetrics {
  width: number;
  height: number;
  slots: StripSlotRect[];
  headerH: number;
  footerH: number;
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();

function loadImageCached(src: string): Promise<HTMLImageElement> {
  if (!src.startsWith('data:')) {
    const cached = imageCache.get(src);
    if (cached) return cached;
  }
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
  if (!src.startsWith('data:')) {
    imageCache.set(src, p);
  }
  return p;
}

export function buildCssFilter(adj: PhotoAdjustments): string {
  const parts: string[] = [];
  let br = adj.brightness;
  let ct = adj.contrast;
  let sat = adj.saturation;
  let sepia = 0;
  let gray = 0;
  let hue = 0;

  if (adj.filter === 'grayscale') {
    gray = 100;
  } else if (adj.filter === 'bw') {
    gray = 100;
    ct = Math.round(ct * 1.24);
    br = Math.round(br * 1.04);
  } else if (adj.filter === 'vintage') {
    sepia = 46;
    ct = Math.round(ct * 0.94);
    sat = Math.round(sat * 0.85);
    br = Math.round(br * 1.04);
  } else if (adj.filter === 'warm') {
    sepia = 22;
    sat = Math.round(sat * 1.18);
    br = Math.round(br * 1.04);
  } else if (adj.filter === 'cool') {
    hue = -12;
    sat = Math.round(sat * 0.92);
    ct = Math.round(ct * 1.06);
  }

  if (br !== 100) parts.push(`brightness(${br}%)`);
  if (ct !== 100) parts.push(`contrast(${ct}%)`);
  if (sat !== 100) parts.push(`saturate(${sat}%)`);
  if (sepia > 0) parts.push(`sepia(${sepia}%)`);
  if (gray > 0) parts.push(`grayscale(${gray}%)`);
  if (hue !== 0) parts.push(`hue-rotate(${hue}deg)`);
  if (adj.blur > 0) parts.push(`blur(${adj.blur}px)`);

  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function getPresetOverlayTint(filter: FilterPresetId): string | null {
  if (filter === 'warm') return 'rgba(255, 168, 76, 0.11)';
  if (filter === 'cool') return 'rgba(72, 162, 255, 0.12)';
  if (filter === 'vintage') return 'rgba(196, 148, 86, 0.14)';
  return null;
}

export function computeStripMetrics(
  layoutId: StripLayoutId,
  framePadding = 1,
  isFilm = false
): StripMetrics {
  const padScale = Math.max(0.7, Math.min(1.4, framePadding));
  const outer = Math.round((isFilm ? 96 : 64) * padScale);
  const gap = Math.round(28 * padScale);
  const headerH = 152;
  const footerH = 176;

  if (layoutId === '1x4') {
    const width = 920;
    const slotW = width - outer * 2;
    const slotH = Math.round(slotW * 0.72);
    const slots: StripSlotRect[] = [];
    for (let i = 0; i < 4; i++) {
      slots.push({ x: outer, y: headerH + i * (slotH + gap), w: slotW, h: slotH });
    }
    const height = headerH + 4 * slotH + 3 * gap + footerH;
    return { width, height, slots, headerH, footerH };
  }

  if (layoutId === '1x6') {
    const width = 920;
    const slotW = width - outer * 2;
    const slotH = Math.round(slotW * 0.64);
    const slots: StripSlotRect[] = [];
    for (let i = 0; i < 6; i++) {
      slots.push({ x: outer, y: headerH + i * (slotH + gap), w: slotW, h: slotH });
    }
    const height = headerH + 6 * slotH + 5 * gap + footerH;
    return { width, height, slots, headerH, footerH };
  }

  if (layoutId === '2x2') {
    const width = 1440;
    const slotW = Math.floor((width - outer * 2 - gap) / 2);
    const slotH = Math.round(slotW * 0.84);
    const slots: StripSlotRect[] = [];
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        slots.push({
          x: outer + c * (slotW + gap),
          y: headerH + r * (slotH + gap),
          w: slotW,
          h: slotH,
        });
      }
    }
    const height = headerH + 2 * slotH + gap + footerH;
    return { width, height, slots, headerH, footerH };
  }

  if (layoutId === '2x3') {
    const width = 1440;
    const slotW = Math.floor((width - outer * 2 - gap) / 2);
    const slotH = Math.round(slotW * 0.76);
    const slots: StripSlotRect[] = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        slots.push({
          x: outer + c * (slotW + gap),
          y: headerH + r * (slotH + gap),
          w: slotW,
          h: slotH,
        });
      }
    }
    const height = headerH + 3 * slotH + 2 * gap + footerH;
    return { width, height, slots, headerH, footerH };
  }

  // 'custom': 1 Hero feature frame on top + 3 mini frames underneath
  const width = 1440;
  const heroW = width - outer * 2;
  const heroH = Math.round(heroW * 0.58);
  const miniW = Math.floor((heroW - gap * 2) / 3);
  const miniH = Math.round(miniW * 0.92);
  const slots: StripSlotRect[] = [
    { x: outer, y: headerH, w: heroW, h: heroH },
    { x: outer, y: headerH + heroH + gap, w: miniW, h: miniH },
    { x: outer + miniW + gap, y: headerH + heroH + gap, w: miniW, h: miniH },
    { x: outer + (miniW + gap) * 2, y: headerH + heroH + gap, w: miniW, h: miniH },
  ];
  const height = headerH + heroH + gap + miniH + footerH;
  return { width, height, slots, headerH, footerH };
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function fontForTemplate(tpl: PhotoboothTemplate, weight: number, size: number): string {
  if (tpl.fontStyle === 'serif') return `${weight} ${size}px "Instrument Serif", Georgia, serif`;
  if (tpl.fontStyle === 'mono') return `${weight} ${size}px ui-monospace, "SFMono-Regular", Menlo, monospace`;
  if (tpl.fontStyle === 'display') return `${weight} ${size}px "Bungee", "Plus Jakarta Sans", system-ui, sans-serif`;
  return `${weight} ${size}px "Plus Jakarta Sans", system-ui, sans-serif`;
}

/**
 * Merges multiple participants' captures from the SAME shotIndex into a single crisp composite image
 * (Side-by-side split for Couple Mode, 2x2 or 3x2 collage for Group Mode).
 */
export async function composeMultiUserShot(
  submissions: { dataUrl: string; displayName: string }[],
  targetW = 960,
  targetH = 720
): Promise<string> {
  if (submissions.length === 1) return submissions[0].dataUrl;
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#18181B';
  ctx.fillRect(0, 0, targetW, targetH);

  const count = submissions.length;
  const cols = count === 2 ? 2 : count <= 4 ? 2 : 3;
  const rows = Math.ceil(count / cols);
  const gap = 8;
  const cellW = Math.floor((targetW - gap * (cols - 1)) / cols);
  const cellH = Math.floor((targetH - gap * (rows - 1)) / rows);

  const imgs = await Promise.all(
    submissions.map(async (s) => {
      try {
        return { img: await loadImageCached(s.dataUrl), name: s.displayName };
      } catch {
        return null;
      }
    })
  );

  imgs.forEach((entry, i) => {
    if (!entry) return;
    const c = i % cols;
    const r = Math.floor(i / cols);
    const x = c * (cellW + gap);
    const y = r * (cellH + gap);

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, cellW, cellH);
    ctx.clip();

    const scale = Math.max(cellW / entry.img.width, cellH / entry.img.height);
    const dw = entry.img.width * scale;
    const dh = entry.img.height * scale;
    ctx.drawImage(entry.img, x + (cellW - dw) / 2, y + (cellH - dh) / 2, dw, dh);

    ctx.fillStyle = 'rgba(24, 24, 27, 0.52)';
    const label = entry.name.slice(0, 14);
    ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
    const tw = ctx.measureText(label).width;
    roundRectPath(ctx, x + 12, y + cellH - 42, tw + 22, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#FFFDF9';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 23, y + cellH - 27);
    ctx.restore();
  });

  return canvas.toDataURL('image/jpeg', 0.92);
}

function drawTemplateBackgroundAndOrnaments(
  ctx: CanvasRenderingContext2D,
  tpl: PhotoboothTemplate,
  metrics: StripMetrics,
  customBgColor: string | null
) {
  const { width, height, headerH, footerH } = metrics;

  if (customBgColor) {
    ctx.fillStyle = customBgColor;
    ctx.fillRect(0, 0, width, height);
  } else {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, tpl.bgColor);
    grad.addColorStop(1, tpl.bgSecondary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.save();
  if (tpl.ornamentStyle === 'classic') {
    ctx.strokeStyle = tpl.borderColor;
    ctx.lineWidth = 4;
    roundRectPath(ctx, 20, 20, width - 40, height - 40, 22);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(244, 198, 106, 0.35)';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, 30, 30, width - 60, height - 60, 16);
    ctx.stroke();
  } else if (tpl.ornamentStyle === 'film') {
    ctx.fillStyle = '#0A0908';
    ctx.fillRect(0, 0, 56, height);
    ctx.fillRect(width - 56, 0, 56, height);
    ctx.fillStyle = '#F5DFB8';
    for (let y = 26; y < height - 30; y += 64) {
      roundRectPath(ctx, 14, y, 28, 36, 6);
      ctx.fill();
      roundRectPath(ctx, width - 42, y, 28, 36, 6);
      ctx.fill();
    }
    ctx.fillStyle = tpl.accentColor;
    ctx.font = '700 18px ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < metrics.slots.length; i++) {
      const s = metrics.slots[i];
      ctx.fillText(`${String(i + 1).padStart(2, '0')}A`, s.x + 28, s.y - 8);
    }
  } else if (tpl.ornamentStyle === 'news') {
    ctx.fillStyle = 'rgba(36, 35, 31, 0.04)';
    for (let y = 12; y < height; y += 22) {
      for (let x = y % 44 === 0 ? 10 : 21; x < width; x += 26) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
    ctx.strokeStyle = '#1E1D1A';
    ctx.lineWidth = 5;
    ctx.strokeRect(24, 24, width - 48, height - 48);
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, width - 68, height - 68);
    ctx.beginPath();
    ctx.moveTo(52, headerH - 18);
    ctx.lineTo(width - 52, headerH - 18);
    ctx.moveTo(52, headerH - 11);
    ctx.lineTo(width - 52, headerH - 11);
    ctx.stroke();
    ctx.fillStyle = '#1E1D1A';
    ctx.font = '700 18px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('VOL. 01 · EDISI SPESIAL', 56, headerH - 28);
    ctx.textAlign = 'right';
    ctx.fillText('TEMUKUY PRESS · NUSANTARA', width - 56, headerH - 28);
  } else if (tpl.ornamentStyle === 'confetti') {
    const colors = ['#FF6B6B', '#4ECDC4', '#FFE66D', '#A78BFA', '#FB7185', '#34D399'];
    for (let i = 0; i < 48; i++) {
      const seed = (i * 197 + 31) % 997;
      const cx = (seed / 997) * width;
      const cy = i % 2 === 0 ? (seed * 7) % headerH : height - footerH + ((seed * 11) % footerH);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((seed % 180) * (Math.PI / 180));
      ctx.fillStyle = colors[i % colors.length];
      if (i % 3 === 0) {
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-10, -4, 20, 8);
      }
      ctx.restore();
    }
    ctx.strokeStyle = tpl.borderColor;
    ctx.setLineDash([16, 10]);
    ctx.lineWidth = 5;
    roundRectPath(ctx, 20, 20, width - 40, height - 40, 28);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (tpl.ornamentStyle === 'christmas') {
    ctx.strokeStyle = '#F4C66A';
    ctx.lineWidth = 6;
    roundRectPath(ctx, 20, 20, width - 40, height - 40, 24);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.font = '400 28px serif';
    ctx.textAlign = 'center';
    const flakes = [
      [78, 72],
      [width - 78, 72],
      [136, 114],
      [width - 136, 114],
      [82, height - 74],
      [width - 82, height - 74],
    ];
    for (const [fx, fy] of flakes) ctx.fillText('❄', fx, fy);
  } else if (tpl.ornamentStyle === 'meme') {
    // Comic panel bold ink outline + playful corner speech burst
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 8;
    roundRectPath(ctx, 18, 18, width - 36, height - 36, 18);
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    roundRectPath(ctx, width - 196, 28, 158, 36, 18);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 18px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MEME EDITION', width - 117, 46);
  } else if (tpl.ornamentStyle === 'namsan') {
    // Romantic pastel sakura & twilight sparkles around border
    ctx.strokeStyle = tpl.borderColor;
    ctx.lineWidth = 4;
    roundRectPath(ctx, 22, 22, width - 44, height - 44, 28);
    ctx.stroke();
    ctx.fillStyle = 'rgba(147, 51, 234, 0.42)';
    ctx.font = '700 28px serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔒', 78, 82);
    ctx.fillText('🌸', width - 78, 82);
    ctx.fillText('✨', 78, height - 66);
    ctx.fillText('💜', width - 78, height - 66);
  } else if (tpl.ornamentStyle === 'romance') {
    ctx.strokeStyle = tpl.borderColor;
    ctx.lineWidth = 4;
    roundRectPath(ctx, 24, 24, width - 48, height - 48, 30);
    ctx.stroke();
    ctx.fillStyle = 'rgba(232, 106, 146, 0.48)';
    ctx.font = '400 32px serif';
    ctx.textAlign = 'center';
    ctx.fillText('♥', 78, 86);
    ctx.fillText('♥', width - 78, 86);
    ctx.fillText('♥', 78, height - 68);
    ctx.fillText('♥', width - 78, height - 68);
  } else if (tpl.ornamentStyle === 'retro') {
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 4;
    const b = 46;
    const m = 28;
    ctx.beginPath();
    ctx.moveTo(m, m + b);
    ctx.lineTo(m, m);
    ctx.lineTo(m + b, m);
    ctx.moveTo(width - m - b, m);
    ctx.lineTo(width - m, m);
    ctx.lineTo(width - m, m + b);
    ctx.moveTo(m, height - m - b);
    ctx.lineTo(m, height - m);
    ctx.lineTo(m + b, height - m);
    ctx.moveTo(width - m - b, height - m);
    ctx.lineTo(width - m, height - m);
    ctx.lineTo(width - m, height - m - b);
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(82, 72, 11, 0, Math.PI * 2);
    ctx.fill();
  } else if (tpl.ornamentStyle === 'hearts' || tpl.ornamentStyle === 'pastel') {
    ctx.strokeStyle = tpl.borderColor;
    ctx.lineWidth = 4;
    roundRectPath(ctx, 22, 22, width - 44, height - 44, 32);
    ctx.stroke();
    ctx.fillStyle = tpl.accentColor;
    ctx.globalAlpha = 0.65;
    ctx.font = '700 28px sans-serif';
    ctx.textAlign = 'center';
    const marks = tpl.ornamentStyle === 'pastel' ? ['✦', '★', '☁', '✦'] : ['♡', '✦', '✦', '♡'];
    ctx.fillText(marks[0], 78, 84);
    ctx.fillText(marks[1], width - 78, 84);
    ctx.fillText(marks[2], 82, height - 64);
    ctx.fillText(marks[3], width - 82, height - 64);
  } else if (tpl.ornamentStyle === 'minimal') {
    ctx.strokeStyle = '#E5E2DA';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, width - 48, height - 48);
  }
  ctx.restore();
}

function drawPhotoInSlot(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  slot: StripSlotRect,
  item: CapturedPhotoItem,
  tpl: PhotoboothTemplate,
  adjustments: PhotoAdjustments
) {
  ctx.save();

  ctx.fillStyle = tpl.frameColor;
  roundRectPath(ctx, slot.x - 6, slot.y - 6, slot.w + 12, slot.h + 12, tpl.photoRadius + 4);
  ctx.fill();

  roundRectPath(ctx, slot.x, slot.y, slot.w, slot.h, tpl.photoRadius);
  ctx.clip();

  const filterStr = buildCssFilter(adjustments);
  if ('filter' in ctx) {
    ctx.filter = filterStr;
  }

  const cx = slot.x + slot.w / 2;
  const cy = slot.y + slot.h / 2;
  const rad = (item.crop.rotate * Math.PI) / 180;
  const rotated90 = item.crop.rotate === 90 || item.crop.rotate === 270;
  const effImgW = rotated90 ? img.height : img.width;
  const effImgH = rotated90 ? img.width : img.height;

  const coverScale = Math.max(slot.w / effImgW, slot.h / effImgH) * item.crop.zoom;
  const drawW = img.width * coverScale;
  const drawH = img.height * coverScale;

  ctx.translate(cx + item.crop.offsetX * slot.w, cy + item.crop.offsetY * slot.h);
  ctx.rotate(rad);
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);

  ctx.restore();

  const tint = getPresetOverlayTint(adjustments.filter);
  if (tint) {
    ctx.save();
    roundRectPath(ctx, slot.x, slot.y, slot.w, slot.h, tpl.photoRadius);
    ctx.clip();
    ctx.fillStyle = tint;
    ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
    ctx.restore();
  }

  if (tpl.ornamentStyle === 'retro') {
    const d = new Date();
    const stamp = `'${String(d.getFullYear()).slice(-2)} ${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getDate()).padStart(2, '0')}`;
    ctx.save();
    ctx.font = '700 22px ui-monospace, monospace';
    ctx.fillStyle = '#FB923C';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 4;
    ctx.textAlign = 'right';
    ctx.fillText(stamp, slot.x + slot.w - 16, slot.y + slot.h - 16);
    ctx.restore();
  }
}

async function drawDieCutSticker(
  ctx: CanvasRenderingContext2D,
  st: StickerOverlayItem,
  metrics: StripMetrics
) {
  const sx = st.x * metrics.width;
  const sy = st.y * metrics.height;
  const baseSize = 112 * st.scale;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate((st.rotation * Math.PI) / 180);

  // Graphic Badge Pill Sticker (e.g., XOXO, HBD!, BESTIE 4EVER)
  if (st.badgeText) {
    const fontSize = Math.round(30 * st.scale);
    ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const tw = ctx.measureText(st.badgeText).width;
    const pw = tw + 36 * st.scale;
    const ph = 52 * st.scale;
    // White vinyl die-cut rim
    ctx.shadowColor = 'rgba(24,24,27,0.28)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#FFFFFF';
    roundRectPath(ctx, -pw / 2 - 6, -ph / 2 - 6, pw + 12, ph + 12, (ph + 12) / 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = st.badgeBg || '#F472B6';
    roundRectPath(ctx, -pw / 2, -ph / 2, pw, ph, ph / 2);
    ctx.fill();
    ctx.fillStyle = st.badgeFg || '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.badgeText, 0, 1);
    ctx.restore();
    return;
  }

  // Glossy Illustrated 3D PNG Sticker with crisp white die-cut outline!
  if (st.imageUrl) {
    try {
      const img = await loadImageCached(st.imageUrl);
      const half = baseSize / 2;
      // Draw subtle white die-cut sticker halo behind PNG using 8-way offset shadow
      const rim = Math.max(4, Math.round(5 * st.scale));
      ctx.save();
      ctx.shadowColor = '#FFFFFF';
      ctx.shadowBlur = 0;
      const dirs = [
        [rim, 0],
        [-rim, 0],
        [0, rim],
        [0, -rim],
        [rim * 0.72, rim * 0.72],
        [-rim * 0.72, rim * 0.72],
        [rim * 0.72, -rim * 0.72],
        [-rim * 0.72, -rim * 0.72],
      ];
      for (const [ox, oy] of dirs) {
        ctx.shadowOffsetX = ox;
        ctx.shadowOffsetY = oy;
        ctx.drawImage(img, -half, -half, baseSize, baseSize);
      }
      ctx.restore();

      // Soft physical drop shadow + crisp foreground sticker
      ctx.shadowColor = 'rgba(24,24,27,0.28)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 5;
      ctx.drawImage(img, -half, -half, baseSize, baseSize);
      ctx.restore();
      return;
    } catch {
      // Fall back to emoji rendering below
    }
  }

  ctx.font = `${Math.round(82 * st.scale)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(24,24,27,0.25)';
  ctx.shadowBlur = 8;
  ctx.fillText(st.emoji, 0, 0);
  ctx.restore();
}

export async function renderStripToCanvas(
  canvas: HTMLCanvasElement,
  photos: CapturedPhotoItem[],
  editor: PhotoboothEditorState,
  scale = 1
): Promise<StripMetrics> {
  const tpl = getPhotoboothTemplate(editor.templateId);
  const metrics = computeStripMetrics(editor.layoutId, editor.framePadding, tpl.ornamentStyle === 'film');

  canvas.width = Math.round(metrics.width * scale);
  canvas.height = Math.round(metrics.height * scale);

  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(scale, scale);

  // 1. Background & template ornaments
  drawTemplateBackgroundAndOrnaments(ctx, tpl, metrics, editor.customBgColor);

  // 2. Header typography
  ctx.save();
  ctx.fillStyle = tpl.textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const headerSize = tpl.fontStyle === 'serif' ? 54 : tpl.fontStyle === 'display' ? 38 : 38;
  ctx.font = fontForTemplate(tpl, 800, headerSize);
  ctx.fillText(tpl.headerText, metrics.width / 2, tpl.ornamentStyle === 'news' ? 68 : metrics.headerH / 2 + 4);
  ctx.restore();

  // 3. Photos in slots
  const chosen =
    editor.selectedPhotoIds.length > 0
      ? editor.selectedPhotoIds
          .map((id) => photos.find((p) => p.id === id))
          .filter((p): p is CapturedPhotoItem => Boolean(p))
      : photos;

  const loadedImages = await Promise.all(
    chosen.slice(0, metrics.slots.length).map(async (item) => {
      try {
        return { item, img: await loadImageCached(item.dataUrl) };
      } catch {
        return null;
      }
    })
  );

  metrics.slots.forEach((slot, i) => {
    const entry = loadedImages[i];
    if (entry) {
      drawPhotoInSlot(ctx, entry.img, slot, entry.item, tpl, editor.adjustments);
    } else {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      roundRectPath(ctx, slot.x, slot.y, slot.w, slot.h, tpl.photoRadius);
      ctx.fill();
      ctx.fillStyle = tpl.textColor;
      ctx.globalAlpha = 0.45;
      ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`Pose #${i + 1}`, slot.x + slot.w / 2, slot.y + slot.h / 2);
      ctx.restore();
    }
  });

  // 4. Footer: Custom Caption, Date, and TemuKuy Logo Mark
  const footerTop = metrics.height - metrics.footerH;
  ctx.save();
  ctx.fillStyle = tpl.textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const captionText = editor.caption.trim() || tpl.footerText;
  ctx.font = fontForTemplate(tpl, 700, tpl.fontStyle === 'serif' ? 36 : 28);
  ctx.fillText(captionText.slice(0, 56), metrics.width / 2, footerTop + 56);

  const metaParts: string[] = [];
  if (editor.showDate) {
    metaParts.push(
      new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    );
  }
  if (editor.showLogo) {
    metaParts.push('temukuy.my.id');
  }

  if (metaParts.length > 0) {
    ctx.globalAlpha = 0.82;
    ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(metaParts.join('  ·  '), metrics.width / 2, footerTop + 102);
  }

  if (editor.showLogo) {
    const lx = metrics.width / 2 - 74;
    const ly = footerTop + 142;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#F4C66A';
    ctx.beginPath();
    ctx.arc(lx, ly, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#C96B45';
    ctx.beginPath();
    ctx.arc(lx + 11, ly, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tpl.textColor;
    ctx.textAlign = 'left';
    ctx.font = '800 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('TEMUKUY', lx + 28, ly + 1);
  }
  ctx.restore();

  // 5. Doodle Freehand Strokes
  for (const stroke of editor.doodles) {
    if (stroke.points.length < 2) continue;
    ctx.save();
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width * (metrics.width / 1000);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    stroke.points.forEach((pt, idx) => {
      const px = pt.x * metrics.width;
      const py = pt.y * metrics.height;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.restore();
  }

  // 6. Die-Cut Illustrated 3D & Badge Stickers
  for (const st of editor.stickers) {
    await drawDieCutSticker(ctx, st, metrics);
  }

  // 7. Custom Text Overlays
  for (const txt of editor.texts) {
    if (!txt.text.trim()) continue;
    ctx.save();
    const tx = txt.x * metrics.width;
    const ty = txt.y * metrics.height;
    ctx.font = `${txt.bold ? 800 : 700} ${Math.round(txt.size * 1.4)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.strokeText(txt.text, tx, ty);
    ctx.fillStyle = txt.color;
    ctx.fillText(txt.text, tx, ty);
    ctx.restore();
  }

  ctx.restore();
  return metrics;
}

export async function exportStripBlob(
  photos: CapturedPhotoItem[],
  editor: PhotoboothEditorState,
  format: 'png' | 'jpg'
): Promise<{ blob: Blob; filename: string; dataUrl: string }> {
  const offscreen = document.createElement('canvas');
  await renderStripToCanvas(offscreen, photos, editor, 1.5);
  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
  const quality = format === 'jpg' ? 0.94 : undefined;
  const dataUrl = offscreen.toDataURL(mime, quality);

  const blob = await new Promise<Blob>((resolve, reject) => {
    offscreen.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Gagal mengekspor gambar.'))),
      mime,
      quality
    );
  });

  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `temukuy-photobooth-${editor.templateId}-${stamp}.${format}`;
  return { blob, filename, dataUrl };
}

/** Exports a 1080×1920 9:16 Phone Wallpaper featuring the photo strip centered on a matching aesthetic pattern! */
export async function exportWallpaperBlob(
  photos: CapturedPhotoItem[],
  editor: PhotoboothEditorState
): Promise<{ blob: Blob; filename: string }> {
  const stripCanvas = document.createElement('canvas');
  await renderStripToCanvas(stripCanvas, photos, editor, 1.2);

  const wp = document.createElement('canvas');
  wp.width = 1080;
  wp.height = 1920;
  const ctx = wp.getContext('2d')!;
  const tpl = getPhotoboothTemplate(editor.templateId);

  const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
  grad.addColorStop(0, editor.customBgColor || tpl.bgColor);
  grad.addColorStop(1, tpl.bgSecondary);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1920);

  // Subtle aesthetic polka-dot pattern
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let y = 30; y < 1920; y += 64) {
    for (let x = 30; x < 1080; x += 64) {
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Center photo strip with subtle playful tilt & shadow
  const maxW = 780;
  const maxH = 1480;
  const scale = Math.min(maxW / stripCanvas.width, maxH / stripCanvas.height);
  const dw = stripCanvas.width * scale;
  const dh = stripCanvas.height * scale;

  ctx.save();
  ctx.translate(540, 980);
  ctx.rotate(-0.025);
  ctx.shadowColor = 'rgba(20,20,24,0.38)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 22;
  ctx.drawImage(stripCanvas, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();

  const blob = await new Promise<Blob>((resolve, reject) => {
    wp.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal membuat wallpaper.'))), 'image/png');
  });
  const stamp = new Date().toISOString().slice(0, 10);
  return { blob, filename: `temukuy-wallpaper-${editor.templateId}-${stamp}.png` };
}

/** Generates a real animated Booth Video Reel (.webm) cycling poses & revealing the final strip! */
export async function exportBoothVideoBlob(
  photos: CapturedPhotoItem[],
  editor: PhotoboothEditorState
): Promise<{ blob: Blob; filename: string }> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Browser ini belum mendukung perekaman video Canvas.');
  }

  const stripCanvas = document.createElement('canvas');
  await renderStripToCanvas(stripCanvas, photos, editor, 1);

  const videoCanvas = document.createElement('canvas');
  videoCanvas.width = 720;
  videoCanvas.height = 1280;
  const ctx = videoCanvas.getContext('2d')!;
  const tpl = getPhotoboothTemplate(editor.templateId);

  const loadedPoses = await Promise.all(
    photos.slice(0, 6).map(async (p) => {
      try {
        return await loadImageCached(p.dataUrl);
      } catch {
        return null;
      }
    })
  );
  const validPoses = loadedPoses.filter((x): x is HTMLImageElement => Boolean(x));

  const stream = videoCanvas.captureStream(24);
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_800_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const donePromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
  });

  recorder.start();

  const drawBg = () => {
    const g = ctx.createLinearGradient(0, 0, 720, 1280);
    g.addColorStop(0, editor.customBgColor || tpl.bgColor);
    g.addColorStop(1, tpl.bgSecondary);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 720, 1280);
  };

  const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

  // Scene 1: Flash through each pose with cute zoom-in
  for (let idx = 0; idx < validPoses.length; idx++) {
    const img = validPoses[idx];
    for (let f = 0; f < 14; f++) {
      const p = f / 13;
      drawBg();
      ctx.save();
      const boxW = 600;
      const boxH = 480;
      const bx = 60;
      const by = 340;
      ctx.fillStyle = tpl.frameColor;
      roundRectPath(ctx, bx - 14, by - 14, boxW + 28, boxH + 72, 24);
      ctx.fill();
      roundRectPath(ctx, bx, by, boxW, boxH, 16);
      ctx.clip();
      const sc = Math.max(boxW / img.width, boxH / img.height) * (1 + p * 0.06);
      ctx.drawImage(img, bx + (boxW - img.width * sc) / 2, by + (boxH - img.height * sc) / 2, img.width * sc, img.height * sc);
      ctx.restore();

      ctx.fillStyle = tpl.textColor;
      ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`POSE #${idx + 1} · TEMUKUY BOOTH`, 360, 270);
      await sleep(42);
    }
  }

  // Scene 2: Slide-down reveal of the finished decorated photo strip!
  const scStrip = Math.min(540 / stripCanvas.width, 1080 / stripCanvas.height);
  const sw = stripCanvas.width * scStrip;
  const sh = stripCanvas.height * scStrip;
  for (let f = 0; f < 36; f++) {
    const t = Math.min(1, f / 20);
    const ease = 1 - Math.pow(1 - t, 3);
    drawBg();
    const yPos = -sh + ease * ((1280 - sh) / 2 + sh);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 32;
    ctx.drawImage(stripCanvas, (720 - sw) / 2, yPos, sw, sh);
    ctx.restore();
    await sleep(42);
  }

  recorder.stop();
  const blob = await donePromise;
  const stamp = new Date().toISOString().slice(0, 10);
  return { blob, filename: `temukuy-booth-video-${editor.templateId}-${stamp}.webm` };
}

export function triggerFileDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
