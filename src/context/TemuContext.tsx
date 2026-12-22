import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { COMMUNITY_USERS } from '../../shared/seedData';
import type {
  DirectMessage,
  FriendRequestItem,
  GameId,
  InterestTag,
  LivePresenceStats,
  ProfileVisibility,
  UserProfile,
  VoiceRoom,
} from '../../shared/types';
import { fetchRoomsApi, fetchServerHealth, getSocket } from '../lib/realtime';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export type AppRoute = 'landing' | 'home' | 'games' | 'rooms' | 'explore' | 'friends' | 'profile' | 'admin';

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
  activeRoom: VoiceRoom | null;
  activeRoomCode?: string;
  openVoiceRoom: (room: VoiceRoom, roomCode?: string) => void;
  closeVoiceRoom: () => void;
  activeGameId: GameId | null;
  openGame: (gameId: GameId) => void;
  closeGame: () => void;
  // Auth & Profile
  showAuthModal: boolean;
  setShowAuthModal: (open: boolean) => void;
  loginLocal: (data: {
    displayName: string;
    username: string;
    city: string;
    interests: InterestTag[];
    ageVerified13Plus: boolean;
    avatarSeed?: string;
    avatarColor?: string;
  }) => void;
  loginSupabaseEmail: (email: string, password: string, mode: 'signin' | 'signup', displayName?: string) => Promise<string | null>;
  loginSupabaseGoogle: () => Promise<string | null>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => void;
  recordGameResult: (won: boolean) => void;
  // Social: Friends, Following, DM, Safety
  communityUsers: UserProfile[];
  friendIds: string[];
  followingIds: string[];
  blockedIds: string[];
  friendRequests: FriendRequestItem[];
  directMessages: DirectMessage[];
  toggleFollow: (userId: string) => void;
  sendFriendRequest: (userId: string) => void;
  acceptFriendRequest: (reqId: string) => void;
  rejectFriendRequest: (reqId: string) => void;
  removeFriend: (userId: string) => void;
  blockUser: (userId: string) => void;
  unblockUser: (userId: string) => void;
  sendDirectMessage: (toUserId: string, text: string, roomInvite?: DirectMessage['roomInvite']) => void;
  // Safety Modals
  reportTarget: { userId: string; displayName: string; roomId?: string } | null;
  setReportTarget: (t: { userId: string; displayName: string; roomId?: string } | null) => void;
  showGuidelines: boolean;
  setShowGuidelines: (open: boolean) => void;
}

const STORAGE_KEY = 'temu_profile_v1';
const SOCIAL_KEY = 'temu_social_v1';

const TemuContext = createContext<TemuContextValue | null>(null);

export function TemuProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<AppRoute>('landing');
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as UserProfile) : null;
    } catch {
      return null;
    }
  });
  const [authMode, setAuthMode] = useState<'supabase' | 'local'>(isSupabaseConfigured ? 'supabase' : 'local');
  const [serverOnline, setServerOnline] = useState(false);
  const [livekitConfigured, setLivekitConfigured] = useState(false);
  const [liveStats, setLiveStats] = useState<LivePresenceStats>({
    onlineCount: 0,
    inRoomsCount: 0,
    playingCount: 0,
  });
  const [rooms, setRooms] = useState<VoiceRoom[]>([]);
  const [activeRoom, setActiveRoom] = useState<VoiceRoom | null>(null);
  const [activeRoomCode, setActiveRoomCode] = useState<string | undefined>(undefined);
  const [activeGameId, setActiveGameId] = useState<GameId | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ userId: string; displayName: string; roomId?: string } | null>(
    null
  );
  const [showGuidelines, setShowGuidelines] = useState(false);

  // Social state
  const [socialState, setSocialState] = useState<{
    friendIds: string[];
    followingIds: string[];
    blockedIds: string[];
    friendRequests: FriendRequestItem[];
    directMessages: DirectMessage[];
  }>(() => {
    try {
      const raw = localStorage.getItem(SOCIAL_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return {
      friendIds: ['usr-nadia', 'usr-bagas'],
      followingIds: ['usr-nadia', 'usr-bagas', 'usr-daffa'],
      blockedIds: [],
      friendRequests: [
        {
          id: 'fr-seed-1',
          fromUser: {
            id: COMMUNITY_USERS[2].id,
            username: COMMUNITY_USERS[2].username,
            displayName: COMMUNITY_USERS[2].displayName,
            city: COMMUNITY_USERS[2].city,
            avatarSeed: COMMUNITY_USERS[2].avatarSeed,
            avatarColor: COMMUNITY_USERS[2].avatarColor,
            interests: COMMUNITY_USERS[2].interests,
          },
          toUserId: 'self',
          status: 'pending',
          createdAt: Date.now() - 3600_000,
        },
      ],
      directMessages: [
        {
          id: 'dm-seed-1',
          fromUserId: 'usr-nadia',
          toUserId: 'self',
          text: 'Halo! Nanti malam jadi mabar Impostor Nusantara di Angkringan Tugu kan?',
          createdAt: Date.now() - 1200_000,
        },
      ],
    };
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
      localStorage.setItem(SOCIAL_KEY, JSON.stringify(socialState));
    } catch {
      // ignore
    }
  }, [socialState]);

  // Sync Supabase Auth session if configured
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        const u = data.session.user;
        setAuthMode('supabase');
        setUser((prev) =>
          prev ?? {
            id: u.id,
            username: (u.user_metadata?.username as string) || u.email?.split('@')[0] || 'teman_temu',
            displayName: (u.user_metadata?.display_name as string) || u.email?.split('@')[0] || 'Teman TEMU',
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
          }
        );
      }
    });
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

  useEffect(() => {
    refreshRooms();
    const socket = getSocket();
    const onSnapshot = (list: VoiceRoom[]) => {
      setRooms(list);
    };
    const onPresence = (stats: LivePresenceStats) => {
      if (stats && typeof stats.onlineCount === 'number') setLiveStats(stats);
    };
    const onConnect = () => {
      setServerOnline(true);
      socket.emit('rooms:subscribe');
    };
    const onDisconnect = () => setServerOnline(false);
    const onAccountBanned = (data: { reason: string }) => {
      setActiveRoom(null);
      setActiveGameId(null);
      alert(`Akun kamu telah ditangguhkan oleh Pengelola TEMU.\nAlasan: ${data.reason}`);
    };

    socket.emit('rooms:subscribe');
    socket.on('rooms:snapshot', onSnapshot);
    socket.on('presence:stats', onPresence);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('account:banned', onAccountBanned);
    return () => {
      socket.emit('rooms:unsubscribe');
      socket.off('rooms:snapshot', onSnapshot);
      socket.off('presence:stats', onPresence);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('account:banned', onAccountBanned);
    };
  }, [refreshRooms]);

  useEffect(() => {
    if (user) {
      getSocket().emit('game:identify', { userId: user.id });
    }
  }, [user]);

  useEffect(() => {
    getSocket().emit('presence:activity', {
      activity: activeGameId ? 'playing' : 'browsing',
      gameId: activeGameId,
    });
  }, [activeGameId]);

  const loginLocal = useCallback(
    (data: {
      displayName: string;
      username: string;
      city: string;
      interests: InterestTag[];
      ageVerified13Plus: boolean;
      avatarSeed?: string;
      avatarColor?: string;
    }) => {
      const colors = ['#C96B45', '#264A3D', '#F4C66A', '#E07A5F'];
      const id = `u-${Math.random().toString(36).slice(2, 10)}`;
      const profile: UserProfile = {
        id,
        username: data.username.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'teman_temu',
        displayName: data.displayName.trim() || 'Teman TEMU',
        city: data.city,
        bio: `Halo dari ${data.city}! Yuk ngobrol & mabar santuy di TEMU.`,
        avatarSeed: data.avatarSeed || data.username || id,
        avatarColor: data.avatarColor || colors[Math.floor(Math.random() * colors.length)],
        interests: data.interests.length > 0 ? data.interests : ['Gaming', 'Random Talk'],
        online: true,
        visibility: 'public',
        ageVerified13Plus: data.ageVerified13Plus,
        stats: { gamesPlayed: 3, gamesWon: 1, roomsHosted: 0, voiceMinutes: 25 },
        roomHistory: [],
      };
      setAuthMode('local');
      setUser(profile);
      setShowAuthModal(false);
      if (route === 'landing') setRoute('home');
    },
    [route]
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
    setActiveRoom(null);
    setActiveGameId(null);
    setUser(null);
    setRoute('landing');
  }, []);

  const deleteAccount = useCallback(async () => {
    if (supabase) await supabase.auth.signOut().catch(() => {});
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(SOCIAL_KEY);
    setActiveRoom(null);
    setActiveGameId(null);
    setUser(null);
    setRoute('landing');
  }, []);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const recordGameResult = useCallback((won: boolean) => {
    setUser((prev) =>
      prev
        ? {
            ...prev,
            stats: {
              ...prev.stats,
              gamesPlayed: prev.stats.gamesPlayed + 1,
              gamesWon: prev.stats.gamesWon + (won ? 1 : 0),
            },
          }
        : prev
    );
  }, []);

  const openVoiceRoom = useCallback(
    (room: VoiceRoom, roomCode?: string) => {
      if (!user) {
        setShowAuthModal(true);
        return;
      }
      setActiveRoom(room);
      setActiveRoomCode(roomCode ?? room.code);
      setRoute('rooms');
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
    },
    [user]
  );

  const closeVoiceRoom = useCallback(() => {
    setActiveRoom(null);
    setActiveRoomCode(undefined);
    refreshRooms();
  }, [refreshRooms]);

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

  const closeGame = useCallback(() => {
    setActiveGameId(null);
  }, []);

  // Social helpers
  const toggleFollow = useCallback((userId: string) => {
    setSocialState((prev) => ({
      ...prev,
      followingIds: prev.followingIds.includes(userId)
        ? prev.followingIds.filter((id) => id !== userId)
        : [...prev.followingIds, userId],
    }));
  }, []);

  const sendFriendRequest = useCallback((userId: string) => {
    setSocialState((prev) => {
      if (prev.friendIds.includes(userId)) return prev;
      // In local discovery mode, immediately add to sent / auto-connect after confirmation or show pending
      const already = prev.friendRequests.some((r) => r.toUserId === userId && r.status === 'pending');
      if (already) return prev;
      return {
        ...prev,
        friendIds: [...prev.friendIds, userId],
      };
    });
  }, []);

  const acceptFriendRequest = useCallback((reqId: string) => {
    setSocialState((prev) => {
      const req = prev.friendRequests.find((r) => r.id === reqId);
      if (!req) return prev;
      return {
        ...prev,
        friendIds: prev.friendIds.includes(req.fromUser.id)
          ? prev.friendIds
          : [...prev.friendIds, req.fromUser.id],
        friendRequests: prev.friendRequests.map((r) =>
          r.id === reqId ? { ...r, status: 'accepted' as const } : r
        ),
      };
    });
  }, []);

  const rejectFriendRequest = useCallback((reqId: string) => {
    setSocialState((prev) => ({
      ...prev,
      friendRequests: prev.friendRequests.map((r) =>
        r.id === reqId ? { ...r, status: 'rejected' as const } : r
      ),
    }));
  }, []);

  const removeFriend = useCallback((userId: string) => {
    setSocialState((prev) => ({
      ...prev,
      friendIds: prev.friendIds.filter((id) => id !== userId),
    }));
  }, []);

  const blockUser = useCallback((userId: string) => {
    setSocialState((prev) => ({
      ...prev,
      blockedIds: prev.blockedIds.includes(userId) ? prev.blockedIds : [...prev.blockedIds, userId],
      friendIds: prev.friendIds.filter((id) => id !== userId),
      followingIds: prev.followingIds.filter((id) => id !== userId),
    }));
  }, []);

  const unblockUser = useCallback((userId: string) => {
    setSocialState((prev) => ({
      ...prev,
      blockedIds: prev.blockedIds.filter((id) => id !== userId),
    }));
  }, []);

  const sendDirectMessage = useCallback(
    (toUserId: string, text: string, roomInvite?: DirectMessage['roomInvite']) => {
      const trimmed = text.trim();
      if (!trimmed && !roomInvite) return;
      const msg: DirectMessage = {
        id: `dm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fromUserId: user?.id ?? 'self',
        toUserId,
        text: trimmed || `Yuk gabung ke room ${roomInvite?.roomName}!`,
        roomInvite,
        createdAt: Date.now(),
      };
      setSocialState((prev) => ({
        ...prev,
        directMessages: [...prev.directMessages, msg],
      }));
    },
    [user?.id]
  );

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
        openVoiceRoom,
        closeVoiceRoom,
        activeGameId,
        openGame,
        closeGame,
        showAuthModal,
        setShowAuthModal,
        loginLocal,
        loginSupabaseEmail,
        loginSupabaseGoogle,
        logout,
        deleteAccount,
        updateProfile,
        recordGameResult,
        communityUsers: COMMUNITY_USERS,
        friendIds: socialState.friendIds,
        followingIds: socialState.followingIds,
        blockedIds: socialState.blockedIds,
        friendRequests: socialState.friendRequests,
        directMessages: socialState.directMessages,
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
