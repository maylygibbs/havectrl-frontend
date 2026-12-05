export function crewInitials(fullName: string) {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function licenseAlert(expires: unknown, horizonDays = 60): 'ok' | 'warn' | 'expired' | null {
  if (expires == null || expires === '') return null;
  const day = String(expires).slice(0, 10);
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  if (day < todayKey) return 'expired';
  const exp = Date.parse(`${day}T00:00:00Z`);
  const now = Date.parse(`${todayKey}T00:00:00Z`);
  if (Number.isNaN(exp) || Number.isNaN(now)) return null;
  if ((exp - now) / 86400000 <= horizonDays) return 'warn';
  return 'ok';
}

export function uniqueValues(rows: Record<string, unknown>[], key: string) {
  const set = new Set<string>();
  for (const row of rows) {
    const v = String(row[key] ?? '').trim();
    if (v) set.add(v);
  }
  return [...set].sort();
}

export const CREW_DOCUMENT_CATEGORIES = [
  'identity',
  'travel',
  'license',
  'instructor',
  'language',
  'medical',
  'training',
  'uniform',
  'other',
] as const;

export type CrewDocumentCategory = (typeof CREW_DOCUMENT_CATEGORIES)[number];

export type CrewEndorsementDraft = {
  id?: string;
  model: string;
  dutyRole: string;
};

export function parseCrewEndorsements(raw: unknown): CrewEndorsementDraft[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, index) => {
    const row = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
    return {
      id: String(row.id ?? `row-${index + 1}`),
      model: String(row.model ?? '').toUpperCase(),
      dutyRole: String(row.dutyRole ?? row.duty_role ?? ''),
    };
  });
}

export function sortCrewDocuments(rows: Record<string, unknown>[]) {
  const rank = new Map(CREW_DOCUMENT_CATEGORIES.map((cat, index) => [cat, index]));
  return [...rows].sort((a, b) => {
    const left = rank.get(String(a.category) as CrewDocumentCategory) ?? 99;
    const right = rank.get(String(b.category) as CrewDocumentCategory) ?? 99;
    if (left !== right) return left - right;
    return String(a.title ?? '').localeCompare(String(b.title ?? ''));
  });
}

export function defaultCrewDocumentTitle(categoryLabel: string, number: string) {
  return [categoryLabel.trim(), number.trim()].filter(Boolean).join(' ');
}
