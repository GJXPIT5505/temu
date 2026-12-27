import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { AccessToken } from 'livekit-server-sdk';
import type {
  CommunityEvent,
  DirectMessage,
  FriendRequestItem,
  GameId,
  InterestTag,
  LiveKitTokenResponse,
  LivePresenceStats,
  OnlineUserSummary,
  RoomCapacity,
  RoomCategory,
  RoomMessage,
  RoomOrGameInvite,
  RoomParticipant,
  SafetyReport,
  SaweriaDonation,
  VoiceRoom,
} from '../shared/types.ts';
import { RateLimiter } from './rateLimiter.ts';
import { AuthoritativeGameEngine } from './gameEngine.ts';
import { PhotoboothRoomEngine } from './photoboothEngine.ts';
import { ModerationStore } from './moderationStore.ts';

const PORT = Number(process.env.PORT ?? 3001);
const ALLOWED_ORIGINS = (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const CORS_ORIGINS = Array.from(
  new Set([
    ...ALLOWED_ORIGINS,
    'https://temukuy.my.id',
    'https://www.temukuy.my.id',
    'https://temu-dy6.pages.dev',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ])
);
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

function hashPasswordNode(password: string, existingSaltHex?: string): string {
  const salt = existingSaltHex ? Buffer.from(existingSaltHex, 'hex') : crypto.randomBytes(16);
  const derived = crypto.pbkdf2Sync(password, salt, 100_000, 32, 'sha256');
  return `${salt.toString('hex')}:${derived.toString('hex')}`;
}

function verifyPasswordNode(password: string, stored: string): boolean {
  const [saltHex] = stored.split(':');
  if (!saltHex) return false;
  const candidate = hashPasswordNode(password, saltHex);
  const a = Buffer.from(candidate);
  const b = Buffer.from(stored);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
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
    // High-concurrency tuning: allow 1MB for compressed Photobooth shots while avoiding per-message zlib CPU overhead
    maxHttpBufferSize: 1024 * 1024,
    perMessageDeflate: false,
    pingInterval: 25_000,
    pingTimeout: 20_000,
  });

  const rateLimiter = new RateLimiter();
  const gameEngine = new AuthoritativeGameEngine();
  const photoboothEngine = new PhotoboothRoomEngine();
  const moderationStore = new ModerationStore(options?.moderationFilePath);

  // Periodic garbage collection to keep RAM flat under heavy concurrent traffic
  const gcInterval = setInterval(() => {
    rateLimiter.prune(5 * 60_000);
    gameEngine.pruneIdleSessions(45 * 60_000);
    photoboothEngine.pruneExpired();
  }, 60_000);
  gcInterval.unref();

  // In-memory Voice Rooms, Real Users Directory & Social Graph (zero dummy NPCs)
  const rooms = new Map<string, VoiceRoom>();
  const roomMessages = new Map<string, RoomMessage[]>();
  const pendingLeaveTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const socketPresence = new Map<
    string,
    { inRoom: boolean; playing: boolean; gameId: GameId | null; userId: string | null }
  >();
  const userDirectory = new Map<
    string,
    {
      id: string;
      username: string;
      displayName: string;
      city: string;
      bio: string;
      avatarSeed: string;
      avatarColor: string;
      interests: InterestTag[];
      visibility: 'public' | 'friends' | 'private';
      stats: { gamesPlayed: number; gamesWon: number; roomsHosted: number; voiceMinutes: number };
      updatedAt: number;
    }
  >();
  const accountsStore = new Map<string, { username: string; userId: string; passwordHash: string; createdAt: number }>();
  const friendships = new Map<string, Set<string>>();
  const friendRequestsStore = new Map<
    string,
    { id: string; fromUserId: string; toUserId: string; status: 'pending' | 'accepted' | 'rejected'; createdAt: number }
  >();
  const directMessagesStore: DirectMessage[] = [];
  const donationsStore: SaweriaDonation[] = [];
  const eventsStore: CommunityEvent[] = [];

  function upsertUserProfile(raw: Record<string, unknown>) {
    const id = String(raw.id ?? raw.userId ?? '').trim();
    if (!id) return null;
    const prev = userDirectory.get(id);
    const rawStats = raw.stats && typeof raw.stats === 'object' ? (raw.stats as Record<string, number>) : null;
    const entry = {
      id,
      username: String(raw.username ?? prev?.username ?? 'teman_temu').trim().slice(0, 32),
      displayName: String(raw.displayName ?? prev?.displayName ?? 'Teman TEMU').trim().slice(0, 60),
      city: String(raw.city ?? prev?.city ?? 'Indonesia').trim().slice(0, 60),
      bio: String(raw.bio ?? prev?.bio ?? '').trim().slice(0, 220),
      avatarSeed: String(raw.avatarSeed ?? prev?.avatarSeed ?? id).slice(0, 120),
      avatarColor: String(raw.avatarColor ?? prev?.avatarColor ?? '#C96B45').slice(0, 24),
      interests: Array.isArray(raw.interests)
        ? (raw.interests.slice(0, 6) as InterestTag[])
        : prev?.interests ?? (['Random Talk'] as InterestTag[]),
      visibility:
        raw.visibility === 'friends' || raw.visibility === 'private'
          ? (raw.visibility as 'friends' | 'private')
          : prev?.visibility ?? 'public',
      stats: {
        gamesPlayed: Number(rawStats?.gamesPlayed ?? prev?.stats.gamesPlayed ?? 0),
        gamesWon: Number(rawStats?.gamesWon ?? prev?.stats.gamesWon ?? 0),
        roomsHosted: Number(rawStats?.roomsHosted ?? prev?.stats.roomsHosted ?? 0),
        voiceMinutes: Number(rawStats?.voiceMinutes ?? prev?.stats.voiceMinutes ?? 0),
      },
      updatedAt: Date.now(),
    };
    userDirectory.set(id, entry);
    return { ...entry, online: true, ageVerified13Plus: true, roomHistory: [] };
  }

  function getOnlineUserMap(): Map<string, { activity: 'online' | 'in-room' | 'playing'; activeGameId: GameId | null }> {
    const map = new Map<string, { activity: 'online' | 'in-room' | 'playing'; activeGameId: GameId | null }>();
    for (const p of socketPresence.values()) {
      if (!p.userId) continue;
      const activity = p.playing ? 'playing' : p.inRoom ? 'in-room' : 'online';
      const existing = map.get(p.userId);
      if (!existing || activity === 'playing' || (activity === 'in-room' && existing.activity === 'online')) {
        map.set(p.userId, { activity, activeGameId: p.gameId });
      }
    }
    return map;
  }

  function getOnlineUserSummaries(): OnlineUserSummary[] {
    const onlineMap = getOnlineUserMap();
    const list: OnlineUserSummary[] = [];
    for (const [uid, info] of onlineMap.entries()) {
      const prof = userDirectory.get(uid);
      if (!prof || prof.visibility === 'private') continue;
      list.push({
        id: prof.id,
        username: prof.username,
        displayName: prof.displayName,
        city: prof.city,
        bio: prof.bio,
        avatarSeed: prof.avatarSeed,
        avatarColor: prof.avatarColor,
        interests: prof.interests,
        online: true,
        activity: info.activity,
        activeGameId: info.activeGameId,
      });
      if (list.length >= 200) break;
    }
    return list;
  }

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
      onlineUsers: getOnlineUserSummaries(),
    };
  }

  function broadcastPresence() {
    io.emit('presence:stats', getPresenceStats());
  }

  function emitToUser(userId: string, event: string, data: unknown) {
    io.fetchSockets()
      .then((sockets) => {
        for (const s of sockets) {
          if (s.data.userId === userId) s.emit(event, data);
        }
      })
      .catch(() => {});
  }

  function buildSocialPayload(userId: string) {
    const friendIds = Array.from(friendships.get(userId) ?? []);
    const incomingRequests: FriendRequestItem[] = [];
    const sentRequestUserIds: string[] = [];
    for (const req of friendRequestsStore.values()) {
      if (req.toUserId === userId && req.status === 'pending') {
        const sender = userDirectory.get(req.fromUserId);
        if (sender) {
          incomingRequests.push({
            id: req.id,
            fromUser: {
              id: sender.id,
              username: sender.username,
              displayName: sender.displayName,
              city: sender.city,
              avatarSeed: sender.avatarSeed,
              avatarColor: sender.avatarColor,
              interests: sender.interests,
            },
            toUserId: req.toUserId,
            status: req.status,
            createdAt: req.createdAt,
          });
        }
      }
      if (req.fromUserId === userId && req.status === 'pending') {
        sentRequestUserIds.push(req.toUserId);
      }
    }
    const directMessages = directMessagesStore.filter(
      (m) => m.fromUserId === userId || m.toUserId === userId
    );
    return { friendIds, friendRequests: incomingRequests, sentRequestUserIds, directMessages };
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

  // ===================== CROSS-DEVICE ACCOUNT AUTH (NO GOOGLE NEEDED) =====================
  app.post('/api/auth/register', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawUsername = String(body.username ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '');
    const password = String(body.password ?? '');
    const displayName = String(body.displayName ?? '').trim().slice(0, 60);
    if (rawUsername.length < 3 || rawUsername.length > 24) {
      return res.status(400).json({ error: 'Username harus 3–24 karakter (huruf, angka, atau garis bawah _).' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Kata sandi minimal 6 karakter agar akunmu aman.' });
    }
    if (displayName.length < 2) {
      return res.status(400).json({ error: 'Nama panggilan minimal 2 karakter.' });
    }
    if (accountsStore.has(rawUsername)) {
      return res.status(409).json({
        error: `Username @${rawUsername} sudah terdaftar. Silakan masuk di tab Masuk atau pilih username lain.`,
      });
    }
    const userId = `u-${crypto.randomUUID().slice(0, 12)}`;
    accountsStore.set(rawUsername, {
      username: rawUsername,
      userId,
      passwordHash: hashPasswordNode(password),
      createdAt: Date.now(),
    });
    const city = String(body.city ?? 'Jakarta').trim().slice(0, 60) || 'Jakarta';
    const user = upsertUserProfile({
      id: userId,
      username: rawUsername,
      displayName,
      city,
      bio: `Halo dari ${city}! Yuk ngobrol & mabar santuy di TEMU.`,
      avatarSeed: String(body.avatarSeed ?? rawUsername),
      avatarColor: String(body.avatarColor ?? '#C96B45'),
      interests: Array.isArray(body.interests) && body.interests.length > 0 ? body.interests : ['Gaming', 'Random Talk'],
      visibility: 'public',
    });
    broadcastPresence();
    res.status(201).json({ user });
  });

  app.post('/api/auth/login', (req, res) => {
    const rawUsername = String(req.body?.username ?? '')
      .trim()
      .toLowerCase()
      .replace(/^@/, '')
      .replace(/[^a-z0-9_]/g, '');
    const password = String(req.body?.password ?? '');
    if (!rawUsername || !password) return res.status(400).json({ error: 'Masukkan username dan kata sandi.' });
    const acc = accountsStore.get(rawUsername);
    if (!acc || !verifyPasswordNode(password, acc.passwordHash)) {
      return res.status(401).json({ error: 'Username belum terdaftar atau kata sandi salah.' });
    }
    const prof = userDirectory.get(acc.userId);
    if (!prof) return res.status(404).json({ error: 'Profil akun tidak ditemukan.' });
    res.json({ user: { ...prof, online: true, ageVerified13Plus: true, roomHistory: [] } });
  });

  // ===================== REAL USERS, ONLINE & FRIENDS REST API =====================
  app.post('/api/users/upsert', (req, res) => {
    const saved = upsertUserProfile((req.body ?? {}) as Record<string, unknown>);
    if (!saved) return res.status(400).json({ error: 'User ID diperlukan.' });
    broadcastPresence();
    res.json({ user: saved });
  });

  app.get('/api/users/:id', (req, res) => {
    const prof = userDirectory.get(String(req.params.id ?? '').trim());
    if (!prof) return res.json({ user: null });
    res.json({ user: { ...prof, online: true, ageVerified13Plus: true, roomHistory: [] } });
  });

  app.get('/api/users', (req, res) => {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    const city = String(req.query.city ?? '').trim();
    const interest = String(req.query.interest ?? '').trim();
    const onlineOnly = req.query.onlineOnly === 'true';
    const onlineMap = getOnlineUserMap();

    const users: OnlineUserSummary[] = [];
    for (const prof of userDirectory.values()) {
      if (prof.visibility === 'private') continue;
      const onInfo = onlineMap.get(prof.id);
      if (onlineOnly && !onInfo) continue;
      if (city && city !== 'Semua' && prof.city !== city) continue;
      if (interest && interest !== 'Semua' && !prof.interests.includes(interest as InterestTag)) continue;
      if (q) {
        const hay = `${prof.displayName} ${prof.username} ${prof.city} ${prof.bio}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      users.push({
        id: prof.id,
        username: prof.username,
        displayName: prof.displayName,
        city: prof.city,
        bio: prof.bio,
        avatarSeed: prof.avatarSeed,
        avatarColor: prof.avatarColor,
        interests: prof.interests,
        online: Boolean(onInfo),
        activity: onInfo?.activity,
        activeGameId: onInfo?.activeGameId ?? null,
      });
    }
    users.sort((a, b) => Number(b.online) - Number(a.online) || a.displayName.localeCompare(b.displayName));
    res.json({ users: users.slice(0, 200) });
  });

  app.get('/api/social/:userId', (req, res) => {
    const userId = String(req.params.userId ?? '').trim();
    if (!userId) return res.status(400).json({ error: 'userId diperlukan.' });
    res.json(buildSocialPayload(userId));
  });

  app.post('/api/social/friend-request', (req, res) => {
    const { fromUserId, toUserId } = req.body ?? {};
    const from = String(fromUserId ?? '').trim();
    const to = String(toUserId ?? '').trim();
    if (!from || !to || from === to) return res.status(400).json({ error: 'Data permintaan teman tidak valid.' });

    if (friendships.get(from)?.has(to)) {
      return res.json({ status: 'already-friends', ...buildSocialPayload(from) });
    }

    // If reverse pending request exists, auto-accept both sides!
    const reverse = Array.from(friendRequestsStore.values()).find(
      (r) => r.fromUserId === to && r.toUserId === from && r.status === 'pending'
    );
    if (reverse) {
      reverse.status = 'accepted';
      if (!friendships.has(from)) friendships.set(from, new Set());
      if (!friendships.has(to)) friendships.set(to, new Set());
      friendships.get(from)!.add(to);
      friendships.get(to)!.add(from);
      emitToUser(to, 'social:update', buildSocialPayload(to));
      return res.json({ status: 'accepted', ...buildSocialPayload(from) });
    }

    const existing = Array.from(friendRequestsStore.values()).find(
      (r) => r.fromUserId === from && r.toUserId === to && r.status === 'pending'
    );
    if (!existing) {
      const id = `fr-${crypto.randomUUID().slice(0, 8)}`;
      friendRequestsStore.set(id, { id, fromUserId: from, toUserId: to, status: 'pending', createdAt: Date.now() });
    }
    emitToUser(to, 'social:update', buildSocialPayload(to));
    res.status(201).json({ status: 'pending', ...buildSocialPayload(from) });
  });

  app.post('/api/social/friend-respond', (req, res) => {
    const { requestId, userId, action } = req.body ?? {};
    const r = friendRequestsStore.get(String(requestId ?? ''));
    if (!r || r.toUserId !== String(userId ?? '')) {
      return res.status(404).json({ error: 'Permintaan pertemanan tidak ditemukan.' });
    }
    if (action === 'accept') {
      r.status = 'accepted';
      if (!friendships.has(r.fromUserId)) friendships.set(r.fromUserId, new Set());
      if (!friendships.has(r.toUserId)) friendships.set(r.toUserId, new Set());
      friendships.get(r.fromUserId)!.add(r.toUserId);
      friendships.get(r.toUserId)!.add(r.fromUserId);
    } else {
      r.status = 'rejected';
    }
    emitToUser(r.fromUserId, 'social:update', buildSocialPayload(r.fromUserId));
    res.json(buildSocialPayload(r.toUserId));
  });

  app.post('/api/social/friend-remove', (req, res) => {
    const { userId, friendId } = req.body ?? {};
    const u = String(userId ?? '').trim();
    const f = String(friendId ?? '').trim();
    if (!u || !f) return res.status(400).json({ error: 'Data tidak valid.' });
    friendships.get(u)?.delete(f);
    friendships.get(f)?.delete(u);
    emitToUser(f, 'social:update', buildSocialPayload(f));
    res.json(buildSocialPayload(u));
  });

  app.post('/api/social/dm', (req, res) => {
    const { fromUserId, toUserId, text, roomInvite, gameInvite } = req.body ?? {};
    const from = String(fromUserId ?? '').trim();
    const to = String(toUserId ?? '').trim();
    const trimmed = String(text ?? '').trim().slice(0, 600);
    if (!from || !to || (!trimmed && !roomInvite && !gameInvite)) {
      return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
    }
    const msg: DirectMessage = {
      id: `dm-${crypto.randomUUID().slice(0, 8)}`,
      fromUserId: from,
      toUserId: to,
      text: trimmed || (roomInvite ? `Yuk gabung Voice Room ${roomInvite.roomName}!` : `Yuk mabar ${gameInvite?.gameTitle}!`),
      roomInvite,
      gameInvite,
      createdAt: Date.now(),
    };
    directMessagesStore.push(msg);
    if (directMessagesStore.length > 2000) directMessagesStore.shift();
    emitToUser(to, 'social:dm', msg);
    emitToUser(from, 'social:dm', msg);
    res.status(201).json({ message: msg });
  });

  app.post('/api/social/invite', (req, res) => {
    const { fromUserId, toUserId, kind, code, name, roomId, gameId } = req.body ?? {};
    const from = String(fromUserId ?? '').trim();
    const to = String(toUserId ?? '').trim();
    if (!from || !to || !code) return res.status(400).json({ error: 'Data undangan tidak lengkap.' });
    const sender = userDirectory.get(from);
    const invite: RoomOrGameInvite = {
      id: `inv-${crypto.randomUUID().slice(0, 8)}`,
      kind: kind === 'game' ? 'game' : 'voice',
      fromUserId: from,
      fromDisplayName: sender?.displayName ?? 'Teman TEMU',
      fromAvatarSeed: sender?.avatarSeed ?? from,
      fromAvatarColor: sender?.avatarColor ?? '#C96B45',
      toUserId: to,
      roomId: roomId ? String(roomId) : undefined,
      gameId: gameId ? (String(gameId) as GameId) : undefined,
      code: String(code).trim().toUpperCase(),
      name: String(name ?? 'Room TEMU').slice(0, 100),
      createdAt: Date.now(),
    };
    const dm: DirectMessage = {
      id: `dm-${crypto.randomUUID().slice(0, 8)}`,
      fromUserId: from,
      toUserId: to,
      text:
        invite.kind === 'game'
          ? `🎮 Yuk main bareng ${invite.name}! Klik untuk langsung gabung.`
          : `🎙️ Yuk ngobrol di Voice Room "${invite.name}"! Klik untuk langsung masuk.`,
      roomInvite:
        invite.kind === 'voice' && invite.roomId
          ? { roomId: invite.roomId, roomCode: invite.code, roomName: invite.name }
          : undefined,
      gameInvite:
        invite.kind === 'game' && invite.gameId
          ? { gameId: invite.gameId, sessionCode: invite.code, gameTitle: invite.name }
          : undefined,
      createdAt: Date.now(),
    };
    directMessagesStore.push(dm);
    emitToUser(to, 'social:invite', invite);
    emitToUser(to, 'social:dm', dm);
    emitToUser(from, 'social:dm', dm);
    res.status(201).json({ invite, message: dm });
  });

  // ===================== REAL-TIME COMMUNITY EVENTS =====================
  app.get('/api/events', (_req, res) => {
    res.json({ events: eventsStore });
  });

  app.post('/api/events', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = String(body.title ?? '').trim().slice(0, 90);
    const schedule = String(body.schedule ?? '').trim().slice(0, 60);
    const host = String(body.host ?? 'Komunitas TEMU').trim().slice(0, 60);
    const hostId = String(body.hostId ?? '').trim();
    if (title.length < 3 || !schedule || !hostId) {
      return res.status(400).json({ error: 'Judul (min 3 karakter), jadwal, dan host diperlukan.' });
    }
    const ev: CommunityEvent = {
      id: `evt-${crypto.randomUUID().slice(0, 8)}`,
      title,
      schedule,
      host,
      hostId,
      category: (body.category as RoomCategory) || 'Komunitas Lokal',
      gameId: body.gameId ? (String(body.gameId) as GameId) : null,
      tag: String(body.tag ?? 'Komunitas').trim().slice(0, 24) || 'Komunitas',
      participantIds: [hostId],
      createdAt: Date.now(),
    };
    eventsStore.unshift(ev);
    io.emit('events:snapshot', eventsStore);
    res.status(201).json({ event: ev });
  });

  app.post('/api/events/:id/join', (req, res) => {
    const uid = String(req.body?.userId ?? '').trim();
    const ev = eventsStore.find((e) => e.id === req.params.id);
    if (!uid) return res.status(400).json({ error: 'userId diperlukan.' });
    if (!ev) return res.status(404).json({ error: 'Event tidak ditemukan.' });
    ev.participantIds = ev.participantIds.includes(uid)
      ? ev.participantIds.filter((x) => x !== uid)
      : [...ev.participantIds, uid];
    io.emit('events:snapshot', eventsStore);
    res.json({ event: ev });
  });

  app.delete('/api/events/:id', (req, res) => {
    const idx = eventsStore.findIndex((e) => e.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: 'Event tidak ditemukan.' });
    const uid = String(req.query.userId ?? '').trim();
    if (!isValidAdminKey(req.header('x-admin-key')) && eventsStore[idx].hostId !== uid) {
      return res.status(403).json({ error: 'Hanya pembuat event yang dapat menghapus event ini.' });
    }
    eventsStore.splice(idx, 1);
    io.emit('events:snapshot', eventsStore);
    res.json({ ok: true });
  });

  // ===================== SAWERIA WEBHOOK & SUPPORTERS =====================
  app.get('/api/saweria/recent', (_req, res) => {
    res.json({ donations: donationsStore.slice(0, 20) });
  });

  app.post('/api/saweria/webhook', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const amount = Math.max(0, Math.round(Number(body.amount_raw ?? body.amount ?? 0)));
    const donatorName = String(body.donator_name ?? body.donatorName ?? 'Anonim').trim().slice(0, 60) || 'Anonim';
    const message = String(body.message ?? '').trim().slice(0, 240);
    if (amount <= 0) return res.status(400).json({ error: 'Nominal donasi tidak valid.' });
    const donation: SaweriaDonation = {
      id: String(body.id ?? `saw-${crypto.randomUUID().slice(0, 8)}`).slice(0, 64),
      donatorName,
      amount,
      message,
      createdAt: Date.now(),
    };
    donationsStore.unshift(donation);
    if (donationsStore.length > 50) donationsStore.pop();
    io.emit('saweria:donation', donation);
    res.json({ ok: true, donation });
  });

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
    let joinedPhotoboothRoomId: string | null = null;
    let lastSelfStateAt = 0;

    socketPresence.set(socket.id, { inRoom: false, playing: false, gameId: null, userId: null });
    broadcastPresence();

    socket.on('presence:activity', ({ activity, gameId }: { activity?: string; gameId?: string | null }) => {
      const entry = socketPresence.get(socket.id);
      if (!entry) return;
      const nextPlaying = activity === 'playing' && Boolean(gameId);
      const nextGameId = nextPlaying ? (gameId as GameId) : null;
      if (entry.playing !== nextPlaying || entry.gameId !== nextGameId) {
        entry.playing = nextPlaying;
        entry.gameId = nextGameId;
        broadcastPresence();
      }
    });

    socket.on('room:invite-game', ({ roomId, gameId, gameTitle, code }, cb) => {
      if (!currentUserId || !roomId || !code) return cb?.({ error: 'Data tidak lengkap.' });
      const room = rooms.get(String(roomId));
      if (!room) return cb?.({ error: 'Room tidak ditemukan.' });
      const sender = room.participants.find((p) => p.userId === currentUserId);
      const msg: RoomMessage = {
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        roomId: room.id,
        userId: currentUserId,
        username: sender?.username ?? 'host',
        displayName: sender?.displayName ?? 'Teman TEMU',
        text: `🎮 Mengajak main ${gameTitle || gameId}! Kode Game: ${code}`,
        createdAt: Date.now(),
        type: 'system',
      };
      const list = roomMessages.get(room.id) ?? [];
      list.push(msg);
      roomMessages.set(room.id, list);
      io.to(`voice:${room.id}`).emit('room:message', msg);
      io.to(`voice:${room.id}`).emit('room:game-invite', {
        id: `rinv-${crypto.randomUUID().slice(0, 8)}`,
        kind: 'game',
        fromUserId: currentUserId,
        fromDisplayName: sender?.displayName ?? 'Teman TEMU',
        fromAvatarSeed: sender?.avatarSeed ?? currentUserId,
        fromAvatarColor: sender?.avatarColor ?? '#C96B45',
        toUserId: 'room',
        roomId: room.id,
        gameId,
        code,
        name: gameTitle || gameId,
        createdAt: Date.now(),
      });
      cb?.({ ok: true });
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

      const pendingKey = `${room.id}:${user.userId}`;
      const pendingTimer = pendingLeaveTimers.get(pendingKey);
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        pendingLeaveTimers.delete(pendingKey);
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
      const key = `${joinedRoomId}:${currentUserId}`;
      const pendingTimer = pendingLeaveTimers.get(key);
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        pendingLeaveTimers.delete(key);
      }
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

    socket.on('game:identify', ({ userId, profile }) => {
      if (userId) {
        socket.data.userId = userId;
        currentUserId = userId;
        const pEntry = socketPresence.get(socket.id);
        if (pEntry) pEntry.userId = userId;
        if (profile && typeof profile === 'object') {
          upsertUserProfile({ id: userId, ...profile });
        }
        broadcastPresence();
      }
    });

    socket.on('game:action', ({ sessionId, action }, cb) => {
      if (!currentUserId) return cb?.({ error: 'Belum teridentifikasi.' });
      const res = gameEngine.handleAction(sessionId, currentUserId, action);
      if (res.error || !res.session) return cb?.({ error: res.error });
      io.to(`game:${sessionId}`).emit('game:state', res.session);
      if (action?.type === 'next-round' || res.secretsUpdated) {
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

    // ===================== TEMUKUY PHOTOBOOTH REALTIME ROOMS =====================
    socket.on('pb:create', ({ user, mode, templateId, layoutId, captureCount }, cb) => {
      if (!user?.userId) return cb?.({ error: 'Data pengguna diperlukan.' });
      const banMsg = getBanMessage(String(user.userId));
      if (banMsg) return cb?.({ error: banMsg });
      const res = photoboothEngine.createRoom(user, { mode, templateId, layoutId, captureCount });
      if (res.error || !res.room) return cb?.({ error: res.error });
      currentUserId = user.userId;
      socket.data.userId = user.userId;
      joinedPhotoboothRoomId = res.room.id;
      socket.join(`pb:${res.room.id}`);
      cb?.({ room: res.room });
    });

    socket.on('pb:join', ({ roomCode, roomId, user }, cb) => {
      const codeOrId = String(roomCode ?? roomId ?? '');
      if (!codeOrId || !user?.userId) return cb?.({ error: 'Kode room Photobooth diperlukan.' });
      const banMsg = getBanMessage(String(user.userId));
      if (banMsg) return cb?.({ error: banMsg });
      const res = photoboothEngine.joinRoom(codeOrId, user);
      if (res.error || !res.room) return cb?.({ error: res.error });
      currentUserId = user.userId;
      socket.data.userId = user.userId;
      joinedPhotoboothRoomId = res.room.id;
      socket.join(`pb:${res.room.id}`);
      io.to(`pb:${res.room.id}`).emit('pb:state', res.room);
      cb?.({ room: res.room });
    });

    socket.on('pb:camera-status', ({ roomId, status }, cb) => {
      const rid = String(roomId ?? joinedPhotoboothRoomId ?? '');
      if (!rid || !currentUserId) return cb?.({ error: 'Sesi room tidak aktif.' });
      const res = photoboothEngine.setCameraStatus(rid, currentUserId, status);
      if (res.error || !res.room) return cb?.({ error: res.error });
      io.to(`pb:${rid}`).emit('pb:state', res.room);
      cb?.({ room: res.room });
    });

    socket.on('pb:preview', ({ roomId, dataUrl }) => {
      const rid = String(roomId ?? joinedPhotoboothRoomId ?? '');
      if (!rid || !currentUserId) return;
      const res = photoboothEngine.updatePreviewFrame(rid, currentUserId, String(dataUrl ?? ''));
      if (res.previewUrl) {
        socket.to(`pb:${rid}`).emit('pb:preview', { userId: currentUserId, dataUrl: res.previewUrl });
      }
    });

    socket.on('pb:update-config', ({ roomId, templateId, layoutId, captureCount }, cb) => {
      const rid = String(roomId ?? joinedPhotoboothRoomId ?? '');
      if (!rid || !currentUserId) return cb?.({ error: 'Sesi room tidak aktif.' });
      const res = photoboothEngine.updateConfig(rid, currentUserId, { templateId, layoutId, captureCount });
      if (res.error || !res.room) return cb?.({ error: res.error });
      io.to(`pb:${rid}`).emit('pb:state', res.room);
      cb?.({ room: res.room });
    });

    socket.on('pb:start-countdown', ({ roomId, shotIndex, countdownSec }, cb) => {
      const rid = String(roomId ?? joinedPhotoboothRoomId ?? '');
      if (!rid || !currentUserId) return cb?.({ error: 'Sesi room tidak aktif.' });
      const res = photoboothEngine.startSynchronizedCountdown(rid, currentUserId, shotIndex, countdownSec);
      if (res.error || !res.room) return cb?.({ error: res.error });
      io.to(`pb:${rid}`).emit('pb:state', res.room);
      cb?.({ room: res.room });
    });

    socket.on('pb:submit-shot', ({ roomId, shotIndex, dataUrl }, cb) => {
      const rid = String(roomId ?? joinedPhotoboothRoomId ?? '');
      if (!rid || !currentUserId) return cb?.({ error: 'Sesi room tidak aktif.' });
      const res = photoboothEngine.submitShot(rid, currentUserId, Number(shotIndex ?? 0), String(dataUrl ?? ''));
      if (res.error || !res.room) return cb?.({ error: res.error });
      io.to(`pb:${rid}`).emit('pb:state', res.room);
      cb?.({ room: res.room });
    });

    socket.on('pb:proceed-editor', ({ roomId }, cb) => {
      const rid = String(roomId ?? joinedPhotoboothRoomId ?? '');
      if (!rid || !currentUserId) return cb?.({ error: 'Sesi room tidak aktif.' });
      const res = photoboothEngine.proceedToEditor(rid, currentUserId);
      if (res.error || !res.room) return cb?.({ error: res.error });
      io.to(`pb:${rid}`).emit('pb:state', res.room);
      cb?.({ room: res.room });
    });

    socket.on('pb:restart-capture', ({ roomId }, cb) => {
      const rid = String(roomId ?? joinedPhotoboothRoomId ?? '');
      if (!rid || !currentUserId) return cb?.({ error: 'Sesi room tidak aktif.' });
      const res = photoboothEngine.restartCapture(rid, currentUserId);
      if (res.error || !res.room) return cb?.({ error: res.error });
      io.to(`pb:${rid}`).emit('pb:state', res.room);
      cb?.({ room: res.room });
    });

    socket.on('pb:sync-editor', ({ roomId, editorState }, cb) => {
      const rid = String(roomId ?? joinedPhotoboothRoomId ?? '');
      if (!rid || !currentUserId) return cb?.({ error: 'Sesi room tidak aktif.' });
      const res = photoboothEngine.syncEditorState(rid, currentUserId, editorState ?? {});
      if (res.error || !res.room) return cb?.({ error: res.error });
      io.to(`pb:${rid}`).emit('pb:state', res.room);
      cb?.({ room: res.room });
    });

    socket.on('pb:leave', ({ roomId }, cb) => {
      const rid = String(roomId ?? joinedPhotoboothRoomId ?? '');
      if (rid && currentUserId) {
        const res = photoboothEngine.leaveRoom(rid, currentUserId);
        socket.leave(`pb:${rid}`);
        if (joinedPhotoboothRoomId === rid) joinedPhotoboothRoomId = null;
        if (res.room) io.to(`pb:${rid}`).emit('pb:state', res.room);
      }
      cb?.({ ok: true });
    });

    socket.on('pb:close', ({ roomId }, cb) => {
      const rid = String(roomId ?? joinedPhotoboothRoomId ?? '');
      if (!rid || !currentUserId) return cb?.({ error: 'Sesi room tidak aktif.' });
      const res = photoboothEngine.closeRoom(rid, currentUserId);
      if (!res.ok) return cb?.({ error: res.error });
      io.to(`pb:${rid}`).emit('pb:closed', { roomId: rid, reason: 'Room Photobooth ditutup oleh Host.' });
      joinedPhotoboothRoomId = null;
      cb?.({ ok: true });
    });

    socket.on('disconnect', () => {
      socketPresence.delete(socket.id);
      broadcastPresence();
      if (joinedRoomId && currentUserId) {
        const rid = joinedRoomId;
        const uid = currentUserId;
        const sid = socket.id;
        const key = `${rid}:${uid}`;
        const prevTimer = pendingLeaveTimers.get(key);
        if (prevTimer) clearTimeout(prevTimer);
        // 12s grace period so browser refresh keeps user in their Voice Room
        const timer = setTimeout(() => {
          pendingLeaveTimers.delete(key);
          handleLeaveVoiceRoom(rid, uid, sid);
        }, 12_000);
        pendingLeaveTimers.set(key, timer);
      }
      if (joinedGameSessionId && currentUserId) {
        const updated = gameEngine.disconnectPlayer(joinedGameSessionId, currentUserId);
        if (updated) io.to(`game:${joinedGameSessionId}`).emit('game:state', updated);
      }
      if (joinedPhotoboothRoomId && currentUserId) {
        const updatedPb = photoboothEngine.disconnectParticipant(joinedPhotoboothRoomId, currentUserId);
        if (updatedPb) io.to(`pb:${joinedPhotoboothRoomId}`).emit('pb:state', updatedPb);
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

    // Clean up empty rooms
    if (room.participants.length === 0) {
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

  return { app, httpServer, io, gameEngine, photoboothEngine, rateLimiter, rooms, moderationStore };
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
