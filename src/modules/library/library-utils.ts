export const LIBRARY_CATEGORIES = ['icao', 'national', 'aip', 'operator', 'aircraft', 'forms', 'other'] as const;

export type LibraryStatus = 'draft' | 'under_review' | 'approved' | 'current' | 'superseded' | 'withdrawn';

export function emptyLibraryForm() {
  return {
    code: '',
    title: '',
    category: '',
    edition: '',
    amendment: '',
    language: 'es',
    reference: '',
    publisher: '',
    source: '',
    license: '',
    officialUrl: '',
    country: '',
    fleet: '',
    collection: '',
    audience: 'organization',
    allowDownload: false,
    allowPrint: false,
    editionVerified: false,
    effectiveOn: '',
    expiresOn: '',
    reviewOn: '',
    responsible: '',
    notes: '',
    reason: '',
  };
}

export function documentToForm(row: Record<string, unknown>) {
  return {
    ...emptyLibraryForm(),
    code: String(row.code ?? ''),
    title: String(row.title ?? ''),
    category: String(row.category ?? ''),
    edition: String(row.edition ?? ''),
    amendment: String(row.amendment ?? ''),
    language: String(row.language ?? 'es'),
    reference: String(row.reference ?? ''),
    publisher: String(row.publisher ?? ''),
    source: String(row.source ?? ''),
    license: String(row.license ?? ''),
    officialUrl: String(row.official_url ?? ''),
    country: String(row.country ?? ''),
    fleet: String(row.fleet ?? ''),
    collection: String(row.collection ?? ''),
    audience: String(row.audience ?? 'organization'),
    allowDownload: Boolean(row.allow_download),
    allowPrint: Boolean(row.allow_print),
    editionVerified: Boolean(row.edition_verified),
    effectiveOn: String(row.effective_on ?? '').slice(0, 10),
    expiresOn: String(row.expires_on ?? '').slice(0, 10),
    reviewOn: String(row.review_on ?? '').slice(0, 10),
    responsible: String(row.responsible ?? ''),
    notes: String(row.notes ?? ''),
  };
}

export function nextTransitions(status: string): string[] {
  if (status === 'draft') return ['under_review'];
  if (status === 'under_review') return ['draft', 'approved'];
  if (status === 'approved') return ['current', 'withdrawn'];
  if (status === 'current' || status === 'superseded') return ['withdrawn'];
  return [];
}
