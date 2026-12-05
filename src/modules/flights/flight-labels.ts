import { Locale, t } from '../../i18n/catalog';

type Form = ReturnType<typeof t>['flightsForm'];
type FormText = { [K in keyof Form]: Form[K] extends string ? K : never }[keyof Form];

const OPERATIONS: Record<string, FormText> = {
  planned: 'opPlanned',
  assigned: 'opAssigned',
  ready: 'opReady',
  departed: 'opDeparted',
  arrived: 'opArrived',
  cancelled: 'opCancelled',
};

const DOCUMENTS: Record<string, FormText> = {
  draft: 'statusDraft',
  prepared: 'statusPrepared',
  presented: 'statusPresented',
  submitted: 'statusPresented',
  accepted: 'statusAccepted',
  cancelled: 'statusCancelled',
};

const LOGS: Record<string, FormText> = {
  pending: 'logPending',
  draft: 'statusDraft',
  confirmed: 'logConfirmed',
  reviewed: 'logReviewed',
};

function named(form: Form, table: Record<string, FormText>, value: unknown) {
  const raw = value == null ? '' : String(value);
  if (!raw) return '—';
  const key = table[raw];
  return key ? form[key] : raw;
}

export function operationalStatusLabel(locale: Locale, value: unknown) {
  return named(t(locale).flightsForm, OPERATIONS, value);
}

export function documentStatusLabel(locale: Locale, value: unknown) {
  return named(t(locale).flightsForm, DOCUMENTS, value);
}

export function logStatusLabel(locale: Locale, value: unknown) {
  return named(t(locale).flightsForm, LOGS, value);
}

export function flightColumnLabel(locale: Locale, column: string, value: unknown) {
  if (column === 'status') return operationalStatusLabel(locale, value);
  if (column === 'fpl_status' || column === 'presentation_status') return documentStatusLabel(locale, value);
  if (column === 'review_status') return logStatusLabel(locale, value);
  return null;
}
