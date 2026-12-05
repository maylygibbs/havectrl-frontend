export const MEETING_PROVIDERS = ['unconfigured', 'teams', 'zoom', 'meet'] as const;
export const CALL_TYPES = ['audio', 'video'] as const;
export const CALL_RESULTS = ['not_connected', 'cancelled', 'reported'] as const;

export function emptyMeetingForm() {
  return {
    title: '',
    startsAt: '',
    endsAt: '',
    timeZone: 'UTC',
    agenda: '',
    description: '',
    status: 'draft',
    provider: 'unconfigured',
    locationUrl: '',
    participants: [] as string[],
  };
}

export function emptyMinutesForm() {
  return {
    meetingId: '',
    title: '',
    attendees: [] as string[],
    absent: '',
    topics: '',
    agreements: '',
    actions: '',
    meaning: 'read_acknowledgment',
    replacesId: '',
  };
}

export function emptyCallNoteForm() {
  return {
    title: '',
    participants: [] as string[],
    callType: 'audio',
    result: 'not_connected',
    contextRef: '',
    notes: '',
  };
}

export function toLocalInput(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function toIso(local: string) {
  const date = new Date(local);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString();
}

export function utcWeekStart(offsetWeeks: number, from = new Date()) {
  const day = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  const weekday = day.getUTCDay();
  const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
  day.setUTCDate(day.getUTCDate() + mondayOffset + offsetWeeks * 7);
  return day;
}

export function utcWeekDays(offsetWeeks: number) {
  const start = utcWeekStart(offsetWeeks);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start);
    day.setUTCDate(start.getUTCDate() + index);
    return day;
  });
}

export function meetingToForm(row: Record<string, unknown>) {
  return {
    ...emptyMeetingForm(),
    title: String(row.title ?? ''),
    startsAt: toLocalInput(String(row.starts_at ?? '')),
    endsAt: toLocalInput(String(row.ends_at ?? '')),
    timeZone: String(row.time_zone ?? 'UTC'),
    agenda: String(row.agenda ?? ''),
    description: String(row.description ?? ''),
    status: String(row.status ?? 'draft'),
    provider: String(row.provider ?? 'unconfigured'),
    locationUrl: String(row.location_url ?? ''),
    participants: Array.isArray(row.participants) ? row.participants.map((item) => String(item)) : [],
  };
}

export function minutesToForm(row: Record<string, unknown>) {
  return {
    ...emptyMinutesForm(),
    meetingId: String(row.meeting_id ?? ''),
    title: String(row.title ?? ''),
    attendees: Array.isArray(row.attendees) ? row.attendees.map((item) => String(item)) : [],
    absent: String(row.absent ?? ''),
    topics: String(row.topics ?? ''),
    agreements: String(row.agreements ?? ''),
    actions: String(row.actions ?? ''),
    meaning: String(row.meaning ?? 'read_acknowledgment'),
    replacesId: String(row.replaces_id ?? ''),
  };
}

export function nextMeetingTransitions(status: string) {
  if (status === 'draft') return ['scheduled', 'cancelled'];
  if (status === 'scheduled') return ['cancelled', 'ended'];
  return [];
}

export function nextMinutesTransitions(status: string) {
  if (status === 'draft') return ['under_review'];
  if (status === 'under_review') return ['draft', 'pending_acknowledgments'];
  if (status === 'pending_acknowledgments') return ['superseded'];
  return [];
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
