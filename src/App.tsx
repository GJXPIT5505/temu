import React, { Suspense, lazy, useEffect } from 'react';
import { TemuProvider, useTemu } from './context/TemuContext';
import { AppShell } from './components/AppShell';
import { AuthModal } from './components/AuthModal';
import { SafetyModals } from './components/SafetyModals';
import { FloatingBgmPlayer } from './components/FloatingBgmPlayer';
import { OnlineUsersModal } from './components/OnlineUsersModal';
import { SaweriaLiveToast, SaweriaModal } from './components/SaweriaModal';
import { Ambient3DScene } from './components/Ambient3DScene';
import { LandingPage } from './pages/LandingPage';
import { updatePageSeo } from './lib/seo';

// Lazy-load app routes so initial entry stays tiny & ultra-fast on mobile networks
const HomeDashboard = lazy(() => import('./pages/HomeDashboard').then((m) => ({ default: m.HomeDashboard })));
const GamesPage = lazy(() => import('./pages/GamesPage').then((m) => ({ default: m.GamesPage })));
const PhotoboothPage = lazy(() => import('./pages/PhotoboothPage').then((m) => ({ default: m.PhotoboothPage })));
const VoiceRoomsPage = lazy(() => import('./pages/VoiceRoomsPage').then((m) => ({ default: m.VoiceRoomsPage })));
const ExplorePage = lazy(() => import('./pages/ExplorePage').then((m) => ({ default: m.ExplorePage })));
const FriendsPage = lazy(() => import('./pages/FriendsPage').then((m) => ({ default: m.FriendsPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const AdminModerationPage = lazy(() =>
  import('./pages/AdminModerationPage').then((m) => ({ default: m.AdminModerationPage }))
);

function PageLoader() {
  return (
    <div className="flex min-h-[45vh] items-center justify-center">
      <div className="flex items-center gap-3 rounded-full bg-[#FFFDF9] border border-[#24231F]/8 px-5 py-2.5 shadow-xs">
        <span className="h-2.5 w-2.5 rounded-full bg-[#C96B45] animate-ping" />
        <span className="text-xs font-semibold text-[#6A6357]">Memuat ruang TEMU…</span>
      </div>
    </div>
  );
}

function TemuRouter() {
  const { route, activeGameId } = useTemu();

  useEffect(() => {
    updatePageSeo(route, activeGameId);
  }, [route, activeGameId]);

  if (route === 'landing') {
    return (
      <>
        <Ambient3DScene />
        <div className="relative z-10">
          <LandingPage />
        </div>
        <FloatingBgmPlayer />
        <OnlineUsersModal />
        <SaweriaModal />
        <SaweriaLiveToast />
        <AuthModal />
        <SafetyModals />
      </>
    );
  }

  return (
    <>
      <Ambient3DScene />
      <AppShell>
        <Suspense fallback={<PageLoader />}>
          {route === 'home' && <HomeDashboard />}
          {route === 'games' && <GamesPage />}
          {route === 'photobooth' && <PhotoboothPage />}
          {route === 'rooms' && <VoiceRoomsPage />}
          {route === 'explore' && <ExplorePage />}
          {route === 'friends' && <FriendsPage />}
          {route === 'profile' && <ProfilePage />}
          {route === 'admin' && <AdminModerationPage />}
        </Suspense>
        <FloatingBgmPlayer />
        <OnlineUsersModal />
        <SaweriaModal />
        <SaweriaLiveToast />
        <AuthModal />
        <SafetyModals />
      </AppShell>
    </>
  );
}

export default function App() {
  return (
    <TemuProvider>
      <TemuRouter />
    </TemuProvider>
  );
}
