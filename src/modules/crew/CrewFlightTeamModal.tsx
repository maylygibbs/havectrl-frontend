import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Locale, t } from '../../i18n/catalog';
import { Autocomplete } from '../../ui/Autocomplete';
import { Modal } from '../../ui/Modal';
import { instantFromParts, operationalDayKey, type AssignmentZone } from './crew-schedule-roster';
import { FLIGHT_DUTIES, type DutyOverlap, type FlightTeamBody } from './crew-duty';

const CLOCK_HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));
const CLOCK_MINUTES = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0'));

type Person = { id: string; full_name: string };
type Flight = { code: string; origin: string; destination: string; registration: string };
type Member = { key: string; workerId: string; role: string };

type Props = {
  locale: Locale;
  open: boolean;
  people: Person[];
  flights: Flight[];
  onClose: () => void;
  onPreview: (body: FlightTeamBody) => Promise<DutyOverlap[]>;
  onSave: (body: FlightTeamBody, acknowledgeConflicts: boolean) => Promise<boolean>;
};

function ClockSelect({
  id,
  value,
  onChange,
  hourLabel,
  minuteLabel,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  hourLabel: string;
  minuteLabel: string;
}) {
  const [hour, minute] = (value || '08:00').split(':');
  return (
    <div className="crew-clock">
      <select id={id} aria-label={hourLabel} value={hour} onChange={(event) => onChange(`${event.target.value}:${minute}`)}>
        {CLOCK_HOURS.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
      <span aria-hidden="true">:</span>
      <select aria-label={minuteLabel} value={minute} onChange={(event) => onChange(`${hour}:${event.target.value}`)}>
        {CLOCK_MINUTES.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    </div>
  );
}

function whenLabel(iso: string, locale: Locale) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(locale === 'es' ? 'es-VE' : 'en-GB', {
    timeZone: 'America/Caracas',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
}

export function CrewFlightTeamModal({ locale, open, people, flights, onClose, onPreview, onSave }: Props) {
  const copy = t(locale);
  const [flightCode, setFlightCode] = useState('');
  const [zone, setZone] = useState<AssignmentZone>('America/Caracas');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('08:00');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('10:00');
  const [members, setMembers] = useState<Member[]>([]);
  const [overlaps, setOverlaps] = useState<DutyOverlap[] | null>(null);
  const [fingerprint, setFingerprint] = useState('');
  const [acknowledge, setAcknowledge] = useState(false);
  const [localError, setLocalError] = useState('');
  const [busy, setBusy] = useState(false);
  const today = operationalDayKey();

  useEffect(() => {
    if (open) return;
    setFlightCode('');
    setZone('America/Caracas');
    setStartDate('');
    setStartTime('08:00');
    setEndDate('');
    setEndTime('10:00');
    setMembers([]);
    setOverlaps(null);
    setFingerprint('');
    setAcknowledge(false);
    setLocalError('');
  }, [open]);

  const roleLabel: Record<(typeof FLIGHT_DUTIES)[number], string> = {
    pic: copy.crew.rolePic,
    fo: copy.crew.roleFo,
    instructor: copy.crew.roleInstructor,
    cabin: copy.crew.roleCabin,
    technician: copy.crew.roleTechnician,
  };

  const currentKey = useMemo(() => {
    const startsAt = instantFromParts(startDate, startTime, zone);
    const endsAt = instantFromParts(endDate, endTime, zone);
    return JSON.stringify({
      flightCode,
      startsAt,
      endsAt,
      members: members.map((member) => ({ workerId: member.workerId, role: member.role })),
    });
  }, [endDate, endTime, flightCode, members, startDate, startTime, zone]);

  function resetPreview() {
    setOverlaps(null);
    setFingerprint('');
    setAcknowledge(false);
  }

  function close() {
    setFlightCode('');
    setZone('America/Caracas');
    setStartDate('');
    setStartTime('08:00');
    setEndDate('');
    setEndTime('10:00');
    setMembers([]);
    setLocalError('');
    resetPreview();
    onClose();
  }

  function bodyOrError(): FlightTeamBody | null {
    const startsAt = instantFromParts(startDate, startTime, zone);
    const endsAt = instantFromParts(endDate, endTime, zone);
    if (!flightCode || !startsAt || !endsAt || Date.parse(endsAt) <= Date.parse(startsAt)) {
      setLocalError(copy.crew.assignmentEndAfterStart);
      return null;
    }
    if (startDate < today) {
      setLocalError(copy.crew.pastDayLocked);
      return null;
    }
    if (members.some((member) => !member.workerId || !member.role)) {
      setLocalError(copy.crew.assignmentNeedWorker);
      return null;
    }
    const chosen = members;
    if (chosen.length < 1 || chosen.length > 30) {
      setLocalError(copy.crew.crewLimit);
      return null;
    }
    if (new Set(chosen.map((member) => member.workerId)).size !== chosen.length) {
      setLocalError(copy.crew.crewOnce);
      return null;
    }
    for (const role of ['pic', 'fo', 'instructor']) {
      if (chosen.filter((member) => member.role === role).length > 1) {
        setLocalError(copy.crew.oneDuty);
        return null;
      }
    }
    const flight = flights.find((item) => item.code === flightCode);
    setLocalError('');
    return {
      flightCode,
      startsAt,
      endsAt,
      route: flight ? `${flight.origin} ${flight.destination}` : '',
      members: chosen.map((member) => ({ workerId: member.workerId, role: member.role })),
    };
  }

  async function review(event: FormEvent) {
    event.preventDefault();
    const body = bodyOrError();
    if (!body) return;
    setBusy(true);
    try {
      const found = await onPreview(body);
      setOverlaps(found);
      setFingerprint(currentKey);
      setAcknowledge(false);
    } catch {
      setOverlaps(null);
      setFingerprint('');
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const body = bodyOrError();
    if (!body || fingerprint !== currentKey || overlaps === null) return;
    if (overlaps.length > 0 && !acknowledge) return;
    setBusy(true);
    try {
      const ok = await onSave(body, overlaps.length > 0);
      if (ok) close();
    } finally {
      setBusy(false);
    }
  }

  const previewReady = overlaps !== null && fingerprint === currentKey;

  return (
    <Modal open={open} title={copy.crew.flightTeam} closeLabel={copy.cancel} onClose={close}>
      <form className="stack" onSubmit={save}>
        <p className="hint">{copy.crew.flightTeamHint}</p>
        <label htmlFor="team-flight">{copy.crew.flightCode}</label>
        <Autocomplete
          id="team-flight"
          options={flights.map((flight) => ({
            value: flight.code,
            label: `${flight.code} · ${flight.origin}–${flight.destination} · ${flight.registration}`,
          }))}
          values={flightCode ? [flightCode] : []}
          placeholder={copy.crew.searchFlight}
          emptyLabel={copy.empty}
          onChange={(values) => {
            setFlightCode(values[0] ?? '');
            resetPreview();
          }}
        />
        <label htmlFor="team-zone">{copy.crew.assignmentZone}</label>
        <select
          id="team-zone"
          value={zone}
          onChange={(event) => {
            setZone(event.target.value === 'UTC' ? 'UTC' : 'America/Caracas');
            resetPreview();
          }}
        >
          <option value="America/Caracas">America/Caracas</option>
          <option value="UTC">UTC</option>
        </select>
        <label htmlFor="team-start-date">{copy.crew.startsAt}</label>
        <div className="crew-when">
          <input
            id="team-start-date"
            type="date"
            required
            min={today}
            value={startDate}
            onChange={(event) => {
              setStartDate(event.target.value);
              resetPreview();
            }}
          />
          <ClockSelect
            id="team-start-time"
            value={startTime}
            hourLabel={copy.crew.assignmentHour}
            minuteLabel={copy.crew.assignmentMinute}
            onChange={(value) => {
              setStartTime(value);
              resetPreview();
            }}
          />
        </div>
        <label htmlFor="team-end-date">{copy.crew.endsAt}</label>
        <div className="crew-when">
          <input
            id="team-end-date"
            type="date"
            required
            min={startDate || today}
            value={endDate}
            onChange={(event) => {
              setEndDate(event.target.value);
              resetPreview();
            }}
          />
          <ClockSelect
            id="team-end-time"
            value={endTime}
            hourLabel={copy.crew.assignmentHour}
            minuteLabel={copy.crew.assignmentMinute}
            onChange={(value) => {
              setEndTime(value);
              resetPreview();
            }}
          />
        </div>
        <div className="crew-team-members">
          {members.map((member) => (
            <div className="crew-team-row" key={member.key}>
              <Autocomplete
                options={people.map((person) => ({ value: person.id, label: person.full_name }))}
                values={member.workerId ? [member.workerId] : []}
                placeholder={copy.crew.searchCrew}
                emptyLabel={copy.empty}
                onChange={(values) => {
                  setMembers((rows) => rows.map((row) => (row.key === member.key ? { ...row, workerId: values[0] ?? '' } : row)));
                  resetPreview();
                }}
              />
              <select
                aria-label={copy.crew.dutyRole}
                value={member.role}
                onChange={(event) => {
                  setMembers((rows) => rows.map((row) => (row.key === member.key ? { ...row, role: event.target.value } : row)));
                  resetPreview();
                }}
              >
                <option value="">{copy.crew.dutyRole}</option>
                {FLIGHT_DUTIES.map((role) => (
                  <option key={role} value={role}>
                    {roleLabel[role]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="ghost btn-compact"
                onClick={() => {
                  setMembers((rows) => rows.filter((row) => row.key !== member.key));
                  resetPreview();
                }}
              >
                {copy.crew.removeMember}
              </button>
            </div>
          ))}
          <button
            type="button"
            className="ghost btn-compact"
            disabled={members.length >= 30}
            onClick={() => {
              setMembers((rows) => [...rows, { key: crypto.randomUUID(), workerId: '', role: '' }]);
              resetPreview();
            }}
          >
            {copy.crew.addCrewMember}
          </button>
        </div>
        {localError ? <p className="status">{localError}</p> : null}
        {previewReady && overlaps ? (
          overlaps.length === 0 ? (
            <p className="status">{copy.crew.noOverlaps}</p>
          ) : (
            <>
              <ul className="crew-overlap-list">
                {overlaps.map((row, index) => (
                  <li key={`${row.workerId}-${row.startsAt}-${index}`}>
                    {row.fullName || row.workerId} · {copy.crew.overlapWith} {row.activity}
                    {row.flightCode ? ` ${row.flightCode}` : ''} · {whenLabel(row.startsAt, locale)} – {whenLabel(row.endsAt, locale)}
                  </li>
                ))}
              </ul>
              <label className="crew-ack">
                <input type="checkbox" checked={acknowledge} onChange={(event) => setAcknowledge(event.target.checked)} />
                {copy.crew.confirmOverlaps}
              </label>
            </>
          )
        ) : null}
        <div className="actions">
          <button type="button" className="ghost" disabled={busy} onClick={close}>
            {copy.cancel}
          </button>
          <button type="button" className="ghost" disabled={busy} onClick={(event) => void review(event)}>
            {copy.crew.reviewOverlaps}
          </button>
          <button type="submit" disabled={busy || !previewReady || (Boolean(overlaps?.length) && !acknowledge)}>
            {copy.crew.saveFlightTeam}
          </button>
        </div>
      </form>
    </Modal>
  );
}
