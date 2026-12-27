import React from 'react';
import { Home, Gamepad2, Camera, Mic, Compass, Users, UserCircle2, ShieldCheck, Coffee } from 'lucide-react';
import { useTemu, type AppRoute } from '../context/TemuContext';
import { TemuAvatar, TemuLogo } from './Illustrations';
import { formatCompactCount } from './OnlineUsersModal';

const NAV_ITEMS: { id: AppRoute; label: string; shortLabel?: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'games', label: 'Games', icon: Gamepad2 },
  { id: 'photobooth', label: 'Photobooth', shortLabel: 'Photo', icon: Camera },
  { id: 'rooms', label: 'Voice Rooms', shortLabel: 'Voice', icon: Mic },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'friends', label: 'Friends', icon: Users },
  { id: 'profile', label: 'Profile', icon: UserCircle2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    route,
    setRoute,
    user,
    setShowAuthModal,
    serverOnline,
    liveStats,
    activeRoom,
    friendRequests,
    setShowGuidelines,
    setShowOnlineModal,
    setShowSaweriaModal,
  } = useTemu();

  const pendingReqCount = friendRequests.filter((r) => r.status === 'pending').length;

  return (
    <div className="relative z-10 min-h-screen flex flex-col bg-transparent overflow-x-hidden pb-32 lg:pb-14">
      {/* Luxury 3D Frosted Glass Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#D9B272]/30 temu-glass-3d">
        <div className="mx-auto max-w-6xl px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button onClick={() => setRoute(user ? 'home' : 'landing')} className="text-left focus:outline-none">
              <TemuLogo />
            </button>
            <button
              type="button"
              onClick={() => setShowSaweriaModal(true)}
              className="inline-flex items-center gap-1 rounded-full bg-[#FDF4DC] hover:bg-[#F4C66A] border border-[#E5B85C] px-2 sm:px-2.5 py-1 text-[11px] font-extrabold text-[#24231F] whitespace-nowrap shrink-0 transition"
              title="Dukung TEMU di Saweria"
            >
              <Coffee className="h-3.5 w-3.5 text-[#C96B45]" />
              <span className="hidden sm:inline">Saweria</span>
            </button>
          </div>

          {/* Desktop & iPad Landscape 3D Sculpted Navigation Dock */}
          <nav
            className="hidden lg:flex items-center gap-1 rounded-full bg-gradient-to-b from-[#FFFFFF] to-[#FAF1DF] border border-[#D9B272]/35 p-1 shadow-[inset_0_2px_1px_rgba(255,255,255,0.95),0_4px_0_rgba(138,104,52,0.12),0_12px_24px_-10px_rgba(58,42,24,0.22)]"
            aria-label="Navigasi utama TEMU"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setRoute(item.id)}
                  className={`relative flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-gradient-to-b from-[#336452] to-[#1D3A2F] text-[#FFFDF9] shadow-[0_3px_0_#13261F,inset_0_1px_1px_rgba(255,255,255,0.3)] -translate-y-0.5'
                      : 'text-[#6A6357] hover:text-[#24231F] hover:bg-[#FFF7E8]/90'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.label}</span>
                  {item.id === 'friends' && pendingReqCount > 0 && (
                    <span className="ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C96B45] px-1 text-[10px] font-bold text-[#FFFDF9]">
                      {pendingReqCount}
                    </span>
                  )}
                  {item.id === 'rooms' && activeRoom && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#F4C66A] animate-pulse" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right status & profile */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => setShowGuidelines(true)}
              className="hidden xl:inline-flex items-center gap-1.5 rounded-full bg-[#FFFDF9] border border-[#24231F]/10 px-3 py-1.5 text-xs font-medium text-[#264A3D] hover:bg-[#F5E9D6]/60 whitespace-nowrap transition"
              title="Pedoman Komunitas & Keamanan"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Aman</span>
            </button>

            <button
              type="button"
              onClick={() => setShowOnlineModal(true)}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition hover:brightness-95 ${
                serverOnline ? 'bg-[#E9F2EC] text-[#264A3D]' : 'bg-[#FCEEEF] text-[#C96B45]'
              }`}
              title={`Lihat siapa saja yang online (${liveStats.onlineCount} online · ${liveStats.inRoomsCount} di Voice Room · ${liveStats.playingCount} main)`}
            >
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  serverOnline ? 'bg-[#2E7D5B] animate-pulse' : 'bg-[#C96B45]'
                }`}
              />
              <span>
                {serverOnline ? `${formatCompactCount(Math.max(1, liveStats.onlineCount))} online` : 'Offline'}
              </span>
            </button>

            {user ? (
              <button
                onClick={() => setRoute('profile')}
                className="flex items-center gap-1.5 sm:gap-2 rounded-full bg-[#FFFDF9] border border-[#24231F]/10 p-0.5 sm:pl-1 sm:pr-3 sm:py-1 hover:border-[#C96B45]/40 transition shrink-0"
              >
                <TemuAvatar seed={user.avatarSeed} color={user.avatarColor} name={user.displayName} size={28} />
                <span className="hidden sm:inline text-xs font-semibold max-w-[90px] truncate">
                  {user.displayName}
                </span>
              </button>
            ) : (
              <button
                onClick={() => setShowAuthModal(true)}
                className="temu-btn-primary rounded-full px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs font-bold whitespace-nowrap"
              >
                Masuk
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-3.5 sm:px-6 py-5 sm:py-8">{children}</main>

      {/* Luxury Floating 3D Pill Bottom Navigation Bar (Mobile & Tablet Portrait) */}
      <nav
        className="lg:hidden fixed bottom-2 inset-x-2.5 z-40 rounded-[26px] border border-[#D9B272]/40 temu-glass-3d px-2 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] shadow-[inset_0_2px_1px_rgba(255,255,255,0.95),0_12px_30px_-8px_rgba(42,28,12,0.32)]"
        aria-label="Navigasi bawah mobile"
      >
        <div className="mx-auto max-w-xl grid grid-cols-7 gap-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setRoute(item.id)}
                className={`relative flex flex-col items-center justify-center rounded-2xl py-1.5 text-[9.5px] font-semibold transition-all ${
                  active
                    ? 'bg-gradient-to-b from-[#336452] to-[#1D3A2F] text-[#FFFDF9] shadow-[0_3px_0_#13261F,inset_0_1px_1px_rgba(255,255,255,0.3)] -translate-y-0.5'
                    : 'text-[#6A6357]'
                }`}
              >
                <Icon className="h-4 w-4 mb-0.5" />
                <span className="truncate max-w-full px-0.5">{item.shortLabel ?? item.label.split(' ')[0]}</span>
                {item.id === 'friends' && pendingReqCount > 0 && (
                  <span className="absolute top-1 right-2 h-2 w-2 rounded-full bg-[#C96B45]" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
