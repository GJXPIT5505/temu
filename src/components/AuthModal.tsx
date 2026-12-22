import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { X, Mail, ShieldCheck, Sparkles, AlertCircle, CheckCircle2 } from 'lucide-react';
import { INDONESIAN_CITIES, INTEREST_TAGS, type InterestTag } from '../../shared/types';
import { useTemu } from '../context/TemuContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { TemuLogo } from './Illustrations';

export function AuthModal() {
  const { showAuthModal, setShowAuthModal, loginLocal, loginSupabaseEmail, loginSupabaseGoogle, setShowGuidelines } =
    useTemu();
  const [tab, setTab] = useState<'local' | 'supabase'>(isSupabaseConfigured ? 'supabase' : 'local');
  const [authSubMode, setAuthSubMode] = useState<'signin' | 'signup'>('signin');

  // Local instant profile
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [city, setCity] = useState<string>('Yogyakarta');
  const [interests, setInterests] = useState<InterestTag[]>(['Gaming', 'Random Talk', 'Musik']);
  const [ageConfirmed, setAgeConfirmed] = useState(false);

  // Supabase Email Auth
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

  const handleLocalSubmit = (e: React.FormEvent) => {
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
    });
  };

  const handleSupabaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!ageConfirmed) {
      setError('Mohon konfirmasi usia 13+ dan setujui Pedoman Komunitas TEMU.');
      return;
    }
    setLoading(true);
    const err = await loginSupabaseEmail(email, password, authSubMode, displayName);
    setLoading(false);
    if (err) setError(err);
  };

  const handleGoogle = async () => {
    setError(null);
    if (!ageConfirmed) {
      setError('Mohon konfirmasi usia 13+ terlebih dahulu sebelum masuk.');
      return;
    }
    const err = await loginSupabaseGoogle();
    if (err) setError(err);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#24231F]/60 backdrop-blur-xs p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative w-full max-w-lg rounded-[2rem] bg-[#FFFDF9] border border-[#24231F]/10 shadow-[0_30px_80px_-24px_rgba(36,35,31,0.35)] p-7 my-8"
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

        {/* Auth mode selector */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-[#F6E9D2] p-1 border border-[#24231F]/15">
          <button
            type="button"
            onClick={() => {
              setTab('local');
              setError(null);
            }}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'local' ? 'bg-[#264A3D] text-[#FFF7E8]' : 'text-[#24231F] hover:bg-[#FFF7E8]/60'
            }`}
          >
            Masuk Cepat (Mode Lokal)
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('supabase');
              setError(null);
            }}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'supabase' ? 'bg-[#264A3D] text-[#FFF7E8]' : 'text-[#24231F] hover:bg-[#FFF7E8]/60'
            }`}
          >
            Supabase Auth (Email/Google)
          </button>
        </div>

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl bg-[#F3C7C7]/60 border border-[#C96B45] px-3.5 py-2.5 text-xs font-semibold text-[#24231F]">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#C96B45] mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {tab === 'local' ? (
          <form onSubmit={handleLocalSubmit} className="mt-4 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Nama Panggilan *</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="cth. Bima Pratama"
                  className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm focus:outline-none focus:border-[#C96B45]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="cth. bima_jogja"
                  className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm focus:outline-none focus:border-[#C96B45]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Kota Asal / Domisili</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm focus:outline-none focus:border-[#C96B45]"
              >
                {INDONESIAN_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">Minat Nongkrong (maks 5)</label>
              <div className="flex flex-wrap gap-1.5">
                {INTEREST_TAGS.map((tag) => {
                  const active = interests.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleInterest(tag)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
                        active
                          ? 'bg-[#F4C66A] border-[#24231F] text-[#24231F]'
                          : 'bg-white border-[#24231F]/15 text-[#5C574D] hover:border-[#24231F]/40'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-start gap-2.5 rounded-2xl bg-[#264A3D]/8 border border-[#264A3D]/20 p-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                className="mt-0.5 accent-[#264A3D] h-4 w-4"
              />
              <span className="text-[#24231F] leading-relaxed">
                Saya berusia <strong>13 tahun ke atas</strong> (atau dalam pengawasan orang tua untuk usia remaja) dan
                setuju mematuhi{' '}
                <button
                  type="button"
                  onClick={() => setShowGuidelines(true)}
                  className="underline font-bold text-[#C96B45]"
                >
                  Pedoman Komunitas & Keamanan TEMU
                </button>
                .
              </span>
            </label>

            <button type="submit" className="w-full temu-btn-primary rounded-2xl py-3 text-sm font-extrabold flex items-center justify-center gap-2">
              <Sparkles className="h-4 w-4" />
              Masuk & Mulai Nongkrong
            </button>
          </form>
        ) : (
          <form onSubmit={handleSupabaseSubmit} className="mt-4 space-y-3.5">
            {!isSupabaseConfigured ? (
              <div className="rounded-2xl bg-[#F4C66A]/35 border border-[#24231F]/25 p-3.5 text-xs text-[#24231F]">
                <p className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#264A3D]" />
                  Supabase Auth Memerlukan Konfigurasi (.env)
                </p>
                <p className="mt-1 text-[#5C574D]">
                  Isi <code className="font-mono bg-white/70 px-1 rounded">VITE_SUPABASE_URL</code> dan{' '}
                  <code className="font-mono bg-white/70 px-1 rounded">VITE_SUPABASE_ANON_KEY</code> di file{' '}
                  <code className="font-mono bg-white/70 px-1 rounded">.env</code> untuk mengaktifkan login Email &
                  Google Supabase. Untuk testing langsung, gunakan tab <strong>Masuk Cepat (Mode Lokal)</strong>.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#264A3D]/10 border border-[#264A3D]/25 p-2.5 text-xs flex items-center gap-2 text-[#264A3D] font-semibold">
                <CheckCircle2 className="h-4 w-4" /> Supabase Auth terhubung dan siap digunakan.
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAuthSubMode('signin')}
                className={`flex-1 py-1.5 rounded-xl text-xs font-bold border ${
                  authSubMode === 'signin' ? 'bg-[#F4C66A] border-[#24231F]' : 'bg-white border-[#24231F]/20'
                }`}
              >
                Masuk Akun
              </button>
              <button
                type="button"
                onClick={() => setAuthSubMode('signup')}
                className={`flex-1 py-1.5 rounded-xl text-xs font-bold border ${
                  authSubMode === 'signup' ? 'bg-[#F4C66A] border-[#24231F]' : 'bg-white border-[#24231F]/20'
                }`}
              >
                Daftar Baru
              </button>
            </div>

            {authSubMode === 'signup' && (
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
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="kamu@contoh.id"
                className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Kata Sandi</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                className="mt-0.5 accent-[#264A3D] h-4 w-4"
              />
              <span>Saya berusia 13+ dan menyetujui Pedoman Komunitas TEMU.</span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full temu-btn-primary rounded-2xl py-2.5 text-sm font-extrabold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Mail className="h-4 w-4" />
              {loading ? 'Memproses…' : authSubMode === 'signin' ? 'Masuk dengan Email' : 'Daftar dengan Email'}
            </button>

            <button
              type="button"
              onClick={handleGoogle}
              className="w-full temu-btn-secondary rounded-2xl py-2.5 text-sm font-bold"
            >
              Lanjutkan dengan Google
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
}
