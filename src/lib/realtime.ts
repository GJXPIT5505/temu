import { io } from 'socket.io-client';
import type {
  BannedAccount,
  CommunityEvent,
  DirectMessage,
  FlaggedAccountSummary,
  FriendRequestItem,
  GameId,
  LiveKitTokenResponse,
  LivePresenceStats,
  OnlineUserSummary,
  ReportStatus,
  RoomCapacity,
  RoomCategory,
  RoomOrGameInvite,
  InterestTag,
  SafetyReport,
  SaweriaDonation,
  UserProfile,
  VoiceRoom,
} from '../../shared/types';

export const SERVER_URL = import.meta.env.VITE_SERVER_URL?.trim() || '';

type Listener = (...args: any[]) => void;

export interface RealtimeSocket {
  connected: boolean;
  on(event: string, listener: Listener): void;
  off(event: string, listener?: Listener): void;
  emit(event: string, ...args: any[]): void;
}

/**
 * Lightweight native WebSocket adapter matching the Socket.IO client surface
 * so the frontend works seamlessly against Cloudflare Workers Durable Objects (/ws).
 */
class WorkerWebSocketClient implements RealtimeSocket {
  private ws: WebSocket | null = null;
  private listeners = new Map<string, Set<Listener>>();
  private pendingAcks = new Map<string, Listener>();
  private queue: string[] = [];
  private wsUrl: string;
  private reconnectTimer: number | null = null;
  public connected = false;

  constructor(baseUrl: string) {
    const httpUrl = baseUrl.replace(/\/+$/, '');
    this.wsUrl = httpUrl.replace(/^http/i, 'ws') + '/ws';
    this.connect();
  }

  private connect() {
    try {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        this.connected = true;
        while (this.queue.length > 0 && ws.readyState === WebSocket.OPEN) {
          ws.send(this.queue.shift()!);
        }
        this.dispatch('connect');
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as { event: string; data: unknown; ackId?: string };
          if (msg.event === '__ack__' && msg.ackId) {
            const cb = this.pendingAcks.get(msg.ackId);
            if (cb) {
              this.pendingAcks.delete(msg.ackId);
              cb(msg.data);
            }
            return;
          }
          this.dispatch(msg.event, msg.data);
        } catch {
          // ignore malformed frame
        }
      };

      ws.onclose = () => {
        const wasConnected = this.connected;
        this.connected = false;
        this.ws = null;
        if (wasConnected) this.dispatch('disconnect');
        if (this.reconnectTimer === null) {
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            this.connect();
          }, 2000);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      // retry on next timer
    }
  }

  private dispatch(event: string, ...args: unknown[]) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) fn(...args);
  }

  on(event: string, listener: Listener) {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener);
  }

  off(event: string, listener?: Listener) {
    if (!listener) {
      this.listeners.delete(event);
      return;
    }
    this.listeners.get(event)?.delete(listener);
  }

  emit(event: string, ...args: any[]) {
    let payload: unknown = {};
    let cb: Listener | undefined;
    if (args.length === 1 && typeof args[0] === 'function') {
      cb = args[0];
    } else if (args.length >= 1) {
      payload = args[0];
      if (typeof args[1] === 'function') cb = args[1];
    }

    let ackId: string | undefined;
    if (cb) {
      ackId = `ack-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      this.pendingAcks.set(ackId, cb);
    }

    const frame = JSON.stringify(ackId ? { event, data: payload, ackId } : { event, data: payload });
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(frame);
    } else {
      if (this.queue.length < 40) this.queue.push(frame);
    }
  }
}

let socketInstance: RealtimeSocket | null = null;

function isWorkerBackend(url: string): boolean {
  return Boolean(url && !url.includes('localhost') && !url.includes('127.0.0.1'));
}

export function getSocket(): RealtimeSocket {
  if (!socketInstance) {
    if (isWorkerBackend(SERVER_URL)) {
      socketInstance = new WorkerWebSocketClient(SERVER_URL);
    } else {
      socketInstance = io(SERVER_URL || window.location.origin, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
      }) as unknown as RealtimeSocket;
    }
  }
  return socketInstance;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${SERVER_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || data.message || `HTTP ${res.status}`);
  }
  return data as T;
}

export async function fetchServerHealth(): Promise<{
  ok: boolean;
  livekitConfigured: boolean;
  activeRooms: number;
  presence?: LivePresenceStats;
}> {
  return apiFetch('/api/health');
}

export async function fetchRoomsApi(filters?: {
  category?: string;
  language?: string;
  interest?: string;
  visibility?: string;
}): Promise<VoiceRoom[]> {
  const params = new URLSearchParams();
  if (filters?.category && filters.category !== 'Semua') params.set('category', filters.category);
  if (filters?.language && filters.language !== 'Semua') params.set('language', filters.language);
  if (filters?.interest && filters.interest !== 'Semua') params.set('interest', filters.interest);
  if (filters?.visibility && filters.visibility !== 'Semua') params.set('visibility', filters.visibility);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const data = await apiFetch<{ rooms: VoiceRoom[] }>(`/api/rooms${qs}`);
  return data.rooms;
}

export async function createRoomApi(payload: {
  name: string;
  description: string;
  category: RoomCategory;
  capacity: RoomCapacity;
  isPrivate: boolean;
  language: string;
  interests: InterestTag[];
  openMic: boolean;
  host: {
    userId: string;
    username: string;
    displayName: string;
    city: string;
    avatarSeed: string;
    avatarColor: string;
  };
}): Promise<VoiceRoom> {
  const data = await apiFetch<{ room: VoiceRoom }>('/api/rooms', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.room;
}

export async function joinRoomByCodeApi(code: string, userId: string): Promise<VoiceRoom> {
  const data = await apiFetch<{ room: VoiceRoom }>('/api/rooms/join-code', {
    method: 'POST',
    body: JSON.stringify({ code, userId }),
  });
  return data.room;
}

export async function requestLiveKitTokenApi(payload: {
  roomId: string;
  roomCode?: string;
  userId: string;
  displayName: string;
  listenOnly: boolean;
}): Promise<LiveKitTokenResponse> {
  return apiFetch<LiveKitTokenResponse>('/api/livekit/token', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function upsertUserApi(user: UserProfile): Promise<void> {
  await apiFetch('/api/users/upsert', {
    method: 'POST',
    body: JSON.stringify({
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      city: user.city,
      bio: user.bio,
      avatarSeed: user.avatarSeed,
      avatarColor: user.avatarColor,
      interests: user.interests,
      visibility: user.visibility,
      stats: user.stats,
    }),
  });
}

export async function fetchUserByIdApi(userId: string): Promise<UserProfile | null> {
  const data = await apiFetch<{ user: UserProfile | null }>(`/api/users/${encodeURIComponent(userId)}`);
  return data.user ?? null;
}

export async function registerAccountApi(payload: {
  username: string;
  password: string;
  displayName: string;
  city: string;
  interests: InterestTag[];
  avatarSeed?: string;
  avatarColor?: string;
}): Promise<UserProfile> {
  const data = await apiFetch<{ user: UserProfile }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.user;
}

export async function loginAccountApi(username: string, password: string): Promise<UserProfile> {
  const data = await apiFetch<{ user: UserProfile }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  return data.user;
}

export async function fetchUsersApi(filters?: {
  q?: string;
  city?: string;
  interest?: string;
  onlineOnly?: boolean;
}): Promise<OnlineUserSummary[]> {
  const params = new URLSearchParams();
  if (filters?.q?.trim()) params.set('q', filters.q.trim());
  if (filters?.city && filters.city !== 'Semua') params.set('city', filters.city);
  if (filters?.interest && filters.interest !== 'Semua') params.set('interest', filters.interest);
  if (filters?.onlineOnly) params.set('onlineOnly', 'true');
  const qs = params.toString() ? `?${params.toString()}` : '';
  const data = await apiFetch<{ users: OnlineUserSummary[] }>(`/api/users${qs}`);
  return data.users;
}

export interface SocialPayload {
  friendIds: string[];
  friendRequests: FriendRequestItem[];
  sentRequestUserIds: string[];
  directMessages: DirectMessage[];
}

export async function fetchSocialApi(userId: string): Promise<SocialPayload> {
  return apiFetch<SocialPayload>(`/api/social/${encodeURIComponent(userId)}`);
}

export async function sendFriendRequestApi(fromUserId: string, toUserId: string): Promise<SocialPayload & { status: string }> {
  return apiFetch('/api/social/friend-request', {
    method: 'POST',
    body: JSON.stringify({ fromUserId, toUserId }),
  });
}

export async function respondFriendRequestApi(
  requestId: string,
  userId: string,
  action: 'accept' | 'reject'
): Promise<SocialPayload> {
  return apiFetch('/api/social/friend-respond', {
    method: 'POST',
    body: JSON.stringify({ requestId, userId, action }),
  });
}

export async function removeFriendApi(userId: string, friendId: string): Promise<SocialPayload> {
  return apiFetch('/api/social/friend-remove', {
    method: 'POST',
    body: JSON.stringify({ userId, friendId }),
  });
}

export async function sendDirectMessageApi(payload: {
  fromUserId: string;
  toUserId: string;
  text: string;
  roomInvite?: DirectMessage['roomInvite'];
  gameInvite?: DirectMessage['gameInvite'];
}): Promise<{ message: DirectMessage }> {
  return apiFetch('/api/social/dm', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function sendRoomOrGameInviteApi(payload: {
  fromUserId: string;
  toUserId: string;
  kind: 'voice' | 'game';
  code: string;
  name: string;
  roomId?: string;
  gameId?: GameId;
}): Promise<{ invite: RoomOrGameInvite; message: DirectMessage }> {
  return apiFetch('/api/social/invite', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchEventsApi(): Promise<CommunityEvent[]> {
  const data = await apiFetch<{ events: CommunityEvent[] }>('/api/events');
  return data.events ?? [];
}

export async function createEventApi(payload: {
  title: string;
  schedule: string;
  host: string;
  hostId: string;
  category: RoomCategory;
  gameId?: GameId | null;
  tag: string;
}): Promise<CommunityEvent> {
  const data = await apiFetch<{ event: CommunityEvent }>('/api/events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.event;
}

export async function toggleJoinEventApi(eventId: string, userId: string): Promise<CommunityEvent> {
  const data = await apiFetch<{ event: CommunityEvent }>(`/api/events/${encodeURIComponent(eventId)}/join`, {
    method: 'POST',
    body: JSON.stringify({ userId }),
  });
  return data.event;
}

export async function deleteEventApi(eventId: string, userId: string): Promise<void> {
  await apiFetch(`/api/events/${encodeURIComponent(eventId)}?userId=${encodeURIComponent(userId)}`, {
    method: 'DELETE',
  });
}

export async function fetchRecentDonationsApi(): Promise<SaweriaDonation[]> {
  const data = await apiFetch<{ donations: SaweriaDonation[] }>('/api/saweria/recent');
  return data.donations ?? [];
}

export async function submitSafetyReportApi(payload: {
  reporterId: string;
  reporterName: string;
  targetUserId: string;
  targetDisplayName: string;
  roomId?: string;
  reason: string;
  details: string;
}): Promise<{ message: string; report: SafetyReport }> {
  return apiFetch('/api/reports', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ===================== PENGELOLA / ADMIN MODERATION API =====================
export interface AdminOverviewResponse {
  reports: SafetyReport[];
  flaggedAccounts: FlaggedAccountSummary[];
  bannedAccounts: BannedAccount[];
  stats: {
    totalReports: number;
    openReports: number;
    reviewedReports: number;
    resolvedReports: number;
    bannedCount: number;
    activeRooms: number;
  };
  supabaseSynced: boolean;
  storageMode: string;
}

export async function verifyAdminKeyApi(adminKey: string): Promise<{
  ok: boolean;
  supabaseSynced: boolean;
  usingDefaultDevKey: boolean;
}> {
  return apiFetch('/api/admin/verify', {
    method: 'POST',
    headers: { 'x-admin-key': adminKey },
  });
}

export async function fetchAdminOverviewApi(adminKey: string): Promise<AdminOverviewResponse> {
  return apiFetch('/api/admin/overview', {
    headers: { 'x-admin-key': adminKey },
  });
}

export async function updateAdminReportApi(
  adminKey: string,
  reportId: string,
  patch: { status?: ReportStatus; adminNote?: string; actionTaken?: SafetyReport['actionTaken'] }
): Promise<{ report: SafetyReport }> {
  return apiFetch(`/api/admin/reports/${encodeURIComponent(reportId)}`, {
    method: 'PATCH',
    headers: { 'x-admin-key': adminKey },
    body: JSON.stringify(patch),
  });
}

export async function adminBanUserApi(
  adminKey: string,
  payload: { userId: string; displayName: string; reason: string }
): Promise<{ banned: BannedAccount; message: string }> {
  return apiFetch('/api/admin/ban', {
    method: 'POST',
    headers: { 'x-admin-key': adminKey },
    body: JSON.stringify(payload),
  });
}

export async function adminUnbanUserApi(adminKey: string, userId: string): Promise<{ ok: boolean; message: string }> {
  return apiFetch('/api/admin/unban', {
    method: 'POST',
    headers: { 'x-admin-key': adminKey },
    body: JSON.stringify({ userId }),
  });
}
