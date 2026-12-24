import React, { useState } from 'react';
import { X, Link2, Check, Send, Users } from 'lucide-react';
import type { GameId } from '../../shared/types';
import { useTemu } from '../context/TemuContext';
import { TemuAvatar } from './Illustrations';

interface InviteFriendsModalProps {
  open: boolean;
  onClose: () => void;
  kind: 'voice' | 'game';
  code: string;
  name: string;
  roomId?: string;
  gameId?: GameId;
  inviteUrl: string;
}

export function InviteFriendsModal({
  open,
  onClose,
  kind,
  code,
  name,
  roomId,
  gameId,
  inviteUrl,
}: InviteFriendsModalProps) {
  const { communityUsers, friendIds, blockedIds, sendInviteToFriend } = useTemu();
  const [invitedIds, setInvitedIds] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const friends = communityUsers
    .filter((u) => friendIds.includes(u.id) && !blockedIds.includes(u.id))
    .sort((a, b) => Number(b.online) - Number(a.online));

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleInvite = async (friendId: string) => {
    const ok = await sendInviteToFriend(friendId, { kind, code, name, roomId, gameId });
    if (ok) {
      setInvitedIds((prev) => (prev.includes(friendId) ? prev : [...prev, friendId]));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24231F]/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[2rem] bg-[#FFFDF9] border border-[#24231F]/10 shadow-[0_30px_80px_-24px_rgba(36,35,31,0.35)] p-6 space-y-4 max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#C96B45]">
              Undang ke {kind === 'game' ? 'Room Game' : 'Voice Room'}
            </span>
            <h2 className="text-lg font-extrabold text-[#24231F] mt-0.5 line-clamp-1">{name}</h2>
            <p className="text-xs text-[#6A6357]">
              Kode: <span className="font-mono font-extrabold text-[#264A3D]">{code}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#24231F]/15 hover:bg-[#FFF7E8]"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Direct Clickable Invite Link */}
        <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/10 p-3 space-y-2">
          <div className="text-[11px] font-bold text-[#264A3D]">Link Invite Langsung Masuk</div>
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={inviteUrl}
              className="flex-1 rounded-xl bg-white border border-[#24231F]/12 px-2.5 py-1.5 text-[11px] font-mono text-[#24231F] truncate"
            />
            <button
              onClick={handleCopyUrl}
              className="temu-btn-primary rounded-xl px-3 py-1.5 text-xs font-extrabold inline-flex items-center gap-1 shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
              {copied ? 'Disalin!' : 'Salin Link'}
            </button>
          </div>
          <p className="text-[10px] text-[#6A6357]">
            Saat teman yang sudah punya akun TEMU klik link ini, mereka otomatis langsung masuk ke room ini!
          </p>
        </div>

        {/* Invite from Friends List */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          <div className="text-xs font-extrabold text-[#24231F]">Undang dari Pertemanan ({friends.length})</div>
          {friends.length === 0 ? (
            <div className="rounded-2xl bg-[#FFF7E8]/60 border border-[#24231F]/8 p-6 text-center space-y-1">
              <Users className="h-6 w-6 mx-auto text-[#C96B45]/70" />
              <p className="text-xs font-bold text-[#24231F]">Belum ada teman di daftar pertemanan.</p>
              <p className="text-[11px] text-[#6A6357]">
                Salin link invite di atas atau tambahkan teman lewat menu Friends / daftar online.
              </p>
            </div>
          ) : (
            friends.map((f) => {
              const sent = invitedIds.includes(f.id);
              return (
                <div
                  key={f.id}
                  className="rounded-2xl bg-[#FFF7E8]/70 border border-[#24231F]/8 p-2.5 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <TemuAvatar seed={f.avatarSeed} color={f.avatarColor} name={f.displayName} size={36} />
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#FFFDF9] ${
                          f.online ? 'bg-[#2E7D5B]' : 'bg-gray-400'
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">{f.displayName}</div>
                      <div className="text-[10px] text-[#6A6357] truncate">
                        {f.online ? 'Online' : 'Offline'} · @{f.username}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => void handleInvite(f.id)}
                    disabled={sent}
                    className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 transition ${
                      sent
                        ? 'bg-[#E9F2EC] text-[#264A3D]'
                        : 'temu-btn-forest'
                    }`}
                  >
                    {sent ? (
                      <>
                        <Check className="h-3 w-3" /> Terkirim
                      </>
                    ) : (
                      <>
                        <Send className="h-3 w-3" /> Undang
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
