import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { X, Mail, Sparkles, AlertCircle } from 'lucide-react';
import { INDONESIAN_CITIES, INTEREST_TAGS, type InterestTag } from '../../shared/types';
import { useTemu } from '../context/TemuContext';
import { AVATAR_PRESETS, TemuLogo } from './Illustrations';
import { AvatarCustomizer } from './AvatarCustomizer';

export function AuthModal() {
  const { showAuthModal, setShowAuthModal, loginLocal, loginSupabaseEmail, loginSupabaseGoogle, setShowGuidelines } =
    useTemu();
  const [tab, setTab] = useState<'register' | 'google'>('register');
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [emailMode, setEmailMode] = useState<'signin' | 'signup'>('signin');

  // Daftar Baru (profil lengkap + avatar custom)
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [city, setCity] = useState<string>('Yogyakarta');
  const [avatarSeed, setAvatarSeed] = useState<string>(AVATAR_PRESETS[0].seed);
  const [avatarColor, setAvatarColor] = useState<string>(AVATAR_PRESETS[0].color);
  const [interests, setInterests] = useState<InterestTag[]>(['Gaming', 'Random Talk', 'Musik']);
  const [ageConfirmed, setAgeConfirmed] = useState(false);

  // Email fallback inside Login tab
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!showAuthModal) return null;

  const toggleInterest = (tag: InterestTag) => {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : prev.length < 5 ? [...prev, tag] : prev
    );
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!displayName.trim() || displayName.trim().length < 2) {
      setError('Masukkan nama panggilan minimal 2 karakter.');
      return;
    }
    if (!ageConfirmed) {
      setError('Konfirmasi usia 13+ dan Pedoman Komunitas diperlukan untuk keamanan bersama.');
      return;
    }
    loginLocal({
      displayName: displayName.trim(),
      username: username.trim() || displayName.trim().toLowerCase().replace(/\s+/g, '_'),
      city,
      interests,
      ageVerified13Plus: ageConfirmed,
      avatarSeed,
      avatarColor,
    });
  };

  const handleGoogle = async () => {
    setError(null);
    if (!ageConfirmed) {
      setError('Mohon centang konfirmasi usia 13+ terlebih dahulu sebelum masuk.');
      return;
    }
    const err = await loginSupabaseGoogle();
    if (err) setError(err);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!ageConfirmed) {
      setError('Mohon konfirmasi usia 13+ dan setujui Pedoman Komunitas TEMU.');
      return;
    }
    setLoading(true);
    const err = await loginSupabaseEmail(email, password, emailMode, displayName);
    setLoading(false);
    if (err) setError(err);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#24231F]/60 backdrop-blur-xs p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative w-full max-w-lg rounded-[2rem] bg-[#FFFDF9] border border-[#24231F]/10 shadow-[0_30px_80px_-24px_rgba(36,35,31,0.35)] p-6 sm:p-7 my-8 max-h-[92vh] overflow-y-auto"
      >
        <button
          onClick={() => setShowAuthModal(false)}
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-[#24231F]/20 hover:bg-[#F4C66A]/40"
          aria-label="Tutup modal masuk"
        >
          <X className="h-4 w-4" />
        </button>

        <TemuLogo />
        <h2 className="mt-4 text-2xl font-extrabold text-[#24231F]">Masuk ke TEMU</h2>
        <p className="text-sm text-[#5C574D] mt-1">
          Teman jauh, serasa dekat. Bukan aplikasi dating — murni nongkrong, voice chat & mabar sehat.
        </p>

        {/* 2 Pilihan Bersih: Daftar Baru | Login dengan Google */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-[#F6E9D2] p-1 border border-[#24231F]/15">
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setError(null);
            }}
            className={`rounded-xl py-2.5 text-xs font-extrabold transition ${
              tab === 'register' ? 'bg-[#264A3D] text-[#FFF7E8] shadow-xs' : 'text-[#24231F] hover:bg-[#FFF7E8]/60'
            }`}
          >
            Daftar Baru
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('google');
              setError(null);
            }}
            className={`rounded-xl py-2.5 text-xs font-extrabold transition ${
              tab === 'google' ? 'bg-[#264A3D] text-[#FFF7E8] shadow-xs' : 'text-[#24231F] hover:bg-[#FFF7E8]/60'
            }`}
          >
            Login dengan Google
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-[#C96B45]/12 border border-[#C96B45]/40 px-3.5 py-2.5 text-xs text-[#8C3B1E]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {tab === 'register' ? (
          <form onSubmit={handleRegisterSubmit} className="mt-4 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Nama Panggilan *</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="cth: Raka Senja"
                  className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm focus:border-[#C96B45] focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="raka_jogja"
                  className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm focus:border-[#C96B45] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Kota Asal / Domisili (Seluruh Indonesia)</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm focus:border-[#C96B45] focus:outline-none"
              >
                {INDONESIAN_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <AvatarCustomizer
              seed={avatarSeed}
              color={avatarColor}
              name={displayName || 'Teman TEMU'}
              compact
              onChange={(nextSeed, nextColor) => {
                setAvatarSeed(nextSeed);
                setAvatarColor(nextColor);
              }}
            />

            <div>
              <label className="block text-xs font-bold mb-1.5">Pilih Minat (maks 5)</label>
              <div className="flex flex-wrap gap-1.5">
                {INTEREST_TAGS.map((tag) => {
                  const selected = interests.includes(tag);
                  return (
                    <button
                      type="button"
                      key={tag}
                      onClick={() => toggleInterest(tag)}
                      className={`px-2.5 py-1 rounded-full text-xs font-bold border transition ${
                        selected
                          ? 'bg-[#F4C66A] text-[#24231F] border-[#24231F]'
                          : 'bg-white text-[#5C574D] border-[#24231F]/20 hover:border-[#24231F]/50'
                      }`}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-start gap-2.5 rounded-xl bg-[#FFF7E8] border border-[#24231F]/15 p-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#264A3D]"
              />
              <span className="text-[#5C574D]">
                Saya berusia <strong>13 tahun ke atas</strong> dan setuju mengikuti{' '}
                <button
                  type="button"
                  onClick={() => setShowGuidelines(true)}
                  className="underline font-bold text-[#264A3D]"
                >
                  Pedoman Komunitas TEMU
                </button>{' '}
                (anti-bully, bukan aplikasi dating, izin mikrofon eksplisit).
              </span>
            </label>

            <button
              type="submit"
              className="w-full temu-btn-primary rounded-2xl py-3 text-sm font-extrabold flex items-center justify-center gap-2"
            >
              <Sparkles className="h-4 w-4" />
              Daftar & Mulai Nongkrong
            </button>
          </form>
        ) : (
          <div className="mt-5 space-y-4">
            <label className="flex items-start gap-2.5 rounded-xl bg-[#FFF7E8] border border-[#24231F]/15 p-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#264A3D]"
              />
              <span className="text-[#5C574D]">
                Saya berusia <strong>13+</strong> dan menyetujui{' '}
                <button
                  type="button"
                  onClick={() => setShowGuidelines(true)}
                  className="underline font-bold text-[#264A3D]"
                >
                  Pedoman Komunitas TEMU
                </button>
                .
              </span>
            </label>

            <button
              type="button"
              onClick={handleGoogle}
              className="w-full rounded-2xl bg-white border-[1.5px] border-[#24231F]/25 hover:border-[#24231F] hover:bg-[#FFF7E8] py-3.5 px-4 text-sm font-extrabold text-[#24231F] flex items-center justify-center gap-2.5 shadow-xs transition"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.64v3h3.88c2.27-2.09 3.54-5.17 3.54-8.88Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.16-4.06 1.16-3.12 0-5.77-2.11-6.72-4.95H1.27v3.1A12 12 0 0 0 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.3a7.18 7.18 0 0 1 0-4.6V6.6H1.27a12 12 0 0 0 0 10.8l4.01-3.1Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.6l4.01 3.1C6.23 6.86 8.88 4.75 12 4.75Z"
                />
              </svg>
              Lanjutkan dengan Google
            </button>

            <div className="relative flex items-center justify-center">
              <div className="border-t border-[#24231F]/12 w-full" />
              <button
                type="button"
                onClick={() => setShowEmailForm((v) => !v)}
                className="absolute bg-[#FFFDF9] px-3 text-[11px] font-bold text-[#6A6357] hover:text-[#264A3D]"
              >
                {showEmailForm ? 'Sembunyikan login email' : 'atau masuk pakai Email'}
              </button>
            </div>

            {showEmailForm && (
              <form onSubmit={handleEmailSubmit} className="space-y-3 pt-1">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEmailMode('signin')}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-bold border ${
                      emailMode === 'signin' ? 'bg-[#F4C66A] border-[#24231F]' : 'bg-white border-[#24231F]/20'
                    }`}
                  >
                    Masuk Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmailMode('signup')}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-bold border ${
                      emailMode === 'signup' ? 'bg-[#F4C66A] border-[#24231F]' : 'bg-white border-[#24231F]/20'
                    }`}
                  >
                    Daftar Email
                  </button>
                </div>

                {emailMode === 'signup' && (
                  <div>
                    <label className="block text-xs font-bold mb-1">Nama Panggilan</label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Nama panggilanmu"
                      className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="kamu@contoh.id"
                    required
                    className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Kata Sandi</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    minLength={6}
                    required
                    className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full temu-btn-primary rounded-2xl py-2.5 text-sm font-extrabold flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <Mail className="h-4 w-4" />
                  {loading ? 'Memproses…' : emailMode === 'signin' ? 'Masuk dengan Email' : 'Daftar dengan Email'}
                </button>
              </form>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
}
