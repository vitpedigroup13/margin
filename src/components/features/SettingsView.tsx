import React, { useEffect, useState } from 'react';
import { Download, LogIn, LogOut, RotateCcw } from 'lucide-react';
import { useMargin } from '../../context/MarginContext';
import { ThemePreference } from '../../types/margin';
import {
  Button,
  ConfirmDialog,
  FieldLabel,
  inputBaseClass,
  PageHeader,
  ToggleSwitch,
} from '../ui/Primitives';
import { PWAInstallButton } from '../ui/PWAInstallButton';

export const SettingsView: React.FC = () => {
  const {
    state,
    updateProfile,
    updatePreferences,
    setThemePreference,
    toggleDemoSignIn,
    resetDemoWorkspace,
    pushToast,
  } = useMargin();

  const [name, setName] = useState(state.profile.name);
  const [email, setEmail] = useState(state.profile.email);
  const [institution, setInstitution] = useState(state.profile.institution);
  const [program, setProgram] = useState(state.profile.program);
  const [semester, setSemester] = useState(state.profile.semester);
  const [profileError, setProfileError] = useState('');

  const [dailyGoal, setDailyGoal] = useState(state.preferences.dailyStudyGoalMinutes);
  const [pomoFocus, setPomoFocus] = useState(state.preferences.pomodoroFocusMinutes);
  const [pomoShort, setPomoShort] = useState(state.preferences.pomodoroShortBreakMinutes);
  const [pomoLong, setPomoLong] = useState(state.preferences.pomodoroLongBreakMinutes);

  const [signingOut, setSigningOut] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    setName(state.profile.name);
    setEmail(state.profile.email);
    setInstitution(state.profile.institution);
    setProgram(state.profile.program);
    setSemester(state.profile.semester);
    setProfileError('');
  }, [
    state.profile.name,
    state.profile.email,
    state.profile.institution,
    state.profile.program,
    state.profile.semester,
  ]);

  useEffect(() => {
    setDailyGoal(state.preferences.dailyStudyGoalMinutes);
    setPomoFocus(state.preferences.pomodoroFocusMinutes);
    setPomoShort(state.preferences.pomodoroShortBreakMinutes);
    setPomoLong(state.preferences.pomodoroLongBreakMinutes);
  }, [
    state.preferences.dailyStudyGoalMinutes,
    state.preferences.pomodoroFocusMinutes,
    state.preferences.pomodoroShortBreakMinutes,
    state.preferences.pomodoroLongBreakMinutes,
  ]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setProfileError('Full name is required.');
      return;
    }
    setProfileError('');
    updateProfile({
      name: name.trim(),
      institution: institution.trim(),
      program: program.trim(),
      semester: semester.trim(),
    });
  };

  const handleSaveTimerPrefs = (e: React.FormEvent) => {
    e.preventDefault();
    const clampedGoal = Math.max(15, Math.min(720, Math.round(Number(dailyGoal) || 180)));
    const clampedFocus = Math.max(5, Math.min(120, Math.round(Number(pomoFocus) || 25)));
    const clampedShort = Math.max(1, Math.min(30, Math.round(Number(pomoShort) || 5)));
    const clampedLong = Math.max(5, Math.min(60, Math.round(Number(pomoLong) || 15)));
    setDailyGoal(clampedGoal);
    setPomoFocus(clampedFocus);
    setPomoShort(clampedShort);
    setPomoLong(clampedLong);
    updatePreferences({
      dailyStudyGoalMinutes: clampedGoal,
      pomodoroFocusMinutes: clampedFocus,
      pomodoroShortBreakMinutes: clampedShort,
      pomodoroLongBreakMinutes: clampedLong,
    });
  };

  const handleToggleSession = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await toggleDemoSignIn();
    } finally {
      setSigningOut(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `margin-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Workspace backup downloaded.');
  };

  const themeOptions: { id: ThemePreference; label: string }[] = [
    { id: 'light', label: 'Light' },
    { id: 'dark', label: 'Dark' },
    { id: 'system', label: 'System' },
  ];

  return (
    <div className="space-y-8 max-w-3xl">
      <PageHeader
        eyebrow={state.profile.isDemoSignedIn ? state.profile.email : 'Signed out'}
        title="Account & Settings"
      />

      {/* Account Session State */}
      <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Active Account Session
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {state.profile.isDemoSignedIn
              ? `Signed in as ${state.profile.name} (${state.profile.email}). Your workspace and study circles sync with the server database.`
              : 'Signed out of your workspace.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant={state.profile.isDemoSignedIn ? 'secondary' : 'primary'}
            size="sm"
            disabled={signingOut}
            onClick={() => {
              void handleToggleSession();
            }}
          >
            {state.profile.isDemoSignedIn ? (
              <>
                <LogOut className="w-3.5 h-3.5" />
                <span>{signingOut ? 'Logging out...' : 'Log Out'}</span>
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5" />
                <span>{signingOut ? 'Signing in...' : 'Resume Demo Session'}</span>
              </>
            )}
          </Button>
        </div>
      </section>

      <PWAInstallButton variant="panel" />

      {/* Profile Editing */}
      <section className="pb-8 border-b border-[var(--border-hairline)]">
        <h2 className="font-serif-editorial text-xl font-medium text-[var(--text-primary)] pb-3">
          Profile Details
        </h2>
        <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel htmlFor="prof-name">Full Name</FieldLabel>
              <input
                id="prof-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputBaseClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="prof-email">Academic Email</FieldLabel>
              <input
                id="prof-email"
                type="email"
                value={email}
                readOnly
                className={`${inputBaseClass} opacity-75 cursor-not-allowed`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <FieldLabel htmlFor="prof-inst">Institution</FieldLabel>
              <input
                id="prof-inst"
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className={inputBaseClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="prof-prog">Program</FieldLabel>
              <input
                id="prof-prog"
                type="text"
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                className={inputBaseClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="prof-sem">Semester / Year</FieldLabel>
              <input
                id="prof-sem"
                type="text"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className={inputBaseClass}
              />
            </div>
          </div>

          {profileError && (
            <p className="text-xs text-[var(--status-danger)]" role="alert">
              {profileError}
            </p>
          )}

          <div className="pt-2 flex justify-end">
            <Button type="submit" variant="primary" size="sm">
              Save Profile
            </Button>
          </div>
        </form>
      </section>

      {/* Appearance */}
      <section className="pb-8 border-b border-[var(--border-hairline)] space-y-4">
        <h2 className="font-serif-editorial text-xl font-medium text-[var(--text-primary)]">
          Theme Preferences
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {themeOptions.map((opt) => {
            const active = state.preferences.theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setThemePreference(opt.id)}
                className={`text-left rounded-md border px-4 py-3.5 min-h-[44px] transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--text-primary)] bg-[var(--bg-surface)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]/45 hover:bg-[var(--bg-surface)]'
                }`}
              >
                <p className="text-sm font-medium text-[var(--text-primary)]">{opt.label}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Timer & Study Goal Preferences */}
      <section className="pb-8 border-b border-[var(--border-hairline)]">
        <h2 className="font-serif-editorial text-xl font-medium text-[var(--text-primary)] pb-3">
          Timer &amp; Study Goal Preferences
        </h2>
        <form onSubmit={handleSaveTimerPrefs} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <FieldLabel htmlFor="pref-goal">Daily Goal (min)</FieldLabel>
              <input
                id="pref-goal"
                type="number"
                min={15}
                max={720}
                step={15}
                value={dailyGoal}
                onChange={(e) => setDailyGoal(Number(e.target.value))}
                className={`${inputBaseClass} font-mono-tabular`}
              />
            </div>
            <div>
              <FieldLabel htmlFor="pref-pomo">Pomodoro (min)</FieldLabel>
              <input
                id="pref-pomo"
                type="number"
                min={5}
                max={120}
                value={pomoFocus}
                onChange={(e) => setPomoFocus(Number(e.target.value))}
                className={`${inputBaseClass} font-mono-tabular`}
              />
            </div>
            <div>
              <FieldLabel htmlFor="pref-short">Short Break (min)</FieldLabel>
              <input
                id="pref-short"
                type="number"
                min={1}
                max={30}
                value={pomoShort}
                onChange={(e) => setPomoShort(Number(e.target.value))}
                className={`${inputBaseClass} font-mono-tabular`}
              />
            </div>
            <div>
              <FieldLabel htmlFor="pref-long">Long Break (min)</FieldLabel>
              <input
                id="pref-long"
                type="number"
                min={5}
                max={60}
                value={pomoLong}
                onChange={(e) => setPomoLong(Number(e.target.value))}
                className={`${inputBaseClass} font-mono-tabular`}
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <Button type="submit" variant="primary" size="sm">
              Save Timer Defaults
            </Button>
          </div>
        </form>
      </section>

      {/* Notifications & Privacy */}
      <section className="pb-8 border-b border-[var(--border-hairline)] space-y-4">
        <h2 className="font-serif-editorial text-xl font-medium text-[var(--text-primary)]">
          Notifications &amp; Privacy
        </h2>

        <div className="divide-y divide-[var(--border-hairline)] text-sm">
          <div className="flex items-center justify-between gap-4 py-3.5 first:pt-1">
            <div>
              <p className="text-[var(--text-primary)]">Session completion alerts</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Show a subtle notification when a timed focus or break interval ends
              </p>
            </div>
            <ToggleSwitch
              checked={state.preferences.notifySessionComplete}
              onChange={(checked) => updatePreferences({ notifySessionComplete: checked })}
              ariaLabel="Session completion alerts"
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-3.5">
            <div>
              <p className="text-[var(--text-primary)]">Daily goal completion alert</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Show a brief acknowledgement once you reach today&apos;s study goal
              </p>
            </div>
            <ToggleSwitch
              checked={state.preferences.notifyDailyGoal}
              onChange={(checked) => updatePreferences({ notifyDailyGoal: checked })}
              ariaLabel="Daily goal completion alert"
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-3.5">
            <div>
              <p className="text-[var(--text-primary)]">Witty encouraging margin notes</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Show brief personal encouragement after finishing sessions, tasks, chapters, or joining groups
              </p>
            </div>
            <ToggleSwitch
              checked={state.preferences.showEncouragingNotes !== false}
              onChange={(checked) => updatePreferences({ showEncouragingNotes: checked })}
              ariaLabel="Witty encouraging margin notes"
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-3.5">
            <div>
              <p className="text-[var(--text-primary)]">Exam countdown highlights</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Highlight upcoming examinations within 5 days on your dashboard
              </p>
            </div>
            <ToggleSwitch
              checked={state.preferences.notifyExamReminders}
              onChange={(checked) => updatePreferences({ notifyExamReminders: checked })}
              ariaLabel="Exam countdown highlights"
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-3.5 last:pb-1">
            <div>
              <p className="text-[var(--text-primary)]">
                Default: Share live study status in new groups
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Duration remains hidden by default unless explicitly opted in
              </p>
            </div>
            <ToggleSwitch
              checked={state.preferences.defaultShareGroupStatus}
              onChange={(checked) => updatePreferences({ defaultShareGroupStatus: checked })}
              ariaLabel="Default share live study status in new groups"
            />
          </div>
        </div>
      </section>

      {/* Data Management */}
      <section className="space-y-4">
        <h2 className="font-serif-editorial text-xl font-medium text-[var(--text-primary)]">
          Data &amp; Workspace Sync
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="secondary" size="sm" onClick={handleExportJson}>
            <Download className="w-3.5 h-3.5" />
            <span>Export Workspace Backup (.json)</span>
          </Button>
          <Button
            type="button"
            variant="tertiary"
            size="sm"
            onClick={() => setConfirmResetOpen(true)}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Workspace Data</span>
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          void resetDemoWorkspace();
        }}
        title="Reset Workspace Data"
        description="Restore this workspace to its initial state? Your custom edits in this account will be overwritten."
        confirmLabel="Reset Workspace"
      />
    </div>
  );
};
