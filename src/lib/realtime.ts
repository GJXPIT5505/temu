import { io, type Socket } from 'socket.io-client';
import type {
  BannedAccount,
  FlaggedAccountSummary,
  LiveKitTokenResponse,
  ReportStatus,
  RoomCapacity,
  RoomCategory,
  InterestTag,
  SafetyReport,
  VoiceRoom,
} from '../../shared/types';

export const SERVER_URL = import.meta.env.VITE_SERVER_URL?.trim() || '';

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(SERVER_URL || window.location.origin, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });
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
