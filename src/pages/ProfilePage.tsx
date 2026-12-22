import React, { useState } from 'react';
import { Save, ShieldCheck, Trash2, LogOut, Trophy, Mic, Clock, Eye, Check } from 'lucide-react';
import { INDONESIAN_CITIES, INTEREST_TAGS, type InterestTag, type ProfileVisibility } from '../../shared/types';
import { useTemu } from '../context/TemuContext';
import { TemuAvatar } from '../components/Illustrations';

const AVATAR_COLORS = ['#C96B45', '#264A3D', '#F4C66A', '#F3C7C7', '#E07A5F', '#4A6B5D'];

export function ProfilePage() {
  const { user, authMode, setShowAuthModal, updateProfile, logout, deleteAccount, setShowGuidelines, setRoute } = useTemu();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [city, setCity] = useState(user?.city ?? 'Jakarta');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [avatarColor, setAvatarColor] = useState(user?.avatarColor ?? '#C96B45');
  const [avatarSeed, setAvatarSeed] = useState(user?.avatarSeed ?? 'temu');
  const [interests, setInterests] = useState<InterestTag[]>(user?.interests ?? ['Gaming']);
  const [visibility, setVisibility] = useState<ProfileVisibility>(user?.visibility ?? 'public');
  const [saved, setSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!user) {
    return (
      <div className="temu-card p-10 text-center max-w-md mx-auto my-12">
        <h1 className="text-2xl font-extrabold">Masuk untuk Melihat Profil</h1>
        <p className="text-sm text-[#5C574D] mt-2">
          Atur avatar, minat, privasi profil, riwayat room, dan statistik permainanmu di TEMU.
        </p>
        <button
          onClick={() => setShowAuthModal(true)}
          className="mt-5 temu-btn-primary rounded-2xl px-6 py-3 text-sm font-extrabold"
        >
          Masuk ke TEMU
        </button>
      </div>
    );
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ displayName, city, bio, avatarColor, avatarSeed, interests, visibility });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Profile Hero Card */}
      <div className="temu-card p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <TemuAvatar seed={avatarSeed} color={avatarColor} name={displayName || user.displayName} size={74} />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-extrabold">{user.displayName}</h1>
              <span className="rounded-full bg-[#264A3D]/12 text-[#264A3D] px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                {authMode === 'supabase' ? 'Supabase Auth' : 'Sesi Lokal'}
              </span>
            </div>
            <p className="text-xs text-[#5C574D] font-semibold">
              @{user.username} · {user.city}
            </p>
            <p className="text-xs text-[#24231F] mt-1">{user.bio}</p>
          </div>
        </div>

        <button
          onClick={logout}
          className="temu-btn-secondary rounded-xl px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
        >
          <LogOut className="h-3.5 w-3.5" /> Keluar
        </button>
      </div>

      {/* Game & Voice Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {[
          { label: 'Game Dimainkan', val: user.stats.gamesPlayed, icon: Trophy, color: 'text-[#C96B45]' },
          { label: 'Kemenangan', val: user.stats.gamesWon, icon: Trophy, color: 'text-[#264A3D]' },
          { label: 'Room Di-Host', val: user.stats.roomsHosted, icon: Mic, color: 'text-[#C96B45]' },
          { label: 'Menit Nongkrong', val: user.stats.voiceMinutes, icon: Clock, color: 'text-[#264A3D]' },
        ].map((st) => {
          const Icon = st.icon;
          return (
            <div key={st.label} className="temu-card p-4">
              <Icon className={`h-4 w-4 ${st.color}`} />
              <div className="mt-2 text-2xl font-extrabold">{st.val}</div>
              <div className="text-[11px] font-semibold text-[#5C574D]">{st.label}</div>
            </div>
          );
        })}
      </div>

      {/* Edit Profile & Privacy Settings */}
      <form onSubmit={handleSave} className="temu-card p-6 space-y-4">
        <h2 className="text-lg font-extrabold">Pengaturan Profil & Privasi</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold mb-1">Nama Panggilan</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/20 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Kota</label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/20 px-3 py-2 text-sm"
            >
              {INDONESIAN_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">Bio Singkat</label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/20 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label className="block text-xs font-bold mb-1.5">Warna Avatar</label>
            <div className="flex gap-2">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAvatarColor(c)}
                  style={{ backgroundColor: c }}
                  className={`h-7 w-7 rounded-full border-2 ${
                    avatarColor === c ? 'border-[#24231F] scale-110' : 'border-transparent'
                  }`}
                  aria-label={`Pilih warna ${c}`}
                />
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1.5">Variasi Karakter</label>
            <button
              type="button"
              onClick={() => setAvatarSeed(Math.random().toString(36).slice(2, 9))}
              className="temu-btn-secondary rounded-xl px-3 py-1.5 text-xs font-bold"
            >
              Acak Gaya Avatar
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1.5">Minat Nongkrong</label>
          <div className="flex flex-wrap gap-1.5">
            {INTEREST_TAGS.map((tag) => {
              const active = interests.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() =>
                    setInterests((prev) =>
                      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag].slice(0, 6)
                    )
                  }
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    active ? 'bg-[#F4C66A] border-[#24231F]' : 'bg-white border-[#24231F]/15'
                  }`}
                >
                  #{tag}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2 border-t border-[#24231F]/10">
          <label className="text-xs font-bold mb-2 flex items-center gap-1.5">
            <Eye className="h-3.5 w-3.5 text-[#264A3D]" /> Visibilitas Profil (Privasi)
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(
              [
                { id: 'public', title: 'Publik', desc: 'Tampil di Explore Nusantara' },
                { id: 'friends', title: 'Teman Saja', desc: 'Hanya terlihat oleh teman' },
                { id: 'private', title: 'Privat', desc: 'Tersembunyi dari pencarian' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setVisibility(opt.id)}
                className={`rounded-xl p-3 text-left border-[1.5px] ${
                  visibility === opt.id ? 'bg-[#264A3D] text-[#FFF7E8] border-[#24231F]' : 'bg-white border-[#24231F]/15'
                }`}
              >
                <div className="text-xs font-extrabold">{opt.title}</div>
                <div className="text-[10px] opacity-80">{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setShowGuidelines(true)}
              className="text-xs font-bold text-[#264A3D] inline-flex items-center gap-1 hover:underline"
            >
              <ShieldCheck className="h-4 w-4" /> Pedoman Komunitas & Keamanan
            </button>
            <button
              type="button"
              onClick={() => setRoute('admin')}
              className="text-xs font-bold text-[#C96B45] inline-flex items-center gap-1 hover:underline"
            >
              Panel Pengelola / Moderasi →
            </button>
          </div>
          <button type="submit" className="temu-btn-primary rounded-xl px-5 py-2.5 text-xs font-extrabold inline-flex items-center gap-1.5">
            {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            {saved ? 'Tersimpan!' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>

      {/* Room History & Account Deletion */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="temu-card p-5">
          <h3 className="text-base font-extrabold mb-3">Riwayat Voice Room</h3>
          {user.roomHistory.length === 0 ? (
            <p className="text-xs text-[#5C574D]">Belum ada riwayat room. Yuk gabung ke Voice Room pertama!</p>
          ) : (
            <div className="space-y-2">
              {user.roomHistory.map((h) => (
                <div
                  key={`${h.roomId}-${h.joinedAt}`}
                  className="rounded-xl bg-[#FFF7E8] border border-[#24231F]/10 px-3 py-2 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-extrabold">{h.roomName}</div>
                    <div className="text-[10px] text-[#5C574D]">{h.category}</div>
                  </div>
                  <span className="text-[10px] font-bold text-[#C96B45]">{h.joinedAt}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="temu-card p-5 border-[#C96B45]/40 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-extrabold text-[#C96B45] flex items-center gap-1.5">
              <Trash2 className="h-4 w-4" /> Hapus Akun & Data Lokal
            </h3>
            <p className="text-xs text-[#5C574D] mt-1.5 leading-relaxed">
              Kamu berhak menghapus profil, riwayat room, dan data sesi kapan saja sesuai kontrol keamanan pengguna
              TEMU.
            </p>
          </div>
          {!confirmDelete ? (
            <button
              onClick={() => setConfirmDelete(true)}
              className="mt-4 rounded-xl bg-[#F3C7C7] text-[#24231F] border border-[#24231F] px-4 py-2 text-xs font-extrabold self-start hover:bg-[#C96B45] hover:text-[#FFF7E8] transition"
            >
              Hapus Akun Saya
            </button>
          ) : (
            <div className="mt-4 flex items-center gap-2">
              <button
                onClick={deleteAccount}
                className="rounded-xl bg-[#C96B45] text-[#FFF7E8] border border-[#24231F] px-4 py-2 text-xs font-extrabold"
              >
                Ya, Hapus Permanen
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="rounded-xl bg-white border border-[#24231F]/20 px-4 py-2 text-xs font-bold"
              >
                Batal
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
