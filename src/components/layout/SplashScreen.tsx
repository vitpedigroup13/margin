import React, { useEffect, useState } from 'react';

interface MotivationalQuote {
  text: string;
  author: string;
}

const MOTIVATIONAL_QUOTES: MotivationalQuote[] = [
  {
    text: 'Success is the sum of small efforts, repeated day in and day out.',
    author: 'Robert Collier',
  },
  {
    text: 'The secret of getting ahead is getting started.',
    author: 'Mark Twain',
  },
  {
    text: 'Nothing in life is to be feared, it is only to be understood. Now is the time to understand more, so that we may fear less.',
    author: 'Marie Curie',
  },
  {
    text: 'It is not that I’m so smart. But I stay with the questions much longer.',
    author: 'Albert Einstein',
  },
  {
    text: 'Do the best you can until you know better. Then when you know better, do better.',
    author: 'Maya Angelou',
  },
  {
    text: 'Study hard what interests you the most in the most undisciplined, irreverent and original manner possible.',
    author: 'Richard Feynman',
  },
  {
    text: 'Learning never exhausts the mind.',
    author: 'Leonardo da Vinci',
  },
  {
    text: 'It always seems impossible until it is done.',
    author: 'Nelson Mandela',
  },
  {
    text: 'The future belongs to those who believe in the beauty of their dreams.',
    author: 'Eleanor Roosevelt',
  },
  {
    text: 'An investment in knowledge pays the best interest.',
    author: 'Benjamin Franklin',
  },
  {
    text: 'Focus on making yourself better, not on thinking that you are better.',
    author: 'Bohdi Sanders',
  },
  {
    text: 'Discipline is the bridge between goals and accomplishment.',
    author: 'Jim Rohn',
  },
  {
    text: 'You have power over your mind — not outside events. Realize this, and you will find strength.',
    author: 'Marcus Aurelius',
  },
  {
    text: 'Luck is a dividend of sweat. The more you sweat, the luckier you get.',
    author: 'Ray Kroc',
  },
  {
    text: 'Success isn’t overnight. It’s when every day you get a little better than the day before.',
    author: 'Dwayne Johnson',
  },
  {
    text: 'I really think a champion is defined not by their wins but by how they can recover when they fall.',
    author: 'Serena Williams',
  },
  {
    text: 'Stay hungry, stay foolish.',
    author: 'Steve Jobs',
  },
  {
    text: 'Knowing is not enough, we must apply. Willing is not enough, we must do.',
    author: 'Bruce Lee',
  },
];

const LAST_QUOTE_STORAGE_KEY = 'margin_last_splash_quote_idx';

let selectedSessionQuote: MotivationalQuote | null = null;

function getSessionQuote(): MotivationalQuote {
  if (selectedSessionQuote) return selectedSessionQuote;

  let lastIdx = -1;
  try {
    const raw = window.localStorage.getItem(LAST_QUOTE_STORAGE_KEY);
    if (raw !== null) {
      const parsed = Number.parseInt(raw, 10);
      if (!Number.isNaN(parsed)) lastIdx = parsed;
    }
  } catch {
    // Ignore storage read errors
  }

  let nextIdx = Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length);
  if (MOTIVATIONAL_QUOTES.length > 1 && nextIdx === lastIdx) {
    nextIdx = (nextIdx + 1 + Math.floor(Math.random() * (MOTIVATIONAL_QUOTES.length - 1))) % MOTIVATIONAL_QUOTES.length;
  }

  try {
    window.localStorage.setItem(LAST_QUOTE_STORAGE_KEY, String(nextIdx));
  } catch {
    // Ignore storage write errors
  }

  selectedSessionQuote = MOTIVATIONAL_QUOTES[nextIdx];
  return selectedSessionQuote;
}

interface SplashScreenProps {
  onComplete: () => void;
}

const SPLASH_DURATION_MS = 3500;
const FADE_DURATION_MS = 450;

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [quote] = useState<MotivationalQuote>(() => getSessionQuote());
  const [fadingOut, setFadingOut] = useState(false);
  const [progressStarted, setProgressStarted] = useState(false);
  const onCompleteRef = React.useRef(onComplete);
  const finishedRef = React.useRef(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setProgressStarted(true);
    });

    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, SPLASH_DURATION_MS - FADE_DURATION_MS);

    const doneTimer = window.setTimeout(() => {
      if (!finishedRef.current) {
        finishedRef.current = true;
        onCompleteRef.current();
      }
    }, SPLASH_DURATION_MS);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  const handleSkip = () => {
    if (finishedRef.current) return;
    setFadingOut(true);
    window.setTimeout(() => {
      if (!finishedRef.current) {
        finishedRef.current = true;
        onCompleteRef.current();
      }
    }, 220);
  };

  return (
    <div
      role="dialog"
      aria-label="Welcome to MARGIN"
      className={`paper-grain fixed inset-0 z-50 flex flex-col items-center justify-center px-6 bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-opacity duration-[450ms] ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="relative z-10 w-full max-w-xl flex flex-col items-center text-center">
        {/* Centered Wordmark */}
        <h1 className="animate-stagger-in font-serif-editorial text-5xl sm:text-6xl tracking-tight text-[var(--text-primary)]">
          MARGIN
        </h1>

        <div
          className="animate-stagger-in my-7 w-14 h-px bg-[var(--border-strong)]"
          style={{ animationDelay: '70ms' }}
        />

        {/* Motivational Quote */}
        <blockquote
          className="animate-stagger-in space-y-3 max-w-lg"
          style={{ animationDelay: '130ms' }}
        >
          <p className="font-serif-editorial text-lg sm:text-xl leading-relaxed text-[var(--text-primary)]">
            &ldquo;{quote.text}&rdquo;
          </p>
          <footer className="text-xs sm:text-sm text-[var(--text-secondary)]">
            &mdash; {quote.author}
          </footer>
        </blockquote>

        {/* Subtle 3.5s Progress Hairline */}
        <div
          className="animate-stagger-in mt-10 w-36 h-[2px] rounded-full bg-[var(--border-hairline)] overflow-hidden"
          style={{ animationDelay: '190ms' }}
        >
          <div
            className={`h-full bg-[var(--accent-sage)] transition-[width] duration-[3500ms] ease-linear ${
              progressStarted ? 'w-full' : 'w-0'
            }`}
          />
        </div>

        <button
          type="button"
          onClick={handleSkip}
          className="mt-4 min-h-[36px] px-3 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:underline underline-offset-4 transition-colors cursor-pointer"
        >
          Skip
        </button>
      </div>
    </div>
  );
};
