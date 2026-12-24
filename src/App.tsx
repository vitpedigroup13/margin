import React, { useState } from 'react';
import { AmbientSoundProvider } from './context/AmbientSoundContext';
import { MarginProvider, useMargin } from './context/MarginContext';
import { AppShell } from './components/layout/AppShell';
import { SplashScreen } from './components/layout/SplashScreen';
import { DashboardView } from './components/features/DashboardView';
import { SubjectsView } from './components/features/SubjectsView';
import { TasksView } from './components/features/TasksView';
import { TimetableView } from './components/features/TimetableView';
import { StudyTimerView } from './components/features/StudyTimerView';
import { ProgressView } from './components/features/ProgressView';
import { ExamsView } from './components/features/ExamsView';
import { StudyGroupsView } from './components/features/StudyGroupsView';
import { RewardsView } from './components/features/RewardsView';
import { SettingsView } from './components/features/SettingsView';
import { AuthView } from './components/features/AuthView';
import { ZenFocusOverlay } from './components/features/ZenFocusOverlay';
import { EditorialMomentBanner } from './components/features/EditorialMomentBanner';
import { GlobalQuickModals } from './components/modals/QuickActionModals';
import { OfflineIndicator } from './components/ui/OfflineIndicator';

const MarginContent: React.FC = () => {
  const { activeNav } = useMargin();

  const view = (() => {
    switch (activeNav) {
      case 'dashboard':
        return <DashboardView />;
      case 'subjects':
        return <SubjectsView />;
      case 'tasks':
        return <TasksView />;
      case 'timetable':
        return <TimetableView />;
      case 'timer':
        return <StudyTimerView />;
      case 'progress':
        return <ProgressView />;
      case 'exams':
        return <ExamsView />;
      case 'groups':
        return <StudyGroupsView />;
      case 'rewards':
        return <RewardsView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <DashboardView />;
    }
  })();

  return (
    <div key={activeNav} className="animate-page-enter">
      {view}
    </div>
  );
};

const MarginWorkspaceGate: React.FC<{
  showSplash: boolean;
  onSplashComplete: () => void;
}> = ({ showSplash, onSplashComplete }) => {
  const { authStatus, authError, retryAuthSession, clearAuthErrorToSignIn, state } = useMargin();

  if (authStatus === 'loading') {
    return (
      <>
        {showSplash && <SplashScreen onComplete={onSplashComplete} />}
        <div
          className="min-h-screen text-[var(--text-primary)] flex"
          aria-busy="true"
          aria-live="polite"
        >
          {/* Sidebar Skeleton */}
          <div className="hidden lg:flex lg:flex-col lg:w-60 shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-stone)]/50 p-5 gap-6">
            <div className="h-7 w-24 rounded-md skeleton-shimmer" />
            <div className="space-y-2.5">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="h-9 w-full rounded-md skeleton-shimmer" />
              ))}
            </div>
          </div>

          {/* Main Workspace Skeleton */}
          <div className="flex-1 flex flex-col">
            <div className="h-16 border-b border-[var(--border-hairline)] px-8 flex items-center justify-between">
              <div className="h-9 w-64 rounded-md skeleton-shimmer" />
              <div className="h-9 w-24 rounded-md skeleton-shimmer" />
            </div>
            <div className="w-full max-w-[1200px] mx-auto px-5 sm:px-8 py-8 space-y-8">
              <div className="space-y-3 pb-6 border-b border-[var(--border-hairline)]">
                <div className="h-3.5 w-36 rounded skeleton-shimmer" />
                <div className="h-9 w-72 rounded-md skeleton-shimmer" />
                <div className="h-4 w-96 max-w-full rounded skeleton-shimmer" />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-6">
                  <div className="h-44 rounded-lg skeleton-shimmer" />
                  <div className="h-64 rounded-lg skeleton-shimmer" />
                </div>
                <div className="lg:col-span-5 space-y-6">
                  <div className="h-52 rounded-lg skeleton-shimmer" />
                  <div className="h-56 rounded-lg skeleton-shimmer" />
                </div>
              </div>
              <p className="sr-only">Checking your session...</p>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (authStatus === 'error') {
    return (
      <>
        {showSplash && <SplashScreen onComplete={onSplashComplete} />}
        <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center px-6">
          <div className="w-full max-w-md rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-5">
            <div className="space-y-1.5">
              <p className="font-serif-editorial text-xl text-[var(--text-primary)]">
                Unable to verify session
              </p>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {authError || 'Could not reach the server to check your sign-in status.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void retryAuthSession()}
                className="px-4 py-2 rounded-md bg-[var(--text-primary)] text-[var(--bg-canvas)] text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={clearAuthErrorToSignIn}
                className="px-4 py-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-medium hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
              >
                Go to Sign In
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  const isSignedOut = authStatus === 'unauthenticated' || !state.profile.isDemoSignedIn;

  if (isSignedOut) {
    return (
      <>
        {showSplash && <SplashScreen onComplete={onSplashComplete} />}
        <AuthView />
      </>
    );
  }

  return (
    <>
      {showSplash && <SplashScreen onComplete={onSplashComplete} />}
      <AppShell>
        <MarginContent />
      </AppShell>
      <GlobalQuickModals />
      <ZenFocusOverlay />
      <EditorialMomentBanner />
    </>
  );
};

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  return (
    <MarginProvider>
      <AmbientSoundProvider>
        <MarginWorkspaceGate
          showSplash={showSplash}
          onSplashComplete={() => setShowSplash(false)}
        />
        <OfflineIndicator />
      </AmbientSoundProvider>
    </MarginProvider>
  );
}
