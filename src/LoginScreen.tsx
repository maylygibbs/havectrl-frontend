import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { Theme } from './api';
import { Locale, t } from './i18n/catalog';

type ShellProps = {
  locale: Locale;
  theme: Theme;
  onLocaleChange: (locale: Locale) => void;
  onThemeChange: (theme: Theme) => void;
  children: ReactNode;
};

export function LoginScreen({
  locale,
  theme,
  onLocaleChange,
  onThemeChange,
  children,
}: ShellProps) {
  const copy = t(locale);
  return (
    <div className="login-stage">
      <div className="login-scene" aria-hidden="true">
        <img src="/heroes/hero-crew.jpeg" alt="" />
      </div>
      <header className="login-bar">
        <div className="login-tools">
          <button
            type="button"
            className="login-theme"
            aria-pressed={theme === 'dark'}
            aria-label={theme === 'dark' ? copy.themeLight : copy.themeDark}
            title={theme === 'dark' ? copy.themeLight : copy.themeDark}
            onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
          <LocaleFlagMenu
            locale={locale}
            label={copy.language}
            english={copy.english}
            spanish={copy.spanish}
            onChange={onLocaleChange}
          />
        </div>
      </header>

      <main className="login-main">
        <div className="login-copy">
          <div className="login-panel">{children}</div>
        </div>
      </main>
      <footer className="login-foot">
        <span>{copy.poweredBy}</span>
      </footer>
    </div>
  );
}

type FormProps = {
  locale: Locale;
  theme: Theme;
  submitting: boolean;
  error: string;
  passwordVisible: boolean;
  onTogglePassword: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  company?: string;
};

export function LoginForm({ locale, theme, submitting, error, passwordVisible, onTogglePassword, onSubmit, company }: FormProps) {
  const copy = t(locale);
  const showCompany = Boolean(company && company.trim().toLocaleLowerCase() !== copy.appName.trim().toLocaleLowerCase());
  const night = theme === 'dark';
  return (
    <form className="login-card" onSubmit={onSubmit}>
      <div className="login-card-brand">
        <div className="login-logo-plate">
          <img
            className="login-logo"
            src={night ? '/brand/logo-black-bg.png' : '/brand/logo-transparent.png'}
            alt={copy.appName}
            width={night ? 6144 : 4440}
            height={night ? 4096 : 2959}
          />
        </div>
        {showCompany ? <p className="login-lead">{company}</p> : null}
      </div>
      <p className="login-card-hint">{copy.loginHint}</p>
      <label htmlFor="email">{copy.email}</label>
      <div className="login-field">
        <MailIcon />
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          placeholder={copy.emailPlaceholder}
          autoFocus
          required
        />
      </div>
      <label htmlFor="password">{copy.password}</label>
      <div className="login-field">
        <LockIcon />
        <input
          id="password"
          name="password"
          type={passwordVisible ? 'text' : 'password'}
          autoComplete="current-password"
          required
        />
        <button
          type="button"
          className="password-toggle"
          aria-pressed={passwordVisible}
          aria-label={passwordVisible ? copy.hidePassword : copy.showPassword}
          onClick={onTogglePassword}
        >
          <PasswordEye off={passwordVisible} />
        </button>
      </div>
      <button type="submit" className="login-submit" disabled={submitting}>
        <span>{submitting ? copy.entering : copy.signIn}</span>
        <ArrowIcon />
      </button>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function PasswordEye({ off }: { off: boolean }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };
  if (off) {
    return (
      <svg {...common}>
        <path d="M3 3l18 18" />
        <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
        <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5 0 9.3 3.1 11 7a11 11 0 0 1-2.6 3.5" />
        <path d="M6.1 6.1C4.2 7.4 2.7 9.1 2 12c1.7 3.9 6 7 10 7 1.3 0 2.5-.2 3.6-.7" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v1.6M12 19.4V21M4.2 4.2l1.1 1.1M18.7 18.7l1.1 1.1M3 12h1.6M19.4 12H21M4.2 19.8l1.1-1.1M18.7 5.3l1.1-1.1" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M20 14.5A7.5 7.5 0 1 1 9.5 4 6.2 6.2 0 0 0 20 14.5Z" />
    </svg>
  );
}

export function UsFlag() {
  return (
    <svg viewBox="0 0 24 16" aria-hidden="true">
      <rect width="24" height="16" fill="#fff" />
      <g fill="#b91c1c">
        <rect width="24" height="1.23" />
        <rect y="2.46" width="24" height="1.23" />
        <rect y="4.92" width="24" height="1.23" />
        <rect y="7.38" width="24" height="1.23" />
        <rect y="9.84" width="24" height="1.23" />
        <rect y="12.3" width="24" height="1.23" />
        <rect y="14.77" width="24" height="1.23" />
      </g>
      <rect width="10.4" height="8.6" fill="#1d4ed8" />
    </svg>
  );
}

function VenezuelaFlag() {
  const stars = [
    [4.2, 8.55],
    [6.2, 7.85],
    [8.3, 7.35],
    [10.5, 7.1],
    [12.7, 7.1],
    [14.9, 7.35],
    [17, 7.85],
    [19, 8.55],
  ];
  return (
    <svg viewBox="0 0 24 16" aria-hidden="true">
      <rect width="24" height="5.34" fill="#ffcc00" />
      <rect y="5.33" width="24" height="5.34" fill="#00247d" />
      <rect y="10.66" width="24" height="5.34" fill="#cf142b" />
      <g fill="#fff">
        {stars.map(([x, y]) => (
          <polygon
            key={`${x}-${y}`}
            points="0,-0.48 0.14,-0.15 0.5,-0.15 0.2,0.06 0.32,0.42 0,0.18 -0.32,0.42 -0.2,0.06 -0.5,-0.15 -0.14,-0.15"
            transform={`translate(${x} ${y})`}
          />
        ))}
      </g>
    </svg>
  );
}

export function LocaleFlagMenu({
  locale,
  label,
  english,
  spanish,
  onChange,
}: {
  locale: Locale;
  label: string;
  english: string;
  spanish: string;
  onChange: (locale: Locale) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const options = [
    { id: 'en' as const, name: english, flag: <UsFlag /> },
    { id: 'es' as const, name: spanish, flag: <VenezuelaFlag /> },
  ];
  const current = options.find((item) => item.id === locale) ?? options[0];
  return (
    <div className="locale-flags" ref={rootRef}>
      <button
        type="button"
        className="locale-flag-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={current.name}
        title={label}
        onClick={() => setOpen((value) => !value)}
      >
        {current.flag}
        <CaretIcon />
      </button>
      {open ? (
        <ul className="locale-flag-menu" role="listbox" aria-label={label}>
          {options.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                role="option"
                aria-selected={item.id === locale}
                aria-label={item.name}
                title={item.name}
                onClick={() => {
                  onChange(item.id);
                  setOpen(false);
                }}
              >
                {item.flag}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function CaretIcon() {
  return (
    <svg className="locale-caret" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M2.5 4.5 6 8l3.5-3.5" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg className="login-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
      <path d="m4.2 7.2 7.8 6.2 7.8-6.2" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg className="login-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8.4a4 4 0 0 1 8 0V11" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
