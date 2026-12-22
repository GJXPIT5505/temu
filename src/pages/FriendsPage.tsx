import React, { useState } from 'react';
import { Send, UserMinus, Ban, Mic, Check, X, MessageCircle, UserPlus, Sparkles } from 'lucide-react';
import { useTemu } from '../context/TemuContext';
import { TemuAvatar } from '../components/Illustrations';

export function FriendsPage() {
  const {
    user,
    communityUsers,
    friendIds,
    blockedIds,
    friendRequests,
    directMessages,
    acceptFriendRequest,
    rejectFriendRequest,
    removeFriend,
    blockUser,
    unblockUser,
    sendDirectMessage,
    rooms,
    openVoiceRoom,
    setRoute,
  } = useTemu();

  const friends = communityUsers.filter((u) => friendIds.includes(u.id) && !blockedIds.includes(u.id));
  const pendingRequests = friendRequests.filter((r) => r.status === 'pending');
  const blockedUsers = communityUsers.filter((u) => blockedIds.includes(u.id));

  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(friends[0]?.id ?? null);
  const [dmInput, setDmInput] = useState('');
  const [inviteRoomId, setInviteRoomId] = useState<string>(rooms[0]?.id ?? '');

  const selectedFriend = friends.find((f) => f.id === selectedFriendId) ?? friends[0] ?? null;
  const selfId = user?.id ?? 'self';

  const conversation = selectedFriend
    ? directMessages.filter(
        (m) =>
          (m.fromUserId === selectedFriend.id && (m.toUserId === selfId || m.toUserId === 'self')) ||
          ((m.fromUserId === selfId || m.fromUserId === 'self') && m.toUserId === selectedFriend.id)
      )
    : [];

  const handleSendDm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFriend || !dmInput.trim()) return;
    sendDirectMessage(selectedFriend.id, dmInput);
    setDmInput('');
  };

  const handleInviteToRoom = () => {
    if (!selectedFriend) return;
    const room = rooms.find((r) => r.id === inviteRoomId) ?? rooms[0];
    if (!room) return;
    sendDirectMessage(selectedFriend.id, `Yuk nongkrong & mabar di "${room.name}"!`, {
      roomId: room.id,
      roomCode: room.code,
      roomName: room.name,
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
          <UserPlus className="h-4 w-4" /> Cari Teman Baru
        </button>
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
                    <div className="text-[11px] text-[#5C574D]">{req.fromUser.city}</div>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => acceptFriendRequest(req.id)}
                    className="rounded-xl bg-[#264A3D] text-[#FFF7E8] px-3 py-1.5 text-xs font-extrabold inline-flex items-center gap-1"
                  >
                    <Check className="h-3.5 w-3.5" /> Terima
                  </button>
                  <button
                    onClick={() => rejectFriendRequest(req.id)}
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
            <p className="text-xs text-[#5C574D] py-4">Belum ada teman. Jelajahi Explore untuk kenalan!</p>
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
                            f.online ? 'bg-[#F4C66A]' : 'bg-gray-400'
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
            <div className="flex-1 flex items-center justify-center text-sm text-[#5C574D]">
              Pilih teman di sebelah kiri untuk mulai mengobrol atau mengundang ke Voice Room.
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
                    onClick={handleInviteToRoom}
                    className="rounded-xl bg-[#F4C66A] border border-[#24231F] px-3 py-1.5 text-[11px] font-extrabold inline-flex items-center gap-1"
                  >
                    <Mic className="h-3.5 w-3.5" /> Undang Room
                  </button>
                  <button
                    onClick={() => removeFriend(selectedFriend.id)}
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
                    Mulai sapa {selectedFriend.displayName} atau kirim undangan Voice Room!
                  </p>
                ) : (
                  conversation.map((m) => {
                    const mine = m.fromUserId === selfId || m.fromUserId === 'self';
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
                                onClick={() => {
                                  const found = rooms.find((r) => r.id === invite.roomId);
                                  if (found) openVoiceRoom(found, invite.roomCode);
                                }}
                                className="mt-2 w-full rounded-xl bg-[#F4C66A] text-[#24231F] px-3 py-1.5 text-[11px] font-extrabold text-left flex items-center justify-between gap-2"
                              >
                                <span>🎙️ {invite.roomName}</span>
                                <span className="font-mono">{invite.roomCode}</span>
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
