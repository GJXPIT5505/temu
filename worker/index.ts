import { DurableObject } from 'cloudflare:workers';
import { SEED_ROOMS } from '../shared/seedData.ts';
import type {
  BannedAccount,
  FlaggedAccountSummary,
  GameId,
  LiveKitTokenResponse,
  LivePresenceStats,
  ReportStatus,
  RoomCapacity,
  RoomCategory,
  RoomMessage,
  RoomParticipant,
  SafetyReport,
  VoiceRoom,
} from '../shared/types.ts';
import { AuthoritativeGameEngine } from '../server/gameEngine.ts';
import { RateLimiter } from '../server/rateLimiter.ts';

export interface Env {
  TEMU_HUB: DurableObjectNamespace<TemuHub>;
  CLIENT_ORIGIN?: string;
  LIVEKIT_URL?: string;
  LIVEKIT_API_KEY?: string;
  LIVEKIT_API_SECRET?: string;
  ADMIN_KEY?: string;
}

// ===================== CRYPTO & LIVEKIT JWT HELPERS =====================
function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlEncodeJson(obj: unknown): string {
  return base64UrlEncode(new TextEncoder().encode(JSON.stringify(obj)));
}

async function signLiveKitJwt(params: {
  apiKey: string;
  apiSecret: string;
  identity: string;
  name: string;
  room: string;
  canPublish: boolean;
}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    iss: params.apiKey,
    sub: params.identity,
    name: params.name,
    nbf: now - 5,
    exp: now + 7200, // 2h TTL
    jti: crypto.randomUUID(),
    video: {
      room: params.room,
      roomJoin: true,
      canPublish: params.canPublish,
      canSubscribe: true,
      canPublishData: true,
    },
  };

  const signingInput = `${base64UrlEncodeJson(header)}.${base64UrlEncodeJson(payload)}`;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(params.apiSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${base64UrlEncode(new Uint8Array(sig))}`;
}

async function timingSafeSecretEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const ba = new Uint8Array(ha);
  const bb = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < ba.length; i++) diff |= ba[i] ^ bb[i];
  return diff === 0;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[bytes[i] % chars.length];
  return code;
}

function corsHeadersFor(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin') || '';
  const allowed = (env.CLIENT_ORIGIN || 'https://temu-dy6.pages.dev,http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowOrigin =
    allowed.includes(origin) || origin.endsWith('.temu-dy6.pages.dev') || origin.startsWith('http://localhost:')
      ? origin
      : allowed[0] || '*';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-admin-key',
    'Access-Control-Allow-Credentials': 'true',
    Vary: 'Origin',
  };
}

function jsonResponse(data: unknown, status: number, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors },
  });
}

// ===================== DURABLE OBJECT: TEMU REALTIME HUB =====================
// ponytail: single coordination hub DO for MVP traffic; shard per-room / per-game DOs when concurrent rooms scale past ~500.
interface ClientSession {
  ws: WebSocket;
  socketId: string;
  userId: string | null;
  lobbySubscribed: boolean;
  joinedRoomId: string | null;
  joinedGameSessionId: string | null;
  activeGameId: string | null;
  lastSelfStateAt: number;
}

export class TemuHub extends DurableObject<Env> {
  private rooms = new Map<string, VoiceRoom>();
  private roomMessages = new Map<string, RoomMessage[]>();
  private clients = new Map<WebSocket, ClientSession>();
  private rateLimiter = new RateLimiter();
  private gameEngine = new AuthoritativeGameEngine();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS reports (
          id TEXT PRIMARY KEY,
          reporter_id TEXT NOT NULL,
          reporter_name TEXT NOT NULL,
          target_user_id TEXT NOT NULL,
          target_display_name TEXT NOT NULL,
          room_id TEXT,
          reason TEXT NOT NULL,
          details TEXT NOT NULL,
          status TEXT NOT NULL,
          admin_note TEXT NOT NULL,
          action_taken TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS banned_accounts (
          user_id TEXT PRIMARY KEY,
          display_name TEXT NOT NULL,
          reason TEXT NOT NULL,
          banned_at INTEGER NOT NULL,
          banned_by TEXT NOT NULL
        );
      `);
      this.seedRoomsIfEmpty();
    });
  }

  private seedRoomsIfEmpty() {
    if (this.rooms.size > 0) return;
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

      this.rooms.set(seed.id, {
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

      this.roomMessages.set(seed.id, [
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
  }

  private isLiveKitConfigured(): boolean {
    return Boolean(
      this.env.LIVEKIT_URL?.trim() &&
        this.env.LIVEKIT_API_KEY?.trim() &&
        this.env.LIVEKIT_API_SECRET?.trim()
    );
  }

  private async isValidAdmin(request: Request): Promise<boolean> {
    const provided = request.headers.get('x-admin-key')?.trim();
    const expected = this.env.ADMIN_KEY?.trim();
    if (!provided || !expected) return false;
    return timingSafeSecretEqual(provided, expected);
  }

  // ---- SQLite Moderation Helpers ----
  private getBan(userId: string): BannedAccount | null {
    const rows = this.ctx.storage.sql
      .exec<{
        user_id: string;
        display_name: string;
        reason: string;
        banned_at: number;
        banned_by: string;
      }>('SELECT * FROM banned_accounts WHERE user_id = ?', userId)
      .toArray();
    if (!rows.length) return null;
    const r = rows[0];
    return {
      userId: r.user_id,
      displayName: r.display_name,
      reason: r.reason,
      bannedAt: r.banned_at,
      bannedBy: r.banned_by,
    };
  }

  private getBanMessage(userId: string): string | null {
    const ban = this.getBan(userId);
    if (!ban) return null;
    return `Akun kamu ditangguhkan oleh Pengelola TEMU. Alasan: ${ban.reason}`;
  }

  private listReports(): SafetyReport[] {
    return this.ctx.storage.sql
      .exec<{
        id: string;
        reporter_id: string;
        reporter_name: string;
        target_user_id: string;
        target_display_name: string;
        room_id: string | null;
        reason: string;
        details: string;
        status: string;
        admin_note: string;
        action_taken: string;
        created_at: number;
        updated_at: number;
      }>('SELECT * FROM reports ORDER BY created_at DESC LIMIT 300')
      .toArray()
      .map((r) => ({
        id: r.id,
        reporterId: r.reporter_id,
        reporterName: r.reporter_name,
        targetUserId: r.target_user_id,
        targetDisplayName: r.target_display_name,
        roomId: r.room_id ?? undefined,
        reason: r.reason,
        details: r.details,
        status: r.status as ReportStatus,
        adminNote: r.admin_note,
        actionTaken: r.action_taken as SafetyReport['actionTaken'],
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }));
  }

  private listBannedAccounts(): BannedAccount[] {
    return this.ctx.storage.sql
      .exec<{
        user_id: string;
        display_name: string;
        reason: string;
        banned_at: number;
        banned_by: string;
      }>('SELECT * FROM banned_accounts ORDER BY banned_at DESC')
      .toArray()
      .map((r) => ({
        userId: r.user_id,
        displayName: r.display_name,
        reason: r.reason,
        bannedAt: r.banned_at,
        bannedBy: r.banned_by,
      }));
  }

  private computeFlaggedAccounts(reports: SafetyReport[], bans: BannedAccount[]): FlaggedAccountSummary[] {
    const banSet = new Set(bans.map((b) => b.userId));
    const map = new Map<string, FlaggedAccountSummary>();
    for (const r of reports) {
      const cur = map.get(r.targetUserId);
      if (!cur) {
        map.set(r.targetUserId, {
          userId: r.targetUserId,
          displayName: r.targetDisplayName,
          reportCount: 1,
          openCount: r.status === 'open' ? 1 : 0,
          reasons: [r.reason],
          lastReportedAt: r.createdAt,
          isBanned: banSet.has(r.targetUserId),
        });
      } else {
        cur.reportCount += 1;
        if (r.status === 'open') cur.openCount += 1;
        if (!cur.reasons.includes(r.reason)) cur.reasons.push(r.reason);
        if (r.createdAt > cur.lastReportedAt) cur.lastReportedAt = r.createdAt;
      }
    }
    return Array.from(map.values()).sort((a, b) => b.openCount - a.openCount || b.reportCount - a.reportCount);
  }

  private sanitizeRoom(room: VoiceRoom): VoiceRoom {
    return { ...room, code: room.isPrivate ? 'PRIVATE' : room.code };
  }

  private validatePrivateAccess(
    room: VoiceRoom,
    userId: string,
    providedCode?: string
  ): { ok: boolean; error?: string } {
    const banMsg = this.getBanMessage(userId);
    if (banMsg) return { ok: false, error: banMsg };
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

  // ---- WebSocket Helpers ----
  private sendTo(ws: WebSocket, event: string, data: unknown, ackId?: string) {
    try {
      ws.send(JSON.stringify(ackId ? { event, data, ackId } : { event, data }));
    } catch {
      // closed socket
    }
  }

  private getPresenceStats(): LivePresenceStats {
    let inRoomsCount = 0;
    let playingCount = 0;
    for (const c of this.clients.values()) {
      if (c.joinedRoomId) inRoomsCount += 1;
      if (c.joinedGameSessionId || c.activeGameId) playingCount += 1;
    }
    return {
      onlineCount: this.clients.size,
      inRoomsCount,
      playingCount,
    };
  }

  private broadcastPresence() {
    const stats = this.getPresenceStats();
    for (const c of this.clients.values()) {
      this.sendTo(c.ws, 'presence:stats', stats);
    }
  }

  private broadcastLobby() {
    const publicList = Array.from(this.rooms.values())
      .filter((r) => !r.isPrivate)
      .map((r) => this.sanitizeRoom(r));
    for (const c of this.clients.values()) {
      if (c.lobbySubscribed) this.sendTo(c.ws, 'rooms:snapshot', publicList);
    }
  }

  private broadcastVoiceRoom(roomId: string, event: string, data: unknown) {
    for (const c of this.clients.values()) {
      if (c.joinedRoomId === roomId) this.sendTo(c.ws, event, data);
    }
  }

  private broadcastGameSession(sessionId: string, event: string, data: unknown) {
    for (const c of this.clients.values()) {
      if (c.joinedGameSessionId === sessionId) this.sendTo(c.ws, event, data);
    }
  }

  private sendGameSecrets(sessionId: string) {
    for (const c of this.clients.values()) {
      if (c.joinedGameSessionId === sessionId && c.userId) {
        this.sendTo(c.ws, 'game:secret', this.gameEngine.getSecretForPlayer(sessionId, c.userId));
      }
    }
  }

  private evictBannedUserEverywhere(userId: string, reason: string) {
    for (const room of this.rooms.values()) {
      const target = room.participants.find((p) => p.userId === userId);
      if (target) {
        room.participants = room.participants.filter((p) => p.userId !== userId);
        this.broadcastVoiceRoom(room.id, 'room:state', room);
      }
    }
    for (const c of this.clients.values()) {
      if (c.userId === userId) {
        if (c.joinedRoomId) {
          this.sendTo(c.ws, 'room:kicked', {
            roomId: c.joinedRoomId,
            banned: true,
            reason: `Akun kamu ditangguhkan oleh Pengelola TEMU. Alasan: ${reason}`,
          });
          c.joinedRoomId = null;
        }
        this.sendTo(c.ws, 'account:banned', { reason });
      }
    }
    this.broadcastLobby();
  }

  private handleLeaveVoiceRoom(roomId: string, userId: string, socketId: string) {
    const room = this.rooms.get(roomId);
    if (!room) return;
    const participant = room.participants.find((p) => p.userId === userId);
    if (!participant || (participant.socketId && participant.socketId !== socketId)) return;

    room.participants = room.participants.filter((p) => p.userId !== userId);
    const isSeed = SEED_ROOMS.some((s) => s.id === roomId);
    if (room.participants.length === 0 && !isSeed) {
      this.rooms.delete(roomId);
      this.roomMessages.delete(roomId);
      this.broadcastLobby();
      return;
    }

    if (room.hostId === userId && room.participants.length > 0) {
      const nextHost = room.participants.find((p) => p.role === 'cohost') ?? room.participants[0];
      nextHost.role = 'host';
      room.hostId = nextHost.userId;
    }

    this.broadcastVoiceRoom(roomId, 'room:state', room);
    this.broadcastLobby();
  }

  // ---- HTTP + WebSocket Entrypoint ----
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const cors = corsHeadersFor(request, this.env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    // WebSocket upgrade at /ws
    if (url.pathname === '/ws' && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      server.accept();

      const session: ClientSession = {
        ws: server,
        socketId: `ws-${crypto.randomUUID().slice(0, 8)}`,
        userId: null,
        lobbySubscribed: false,
        joinedRoomId: null,
        joinedGameSessionId: null,
        activeGameId: null,
        lastSelfStateAt: 0,
      };
      this.clients.set(server, session);
      this.broadcastPresence();

      server.addEventListener('message', (evt) => {
        try {
          const parsed = JSON.parse(String(evt.data)) as {
            event?: string;
            data?: Record<string, unknown>;
            ackId?: string;
          };
          if (!parsed.event) return;
          this.handleWsEvent(session, parsed.event, parsed.data ?? {}, parsed.ackId);
        } catch {
          // ignore malformed payload
        }
      });

      const cleanup = () => {
        if (session.joinedRoomId && session.userId) {
          this.handleLeaveVoiceRoom(session.joinedRoomId, session.userId, session.socketId);
        }
        if (session.joinedGameSessionId && session.userId) {
          const res = this.gameEngine.leaveSession(session.joinedGameSessionId, session.userId);
          if (res.session) this.broadcastGameSession(session.joinedGameSessionId, 'game:state', res.session);
        }
        this.clients.delete(server);
        this.broadcastPresence();
      };
      server.addEventListener('close', cleanup);
      server.addEventListener('error', cleanup);

      return new Response(null, { status: 101, webSocket: client });
    }

    // ---- REST API ----
    const path = url.pathname;
    const method = request.method;

    if (method === 'GET' && path === '/api/health') {
      return jsonResponse(
        {
          ok: true,
          service: 'temu-cloudflare-worker',
          livekitConfigured: this.isLiveKitConfigured(),
          activeRooms: this.rooms.size,
          presence: this.getPresenceStats(),
          timestamp: Date.now(),
        },
        200,
        cors
      );
    }

    if (method === 'GET' && path === '/api/rooms') {
      const category = url.searchParams.get('category');
      const language = url.searchParams.get('language');
      const interest = url.searchParams.get('interest');
      const visibility = url.searchParams.get('visibility');

      let list = Array.from(this.rooms.values()).filter((r) => !r.isPrivate || visibility === 'all-meta');
      if (visibility === 'public') list = list.filter((r) => !r.isPrivate);
      if (visibility === 'private') list = Array.from(this.rooms.values()).filter((r) => r.isPrivate);
      if (category && category !== 'Semua') list = list.filter((r) => r.category === category);
      if (language && language !== 'Semua') list = list.filter((r) => r.language === language);
      if (interest && interest !== 'Semua') list = list.filter((r) => r.interests.includes(interest as never));

      return jsonResponse({ rooms: list.map((r) => this.sanitizeRoom(r)) }, 200, cors);
    }

    if (method === 'POST' && path === '/api/rooms') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const name = String(body.name ?? '').trim();
      const host = body.host as Record<string, string> | undefined;
      if (name.length < 3) return jsonResponse({ error: 'Nama room minimal 3 karakter.' }, 400, cors);
      if (!host?.userId) return jsonResponse({ error: 'Data host diperlukan.' }, 400, cors);

      const banMsg = this.getBanMessage(host.userId);
      if (banMsg) return jsonResponse({ error: banMsg }, 403, cors);

      const rl = this.rateLimiter.check(`create-room:${host.userId}`, 5, 60_000);
      if (!rl.allowed) return jsonResponse({ error: 'Terlalu sering membuat room. Coba sebentar lagi.' }, 429, cors);

      const validCaps: RoomCapacity[] = [4, 8, 12, 20];
      const cap = validCaps.includes(Number(body.capacity) as RoomCapacity)
        ? (Number(body.capacity) as RoomCapacity)
        : 8;

      const id = `room-${crypto.randomUUID().slice(0, 8)}`;
      const code = generateRoomCode();
      const newRoom: VoiceRoom = {
        id,
        code,
        name: name.slice(0, 80),
        description: String(body.description ?? '').trim().slice(0, 220),
        category: (body.category as RoomCategory) || 'Angkringan Malam',
        capacity: cap,
        isPrivate: Boolean(body.isPrivate),
        language: String(body.language || 'Bahasa Indonesia'),
        interests: Array.isArray(body.interests) ? (body.interests.slice(0, 5) as VoiceRoom['interests']) : ['Random Talk'],
        hostId: host.userId,
        openMic: Boolean(body.openMic),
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
            isMuted: true,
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

      this.rooms.set(id, newRoom);
      this.roomMessages.set(id, [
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

      if (!newRoom.isPrivate) this.broadcastLobby();
      return jsonResponse({ room: newRoom }, 201, cors);
    }

    if (method === 'POST' && path === '/api/rooms/join-code') {
      const body = (await request.json().catch(() => ({}))) as { code?: string; userId?: string };
      if (!body.code) return jsonResponse({ error: 'Kode room diperlukan.' }, 400, cors);
      const target = Array.from(this.rooms.values()).find(
        (r) => r.code.toUpperCase() === body.code!.trim().toUpperCase()
      );
      if (!target) return jsonResponse({ error: 'Kode room tidak ditemukan.' }, 404, cors);
      const access = this.validatePrivateAccess(target, String(body.userId ?? ''), body.code);
      if (!access.ok) return jsonResponse({ error: access.error }, 403, cors);
      return jsonResponse({ room: target }, 200, cors);
    }

    if (method === 'POST' && path === '/api/livekit/token') {
      const body = (await request.json().catch(() => ({}))) as {
        roomId?: string;
        roomCode?: string;
        userId?: string;
        displayName?: string;
        listenOnly?: boolean;
      };

      if (!this.isLiveKitConfigured()) {
        const payload: LiveKitTokenResponse = {
          configured: false,
          message: 'LiveKit WebRTC belum dikonfigurasi di Worker secrets.',
        };
        return jsonResponse(payload, 200, cors);
      }

      const room = this.rooms.get(String(body.roomId ?? ''));
      if (!room) return jsonResponse({ configured: true, message: 'Room tidak ditemukan.' }, 404, cors);

      const access = this.validatePrivateAccess(room, String(body.userId ?? ''), body.roomCode);
      if (!access.ok) return jsonResponse({ configured: true, message: access.error ?? 'Akses ditolak.' }, 403, cors);

      try {
        const token = await signLiveKitJwt({
          apiKey: this.env.LIVEKIT_API_KEY!.trim(),
          apiSecret: this.env.LIVEKIT_API_SECRET!.trim(),
          identity: String(body.userId),
          name: String(body.displayName || 'TEMU User'),
          room: `temu-${room.id}`,
          canPublish: !Boolean(body.listenOnly),
        });
        const payload: LiveKitTokenResponse = {
          configured: true,
          url: this.env.LIVEKIT_URL!.trim(),
          token,
          roomName: `temu-${room.id}`,
          identity: String(body.userId),
          message: 'Token LiveKit berhasil diterbitkan secara aman.',
        };
        return jsonResponse(payload, 200, cors);
      } catch (err) {
        return jsonResponse({ configured: true, message: `Gagal membuat token LiveKit: ${String(err)}` }, 500, cors);
      }
    }

    if (method === 'POST' && path === '/api/reports') {
      const body = (await request.json().catch(() => ({}))) as Record<string, string>;
      if (!body.reporterId || !body.targetUserId || !body.reason) {
        return jsonResponse({ error: 'Data laporan tidak lengkap.' }, 400, cors);
      }
      const rl = this.rateLimiter.check(`report:${body.reporterId}`, 5, 300_000);
      if (!rl.allowed) return jsonResponse({ error: 'Terlalu banyak laporan dalam waktu singkat.' }, 429, cors);

      const now = Date.now();
      const report: SafetyReport = {
        id: `rep-${crypto.randomUUID().slice(0, 8)}`,
        reporterId: String(body.reporterId),
        reporterName: String(body.reporterName || body.reporterId).slice(0, 80),
        targetUserId: String(body.targetUserId),
        targetDisplayName: String(body.targetDisplayName || body.targetUserId).slice(0, 80),
        roomId: body.roomId ? String(body.roomId) : undefined,
        reason: String(body.reason).slice(0, 120),
        details: String(body.details ?? '').slice(0, 500),
        status: 'open',
        adminNote: '',
        actionTaken: 'none',
        createdAt: now,
        updatedAt: now,
      };

      this.ctx.storage.sql.exec(
        `INSERT INTO reports (id, reporter_id, reporter_name, target_user_id, target_display_name, room_id, reason, details, status, admin_note, action_taken, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        report.id,
        report.reporterId,
        report.reporterName,
        report.targetUserId,
        report.targetDisplayName,
        report.roomId ?? null,
        report.reason,
        report.details,
        report.status,
        report.adminNote,
        report.actionTaken,
        report.createdAt,
        report.updatedAt
      );

      return jsonResponse(
        { report, message: 'Laporan berhasil tersimpan & dikirim ke Panel Pengelola Moderasi TEMU.' },
        201,
        cors
      );
    }

    // ---- ADMIN API ----
    if (path.startsWith('/api/admin/')) {
      if (!(await this.isValidAdmin(request))) {
        return jsonResponse({ error: 'Kunci Pengelola (Admin Key) salah atau belum diisi.' }, 401, cors);
      }

      if (method === 'POST' && path === '/api/admin/verify') {
        return jsonResponse({ ok: true, supabaseSynced: false, usingDefaultDevKey: false }, 200, cors);
      }

      if (method === 'GET' && path === '/api/admin/overview') {
        const reports = this.listReports();
        const bannedAccounts = this.listBannedAccounts();
        const flaggedAccounts = this.computeFlaggedAccounts(reports, bannedAccounts);
        return jsonResponse(
          {
            reports,
            flaggedAccounts,
            bannedAccounts,
            stats: {
              totalReports: reports.length,
              openReports: reports.filter((r) => r.status === 'open').length,
              reviewedReports: reports.filter((r) => r.status === 'reviewed').length,
              resolvedReports: reports.filter((r) => r.status === 'resolved').length,
              bannedCount: bannedAccounts.length,
              activeRooms: this.rooms.size,
            },
            supabaseSynced: false,
            storageMode: 'Cloudflare Durable Object SQLite (Persisten Global)',
          },
          200,
          cors
        );
      }

      if (method === 'PATCH' && path.startsWith('/api/admin/reports/')) {
        const id = decodeURIComponent(path.slice('/api/admin/reports/'.length));
        const body = (await request.json().catch(() => ({}))) as {
          status?: ReportStatus;
          adminNote?: string;
          actionTaken?: SafetyReport['actionTaken'];
        };
        const existing = this.listReports().find((r) => r.id === id);
        if (!existing) return jsonResponse({ error: 'Laporan tidak ditemukan.' }, 404, cors);

        const nextStatus = body.status ?? existing.status;
        const nextNote = body.adminNote ?? existing.adminNote;
        const nextAction = body.actionTaken ?? existing.actionTaken;
        const now = Date.now();

        this.ctx.storage.sql.exec(
          'UPDATE reports SET status = ?, admin_note = ?, action_taken = ?, updated_at = ? WHERE id = ?',
          nextStatus,
          nextNote,
          nextAction,
          now,
          id
        );
        return jsonResponse(
          { report: { ...existing, status: nextStatus, adminNote: nextNote, actionTaken: nextAction, updatedAt: now } },
          200,
          cors
        );
      }

      if (method === 'POST' && path === '/api/admin/ban') {
        const body = (await request.json().catch(() => ({}))) as {
          userId?: string;
          displayName?: string;
          reason?: string;
        };
        if (!body.userId || !body.reason) {
          return jsonResponse({ error: 'userId dan alasan penangguhan diperlukan.' }, 400, cors);
        }
        const entry: BannedAccount = {
          userId: String(body.userId),
          displayName: String(body.displayName || body.userId).slice(0, 80),
          reason: String(body.reason).slice(0, 240),
          bannedAt: Date.now(),
          bannedBy: 'Pengelola TEMU',
        };
        this.ctx.storage.sql.exec(
          `INSERT OR REPLACE INTO banned_accounts (user_id, display_name, reason, banned_at, banned_by)
           VALUES (?, ?, ?, ?, ?)`,
          entry.userId,
          entry.displayName,
          entry.reason,
          entry.bannedAt,
          entry.bannedBy
        );
        this.evictBannedUserEverywhere(entry.userId, entry.reason);
        return jsonResponse({ banned: entry, message: `Akun ${entry.displayName} berhasil diblokir secara global.` }, 200, cors);
      }

      if (method === 'POST' && path === '/api/admin/unban') {
        const body = (await request.json().catch(() => ({}))) as { userId?: string };
        if (!body.userId) return jsonResponse({ error: 'userId diperlukan.' }, 400, cors);
        this.ctx.storage.sql.exec('DELETE FROM banned_accounts WHERE user_id = ?', String(body.userId));
        return jsonResponse({ ok: true, message: 'Blokir akun berhasil dicabut.' }, 200, cors);
      }
    }

    return jsonResponse({ error: 'Endpoint tidak ditemukan.' }, 404, cors);
  }

  // ---- WebSocket Event Dispatcher ----
  private handleWsEvent(session: ClientSession, event: string, data: Record<string, unknown>, ackId?: string) {
    const reply = (payload: unknown) => {
      if (ackId) this.sendTo(session.ws, '__ack__', payload, ackId);
    };

    if (event === 'rooms:subscribe') {
      session.lobbySubscribed = true;
      return;
    }
    if (event === 'rooms:unsubscribe') {
      session.lobbySubscribed = false;
      return;
    }
    if (event === 'game:identify') {
      if (data.userId) session.userId = String(data.userId);
      return;
    }
    if (event === 'presence:activity') {
      const nextGame = data.activity === 'playing' && data.gameId ? String(data.gameId) : null;
      if (session.activeGameId !== nextGame) {
        session.activeGameId = nextGame;
        this.broadcastPresence();
      }
      return;
    }

    if (event === 'room:join') {
      const roomId = String(data.roomId ?? '');
      const roomCode = data.roomCode ? String(data.roomCode) : undefined;
      const user = data.user as Record<string, string> | undefined;
      const listenOnly = Boolean(data.listenOnly);
      const room = this.rooms.get(roomId);
      if (!room) return reply({ error: 'Room tidak ditemukan.' });
      if (!user?.userId) return reply({ error: 'Profil pengguna diperlukan.' });

      const access = this.validatePrivateAccess(room, user.userId, roomCode);
      if (!access.ok) return reply({ error: access.error });

      const existing = room.participants.find((p) => p.userId === user.userId);
      if (!existing && room.participants.length >= room.capacity) {
        return reply({ error: `Room sudah penuh (${room.capacity}/${room.capacity} orang).` });
      }

      if (existing) {
        existing.socketId = session.socketId;
        existing.listenOnly = listenOnly;
        existing.isMuted = true;
      } else {
        room.participants.push({
          userId: user.userId,
          socketId: session.socketId,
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
          listenOnly,
          joinedAt: Date.now(),
        });
      }

      session.joinedRoomId = room.id;
      session.userId = user.userId;
      this.broadcastVoiceRoom(room.id, 'room:state', room);
      this.broadcastLobby();
      this.broadcastPresence();
      return reply({ room, messages: this.roomMessages.get(room.id) ?? [] });
    }

    if (event === 'room:leave') {
      if (session.joinedRoomId && session.userId) {
        this.handleLeaveVoiceRoom(session.joinedRoomId, session.userId, session.socketId);
        session.joinedRoomId = null;
        this.broadcastPresence();
      }
      return;
    }

    if (event === 'room:chat') {
      const roomId = String(data.roomId ?? '');
      const text = String(data.text ?? '');
      if (!session.userId || session.joinedRoomId !== roomId) {
        return reply({ error: 'Gabung room terlebih dahulu.' });
      }
      const room = this.rooms.get(roomId);
      const participant = room?.participants.find((p) => p.userId === session.userId);
      if (!room || !participant) return reply({ error: 'Kamu tidak berada di room ini.' });

      const spam = this.rateLimiter.checkChatSpam(session.userId, text);
      if (!spam.allowed) return reply({ error: spam.reason });

      const msg: RoomMessage = {
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        roomId,
        userId: participant.userId,
        username: participant.username,
        displayName: participant.displayName,
        text: text.trim(),
        createdAt: Date.now(),
        type: 'chat',
      };
      const list = this.roomMessages.get(roomId) ?? [];
      list.push(msg);
      if (list.length > 150) list.shift();
      this.roomMessages.set(roomId, list);
      this.broadcastVoiceRoom(roomId, 'room:message', msg);
      return reply({ ok: true });
    }

    if (event === 'room:self-state') {
      const roomId = String(data.roomId ?? '');
      const room = this.rooms.get(roomId);
      if (!room || !session.userId) return;
      const p = room.participants.find((x) => x.userId === session.userId);
      if (!p) return;

      if (typeof data.listenOnly === 'boolean') {
        p.listenOnly = data.listenOnly;
        if (data.listenOnly) {
          p.isMuted = true;
          p.isSpeaking = false;
          if (p.role === 'speaker') p.role = 'listener';
        }
      }
      if (typeof data.isMuted === 'boolean' && !p.listenOnly) {
        p.isMuted = data.isMuted;
        if (data.isMuted) p.isSpeaking = false;
      }
      if (typeof data.isSpeaking === 'boolean') {
        p.isSpeaking = !p.isMuted && !p.listenOnly && data.isSpeaking;
      }
      if (typeof data.handRaised === 'boolean') p.handRaised = data.handRaised;
      if (typeof data.requestedToSpeak === 'boolean') p.requestedToSpeak = data.requestedToSpeak;

      const now = Date.now();
      if (now - session.lastSelfStateAt < 180 && typeof data.isSpeaking === 'boolean' && data.isMuted === undefined) {
        return;
      }
      session.lastSelfStateAt = now;
      this.broadcastVoiceRoom(roomId, 'room:state', room);
      return;
    }

    if (event === 'room:moderate') {
      const roomId = String(data.roomId ?? '');
      const action = String(data.action ?? '');
      const targetUserId = String(data.targetUserId ?? '');
      const room = this.rooms.get(roomId);
      if (!room || !session.userId) return reply({ error: 'Room tidak valid.' });
      const actor = room.participants.find((p) => p.userId === session.userId);
      if (!actor || (actor.role !== 'host' && actor.role !== 'cohost')) {
        return reply({ error: 'Hanya Host atau Co-Host yang memiliki izin moderasi.' });
      }

      if (action === 'toggle-open-mic') {
        room.openMic = Boolean(data.value);
        this.broadcastVoiceRoom(roomId, 'room:state', room);
        return reply({ ok: true });
      }

      const target = room.participants.find((p) => p.userId === targetUserId);
      if (!target) return reply({ error: 'Peserta tidak ditemukan.' });
      if (target.role === 'host') return reply({ error: 'Tidak dapat memoderasi Host utama.' });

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
        for (const c of this.clients.values()) {
          if (c.userId === target.userId && c.joinedRoomId === roomId) {
            this.sendTo(c.ws, 'room:kicked', {
              roomId,
              banned: action === 'ban',
              reason: action === 'ban' ? 'Kamu dibanned dari room oleh Host.' : 'Kamu dikeluarkan dari room oleh Host.',
            });
            c.joinedRoomId = null;
          }
        }
      }

      this.broadcastVoiceRoom(roomId, 'room:state', room);
      this.broadcastLobby();
      return reply({ ok: true });
    }

    // ---- Multiplayer Games ----
    if (event === 'game:list') {
      return reply({ sessions: this.gameEngine.listOpenSessions(data.gameId as GameId | undefined) });
    }

    if (event === 'game:create') {
      const player = data.player as { userId: string; displayName: string; avatarSeed: string; avatarColor: string } | undefined;
      if (!data.gameId || !player?.userId) return reply({ error: 'Data game tidak valid.' });
      const banMsg = this.getBanMessage(player.userId);
      if (banMsg) return reply({ error: banMsg });
      const len = data.sessionLength === 'short' || data.sessionLength === 'long' ? data.sessionLength : 'medium';
      const gs = this.gameEngine.createSession(data.gameId as GameId, player, len);
      session.joinedGameSessionId = gs.sessionId;
      session.userId = player.userId;
      this.broadcastPresence();
      return reply({ session: gs, secret: this.gameEngine.getSecretForPlayer(gs.sessionId, player.userId) });
    }

    if (event === 'game:join') {
      const player = data.player as { userId: string; displayName: string; avatarSeed: string; avatarColor: string } | undefined;
      if (!data.sessionIdOrCode || !player?.userId) return reply({ error: 'Kode sesi diperlukan.' });
      const banMsg = this.getBanMessage(player.userId);
      if (banMsg) return reply({ error: banMsg });
      const res = this.gameEngine.joinSession(String(data.sessionIdOrCode), player);
      if (res.error || !res.session) return reply({ error: res.error });
      session.joinedGameSessionId = res.session.sessionId;
      session.userId = player.userId;
      this.broadcastGameSession(res.session.sessionId, 'game:state', res.session);
      this.broadcastPresence();
      return reply({ session: res.session, secret: this.gameEngine.getSecretForPlayer(res.session.sessionId, player.userId) });
    }

    if (event === 'game:start') {
      if (!session.userId) return reply({ error: 'Belum terautentikasi.' });
      const sessionId = String(data.sessionId ?? '');
      const res = this.gameEngine.startSession(sessionId, session.userId);
      if (res.error || !res.session) return reply({ error: res.error });
      this.broadcastGameSession(sessionId, 'game:state', res.session);
      this.sendGameSecrets(sessionId);
      return reply({ session: res.session, secret: this.gameEngine.getSecretForPlayer(sessionId, session.userId) });
    }

    if (event === 'game:action') {
      if (!session.userId) return reply({ error: 'Belum teridentifikasi.' });
      const sessionId = String(data.sessionId ?? '');
      const action = (data.action ?? {}) as { type: string; [key: string]: unknown };
      const res = this.gameEngine.handleAction(sessionId, session.userId, action);
      if (res.error || !res.session) return reply({ error: res.error });
      this.broadcastGameSession(sessionId, 'game:state', res.session);
      if (action.type === 'next-round') this.sendGameSecrets(sessionId);
      return reply({ session: res.session, feedback: res.feedback });
    }

    if (event === 'game:leave') {
      const sessionId = String(data.sessionId ?? '');
      if (session.userId && sessionId) {
        const res = this.gameEngine.leaveSession(sessionId, session.userId);
        if (session.joinedGameSessionId === sessionId) session.joinedGameSessionId = null;
        if (res.session) this.broadcastGameSession(sessionId, 'game:state', res.session);
        this.broadcastPresence();
      }
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const stub = env.TEMU_HUB.getByName('temu-nusantara-hub');
    return stub.fetch(request);
  },
};
