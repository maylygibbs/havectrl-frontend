import { FormEvent, useEffect, useState } from 'react';
import {
  api,
  applyTheme,
  Branding,
  clearSession,
  DomainContext,
  loadDomainConfig,
  loadSession,
  loadStoredLocale,
  resolveTheme,
  saveSession,
  saveStoredLocale,
  saveStoredTheme,
  Session,
  Theme,
} from './api';
import { isLocale, Locale, t } from './i18n/catalog';
import { LoginForm, LoginScreen } from './LoginScreen';
import { Workspace } from './Workspace';

function applyBranding(branding: Branding | null | undefined) {
  const root = document.documentElement;
  if (!branding) {
    root.style.removeProperty('--tenant');
    root.style.removeProperty('--tenant-accent');
    document.title = 'HAVECTRL';
    return;
  }
  root.style.setProperty('--tenant', branding.primaryColor);
  root.style.setProperty('--tenant-accent', branding.accentColor);
  document.title = `${branding.displayName} · HAVECTRL`;
}

function resolveLocale(session: Session | null): Locale {
  const fromUser = session?.user.preferredLanguage;
  if (isLocale(fromUser)) return fromUser;
  const stored = loadStoredLocale();
  if (isLocale(stored)) return stored;
  return 'en';
}

export function App() {
  const [domain, setDomain] = useState<DomainContext | null>(null);
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const [me, setMe] = useState<Session | null>(null);
  const [locale, setLocale] = useState<Locale>(() => resolveLocale(loadSession()));
  const [theme, setTheme] = useState<Theme>(() => {
    const next = resolveTheme();
    applyTheme(next);
    return next;
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);

  useEffect(() => {
    loadDomainConfig()
      .then((next) => {
        setDomain(next);
        applyBranding(next.branding);
      })
      .catch(() => setDomain({ ok: false, hostname: window.location.hostname }));
  }, []);

  useEffect(() => {
    if (!session) {
      setMe(null);
      return;
    }
    let stop = false;
    api<Session>('/auth/me', session.accessToken)
      .then((next) => {
        if (stop) return;
        setMe(next);
        applyBranding(next.branding ?? domain?.branding);
        if (isLocale(next.user.preferredLanguage)) {
          setLocale(next.user.preferredLanguage);
          saveStoredLocale(next.user.preferredLanguage);
        }
      })
      .catch(() => {
        if (stop) return;
        clearSession();
        setSession(null);
      });
    return () => {
      stop = true;
    };
  }, [session, domain?.branding]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!domain?.ok) return;
    const data = new FormData(event.currentTarget);
    setError('');
    setSubmitting(true);
    try {
      const next = await api<Session>('/auth/login', undefined, {
        method: 'POST',
        body: JSON.stringify({
          email: String(data.get('email') ?? ''),
          password: String(data.get('password') ?? ''),
        }),
      });
      const preferred = isLocale(next.user.preferredLanguage) ? next.user.preferredLanguage : locale;
      next.user.preferredLanguage = preferred;
      saveSession(next);
      setSession(next);
      applyBranding(next.branding);
      setLocale(preferred);
      saveStoredLocale(preferred);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setSubmitting(false);
    }
  }

  function logout() {
    clearSession();
    setSession(null);
    setMe(null);
    setError('');
    applyBranding(domain?.branding);
  }

  function changeTheme(next: Theme) {
    setTheme(next);
    saveStoredTheme(next);
    applyTheme(next);
  }

  async function changeLocale(next: Locale) {
    setLocale(next);
    saveStoredLocale(next);
    const token = session?.accessToken;
    if (!token) return;
    try {
      await api('/settings/language', token, {
        method: 'PATCH',
        body: JSON.stringify({ language: next }),
      });
      const updated = { ...(me ?? session)!, user: { ...(me ?? session)!.user, preferredLanguage: next } };
      saveSession({ ...updated, accessToken: token });
      setMe(updated);
      setSession({ ...updated, accessToken: token });
    } catch {
      // Preference stays local if the account update fails.
    }
  }

  const branding = me?.branding ?? session?.branding ?? domain?.branding ?? null;
  const unknown = domain && !domain.ok;
  const copy = t(locale);

  if (!session) {
    return (
      <LoginScreen
        locale={locale}
        theme={theme}
        onLocaleChange={changeLocale}
        onThemeChange={changeTheme}
      >
        {!domain ? (
          <section className="login-card">
            <p className="status" role="status">
              {copy.identifyingDomain}
            </p>
          </section>
        ) : unknown ? (
          <section className="login-card">
            <h2>{copy.domainUnknownTitle}</h2>
            <p>{copy.domainUnknownBody.replace('{hostname}', domain.hostname ?? window.location.hostname)}</p>
          </section>
        ) : (
          <LoginForm
            locale={locale}
            theme={theme}
            submitting={submitting}
            error={error}
            passwordVisible={passwordVisible}
            onTogglePassword={() => setPasswordVisible((visible) => !visible)}
            onSubmit={login}
            company={branding?.displayName || domain?.name}
          />
        )}
      </LoginScreen>
    );
  }

  return (
    <Workspace
      token={session.accessToken}
      user={me?.user ?? session.user}
      modules={me?.modules ?? session.modules ?? []}
      capabilities={me?.capabilities ?? session.capabilities}
      tenant={me?.tenant ?? session.tenant}
      branding={branding}
      locale={locale}
      onLocaleChange={changeLocale}
      onLogout={logout}
    />
  );
}
