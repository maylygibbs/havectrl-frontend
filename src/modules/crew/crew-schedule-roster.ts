export type ScheduleCellKind = 'available' | 'flight' | 'training' | 'off';

export type AssignmentZone = 'UTC' | 'America/Caracas';
export type AssignmentScheduleStatus = 'draft' | 'cancelled';

export type RosterAssignment = {
  id: string;
  worker_id: string;
  full_name?: string;
  employee_code?: string;
  position?: string;
  activity: string;
  starts_at: string;
  ends_at: string;
  notes: string;
  title?: string | null;
  zone?: string | null;
  location?: string | null;
  reference?: string | null;
  duty_function?: string | null;
  schedule_status?: string | null;
  change_reason?: string | null;
  flight_code?: string | null;
  origin?: string | null;
  destination?: string | null;
  aircraft_registration?: string | null;
  publication_status?: string | null;
};

export type DayColumn = {
  key: string;
  day: number;
  weekday: string;
  isToday: boolean;
  isPast: boolean;
};

export const CREW_OPS_TZ = 'America/Caracas';
export const ASSIGNMENT_ZONES: AssignmentZone[] = ['America/Caracas', 'UTC'];

export function isAssignmentZone(value: string | null | undefined): value is AssignmentZone {
  return value === 'UTC' || value === 'America/Caracas';
}

export function instantFromParts(date: string, time: string, zone: AssignmentZone): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return '';
  return `${date}T${time}:00${zone === 'UTC' ? 'Z' : '-04:00'}`;
}

export function partsFromInstant(
  iso: string,
  zone: AssignmentZone = 'America/Caracas',
): { date: string; time: string } {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { date: '', time: '' };
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '';
  const hour = pick('hour') === '24' ? '00' : pick('hour');
  return { date: `${pick('year')}-${pick('month')}-${pick('day')}`, time: `${hour}:${pick('minute')}` };
}

export function assignmentWhenOnDay(dayKey: string): {
  zone: AssignmentZone;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
} {
  return {
    zone: 'America/Caracas',
    startDate: dayKey,
    startTime: '08:00',
    endDate: dayKey,
    endTime: '10:00',
  };
}

export function bumpAssignmentEnd(input: {
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  zone: AssignmentZone;
}): { endDate: string; endTime: string } {
  const start = instantFromParts(input.startDate, input.startTime, input.zone);
  const end = instantFromParts(input.endDate, input.endTime, input.zone);
  if (!start || !end) return { endDate: input.endDate, endTime: input.endTime };
  if (Date.parse(end) > Date.parse(start)) return { endDate: input.endDate, endTime: input.endTime };
  const parts = partsFromInstant(new Date(Date.parse(start) + 2 * 3600_000).toISOString(), input.zone);
  return { endDate: parts.date, endTime: parts.time };
}

export function operationalDayKey(at = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CREW_OPS_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(at);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  return year && month && day ? `${year}-${month}-${day}` : '';
}

function dayFlags(key: string, at: Date): Pick<DayColumn, 'isToday' | 'isPast'> {
  const today = operationalDayKey(at);
  return { isToday: key === today, isPast: Boolean(today) && key < today };
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export type ActivityFilterKey =
  | 'flight'
  | 'work'
  | 'standby'
  | 'training'
  | 'rest'
  | 'dayOff'
  | 'absence'
  | 'unavailable'
  | 'vacation'
  | 'positioning';

export function activityFilterKey(activity: string): ActivityFilterKey {
  const value = activity.trim().toLowerCase();
  if (value.includes('flight') || value.includes('duty')) return 'flight';
  if (value.includes('standby') || value.includes('guardia')) return 'standby';
  if (value.includes('train') || value.includes('formaci')) return 'training';
  if (value.includes('work') || value.includes('trabajo')) return 'work';
  if (value.includes('day off') || value.includes('libre')) return 'dayOff';
  if (value.includes('absence') || value.includes('ausenc')) return 'absence';
  if (value.includes('vacat')) return 'vacation';
  if (value.includes('position') || value.includes('posicion')) return 'positioning';
  if (value.includes('unavail') || value.includes('indisp')) return 'unavailable';
  if (value.includes('rest') || value.includes('descanso')) return 'rest';
  return 'flight';
}

export function cellKind(activity: string): ScheduleCellKind {
  const key = activityFilterKey(activity);
  if (key === 'flight') return 'flight';
  if (key === 'training' || key === 'work') return 'training';
  if (key === 'rest' || key === 'dayOff' || key === 'absence' || key === 'unavailable' || key === 'standby' || key === 'vacation') return 'off';
  if (key === 'positioning') return 'training';
  return 'available';
}

/** Keeps the local clock time and moves the start onto `dayKey` (YYYY-MM-DD). */
export function shiftAssignmentToDay(startsAt: string, endsAt: string, dayKey: string) {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const [year, month, day] = dayKey.split('-').map(Number);
  if (!year || !month || !day || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const nextStart = new Date(start);
  nextStart.setFullYear(year, month - 1, day);
  const nextEnd = new Date(nextStart.getTime() + (end.getTime() - start.getTime()));
  return { startsAt: nextStart.toISOString(), endsAt: nextEnd.toISOString() };
}

/** Calendar day in the browser timezone (matches datetime-local and column headers). */
export function dayKeyLocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function calendarDayKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function monthColumns(year: number, monthIndex: number, today = new Date()): DayColumn[] {
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const cols: DayColumn[] = [];
  for (let day = 1; day <= days; day += 1) {
    const d = new Date(year, monthIndex, day);
    const key = calendarDayKey(year, monthIndex, day);
    cols.push({
      key,
      day,
      weekday: DOW[d.getDay()] ?? '',
      ...dayFlags(key, today),
    });
  }
  return cols;
}

export function weekColumns(anchor: Date, today = new Date()): DayColumn[] {
  const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  const dow = start.getDay();
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  start.setDate(start.getDate() + mondayOffset);
  const cols: DayColumn[] = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = calendarDayKey(d.getFullYear(), d.getMonth(), d.getDate());
    cols.push({
      key,
      day: d.getDate(),
      weekday: DOW[d.getDay()] ?? '',
      ...dayFlags(key, today),
    });
  }
  return cols;
}

export function dayColumns(anchor: Date, today = new Date()): DayColumn[] {
  const d = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  const key = calendarDayKey(d.getFullYear(), d.getMonth(), d.getDate());
  return [
    {
      key,
      day: d.getDate(),
      weekday: DOW[d.getDay()] ?? '',
      ...dayFlags(key, today),
    },
  ];
}

export function assignmentForCell(
  assignments: RosterAssignment[],
  workerId: string,
  dayKey: string,
): RosterAssignment | null {
  for (const row of assignments) {
    if (String(row.worker_id) !== workerId) continue;
    if (dayKeyLocal(String(row.starts_at)) === dayKey) return row;
  }
  return null;
}

export function flightGroupKey(row: RosterAssignment): string {
  const code = String(row.flight_code ?? '').trim();
  if (code) {
    return `${dayKeyLocal(row.starts_at)}|${code}|${String(row.origin ?? '')}|${String(row.destination ?? '')}`;
  }
  return `${dayKeyLocal(row.starts_at)}|${String(row.notes ?? '').trim()}|${String(row.activity ?? '').trim()}`;
}

export function flightCodeFromNotes(notes: string): string {
  const m = notes.match(/\bHV\d+\b/i);
  return m ? m[0].toUpperCase() : notes.split(/\s+/)[0]?.slice(0, 12) || '—';
}

export function routeFromAssignment(row: RosterAssignment): { origin: string; destination: string } {
  const o = String(row.origin ?? '').trim();
  const d = String(row.destination ?? '').trim();
  if (o && d) return { origin: o, destination: d };
  return routeFromNotes(String(row.notes ?? ''));
}

export function routeFromNotes(notes: string): { origin: string; destination: string } {
  const codes = notes.match(/\b[A-Z]{4}\b/g);
  if (codes && codes.length >= 2) {
    return { origin: codes[0], destination: codes[1] };
  }
  if (codes?.length === 1) {
    return { origin: codes[0], destination: '—' };
  }
  return { origin: '—', destination: '—' };
}

export function cellLabels(
  kind: ScheduleCellKind,
  row: RosterAssignment | null,
  shorts: Record<string, string> = {},
): { line1: string; line2: string } {
  if (!row || kind === 'available') return { line1: '—', line2: '' };
  const key = activityFilterKey(row.activity);
  if (key !== 'flight') return { line1: shorts[key] ?? '—', line2: '' };
  const code = String(row.flight_code ?? '').trim();
  const route = routeFromAssignment(row);
  if (route.origin !== '—') {
    return { line1: route.origin, line2: route.destination };
  }
  const notes = String(row.notes ?? '');
  if (code) return { line1: code, line2: notes.split('/')[1]?.trim() ?? '' };
  return { line1: flightCodeFromNotes(notes), line2: notes.split('/')[1]?.trim() ?? '' };
}

export function formatTimeLt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });
}
