import React, { useState } from 'react';
import { ShieldAlert, ShieldCheck, X, Flag, CheckCircle2 } from 'lucide-react';
import { useTemu } from '../context/TemuContext';
import { submitSafetyReportApi } from '../lib/realtime';

const REPORT_REASONS = [
  'Ujaran kebencian / SARA / perundungan',
  'Spam suara atau spam pesan berulang',
  'Konten tidak pantas / pelanggaran batas usia',
  'Penipuan / promosi link mencurigakan',
  'Perilaku mengganggu di Voice Room',
];

export function SafetyModals() {
  const { user, reportTarget, setReportTarget, blockUser, showGuidelines, setShowGuidelines } = useTemu();
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    setError(null);
    try {
      const res = await submitSafetyReportApi({
        reporterId: user?.id ?? 'anonymous',
        reporterName: user?.displayName ?? 'Pengguna Anonim',
        targetUserId: reportTarget.userId,
        targetDisplayName: reportTarget.displayName,
        roomId: reportTarget.roomId,
        reason,
        details,
      });
      if (alsoBlock) blockUser(reportTarget.userId);
      setSubmittedMsg(res.message);
    } catch (err) {
      setError(String(err));
    }
  };

  const closeReport = () => {
    setReportTarget(null);
    setSubmittedMsg(null);
    setDetails('');
    setError(null);
  };

  return (
    <>
      {/* Report User Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#24231F]/60 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-md rounded-[2rem] bg-[#FFFDF9] border border-[#24231F]/10 shadow-[0_30px_80px_-24px_rgba(36,35,31,0.35)] p-7">
            <button
              onClick={closeReport}
              className="absolute right-4 top-4 h-8 w-8 rounded-full flex items-center justify-center hover:bg-[#F3C7C7]/50"
              aria-label="Tutup"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2.5 text-[#C96B45]">
              <Flag className="h-5 w-5" />
              <h3 className="text-lg font-extrabold text-[#24231F]">Laporkan Pengguna</h3>
            </div>
            <p className="text-xs text-[#5C574D] mt-1">
              Melaporkan <strong>{reportTarget.displayName}</strong>. Tim moderasi TEMU menjaga ruang nongkrong tetap
              aman & nyaman.
            </p>

            {submittedMsg ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-2xl bg-[#264A3D]/10 border border-[#264A3D]/30 p-4 text-sm text-[#264A3D] flex items-start gap-2.5">
                  <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                  <span>{submittedMsg}</span>
                </div>
                <button onClick={closeReport} className="w-full temu-btn-forest rounded-2xl py-2.5 text-sm font-bold">
                  Selesai
                </button>
              </div>
            ) : (
              <form onSubmit={handleReportSubmit} className="mt-4 space-y-3">
                {error && <p className="text-xs font-bold text-[#C96B45]">{error}</p>}
                <div>
                  <label className="block text-xs font-bold mb-1">Alasan Laporan</label>
                  <select
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm"
                  >
                    {REPORT_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Detail Tambahan (opsional)</label>
                  <textarea
                    rows={3}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Ceritakan singkat kejadian yang kamu alami…"
                    className="w-full rounded-xl bg-white border-[1.5px] border-[#24231F]/25 px-3 py-2 text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoBlock}
                    onChange={(e) => setAlsoBlock(e.target.checked)}
                    className="accent-[#C96B45]"
                  />
                  Sekaligus blokir {reportTarget.displayName} agar tidak bisa menghubungiku
                </label>
                <div className="flex gap-2 pt-2">
                  <button type="button" onClick={closeReport} className="flex-1 temu-btn-secondary rounded-xl py-2 text-xs font-bold">
                    Batal
                  </button>
                  <button type="submit" className="flex-1 temu-btn-primary rounded-xl py-2 text-xs font-extrabold">
                    Kirim Laporan
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Community Guidelines Modal */}
      {showGuidelines && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#24231F]/60 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-lg rounded-[2rem] bg-[#FFFDF9] border border-[#24231F]/10 shadow-[0_30px_80px_-24px_rgba(36,35,31,0.35)] p-7 max-h-[85vh] overflow-y-auto">
            <button
              onClick={() => setShowGuidelines(false)}
              className="absolute right-4 top-4 h-8 w-8 rounded-full flex items-center justify-center hover:bg-[#F4C66A]/40"
              aria-label="Tutup pedoman"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-6 w-6 text-[#264A3D]" />
              <h3 className="text-xl font-extrabold">Pedoman Komunitas & Keamanan TEMU</h3>
            </div>
            <div className="mt-4 space-y-3 text-sm text-[#24231F] leading-relaxed">
              <div className="rounded-2xl bg-white border border-[#24231F]/15 p-3.5">
                <p className="font-bold text-[#264A3D]">1. Ruang Pertemanan Sehat (Bukan Aplikasi Dating)</p>
                <p className="text-xs text-[#5C574D] mt-1">
                  TEMU dirancang untuk nongkrong, voice hangout, dan bermain party games lintas Nusantara. Pelecehan,
                  rayuan tidak diinginkan, dan perundungan tidak ditoleransi.
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-[#24231F]/15 p-3.5">
                <p className="font-bold text-[#264A3D]">2. Privasi Mikrofon & Tanpa Rekaman Default</p>
                <p className="text-xs text-[#5C574D] mt-1">
                  Mikrofon tidak pernah aktif otomatis saat masuk room. Kamu memegang kendali penuh atas izin mic, dan
                  TEMU tidak merekam atau menyimpan percakapan suara secara default.
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-[#24231F]/15 p-3.5">
                <p className="font-bold text-[#264A3D]">3. Akses Sesuai Usia & Moderasi Aktif</p>
                <p className="text-xs text-[#5C574D] mt-1">
                  Platform ini ditujukan untuk pengguna usia 13+ (dengan kontrol privasi, fitur mute/kick/ban oleh Host,
                  blokir pengguna, dan pelaporan instan).
                </p>
              </div>
              <div className="rounded-2xl bg-[#F3C7C7]/45 border border-[#C96B45]/40 p-3.5 flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 text-[#C96B45] shrink-0 mt-0.5" />
                <p className="text-xs text-[#24231F]">
                  Host dan Co-Host bertanggung jawab menjaga suasana room. Gunakan tombol Laporkan atau Blokir kapan
                  saja jika merasa tidak nyaman.
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowGuidelines(false)}
              className="mt-5 w-full temu-btn-forest rounded-2xl py-2.5 text-sm font-extrabold"
            >
              Saya Mengerti & Siap Menjaga Komunitas
            </button>
          </div>
        </div>
      )}
    </>
  );
}
