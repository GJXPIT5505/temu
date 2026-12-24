import React, { useMemo, useState } from 'react';
import { X, Search, UserPlus, Check, Clock, MapPin, Mic, Gamepad2, Users } from 'lucide-react';
import { useTemu } from '../context/TemuContext';
import { TemuAvatar } from './Illustrations';

export function formatCompactCount(n: number): string {
  const safe = Math.max(0, Math.floor(n));
  if (safe < 1000) return String(safe);
  if (safe < 1_000_000) {
    const val = safe >= 10_000 ? Math.floor(safe / 100) / 10 : Math.floor(safe / 100) / 10;
    return `${val.toFixed(val % 1 === 0 ? 0 : 1)}K`;
  }
  const val = Math.floor(safe / 100_000) / 10;
  return `${val.toFixed(val % 1 === 0 ? 0 : 1)}M`;
}

export function OnlineUsersModal() {
  const {
    showOnlineModal,
    setShowOnlineModal,
    liveStats,
    onlineUsers,
    user,
    friendIds,
    sentRequestUserIds,
    friendRequests,
    sendFriendRequest,
    acceptFriendRequest,
    setShowAuthModal,
  } = useTemu();

  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return onlineUsers;
    return onlineUsers.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q)
    );
  }, [onlineUsers, query]);

  if (!showOnlineModal) return null;

  const totalOnline = Math.max(onlineUsers.length, liveStats.onlineCount);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24231F]/60 backdrop-blur-xs p-4"
      onClick={() => setShowOnlineModal(false)}
    >
      <div
        className="w-full max-w-lg rounded-[2rem] bg-[#FFFDF9] border border-[#24231F]/10 shadow-[0_30px_80px_-24px_rgba(36,35,31,0.35)] p-6 space-y-4 max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F2EC] text-[#264A3D] px-3 py-0.5 text-[11px] font-extrabold">
              <span className="h-2 w-2 rounded-full bg-[#2E7D5B] animate-pulse" />
              {totalOnline.toLocaleString('id-ID')} Pengguna Online
            </div>
            <h2 className="mt-2 text-xl font-extrabold text-[#24231F]">Sedang Online Sekarang</h2>
            <p className="text-xs text-[#6A6357] mt-0.5">
              {liveStats.inRoomsCount} di Voice Room · {liveStats.playingCount} sedang main game
            </p>
          </div>
          <button
            onClick={() => setShowOnlineModal(false)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#24231F]/15 hover:bg-[#FFF7E8]"
            aria-label="Tutup daftar online"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative">
          <Search className="h-4 w-4 text-[#6A6357] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama, @username, atau kota yang sedang online…"
            className="w-full rounded-full bg-white border border-[#24231F]/15 pl-10 pr-4 py-2 text-xs font-medium focus:outline-none focus:border-[#C96B45]"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/8 p-8 text-center space-y-1.5">
              <Users className="h-7 w-7 mx-auto text-[#C96B45]/70" />
              <p className="text-xs font-bold text-[#24231F]">
                {onlineUsers.length === 0
                  ? 'Belum ada pengguna terdaftar lain yang sedang online.'
                  : 'Tidak ada pengguna online yang cocok dengan pencarianmu.'}
              </p>
              <p className="text-[11px] text-[#6A6357]">
                Ajak temanmu masuk ke TEMU atau bagikan link room agar bisa main bareng!
              </p>
            </div>
          ) : (
            filtered.map((person) => {
              const isSelf = user?.id === person.id;
              const isFriend = friendIds.includes(person.id);
              const isPendingSent = sentRequestUserIds.includes(person.id);
              const incomingReq = friendRequests.find(
                (r) => r.fromUser.id === person.id && r.status === 'pending'
              );

              return (
                <div
                  key={person.id}
                  className="rounded-2xl bg-[#FFF7E8]/75 border border-[#24231F]/8 p-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <TemuAvatar
                        seed={person.avatarSeed}
                        color={person.avatarColor}
                        name={person.displayName}
                        size={42}
                      />
                      <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-[#2E7D5B] ring-2 ring-[#FFFDF9]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#24231F] truncate flex items-center gap-1.5">
                        <span>{person.displayName}</span>
                        {isSelf && (
                          <span className="rounded-full bg-[#F4C66A]/65 px-2 py-0.5 text-[9.5px] font-bold">Kamu</span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#6A6357] truncate">
                        @{person.username} ·{' '}
                        <span className="inline-flex items-center gap-0.5 text-[#C96B45] font-semibold">
                          <MapPin className="h-2.5 w-2.5" /> {person.city}
                        </span>
                      </div>
                      <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-[#264A3D]">
                        {person.activity === 'playing' ? (
                          <>
                            <Gamepad2 className="h-3 w-3 text-[#C96B45]" /> Sedang main game
                          </>
                        ) : person.activity === 'in-room' ? (
                          <>
                            <Mic className="h-3 w-3 text-[#264A3D]" /> Di Voice Room
                          </>
                        ) : (
                          <>Online</>
                        )}
                      </div>
                    </div>
                  </div>

                  {!isSelf && (
                    <div className="shrink-0">
                      {isFriend ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#E9F2EC] text-[#264A3D] px-3 py-1.5 text-[11px] font-extrabold">
                          <Check className="h-3 w-3" /> Berteman
                        </span>
                      ) : incomingReq ? (
                        <button
                          onClick={() => void acceptFriendRequest(incomingReq.id)}
                          className="temu-btn-primary rounded-full px-3 py-1.5 text-[11px] font-extrabold inline-flex items-center gap-1"
                        >
                          <Check className="h-3 w-3" /> Terima
                        </button>
                      ) : isPendingSent ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF4DC] text-[#6A6357] px-3 py-1.5 text-[11px] font-bold">
                          <Clock className="h-3 w-3" /> Menunggu
                        </span>
                      ) : (
                        <button
                          onClick={() => {
                            if (!user) {
                              setShowOnlineModal(false);
                              setShowAuthModal(true);
                              return;
                            }
                            void sendFriendRequest(person.id);
                          }}
                          className="temu-btn-forest rounded-full px-3 py-1.5 text-[11px] font-extrabold inline-flex items-center gap-1"
                        >
                          <UserPlus className="h-3 w-3" /> Tambah Teman
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
