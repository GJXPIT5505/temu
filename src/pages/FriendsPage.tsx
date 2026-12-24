import React, { useEffect, useState } from 'react';
import {
  Send,
  UserMinus,
  Ban,
  Mic,
  Check,
  X,
  MessageCircle,
  UserPlus,
  Sparkles,
  Search,
  Clock,
  Gamepad2,
  MapPin,
} from 'lucide-react';
import { useTemu } from '../context/TemuContext';
import { TemuAvatar } from '../components/Illustrations';

export function FriendsPage() {
  const {
    user,
    communityUsers,
    refreshUsers,
    friendIds,
    sentRequestUserIds,
    blockedIds,
    friendRequests,
    directMessages,
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    removeFriend,
    blockUser,
    unblockUser,
    sendDirectMessage,
    sendInviteToFriend,
    rooms,
    joinVoiceRoomByCode,
    openGameWithCode,
    setRoute,
  } = useTemu();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);
  const [dmInput, setDmInput] = useState('');
  const [inviteRoomId, setInviteRoomId] = useState<string>(rooms[0]?.id ?? '');

  useEffect(() => {
    void refreshUsers();
  }, [refreshUsers]);

  useEffect(() => {
    if (!inviteRoomId && rooms[0]?.id) setInviteRoomId(rooms[0].id);
  }, [rooms, inviteRoomId]);

  const friends = communityUsers.filter((u) => friendIds.includes(u.id) && !blockedIds.includes(u.id));
  const pendingRequests = friendRequests.filter((r) => r.status === 'pending');
  const blockedUsers = communityUsers.filter((u) => blockedIds.includes(u.id));

  const searchResults = searchQuery.trim()
    ? communityUsers.filter((u) => {
        if (u.id === user?.id || blockedIds.includes(u.id)) return false;
        const q = searchQuery.trim().toLowerCase();
        return (
          u.displayName.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          u.city.toLowerCase().includes(q)
        );
      })
    : [];

  const selectedFriend = friends.find((f) => f.id === selectedFriendId) ?? friends[0] ?? null;
  const selfId = user?.id ?? 'self';

  const conversation = selectedFriend
    ? directMessages.filter(
        (m) =>
          (m.fromUserId === selectedFriend.id && m.toUserId === selfId) ||
          (m.fromUserId === selfId && m.toUserId === selectedFriend.id)
      )
    : [];

  const handleSendDm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFriend || !dmInput.trim()) return;
    const text = dmInput;
    setDmInput('');
    await sendDirectMessage(selectedFriend.id, text);
  };

  const handleInviteToRoom = async () => {
    if (!selectedFriend) return;
    const room = rooms.find((r) => r.id === inviteRoomId) ?? rooms[0];
    if (!room) return;
    await sendInviteToFriend(selectedFriend.id, {
      kind: 'voice',
      code: room.code,
      name: room.name,
      roomId: room.id,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#C96B45]">
            Lingkaran Pertemanan
          </span>
          <h1 className="text-3xl font-extrabold mt-1">Friends & Direct Messages</h1>
        </div>
        <button
          onClick={() => setRoute('explore')}
          className="temu-btn-secondary rounded-xl px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
        >
          <UserPlus className="h-4 w-4" /> Jelajahi Pengguna
        </button>
      </div>

      {/* Real-time Friend Search Bar (Search by Name / @username / City & Add Friend) */}
      <div className="temu-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold flex items-center gap-2 text-[#264A3D]">
            <Search className="h-4 w-4 text-[#C96B45]" /> Cari &amp; Tambah Teman TEMU
          </h2>
          <span className="text-[11px] font-semibold text-[#6A6357]">
            {communityUsers.filter((u) => u.id !== user?.id).length} pengguna terdaftar
          </span>
        </div>

        <div className="relative">
          <Search className="h-4 w-4 text-[#6A6357] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (e.target.value.trim().length >= 2) void refreshUsers(e.target.value.trim());
            }}
            placeholder="Ketik nama teman, @username, atau kota untuk menambah pertemanan…"
            className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/20 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#C96B45]"
          />
        </div>

        {searchQuery.trim() && (
          <div className="space-y-2 pt-1">
            {searchResults.length === 0 ? (
              <p className="text-xs text-[#6A6357] py-2">
                Tidak ditemukan pengguna dengan kata kunci “{searchQuery}”. Pastikan temanmu sudah masuk ke akun TEMU!
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {searchResults.map((person) => {
                  const isFriend = friendIds.includes(person.id);
                  const isPendingSent = sentRequestUserIds.includes(person.id);
                  const incoming = pendingRequests.find((r) => r.fromUser.id === person.id);
                  return (
                    <div
                      key={person.id}
                      className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/10 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          <TemuAvatar
                            seed={person.avatarSeed}
                            color={person.avatarColor}
                            name={person.displayName}
                            size={38}
                          />
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#FFFDF9] ${
                              person.online ? 'bg-[#2E7D5B]' : 'bg-gray-400'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold truncate">{person.displayName}</div>
                          <div className="text-[11px] text-[#6A6357] truncate">
                            @{person.username} ·{' '}
                            <span className="inline-flex items-center gap-0.5 text-[#C96B45]">
                              <MapPin className="h-2.5 w-2.5" /> {person.city}
                            </span>
                          </div>
                        </div>
                      </div>

                      {isFriend ? (
                        <span className="rounded-full bg-[#E9F2EC] text-[#264A3D] px-3 py-1 text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0">
                          <Check className="h-3 w-3" /> Berteman
                        </span>
                      ) : incoming ? (
                        <button
                          onClick={() => void acceptFriendRequest(incoming.id)}
                          className="temu-btn-primary rounded-full px-3 py-1 text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0"
                        >
                          <Check className="h-3 w-3" /> Terima
                        </button>
                      ) : isPendingSent ? (
                        <span className="rounded-full bg-[#FDF4DC] text-[#6A6357] px-3 py-1 text-[11px] font-bold inline-flex items-center gap-1 shrink-0">
                          <Clock className="h-3 w-3" /> Menunggu
                        </span>
                      ) : (
                        <button
                          onClick={() => void sendFriendRequest(person.id)}
                          className="temu-btn-forest rounded-full px-3 py-1 text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0"
                        >
                          <UserPlus className="h-3 w-3" /> Tambah Teman
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Pending Friend Requests */}
      {pendingRequests.length > 0 && (
        <div className="temu-card p-5 space-y-3 border-[#C96B45]/40">
          <h2 className="text-sm font-extrabold flex items-center gap-2 text-[#C96B45]">
            <Sparkles className="h-4 w-4" /> Permintaan Pertemanan ({pendingRequests.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/12 p-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <TemuAvatar
                    seed={req.fromUser.avatarSeed}
                    color={req.fromUser.avatarColor}
                    name={req.fromUser.displayName}
                    size={40}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">{req.fromUser.displayName}</div>
                    <div className="text-[11px] text-[#5C574D]">
                      @{req.fromUser.username} · {req.fromUser.city}
                    </div>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => void acceptFriendRequest(req.id)}
                    className="rounded-xl bg-[#264A3D] text-[#FFF7E8] px-3 py-1.5 text-xs font-extrabold inline-flex items-center gap-1"
                  >
                    <Check className="h-3.5 w-3.5" /> Terima
                  </button>
                  <button
                    onClick={() => void rejectFriendRequest(req.id)}
                    className="rounded-xl bg-[#F3C7C7] text-[#24231F] px-2.5 py-1.5 text-xs font-bold"
                    aria-label="Tolak permintaan"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Split: Friend List + DM Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 temu-card p-4 space-y-3">
          <h2 className="text-sm font-extrabold">Daftar Teman ({friends.length})</h2>
          {friends.length === 0 ? (
            <p className="text-xs text-[#5C574D] py-4">
              Belum ada teman. Ketik nama temanmu di kolom pencarian di atas atau lihat siapa yang sedang online!
            </p>
          ) : (
            <div className="space-y-2">
              {friends.map((f) => {
                const active = selectedFriend?.id === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => setSelectedFriendId(f.id)}
                    className={`w-full rounded-2xl p-3 flex items-center justify-between gap-2 text-left border transition ${
                      active
                        ? 'bg-[#264A3D] text-[#FFF7E8] border-[#24231F]'
                        : 'bg-[#FFF7E8]/70 border-[#24231F]/10 hover:bg-[#F4C66A]/35'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative">
                        <TemuAvatar seed={f.avatarSeed} color={f.avatarColor} name={f.displayName} size={38} />
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#FFF7E8] ${
                            f.online ? 'bg-[#2E7D5B]' : 'bg-gray-400'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">{f.displayName}</div>
                        <div className={`text-[10px] ${active ? 'text-[#FFF7E8]/75' : 'text-[#5C574D]'}`}>
                          {f.online ? `Online · ${f.city}` : `Offline · ${f.city}`}
                        </div>
                      </div>
                    </div>
                    <MessageCircle className="h-4 w-4 shrink-0 opacity-70" />
                  </button>
                );
              })}
            </div>
          )}

          {blockedUsers.length > 0 && (
            <div className="pt-3 border-t border-[#24231F]/10 space-y-2">
              <div className="text-xs font-bold text-[#5C574D]">Pengguna Diblokir ({blockedUsers.length})</div>
              {blockedUsers.map((b) => (
                <div key={b.id} className="flex items-center justify-between text-xs bg-[#F3C7C7]/40 rounded-xl px-3 py-2">
                  <span>{b.displayName}</span>
                  <button onClick={() => unblockUser(b.id)} className="font-extrabold text-[#264A3D] underline">
                    Buka Blokir
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* DM Panel */}
        <div className="lg:col-span-8 temu-card p-5 flex flex-col h-[520px]">
          {!selectedFriend ? (
            <div className="flex-1 flex items-center justify-center text-sm text-[#5C574D] text-center px-6">
              Pilih teman di sebelah kiri untuk mulai mengobrol, mengirim undangan Voice Room, atau ajak mabar!
            </div>
          ) : (
            <>
              <div className="pb-3 border-b border-[#24231F]/10 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <TemuAvatar
                    seed={selectedFriend.avatarSeed}
                    color={selectedFriend.avatarColor}
                    name={selectedFriend.displayName}
                    size={40}
                  />
                  <div>
                    <div className="text-sm font-extrabold">{selectedFriend.displayName}</div>
                    <div className="text-[11px] text-[#5C574D]">
                      @{selectedFriend.username} · {selectedFriend.city}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {rooms.length > 0 && (
                    <>
                      <select
                        value={inviteRoomId}
                        onChange={(e) => setInviteRoomId(e.target.value)}
                        aria-label="Pilih room undangan"
                        className="rounded-xl bg-white border border-[#24231F]/20 px-2.5 py-1.5 text-[11px] font-bold max-w-[160px]"
                      >
                        {rooms.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => void handleInviteToRoom()}
                        className="rounded-xl bg-[#F4C66A] border border-[#24231F] px-3 py-1.5 text-[11px] font-extrabold inline-flex items-center gap-1"
                      >
                        <Mic className="h-3.5 w-3.5" /> Undang Room
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => void removeFriend(selectedFriend.id)}
                    title="Hapus teman"
                    className="rounded-xl bg-[#FFF7E8] border border-[#24231F]/15 p-1.5 hover:bg-[#F3C7C7]"
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => blockUser(selectedFriend.id)}
                    title="Blokir pengguna"
                    className="rounded-xl bg-[#FFF7E8] border border-[#24231F]/15 p-1.5 hover:bg-[#F3C7C7] text-[#C96B45]"
                  >
                    <Ban className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto py-4 space-y-2.5 pr-1">
                {conversation.length === 0 ? (
                  <p className="text-center text-xs text-[#5C574D] pt-10">
                    Mulai sapa {selectedFriend.displayName} atau kirim undangan Voice Room / Game!
                  </p>
                ) : (
                  conversation.map((m) => {
                    const mine = m.fromUserId === selfId;
                    return (
                      <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs ${
                            mine
                              ? 'bg-[#264A3D] text-[#FFF7E8]'
                              : 'bg-[#FFF7E8] border border-[#24231F]/12 text-[#24231F]'
                          }`}
                        >
                          <p className="leading-relaxed">{m.text}</p>
                          {m.roomInvite && (() => {
                            const invite = m.roomInvite;
                            return (
                              <button
                                onClick={() => void joinVoiceRoomByCode(invite.roomCode)}
                                className="mt-2 w-full rounded-xl bg-[#F4C66A] text-[#24231F] px-3 py-1.5 text-[11px] font-extrabold text-left flex items-center justify-between gap-2"
                              >
                                <span className="truncate">🎙️ {invite.roomName}</span>
                                <span className="font-mono shrink-0">{invite.roomCode}</span>
                              </button>
                            );
                          })()}
                          {m.gameInvite && (() => {
                            const gInv = m.gameInvite;
                            return (
                              <button
                                onClick={() => openGameWithCode(gInv.gameId, gInv.sessionCode)}
                                className="mt-2 w-full rounded-xl bg-[#C96B45] text-[#FFFDF9] px-3 py-1.5 text-[11px] font-extrabold text-left flex items-center justify-between gap-2"
                              >
                                <span className="inline-flex items-center gap-1 truncate">
                                  <Gamepad2 className="h-3.5 w-3.5 shrink-0" /> {gInv.gameTitle}
                                </span>
                                <span className="font-mono shrink-0">{gInv.sessionCode}</span>
                              </button>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSendDm} className="pt-3 border-t border-[#24231F]/10 flex gap-2">
                <input
                  type="text"
                  value={dmInput}
                  onChange={(e) => setDmInput(e.target.value)}
                  placeholder={`Kirim pesan ke ${selectedFriend.displayName}…`}
                  className="flex-1 rounded-xl bg-white border-[1.5px] border-[#24231F]/20 px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#C96B45]"
                />
                <button type="submit" className="temu-btn-primary rounded-xl px-4 py-2 text-xs font-extrabold">
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
