export type AircraftDocState = 'unknown' | 'valid' | 'expiring' | 'expired' | 'review' | 'draft' | 'pending' | 'rejected' | 'future';

export const AIRCRAFT_DOCUMENT_CATEGORIES = [
  'registration',
  'airworthiness',
  'radio',
  'noise',
  'insurance',
  'afm',
  'qrh',
  'mel',
  'weight_balance',
  'rvsm',
  'pbn',
  'mx_program',
  'elt',
  'emergency',
  'sim_qualification',
  'qtg',
  'software',
  'other',
];

export const EQUIPMENT_CATEGORIES = [
  'life_jackets',
  'life_rafts',
  'oxygen',
  'extinguishers',
  'kits',
  'elt',
  'engine',
  'propeller',
  'apu',
  'other',
];

export function expiryAlert(expires: unknown, horizonDays = 30): 'warn' | 'expired' | null {
  if (expires == null || expires === '') return null;
  const day = String(expires).slice(0, 10);
  const today = localDay();
  if (day < today) return 'expired';
  const exp = Date.parse(`${day}T00:00:00Z`);
  const now = Date.parse(`${today}T00:00:00Z`);
  if (Number.isNaN(exp) || Number.isNaN(now)) return null;
  if ((exp - now) / 86400000 <= horizonDays) return 'warn';
  return null;
}

export function uniqueAircraftValues(rows: Record<string, unknown>[], key: string) {
  const set = new Set<string>();
  for (const row of rows) {
    const value = String(row[key] ?? '').trim();
    if (value) set.add(value);
  }
  return [...set].sort();
}

export function aircraftDocumentState(
  row: { review?: unknown; effective_on?: unknown; expiry_date?: unknown; no_expiry_reason?: unknown; validity?: unknown },
  horizonDays = 30,
): AircraftDocState {
  const review = String(row.review ?? 'draft');
  if (review === 'draft') return 'draft';
  if (review === 'rejected') return 'rejected';
  if (review !== 'accepted') return 'pending';
  const today = localDay();
  const effective = row.effective_on ? String(row.effective_on).slice(0, 10) : '';
  if (effective && effective > today) return 'future';
  const expires = row.expiry_date ? String(row.expiry_date).slice(0, 10) : '';
  if (!expires) return row.no_expiry_reason ? 'valid' : 'unknown';
  if (expires < today) return 'expired';
  const exp = Date.parse(`${expires}T00:00:00Z`);
  const now = Date.parse(`${today}T00:00:00Z`);
  if (Number.isNaN(exp) || Number.isNaN(now)) return 'unknown';
  if ((exp - now) / 86400000 <= horizonDays) return 'expiring';
  return 'valid';
}

export function equipmentControlState(row: Record<string, unknown>, horizonDays = 30) {
  const condition = String(row.condition ?? 'unknown');
  if (condition !== 'serviceable') return condition;
  const dates = ['expires_on', 'inspection_on', 'service_on', 'test_on', 'replacement_on']
    .map((key) => (row[key] ? String(row[key]).slice(0, 10) : ''))
    .filter(Boolean)
    .sort();
  if (!dates.length) return 'no_calendar';
  const today = localDay();
  if (dates[0] < today) return 'overdue';
  const exp = Date.parse(`${dates[0]}T00:00:00Z`);
  const now = Date.parse(`${today}T00:00:00Z`);
  if (exp - now <= horizonDays * 86400000) return 'due_soon';
  return 'current';
}

export function calendarControls(rows: Record<string, unknown>[]) {
  const items: { row: Record<string, unknown>; key: string; date: string }[] = [];
  for (const row of rows) {
    for (const key of ['expires_on', 'inspection_on', 'service_on', 'test_on', 'replacement_on']) {
      const date = row[key] ? String(row[key]).slice(0, 10) : '';
      if (date) items.push({ row, key, date });
    }
  }
  return items.sort((a, b) => a.date.localeCompare(b.date));
}

export function emptyAircraftForm() {
  return {
    kind: 'aircraft',
    registration: '',
    model: '',
    serialNumber: '',
    serialPending: '',
    base: '',
    technicalStatus: 'unknown',
    recordStatus: 'draft',
    manufacturer: '',
    typeDesignator: '',
    displayName: '',
    country: '',
    owner: '',
    operator: '',
    relationship: 'own',
    year: '',
    seats: '',
    operations: false,
    training: false,
    technicalSource: '',
    restrictions: '',
    location: '',
    movement: 'unknown',
    configuration: '',
    deviceClass: '',
    qualification: '',
    software: '',
    approvalExpiry: '',
    effectiveOn: '',
    notes: '',
    airframeHours: '',
    airframeCycles: '',
    reason: '',
  };
}

function localDay() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}
