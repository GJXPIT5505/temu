import React, { useEffect, useState } from 'react';
import { Search, MapPin, UserPlus, Check, Flag, Ban, Sparkles, Gamepad2, Mic, Clock } from 'lucide-react';
import { INDONESIAN_CITIES, INTEREST_TAGS, type InterestTag } from '../../shared/types';
import { GAMES_CATALOG } from '../../shared/gamesCatalog';
import { useTemu } from '../context/TemuContext';
import { TemuAvatar } from '../components/Illustrations';

export function ExplorePage() {
  const {
    user,
    communityUsers,
    refreshUsers,
    friendIds,
    sentRequestUserIds,
    friendRequests,
    followingIds,
    blockedIds,
    toggleFollow,
    sendFriendRequest,
    acceptFriendRequest,
    blockUser,
    setReportTarget,
    rooms,
    openVoiceRoom,
    openGame,
  } = useTemu();

  const [search, setSearch] = useState('');
  const [selectedInterest, setSelectedInterest] = useState<InterestTag | 'Semua'>('Semua');
  const [selectedCity, setSelectedCity] = useState<string>('Semua');

  useEffect(() => {
    void refreshUsers();
  }, [refreshUsers]);

  const visibleUsers = communityUsers.filter((u) => {
    if (u.id === user?.id) return false;
    if (blockedIds.includes(u.id)) return false;
    if (selectedInterest !== 'Semua' && !u.interests.includes(selectedInterest)) return false;
    if (selectedCity !== 'Semua' && u.city !== selectedCity) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q) ||
        u.bio.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-7">
      <div>
        <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#264A3D]">
          Social Discovery · Bukan Aplikasi Dating
        </span>
        <h1 className="text-3xl font-extrabold mt-1">Explore Nusantara</h1>
        <p className="text-sm text-[#5C574D] mt-1">
          Temukan teman main, komunitas kuliah, dan voice room berdasarkan minat & kota di seluruh Indonesia.
        </p>
      </div>

      {/* Discovery Filter Card */}
      <div className="temu-card p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative md:col-span-2">
            <Search className="h-4 w-4 text-[#5C574D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, @username, kota, atau bio teman…"
              className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/20 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#C96B45]"
            />
          </div>
          <select
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            aria-label="Filter berdasarkan kota"
            className="rounded-xl bg-white border-[1.5px] border-[#24231F]/20 px-3.5 py-2.5 text-sm font-semibold"
          >
            <option value="Semua">Semua Kota Indonesia</option>
            {INDONESIAN_CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['Semua', ...INTEREST_TAGS] as const).map((tag) => (
            <button
              key={tag}
              onClick={() => setSelectedInterest(tag)}
              className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                selectedInterest === tag
                  ? 'bg-[#C96B45] text-[#FFF7E8] border-[#24231F]'
                  : 'bg-[#FFF7E8] text-[#24231F] border-[#24231F]/15 hover:bg-[#F4C66A]/45'
              }`}
            >
              {tag === 'Semua' ? 'Semua Minat' : `#${tag}`}
            </button>
          ))}
        </div>
      </div>

      {/* Suggested Friends */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[#C96B45]" /> Teman yang Mungkin Cocok ({visibleUsers.length})
        </h2>

        {visibleUsers.length === 0 ? (
          <div className="temu-card p-8 text-center text-sm text-[#5C574D]">
            Belum ada pengguna lain yang cocok dengan filter ini. Ajak temanmu bergabung ke TEMU!
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleUsers.map((person) => {
              const isFriend = friendIds.includes(person.id);
              const isPendingSent = sentRequestUserIds.includes(person.id);
              const incomingReq = friendRequests.find((r) => r.fromUser.id === person.id && r.status === 'pending');
              const isFollowing = followingIds.includes(person.id);
              return (
                <div key={person.id} className="temu-card p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="relative">
                          <TemuAvatar
                            seed={person.avatarSeed}
                            color={person.avatarColor}
                            name={person.displayName}
                            size={48}
                          />
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#FFF7E8] ${
                              person.online ? 'bg-[#264A3D]' : 'bg-[#5C574D]/40'
                            }`}
                            title={person.online ? 'Online' : 'Offline'}
                          />
                        </div>
                        <div>
                          <h3 className="font-extrabold text-sm">{person.displayName}</h3>
                          <p className="text-[11px] text-[#5C574D]">@{person.username}</p>
                          <p className="text-[11px] font-bold text-[#C96B45] flex items-center gap-1 mt-0.5">
                            <MapPin className="h-3 w-3" /> {person.city}
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-1">
                        <button
                          onClick={() => setReportTarget({ userId: person.id, displayName: person.displayName })}
                          title="Laporkan"
                          className="p-1.5 rounded-lg hover:bg-[#F3C7C7]/60 text-[#5C574D]"
                        >
                          <Flag className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => blockUser(person.id)}
                          title="Blokir"
                          className="p-1.5 rounded-lg hover:bg-[#F3C7C7]/60 text-[#5C574D]"
                        >
                          <Ban className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="mt-3 text-xs text-[#5C574D] leading-relaxed">{person.bio}</p>

                    <div className="mt-3 flex flex-wrap gap-1">
                      {person.interests.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-[#F6E9D2] px-2.5 py-0.5 text-[10px] font-bold text-[#24231F]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#24231F]/10 flex gap-2">
                    <button
                      onClick={() => toggleFollow(person.id)}
                      className={`flex-1 rounded-xl py-2 text-xs font-bold border-[1.5px] transition ${
                        isFollowing
                          ? 'bg-[#F4C66A] border-[#24231F] text-[#24231F]'
                          : 'bg-white border-[#24231F]/20 hover:border-[#24231F]'
                      }`}
                    >
                      {isFollowing ? 'Mengikuti ✓' : 'Ikuti'}
                    </button>
                    {incomingReq ? (
                      <button
                        onClick={() => void acceptFriendRequest(incomingReq.id)}
                        className="flex-1 rounded-xl py-2 text-xs font-extrabold inline-flex items-center justify-center gap-1 temu-btn-primary"
                      >
                        <Check className="h-3.5 w-3.5" /> Terima Teman
                      </button>
                    ) : (
                      <button
                        onClick={() => void sendFriendRequest(person.id)}
                        disabled={isFriend || isPendingSent}
                        className={`flex-1 rounded-xl py-2 text-xs font-extrabold inline-flex items-center justify-center gap-1 transition ${
                          isFriend
                            ? 'bg-[#264A3D]/15 text-[#264A3D] border border-[#264A3D]/30'
                            : isPendingSent
                            ? 'bg-[#FDF4DC] text-[#6A6357] border border-[#F2DC9B]'
                            : 'temu-btn-forest'
                        }`}
                      >
                        {isFriend ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Berteman
                          </>
                        ) : isPendingSent ? (
                          <>
                            <Clock className="h-3.5 w-3.5" /> Menunggu
                          </>
                        ) : (
                          <>
                            <UserPlus className="h-3.5 w-3.5" /> Tambah Teman
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Trending Rooms & Popular Games */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="temu-card p-5 space-y-3">
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <Mic className="h-4 w-4 text-[#C96B45]" /> Trending Voice Rooms
          </h3>
          {rooms.slice(0, 3).map((room) => (
            <div
              key={room.id}
              className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/10 p-3.5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <span className="text-[10px] font-extrabold text-[#C96B45]">{room.category}</span>
                <div className="text-sm font-extrabold truncate">{room.name}</div>
                <div className="text-[11px] text-[#5C574D]">
                  {room.participants.length}/{room.capacity} orang · {room.language}
                </div>
              </div>
              <button
                onClick={() => openVoiceRoom(room)}
                className="shrink-0 rounded-xl bg-[#264A3D] text-[#FFF7E8] px-3 py-1.5 text-xs font-extrabold"
              >
                Gabung
              </button>
            </div>
          ))}
        </div>

        <div className="temu-card p-5 space-y-3">
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <Gamepad2 className="h-4 w-4 text-[#264A3D]" /> Game Paling Sering Dimainkan
          </h3>
          {GAMES_CATALOG.filter((g) => g.featured)
            .slice(0, 3)
            .map((g) => (
              <div
                key={g.id}
                className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/10 p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-extrabold text-[#264A3D]">{g.category}</span>
                  <div className="text-sm font-extrabold truncate">{g.title}</div>
                  <div className="text-[11px] text-[#5C574D] truncate">{g.tagline}</div>
                </div>
                <button
                  onClick={() => openGame(g.id)}
                  className="shrink-0 rounded-xl bg-[#C96B45] text-[#FFF7E8] px-3 py-1.5 text-xs font-extrabold"
                >
                  Main
                </button>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
