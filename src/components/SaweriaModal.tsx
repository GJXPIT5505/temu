import React, { useEffect, useState } from 'react';
import { X, Coffee, ExternalLink, Copy, Check, Heart, Sparkles } from 'lucide-react';
import { useTemu } from '../context/TemuContext';
import { playSfx } from '../games/soundSynth';

export const SAWERIA_URL = 'https://saweria.co/sipit5505';
const SAWERIA_QR_SRC = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=6&data=${encodeURIComponent(SAWERIA_URL)}`;

export function formatRupiah(amount: number): string {
  return `Rp ${Math.max(0, Math.round(amount)).toLocaleString('id-ID')}`;
}

export function SaweriaModal() {
  const { showSaweriaModal, setShowSaweriaModal, recentDonations } = useTemu();
  const [copied, setCopied] = useState(false);

  if (!showSaweriaModal) return null;

  const handleCopy = () => {
    navigator.clipboard?.writeText(SAWERIA_URL).catch(() => {});
    setCopied(true);
    playSfx('pop', 0.7);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24231F]/60 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={() => setShowSaweriaModal(false)}
    >
      <div
        className="w-full max-w-md rounded-[2rem] bg-[#FFFDF9] border border-[#24231F]/10 shadow-[0_30px_80px_-24px_rgba(36,35,31,0.35)] p-6 space-y-4 my-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF4DC] border border-[#F2DC9B] px-3 py-0.5 text-[11px] font-extrabold text-[#B37819]">
              <Coffee className="h-3 w-3" /> Traktir Developer TEMU
            </span>
            <h2 className="mt-2 text-xl font-extrabold text-[#24231F]">Dukung TEMU via Saweria</h2>
            <p className="text-xs text-[#6A6357] mt-0.5 leading-relaxed">
              Dukunganmu membantu server Voice Room &amp; 30 game tetap gratis dan makin seru buat semua anak Nusantara!
            </p>
          </div>
          <button
            onClick={() => setShowSaweriaModal(false)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#24231F]/15 hover:bg-[#FFF7E8] shrink-0"
            aria-label="Tutup modal Saweria"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scannable QR Code + Direct Saweria Button */}
        <div className="rounded-3xl bg-[#FFFBEF] border-2 border-[#F2DC9B] p-4 flex flex-col items-center text-center space-y-3">
          <div className="rounded-2xl bg-white p-2.5 border border-[#24231F]/10 shadow-xs">
            <img
              src={SAWERIA_QR_SRC}
              alt="QR Code Saweria TEMU (sipit5505)"
              width={168}
              height={168}
              className="rounded-xl block"
            />
          </div>
          <div className="text-[11px] font-semibold text-[#6A6357]">
            Scan QR atau klik tombol di bawah · QRIS, GoPay, OVO, DANA, LinkAja
          </div>
          <div className="flex flex-wrap justify-center gap-2 w-full">
            <a
              href={SAWERIA_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => playSfx('open', 0.8)}
              className="flex-1 temu-btn-primary rounded-full px-4 py-2.5 text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
            >
              <Coffee className="h-3.5 w-3.5" /> Buka Saweria
              <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="temu-btn-secondary rounded-full px-4 py-2.5 text-xs font-bold inline-flex items-center gap-1.5"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#264A3D]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Disalin!' : 'Salin Link'}
            </button>
          </div>
        </div>

        {/* Live Recent Supporters */}
        <div className="space-y-2">
          <div className="text-xs font-extrabold text-[#264A3D] flex items-center gap-1.5">
            <Heart className="h-3.5 w-3.5 text-[#C96B45]" /> Supporter Terbaru ({recentDonations.length})
          </div>
          {recentDonations.length === 0 ? (
            <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/8 px-4 py-3 text-xs text-[#6A6357] text-center">
              Jadilah supporter pertama yang traktir kopi untuk TEMU! ☕✨
            </div>
          ) : (
            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {recentDonations.slice(0, 8).map((d) => (
                <div
                  key={d.id}
                  className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/8 px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#24231F] truncate">{d.donatorName}</span>
                    <span className="rounded-full bg-[#F4C66A]/65 px-2 py-0.5 text-[10px] font-extrabold text-[#24231F] shrink-0">
                      {formatRupiah(d.amount)}
                    </span>
                  </div>
                  {d.message && <p className="text-[11px] text-[#6A6357] mt-0.5 break-words">“{d.message}”</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function SaweriaLiveToast() {
  const { liveDonationToast, dismissDonationToast } = useTemu();

  useEffect(() => {
    if (!liveDonationToast) return;
    playSfx('win', 0.85);
    const t = setTimeout(() => dismissDonationToast(), 8000);
    return () => clearTimeout(t);
  }, [liveDonationToast, dismissDonationToast]);

  if (!liveDonationToast) return null;

  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,420px)]">
      <div className="rounded-3xl bg-[#264A3D] text-[#FFFDF9] border-2 border-[#F4C66A] shadow-[0_20px_50px_-14px_rgba(38,74,61,0.55)] px-4 py-3.5 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F4C66A] text-[#24231F]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#F4C66A]">
              Traktiran Saweria Masuk! ☕
            </div>
            <div className="text-sm font-extrabold truncate">
              {liveDonationToast.donatorName} · {formatRupiah(liveDonationToast.amount)}
            </div>
            {liveDonationToast.message && (
              <p className="text-xs text-[#FFFDF9]/85 mt-0.5 break-words">“{liveDonationToast.message}”</p>
            )}
          </div>
        </div>
        <button
          onClick={dismissDonationToast}
          className="p-1 rounded-full hover:bg-[#FFFDF9]/15 shrink-0"
          aria-label="Tutup notifikasi"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
