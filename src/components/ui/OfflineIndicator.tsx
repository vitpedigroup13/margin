import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] lg:bottom-6 left-4 lg:left-auto lg:right-6 z-[65] max-w-[calc(100%-2rem)] sm:max-w-sm rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs text-[var(--text-primary)] flex items-center gap-2.5 animate-toast-in surface-glass"
    >
      <WifiOff className="w-3.5 h-3.5 text-[var(--status-warning)] shrink-0" />
      <span className="leading-snug">
        Offline — changes will not sync until you reconnect.
      </span>
    </div>
  );
};
