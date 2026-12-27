import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import type {
  CommunityEvent,
  DirectMessage,
  FriendRequestItem,
  GameId,
  InterestTag,
  LivePresenceStats,
  OnlineUserSummary,
  RoomCategory,
  RoomMessage,
  RoomOrGameInvite,
  SaweriaDonation,
  UserProfile,
  VoiceRoom,
} from '../../shared/types';
import {
  createEventApi,
  deleteEventApi,
  fetchEventsApi,
  fetchRecentDonationsApi,
  fetchRoomsApi,
  fetchServerHealth,
  fetchSocialApi,
  fetchUserByIdApi,
  fetchUsersApi,
  getSocket,
  joinRoomByCodeApi,
  loginAccountApi,
  registerAccountApi,
  removeFriendApi,
  respondFriendRequestApi,
  sendDirectMessageApi,
  sendFriendRequestApi,
  sendRoomOrGameInviteApi,
  toggleJoinEventApi,
  upsertUserApi,
} from '../lib/realtime';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { TemuVoiceClient, type VoiceConnectionState } from '../lib/voice';

export type AppRoute =
  | 'landing'
  | 'home'
  | 'games'
  | 'photobooth'
  | 'rooms'
  | 'explore'
  | 'friends'
  | 'profile'
  | 'admin';

type PendingInviteLink =
  | { kind: 'voice'; code: string }
  | { kind: 'game'; gameId: GameId; code: string };

interface TemuContextValue {
  route: AppRoute;
  setRoute: (r: AppRoute) => void;
  user: UserProfile | null;
  authMode: 'supabase' | 'local';
  serverOnline: boolean;
  livekitConfigured: boolean;
  liveStats: LivePresenceStats;
  rooms: VoiceRoom[];
  refreshRooms: () => Promise<void>;
  // Persistent Active Voice Room + LiveKit WebRTC state (survives route changes!)
  activeRoom: VoiceRoom | null;
  activeRoomCode?: string;
  roomMessages: RoomMessage[];
  voiceStatus: VoiceConnectionState;
  micActive: boolean;
  micError: string | null;
  clearMicError: () => void;
  localLevel: number;
  listenOnly: boolean;
  handRaised: boolean;
  requestedSpeak: boolean;
  voiceVolume: number;
  activeSpeakers: string[];
  openVoiceRoom: (room: VoiceRoom, roomCode?: string) => void;
  joinVoiceRoomByCode: (code: string) => Promise<string | null>;
  closeVoiceRoom: () => void;
  toggleMic: () => Promise<void>;
  toggleListenOnly: () => Promise<void>;
  toggleHand: () => void;
  toggleRequestSpeak: () => void;
  setVoiceVolume: (v: number) => void;
  sendRoomChat: (text: string) => Promise<string | null>;
  moderateRoom: (action: string, targetUserId?: string, value?: boolean) => void;
  broadcastGameToVoiceRoom: (gameId: GameId, gameTitle: string, code: string) => void;
  // Games & Invite Link Auto-Join
  activeGameId: GameId | null;
  pendingGameJoinCode: string | null;
  clearPendingGameJoinCode: () => void;
  setActiveGameSessionCode: (code: string | null) => void;
  openGame: (gameId: GameId) => void;
  openGameWithCode: (gameId: GameId, code: string) => void;
  closeGame: () => void;
  // Photobooth Invite Link Auto-Join
  pendingPhotoboothCode: string | null;
  clearPendingPhotoboothCode: () => void;
  // Auth & Profile
  showAuthModal: boolean;
  setShowAuthModal: (open: boolean) => void;
  registerAccount: (data: {
    displayName: string;
    username: string;
    password: string;
    city: string;
    interests: InterestTag[];
    ageVerified13Plus: boolean;
    avatarSeed?: string;
    avatarColor?: string;
  }) => Promise<string | null>;
  loginAccount: (username: string, password: string) => Promise<string | null>;
  loginSupabaseEmail: (email: string, password: string, mode: 'signin' | 'signup', displayName?: string) => Promise<string | null>;
  loginSupabaseGoogle: () => Promise<string | null>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => void;
  recordGameResult: (won: boolean) => void;
  // Social: Real Users, Online Modal, Friends, Requests, DMs, Invites
  communityUsers: OnlineUserSummary[];
  onlineUsers: OnlineUserSummary[];
  refreshUsers: (q?: string) => Promise<void>;
  showOnlineModal: boolean;
  setShowOnlineModal: (open: boolean) => void;
  friendIds: string[];
  sentRequestUserIds: string[];
  followingIds: string[];
  blockedIds: string[];
  friendRequests: FriendRequestItem[];
  directMessages: DirectMessage[];
  incomingInvites: RoomOrGameInvite[];
  dismissInvite: (inviteId: string) => void;
  acceptInvite: (invite: RoomOrGameInvite) => Promise<void>;
  sendInviteToFriend: (
    toUserId: string,
    payload: { kind: 'voice' | 'game'; code: string; name: string; roomId?: string; gameId?: GameId }
  ) => Promise<boolean>;
  toggleFollow: (userId: string) => void;
  sendFriendRequest: (userId: string) => Promise<void>;
  acceptFriendRequest: (reqId: string) => Promise<void>;
  rejectFriendRequest: (reqId: string) => Promise<void>;
  removeFriend: (userId: string) => Promise<void>;
  blockUser: (userId: string) => void;
  unblockUser: (userId: string) => void;
  sendDirectMessage: (
    toUserId: string,
    text: string,
    roomInvite?: DirectMessage['roomInvite'],
    gameInvite?: DirectMessage['gameInvite']
  ) => Promise<void>;
  // Safety Modals & Saweria
  reportTarget: { userId: string; displayName: string; roomId?: string } | null;
  setReportTarget: (t: { userId: string; displayName: string; roomId?: string } | null) => void;
  showGuidelines: boolean;
  setShowGuidelines: (open: boolean) => void;
  showSaweriaModal: boolean;
  setShowSaweriaModal: (open: boolean) => void;
  recentDonations: SaweriaDonation[];
  liveDonationToast: SaweriaDonation | null;
  dismissDonationToast: () => void;
  // Real-time Community Events
  communityEvents: CommunityEvent[];
  createCommunityEvent: (payload: {
    title: string;
    schedule: string;
    tag: string;
    category: RoomCategory;
    gameId?: GameId | null;
  }) => Promise<string | null>;
  toggleJoinCommunityEvent: (eventId: string) => Promise<void>;
  deleteCommunityEvent: (eventId: string) => Promise<void>;
}

const STORAGE_KEY = 'temu_profile_v1';
const LOCAL_PREFS_KEY = 'temu_local_social_prefs_v2';
const PENDING_INVITE_KEY = 'temu_pending_invite_v1';
const NAV_SESSION_KEY = 'temu_nav_session_v1';
const VALID_ROUTES = new Set<AppRoute>([
  'landing',
  'home',
  'games',
  'photobooth',
  'rooms',
  'explore',
  'friends',
  'profile',
  'admin',
]);

function readInitialPhotoboothCode(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const pb = params.get('pb')?.trim();
    return pb ? pb.toUpperCase() : null;
  } catch {
    return null;
  }
}

function isPhotoboothPath(): boolean {
  try {
    return window.location.pathname.toLowerCase().startsWith('/photobooth') || Boolean(readInitialPhotoboothCode());
  } catch {
    return false;
  }
}

interface SavedNavSession {
  route: AppRoute;
  activeRoomCode?: string | null;
  activeGameId?: GameId | null;
  activeGameSessionCode?: string | null;
}

function readSavedNavSession(): SavedNavSession | null {
  try {
    const raw = sessionStorage.getItem(NAV_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedNavSession>;
    if (!parsed.route || !VALID_ROUTES.has(parsed.route)) return null;
    return {
      route: parsed.route,
      activeRoomCode: parsed.activeRoomCode ?? null,
      activeGameId: parsed.activeGameId ?? null,
      activeGameSessionCode: parsed.activeGameSessionCode ?? null,
    };
  } catch {
    return null;
  }
}
const LEGACY_DUMMY_IDS = new Set([
  'usr-nadia',
  'usr-bagas',
  'usr-chika',
  'usr-daffa',
  'usr-salsa',
  'usr-raka',
  'usr-tania',
]);

function readUrlInvite(): PendingInviteLink | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const roomCode = params.get('room')?.trim();
    const gameId = params.get('game')?.trim() as GameId | null;
    const gameCode = params.get('code')?.trim();
    if (gameId && gameCode) {
      return { kind: 'game', gameId, code: gameCode.toUpperCase() };
    }
    if (roomCode) {
      return { kind: 'voice', code: roomCode.toUpperCase() };
    }
    const saved = sessionStorage.getItem(PENDING_INVITE_KEY);
    if (saved) return JSON.parse(saved) as PendingInviteLink;
  } catch {
    // ignore
  }
  return null;
}

const TemuContext = createContext<TemuContextValue | null>(null);

export function TemuProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as UserProfile) : null;
    } catch {
      return null;
    }
  });
  const initialNavRef = useRef<SavedNavSession | null>(readSavedNavSession());
  const [route, setRouteState] = useState<AppRoute>(() => {
    if (isPhotoboothPath()) return 'photobooth';
    const hasUser = (() => {
      try {
        return Boolean(localStorage.getItem(STORAGE_KEY));
      } catch {
        return false;
      }
    })();
    const saved = initialNavRef.current;
    if (saved && saved.route !== 'landing') return saved.route;
    return hasUser ? 'home' : 'landing';
  });

  const setRoute = useCallback((next: AppRoute | ((prev: AppRoute) => AppRoute)) => {
    setRouteState((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      try {
        if (resolved === 'photobooth') {
          if (!window.location.pathname.startsWith('/photobooth')) {
            window.history.pushState({ route: 'photobooth' }, '', '/photobooth');
          }
        } else if (window.location.pathname.startsWith('/photobooth')) {
          window.history.pushState({ route: resolved }, '', '/');
        }
      } catch {
        // ignore history errors in sandboxed iframes
      }
      return resolved;
    });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname.toLowerCase().startsWith('/photobooth')) {
        setRouteState('photobooth');
      } else {
        setRouteState((prev) => (prev === 'photobooth' ? 'home' : prev));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [authMode, setAuthMode] = useState<'supabase' | 'local'>(isSupabaseConfigured ? 'supabase' : 'local');
  const [serverOnline, setServerOnline] = useState(false);
  const [livekitConfigured, setLivekitConfigured] = useState(false);
  const [liveStats, setLiveStats] = useState<LivePresenceStats>({
    onlineCount: 0,
    inRoomsCount: 0,
    playingCount: 0,
    onlineUsers: [],
  });
  const [rooms, setRooms] = useState<VoiceRoom[]>([]);
  const [communityUsers, setCommunityUsers] = useState<OnlineUserSummary[]>([]);
  const [showOnlineModal, setShowOnlineModal] = useState(false);

  // Persistent Voice Room + LiveKit state
  const [activeRoom, setActiveRoom] = useState<VoiceRoom | null>(null);
  const [activeRoomCode, setActiveRoomCode] = useState<string | undefined>(undefined);
  const [roomMessages, setRoomMessages] = useState<RoomMessage[]>([]);
  const [voiceStatus, setVoiceStatus] = useState<VoiceConnectionState>('idle');
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [localLevel, setLocalLevel] = useState(0);
  const [listenOnly, setListenOnly] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [requestedSpeak, setRequestedSpeak] = useState(false);
  const [voiceVolume, setVoiceVolumeState] = useState(85);
  const [activeSpeakers, setActiveSpeakers] = useState<string[]>([]);
  const voiceClientRef = useRef<TemuVoiceClient | null>(null);
  const activeRoomIdRef = useRef<string | null>(null);

  // Games & Invite Link Auto-Join (restores active game & MP session on browser refresh!)
  const [activeGameId, setActiveGameId] = useState<GameId | null>(() => initialNavRef.current?.activeGameId ?? null);
  const [activeGameSessionCode, setActiveGameSessionCode] = useState<string | null>(
    () => initialNavRef.current?.activeGameSessionCode ?? null
  );
  const [pendingGameJoinCode, setPendingGameJoinCode] = useState<string | null>(
    () => initialNavRef.current?.activeGameSessionCode ?? null
  );
  const [pendingPhotoboothCode, setPendingPhotoboothCode] = useState<string | null>(() => {
    const code = readInitialPhotoboothCode();
    if (code) {
      try {
        window.history.replaceState({}, '', '/photobooth');
      } catch {
        // ignore
      }
    }
    return code;
  });
  const [pendingInvite, setPendingInvite] = useState<PendingInviteLink | null>(() => readUrlInvite());
  const restoredRoomOnceRef = useRef(false);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ userId: string; displayName: string; roomId?: string } | null>(
    null
  );
  const [showGuidelines, setShowGuidelines] = useState(false);
  const [showSaweriaModal, setShowSaweriaModal] = useState(false);
  const [recentDonations, setRecentDonations] = useState<SaweriaDonation[]>([]);
  const [liveDonationToast, setLiveDonationToast] = useState<SaweriaDonation | null>(null);
  const [communityEvents, setCommunityEvents] = useState<CommunityEvent[]>([]);

  // Real Social State (backed by server/worker, zero dummy NPCs)
  const [friendIds, setFriendIds] = useState<string[]>([]);
  const [sentRequestUserIds, setSentRequestUserIds] = useState<string[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequestItem[]>([]);
  const [directMessages, setDirectMessages] = useState<DirectMessage[]>([]);
  const [incomingInvites, setIncomingInvites] = useState<RoomOrGameInvite[]>([]);

  const [localSocialPrefs, setLocalSocialPrefs] = useState<{ followingIds: string[]; blockedIds: string[] }>(() => {
    try {
      // Remove legacy dummy social cache if present
      localStorage.removeItem('temu_social_v1');
      const raw = localStorage.getItem(LOCAL_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { followingIds?: string[]; blockedIds?: string[] };
        return {
          followingIds: (parsed.followingIds ?? []).filter((id) => !LEGACY_DUMMY_IDS.has(id)),
          blockedIds: (parsed.blockedIds ?? []).filter((id) => !LEGACY_DUMMY_IDS.has(id)),
        };
      }
    } catch {
      // ignore
    }
    return { followingIds: [], blockedIds: [] };
  });

  useEffect(() => {
    try {
      if (user) localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(localSocialPrefs));
    } catch {
      // ignore
    }
  }, [localSocialPrefs]);

  // Persist current route, active room code & active game across browser refreshes
  useEffect(() => {
    try {
      const payload: SavedNavSession = {
        route,
        activeRoomCode: activeRoomCode ?? null,
        activeGameId,
        activeGameSessionCode,
      };
      sessionStorage.setItem(NAV_SESSION_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }, [route, activeRoomCode, activeGameId, activeGameSessionCode]);

  // Persist pending invite across OAuth redirects
  useEffect(() => {
    try {
      if (pendingInvite) sessionStorage.setItem(PENDING_INVITE_KEY, JSON.stringify(pendingInvite));
      else sessionStorage.removeItem(PENDING_INVITE_KEY);
    } catch {
      // ignore
    }
  }, [pendingInvite]);

  // Sync Supabase Auth session (Google / Email) & ALWAYS hydrate existing profile from server first!
  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;

    const hydrateFromSupabaseUser = async (u: { id: string; email?: string; user_metadata?: Record<string, unknown> }) => {
      if (cancelled) return;
      setAuthMode('supabase');
      try {
        const remote = await fetchUserByIdApi(u.id);
        if (cancelled) return;
        if (remote) {
          setUser((prev) => ({
            ...remote,
            roomHistory: prev?.id === u.id ? prev.roomHistory : [],
          }));
          setRoute((r) => (r === 'landing' ? 'home' : r));
          return;
        }
      } catch {
        // offline fallback below
      }

      if (cancelled) return;
      const fallback: UserProfile = {
        id: u.id,
        username: (u.user_metadata?.username as string) || u.email?.split('@')[0] || 'teman_temu',
        displayName:
          (u.user_metadata?.display_name as string) ||
          (u.user_metadata?.full_name as string) ||
          u.email?.split('@')[0] ||
          'Teman TEMU',
        city: 'Jakarta',
        bio: 'Senang nongkrong & mabar di TEMU Nusantara!',
        avatarSeed: u.id,
        avatarColor: '#C96B45',
        interests: ['Gaming', 'Random Talk', 'Musik'],
        online: true,
        visibility: 'public',
        ageVerified13Plus: true,
        stats: { gamesPlayed: 0, gamesWon: 0, roomsHosted: 0, voiceMinutes: 0 },
        roomHistory: [],
      };
      setUser((prev) => (prev?.id === u.id ? prev : fallback));
      upsertUserApi(fallback).catch(() => {});
      setRoute((r) => (r === 'landing' ? 'home' : r));
    };

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) void hydrateFromSupabaseUser(data.session.user);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        void hydrateFromSupabaseUser(session.user);
      }
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const refreshRooms = useCallback(async () => {
    try {
      const [health, list] = await Promise.all([fetchServerHealth(), fetchRoomsApi({ visibility: 'public' })]);
      setServerOnline(health.ok);
      setLivekitConfigured(health.livekitConfigured);
      if (health.presence) setLiveStats(health.presence);
      setRooms(list);
    } catch {
      setServerOnline(false);
    }
  }, []);

  const refreshUsers = useCallback(async (q?: string) => {
    try {
      const list = await fetchUsersApi(q ? { q } : undefined);
      setCommunityUsers(list);
    } catch {
      // ignore offline
    }
  }, []);

  const refreshSocial = useCallback(async (uid: string) => {
    try {
      const data = await fetchSocialApi(uid);
      setFriendIds(data.friendIds ?? []);
      setFriendRequests(data.friendRequests ?? []);
      setSentRequestUserIds(data.sentRequestUserIds ?? []);
      setDirectMessages(data.directMessages ?? []);
    } catch {
      // ignore offline
    }
  }, []);

  // Disconnect voice cleanly helper
  const disconnectVoiceSession = useCallback(() => {
    if (activeRoomIdRef.current) {
      getSocket().emit('room:leave');
      activeRoomIdRef.current = null;
    }
    voiceClientRef.current?.disconnect();
    voiceClientRef.current = null;
    setActiveRoom(null);
    setActiveRoomCode(undefined);
    setRoomMessages([]);
    setVoiceStatus('idle');
    setMicActive(false);
    setMicError(null);
    setLocalLevel(0);
    setListenOnly(false);
    setHandRaised(false);
    setRequestedSpeak(false);
    setActiveSpeakers([]);
  }, []);

  // Global realtime socket subscriptions (Rooms, Presence, Persistent Voice Room, Social, Invites)
  useEffect(() => {
    refreshRooms();
    refreshUsers();
    fetchRecentDonationsApi()
      .then((list) => setRecentDonations(list))
      .catch(() => {});
    fetchEventsApi()
      .then((list) => setCommunityEvents(list))
      .catch(() => {});
    const socket = getSocket();

    const onSnapshot = (list: VoiceRoom[]) => setRooms(list);
    const onPresence = (stats: LivePresenceStats) => {
      if (stats && typeof stats.onlineCount === 'number') {
        setLiveStats(stats);
        if (stats.onlineUsers) {
          setCommunityUsers((prev) => {
            const onlineSet = new Map(stats.onlineUsers!.map((u) => [u.id, u]));
            const merged = new Map<string, OnlineUserSummary>();
            for (const u of prev) {
              const live = onlineSet.get(u.id);
              merged.set(u.id, live ? { ...u, ...live, online: true } : { ...u, online: false, activity: undefined });
            }
            for (const u of stats.onlineUsers!) {
              merged.set(u.id, { ...merged.get(u.id), ...u, online: true });
            }
            return Array.from(merged.values());
          });
        }
      }
    };
    const onConnect = () => {
      setServerOnline(true);
      socket.emit('rooms:subscribe');
      if (user) {
        socket.emit('game:identify', {
          userId: user.id,
          profile: {
            username: user.username,
            displayName: user.displayName,
            city: user.city,
            bio: user.bio,
            avatarSeed: user.avatarSeed,
            avatarColor: user.avatarColor,
            interests: user.interests,
            visibility: user.visibility,
          },
        });
        void refreshSocial(user.id);
      }
    };
    const onDisconnect = () => setServerOnline(false);
    const onAccountBanned = (data: { reason: string }) => {
      disconnectVoiceSession();
      setActiveGameId(null);
      alert(`Akun kamu telah ditangguhkan oleh Pengelola TEMU.\nAlasan: ${data.reason}`);
    };
    const onRoomState = (updated: VoiceRoom) => {
      if (activeRoomIdRef.current === updated.id) {
        setActiveRoom(updated);
      }
    };
    const onRoomMessage = (msg: RoomMessage) => {
      if (activeRoomIdRef.current === msg.roomId) {
        setRoomMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    };
    const onRoomKicked = (data: { reason: string }) => {
      disconnectVoiceSession();
      alert(data.reason);
    };
    const onSocialUpdate = (payload: {
      friendIds: string[];
      friendRequests: FriendRequestItem[];
      sentRequestUserIds: string[];
      directMessages?: DirectMessage[];
    }) => {
      if (payload.friendIds) setFriendIds(payload.friendIds);
      if (payload.friendRequests) setFriendRequests(payload.friendRequests);
      if (payload.sentRequestUserIds) setSentRequestUserIds(payload.sentRequestUserIds);
      if (payload.directMessages) setDirectMessages(payload.directMessages);
      void refreshUsers();
    };
    const onSocialDm = (msg: DirectMessage) => {
      setDirectMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    };
    const onSocialInvite = (invite: RoomOrGameInvite) => {
      if (invite.fromUserId === user?.id) return;
      setIncomingInvites((prev) => [invite, ...prev.filter((i) => i.id !== invite.id)].slice(0, 5));
    };
    const onSaweriaDonation = (donation: SaweriaDonation) => {
      setRecentDonations((prev) => [donation, ...prev.filter((d) => d.id !== donation.id)].slice(0, 20));
      setLiveDonationToast(donation);
    };
    const onEventsSnapshot = (list: CommunityEvent[]) => {
      if (Array.isArray(list)) setCommunityEvents(list);
    };

    socket.emit('rooms:subscribe');
    socket.on('rooms:snapshot', onSnapshot);
    socket.on('presence:stats', onPresence);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('account:banned', onAccountBanned);
    socket.on('room:state', onRoomState);
    socket.on('room:message', onRoomMessage);
    socket.on('room:kicked', onRoomKicked);
    socket.on('social:update', onSocialUpdate);
    socket.on('social:dm', onSocialDm);
    socket.on('social:invite', onSocialInvite);
    socket.on('room:game-invite', onSocialInvite);
    socket.on('saweria:donation', onSaweriaDonation);
    socket.on('events:snapshot', onEventsSnapshot);

    return () => {
      socket.emit('rooms:unsubscribe');
      socket.off('rooms:snapshot', onSnapshot);
      socket.off('presence:stats', onPresence);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('account:banned', onAccountBanned);
      socket.off('room:state', onRoomState);
      socket.off('room:message', onRoomMessage);
      socket.off('room:kicked', onRoomKicked);
      socket.off('social:update', onSocialUpdate);
      socket.off('social:dm', onSocialDm);
      socket.off('social:invite', onSocialInvite);
      socket.off('room:game-invite', onSocialInvite);
      socket.off('saweria:donation', onSaweriaDonation);
      socket.off('events:snapshot', onEventsSnapshot);
    };
  }, [refreshRooms, refreshUsers, refreshSocial, user, disconnectVoiceSession]);

  // Identify user on socket & pull latest cross-device profile from server without overwriting newer remote edits
  const syncedUserIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!user) {
      syncedUserIdRef.current = null;
      return;
    }
    const uid = user.id;
    getSocket().emit('game:identify', {
      userId: uid,
      profile: {
        username: user.username,
        displayName: user.displayName,
        city: user.city,
        bio: user.bio,
        avatarSeed: user.avatarSeed,
        avatarColor: user.avatarColor,
        interests: user.interests,
        visibility: user.visibility,
      },
    });

    if (syncedUserIdRef.current !== uid) {
      syncedUserIdRef.current = uid;
      fetchUserByIdApi(uid)
        .then((remote) => {
          if (remote) {
            setUser((prev) =>
              prev && prev.id === uid
                ? {
                    ...prev,
                    username: remote.username,
                    displayName: remote.displayName,
                    city: remote.city,
                    bio: remote.bio,
                    avatarSeed: remote.avatarSeed,
                    avatarColor: remote.avatarColor,
                    interests: remote.interests,
                    visibility: remote.visibility,
                    stats: remote.stats ?? prev.stats,
                  }
                : prev
            );
          } else {
            return upsertUserApi(user);
          }
        })
        .then(() => {
          void refreshUsers();
          void refreshSocial(uid);
        })
        .catch(() => {
          void refreshSocial(uid);
        });
    }
  }, [user, refreshUsers, refreshSocial]);

  useEffect(() => {
    getSocket().emit('presence:activity', {
      activity: activeGameId ? 'playing' : 'browsing',
      gameId: activeGameId,
    });
  }, [activeGameId]);

  // Broadcast local speaking threshold while mic is active (works from ANY page!)
  const isLocalSpeaking = micActive && localLevel > 0.12;
  useEffect(() => {
    if (!micActive || !activeRoomIdRef.current) return;
    getSocket().emit('room:self-state', {
      roomId: activeRoomIdRef.current,
      isMuted: false,
      isSpeaking: isLocalSpeaking,
    });
  }, [isLocalSpeaking, micActive]);

  // Cleanup LiveKit on page unload
  useEffect(() => {
    return () => {
      voiceClientRef.current?.disconnect();
    };
  }, []);

  // Persistent Voice Room Join (does NOT disconnect when switching menus!)
  const openVoiceRoom = useCallback(
    (room: VoiceRoom, roomCode?: string) => {
      if (!user) {
        setPendingInvite({ kind: 'voice', code: roomCode ?? room.code });
        setShowAuthModal(true);
        return;
      }

      // Already connected to this exact room -> just jump back to rooms view without interrupting audio/mic!
      if (activeRoomIdRef.current === room.id && voiceClientRef.current) {
        setRoute('rooms');
        return;
      }

      // Switching from another room -> cleanly leave previous first
      if (activeRoomIdRef.current && activeRoomIdRef.current !== room.id) {
        disconnectVoiceSession();
      }

      const codeToUse = roomCode ?? room.code;
      activeRoomIdRef.current = room.id;
      setActiveRoom(room);
      setActiveRoomCode(codeToUse);
      setRoomMessages([]);
      setMicError(null);
      setListenOnly(false);
      setHandRaised(false);
      setRequestedSpeak(false);
      setRoute('rooms');

      // Record room history
      setUser((prev) => {
        if (!prev) return prev;
        const entry = {
          roomId: room.id,
          roomName: room.name,
          category: room.category,
          joinedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        };
        const dedup = prev.roomHistory.filter((h) => h.roomId !== room.id);
        return { ...prev, roomHistory: [entry, ...dedup].slice(0, 12) };
      });

      const socket = getSocket();
      socket.emit(
        'room:join',
        {
          roomId: room.id,
          roomCode: codeToUse,
          listenOnly: false,
          user: {
            userId: user.id,
            username: user.username,
            displayName: user.displayName,
            city: user.city,
            avatarSeed: user.avatarSeed,
            avatarColor: user.avatarColor,
          },
        },
        (res: { room?: VoiceRoom; messages?: RoomMessage[]; error?: string }) => {
          if (res?.error) {
            setMicError(res.error);
            return;
          }
          if (res?.room) setActiveRoom(res.room);
          if (res?.messages) setRoomMessages(res.messages);
        }
      );

      const vc = new TemuVoiceClient({
        onStateChange: (state) => {
          setVoiceStatus(state);
        },
        onActiveSpeakersChange: (ids) => {
          setActiveSpeakers(ids);
        },
        onLocalMicChange: (active) => {
          setMicActive(active);
          if (activeRoomIdRef.current) {
            socket.emit('room:self-state', {
              roomId: activeRoomIdRef.current,
              isMuted: !active,
              isSpeaking: false,
            });
          }
        },
        onLocalSpeakingLevel: (lvl) => {
          setLocalLevel(lvl);
        },
      });
      voiceClientRef.current = vc;
      vc.setMasterVolume(voiceVolume / 100);
      void vc.connect({
        roomId: room.id,
        roomCode: codeToUse,
        userId: user.id,
        displayName: user.displayName,
        listenOnly: false,
      });
    },
    [user, disconnectVoiceSession, voiceVolume]
  );

  const joinVoiceRoomByCode = useCallback(
    async (code: string): Promise<string | null> => {
      const clean = code.trim().toUpperCase();
      if (!clean) return 'Kode room tidak valid.';
      if (!user) {
        setPendingInvite({ kind: 'voice', code: clean });
        setShowAuthModal(true);
        return null;
      }
      try {
        const room = await joinRoomByCodeApi(clean, user.id);
        openVoiceRoom(room, room.code);
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : String(err);
      }
    },
    [user, openVoiceRoom]
  );

  const closeVoiceRoom = useCallback(() => {
    disconnectVoiceSession();
    void refreshRooms();
  }, [disconnectVoiceSession, refreshRooms]);

  const toggleMic = useCallback(async () => {
    if (listenOnly) {
      setMicError('Matikan mode Listen-Only terlebih dahulu untuk mengaktifkan mikrofon.');
      return;
    }
    setMicError(null);
    const next = !micActive;
    const res = await voiceClientRef.current?.setMicrophoneEnabled(next);
    if (res && !res.ok) {
      setMicError(res.error ?? 'Gagal mengakses mikrofon.');
    }
  }, [listenOnly, micActive]);

  const toggleListenOnly = useCallback(async () => {
    const next = !listenOnly;
    setListenOnly(next);
    if (next && micActive) {
      await voiceClientRef.current?.setMicrophoneEnabled(false);
    }
    if (activeRoomIdRef.current) {
      getSocket().emit('room:self-state', { roomId: activeRoomIdRef.current, listenOnly: next, isMuted: true });
    }
  }, [listenOnly, micActive]);

  const toggleHand = useCallback(() => {
    const next = !handRaised;
    setHandRaised(next);
    if (activeRoomIdRef.current) {
      getSocket().emit('room:self-state', { roomId: activeRoomIdRef.current, handRaised: next });
    }
  }, [handRaised]);

  const toggleRequestSpeak = useCallback(() => {
    const next = !requestedSpeak;
    setRequestedSpeak(next);
    if (activeRoomIdRef.current) {
      getSocket().emit('room:self-state', {
        roomId: activeRoomIdRef.current,
        requestedToSpeak: next,
        handRaised: next,
      });
    }
  }, [requestedSpeak]);

  const setVoiceVolume = useCallback((v: number) => {
    setVoiceVolumeState(v);
    voiceClientRef.current?.setMasterVolume(v / 100);
  }, []);

  const sendRoomChat = useCallback((text: string): Promise<string | null> => {
    return new Promise((resolve) => {
      if (!activeRoomIdRef.current || !text.trim()) {
        resolve(null);
        return;
      }
      getSocket().emit(
        'room:chat',
        { roomId: activeRoomIdRef.current, text },
        (res: { error?: string }) => resolve(res?.error ?? null)
      );
    });
  }, []);

  const moderateRoom = useCallback((action: string, targetUserId?: string, value?: boolean) => {
    if (!activeRoomIdRef.current) return;
    getSocket().emit(
      'room:moderate',
      { roomId: activeRoomIdRef.current, action, targetUserId, value },
      (res: { error?: string }) => {
        if (res?.error) setMicError(res.error);
      }
    );
  }, []);

  const broadcastGameToVoiceRoom = useCallback((gameId: GameId, gameTitle: string, code: string) => {
    if (!activeRoomIdRef.current) return;
    getSocket().emit('room:invite-game', {
      roomId: activeRoomIdRef.current,
      gameId,
      gameTitle,
      code,
    });
  }, []);

  const openGame = useCallback(
    (gameId: GameId) => {
      if (!user) {
        setShowAuthModal(true);
        return;
      }
      setActiveGameId(gameId);
      setRoute('games');
    },
    [user]
  );

  const openGameWithCode = useCallback(
    (gameId: GameId, code: string) => {
      const clean = code.trim().toUpperCase();
      if (!user) {
        setPendingInvite({ kind: 'game', gameId, code: clean });
        setShowAuthModal(true);
        return;
      }
      setPendingGameJoinCode(clean);
      setActiveGameId(gameId);
      setRoute('games');
    },
    [user]
  );

  const closeGame = useCallback(() => {
    setActiveGameId(null);
    setPendingGameJoinCode(null);
    setActiveGameSessionCode(null);
  }, []);

  // Auto-restore Voice Room on browser refresh (stays in room without kicking user out!)
  useEffect(() => {
    if (restoredRoomOnceRef.current || !user || pendingInvite) return;
    const savedRoomCode = initialNavRef.current?.activeRoomCode;
    if (!savedRoomCode) {
      restoredRoomOnceRef.current = true;
      return;
    }
    restoredRoomOnceRef.current = true;
    const savedRoute = initialNavRef.current?.route ?? 'rooms';
    joinRoomByCodeApi(savedRoomCode, user.id)
      .then((room) => {
        openVoiceRoom(room, room.code);
        // Preserve the exact page the user was on (e.g. inside a game while in Voice Room!)
        if (savedRoute !== 'rooms') setRoute(savedRoute);
      })
      .catch(() => {
        // Room no longer exists; leave user safely on their restored route
      });
  }, [user, pendingInvite, openVoiceRoom]);

  // Process URL invite links (?room=CODE or ?game=ID&code=CODE) immediately if logged in, or prompt auth
  useEffect(() => {
    if (!pendingInvite) return;
    if (!user) {
      setShowAuthModal(true);
      return;
    }

    const invite = pendingInvite;
    setPendingInvite(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('room');
      url.searchParams.delete('game');
      url.searchParams.delete('code');
      window.history.replaceState({}, '', url.pathname + url.search);
    } catch {
      // ignore
    }

    if (invite.kind === 'voice') {
      void joinVoiceRoomByCode(invite.code);
    } else if (invite.kind === 'game') {
      setPendingGameJoinCode(invite.code);
      setActiveGameId(invite.gameId);
      setRoute('games');
    }
  }, [pendingInvite, user, joinVoiceRoomByCode]);

  const registerAccount = useCallback(
    async (data: {
      displayName: string;
      username: string;
      password: string;
      city: string;
      interests: InterestTag[];
      ageVerified13Plus: boolean;
      avatarSeed?: string;
      avatarColor?: string;
    }): Promise<string | null> => {
      try {
        const created = await registerAccountApi({
          username: data.username,
          password: data.password,
          displayName: data.displayName,
          city: data.city,
          interests: data.interests.length > 0 ? data.interests : ['Gaming', 'Random Talk'],
          avatarSeed: data.avatarSeed,
          avatarColor: data.avatarColor,
        });
        syncedUserIdRef.current = created.id;
        setAuthMode('local');
        setUser(created);
        setShowAuthModal(false);
        if (route === 'landing') setRoute('home');
        void refreshUsers();
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : String(err);
      }
    },
    [route, refreshUsers]
  );

  const loginAccount = useCallback(
    async (username: string, password: string): Promise<string | null> => {
      try {
        const found = await loginAccountApi(username, password);
        syncedUserIdRef.current = found.id;
        setAuthMode('local');
        setUser(found);
        setShowAuthModal(false);
        if (route === 'landing') setRoute('home');
        void refreshUsers();
        void refreshSocial(found.id);
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : String(err);
      }
    },
    [route, refreshUsers, refreshSocial]
  );

  const loginSupabaseEmail = useCallback(
    async (email: string, password: string, mode: 'signin' | 'signup', displayName?: string) => {
      if (!supabase) {
        return 'Supabase Auth belum dikonfigurasi di .env (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY). Gunakan Mode Lokal untuk langsung mencoba.';
      }
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: displayName || email.split('@')[0] } },
        });
        if (error) return error.message;
        if (data.user) {
          setAuthMode('supabase');
          setShowAuthModal(false);
          setRoute('home');
        }
        return null;
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) return error.message;
        if (data.user) {
          setAuthMode('supabase');
          setShowAuthModal(false);
          setRoute('home');
        }
        return null;
      }
    },
    []
  );

  const loginSupabaseGoogle = useCallback(async () => {
    if (!supabase) {
      return 'Google OAuth memerlukan konfigurasi Supabase Auth di .env.';
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    return error ? error.message : null;
  }, []);

  const logout = useCallback(async () => {
    if (supabase) await supabase.auth.signOut().catch(() => {});
    try {
      sessionStorage.removeItem(NAV_SESSION_KEY);
    } catch {
      // ignore
    }
    disconnectVoiceSession();
    setActiveGameId(null);
    setPendingGameJoinCode(null);
    setActiveGameSessionCode(null);
    setUser(null);
    setRoute('landing');
  }, [disconnectVoiceSession]);

  const deleteAccount = useCallback(async () => {
    if (supabase) await supabase.auth.signOut().catch(() => {});
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LOCAL_PREFS_KEY);
    try {
      sessionStorage.removeItem(NAV_SESSION_KEY);
    } catch {
      // ignore
    }
    disconnectVoiceSession();
    setActiveGameId(null);
    setActiveGameSessionCode(null);
    setUser(null);
    setRoute('landing');
  }, [disconnectVoiceSession]);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      upsertUserApi(next)
        .then(() => void refreshUsers())
        .catch(() => {});
      return next;
    });
  }, [refreshUsers]);

  const recordGameResult = useCallback((won: boolean) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = {
        ...prev,
        stats: {
          ...prev.stats,
          gamesPlayed: prev.stats.gamesPlayed + 1,
          gamesWon: prev.stats.gamesWon + (won ? 1 : 0),
        },
      };
      upsertUserApi(next).catch(() => {});
      return next;
    });
  }, []);

  // Real Social Actions
  const toggleFollow = useCallback((userId: string) => {
    setLocalSocialPrefs((prev) => ({
      ...prev,
      followingIds: prev.followingIds.includes(userId)
        ? prev.followingIds.filter((id) => id !== userId)
        : [...prev.followingIds, userId],
    }));
  }, []);

  const sendFriendRequest = useCallback(
    async (toUserId: string) => {
      if (!user) {
        setShowAuthModal(true);
        return;
      }
      if (toUserId === user.id) return;
      try {
        const res = await sendFriendRequestApi(user.id, toUserId);
        setFriendIds(res.friendIds);
        setFriendRequests(res.friendRequests);
        setSentRequestUserIds(res.sentRequestUserIds);
      } catch {
        // ignore network hiccup
      }
    },
    [user]
  );

  const acceptFriendRequest = useCallback(
    async (reqId: string) => {
      if (!user) return;
      try {
        const res = await respondFriendRequestApi(reqId, user.id, 'accept');
        setFriendIds(res.friendIds);
        setFriendRequests(res.friendRequests);
        setSentRequestUserIds(res.sentRequestUserIds);
      } catch {
        // ignore
      }
    },
    [user]
  );

  const rejectFriendRequest = useCallback(
    async (reqId: string) => {
      if (!user) return;
      try {
        const res = await respondFriendRequestApi(reqId, user.id, 'reject');
        setFriendIds(res.friendIds);
        setFriendRequests(res.friendRequests);
        setSentRequestUserIds(res.sentRequestUserIds);
      } catch {
        // ignore
      }
    },
    [user]
  );

  const removeFriend = useCallback(
    async (targetId: string) => {
      if (!user) return;
      try {
        const res = await removeFriendApi(user.id, targetId);
        setFriendIds(res.friendIds);
        setFriendRequests(res.friendRequests);
        setSentRequestUserIds(res.sentRequestUserIds);
      } catch {
        // ignore
      }
    },
    [user]
  );

  const blockUser = useCallback(
    (userId: string) => {
      setLocalSocialPrefs((prev) => ({
        ...prev,
        blockedIds: prev.blockedIds.includes(userId) ? prev.blockedIds : [...prev.blockedIds, userId],
        followingIds: prev.followingIds.filter((id) => id !== userId),
      }));
      if (user && friendIds.includes(userId)) {
        void removeFriend(userId);
      }
    },
    [user, friendIds, removeFriend]
  );

  const unblockUser = useCallback((userId: string) => {
    setLocalSocialPrefs((prev) => ({
      ...prev,
      blockedIds: prev.blockedIds.filter((id) => id !== userId),
    }));
  }, []);

  const sendDirectMessage = useCallback(
    async (
      toUserId: string,
      text: string,
      roomInvite?: DirectMessage['roomInvite'],
      gameInvite?: DirectMessage['gameInvite']
    ) => {
      if (!user) return;
      const trimmed = text.trim();
      if (!trimmed && !roomInvite && !gameInvite) return;
      try {
        const res = await sendDirectMessageApi({
          fromUserId: user.id,
          toUserId,
          text: trimmed,
          roomInvite,
          gameInvite,
        });
        setDirectMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
      } catch {
        // ignore
      }
    },
    [user]
  );

  const sendInviteToFriend = useCallback(
    async (
      toUserId: string,
      payload: { kind: 'voice' | 'game'; code: string; name: string; roomId?: string; gameId?: GameId }
    ): Promise<boolean> => {
      if (!user) return false;
      try {
        await sendRoomOrGameInviteApi({
          fromUserId: user.id,
          toUserId,
          ...payload,
        });
        return true;
      } catch {
        return false;
      }
    },
    [user]
  );

  const dismissInvite = useCallback((inviteId: string) => {
    setIncomingInvites((prev) => prev.filter((i) => i.id !== inviteId));
  }, []);

  const acceptInvite = useCallback(
    async (invite: RoomOrGameInvite) => {
      setIncomingInvites((prev) => prev.filter((i) => i.id !== invite.id));
      if (invite.kind === 'voice') {
        await joinVoiceRoomByCode(invite.code);
      } else if (invite.kind === 'game' && invite.gameId) {
        openGameWithCode(invite.gameId, invite.code);
      }
    },
    [joinVoiceRoomByCode, openGameWithCode]
  );

  const createCommunityEvent = useCallback(
    async (payload: {
      title: string;
      schedule: string;
      tag: string;
      category: RoomCategory;
      gameId?: GameId | null;
    }): Promise<string | null> => {
      if (!user) {
        setShowAuthModal(true);
        return 'Masuk terlebih dahulu untuk membuat event.';
      }
      try {
        await createEventApi({
          ...payload,
          host: user.displayName,
          hostId: user.id,
        });
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : String(err);
      }
    },
    [user]
  );

  const toggleJoinCommunityEvent = useCallback(
    async (eventId: string) => {
      if (!user) {
        setShowAuthModal(true);
        return;
      }
      try {
        await toggleJoinEventApi(eventId, user.id);
      } catch {
        // ignore
      }
    },
    [user]
  );

  const deleteCommunityEvent = useCallback(
    async (eventId: string) => {
      if (!user) return;
      try {
        await deleteEventApi(eventId, user.id);
      } catch {
        // ignore
      }
    },
    [user]
  );

  const onlineUsers = liveStats.onlineUsers && liveStats.onlineUsers.length > 0
    ? liveStats.onlineUsers
    : communityUsers.filter((u) => u.online);

  return (
    <TemuContext.Provider
      value={{
        route,
        setRoute,
        user,
        authMode,
        serverOnline,
        livekitConfigured,
        liveStats,
        rooms,
        refreshRooms,
        activeRoom,
        activeRoomCode,
        roomMessages,
        voiceStatus,
        micActive,
        micError,
        clearMicError: () => setMicError(null),
        localLevel,
        listenOnly,
        handRaised,
        requestedSpeak,
        voiceVolume,
        activeSpeakers,
        openVoiceRoom,
        joinVoiceRoomByCode,
        closeVoiceRoom,
        toggleMic,
        toggleListenOnly,
        toggleHand,
        toggleRequestSpeak,
        setVoiceVolume,
        sendRoomChat,
        moderateRoom,
        broadcastGameToVoiceRoom,
        activeGameId,
        pendingGameJoinCode,
        clearPendingGameJoinCode: () => setPendingGameJoinCode(null),
        setActiveGameSessionCode,
        openGame,
        openGameWithCode,
        closeGame,
        pendingPhotoboothCode,
        clearPendingPhotoboothCode: () => setPendingPhotoboothCode(null),
        showAuthModal,
        setShowAuthModal,
        registerAccount,
        loginAccount,
        loginSupabaseEmail,
        loginSupabaseGoogle,
        logout,
        deleteAccount,
        updateProfile,
        recordGameResult,
        communityUsers,
        onlineUsers,
        refreshUsers,
        showOnlineModal,
        setShowOnlineModal,
        friendIds,
        sentRequestUserIds,
        followingIds: localSocialPrefs.followingIds,
        blockedIds: localSocialPrefs.blockedIds,
        friendRequests,
        directMessages,
        incomingInvites,
        dismissInvite,
        acceptInvite,
        sendInviteToFriend,
        toggleFollow,
        sendFriendRequest,
        acceptFriendRequest,
        rejectFriendRequest,
        removeFriend,
        blockUser,
        unblockUser,
        sendDirectMessage,
        reportTarget,
        setReportTarget,
        showGuidelines,
        setShowGuidelines,
        showSaweriaModal,
        setShowSaweriaModal,
        recentDonations,
        liveDonationToast,
        dismissDonationToast: () => setLiveDonationToast(null),
        communityEvents,
        createCommunityEvent,
        toggleJoinCommunityEvent,
        deleteCommunityEvent,
      }}
    >
      {children}
    </TemuContext.Provider>
  );
}

export function useTemu() {
  const ctx = useContext(TemuContext);
  if (!ctx) throw new Error('useTemu must be used inside TemuProvider');
  return ctx;
}
