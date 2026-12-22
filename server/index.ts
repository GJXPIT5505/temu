import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { AccessToken } from 'livekit-server-sdk';
import { SEED_ROOMS } from '../shared/seedData.ts';
import type {
  GameId,
  LiveKitTokenResponse,
  LivePresenceStats,
  RoomCapacity,
  RoomCategory,
  RoomMessage,
  RoomParticipant,
  SafetyReport,
  VoiceRoom,
} from '../shared/types.ts';
import { RateLimiter } from './rateLimiter.ts';
import { AuthoritativeGameEngine } from './gameEngine.ts';
import { ModerationStore } from './moderationStore.ts';

const PORT = Number(process.env.PORT ?? 3001);
const ALLOWED_ORIGINS = (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const CORS_ORIGINS = Array.from(new Set([...ALLOWED_ORIGINS, 'http://localhost:5173', 'http://127.0.0.1:5173']));
const ADMIN_KEY = process.env.ADMIN_KEY?.trim() || 'TEMU-ADMIN-2026';

function isValidAdminKey(provided: string | undefined): boolean {
  if (!provided) return false;
  const a = Buffer.from(provided.trim());
  const b = Buffer.from(ADMIN_KEY);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isLiveKitConfigured(): boolean {
  return Boolean(
    process.env.LIVEKIT_URL?.trim() &&
      process.env.LIVEKIT_API_KEY?.trim() &&
      process.env.LIVEKIT_API_SECRET?.trim()
  );
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[crypto.randomInt(0, chars.length)];
  return code;
}

export function createTemuServer(options?: { moderationFilePath?: string }) {
  const app = express();
  app.use(cors({ origin: CORS_ORIGINS, credentials: true }));
  app.use(express.json({ limit: '256kb' }));

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: CORS_ORIGINS,
      methods: ['GET', 'POST'],
    },
    // High-concurrency tuning: cap payload size, avoid expensive per-message zlib CPU overhead
    maxHttpBufferSize: 64 * 1024,
    perMessageDeflate: false,
    pingInterval: 25_000,
    pingTimeout: 20_000,
  });

  const rateLimiter = new RateLimiter();
  const gameEngine = new AuthoritativeGameEngine();
  const moderationStore = new ModerationStore(options?.moderationFilePath);

  // Periodic garbage collection to keep RAM flat under heavy concurrent traffic
  const gcInterval = setInterval(() => {
    rateLimiter.prune(5 * 60_000);
    gameEngine.pruneIdleSessions(45 * 60_000);
  }, 60_000);
  gcInterval.unref();

  // In-memory Voice Rooms store seeded with live Nusantara rooms
  const rooms = new Map<string, VoiceRoom>();
  const roomMessages = new Map<string, RoomMessage[]>();
  const socketPresence = new Map<string, { inRoom: boolean; playing: boolean }>();

  function getPresenceStats(): LivePresenceStats {
    let inRoomsCount = 0;
    let playingCount = 0;
    for (const p of socketPresence.values()) {
      if (p.inRoom) inRoomsCount += 1;
      if (p.playing) playingCount += 1;
    }
    return {
      onlineCount: socketPresence.size,
      inRoomsCount,
      playingCount,
    };
  }

  function broadcastPresence() {
    io.emit('presence:stats', getPresenceStats());
  }

  function getBanMessage(userId: string): string | null {
    const ban = moderationStore.isBanned(userId);
    if (!ban) return null;
    return `Akun kamu ditangguhkan oleh Pengelola TEMU. Alasan: ${ban.reason}`;
  }

  function evictBannedUserEverywhere(userId: string, reason: string) {
    // 1. Remove from all voice rooms and notify live room participants
    for (const room of rooms.values()) {
      const target = room.participants.find((p) => p.userId === userId);
      if (target) {
        room.participants = room.participants.filter((p) => p.userId !== userId);
        if (target.socketId) {
          io.to(target.socketId).emit('room:kicked', {
            roomId: room.id,
            banned: true,
            reason: `Akun kamu ditangguhkan oleh Pengelola TEMU. Alasan: ${reason}`,
          });
        }
        io.to(`voice:${room.id}`).emit('room:state', room);
      }
    }
    broadcastPublicRooms();

    // 2. Notify any live sockets owned by this user
    io.fetchSockets()
      .then((sockets) => {
        for (const s of sockets) {
          if (s.data.userId === userId) {
            s.emit('account:banned', { reason });
          }
        }
      })
      .catch(() => {});
  }

  for (const seed of SEED_ROOMS) {
    const participants: RoomParticipant[] = [
      {
        ...seed.host,
        role: 'host',
        isMuted: false,
        isSpeaking: false,
        handRaised: false,
        requestedToSpeak: false,
        listenOnly: false,
        joinedAt: Date.now() - 1800_000,
      },
      ...seed.initialGuests.map((g) => ({
        userId: g.userId,
        username: g.username,
        displayName: g.displayName,
        city: g.city,
        avatarSeed: g.avatarSeed,
        avatarColor: g.avatarColor,
        role: 'speaker' as const,
        isMuted: !g.speaking,
        isSpeaking: Boolean(g.speaking),
        handRaised: false,
        requestedToSpeak: false,
        listenOnly: false,
        joinedAt: Date.now() - 900_000,
      })),
    ];

    rooms.set(seed.id, {
      id: seed.id,
      code: seed.code,
      name: seed.name,
      description: seed.description,
      category: seed.category,
      capacity: seed.capacity,
      isPrivate: seed.isPrivate,
      language: seed.language,
      interests: seed.interests,
      hostId: seed.host.userId,
      openMic: seed.openMic,
      activeGameId: null,
      participants,
      bannedUserIds: [],
      createdAt: Date.now() - 3600_000,
    });

    roomMessages.set(seed.id, [
      {
        id: `msg-seed-${seed.id}`,
        roomId: seed.id,
        userId: seed.host.userId,
        username: seed.host.username,
        displayName: seed.host.displayName,
        text: `Selamat datang di ${seed.name}! Jaga obrolan tetap ramah & seru ya ✨`,
        createdAt: Date.now() - 600_000,
        type: 'chat',
      },
    ]);
  }

  function sanitizeRoomForPublicList(room: VoiceRoom): VoiceRoom {
    return {
      ...room,
      // Hide private code from public listings just in case
      code: room.isPrivate ? 'PRIVATE' : room.code,
    };
  }

  // Coalesced lobby broadcast — prevents thundering herd when hundreds of users join/leave concurrently
  let lobbyBroadcastTimer: ReturnType<typeof setTimeout> | null = null;
  function broadcastPublicRooms() {
    if (lobbyBroadcastTimer) return;
    lobbyBroadcastTimer = setTimeout(() => {
      lobbyBroadcastTimer = null;
      const publicList = Array.from(rooms.values())
        .filter((r) => !r.isPrivate)
        .map(sanitizeRoomForPublicList);
      io.to('rooms:lobby').emit('rooms:snapshot', publicList);
    }, 900);
  }

  function validatePrivateAccess(room: VoiceRoom, userId: string, providedCode?: string): { ok: boolean; error?: string } {
    const platformBan = getBanMessage(userId);
    if (platformBan) return { ok: false, error: platformBan };
    if (room.bannedUserIds.includes(userId)) {
      return { ok: false, error: 'Kamu diblokir dari room ini oleh Host.' };
    }
    if (!room.isPrivate) return { ok: true };
    if (room.hostId === userId) return { ok: true };
    if (room.participants.some((p) => p.userId === userId)) return { ok: true };
    if (providedCode && providedCode.trim().toUpperCase() === room.code.toUpperCase()) {
      return { ok: true };
    }
    return { ok: false, error: 'Room ini bersifat Private. Masukkan kode room yang benar.' };
  }

  // ===================== REST API =====================
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'temu-realtime-server',
      livekitConfigured: isLiveKitConfigured(),
      activeRooms: rooms.size,
      presence: getPresenceStats(),
      timestamp: Date.now(),
    });
  });

  app.get('/api/rooms', (req, res) => {
    const category = req.query.category as string | undefined;
    const language = req.query.language as string | undefined;
    const interest = req.query.interest as string | undefined;
    const visibility = req.query.visibility as string | undefined;

    let list = Array.from(rooms.values()).filter((r) => !r.isPrivate || visibility === 'all-meta');
    if (visibility === 'public') list = list.filter((r) => !r.isPrivate);
    if (visibility === 'private') list = Array.from(rooms.values()).filter((r) => r.isPrivate);
    if (category && category !== 'Semua') list = list.filter((r) => r.category === category);
    if (language && language !== 'Semua') list = list.filter((r) => r.language === language);
    if (interest && interest !== 'Semua') {
      list = list.filter((r) => r.interests.includes(interest as never));
    }

    res.json({
      rooms: list.map(sanitizeRoomForPublicList),
    });
  });

  app.post('/api/rooms', (req, res) => {
    const { name, description, category, capacity, isPrivate, language, interests, openMic, host } = req.body ?? {};
    if (!name || typeof name !== 'string' || name.trim().length < 3) {
      return res.status(400).json({ error: 'Nama room minimal 3 karakter.' });
    }
    if (!host?.userId) {
      return res.status(400).json({ error: 'Data host diperlukan.' });
    }
    const banMsg = getBanMessage(String(host.userId));
    if (banMsg) {
      return res.status(403).json({ error: banMsg });
    }
    const rl = rateLimiter.check(`create-room:${host.userId}`, 5, 60_000);
    if (!rl.allowed) {
      return res.status(429).json({ error: 'Terlalu sering membuat room. Coba lagi sebentar lagi.' });
    }

    const validCapacities: RoomCapacity[] = [4, 8, 12, 20];
    const cap: RoomCapacity = validCapacities.includes(Number(capacity) as RoomCapacity)
      ? (Number(capacity) as RoomCapacity)
      : 8;

    const id = `room-${crypto.randomUUID().slice(0, 8)}`;
    const code = generateRoomCode();
    const newRoom: VoiceRoom = {
      id,
      code,
      name: name.trim().slice(0, 80),
      description: String(description ?? '').trim().slice(0, 220),
      category: (category as RoomCategory) || 'Angkringan Malam',
      capacity: cap,
      isPrivate: Boolean(isPrivate),
      language: String(language || 'Bahasa Indonesia'),
      interests: Array.isArray(interests) ? interests.slice(0, 5) : ['Random Talk'],
      hostId: host.userId,
      openMic: Boolean(openMic),
      activeGameId: null,
      participants: [
        {
          userId: host.userId,
          username: host.username || 'temu_host',
          displayName: host.displayName || 'Host TEMU',
          city: host.city || 'Jakarta',
          avatarSeed: host.avatarSeed || host.userId,
          avatarColor: host.avatarColor || '#C96B45',
          role: 'host',
          isMuted: true, // NEVER auto-activate mic!
          isSpeaking: false,
          handRaised: false,
          requestedToSpeak: false,
          listenOnly: false,
          joinedAt: Date.now(),
        },
      ],
      bannedUserIds: [],
      createdAt: Date.now(),
    };

    rooms.set(id, newRoom);
    roomMessages.set(id, [
      {
        id: `sys-${Date.now()}`,
        roomId: id,
        userId: 'system',
        username: 'temu',
        displayName: 'TEMU',
        text: `Room "${newRoom.name}" dibuka! Kode room: ${newRoom.code}. Mikrofon selalu dimulai dalam keadaan nonaktif demi keamanan.`,
        createdAt: Date.now(),
        type: 'system',
      },
    ]);

    if (!newRoom.isPrivate) {
      broadcastPublicRooms();
    }

    res.status(201).json({ room: newRoom });
  });

  app.post('/api/rooms/join-code', (req, res) => {
    const { code, userId } = req.body ?? {};
    if (!code || typeof code !== 'string') {
      return res.status(400).json({ error: 'Kode room diperlukan.' });
    }
    const target = Array.from(rooms.values()).find(
      (r) => r.code.toUpperCase() === code.trim().toUpperCase()
    );
    if (!target) {
      return res.status(404).json({ error: 'Kode room tidak ditemukan.' });
    }
    const access = validatePrivateAccess(target, String(userId ?? ''), code);
    if (!access.ok) {
      return res.status(403).json({ error: access.error });
    }
    res.json({ room: target });
  });

  // SECURE LIVEKIT TOKEN GENERATION — Secrets stay strictly server-side
  app.post('/api/livekit/token', async (req, res) => {
    const { roomId, roomCode, userId, displayName, listenOnly } = req.body ?? {};

    if (!isLiveKitConfigured()) {
      const payload: LiveKitTokenResponse = {
        configured: false,
        message:
          'Layanan Voice WebRTC LiveKit memerlukan konfigurasi environment variable server (LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET). Kehadiran room, chat, raise hand, dan moderasi tetap aktif via Socket.IO.',
      };
      return res.status(200).json(payload);
    }

    const room = rooms.get(String(roomId ?? ''));
    if (!room) {
      return res.status(404).json({ configured: true, message: 'Room tidak ditemukan.' });
    }

    const access = validatePrivateAccess(room, String(userId ?? ''), roomCode);
    if (!access.ok) {
      return res.status(403).json({ configured: true, message: access.error ?? 'Akses ditolak.' });
    }

    try {
      const apiKey = process.env.LIVEKIT_API_KEY!.trim();
      const apiSecret = process.env.LIVEKIT_API_SECRET!.trim();
      const url = process.env.LIVEKIT_URL!.trim();

      const at = new AccessToken(apiKey, apiSecret, {
        identity: String(userId),
        name: String(displayName || 'TEMU User'),
        ttl: '2h',
      });

      at.addGrant({
        room: `temu-${room.id}`,
        roomJoin: true,
        canPublish: !Boolean(listenOnly),
        canSubscribe: true,
        canPublishData: true,
      });

      const token = await at.toJwt();
      const payload: LiveKitTokenResponse = {
        configured: true,
        url,
        token,
        roomName: `temu-${room.id}`,
        identity: String(userId),
        message: 'Token LiveKit berhasil diterbitkan secara aman.',
      };
      return res.json(payload);
    } catch (err) {
      return res.status(500).json({
        configured: true,
        message: `Gagal membuat token LiveKit: ${String(err)}`,
      });
    }
  });

  app.post('/api/reports', (req, res) => {
    const { reporterId, reporterName, targetUserId, targetDisplayName, roomId, reason, details } = req.body ?? {};
    if (!reporterId || !targetUserId || !reason) {
      return res.status(400).json({ error: 'Data laporan tidak lengkap.' });
    }
    const rl = rateLimiter.check(`report:${reporterId}`, 5, 300_000);
    if (!rl.allowed) {
      return res.status(429).json({ error: 'Terlalu banyak laporan dalam waktu singkat.' });
    }
    const now = Date.now();
    const report: SafetyReport = {
      id: `rep-${crypto.randomUUID().slice(0, 8)}`,
      reporterId: String(reporterId),
      reporterName: String(reporterName || reporterId).slice(0, 80),
      targetUserId: String(targetUserId),
      targetDisplayName: String(targetDisplayName || targetUserId).slice(0, 80),
      roomId: roomId ? String(roomId) : undefined,
      reason: String(reason).slice(0, 120),
      details: String(details ?? '').slice(0, 500),
      status: 'open',
      adminNote: '',
      actionTaken: 'none',
      createdAt: now,
      updatedAt: now,
    };
    moderationStore.addReport(report);
    res.status(201).json({
      report,
      message: 'Laporan berhasil tersimpan & dikirim ke Panel Pengelola Moderasi TEMU.',
    });
  });

  // ===================== ADMIN / PENGELOLA MODERATION API =====================
  const requireAdmin: express.RequestHandler = (req, res, next) => {
    const key = req.header('x-admin-key');
    if (!isValidAdminKey(key)) {
      return res.status(401).json({ error: 'Kunci Pengelola (Admin Key) salah atau belum diisi.' });
    }
    next();
  };

  app.post('/api/admin/verify', requireAdmin, (_req, res) => {
    res.json({
      ok: true,
      supabaseSynced: moderationStore.isSupabaseSynced(),
      usingDefaultDevKey: !process.env.ADMIN_KEY?.trim(),
    });
  });

  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const reports = moderationStore.getReports('all');
    const flaggedAccounts = moderationStore.getFlaggedAccounts();
    const bannedAccounts = moderationStore.getBannedAccounts();
    res.json({
      reports,
      flaggedAccounts,
      bannedAccounts,
      stats: {
        totalReports: reports.length,
        openReports: reports.filter((r) => r.status === 'open').length,
        reviewedReports: reports.filter((r) => r.status === 'reviewed').length,
        resolvedReports: reports.filter((r) => r.status === 'resolved').length,
        bannedCount: bannedAccounts.length,
        activeRooms: rooms.size,
      },
      supabaseSynced: moderationStore.isSupabaseSynced(),
      storageMode: moderationStore.isSupabaseSynced()
        ? 'File Lokal (data/moderation.json) + Supabase DB'
        : 'File Lokal Persisten (data/moderation.json)',
    });
  });

  app.patch('/api/admin/reports/:id', requireAdmin, (req, res) => {
    const { status, adminNote, actionTaken } = req.body ?? {};
    const validStatuses = ['open', 'reviewed', 'resolved', 'dismissed'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Status laporan tidak valid.' });
    }
    const updated = moderationStore.updateReport(String(req.params.id), {
      status,
      adminNote,
      actionTaken,
    });
    if (!updated) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });
    res.json({ report: updated });
  });

  app.post('/api/admin/ban', requireAdmin, (req, res) => {
    const { userId, displayName, reason } = req.body ?? {};
    if (!userId || !reason) {
      return res.status(400).json({ error: 'userId dan alasan penangguhan diperlukan.' });
    }
    const entry = moderationStore.banAccount({
      userId: String(userId),
      displayName: String(displayName || userId).slice(0, 80),
      reason: String(reason).slice(0, 240),
      bannedAt: Date.now(),
      bannedBy: 'Pengelola TEMU',
    });
    evictBannedUserEverywhere(entry.userId, entry.reason);
    res.json({ banned: entry, message: `Akun ${entry.displayName} berhasil diblokir secara global.` });
  });

  app.post('/api/admin/unban', requireAdmin, (req, res) => {
    const { userId } = req.body ?? {};
    if (!userId) return res.status(400).json({ error: 'userId diperlukan.' });
    const removed = moderationStore.unbanAccount(String(userId));
    if (!removed) return res.status(404).json({ error: 'Akun tidak berada di daftar blokir.' });
    res.json({ ok: true, message: 'Blokir akun berhasil dicabut.' });
  });

  // ===================== SOCKET.IO REALTIME =====================
  io.on('connection', (socket) => {
    let joinedRoomId: string | null = null;
    let currentUserId: string | null = null;
    let joinedGameSessionId: string | null = null;
    let lastSelfStateAt = 0;

    socketPresence.set(socket.id, { inRoom: false, playing: false });
    broadcastPresence();

    socket.on('presence:activity', ({ activity, gameId }: { activity?: string; gameId?: string | null }) => {
      const entry = socketPresence.get(socket.id);
      if (!entry) return;
      const nextPlaying = activity === 'playing' && Boolean(gameId);
      if (entry.playing !== nextPlaying) {
        entry.playing = nextPlaying;
        broadcastPresence();
      }
    });

    // Lobby room subscription so only users browsing rooms receive coalesced snapshots
    socket.on('rooms:subscribe', () => {
      socket.join('rooms:lobby');
    });
    socket.on('rooms:unsubscribe', () => {
      socket.leave('rooms:lobby');
    });

    socket.on('room:join', (payload, cb) => {
      const { roomId, roomCode, user, listenOnly } = payload ?? {};
      const room = rooms.get(String(roomId ?? ''));
      if (!room) return cb?.({ error: 'Room tidak ditemukan.' });
      if (!user?.userId) return cb?.({ error: 'Profil pengguna diperlukan.' });

      const access = validatePrivateAccess(room, user.userId, roomCode);
      if (!access.ok) return cb?.({ error: access.error });

      const existing = room.participants.find((p) => p.userId === user.userId);
      if (!existing && room.participants.length >= room.capacity) {
        return cb?.({ error: `Room sudah penuh (${room.capacity}/${room.capacity} orang).` });
      }

      if (joinedRoomId && joinedRoomId !== room.id) {
        socket.leave(`voice:${joinedRoomId}`);
      }

      if (existing) {
        existing.socketId = socket.id;
        existing.listenOnly = Boolean(listenOnly);
        existing.isMuted = true; // Safety: never auto-unmute on join
      } else {
        room.participants.push({
          userId: user.userId,
          socketId: socket.id,
          username: user.username || 'teman',
          displayName: user.displayName || 'Teman TEMU',
          city: user.city || 'Indonesia',
          avatarSeed: user.avatarSeed || user.userId,
          avatarColor: user.avatarColor || '#C96B45',
          role: room.hostId === user.userId ? 'host' : listenOnly ? 'listener' : 'speaker',
          isMuted: true,
          isSpeaking: false,
          handRaised: false,
          requestedToSpeak: false,
          listenOnly: Boolean(listenOnly),
          joinedAt: Date.now(),
        });
      }

      joinedRoomId = room.id;
      currentUserId = user.userId;
      socket.data.userId = user.userId;
      socket.join(`voice:${room.id}`);
      const pEntry = socketPresence.get(socket.id);
      if (pEntry) pEntry.inRoom = true;
      broadcastPresence();

      io.to(`voice:${room.id}`).emit('room:state', room);
      broadcastPublicRooms();
      cb?.({ room, messages: roomMessages.get(room.id) ?? [] });
    });

    socket.on('room:leave', () => {
      if (!joinedRoomId || !currentUserId) return;
      handleLeaveVoiceRoom(joinedRoomId, currentUserId, socket.id);
      socket.leave(`voice:${joinedRoomId}`);
      joinedRoomId = null;
      const pEntry = socketPresence.get(socket.id);
      if (pEntry) pEntry.inRoom = false;
      broadcastPresence();
    });

    socket.on('room:chat', ({ roomId, text }, cb) => {
      if (!currentUserId || !joinedRoomId || joinedRoomId !== roomId) {
        return cb?.({ error: 'Gabung room terlebih dahulu.' });
      }
      const room = rooms.get(roomId);
      if (!room) return cb?.({ error: 'Room tidak ditemukan.' });
      const participant = room.participants.find((p) => p.userId === currentUserId);
      if (!participant) return cb?.({ error: 'Kamu tidak berada di room ini.' });

      const spam = rateLimiter.checkChatSpam(currentUserId, String(text ?? ''));
      if (!spam.allowed) return cb?.({ error: spam.reason });

      const msg: RoomMessage = {
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        roomId,
        userId: participant.userId,
        username: participant.username,
        displayName: participant.displayName,
        text: String(text).trim(),
        createdAt: Date.now(),
        type: 'chat',
      };
      const list = roomMessages.get(roomId) ?? [];
      list.push(msg);
      if (list.length > 150) list.shift();
      roomMessages.set(roomId, list);

      io.to(`voice:${roomId}`).emit('room:message', msg);
      cb?.({ ok: true });
    });

    socket.on('room:self-state', ({ roomId, isMuted, isSpeaking, handRaised, requestedToSpeak, listenOnly }) => {
      const now = Date.now();
      const room = rooms.get(roomId);
      if (!room || !currentUserId) return;
      const p = room.participants.find((x) => x.userId === currentUserId);
      if (!p) return;

      const prevSnap = `${p.listenOnly}|${p.isMuted}|${p.isSpeaking}|${p.handRaised}|${p.requestedToSpeak}`;

      if (typeof listenOnly === 'boolean') {
        p.listenOnly = listenOnly;
        if (listenOnly) {
          p.isMuted = true;
          p.isSpeaking = false;
          if (p.role === 'speaker') p.role = 'listener';
        }
      }
      if (typeof isMuted === 'boolean' && !p.listenOnly) {
        p.isMuted = isMuted;
        if (isMuted) p.isSpeaking = false;
      }
      if (typeof isSpeaking === 'boolean') {
        p.isSpeaking = !p.isMuted && !p.listenOnly && isSpeaking;
      }
      if (typeof handRaised === 'boolean') p.handRaised = handRaised;
      if (typeof requestedToSpeak === 'boolean') p.requestedToSpeak = requestedToSpeak;

      const nextSnap = `${p.listenOnly}|${p.isMuted}|${p.isSpeaking}|${p.handRaised}|${p.requestedToSpeak}`;
      // Skip identical state broadcasts and throttle rapid speaking-level flaps
      if (nextSnap === prevSnap) return;
      if (now - lastSelfStateAt < 180 && typeof isSpeaking === 'boolean' && isMuted === undefined) return;
      lastSelfStateAt = now;

      io.to(`voice:${roomId}`).emit('room:state', room);
    });

    socket.on('room:moderate', ({ roomId, action, targetUserId, value }, cb) => {
      const room = rooms.get(roomId);
      if (!room || !currentUserId) return cb?.({ error: 'Room tidak valid.' });
      const actor = room.participants.find((p) => p.userId === currentUserId);
      if (!actor || (actor.role !== 'host' && actor.role !== 'cohost')) {
        return cb?.({ error: 'Hanya Host atau Co-Host yang memiliki izin moderasi.' });
      }

      if (action === 'toggle-open-mic') {
        room.openMic = Boolean(value);
        io.to(`voice:${roomId}`).emit('room:state', room);
        return cb?.({ ok: true });
      }

      const target = room.participants.find((p) => p.userId === targetUserId);
      if (!target) return cb?.({ error: 'Peserta tidak ditemukan.' });
      if (target.role === 'host') return cb?.({ error: 'Tidak dapat memoderasi Host utama.' });

      if (action === 'mute') {
        target.isMuted = true;
        target.isSpeaking = false;
      } else if (action === 'cohost' && actor.role === 'host') {
        target.role = target.role === 'cohost' ? 'speaker' : 'cohost';
      } else if (action === 'approve-speak') {
        target.listenOnly = false;
        target.requestedToSpeak = false;
        target.handRaised = false;
        if (target.role === 'listener') target.role = 'speaker';
      } else if (action === 'kick' || action === 'ban') {
        if (action === 'ban' && !room.bannedUserIds.includes(target.userId)) {
          room.bannedUserIds.push(target.userId);
        }
        room.participants = room.participants.filter((p) => p.userId !== target.userId);
        if (target.socketId) {
          io.to(target.socketId).emit('room:kicked', {
            roomId,
            banned: action === 'ban',
            reason: action === 'ban' ? 'Kamu dibanned dari room oleh Host.' : 'Kamu dikeluarkan dari room oleh Host.',
          });
        }
      }

      io.to(`voice:${roomId}`).emit('room:state', room);
      broadcastPublicRooms();
      cb?.({ ok: true });
    });

    // ===================== MULTIPLAYER GAMES =====================
    socket.on('game:list', ({ gameId }: { gameId?: GameId }, cb) => {
      cb?.({ sessions: gameEngine.listOpenSessions(gameId) });
    });

    socket.on('game:create', ({ gameId, player, sessionLength }, cb) => {
      if (!gameId || !player?.userId) return cb?.({ error: 'Data game tidak valid.' });
      const banMsg = getBanMessage(String(player.userId));
      if (banMsg) return cb?.({ error: banMsg });
      const len = sessionLength === 'short' || sessionLength === 'long' ? sessionLength : 'medium';
      const session = gameEngine.createSession(gameId, player, len);
      joinedGameSessionId = session.sessionId;
      currentUserId = player.userId;
      socket.data.userId = player.userId;
      socket.join(`game:${session.sessionId}`);
      cb?.({ session, secret: gameEngine.getSecretForPlayer(session.sessionId, player.userId) });
    });

    socket.on('game:join', ({ sessionIdOrCode, player }, cb) => {
      if (!sessionIdOrCode || !player?.userId) return cb?.({ error: 'Kode sesi diperlukan.' });
      const banMsg = getBanMessage(String(player.userId));
      if (banMsg) return cb?.({ error: banMsg });
      const res = gameEngine.joinSession(sessionIdOrCode, player);
      if (res.error || !res.session) return cb?.({ error: res.error });
      joinedGameSessionId = res.session.sessionId;
      currentUserId = player.userId;
      socket.data.userId = player.userId;
      socket.join(`game:${res.session.sessionId}`);
      io.to(`game:${res.session.sessionId}`).emit('game:state', res.session);
      cb?.({ session: res.session, secret: gameEngine.getSecretForPlayer(res.session.sessionId, player.userId) });
    });

    socket.on('game:start', ({ sessionId }, cb) => {
      if (!currentUserId) return cb?.({ error: 'Belum terautentikasi.' });
      const res = gameEngine.startSession(sessionId, currentUserId);
      if (res.error || !res.session) return cb?.({ error: res.error });
      io.to(`game:${sessionId}`).emit('game:state', res.session);
      // Deliver per-player secrets individually
      io.in(`game:${sessionId}`)
        .fetchSockets()
        .then((sockets) => {
          for (const s of sockets) {
            const uid = s.data.userId as string | undefined;
            if (uid) {
              s.emit('game:secret', gameEngine.getSecretForPlayer(sessionId, uid));
            }
          }
        });
      cb?.({ session: res.session, secret: gameEngine.getSecretForPlayer(sessionId, currentUserId) });
    });

    socket.on('game:identify', ({ userId }) => {
      if (userId) {
        socket.data.userId = userId;
        currentUserId = userId;
      }
    });

    socket.on('game:action', ({ sessionId, action }, cb) => {
      if (!currentUserId) return cb?.({ error: 'Belum teridentifikasi.' });
      const res = gameEngine.handleAction(sessionId, currentUserId, action);
      if (res.error || !res.session) return cb?.({ error: res.error });
      io.to(`game:${sessionId}`).emit('game:state', res.session);
      if (action?.type === 'next-round') {
        io.in(`game:${sessionId}`)
          .fetchSockets()
          .then((sockets) => {
            for (const s of sockets) {
              const uid = s.data.userId as string | undefined;
              if (uid) s.emit('game:secret', gameEngine.getSecretForPlayer(sessionId, uid));
            }
          });
      }
      cb?.({ session: res.session, feedback: res.feedback });
    });

    socket.on('game:leave', ({ sessionId }) => {
      if (!currentUserId || !sessionId) return;
      const res = gameEngine.leaveSession(sessionId, currentUserId);
      socket.leave(`game:${sessionId}`);
      if (joinedGameSessionId === sessionId) joinedGameSessionId = null;
      if (res.session) {
        io.to(`game:${sessionId}`).emit('game:state', res.session);
      }
    });

    socket.on('disconnect', () => {
      socketPresence.delete(socket.id);
      broadcastPresence();
      if (joinedRoomId && currentUserId) {
        handleLeaveVoiceRoom(joinedRoomId, currentUserId, socket.id);
      }
      if (joinedGameSessionId && currentUserId) {
        const res = gameEngine.leaveSession(joinedGameSessionId, currentUserId);
        if (res.session) io.to(`game:${joinedGameSessionId}`).emit('game:state', res.session);
      }
    });
  });

  function handleLeaveVoiceRoom(roomId: string, userId: string, socketId: string) {
    const room = rooms.get(roomId);
    if (!room) return;
    const participant = room.participants.find((p) => p.userId === userId);
    // Keep seeded community rooms populated with their NPC/seed hosts if they aren't real sockets
    if (!participant || (participant.socketId && participant.socketId !== socketId)) return;

    room.participants = room.participants.filter((p) => p.userId !== userId);

    // Room cleanup for user-created empty rooms
    const isSeedRoom = SEED_ROOMS.some((s) => s.id === roomId);
    if (room.participants.length === 0 && !isSeedRoom) {
      rooms.delete(roomId);
      roomMessages.delete(roomId);
      broadcastPublicRooms();
      return;
    }

    // Host migration when host leaves
    if (room.hostId === userId && room.participants.length > 0) {
      const nextHost =
        room.participants.find((p) => p.role === 'cohost') ?? room.participants[0];
      nextHost.role = 'host';
      room.hostId = nextHost.userId;
    }

    io.to(`voice:${roomId}`).emit('room:state', room);
    broadcastPublicRooms();
  }

  return { app, httpServer, io, gameEngine, rateLimiter, rooms, moderationStore };
}

// Start server when run directly
const isDirectRun = process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js');
if (isDirectRun) {
  const { httpServer } = createTemuServer();
  httpServer.listen(PORT, () => {
    console.log(`[TEMU Server] Running on http://localhost:${PORT}`);
    console.log(
      `[TEMU Voice] LiveKit SFU: ${
        isLiveKitConfigured() ? 'CONFIGURED' : 'SETUP REQUIRED (set LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET)'
      }`
    );
  });
}
