export type Branding = {
  displayName: string;
  tagline: string;
  logoMark: string;
  logoUrl: string | null;
  primaryColor: string;
  accentColor: string;
};

export type DomainContext = {
  ok: boolean;
  hostname: string | null;
  slug?: string;
  name?: string;
  branding?: Branding | null;
};

export type SessionUser = {
  email: string;
  name: string;
  profile?: string;
  profiles?: string[];
  preferredLanguage?: string;
};

export function sessionProfiles(user: SessionUser): string[] {
  if (user.profiles?.length) return user.profiles;
  return user.profile ? [user.profile] : [];
}

export type FlightsAccess = 'none' | 'log' | 'full';

export type SessionCapabilities = {
  aircraftWrite: boolean;
  flights: FlightsAccess;
  rosterPublish: boolean;
  smsFile: boolean;
  trainingWrite: boolean;
  settingsAdmin: boolean;
};

const AIRCRAFT_WRITE = new Set(['admin', 'jefe_mantenimiento', 'tecnico']);
const FLIGHTS_FULL = new Set([
  'admin',
  'jefe_operaciones',
  'jefe_pilotos',
  'jefe_despacho',
  'piloto',
  'piloto_al_mando',
  'primer_oficial',
  'despachador',
]);
const FLIGHTS_LOG = new Set(['jefe_mantenimiento', 'tecnico']);
const ROSTER_PUBLISH = new Set([
  'admin',
  'jefe_operaciones',
  'jefe_pilotos',
  'jefe_cabina',
  'jefe_mantenimiento',
  'jefe_despacho',
]);

export function capabilitiesOf(user: SessionUser, incoming?: SessionCapabilities): SessionCapabilities {
  if (incoming) return incoming;
  const roles = sessionProfiles(user);
  return {
    aircraftWrite: roles.some((code) => AIRCRAFT_WRITE.has(code)),
    flights: roles.some((code) => FLIGHTS_FULL.has(code))
      ? 'full'
      : roles.some((code) => FLIGHTS_LOG.has(code))
        ? 'log'
        : 'none',
    rosterPublish: roles.some((code) => ROSTER_PUBLISH.has(code)),
    smsFile: roles.includes('admin') || roles.includes('jefe_sms'),
    trainingWrite:
      roles.includes('admin') || roles.includes('jefe_instruccion') || roles.includes('coordinador_formacion'),
    settingsAdmin: roles.includes('admin'),
  };
}

export type Session = {
  accessToken: string;
  user: SessionUser;
  modules?: string[];
  capabilities?: SessionCapabilities;
  tenant: { slug: string; name: string; database?: string };
  branding: Branding | null;
};

export const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:3100';
const API = API_BASE;
const SESSION_KEY = 'havectrl.session';
const LOCALE_KEY = 'havectrl.locale';
const THEME_KEY = 'havectrl.theme';

export type Theme = 'light' | 'dark';

export function isTheme(value: string | null | undefined): value is Theme {
  return value === 'light' || value === 'dark';
}

export function loadStoredTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_KEY) ?? sessionStorage.getItem(THEME_KEY);
    return isTheme(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveStoredTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Private mode or blocked storage.
  }
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

export function resolveTheme(): Theme {
  const stored = loadStoredTheme();
  if (stored) return stored;
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function loadSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
}

export function saveSession(session: Session) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

export function loadStoredLocale(): string | null {
  try {
    return sessionStorage.getItem(LOCALE_KEY);
  } catch {
    return null;
  }
}

export function saveStoredLocale(locale: string) {
  sessionStorage.setItem(LOCALE_KEY, locale);
}

export function loadDomainConfig() {
  return api<DomainContext>('/common/domain/config');
}

export async function fetchStoredFileBlob(fileId: string, token: string): Promise<{ blob: Blob; url: string; mime: string }> {
  const res = await fetch(`${API}/files/${fileId}/download`, {
    headers: { Authorization: `Bearer ${token}` },
    mode: 'cors',
  });
  if (!res.ok) {
    const text = await res.text();
    try {
      const parsed = JSON.parse(text) as { message?: string | string[] };
      const msg = Array.isArray(parsed.message) ? parsed.message.join(' ') : parsed.message;
      throw new Error(msg || text || res.statusText);
    } catch (err) {
      if (err instanceof Error && err.message && err.message !== text) throw err;
      throw new Error(text || res.statusText);
    }
  }
  const blob = await res.blob();
  const mime = blob.type || res.headers.get('content-type') || 'application/octet-stream';
  return { blob, url: URL.createObjectURL(blob), mime };
}

export async function downloadAuthorized(path: string, token: string, filename: string) {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    mode: 'cors',
  });
  if (!res.ok) throw new Error(await res.text());
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export async function uploadFile<T>(path: string, token: string, form: FormData): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
    mode: 'cors',
  });
  if (!res.ok) {
    const text = await res.text();
    try {
      const parsed = JSON.parse(text) as { message?: string | string[] };
      const msg = Array.isArray(parsed.message) ? parsed.message.join(' ') : parsed.message;
      throw new Error(msg || text);
    } catch (err) {
      if (err instanceof Error && err.message && err.message !== text) throw err;
      throw new Error(text || res.statusText);
    }
  }
  return res.json() as Promise<T>;
}

export async function api<T>(path: string, token?: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const hasBody = init?.body != null && init.body !== '';
  if (hasBody && headers['Content-Type'] == null && headers['content-type'] == null) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${API}${path}`, { ...init, headers, mode: 'cors' });
  if (!res.ok) {
    const text = await res.text();
    try {
      const parsed = JSON.parse(text) as { message?: string | string[] };
      const msg = Array.isArray(parsed.message) ? parsed.message.join(' ') : parsed.message;
      throw new Error(msg || text);
    } catch (err) {
      if (err instanceof Error && err.message && err.message !== text) throw err;
      throw new Error(text || res.statusText);
    }
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export type PageResult<T = Record<string, unknown>> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
};

export const LIST_PAGE_SIZE = 20;
export const LOOKUP_PAGE_SIZE = 100;

export function pageQuery(page = 1, q = '', pageSize = LIST_PAGE_SIZE, extra: Record<string, string> = {}) {
  const qs = new URLSearchParams();
  qs.set('page', String(page));
  qs.set('pageSize', String(pageSize));
  if (q.trim()) qs.set('q', q.trim());
  for (const [key, value] of Object.entries(extra)) {
    if (value) qs.set(key, value);
  }
  return `?${qs.toString()}`;
}

export async function apiPage<T = Record<string, unknown>>(
  path: string,
  token: string,
  page = 1,
  q = '',
  pageSize = LIST_PAGE_SIZE,
  extra: Record<string, string> = {},
) {
  const query = pageQuery(page, q, pageSize, extra).replace(/^\?/, '');
  const join = path.includes('?') ? '&' : '?';
  return api<PageResult<T>>(`${path}${join}${query}`, token);
}

export async function apiItems<T = Record<string, unknown>>(path: string, token: string, pageSize = LOOKUP_PAGE_SIZE) {
  const data = await apiPage<T>(path, token, 1, '', pageSize);
  return Array.isArray(data?.items) ? data.items : [];
}

export function emptyPage<T = Record<string, unknown>>(pageSize = LIST_PAGE_SIZE): PageResult<T> {
  return { items: [], page: 1, pageSize, total: 0 };
}
