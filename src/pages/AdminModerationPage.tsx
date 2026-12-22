import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  KeyRound,
  RefreshCw,
  Ban,
  Undo2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Database,
  LogOut,
  FileWarning,
  Users,
} from 'lucide-react';
import type { ReportStatus } from '../../shared/types';
import {
  adminBanUserApi,
  adminUnbanUserApi,
  fetchAdminOverviewApi,
  updateAdminReportApi,
  verifyAdminKeyApi,
  type AdminOverviewResponse,
} from '../lib/realtime';

const SESSION_ADMIN_KEY = 'temu_admin_session_key';

export function AdminModerationPage() {
  const [adminKey, setAdminKey] = useState<string>(() => sessionStorage.getItem(SESSION_ADMIN_KEY) ?? '');
  const [authenticated, setAuthenticated] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [usingDevKey, setUsingDevKey] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'reports' | 'flagged' | 'banned'>('reports');
  const [statusFilter, setStatusFilter] = useState<ReportStatus | 'all'>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<string | null>(null);

  // Quick manual ban form
  const [manualUserId, setManualUserId] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualReason, setManualReason] = useState('Pelanggaran Pedoman Komunitas TEMU');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const loadOverview = useCallback(
    async (keyToUse: string) => {
      setLoading(true);
      try {
        const data = await fetchAdminOverviewApi(keyToUse);
        setOverview(data);
        setAuthenticated(true);
      } catch (err) {
        setAuthError(String(err));
        setAuthenticated(false);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (adminKey) {
      verifyAdminKeyApi(adminKey)
        .then((res) => {
          setUsingDevKey(res.usingDefaultDevKey);
          return loadOverview(adminKey);
        })
        .catch(() => {
          sessionStorage.removeItem(SESSION_ADMIN_KEY);
          setAdminKey('');
          setAuthenticated(false);
        });
    }
  }, [adminKey, loadOverview]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const trimmed = keyInput.trim();
    if (!trimmed) return;
    try {
      const res = await verifyAdminKeyApi(trimmed);
      setUsingDevKey(res.usingDefaultDevKey);
      sessionStorage.setItem(SESSION_ADMIN_KEY, trimmed);
      setAdminKey(trimmed);
      await loadOverview(trimmed);
    } catch (err) {
      setAuthError(String(err));
    }
  };

  const handleLogoutAdmin = () => {
    sessionStorage.removeItem(SESSION_ADMIN_KEY);
    setAdminKey('');
    setKeyInput('');
    setAuthenticated(false);
    setOverview(null);
  };

  const handleUpdateReport = async (
    reportId: string,
    status: ReportStatus,
    actionTaken?: 'none' | 'warned' | 'banned'
  ) => {
    try {
      await updateAdminReportApi(adminKey, reportId, {
        status,
        adminNote: noteDrafts[reportId],
        actionTaken,
      });
      showToast(`Status laporan diperbarui ke "${status}".`);
      await loadOverview(adminKey);
    } catch (err) {
      showToast(`Gagal memperbarui: ${String(err)}`);
    }
  };

  const handleBan = async (userId: string, displayName: string, reason: string) => {
    try {
      const res = await adminBanUserApi(adminKey, { userId, displayName, reason });
      showToast(res.message);
      await loadOverview(adminKey);
    } catch (err) {
      showToast(`Gagal memblokir: ${String(err)}`);
    }
  };

  const handleUnban = async (userId: string) => {
    try {
      const res = await adminUnbanUserApi(adminKey, userId);
      showToast(res.message);
      await loadOverview(adminKey);
    } catch (err) {
      showToast(`Gagal mencabut blokir: ${String(err)}`);
    }
  };

  const handleManualBanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualUserId.trim() || !manualReason.trim()) return;
    await handleBan(manualUserId.trim(), manualName.trim() || manualUserId.trim(), manualReason.trim());
    setManualUserId('');
    setManualName('');
  };

  if (!authenticated) {
    return (
      <div className="max-w-md mx-auto my-8 temu-card p-7 space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#264A3D] text-[#FFFDF9]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#C96B45]">
              Khusus Pengelola Aplikasi
            </span>
            <h1 className="text-xl font-extrabold">Panel Moderasi TEMU</h1>
          </div>
        </div>

        <p className="text-xs text-[#6A6357] leading-relaxed">
          Masuk dengan <strong>Admin Key</strong> (dikonfigurasi via <code className="font-mono">ADMIN_KEY</code> di{' '}
          <code className="font-mono">.env</code> server) untuk memantau laporan masuk, melacak akun berbahaya, dan
          menindak pelanggar secara global.
        </p>

        <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/10 p-3.5 text-xs text-[#24231F]">
          <p className="font-bold text-[#264A3D]">Keamanan Pengelola</p>
          <p className="mt-1 text-[#6A6357]">
            Kunci akses diverifikasi sepenuhnya di sisi server melalui environment variable{' '}
            <code className="font-mono font-bold bg-white px-1.5 py-0.5 rounded">ADMIN_KEY</code> dan tidak pernah
            disimpan di kode frontend.
          </p>
        </div>

        {authError && (
          <div className="rounded-xl bg-[#FCEEEF] border border-[#C96B45]/40 px-3.5 py-2 text-xs font-bold text-[#C96B45]">
            {authError}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-3">
          <div className="relative">
            <KeyRound className="h-4 w-4 text-[#6A6357] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Masukkan Admin Key…"
              className="w-full rounded-xl bg-white border border-[#24231F]/20 pl-10 pr-4 py-2.5 text-sm font-semibold focus:outline-none focus:border-[#C96B45]"
            />
          </div>
          <button type="submit" className="w-full temu-btn-forest rounded-full py-2.5 text-xs font-bold">
            Buka Panel Pengelola
          </button>
        </form>
      </div>
    );
  }

  const reports = (overview?.reports ?? []).filter((r) => statusFilter === 'all' || r.status === statusFilter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F2EC] text-[#264A3D] px-3 py-1 text-[11px] font-bold">
            <ShieldCheck className="h-3.5 w-3.5" /> Panel Pengelola & Keamanan TEMU
          </div>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Pusat Moderasi & Pantau Akun</h1>
          <p className="text-xs text-[#6A6357] mt-1 flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5 text-[#C96B45]" />
            Penyimpanan: <strong>{overview?.storageMode ?? 'Memuat…'}</strong>
            {usingDevKey && ' · (Sedang pakai default ADMIN_KEY lokal)'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => loadOverview(adminKey)}
            disabled={loading}
            className="temu-btn-secondary rounded-full px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Segarkan
          </button>
          <button
            onClick={handleLogoutAdmin}
            className="rounded-full bg-[#FCEEEF] text-[#C96B45] border border-[#C96B45]/25 px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <LogOut className="h-3.5 w-3.5" /> Kunci Panel
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl bg-[#264A3D] text-[#FFFDF9] px-4 py-3 text-xs font-bold shadow-md">
          {toast}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: 'Laporan Baru (Open)',
            val: overview?.stats.openReports ?? 0,
            accent: 'text-[#C96B45]',
            icon: FileWarning,
          },
          {
            label: 'Total Laporan Masuk',
            val: overview?.stats.totalReports ?? 0,
            accent: 'text-[#24231F]',
            icon: Clock,
          },
          {
            label: 'Akun Terlapor',
            val: overview?.flaggedAccounts.length ?? 0,
            accent: 'text-[#D9962B]',
            icon: AlertTriangle,
          },
          {
            label: 'Akun Diblokir Global',
            val: overview?.stats.bannedCount ?? 0,
            accent: 'text-[#264A3D]',
            icon: Ban,
          },
        ].map((st) => {
          const Icon = st.icon;
          return (
            <div key={st.label} className="temu-card p-4">
              <Icon className={`h-4 w-4 ${st.accent}`} />
              <div className={`mt-2 text-2xl font-extrabold ${st.accent}`}>{st.val}</div>
              <div className="text-[11px] font-medium text-[#6A6357]">{st.label}</div>
            </div>
          );
        })}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'reports', label: `Laporan Masuk (${overview?.reports.length ?? 0})`, icon: FileWarning },
          { id: 'flagged', label: `Pantau Akun Berbahaya (${overview?.flaggedAccounts.length ?? 0})`, icon: Users },
          { id: 'banned', label: `Akun Diblokir Global (${overview?.bannedAccounts.length ?? 0})`, icon: Ban },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold border transition ${
                active
                  ? 'bg-[#264A3D] text-[#FFFDF9] border-[#264A3D]'
                  : 'bg-[#FFFDF9] text-[#6A6357] border-[#24231F]/10 hover:text-[#24231F]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: REPORTS */}
      {tab === 'reports' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'open', 'reviewed', 'resolved', 'dismissed'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold border capitalize ${
                  statusFilter === s
                    ? 'bg-[#C96B45] text-[#FFFDF9] border-[#C96B45]'
                    : 'bg-white text-[#6A6357] border-[#24231F]/10'
                }`}
              >
                {s === 'all' ? 'Semua Status' : s}
              </button>
            ))}
          </div>

          {reports.length === 0 ? (
            <div className="temu-card p-10 text-center text-sm text-[#6A6357]">
              Belum ada laporan pada filter ini. Komunitas sedang kondusif!
            </div>
          ) : (
            <div className="space-y-3.5">
              {reports.map((r) => (
                <div key={r.id} className="temu-card p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                            r.status === 'open'
                              ? 'bg-[#FCEEEF] text-[#C96B45]'
                              : r.status === 'reviewed'
                              ? 'bg-[#FDF4DC] text-[#B37819]'
                              : r.status === 'resolved'
                              ? 'bg-[#E9F2EC] text-[#264A3D]'
                              : 'bg-[#F5E9D6] text-[#6A6357]'
                          }`}
                        >
                          {r.status}
                        </span>
                        <span className="text-xs font-mono text-[#6A6357]">{r.id}</span>
                        <span className="text-[11px] text-[#6A6357]">
                          {new Date(r.createdAt).toLocaleString('id-ID')}
                        </span>
                      </div>
                      <h3 className="mt-2 text-base font-extrabold text-[#24231F]">
                        Terlapor: {r.targetDisplayName}{' '}
                        <span className="text-xs font-mono font-normal text-[#6A6357]">({r.targetUserId})</span>
                      </h3>
                      <p className="text-xs text-[#6A6357]">
                        Dilaporkan oleh <strong>{r.reporterName}</strong>
                        {r.roomId ? ` · Room: ${r.roomId}` : ''}
                      </p>
                    </div>

                    <button
                      onClick={() => handleBan(r.targetUserId, r.targetDisplayName, r.reason)}
                      className="rounded-full bg-[#C96B45] hover:bg-[#B15835] text-[#FFFDF9] px-4 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Ban className="h-3.5 w-3.5" /> Tindak & Blokir Global
                    </button>
                  </div>

                  <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/8 p-3.5 text-xs space-y-1">
                    <div className="font-bold text-[#C96B45]">Alasan: {r.reason}</div>
                    <p className="text-[#24231F]">{r.details || '(Tidak ada detail tambahan)'}</p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={noteDrafts[r.id] ?? r.adminNote}
                      onChange={(e) => setNoteDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                      placeholder="Catatan tindakan moderator…"
                      className="flex-1 rounded-xl bg-white border border-[#24231F]/15 px-3 py-1.5 text-xs"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        onClick={() => handleUpdateReport(r.id, 'reviewed', 'warned')}
                        className="rounded-xl bg-[#FDF4DC] text-[#24231F] px-3 py-1.5 text-[11px] font-bold"
                      >
                        Tandai Ditinjau
                      </button>
                      <button
                        onClick={() => handleUpdateReport(r.id, 'resolved', r.actionTaken)}
                        className="rounded-xl bg-[#E9F2EC] text-[#264A3D] px-3 py-1.5 text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="h-3 w-3" /> Selesai
                      </button>
                      <button
                        onClick={() => handleUpdateReport(r.id, 'dismissed', 'none')}
                        className="rounded-xl bg-[#F5E9D6] text-[#6A6357] px-3 py-1.5 text-[11px] font-bold"
                      >
                        Abaikan
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FLAGGED / DANGEROUS ACCOUNT MONITOR */}
      {tab === 'flagged' && (
        <div className="space-y-4">
          {overview?.flaggedAccounts.length === 0 ? (
            <div className="temu-card p-10 text-center text-sm text-[#6A6357]">
              Belum ada akun yang ditandai laporan.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {overview?.flaggedAccounts.map((acc) => {
                const riskLevel =
                  acc.reportCount >= 3
                    ? { label: 'Risiko Tinggi', cls: 'bg-[#C96B45] text-white' }
                    : acc.reportCount === 2
                    ? { label: 'Waspada', cls: 'bg-[#FDF4DC] text-[#9A6310]' }
                    : { label: 'Pantau', cls: 'bg-[#F5E9D6] text-[#6A6357]' };

                return (
                  <div key={acc.userId} className="temu-card p-5 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${riskLevel.cls}`}>
                          {riskLevel.label} · {acc.reportCount} laporan
                        </span>
                        {acc.isBanned && (
                          <span className="rounded-full bg-[#24231F] text-[#FFFDF9] px-2.5 py-0.5 text-[10px] font-bold">
                            DIBLOKIR GLOBAL
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2.5 text-base font-extrabold">{acc.displayName}</h3>
                      <p className="text-[11px] font-mono text-[#6A6357]">ID: {acc.userId}</p>
                      <p className="mt-2 text-xs text-[#6A6357]">
                        Laporan terbaru: <strong className="text-[#24231F]">{acc.latestReason}</strong>
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#24231F]/8 flex justify-end">
                      {acc.isBanned ? (
                        <button
                          onClick={() => handleUnban(acc.userId)}
                          className="temu-btn-secondary rounded-full px-4 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Undo2 className="h-3.5 w-3.5" /> Cabut Blokir
                        </button>
                      ) : (
                        <button
                          onClick={() => handleBan(acc.userId, acc.displayName, acc.latestReason)}
                          className="temu-btn-primary rounded-full px-4 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Ban className="h-3.5 w-3.5" /> Blokir Akun Global
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PLATFORM BANNED ACCOUNTS + MANUAL BAN */}
      {tab === 'banned' && (
        <div className="space-y-5">
          <form onSubmit={handleManualBanSubmit} className="temu-card p-5 space-y-3">
            <h3 className="text-sm font-extrabold">Blokir Akun Manual (Tindakan Langsung)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                value={manualUserId}
                onChange={(e) => setManualUserId(e.target.value)}
                placeholder="User ID target (cth. usr-bagas)"
                className="rounded-xl bg-white border border-[#24231F]/15 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Nama tampilan (opsional)"
                className="rounded-xl bg-white border border-[#24231F]/15 px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={manualReason}
                onChange={(e) => setManualReason(e.target.value)}
                placeholder="Alasan penangguhan…"
                className="rounded-xl bg-white border border-[#24231F]/15 px-3 py-2 text-xs"
              />
            </div>
            <button type="submit" className="temu-btn-primary rounded-full px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5">
              <Ban className="h-3.5 w-3.5" /> Tangguhkan Akun Sekarang
            </button>
          </form>

          {overview?.bannedAccounts.length === 0 ? (
            <div className="temu-card p-8 text-center text-sm text-[#6A6357]">
              Belum ada akun dalam daftar blokir global.
            </div>
          ) : (
            <div className="space-y-2.5">
              {overview?.bannedAccounts.map((b) => (
                <div
                  key={b.userId}
                  className="temu-card p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-extrabold">
                      {b.displayName}{' '}
                      <span className="text-xs font-mono font-normal text-[#6A6357]">({b.userId})</span>
                    </div>
                    <div className="text-xs text-[#C96B45] font-semibold mt-0.5">Alasan: {b.reason}</div>
                    <div className="text-[10px] text-[#6A6357] mt-0.5">
                      Diblokir oleh {b.bannedBy} · {new Date(b.bannedAt).toLocaleString('id-ID')}
                    </div>
                  </div>
                  <button
                    onClick={() => handleUnban(b.userId)}
                    className="temu-btn-secondary rounded-full px-4 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Undo2 className="h-3.5 w-3.5" /> Pulihkan Akun
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
