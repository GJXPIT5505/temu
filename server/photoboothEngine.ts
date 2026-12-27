import {
  createDefaultEditorState,
  PHOTOBOOTH_TEMPLATES,
  type CameraStatus,
  type PhotoboothEditorState,
  type PhotoboothMode,
  type PhotoboothRoomState,
  type PhotoboothTemplateId,
  type StripLayoutId,
} from '../shared/photoboothTypes.ts';

const ROOM_TTL_MS = 45 * 60_000; // 45-minute room expiration for privacy & cleanup
const MAX_PREVIEW_BYTES = 180_000; // compact live camera thumbnail (~30-80KB JPEG)
const MAX_SHOT_BYTES = 650_000; // crisp compressed JPEG shot (~150-350KB)

const VALID_TEMPLATES = new Set<string>(PHOTOBOOTH_TEMPLATES.map((t) => t.id));
const VALID_LAYOUTS = new Set<string>(['1x4', '2x2', '1x2', '1x1', '1x6', '2x3', 'custom']);
const VALID_CAMERA_STATUS = new Set<string>(['off', 'requesting', 'ready', 'capturing', 'error']);

function sanitizeCaptureCount(raw: unknown): 1 | 2 | 4 | 6 {
  if (raw === 1 || raw === 2 || raw === 4 || raw === 6) return raw;
  return 4;
}

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[bytes[i] % chars.length];
  return out;
}

function sanitizeImageDataUrl(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('data:image/jpeg;base64,') && !trimmed.startsWith('data:image/webp;base64,') && !trimmed.startsWith('data:image/png;base64,')) {
    return null;
  }
  if (trimmed.length > maxLen) return null;
  return trimmed;
}

export interface PhotoboothUserInput {
  userId: string;
  displayName: string;
  avatarSeed?: string;
  avatarColor?: string;
}

export class PhotoboothRoomEngine {
  private rooms = new Map<string, PhotoboothRoomState>();
  private codeToId = new Map<string, string>();

  pruneExpired(now = Date.now()): number {
    let removed = 0;
    for (const [id, room] of this.rooms.entries()) {
      if (room.expiresAt <= now || room.status === 'closed' || room.participants.length === 0) {
        this.codeToId.delete(room.roomCode);
        this.rooms.delete(id);
        removed += 1;
      }
    }
    return removed;
  }

  private snapshot(room: PhotoboothRoomState): PhotoboothRoomState {
    return {
      ...structuredClone(room),
      serverNow: Date.now(),
    };
  }

  getRoom(roomId: string): PhotoboothRoomState | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    if (room.expiresAt <= Date.now()) {
      room.status = 'expired';
      this.codeToId.delete(room.roomCode);
      this.rooms.delete(roomId);
      return null;
    }
    return this.snapshot(room);
  }

  createRoom(
    host: PhotoboothUserInput,
    options?: {
      mode?: PhotoboothMode;
      templateId?: PhotoboothTemplateId;
      layoutId?: StripLayoutId;
      captureCount?: 1 | 2 | 4 | 6;
    }
  ): { room?: PhotoboothRoomState; error?: string } {
    this.pruneExpired();
    if (!host?.userId || !host?.displayName?.trim()) {
      return { error: 'Data pengguna tidak valid.' };
    }

    const mode: PhotoboothMode =
      options?.mode === 'solo' || options?.mode === 'group' ? options.mode : 'couple';
    const templateId: PhotoboothTemplateId =
      options?.templateId && VALID_TEMPLATES.has(options.templateId) ? options.templateId : 'classic';
    const layoutId: StripLayoutId | undefined =
      options?.layoutId && VALID_LAYOUTS.has(options.layoutId) ? options.layoutId : undefined;
    const captureCount = sanitizeCaptureCount(options?.captureCount);

    let code = generateCode();
    while (this.codeToId.has(code)) code = generateCode();

    const now = Date.now();
    const id = `pb-${crypto.randomUUID().slice(0, 12)}`;
    const editorState = createDefaultEditorState(templateId, layoutId);

    const room: PhotoboothRoomState = {
      id,
      roomCode: code,
      hostId: String(host.userId).slice(0, 80),
      mode,
      status: 'waiting',
      templateId,
      layoutId: editorState.layoutId,
      captureCount,
      currentShotIndex: 0,
      countdownEndsAt: null,
      serverNow: now,
      participants: [
        {
          userId: String(host.userId).slice(0, 80),
          displayName: String(host.displayName).trim().slice(0, 60),
          avatarSeed: String(host.avatarSeed || host.userId).slice(0, 80),
          avatarColor: String(host.avatarColor || '#C96B45').slice(0, 24),
          cameraStatus: 'off',
          isHost: true,
          connected: true,
          joinedAt: now,
          lastPreviewUrl: null,
        },
      ],
      shots: [],
      editorState,
      createdAt: now,
      expiresAt: now + ROOM_TTL_MS,
    };

    this.rooms.set(id, room);
    this.codeToId.set(code, id);
    return { room: this.snapshot(room) };
  }

  joinRoom(
    codeOrId: string,
    user: PhotoboothUserInput
  ): { room?: PhotoboothRoomState; error?: string } {
    this.pruneExpired();
    if (!user?.userId || !user?.displayName?.trim()) {
      return { error: 'Data pengguna tidak valid.' };
    }
    const clean = String(codeOrId ?? '').trim().toUpperCase();
    const roomId = this.rooms.has(codeOrId) ? codeOrId : this.codeToId.get(clean);
    if (!roomId) {
      return { error: 'Room Photobooth tidak ditemukan atau sudah kedaluwarsa.' };
    }
    const room = this.rooms.get(roomId)!;
    if (room.expiresAt <= Date.now() || room.status === 'closed' || room.status === 'expired') {
      return { error: 'Room Photobooth ini sudah berakhir.' };
    }

    const existing = room.participants.find((p) => p.userId === user.userId);
    if (existing) {
      existing.connected = true;
      existing.displayName = String(user.displayName).trim().slice(0, 60);
      return { room: this.snapshot(room) };
    }

    const maxCapacity = room.mode === 'solo' ? 1 : room.mode === 'couple' ? 2 : 6;
    if (room.participants.length >= maxCapacity) {
      return {
        error:
          room.mode === 'couple'
            ? 'Room Couple sudah penuh (maks 2 orang).'
            : `Room Photobooth sudah penuh (maks ${maxCapacity} orang).`,
      };
    }

    room.participants.push({
      userId: String(user.userId).slice(0, 80),
      displayName: String(user.displayName).trim().slice(0, 60),
      avatarSeed: String(user.avatarSeed || user.userId).slice(0, 80),
      avatarColor: String(user.avatarColor || '#264A3D').slice(0, 24),
      cameraStatus: 'off',
      isHost: false,
      connected: true,
      joinedAt: Date.now(),
      lastPreviewUrl: null,
    });

    return { room: this.snapshot(room) };
  }

  setCameraStatus(
    roomId: string,
    userId: string,
    status: CameraStatus
  ): { room?: PhotoboothRoomState; error?: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'Room tidak ditemukan.' };
    if (!VALID_CAMERA_STATUS.has(status)) return { error: 'Status kamera tidak valid.' };
    const p = room.participants.find((x) => x.userId === userId);
    if (!p) return { error: 'Kamu bukan peserta room ini.' };
    p.cameraStatus = status;
    if (status === 'off' || status === 'error') {
      p.lastPreviewUrl = null;
    }
    return { room: this.snapshot(room) };
  }

  updatePreviewFrame(
    roomId: string,
    userId: string,
    dataUrl: string
  ): { participantId?: string; previewUrl?: string; error?: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'Room tidak ditemukan.' };
    const p = room.participants.find((x) => x.userId === userId);
    if (!p) return { error: 'Bukan peserta room.' };
    const clean = sanitizeImageDataUrl(dataUrl, MAX_PREVIEW_BYTES);
    if (!clean) return { error: 'Frame preview tidak valid atau terlalu besar.' };
    p.lastPreviewUrl = clean;
    if (p.cameraStatus === 'off') p.cameraStatus = 'ready';
    return { participantId: userId, previewUrl: clean };
  }

  updateConfig(
    roomId: string,
    userId: string,
    patch: { templateId?: PhotoboothTemplateId; layoutId?: StripLayoutId; captureCount?: 1 | 2 | 4 | 6 }
  ): { room?: PhotoboothRoomState; error?: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'Room tidak ditemukan.' };
    if (room.hostId !== userId) return { error: 'Hanya Host yang dapat mengubah pengaturan sesi.' };
    if (patch.templateId && VALID_TEMPLATES.has(patch.templateId)) {
      room.templateId = patch.templateId;
      room.editorState.templateId = patch.templateId;
      const tpl = PHOTOBOOTH_TEMPLATES.find((t) => t.id === patch.templateId);
      if (tpl) room.editorState.caption = tpl.footerText;
    }
    if (patch.layoutId && VALID_LAYOUTS.has(patch.layoutId)) {
      room.layoutId = patch.layoutId;
      room.editorState.layoutId = patch.layoutId;
    }
    if (patch.captureCount === 1 || patch.captureCount === 2 || patch.captureCount === 4 || patch.captureCount === 6) {
      room.captureCount = patch.captureCount;
    }
    return { room: this.snapshot(room) };
  }

  startSynchronizedCountdown(
    roomId: string,
    userId: string,
    shotIndex?: number,
    countdownSec = 3
  ): { room?: PhotoboothRoomState; error?: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'Room tidak ditemukan.' };
    if (room.hostId !== userId) return { error: 'Hanya Host yang bisa memulai hitung mundur.' };

    const sec = Math.max(2, Math.min(5, Math.floor(countdownSec)));
    const targetIdx =
      typeof shotIndex === 'number' && Number.isInteger(shotIndex) && shotIndex >= 0 && shotIndex < room.captureCount
        ? shotIndex
        : room.currentShotIndex;

    // If retaking a specific shot, clear previous submissions for that shot index
    room.shots = room.shots.filter((s) => s.shotIndex !== targetIdx);
    room.currentShotIndex = targetIdx;
    room.status = 'countdown';
    room.countdownEndsAt = Date.now() + sec * 1000;
    for (const p of room.participants) {
      if (p.cameraStatus === 'ready') p.cameraStatus = 'capturing';
    }
    return { room: this.snapshot(room) };
  }

  submitShot(
    roomId: string,
    userId: string,
    shotIndex: number,
    dataUrl: string
  ): { room?: PhotoboothRoomState; error?: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'Room tidak ditemukan.' };
    const p = room.participants.find((x) => x.userId === userId);
    if (!p) return { error: 'Kamu bukan peserta room ini.' };

    if (!Number.isInteger(shotIndex) || shotIndex < 0 || shotIndex >= room.captureCount) {
      return { error: 'Nomor shot tidak valid.' };
    }
    const clean = sanitizeImageDataUrl(dataUrl, MAX_SHOT_BYTES);
    if (!clean) {
      return { error: 'Format foto tidak valid atau melebihi batas ukuran.' };
    }

    // Replace existing submission by same user for the same shotIndex
    room.shots = room.shots.filter((s) => !(s.shotIndex === shotIndex && s.userId === userId));
    room.shots.push({
      shotIndex,
      userId,
      displayName: p.displayName,
      dataUrl: clean,
      capturedAt: Date.now(),
    });
    p.cameraStatus = 'ready';

    // Check if all connected participants submitted this shot
    const activeIds = new Set(room.participants.filter((x) => x.connected).map((x) => x.userId));
    const submittedForThisShot = new Set(
      room.shots.filter((s) => s.shotIndex === shotIndex).map((s) => s.userId)
    );
    const allSubmitted = activeIds.size > 0 && Array.from(activeIds).every((uid) => submittedForThisShot.has(uid));

    if (allSubmitted) {
      room.countdownEndsAt = null;
      const nextUnfilled = Array.from({ length: room.captureCount }, (_, i) => i).find(
        (idx) => !room.shots.some((s) => s.shotIndex === idx)
      );
      if (nextUnfilled === undefined) {
        room.status = 'editing';
      } else {
        room.currentShotIndex = nextUnfilled;
        room.status = 'capturing';
      }
    }

    return { room: this.snapshot(room) };
  }

  proceedToEditor(roomId: string, userId: string): { room?: PhotoboothRoomState; error?: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'Room tidak ditemukan.' };
    if (room.hostId !== userId) return { error: 'Hanya Host yang bisa melanjutkan ke Editor.' };
    if (room.shots.length === 0) return { error: 'Belum ada foto yang diambil.' };
    room.status = 'editing';
    room.countdownEndsAt = null;
    return { room: this.snapshot(room) };
  }

  restartCapture(roomId: string, userId: string): { room?: PhotoboothRoomState; error?: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'Room tidak ditemukan.' };
    if (room.hostId !== userId) return { error: 'Hanya Host yang bisa mengulang sesi foto.' };
    room.shots = [];
    room.currentShotIndex = 0;
    room.countdownEndsAt = null;
    room.status = 'waiting';
    return { room: this.snapshot(room) };
  }

  syncEditorState(
    roomId: string,
    userId: string,
    nextState: Partial<PhotoboothEditorState>
  ): { room?: PhotoboothRoomState; error?: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'Room tidak ditemukan.' };
    const p = room.participants.find((x) => x.userId === userId);
    if (!p) return { error: 'Hanya peserta room yang dapat mengedit foto bersama.' };

    const cur = room.editorState;
    const tplId =
      nextState.templateId && VALID_TEMPLATES.has(nextState.templateId)
        ? nextState.templateId
        : cur.templateId;
    const layoutId =
      nextState.layoutId && VALID_LAYOUTS.has(nextState.layoutId)
        ? nextState.layoutId
        : cur.layoutId;

    const stickers = Array.isArray(nextState.stickers) ? nextState.stickers.slice(0, 40) : cur.stickers;
    const texts = Array.isArray(nextState.texts) ? nextState.texts.slice(0, 20) : cur.texts;
    const doodles = Array.isArray(nextState.doodles) ? nextState.doodles.slice(0, 60) : cur.doodles;
    const selectedPhotoIds = Array.isArray(nextState.selectedPhotoIds)
      ? nextState.selectedPhotoIds.slice(0, 12).map(String)
      : cur.selectedPhotoIds;

    room.templateId = tplId;
    room.layoutId = layoutId;
    room.editorState = {
      templateId: tplId,
      layoutId,
      adjustments: nextState.adjustments
        ? {
            brightness: Math.max(50, Math.min(160, Number(nextState.adjustments.brightness) || 100)),
            contrast: Math.max(50, Math.min(160, Number(nextState.adjustments.contrast) || 100)),
            saturation: Math.max(0, Math.min(180, Number(nextState.adjustments.saturation) || 100)),
            blur: Math.max(0, Math.min(8, Number(nextState.adjustments.blur) || 0)),
            filter: nextState.adjustments.filter ?? 'none',
          }
        : cur.adjustments,
      customBgColor:
        nextState.customBgColor === null
          ? null
          : typeof nextState.customBgColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(nextState.customBgColor)
            ? nextState.customBgColor
            : cur.customBgColor,
      framePadding:
        typeof nextState.framePadding === 'number'
          ? Math.max(0.7, Math.min(1.4, nextState.framePadding))
          : cur.framePadding,
      caption: typeof nextState.caption === 'string' ? nextState.caption.slice(0, 80) : cur.caption,
      songLyricLines: Array.isArray(nextState.songLyricLines)
        ? nextState.songLyricLines.slice(0, 6).map((l) => String(l ?? '').slice(0, 64))
        : cur.songLyricLines ?? [],
      showDate: typeof nextState.showDate === 'boolean' ? nextState.showDate : cur.showDate,
      showLogo: typeof nextState.showLogo === 'boolean' ? nextState.showLogo : cur.showLogo,
      stickers,
      texts,
      doodles,
      selectedPhotoIds,
      revision: cur.revision + 1,
      updatedBy: p.displayName,
    };

    return { room: this.snapshot(room) };
  }

  leaveRoom(roomId: string, userId: string): { room: PhotoboothRoomState | null; closed: boolean } {
    const room = this.rooms.get(roomId);
    if (!room) return { room: null, closed: true };
    room.participants = room.participants.filter((p) => p.userId !== userId);
    if (room.participants.length === 0) {
      room.status = 'closed';
      room.shots = []; // wipe ephemeral photos from memory immediately!
      this.codeToId.delete(room.roomCode);
      this.rooms.delete(roomId);
      return { room: null, closed: true };
    }
    if (room.hostId === userId) {
      room.hostId = room.participants[0].userId;
      room.participants[0].isHost = true;
    }
    return { room: this.snapshot(room), closed: false };
  }

  closeRoom(roomId: string, userId: string): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: true };
    if (room.hostId !== userId) return { ok: false, error: 'Hanya Host yang bisa menutup room.' };
    room.status = 'closed';
    room.shots = []; // wipe ephemeral photos immediately!
    this.codeToId.delete(room.roomCode);
    this.rooms.delete(roomId);
    return { ok: true };
  }

  disconnectParticipant(roomId: string, userId: string): PhotoboothRoomState | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    const p = room.participants.find((x) => x.userId === userId);
    if (p) {
      p.connected = false;
      p.cameraStatus = 'off';
      p.lastPreviewUrl = null;
    }
    if (room.participants.every((x) => !x.connected)) {
      room.status = 'closed';
      room.shots = [];
      this.codeToId.delete(room.roomCode);
      this.rooms.delete(roomId);
      return null;
    }
    return this.snapshot(room);
  }
}
