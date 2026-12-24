import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useMargin } from '../../context/MarginContext';
import { Button, FieldLabel, inputBaseClass, ThemeToggleSwitch } from '../ui/Primitives';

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
  const [headerTranslucent, setHeaderTranslucent] = useState(false);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    const onScroll = () => {
      const currentY = window.scrollY;
      const isScrollingUp = currentY < lastScrollYRef.current;
      if (currentY <= 12) {
        setHeaderTranslucent(false);
      } else if (isScrollingUp) {
        setHeaderTranslucent(true);
      } else {
        setHeaderTranslucent(false);
      }
      lastScrollYRef.current = currentY;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleThemeToggle = (origin: { x: number; y: number }) => {
    setThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark', origin);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid email address.');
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

  const showDemoButton = import.meta.env.DEV;

  const handleDemoContinue = async () => {
    if (!showDemoButton || submitting) return;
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
    <div className="paper-grain relative min-h-screen overflow-x-clip text-[var(--text-primary)] flex flex-col">
      {/* Architectural Hairline Grid (Pure CSS, no imagery or blobs) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--border-hairline) 1px, transparent 1px), linear-gradient(to bottom, var(--border-hairline) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage:
            'radial-gradient(ellipse 75% 70% at 50% 42%, black 20%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 75% 70% at 50% 42%, black 20%, transparent 100%)',
          opacity: 0.72,
        }}
      />

      {/* Top Minimal Bar — Translucent when scrolling up */}
      <header
        className={`sticky top-0 z-30 w-full transition-[background-color,backdrop-filter,border-color,box-shadow] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] border-b ${
          headerTranslucent
            ? 'bg-[var(--bg-glass)] backdrop-blur-md border-[var(--border-hairline)] shadow-[var(--shadow-ambient-sm)]'
            : 'bg-transparent border-transparent'
        }`}
      >
        <div className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-4 flex items-center justify-between gap-4">
          <span className="font-serif-editorial text-2xl tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0">
            MARGIN
          </span>

          <div className="flex items-center gap-3 shrink-0">
            <ThemeToggleSwitch
              isDark={resolvedTheme === 'dark'}
              onToggle={handleThemeToggle}
            />
          </div>
        </div>
      </header>

      {/* Main Split Editorial Layout */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-8 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
        {/* Left Editorial Column */}
        <section className="lg:col-span-6 max-w-lg animate-stagger-in space-y-7">
          <p className="font-mono-tabular text-xs text-[var(--text-muted)]">
            Academic study planner · Focused workspace
          </p>
          <h1 className="font-serif-editorial text-4xl sm:text-5xl lg:text-[3.6rem] tracking-[-0.025em] text-[var(--text-primary)] leading-[1.06]">
            The quiet craft of preparation.
          </h1>
          <div className="space-y-3 pt-5 border-t border-[var(--border-hairline)] text-sm text-[var(--text-secondary)] leading-relaxed max-w-[46ch]">
            <p>Plan subjects, chapters, timetables, and exam countdowns in one calm workspace.</p>
            <p>Stay steady with focus timers, ambient soundscapes, and private study circles.</p>
          </div>
          <dl className="grid grid-cols-3 gap-4 pt-5 border-t border-[var(--border-hairline)]">
            <div>
              <dt className="font-mono-tabular text-[11px] text-[var(--text-muted)]">01</dt>
              <dd className="mt-1 text-xs font-medium text-[var(--text-primary)]">Syllabus &amp; Exams</dd>
            </div>
            <div>
              <dt className="font-mono-tabular text-[11px] text-[var(--text-muted)]">02</dt>
              <dd className="mt-1 text-xs font-medium text-[var(--text-primary)]">Focus Chronometer</dd>
            </div>
            <div>
              <dt className="font-mono-tabular text-[11px] text-[var(--text-muted)]">03</dt>
              <dd className="mt-1 text-xs font-medium text-[var(--text-primary)]">Study Circles</dd>
            </div>
          </dl>
        </section>

        {/* Right Authentication Surface */}
        <section
          className="lg:col-span-6 w-full max-w-md lg:ml-auto animate-stagger-in"
          style={{ animationDelay: '80ms' }}
        >
          <div className="bg-[var(--bg-surface)] rounded-xl border border-[var(--border-strong)] p-6 sm:p-8 space-y-6 surface-elevated">
            <div className="space-y-6">
            {/* Mode Switcher */}
            <div className="space-y-3">
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="relative grid grid-cols-2 p-1 rounded-md bg-[var(--bg-stone)]/85 border border-[var(--border-hairline)]"
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded bg-[var(--bg-surface)] surface-elevated transition-transform duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    tab === 'signup' ? 'translate-x-full' : 'translate-x-0'
                  }`}
                />
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'signin'}
                  onClick={() => {
                    setTab('signin');
                    setError('');
                  }}
                  className={`relative z-10 py-2 rounded text-xs font-medium transition-colors cursor-pointer ${
                    tab === 'signin'
                      ? 'text-[var(--text-primary)]'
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
                  className={`relative z-10 py-2 rounded text-xs font-medium transition-colors cursor-pointer ${
                    tab === 'signup'
                      ? 'text-[var(--text-primary)]'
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
                <FieldLabel htmlFor="auth-email">Email</FieldLabel>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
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
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-xs text-[var(--status-danger)]" role="alert">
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

            {showDemoButton && (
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
            )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
