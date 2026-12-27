import { DurableObject } from 'cloudflare:workers';
import type {
  BannedAccount,
  CommunityEvent,
  DirectMessage,
  FlaggedAccountSummary,
  FriendRequestItem,
  GameId,
  InterestTag,
  LiveKitTokenResponse,
  LivePresenceStats,
  OnlineUserSummary,
  ReportStatus,
  RoomCapacity,
  RoomCategory,
  RoomMessage,
  RoomOrGameInvite,
  SafetyReport,
  SaweriaDonation,
  VoiceRoom,
} from '../shared/types.ts';
import { AuthoritativeGameEngine } from '../server/gameEngine.ts';
import { PhotoboothRoomEngine } from '../server/photoboothEngine.ts';
import { RateLimiter } from '../server/rateLimiter.ts';
import type {
  CameraStatus,
  PhotoboothEditorState,
  PhotoboothMode,
  PhotoboothTemplateId,
  StripLayoutId,
} from '../shared/photoboothTypes.ts';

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

async function hashPasswordPbkdf2(password: string, existingSaltHex?: string): Promise<string> {
  const enc = new TextEncoder();
  const saltBytes = existingSaltHex
    ? new Uint8Array(existingSaltHex.match(/.{1,2}/g)!.map((b) => parseInt(b, 16)))
    : crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100_000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  const toHex = (arr: Uint8Array) => Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${toHex(saltBytes)}:${toHex(new Uint8Array(derived))}`;
}

async function verifyPasswordPbkdf2(password: string, stored: string): Promise<boolean> {
  const [saltHex] = stored.split(':');
  if (!saltHex) return false;
  const candidate = await hashPasswordPbkdf2(password, saltHex);
  return timingSafeSecretEqual(candidate, stored);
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
  const allowed = (
    env.CLIENT_ORIGIN ||
    'https://temukuy.my.id,https://www.temukuy.my.id,https://temu-dy6.pages.dev,http://localhost:5173'
  )
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowOrigin =
    allowed.includes(origin) ||
    origin === 'https://temukuy.my.id' ||
    origin === 'https://www.temukuy.my.id' ||
    origin.endsWith('.temukuy.my.id') ||
    origin.endsWith('.temu-dy6.pages.dev') ||
    origin.startsWith('http://localhost:')
      ? origin
      : allowed[0] || '*';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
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
  joinedPhotoboothRoomId: string | null;
  activeGameId: string | null;
  lastSelfStateAt: number;
}

export class TemuHub extends DurableObject<Env> {
  private rooms = new Map<string, VoiceRoom>();
  private roomMessages = new Map<string, RoomMessage[]>();
  private clients = new Map<WebSocket, ClientSession>();
  private pendingLeaveTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private rateLimiter = new RateLimiter();
  private gameEngine = new AuthoritativeGameEngine();
  private photoboothEngine = new PhotoboothRoomEngine();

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
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          username TEXT NOT NULL,
          display_name TEXT NOT NULL,
          city TEXT NOT NULL,
          bio TEXT NOT NULL,
          avatar_seed TEXT NOT NULL,
          avatar_color TEXT NOT NULL,
          interests TEXT NOT NULL,
          visibility TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS friends (
          user_id TEXT NOT NULL,
          friend_id TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          PRIMARY KEY (user_id, friend_id)
        );
        CREATE TABLE IF NOT EXISTS friend_requests (
          id TEXT PRIMARY KEY,
          from_user_id TEXT NOT NULL,
          to_user_id TEXT NOT NULL,
          status TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS direct_messages (
          id TEXT PRIMARY KEY,
          from_user_id TEXT NOT NULL,
          to_user_id TEXT NOT NULL,
          text TEXT NOT NULL,
          room_invite TEXT,
          game_invite TEXT,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS donations (
          id TEXT PRIMARY KEY,
          donator_name TEXT NOT NULL,
          amount INTEGER NOT NULL,
          message TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS community_events (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          schedule TEXT NOT NULL,
          host TEXT NOT NULL,
          host_id TEXT NOT NULL,
          category TEXT NOT NULL,
          game_id TEXT,
          tag TEXT NOT NULL,
          participant_ids TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS accounts (
          username TEXT PRIMARY KEY,
          user_id TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
      `);
      try {
        this.ctx.storage.sql.exec("ALTER TABLE users ADD COLUMN stats TEXT DEFAULT '{}'");
      } catch {
        // column already exists
      }
    });
  }

  // ---- SQLite User Directory & Social Graph Helpers ----
  private upsertUser(raw: Record<string, unknown>) {
    const id = String(raw.id ?? raw.userId ?? '').trim();
    if (!id) return null;
    const prevRows = this.ctx.storage.sql
      .exec<{
        username: string;
        display_name: string;
        city: string;
        bio: string;
        avatar_seed: string;
        avatar_color: string;
        interests: string;
        visibility: string;
        stats: string | null;
      }>('SELECT * FROM users WHERE id = ?', id)
      .toArray();
    const prev = prevRows[0];
    const username = String(raw.username ?? prev?.username ?? 'teman_temu').trim().slice(0, 32);
    const displayName = String(raw.displayName ?? prev?.display_name ?? 'Teman TEMU').trim().slice(0, 60);
    const city = String(raw.city ?? prev?.city ?? 'Indonesia').trim().slice(0, 60);
    const bio = String(raw.bio ?? prev?.bio ?? '').trim().slice(0, 220);
    const avatarSeed = String(raw.avatarSeed ?? prev?.avatar_seed ?? id).slice(0, 120);
    const avatarColor = String(raw.avatarColor ?? prev?.avatar_color ?? '#C96B45').slice(0, 24);
    const interests: InterestTag[] = Array.isArray(raw.interests)
      ? (raw.interests.slice(0, 6) as InterestTag[])
      : prev
      ? (JSON.parse(prev.interests || '[]') as InterestTag[])
      : ['Random Talk'];
    const visibility =
      raw.visibility === 'friends' || raw.visibility === 'private'
        ? String(raw.visibility)
        : prev?.visibility ?? 'public';
    const prevStats = prev?.stats ? (JSON.parse(prev.stats) as Record<string, number>) : {};
    const rawStats = (raw.stats && typeof raw.stats === 'object' ? (raw.stats as Record<string, number>) : null);
    const stats = {
      gamesPlayed: Number(rawStats?.gamesPlayed ?? prevStats.gamesPlayed ?? 0),
      gamesWon: Number(rawStats?.gamesWon ?? prevStats.gamesWon ?? 0),
      roomsHosted: Number(rawStats?.roomsHosted ?? prevStats.roomsHosted ?? 0),
      voiceMinutes: Number(rawStats?.voiceMinutes ?? prevStats.voiceMinutes ?? 0),
    };
    const now = Date.now();
    this.ctx.storage.sql.exec(
      `INSERT OR REPLACE INTO users (id, username, display_name, city, bio, avatar_seed, avatar_color, interests, visibility, stats, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      username,
      displayName,
      city,
      bio,
      avatarSeed,
      avatarColor,
      JSON.stringify(interests),
      visibility,
      JSON.stringify(stats),
      now
    );
    return {
      id,
      username,
      displayName,
      city,
      bio,
      avatarSeed,
      avatarColor,
      interests,
      visibility,
      stats,
      online: true,
      ageVerified13Plus: true,
      roomHistory: [],
      updatedAt: now,
    };
  }

  private getUserById(id: string) {
    const rows = this.ctx.storage.sql
      .exec<{
        id: string;
        username: string;
        display_name: string;
        city: string;
        bio: string;
        avatar_seed: string;
        avatar_color: string;
        interests: string;
        visibility: string;
        stats: string | null;
      }>('SELECT * FROM users WHERE id = ?', id)
      .toArray();
    const r = rows[0];
    if (!r) return null;
    const parsedStats = r.stats ? (JSON.parse(r.stats) as Record<string, number>) : {};
    return {
      id: r.id,
      username: r.username,
      displayName: r.display_name,
      city: r.city,
      bio: r.bio,
      avatarSeed: r.avatar_seed,
      avatarColor: r.avatar_color,
      interests: JSON.parse(r.interests || '[]') as InterestTag[],
      visibility: (r.visibility as 'public' | 'friends' | 'private') || 'public',
      online: true,
      ageVerified13Plus: true,
      stats: {
        gamesPlayed: Number(parsedStats.gamesPlayed ?? 0),
        gamesWon: Number(parsedStats.gamesWon ?? 0),
        roomsHosted: Number(parsedStats.roomsHosted ?? 0),
        voiceMinutes: Number(parsedStats.voiceMinutes ?? 0),
      },
      roomHistory: [],
    };
  }

  private getOnlineUserMap(): Map<string, { activity: 'online' | 'in-room' | 'playing'; activeGameId: GameId | null }> {
    const map = new Map<string, { activity: 'online' | 'in-room' | 'playing'; activeGameId: GameId | null }>();
    for (const c of this.clients.values()) {
      if (!c.userId) continue;
      const playing = Boolean(c.joinedGameSessionId || c.activeGameId);
      const activity = playing ? 'playing' : c.joinedRoomId ? 'in-room' : 'online';
      const existing = map.get(c.userId);
      if (!existing || activity === 'playing' || (activity === 'in-room' && existing.activity === 'online')) {
        map.set(c.userId, { activity, activeGameId: (c.activeGameId as GameId | null) ?? null });
      }
    }
    return map;
  }

  private getOnlineUserSummaries(): OnlineUserSummary[] {
    const onlineMap = this.getOnlineUserMap();
    const list: OnlineUserSummary[] = [];
    for (const [uid, info] of onlineMap.entries()) {
      const prof = this.getUserById(uid);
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

  private emitToUser(userId: string, event: string, data: unknown) {
    for (const c of this.clients.values()) {
      if (c.userId === userId) this.sendTo(c.ws, event, data);
    }
  }

  private buildSocialPayload(userId: string) {
    const friendIds = this.ctx.storage.sql
      .exec<{ friend_id: string }>('SELECT friend_id FROM friends WHERE user_id = ?', userId)
      .toArray()
      .map((r) => r.friend_id);

    const reqRows = this.ctx.storage.sql
      .exec<{
        id: string;
        from_user_id: string;
        to_user_id: string;
        status: string;
        created_at: number;
      }>("SELECT * FROM friend_requests WHERE (to_user_id = ? OR from_user_id = ?) AND status = 'pending' ORDER BY created_at DESC", userId, userId)
      .toArray();

    const friendRequests: FriendRequestItem[] = [];
    const sentRequestUserIds: string[] = [];
    for (const r of reqRows) {
      if (r.to_user_id === userId) {
        const sender = this.getUserById(r.from_user_id);
        if (sender) {
          friendRequests.push({
            id: r.id,
            fromUser: {
              id: sender.id,
              username: sender.username,
              displayName: sender.displayName,
              city: sender.city,
              avatarSeed: sender.avatarSeed,
              avatarColor: sender.avatarColor,
              interests: sender.interests,
            },
            toUserId: r.to_user_id,
            status: 'pending',
            createdAt: r.created_at,
          });
        }
      } else if (r.from_user_id === userId) {
        sentRequestUserIds.push(r.to_user_id);
      }
    }

    const dmRows = this.ctx.storage.sql
      .exec<{
        id: string;
        from_user_id: string;
        to_user_id: string;
        text: string;
        room_invite: string | null;
        game_invite: string | null;
        created_at: number;
      }>('SELECT * FROM direct_messages WHERE from_user_id = ? OR to_user_id = ? ORDER BY created_at ASC LIMIT 300', userId, userId)
      .toArray();

    const directMessages: DirectMessage[] = dmRows.map((d) => ({
      id: d.id,
      fromUserId: d.from_user_id,
      toUserId: d.to_user_id,
      text: d.text,
      roomInvite: d.room_invite ? JSON.parse(d.room_invite) : undefined,
      gameInvite: d.game_invite ? JSON.parse(d.game_invite) : undefined,
      createdAt: d.created_at,
    }));

    return { friendIds, friendRequests, sentRequestUserIds, directMessages };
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
      onlineUsers: this.getOnlineUserSummaries(),
    };
  }

  private broadcastPresence() {
    const stats = this.getPresenceStats();
    for (const c of this.clients.values()) {
      this.sendTo(c.ws, 'presence:stats', stats);
    }
  }

  private broadcastAll(event: string, data: unknown) {
    for (const c of this.clients.values()) {
      this.sendTo(c.ws, event, data);
    }
  }

  private listCommunityEvents(): CommunityEvent[] {
    return this.ctx.storage.sql
      .exec<{
        id: string;
        title: string;
        schedule: string;
        host: string;
        host_id: string;
        category: string;
        game_id: string | null;
        tag: string;
        participant_ids: string;
        created_at: number;
      }>('SELECT * FROM community_events ORDER BY created_at DESC LIMIT 30')
      .toArray()
      .map((r) => ({
        id: r.id,
        title: r.title,
        schedule: r.schedule,
        host: r.host,
        hostId: r.host_id,
        category: r.category as RoomCategory,
        gameId: (r.game_id as GameId | null) ?? null,
        tag: r.tag,
        participantIds: JSON.parse(r.participant_ids || '[]') as string[],
        createdAt: r.created_at,
      }));
  }

  private broadcastEvents() {
    this.broadcastAll('events:snapshot', this.listCommunityEvents());
  }

  private listRecentDonations(): SaweriaDonation[] {
    return this.ctx.storage.sql
      .exec<{
        id: string;
        donator_name: string;
        amount: number;
        message: string;
        created_at: number;
      }>('SELECT * FROM donations ORDER BY created_at DESC LIMIT 20')
      .toArray()
      .map((r) => ({
        id: r.id,
        donatorName: r.donator_name,
        amount: r.amount,
        message: r.message,
        createdAt: r.created_at,
      }));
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

  private broadcastPhotoboothRoom(roomId: string, event: string, data: unknown, excludeWs?: WebSocket) {
    for (const c of this.clients.values()) {
      if (c.joinedPhotoboothRoomId === roomId && c.ws !== excludeWs) {
        this.sendTo(c.ws, event, data);
      }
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
    if (room.participants.length === 0) {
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
        joinedPhotoboothRoomId: null,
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
          const rid = session.joinedRoomId;
          const uid = session.userId;
          const sid = session.socketId;
          const key = `${rid}:${uid}`;
          const prevTimer = this.pendingLeaveTimers.get(key);
          if (prevTimer) clearTimeout(prevTimer);
          // Grace period (12s) so browser refresh rejoins the same Voice Room seamlessly
          const timer = setTimeout(() => {
            this.pendingLeaveTimers.delete(key);
            this.handleLeaveVoiceRoom(rid, uid, sid);
          }, 12_000);
          this.pendingLeaveTimers.set(key, timer);
        }
        if (session.joinedGameSessionId && session.userId) {
          const updated = this.gameEngine.disconnectPlayer(session.joinedGameSessionId, session.userId);
          if (updated) this.broadcastGameSession(session.joinedGameSessionId, 'game:state', updated);
        }
        if (session.joinedPhotoboothRoomId && session.userId) {
          const pbId = session.joinedPhotoboothRoomId;
          const updatedPb = this.photoboothEngine.disconnectParticipant(pbId, session.userId);
          if (updatedPb) this.broadcastPhotoboothRoom(pbId, 'pb:state', updatedPb);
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

    // ---- Real-Time Community Events ----
    if (method === 'GET' && path === '/api/events') {
      return jsonResponse({ events: this.listCommunityEvents() }, 200, cors);
    }

    if (method === 'POST' && path === '/api/events') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const title = String(body.title ?? '').trim().slice(0, 90);
      const schedule = String(body.schedule ?? '').trim().slice(0, 60);
      const host = String(body.host ?? 'Komunitas TEMU').trim().slice(0, 60);
      const hostId = String(body.hostId ?? '').trim();
      if (title.length < 3 || !schedule || !hostId) {
        return jsonResponse({ error: 'Judul (min 3 karakter), jadwal, dan host diperlukan.' }, 400, cors);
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
      this.ctx.storage.sql.exec(
        `INSERT INTO community_events (id, title, schedule, host, host_id, category, game_id, tag, participant_ids, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ev.id,
        ev.title,
        ev.schedule,
        ev.host,
        ev.hostId,
        ev.category,
        ev.gameId ?? null,
        ev.tag,
        JSON.stringify(ev.participantIds),
        ev.createdAt
      );
      this.broadcastEvents();
      return jsonResponse({ event: ev }, 201, cors);
    }

    if (method === 'POST' && path.startsWith('/api/events/') && path.endsWith('/join')) {
      const id = decodeURIComponent(path.slice('/api/events/'.length, -'/join'.length));
      const body = (await request.json().catch(() => ({}))) as { userId?: string };
      const uid = String(body.userId ?? '').trim();
      if (!uid) return jsonResponse({ error: 'userId diperlukan.' }, 400, cors);
      const existing = this.listCommunityEvents().find((e) => e.id === id);
      if (!existing) return jsonResponse({ error: 'Event tidak ditemukan.' }, 404, cors);
      const nextIds = existing.participantIds.includes(uid)
        ? existing.participantIds.filter((x) => x !== uid)
        : [...existing.participantIds, uid];
      this.ctx.storage.sql.exec(
        'UPDATE community_events SET participant_ids = ? WHERE id = ?',
        JSON.stringify(nextIds),
        id
      );
      this.broadcastEvents();
      return jsonResponse({ event: { ...existing, participantIds: nextIds } }, 200, cors);
    }

    if (method === 'DELETE' && path.startsWith('/api/events/')) {
      const id = decodeURIComponent(path.slice('/api/events/'.length));
      const uid = url.searchParams.get('userId')?.trim() ?? '';
      const existing = this.listCommunityEvents().find((e) => e.id === id);
      if (!existing) return jsonResponse({ error: 'Event tidak ditemukan.' }, 404, cors);
      const isAdmin = await this.isValidAdmin(request);
      if (!isAdmin && existing.hostId !== uid) {
        return jsonResponse({ error: 'Hanya pembuat event yang dapat menghapus event ini.' }, 403, cors);
      }
      this.ctx.storage.sql.exec('DELETE FROM community_events WHERE id = ?', id);
      this.broadcastEvents();
      return jsonResponse({ ok: true }, 200, cors);
    }

    // ---- Saweria Webhook & Recent Supporters ----
    if (method === 'GET' && path === '/api/saweria/recent') {
      return jsonResponse({ donations: this.listRecentDonations() }, 200, cors);
    }

    if (method === 'POST' && path === '/api/saweria/webhook') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const amount = Math.max(0, Math.round(Number(body.amount_raw ?? body.amount ?? 0)));
      const donatorName = String(body.donator_name ?? body.donatorName ?? 'Anonim').trim().slice(0, 60) || 'Anonim';
      const message = String(body.message ?? '').trim().slice(0, 240);
      if (amount <= 0) {
        return jsonResponse({ error: 'Nominal donasi tidak valid.' }, 400, cors);
      }
      const donation: SaweriaDonation = {
        id: String(body.id ?? `saw-${crypto.randomUUID().slice(0, 8)}`).slice(0, 64),
        donatorName,
        amount,
        message,
        createdAt: Date.now(),
      };
      this.ctx.storage.sql.exec(
        'INSERT OR REPLACE INTO donations (id, donator_name, amount, message, created_at) VALUES (?, ?, ?, ?, ?)',
        donation.id,
        donation.donatorName,
        donation.amount,
        donation.message,
        donation.createdAt
      );
      this.broadcastAll('saweria:donation', donation);
      return jsonResponse({ ok: true, donation }, 200, cors);
    }

    // ---- Cross-Device Account Auth (Username + Password, no Google needed!) ----
    if (method === 'POST' && path === '/api/auth/register') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const rawUsername = String(body.username ?? '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '');
      const password = String(body.password ?? '');
      const displayName = String(body.displayName ?? '').trim().slice(0, 60);
      if (rawUsername.length < 3 || rawUsername.length > 24) {
        return jsonResponse({ error: 'Username harus 3–24 karakter (huruf, angka, atau garis bawah _).' }, 400, cors);
      }
      if (password.length < 6) {
        return jsonResponse({ error: 'Kata sandi minimal 6 karakter agar akunmu aman.' }, 400, cors);
      }
      if (displayName.length < 2) {
        return jsonResponse({ error: 'Nama panggilan minimal 2 karakter.' }, 400, cors);
      }
      const rl = this.rateLimiter.check(`auth-reg:${rawUsername}`, 5, 60_000);
      if (!rl.allowed) return jsonResponse({ error: 'Terlalu banyak percobaan. Coba sebentar lagi.' }, 429, cors);

      const exists = this.ctx.storage.sql
        .exec('SELECT user_id FROM accounts WHERE username = ?', rawUsername)
        .toArray();
      if (exists.length > 0) {
        return jsonResponse(
          { error: `Username @${rawUsername} sudah terdaftar. Silakan masuk di tab Masuk atau pilih username lain.` },
          409,
          cors
        );
      }

      const userId = `u-${crypto.randomUUID().slice(0, 12)}`;
      const passwordHash = await hashPasswordPbkdf2(password);
      this.ctx.storage.sql.exec(
        'INSERT INTO accounts (username, user_id, password_hash, created_at) VALUES (?, ?, ?, ?)',
        rawUsername,
        userId,
        passwordHash,
        Date.now()
      );
      const city = String(body.city ?? 'Jakarta').trim().slice(0, 60) || 'Jakarta';
      const user = this.upsertUser({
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
      this.broadcastPresence();
      return jsonResponse({ user }, 201, cors);
    }

    if (method === 'POST' && path === '/api/auth/login') {
      const body = (await request.json().catch(() => ({}))) as { username?: string; password?: string };
      const rawUsername = String(body.username ?? '')
        .trim()
        .toLowerCase()
        .replace(/^@/, '')
        .replace(/[^a-z0-9_]/g, '');
      const password = String(body.password ?? '');
      if (!rawUsername || !password) {
        return jsonResponse({ error: 'Masukkan username dan kata sandi.' }, 400, cors);
      }
      const rl = this.rateLimiter.check(`auth-login:${rawUsername}`, 10, 60_000);
      if (!rl.allowed) return jsonResponse({ error: 'Terlalu banyak percobaan login. Tunggu 1 menit.' }, 429, cors);

      const rows = this.ctx.storage.sql
        .exec<{ user_id: string; password_hash: string }>(
          'SELECT user_id, password_hash FROM accounts WHERE username = ?',
          rawUsername
        )
        .toArray();
      if (rows.length === 0) {
        return jsonResponse({ error: 'Username belum terdaftar atau kata sandi salah.' }, 401, cors);
      }
      const valid = await verifyPasswordPbkdf2(password, rows[0].password_hash);
      if (!valid) {
        return jsonResponse({ error: 'Username belum terdaftar atau kata sandi salah.' }, 401, cors);
      }
      const user = this.getUserById(rows[0].user_id);
      if (!user) return jsonResponse({ error: 'Profil akun tidak ditemukan.' }, 404, cors);
      return jsonResponse({ user }, 200, cors);
    }

    // ---- Real Users Directory & Social Graph REST API ----
    if (method === 'POST' && path === '/api/users/upsert') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const saved = this.upsertUser(body);
      if (!saved) return jsonResponse({ error: 'User ID diperlukan.' }, 400, cors);
      this.broadcastPresence();
      return jsonResponse({ user: saved }, 200, cors);
    }

    if (method === 'GET' && path.startsWith('/api/users/') && path !== '/api/users/upsert') {
      const uid = decodeURIComponent(path.slice('/api/users/'.length)).trim();
      const found = this.getUserById(uid);
      if (!found) return jsonResponse({ user: null }, 200, cors);
      return jsonResponse({ user: found }, 200, cors);
    }

    if (method === 'GET' && path === '/api/users') {
      const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
      const city = (url.searchParams.get('city') ?? '').trim();
      const interest = (url.searchParams.get('interest') ?? '').trim();
      const onlineOnly = url.searchParams.get('onlineOnly') === 'true';
      const onlineMap = this.getOnlineUserMap();

      const rows = this.ctx.storage.sql
        .exec<{
          id: string;
          username: string;
          display_name: string;
          city: string;
          bio: string;
          avatar_seed: string;
          avatar_color: string;
          interests: string;
          visibility: string;
        }>('SELECT * FROM users ORDER BY updated_at DESC LIMIT 400')
        .toArray();

      const users: OnlineUserSummary[] = [];
      for (const r of rows) {
        if (r.visibility === 'private') continue;
        const onInfo = onlineMap.get(r.id);
        if (onlineOnly && !onInfo) continue;
        const interests = JSON.parse(r.interests || '[]') as InterestTag[];
        if (city && city !== 'Semua' && r.city !== city) continue;
        if (interest && interest !== 'Semua' && !interests.includes(interest as InterestTag)) continue;
        if (q) {
          const hay = `${r.display_name} ${r.username} ${r.city} ${r.bio}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        users.push({
          id: r.id,
          username: r.username,
          displayName: r.display_name,
          city: r.city,
          bio: r.bio,
          avatarSeed: r.avatar_seed,
          avatarColor: r.avatar_color,
          interests,
          online: Boolean(onInfo),
          activity: onInfo?.activity,
          activeGameId: onInfo?.activeGameId ?? null,
        });
      }
      users.sort((a, b) => Number(b.online) - Number(a.online) || a.displayName.localeCompare(b.displayName));
      return jsonResponse({ users: users.slice(0, 200) }, 200, cors);
    }

    if (method === 'GET' && path.startsWith('/api/social/')) {
      const uid = decodeURIComponent(path.slice('/api/social/'.length)).trim();
      if (!uid) return jsonResponse({ error: 'userId diperlukan.' }, 400, cors);
      return jsonResponse(this.buildSocialPayload(uid), 200, cors);
    }

    if (method === 'POST' && path === '/api/social/friend-request') {
      const body = (await request.json().catch(() => ({}))) as { fromUserId?: string; toUserId?: string };
      const from = String(body.fromUserId ?? '').trim();
      const to = String(body.toUserId ?? '').trim();
      if (!from || !to || from === to) return jsonResponse({ error: 'Data permintaan teman tidak valid.' }, 400, cors);

      const already = this.ctx.storage.sql
        .exec('SELECT 1 FROM friends WHERE user_id = ? AND friend_id = ?', from, to)
        .toArray();
      if (already.length > 0) return jsonResponse({ status: 'already-friends', ...this.buildSocialPayload(from) }, 200, cors);

      const rev = this.ctx.storage.sql
        .exec<{ id: string }>(
          "SELECT id FROM friend_requests WHERE from_user_id = ? AND to_user_id = ? AND status = 'pending'",
          to,
          from
        )
        .toArray();
      if (rev.length > 0) {
        const now = Date.now();
        this.ctx.storage.sql.exec("UPDATE friend_requests SET status = 'accepted' WHERE id = ?", rev[0].id);
        this.ctx.storage.sql.exec('INSERT OR IGNORE INTO friends (user_id, friend_id, created_at) VALUES (?, ?, ?)', from, to, now);
        this.ctx.storage.sql.exec('INSERT OR IGNORE INTO friends (user_id, friend_id, created_at) VALUES (?, ?, ?)', to, from, now);
        this.emitToUser(to, 'social:update', this.buildSocialPayload(to));
        return jsonResponse({ status: 'accepted', ...this.buildSocialPayload(from) }, 200, cors);
      }

      const dup = this.ctx.storage.sql
        .exec("SELECT id FROM friend_requests WHERE from_user_id = ? AND to_user_id = ? AND status = 'pending'", from, to)
        .toArray();
      if (dup.length === 0) {
        this.ctx.storage.sql.exec(
          "INSERT INTO friend_requests (id, from_user_id, to_user_id, status, created_at) VALUES (?, ?, ?, 'pending', ?)",
          `fr-${crypto.randomUUID().slice(0, 8)}`,
          from,
          to,
          Date.now()
        );
      }
      this.emitToUser(to, 'social:update', this.buildSocialPayload(to));
      return jsonResponse({ status: 'pending', ...this.buildSocialPayload(from) }, 201, cors);
    }

    if (method === 'POST' && path === '/api/social/friend-respond') {
      const body = (await request.json().catch(() => ({}))) as { requestId?: string; userId?: string; action?: string };
      const reqId = String(body.requestId ?? '');
      const uid = String(body.userId ?? '');
      const rows = this.ctx.storage.sql
        .exec<{ id: string; from_user_id: string; to_user_id: string }>(
          'SELECT id, from_user_id, to_user_id FROM friend_requests WHERE id = ? AND to_user_id = ?',
          reqId,
          uid
        )
        .toArray();
      if (rows.length === 0) return jsonResponse({ error: 'Permintaan pertemanan tidak ditemukan.' }, 404, cors);
      const r = rows[0];
      if (body.action === 'accept') {
        const now = Date.now();
        this.ctx.storage.sql.exec("UPDATE friend_requests SET status = 'accepted' WHERE id = ?", r.id);
        this.ctx.storage.sql.exec('INSERT OR IGNORE INTO friends (user_id, friend_id, created_at) VALUES (?, ?, ?)', r.from_user_id, r.to_user_id, now);
        this.ctx.storage.sql.exec('INSERT OR IGNORE INTO friends (user_id, friend_id, created_at) VALUES (?, ?, ?)', r.to_user_id, r.from_user_id, now);
      } else {
        this.ctx.storage.sql.exec("UPDATE friend_requests SET status = 'rejected' WHERE id = ?", r.id);
      }
      this.emitToUser(r.from_user_id, 'social:update', this.buildSocialPayload(r.from_user_id));
      return jsonResponse(this.buildSocialPayload(uid), 200, cors);
    }

    if (method === 'POST' && path === '/api/social/friend-remove') {
      const body = (await request.json().catch(() => ({}))) as { userId?: string; friendId?: string };
      const u = String(body.userId ?? '').trim();
      const f = String(body.friendId ?? '').trim();
      if (!u || !f) return jsonResponse({ error: 'Data tidak valid.' }, 400, cors);
      this.ctx.storage.sql.exec('DELETE FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)', u, f, f, u);
      this.emitToUser(f, 'social:update', this.buildSocialPayload(f));
      return jsonResponse(this.buildSocialPayload(u), 200, cors);
    }

    if (method === 'POST' && path === '/api/social/dm') {
      const body = (await request.json().catch(() => ({}))) as {
        fromUserId?: string;
        toUserId?: string;
        text?: string;
        roomInvite?: DirectMessage['roomInvite'];
        gameInvite?: DirectMessage['gameInvite'];
      };
      const from = String(body.fromUserId ?? '').trim();
      const to = String(body.toUserId ?? '').trim();
      const trimmed = String(body.text ?? '').trim().slice(0, 600);
      if (!from || !to || (!trimmed && !body.roomInvite && !body.gameInvite)) {
        return jsonResponse({ error: 'Pesan tidak boleh kosong.' }, 400, cors);
      }
      const msg: DirectMessage = {
        id: `dm-${crypto.randomUUID().slice(0, 8)}`,
        fromUserId: from,
        toUserId: to,
        text: trimmed || (body.roomInvite ? `Yuk gabung Voice Room ${body.roomInvite.roomName}!` : `Yuk mabar ${body.gameInvite?.gameTitle}!`),
        roomInvite: body.roomInvite,
        gameInvite: body.gameInvite,
        createdAt: Date.now(),
      };
      this.ctx.storage.sql.exec(
        'INSERT INTO direct_messages (id, from_user_id, to_user_id, text, room_invite, game_invite, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        msg.id,
        msg.fromUserId,
        msg.toUserId,
        msg.text,
        msg.roomInvite ? JSON.stringify(msg.roomInvite) : null,
        msg.gameInvite ? JSON.stringify(msg.gameInvite) : null,
        msg.createdAt
      );
      this.emitToUser(to, 'social:dm', msg);
      this.emitToUser(from, 'social:dm', msg);
      return jsonResponse({ message: msg }, 201, cors);
    }

    if (method === 'POST' && path === '/api/social/invite') {
      const body = (await request.json().catch(() => ({}))) as {
        fromUserId?: string;
        toUserId?: string;
        kind?: 'voice' | 'game';
        code?: string;
        name?: string;
        roomId?: string;
        gameId?: GameId;
      };
      const from = String(body.fromUserId ?? '').trim();
      const to = String(body.toUserId ?? '').trim();
      if (!from || !to || !body.code) return jsonResponse({ error: 'Data undangan tidak lengkap.' }, 400, cors);
      const sender = this.getUserById(from);
      const invite: RoomOrGameInvite = {
        id: `inv-${crypto.randomUUID().slice(0, 8)}`,
        kind: body.kind === 'game' ? 'game' : 'voice',
        fromUserId: from,
        fromDisplayName: sender?.displayName ?? 'Teman TEMU',
        fromAvatarSeed: sender?.avatarSeed ?? from,
        fromAvatarColor: sender?.avatarColor ?? '#C96B45',
        toUserId: to,
        roomId: body.roomId ? String(body.roomId) : undefined,
        gameId: body.gameId,
        code: String(body.code).trim().toUpperCase(),
        name: String(body.name ?? 'Room TEMU').slice(0, 100),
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
      this.ctx.storage.sql.exec(
        'INSERT INTO direct_messages (id, from_user_id, to_user_id, text, room_invite, game_invite, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        dm.id,
        dm.fromUserId,
        dm.toUserId,
        dm.text,
        dm.roomInvite ? JSON.stringify(dm.roomInvite) : null,
        dm.gameInvite ? JSON.stringify(dm.gameInvite) : null,
        dm.createdAt
      );
      this.emitToUser(to, 'social:invite', invite);
      this.emitToUser(to, 'social:dm', dm);
      this.emitToUser(from, 'social:dm', dm);
      return jsonResponse({ invite, message: dm }, 201, cors);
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
      if (data.userId) {
        session.userId = String(data.userId);
        if (data.profile && typeof data.profile === 'object') {
          this.upsertUser({ id: session.userId, ...(data.profile as Record<string, unknown>) });
        }
        this.broadcastPresence();
      }
      return;
    }
    if (event === 'room:invite-game') {
      const roomId = String(data.roomId ?? '');
      const code = String(data.code ?? '');
      const gameId = data.gameId as GameId | undefined;
      const gameTitle = String(data.gameTitle ?? gameId ?? 'Game TEMU');
      const room = this.rooms.get(roomId);
      if (!room || !session.userId || !code) return reply({ error: 'Data tidak lengkap.' });
      const sender = room.participants.find((p) => p.userId === session.userId);
      const msg: RoomMessage = {
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        roomId: room.id,
        userId: session.userId,
        username: sender?.username ?? 'host',
        displayName: sender?.displayName ?? 'Teman TEMU',
        text: `🎮 Mengajak main ${gameTitle}! Kode Game: ${code}`,
        createdAt: Date.now(),
        type: 'system',
      };
      const list = this.roomMessages.get(room.id) ?? [];
      list.push(msg);
      this.roomMessages.set(room.id, list);
      this.broadcastVoiceRoom(room.id, 'room:message', msg);
      this.broadcastVoiceRoom(room.id, 'room:game-invite', {
        id: `rinv-${crypto.randomUUID().slice(0, 8)}`,
        kind: 'game',
        fromUserId: session.userId,
        fromDisplayName: sender?.displayName ?? 'Teman TEMU',
        fromAvatarSeed: sender?.avatarSeed ?? session.userId,
        fromAvatarColor: sender?.avatarColor ?? '#C96B45',
        toUserId: 'room',
        roomId: room.id,
        gameId,
        code,
        name: gameTitle,
        createdAt: Date.now(),
      });
      return reply({ ok: true });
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

      const pendingKey = `${room.id}:${user.userId}`;
      const pendingTimer = this.pendingLeaveTimers.get(pendingKey);
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        this.pendingLeaveTimers.delete(pendingKey);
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
        const key = `${session.joinedRoomId}:${session.userId}`;
        const pendingTimer = this.pendingLeaveTimers.get(key);
        if (pendingTimer) {
          clearTimeout(pendingTimer);
          this.pendingLeaveTimers.delete(key);
        }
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
      const action = (data.action ?? {}) as { type: string; payload?: Record<string, unknown> };
      const res = this.gameEngine.handleAction(sessionId, session.userId, action);
      if (res.error || !res.session) return reply({ error: res.error });
      this.broadcastGameSession(sessionId, 'game:state', res.session);
      if (action.type === 'next-round' || res.secretsUpdated) this.sendGameSecrets(sessionId);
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
      return;
    }

    // ---- TemuKuy Photobooth Realtime Rooms (Couple & Group Mode) ----
    if (event === 'pb:create') {
      const user = data.user as { userId: string; displayName: string; avatarSeed?: string; avatarColor?: string } | undefined;
      if (!user?.userId) return reply({ error: 'Data pengguna diperlukan.' });
      const banMsg = this.getBanMessage(user.userId);
      if (banMsg) return reply({ error: banMsg });
      const rawCount = Number(data.captureCount);
      const safeCount: 1 | 2 | 4 | 6 =
        rawCount === 1 || rawCount === 2 || rawCount === 6 ? rawCount : 4;
      const res = this.photoboothEngine.createRoom(user, {
        mode: data.mode as PhotoboothMode | undefined,
        templateId: data.templateId as PhotoboothTemplateId | undefined,
        layoutId: data.layoutId as StripLayoutId | undefined,
        captureCount: safeCount,
      });
      if (res.error || !res.room) return reply({ error: res.error });
      session.userId = user.userId;
      session.joinedPhotoboothRoomId = res.room.id;
      return reply({ room: res.room });
    }

    if (event === 'pb:join') {
      const user = data.user as { userId: string; displayName: string; avatarSeed?: string; avatarColor?: string } | undefined;
      const codeOrId = String(data.roomCode ?? data.roomId ?? '');
      if (!codeOrId || !user?.userId) return reply({ error: 'Kode room Photobooth diperlukan.' });
      const banMsg = this.getBanMessage(user.userId);
      if (banMsg) return reply({ error: banMsg });
      const res = this.photoboothEngine.joinRoom(codeOrId, user);
      if (res.error || !res.room) return reply({ error: res.error });
      session.userId = user.userId;
      session.joinedPhotoboothRoomId = res.room.id;
      this.broadcastPhotoboothRoom(res.room.id, 'pb:state', res.room);
      return reply({ room: res.room });
    }

    if (event === 'pb:camera-status') {
      const roomId = String(data.roomId ?? session.joinedPhotoboothRoomId ?? '');
      if (!roomId || !session.userId) return reply({ error: 'Sesi room tidak aktif.' });
      const res = this.photoboothEngine.setCameraStatus(roomId, session.userId, data.status as CameraStatus);
      if (res.error || !res.room) return reply({ error: res.error });
      this.broadcastPhotoboothRoom(roomId, 'pb:state', res.room);
      return reply({ room: res.room });
    }

    if (event === 'pb:preview') {
      const roomId = String(data.roomId ?? session.joinedPhotoboothRoomId ?? '');
      if (!roomId || !session.userId) return;
      const res = this.photoboothEngine.updatePreviewFrame(roomId, session.userId, String(data.dataUrl ?? ''));
      if (res.previewUrl) {
        this.broadcastPhotoboothRoom(
          roomId,
          'pb:preview',
          { userId: session.userId, dataUrl: res.previewUrl },
          session.ws
        );
      }
      return;
    }

    if (event === 'pb:update-config') {
      const roomId = String(data.roomId ?? session.joinedPhotoboothRoomId ?? '');
      if (!roomId || !session.userId) return reply({ error: 'Sesi room tidak aktif.' });
      const rawCfgCount = Number(data.captureCount);
      const safeCfgCount: 1 | 2 | 4 | 6 | undefined =
        rawCfgCount === 1 || rawCfgCount === 2 || rawCfgCount === 4 || rawCfgCount === 6
          ? rawCfgCount
          : undefined;
      const res = this.photoboothEngine.updateConfig(roomId, session.userId, {
        templateId: data.templateId as PhotoboothTemplateId | undefined,
        layoutId: data.layoutId as StripLayoutId | undefined,
        captureCount: safeCfgCount,
      });
      if (res.error || !res.room) return reply({ error: res.error });
      this.broadcastPhotoboothRoom(roomId, 'pb:state', res.room);
      return reply({ room: res.room });
    }

    if (event === 'pb:start-countdown') {
      const roomId = String(data.roomId ?? session.joinedPhotoboothRoomId ?? '');
      if (!roomId || !session.userId) return reply({ error: 'Sesi room tidak aktif.' });
      const res = this.photoboothEngine.startSynchronizedCountdown(
        roomId,
        session.userId,
        typeof data.shotIndex === 'number' ? data.shotIndex : undefined,
        typeof data.countdownSec === 'number' ? data.countdownSec : 3
      );
      if (res.error || !res.room) return reply({ error: res.error });
      this.broadcastPhotoboothRoom(roomId, 'pb:state', res.room);
      return reply({ room: res.room });
    }

    if (event === 'pb:submit-shot') {
      const roomId = String(data.roomId ?? session.joinedPhotoboothRoomId ?? '');
      if (!roomId || !session.userId) return reply({ error: 'Sesi room tidak aktif.' });
      const res = this.photoboothEngine.submitShot(
        roomId,
        session.userId,
        Number(data.shotIndex ?? 0),
        String(data.dataUrl ?? '')
      );
      if (res.error || !res.room) return reply({ error: res.error });
      this.broadcastPhotoboothRoom(roomId, 'pb:state', res.room);
      return reply({ room: res.room });
    }

    if (event === 'pb:proceed-editor') {
      const roomId = String(data.roomId ?? session.joinedPhotoboothRoomId ?? '');
      if (!roomId || !session.userId) return reply({ error: 'Sesi room tidak aktif.' });
      const res = this.photoboothEngine.proceedToEditor(roomId, session.userId);
      if (res.error || !res.room) return reply({ error: res.error });
      this.broadcastPhotoboothRoom(roomId, 'pb:state', res.room);
      return reply({ room: res.room });
    }

    if (event === 'pb:restart-capture') {
      const roomId = String(data.roomId ?? session.joinedPhotoboothRoomId ?? '');
      if (!roomId || !session.userId) return reply({ error: 'Sesi room tidak aktif.' });
      const res = this.photoboothEngine.restartCapture(roomId, session.userId);
      if (res.error || !res.room) return reply({ error: res.error });
      this.broadcastPhotoboothRoom(roomId, 'pb:state', res.room);
      return reply({ room: res.room });
    }

    if (event === 'pb:sync-editor') {
      const roomId = String(data.roomId ?? session.joinedPhotoboothRoomId ?? '');
      if (!roomId || !session.userId) return reply({ error: 'Sesi room tidak aktif.' });
      const res = this.photoboothEngine.syncEditorState(
        roomId,
        session.userId,
        (data.editorState ?? {}) as Partial<PhotoboothEditorState>
      );
      if (res.error || !res.room) return reply({ error: res.error });
      this.broadcastPhotoboothRoom(roomId, 'pb:state', res.room);
      return reply({ room: res.room });
    }

    if (event === 'pb:leave') {
      const roomId = String(data.roomId ?? session.joinedPhotoboothRoomId ?? '');
      if (roomId && session.userId) {
        const res = this.photoboothEngine.leaveRoom(roomId, session.userId);
        if (session.joinedPhotoboothRoomId === roomId) session.joinedPhotoboothRoomId = null;
        if (res.room) this.broadcastPhotoboothRoom(roomId, 'pb:state', res.room);
      }
      return reply({ ok: true });
    }

    if (event === 'pb:close') {
      const roomId = String(data.roomId ?? session.joinedPhotoboothRoomId ?? '');
      if (!roomId || !session.userId) return reply({ error: 'Sesi room tidak aktif.' });
      const res = this.photoboothEngine.closeRoom(roomId, session.userId);
      if (!res.ok) return reply({ error: res.error });
      this.broadcastPhotoboothRoom(roomId, 'pb:closed', { roomId, reason: 'Room Photobooth ditutup oleh Host.' });
      for (const c of this.clients.values()) {
        if (c.joinedPhotoboothRoomId === roomId) c.joinedPhotoboothRoomId = null;
      }
      return reply({ ok: true });
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const stub = env.TEMU_HUB.getByName('temu-nusantara-hub');
    return stub.fetch(request);
  },
};
