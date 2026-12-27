import {
  getPhotoboothTemplate,
  type CapturedPhotoItem,
  type FilterPresetId,
  type PhotoAdjustments,
  type PhotoboothEditorState,
  type PhotoboothTemplate,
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

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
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
        return { img: await loadImage(s.dataUrl), name: s.displayName };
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

    // Object-fit cover
    const scale = Math.max(cellW / entry.img.width, cellH / entry.img.height);
    const dw = entry.img.width * scale;
    const dh = entry.img.height * scale;
    ctx.drawImage(entry.img, x + (cellW - dw) / 2, y + (cellH - dh) / 2, dw, dh);

    // Subtle participant pill in bottom-left of split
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

  // Base background (solid or rich gradient)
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

  // Template-specific signature ornaments (affecting final HD export!)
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
    // 35mm authentic film strip sprocket holes left & right
    ctx.fillStyle = '#0A0908';
    ctx.fillRect(0, 0, 56, height);
    ctx.fillRect(width - 56, 0, 56, height);
    ctx.fillStyle = '#F5DFB8';
    const step = 64;
    for (let y = 26; y < height - 30; y += step) {
      roundRectPath(ctx, 14, y, 28, 36, 6);
      ctx.fill();
      roundRectPath(ctx, width - 42, y, 28, 36, 6);
      ctx.fill();
    }
    // Film edge markings
    ctx.fillStyle = tpl.accentColor;
    ctx.font = '700 18px ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < metrics.slots.length; i++) {
      const s = metrics.slots[i];
      ctx.fillText(`${String(i + 1).padStart(2, '0')}A`, s.x + 28, s.y - 8);
    }
  } else if (tpl.ornamentStyle === 'news') {
    // Subtle paper grain dots + double black editorial borders
    ctx.fillStyle = 'rgba(36, 35, 31, 0.04)';
    for (let y = 12; y < height; y += 22) {
      for (let x = (y % 44 === 0 ? 10 : 21); x < width; x += 26) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
    ctx.strokeStyle = '#1E1D1A';
    ctx.lineWidth = 5;
    ctx.strokeRect(24, 24, width - 48, height - 48);
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, width - 68, height - 68);
    // Masthead horizontal rules
    ctx.beginPath();
    ctx.moveTo(52, headerH - 18);
    ctx.lineTo(width - 52, headerH - 18);
    ctx.moveTo(52, headerH - 11);
    ctx.lineTo(width - 52, headerH - 11);
    ctx.stroke();
    // Sub-headline bar
    ctx.fillStyle = '#1E1D1A';
    ctx.font = '700 18px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('VOL. 01 · EDISI SPESIAL', 56, headerH - 28);
    ctx.textAlign = 'right';
    ctx.fillText('TEMUKUY PRESS · NUSANTARA', width - 56, headerH - 28);
  } else if (tpl.ornamentStyle === 'confetti') {
    // Festive colorful confetti shapes along edges
    const colors = ['#FF6B6B', '#4ECDC4', '#FFE66D', '#A78BFA', '#FB7185', '#34D399'];
    for (let i = 0; i < 42; i++) {
      const seed = (i * 197 + 31) % 997;
      const cx = (seed / 997) * width;
      const cy = i % 2 === 0 ? ((seed * 7) % headerH) : height - footerH + ((seed * 11) % footerH);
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
    ctx.strokeStyle = '#FF6B6B';
    ctx.setLineDash([16, 10]);
    ctx.lineWidth = 5;
    roundRectPath(ctx, 20, 20, width - 40, height - 40, 28);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (tpl.ornamentStyle === 'christmas') {
    // Festive red-and-gold double frame + snowflakes
    ctx.strokeStyle = '#C81E2B';
    ctx.lineWidth = 10;
    roundRectPath(ctx, 18, 18, width - 36, height - 36, 24);
    ctx.stroke();
    ctx.strokeStyle = '#F4C66A';
    ctx.lineWidth = 3;
    roundRectPath(ctx, 32, 32, width - 64, height - 64, 18);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.font = '400 28px serif';
    const flakes = [
      [82, 74],
      [width - 82, 74],
      [136, 112],
      [width - 136, 112],
      [88, height - 74],
      [width - 88, height - 74],
    ];
    for (const [fx, fy] of flakes) ctx.fillText('❄', fx, fy);
  } else if (tpl.ornamentStyle === 'romance') {
    ctx.strokeStyle = tpl.borderColor;
    ctx.lineWidth = 4;
    roundRectPath(ctx, 24, 24, width - 48, height - 48, 30);
    ctx.stroke();
    ctx.fillStyle = 'rgba(232, 106, 146, 0.45)';
    ctx.font = '400 32px serif';
    ctx.textAlign = 'center';
    ctx.fillText('♥', 78, 86);
    ctx.fillText('♥', width - 78, 86);
    ctx.fillText('♥', 78, height - 68);
    ctx.fillText('♥', width - 78, height - 68);
  } else if (tpl.ornamentStyle === 'retro') {
    // Viewfinder corner brackets + REC dot
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 4;
    const b = 46;
    const m = 28;
    // Top-left
    ctx.beginPath();
    ctx.moveTo(m, m + b);
    ctx.lineTo(m, m);
    ctx.lineTo(m + b, m);
    // Top-right
    ctx.moveTo(width - m - b, m);
    ctx.lineTo(width - m, m);
    ctx.lineTo(width - m, m + b);
    // Bottom-left
    ctx.moveTo(m, height - m - b);
    ctx.lineTo(m, height - m);
    ctx.lineTo(m + b, height - m);
    // Bottom-right
    ctx.moveTo(width - m - b, height - m);
    ctx.lineTo(width - m, height - m);
    ctx.lineTo(width - m, height - m - b);
    ctx.stroke();

    // Red REC dot
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(82, 72, 11, 0, Math.PI * 2);
    ctx.fill();
  } else if (tpl.ornamentStyle === 'hearts' || tpl.ornamentStyle === 'pastel') {
    // Soft decorative sparkle stars & dots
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

  // Optional Polaroid / photo border matte behind image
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

  // Subtle preset color tint overlay (ensures warm/cool/vintage look pops even on browsers with partial ctx.filter)
  const tint = getPresetOverlayTint(adjustments.filter);
  if (tint) {
    ctx.save();
    roundRectPath(ctx, slot.x, slot.y, slot.w, slot.h, tpl.photoRadius);
    ctx.clip();
    ctx.fillStyle = tint;
    ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
    ctx.restore();
  }

  // Retro camera timestamp on bottom-right of each frame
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
  const headerSize = tpl.fontStyle === 'serif' ? 54 : tpl.fontStyle === 'display' ? 40 : 38;
  ctx.font = fontForTemplate(tpl, 800, headerSize);
  ctx.fillText(tpl.headerText, metrics.width / 2, tpl.ornamentStyle === 'news' ? 68 : metrics.headerH / 2 + 4);
  ctx.restore();

  // 3. Filter selected photos (fallback to all photos in order)
  const chosen =
    editor.selectedPhotoIds.length > 0
      ? editor.selectedPhotoIds
          .map((id) => photos.find((p) => p.id === id))
          .filter((p): p is CapturedPhotoItem => Boolean(p))
      : photos;

  const loadedImages = await Promise.all(
    chosen.slice(0, metrics.slots.length).map(async (item) => {
      try {
        return { item, img: await loadImage(item.dataUrl) };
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
      // Clean empty slot placeholder if fewer shots taken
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

  // Original TemuKuy dual-circle emblem in footer when showLogo is on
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

  // 6. Sticker & Emoji Overlays
  for (const st of editor.stickers) {
    ctx.save();
    const sx = st.x * metrics.width;
    const sy = st.y * metrics.height;
    ctx.translate(sx, sy);
    ctx.rotate((st.rotation * Math.PI) / 180);
    ctx.font = `${Math.round(78 * st.scale)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.emoji, 0, 0);
    ctx.restore();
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
  // Render at HD 1.5x scale (up to ~1380–2160px wide!) for razor-sharp prints & social sharing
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
