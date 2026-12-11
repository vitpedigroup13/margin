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

const MarginContent: React.FC = () => {
  const { activeNav } = useMargin();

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
};

const MarginWorkspaceGate: React.FC<{
  showSplash: boolean;
  onSplashComplete: () => void;
}> = ({ showSplash, onSplashComplete }) => {
  const { state } = useMargin();
  const isSignedOut = !state.profile.isDemoSignedIn;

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
      </AmbientSoundProvider>
    </MarginProvider>
  );
}
