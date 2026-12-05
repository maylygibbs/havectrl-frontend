export type DutyOverlap = {
  workerId: string;
  fullName: string;
  activity: string;
  startsAt: string;
  endsAt: string;
  flightCode: string | null;
};

export type StandbySlotPreview = {
  workerId: string;
  fullName: string;
  activity: string;
  startsAt: string;
  endsAt: string;
  place: string;
  overlaps: DutyOverlap[];
};

export type FlightTeamMember = { workerId: string; role: string };

export type FlightTeamBody = {
  flightCode: string;
  startsAt: string;
  endsAt: string;
  route: string;
  members: FlightTeamMember[];
};

export const FLIGHT_DUTIES = ['pic', 'fo', 'instructor', 'cabin', 'technician'] as const;

export function standbyShifts(peopleCount: number) {
  return [
    { activity: 'Standby', start: '08:00', end: '14:00' },
    { activity: 'Standby', start: '14:00', end: '19:00' },
  ].slice(0, Math.max(1, Math.min(2, peopleCount)));
}
