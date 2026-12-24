import React, { useEffect, useRef, useState } from 'react';
import { Moon, Sun, X } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'tertiary' | 'destructive';
  size?: 'sm' | 'md';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}) => {
  const sizeClass =
    size === 'sm'
      ? 'px-3 py-1.5 text-xs min-h-[36px]'
      : 'px-4 py-2 text-sm min-h-[40px]';

  const variantClass =
    variant === 'primary'
      ? 'bg-[var(--action-primary)] text-[var(--action-primary-ink)] hover:bg-[var(--action-primary-hover)] border border-transparent'
      : variant === 'secondary'
        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:bg-[var(--bg-hover)] hover:border-[var(--accent-sage)]/70'
        : variant === 'destructive'
          ? 'bg-[var(--status-danger)] text-[#F5F3EE] dark:text-[#121513] hover:opacity-90 border border-transparent'
          : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-transparent';

  return (
    <button
      className={`btn-tactile inline-flex items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap shrink-0 disabled:opacity-45 disabled:pointer-events-none cursor-pointer ${sizeClass} ${variantClass} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-lg',
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#151C18]/45 dark:bg-black/62 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`animate-modal-panel surface-glass w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-lg border border-[var(--border-strong)] p-6 text-[var(--text-primary)]`}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border-hairline)]">
          <div>
            <h2 id="modal-title" className="font-serif-editorial text-xl font-medium tracking-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="btn-tactile min-w-[36px] min-h-[36px] inline-flex items-center justify-center -mr-1.5 -mt-1 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="pt-5">{children}</div>
      </div>
    </div>
  );
};

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Delete',
}) => {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidthClass="max-w-md">
      <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{description}</p>
      <div className="mt-6 flex items-center justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="button"
          variant="destructive"
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
};

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div className="animate-stagger-in rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-stone)]/35 px-6 py-10 text-center">
    <h3 className="font-serif-editorial text-lg font-medium text-[var(--text-primary)]">{title}</h3>
    <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">{description}</p>
    {actionLabel && onAction && (
      <div className="mt-5">
        <Button type="button" variant="secondary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      </div>
    )}
  </div>
);

interface PageHeaderProps {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  eyebrow,
  title,
  description,
  actions,
  className = '',
}) => (
  <div
    className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-hairline)] ${className}`}
  >
    <div className="min-w-0">
      {eyebrow && (
        <p className="text-xs text-[var(--text-muted)] mb-1.5">{eyebrow}</p>
      )}
      <h1 className="font-serif-editorial text-3xl sm:text-[2.15rem] tracking-[-0.02em] leading-[1.12] text-[var(--text-primary)]">
        {title}
      </h1>
      {description && (
        <p className="mt-1.5 text-sm text-[var(--text-secondary)] max-w-[65ch] leading-relaxed">
          {description}
        </p>
      )}
    </div>
    {actions && (
      <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
    )}
  </div>
);

export interface StatStripItem {
  label: string;
  value: React.ReactNode;
  meta?: React.ReactNode;
  tone?: 'default' | 'accent' | 'warning' | 'danger';
}

interface StatStripProps {
  items: StatStripItem[];
  columns?: 2 | 3 | 4;
  className?: string;
}

export const StatStrip: React.FC<StatStripProps> = ({
  items,
  columns = 4,
  className = '',
}) => {
  const layoutClass =
    columns === 2
      ? 'grid-cols-2 divide-x divide-[var(--border-hairline)]'
      : columns === 3
        ? 'grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)]'
        : 'grid-cols-2 lg:grid-cols-4 gap-x-6 lg:gap-x-0 gap-y-4 lg:gap-y-0 lg:divide-x lg:divide-[var(--border-hairline)]';

  const cellClass =
    columns === 2
      ? 'px-4 py-4 first:pl-0 last:pr-0 min-w-0'
      : columns === 3
        ? 'px-0 sm:px-5 py-4 first:sm:pl-0 last:sm:pr-0 min-w-0'
        : 'lg:px-5 py-3.5 lg:py-4 lg:first:pl-0 lg:last:pr-0 min-w-0';

  const toneClass = (tone: StatStripItem['tone']) => {
    switch (tone) {
      case 'accent':
        return 'text-[var(--accent-sage-deep)]';
      case 'warning':
        return 'text-[var(--status-warning)]';
      case 'danger':
        return 'text-[var(--status-danger)]';
      default:
        return 'text-[var(--text-primary)]';
    }
  };

  return (
    <dl
      className={`grid ${layoutClass} border-y border-[var(--border-hairline)] ${
        columns === 4 ? 'py-1 lg:py-0' : ''
      } ${className}`}
    >
      {items.map((item) => (
        <div key={item.label} className={cellClass}>
          <dt className="text-xs text-[var(--text-muted)] truncate">{item.label}</dt>
          <dd
            className={`mt-1 font-mono-tabular text-2xl sm:text-[1.65rem] font-normal tracking-[-0.02em] leading-tight ${toneClass(item.tone)}`}
          >
            {item.value}
          </dd>
          {item.meta && (
            <p className="mt-1 text-xs text-[var(--text-secondary)] truncate">{item.meta}</p>
          )}
        </div>
      ))}
    </dl>
  );
};

interface ToggleSwitchProps {
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel: string;
  disabled?: boolean;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  id,
  checked,
  onChange,
  ariaLabel,
  disabled = false,
}) => (
  <button
    id={id}
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
      checked
        ? 'bg-[var(--accent-sage)] border-[var(--accent-sage)]'
        : 'bg-[var(--bg-stone)] border-[var(--border-strong)]'
    }`}
  >
    <span
      className={`inline-block h-4 w-4 rounded-full bg-white dark:bg-[#121513] shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-transform duration-200 ease-[cubic-bezier(0.34,1.4,0.64,1)] ${
        checked ? 'translate-x-6' : 'translate-x-0.5'
      }`}
    />
  </button>
);

interface ThemeToggleSwitchProps {
  isDark: boolean;
  onToggle: (origin: { x: number; y: number }) => void;
  size?: 'sm' | 'md';
  className?: string;
}

export const ThemeToggleSwitch: React.FC<ThemeToggleSwitchProps> = ({
  isDark,
  onToggle,
  size = 'md',
  className = '',
}) => {
  const isSm = size === 'sm';

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    onToggle({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={handleClick}
      className={`relative inline-flex shrink-0 items-center rounded-full border transition-colors duration-250 cursor-pointer ${
        isSm ? 'h-6 w-11' : 'h-8 w-14'
      } ${
        isDark
          ? 'bg-[#232A26]/90 border-[var(--border-strong)] shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)]'
          : 'bg-[var(--bg-stone)]/90 border-[var(--border-strong)] shadow-[inset_0_1px_2px_rgba(48,58,53,0.08)]'
      } ${className}`}
    >
      <Sun
        className={`absolute transition-opacity duration-200 ${
          isSm ? 'left-1.5 w-3 h-3' : 'left-2 w-3.5 h-3.5'
        } ${isDark ? 'opacity-45 text-[var(--text-muted)]' : 'opacity-0'}`}
        aria-hidden="true"
      />
      <Moon
        className={`absolute transition-opacity duration-200 ${
          isSm ? 'right-1.5 w-3 h-3' : 'right-2 w-3.5 h-3.5'
        } ${isDark ? 'opacity-0' : 'opacity-50 text-[var(--text-muted)]'}`}
        aria-hidden="true"
      />
      <span
        className={`inline-flex items-center justify-center rounded-full border border-[var(--border-hairline)] shadow-[0_1px_3px_rgba(0,0,0,0.18)] transition-transform duration-250 ease-[cubic-bezier(0.34,1.4,0.64,1)] ${
          isSm ? 'h-4 w-4' : 'h-6 w-6'
        } ${
          isDark
            ? `${isSm ? 'translate-x-6' : 'translate-x-7'} bg-[var(--accent-sage)] text-[#121513]`
            : 'translate-x-0.5 bg-white text-[#303A35]'
        }`}
      >
        {isDark ? (
          <Moon className={isSm ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} aria-hidden="true" />
        ) : (
          <Sun className={isSm ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} aria-hidden="true" />
        )}
      </span>
    </button>
  );
};

export const AnimatedNumber: React.FC<{
  value: number;
  formatter?: (val: number) => string;
  durationMs?: number;
}> = ({ value, formatter, durationMs = 520 }) => {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    prevRef.current = value;
    if (start === end) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(end);
      return;
    }

    let rafId = 0;
    const startedAt = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - startedAt) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(start + (end - start) * eased));
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return <>{formatter ? formatter(display) : display}</>;
};

export const FieldLabel: React.FC<{ htmlFor?: string; children: React.ReactNode }> = ({
  htmlFor,
  children,
}) => (
  <label
    htmlFor={htmlFor}
    className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
  >
    {children}
  </label>
);

export const inputBaseClass =
  'w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)]/80 px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-sage)] focus:bg-[var(--bg-surface)] focus:shadow-[0_0_0_3px_var(--accent-sage-soft)] focus:outline-none transition-[border-color,background-color,box-shadow] duration-150';
