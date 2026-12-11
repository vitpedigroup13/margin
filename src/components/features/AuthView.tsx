import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Moon, Sun } from 'lucide-react';
import { useMargin } from '../../context/MarginContext';
import { Button, FieldLabel, inputBaseClass } from '../ui/Primitives';

type AuthTab = 'signin' | 'signup';

export const AuthView: React.FC = () => {
  const {
    resolvedTheme,
    setThemePreference,
    signInWithEmail,
    registerWithAccount,
    signInAsDemo,
  } = useMargin();

  const [tab, setTab] = useState<AuthTab>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [institution, setInstitution] = useState('');
  const [semester, setSemester] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter a valid academic email address.');
      return;
    }

    if (tab === 'signup' && !name.trim()) {
      setError('Enter your full name to personalize your workspace.');
      return;
    }

    if (tab === 'signup' && password.length < 6) {
      setError('Choose a password with at least 6 characters.');
      return;
    }

    if (tab === 'signin' && !password) {
      setError('Enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      if (tab === 'signup') {
        await registerWithAccount({
          name: name.trim(),
          email: trimmedEmail,
          password,
          institution: institution.trim() || undefined,
          semester: semester.trim() || undefined,
        });
      } else {
        await signInWithEmail(trimmedEmail, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoContinue = async () => {
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await signInAsDemo();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open demo workspace.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      {/* Top Minimal Bar */}
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-5 flex items-center justify-between gap-4">
        <span className="font-serif-editorial text-2xl tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0">
          MARGIN
        </span>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle color theme"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {resolvedTheme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Split Editorial Layout */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-8 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
        {/* Left Editorial Column */}
        <section className="lg:col-span-6 max-w-lg">
          <h1 className="font-serif-editorial text-4xl sm:text-5xl lg:text-[3.5rem] tracking-[-0.02em] text-[var(--text-primary)] leading-[1.08]">
            The quiet craft of preparation.
          </h1>
        </section>

        {/* Right Authentication Surface */}
        <section className="lg:col-span-6 w-full max-w-md lg:ml-auto">
          <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
            {/* Mode Switcher */}
            <div className="space-y-3">
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[var(--bg-stone)]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'signin'}
                  onClick={() => {
                    setTab('signin');
                    setError('');
                  }}
                  className={`py-2 rounded text-xs font-medium transition-colors cursor-pointer ${
                    tab === 'signin'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'signup'}
                  onClick={() => {
                    setTab('signup');
                    setError('');
                  }}
                  className={`py-2 rounded text-xs font-medium transition-colors cursor-pointer ${
                    tab === 'signup'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Create account
                </button>
              </div>

              <div>
                <h2 className="font-serif-editorial text-2xl text-[var(--text-primary)]">
                  {tab === 'signin' ? 'Welcome back.' : 'Open your study desk.'}
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {tab === 'signin'
                    ? 'Sign in to pick up your timetable, syllabus progress, and study logs.'
                    : 'Set up your student account to organize courses, tasks, and study circles.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {tab === 'signup' && (
                <>
                  <div>
                    <FieldLabel htmlFor="auth-name">Full Name</FieldLabel>
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Aarav Mehta"
                      autoComplete="name"
                      className={inputBaseClass}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <FieldLabel htmlFor="auth-inst">Institution</FieldLabel>
                      <input
                        id="auth-inst"
                        type="text"
                        value={institution}
                        onChange={(e) => setInstitution(e.target.value)}
                        placeholder="University / School"
                        className={inputBaseClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="auth-sem">Semester / Year</FieldLabel>
                      <input
                        id="auth-sem"
                        type="text"
                        value={semester}
                        onChange={(e) => setSemester(e.target.value)}
                        placeholder="e.g., Semester 5"
                        className={inputBaseClass}
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <FieldLabel htmlFor="auth-email">Academic Email</FieldLabel>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  autoComplete="email"
                  className={inputBaseClass}
                />
              </div>

              <div>
                <FieldLabel htmlFor="auth-password">Password</FieldLabel>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={tab === 'signup' ? 'At least 6 characters' : 'Enter password'}
                    autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
                    className={`${inputBaseClass} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-xs text-[#9F624D] dark:text-[#D9A796]" role="alert">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                variant="primary"
                disabled={submitting}
                className="w-full justify-center"
              >
                <span>
                  {submitting
                    ? tab === 'signin'
                      ? 'Signing in...'
                      : 'Creating account...'
                    : tab === 'signin'
                      ? 'Sign In to Workspace'
                      : 'Create Student Workspace'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>

            <div className="pt-4 border-t border-[var(--border-hairline)]">
              <Button
                type="button"
                variant="secondary"
                disabled={submitting}
                className="w-full justify-center"
                onClick={handleDemoContinue}
              >
                Continue as Demo Student
              </Button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
