import React, { useState } from 'react';
import { Download, LogIn, LogOut, RotateCcw } from 'lucide-react';
import { useMargin } from '../../context/MarginContext';
import { ThemePreference } from '../../types/margin';
import { Button, ConfirmDialog, FieldLabel, inputBaseClass } from '../ui/Primitives';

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

  const [dailyGoal, setDailyGoal] = useState(state.preferences.dailyStudyGoalMinutes);
  const [pomoFocus, setPomoFocus] = useState(state.preferences.pomodoroFocusMinutes);
  const [pomoShort, setPomoShort] = useState(state.preferences.pomodoroShortBreakMinutes);
  const [pomoLong, setPomoLong] = useState(state.preferences.pomodoroLongBreakMinutes);

  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    updateProfile({
      name: name.trim(),
      email: email.trim(),
      institution: institution.trim(),
      program: program.trim(),
      semester: semester.trim(),
    });
  };

  const handleSaveTimerPrefs = (e: React.FormEvent) => {
    e.preventDefault();
    updatePreferences({
      dailyStudyGoalMinutes: Math.max(15, Math.min(720, dailyGoal)),
      pomodoroFocusMinutes: Math.max(5, Math.min(120, pomoFocus)),
      pomodoroShortBreakMinutes: Math.max(1, Math.min(30, pomoShort)),
      pomodoroLongBreakMinutes: Math.max(5, Math.min(60, pomoLong)),
    });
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
      <div className="pb-5 border-b border-[var(--border-hairline)]">
        <h1 className="font-serif-editorial text-3xl text-[var(--text-primary)]">
          Account &amp; Settings
        </h1>
      </div>

      {/* Account Session State */}
      <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
            onClick={toggleDemoSignIn}
          >
            {state.profile.isDemoSignedIn ? (
              <>
                <LogOut className="w-3.5 h-3.5" />
                <span>Log Out</span>
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5" />
                <span>Resume Demo Session</span>
              </>
            )}
          </Button>
        </div>
      </section>

      {/* Profile Editing */}
      <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
        <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] pb-4 border-b border-[var(--border-hairline)]">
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

          <div className="pt-2 flex justify-end">
            <Button type="submit" variant="primary" size="sm">
              Save Profile
            </Button>
          </div>
        </form>
      </section>

      {/* Appearance */}
      <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
        <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] pb-3 border-b border-[var(--border-hairline)]">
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
                className={`text-left rounded-md border p-4 transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--text-primary)] bg-[var(--bg-hover)]/70'
                    : 'border-[var(--border-hairline)] hover:bg-[var(--bg-hover)]/40'
                }`}
              >
                <p className="text-sm font-medium text-[var(--text-primary)]">{opt.label}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Timer & Study Goal Preferences */}
      <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
        <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] pb-4 border-b border-[var(--border-hairline)]">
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
      <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
        <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] pb-3 border-b border-[var(--border-hairline)]">
          Notifications &amp; Privacy
        </h2>

        <div className="space-y-3 text-sm">
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-[var(--text-primary)]">Session completion alerts</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Show a subtle notification when a timed focus or break interval ends
              </p>
            </div>
            <input
              type="checkbox"
              checked={state.preferences.notifySessionComplete}
              onChange={(e) => updatePreferences({ notifySessionComplete: e.target.checked })}
              className="accent-[#8B9B83] dark:accent-[#849E92]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-[var(--text-primary)]">Witty encouraging margin notes</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Show brief personal encouragement after finishing sessions, tasks, chapters, or joining groups
              </p>
            </div>
            <input
              type="checkbox"
              checked={state.preferences.showEncouragingNotes !== false}
              onChange={(e) => updatePreferences({ showEncouragingNotes: e.target.checked })}
              className="accent-[#8B9B83] dark:accent-[#849E92]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-[var(--text-primary)]">Exam countdown highlights</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Highlight upcoming examinations within 5 days on your dashboard
              </p>
            </div>
            <input
              type="checkbox"
              checked={state.preferences.notifyExamReminders}
              onChange={(e) => updatePreferences({ notifyExamReminders: e.target.checked })}
              className="accent-[#8B9B83] dark:accent-[#849E92]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-[var(--text-primary)]">
                Default: Share live study status in new groups
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Duration remains hidden by default unless explicitly opted in
              </p>
            </div>
            <input
              type="checkbox"
              checked={state.preferences.defaultShareGroupStatus}
              onChange={(e) =>
                updatePreferences({ defaultShareGroupStatus: e.target.checked })
              }
              className="accent-[#8B9B83] dark:accent-[#849E92]"
            />
          </label>
        </div>
      </section>

      {/* Data Management */}
      <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
        <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] pb-3 border-b border-[var(--border-hairline)]">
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
