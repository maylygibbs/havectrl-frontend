import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Locale, t } from '../../i18n/catalog';
import { Modal } from '../../ui/Modal';
import { TablePager } from '../../ui/TablePager';
import { TableSearchBar } from '../../ui/TableSearchBar';
import { usePagedResource } from '../../ui/usePagedResource';
import { cellText } from '../../ui/table';
import { CrewFlightDetailPanel } from './CrewFlightDetailPanel';
import {
  type ActivityFilterKey,
  activityFilterKey,
  assignmentForCell,
  cellKind,
  cellLabels,
  dayColumns,
  flightGroupKey,
  monthColumns,
  operationalDayKey,
  type RosterAssignment,
  weekColumns,
} from './crew-schedule-roster';
import { PersonAvatar } from '../../ui/PersonAvatar';
import type { StandbySlotPreview } from './crew-duty';

type WorkerRow = {
  id: string;
  full_name: string;
  position: string;
  status: string;
  photo_id?: string;
  can_publish: boolean;
  can_request_change: boolean;
};

const ACTIVITY_FILTERS: {
  key: ActivityFilterKey;
  label: 'activityFlight' | 'activityWork' | 'activityStandby' | 'activityDayOff' | 'activityRest' | 'activityTraining' | 'activityAbsence' | 'activityUnavailable' | 'activityVacation' | 'activityPositioning';
}[] = [
  { key: 'flight', label: 'activityFlight' },
  { key: 'work', label: 'activityWork' },
  { key: 'standby', label: 'activityStandby' },
  { key: 'dayOff', label: 'activityDayOff' },
  { key: 'rest', label: 'activityRest' },
  { key: 'training', label: 'activityTraining' },
  { key: 'absence', label: 'activityAbsence' },
  { key: 'vacation', label: 'activityVacation' },
  { key: 'positioning', label: 'activityPositioning' },
  { key: 'unavailable', label: 'activityUnavailable' },
];

type Props = {
  locale: Locale;
  token: string;
  reloadToken?: number;
  scheduleRows: Record<string, unknown>[];
  rosterPublish?: boolean;
  onCreateAt: (workerId: string, dayKey: string) => void;
  onEdit: (row: RosterAssignment) => void;
  onMove: (assignmentId: string, dayKey: string) => void;
  onDeleteAssignment: (id: string) => void;
  onPublishAssignment: (id: string) => Promise<'published' | 'already' | 'applied' | 'failed'>;
  onRequestChange: (id: string, reason: string) => void;
  onPreviewRotation: (from: string, to: string, place: string, people: string[]) => Promise<StandbySlotPreview[]>;
  onDraftRotation: (from: string, to: string, place: string, people: string[], acknowledgeConflicts: boolean) => Promise<void>;
  standbyOpen?: boolean;
  onStandbyClose?: () => void;
};

export function CrewSchedulePanel({
  locale,
  token,
  reloadToken = 0,
  scheduleRows,
  rosterPublish = false,
  onCreateAt,
  onEdit,
  onMove,
  onDeleteAssignment,
  onPublishAssignment,
  onRequestChange,
  onPreviewRotation,
  onDraftRotation,
  standbyOpen = false,
  onStandbyClose,
}: Props) {
  const [changeReason, setChangeReason] = useState('');
  const [publishNote, setPublishNote] = useState('');
  const [savingStandby, setSavingStandby] = useState(false);
  const [standbyFrom, setStandbyFrom] = useState('');
  const [standbyTo, setStandbyTo] = useState('');
  const [standbyPlace, setStandbyPlace] = useState('');
  const [standbyPreview, setStandbyPreview] = useState<StandbySlotPreview[] | null>(null);
  const [standbyAck, setStandbyAck] = useState(false);
  const copy = t(locale);
  const today = useMemo(() => new Date(), []);
  const [view, setView] = useState<'day' | 'week' | 'month'>('month');
  const [year, setYear] = useState(today.getFullYear());
  const [monthIndex, setMonthIndex] = useState(today.getMonth());
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [activityFilters, setActivityFilters] = useState<ActivityFilterKey[]>([]);
  const [selected, setSelected] = useState<RosterAssignment | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: string; workerId: string } | null>(null);
  const dragged = useRef(false);

  const assignments = useMemo(
    () =>
      scheduleRows.map(
        (row) =>
          ({
            id: String(row.id),
            worker_id: String(row.worker_id ?? ''),
            full_name: String(row.full_name ?? ''),
            employee_code: String(row.employee_code ?? ''),
            activity: String(row.activity ?? ''),
            starts_at: String(row.starts_at ?? ''),
            ends_at: String(row.ends_at ?? ''),
            notes: String(row.notes ?? ''),
            flight_code: row.flight_code as string | null | undefined,
            origin: row.origin as string | null | undefined,
            destination: row.destination as string | null | undefined,
            aircraft_registration: row.aircraft_registration as string | null | undefined,
            publication_status: String(row.publication_status ?? ''),
            position: String(row.position ?? ''),
          }) satisfies RosterAssignment,
      ),
    [scheduleRows],
  );

  useEffect(() => {
    setSelected((current) => {
      if (!current) return current;
      return assignments.find((row) => row.id === current.id) ?? current;
    });
  }, [assignments]);

  const assignmentStamp = useRef('');
  useEffect(() => {
    if (!selected) {
      assignmentStamp.current = '';
      return;
    }
    const stamp = `${selected.id}|${selected.activity}|${selected.starts_at}|${selected.ends_at}|${selected.publication_status}`;
    const previous = assignmentStamp.current;
    assignmentStamp.current = stamp;
    if (previous.startsWith(`${selected.id}|`) && previous !== stamp) {
      const live = selected.publication_status === 'published' || selected.publication_status === 'amended';
      const template = live ? copy.crew.assignmentPublishedAs : copy.crew.assignmentUpdated;
      setPublishNote(template.replace('{activity}', activityName(selected.activity, copy)));
      return;
    }
    if (!previous.startsWith(`${selected.id}|`)) setPublishNote('');
  }, [selected, copy]);

  const anchor = useMemo(() => {
    const now = new Date();
    if (year === now.getFullYear() && monthIndex === now.getMonth()) {
      return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }
    return new Date(year, monthIndex, 1);
  }, [year, monthIndex]);

  const columns = useMemo(() => {
    if (view === 'day') return dayColumns(anchor, today);
    if (view === 'week') return weekColumns(anchor, today);
    return monthColumns(year, monthIndex, today);
  }, [view, anchor, year, monthIndex, today]);

  const extraQuery = useMemo(
    () => ({ status: statusFilter === 'all' ? '' : statusFilter }),
    [statusFilter],
  );
  const list = usePagedResource('/crew', token, reloadToken, undefined, extraQuery);
  const workers = useMemo(
    () =>
      list.items.map((row) => ({
        id: String(row.id),
        full_name: String(row.full_name ?? '—'),
        position: String(row.position ?? '—'),
        status: String(row.status ?? 'active'),
        photo_id: String(row.photo_id ?? '') || '',
        can_publish: row.can_publish === true,
        can_request_change: row.can_request_change === true,
      })) satisfies WorkerRow[],
    [list.items],
  );
  const rosterOf = (workerId: string) => {
    const worker = workers.find((item) => item.id === workerId);
    return {
      canPublish: Boolean(worker?.can_publish),
      canRequestChange: Boolean(worker?.can_request_change),
    };
  };
  const selectedRoster = selected ? rosterOf(selected.worker_id) : { canPublish: false, canRequestChange: false };

  useEffect(() => {
    setSelected((current) => {
      if (!current) return null;
      return workers.some((worker) => worker.id === current.worker_id) ? current : null;
    });
  }, [workers]);

  const monthLabel = useMemo(() => {
    return new Date(year, monthIndex, 1).toLocaleDateString(locale === 'es' ? 'es-VE' : 'en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [year, monthIndex, locale]);

  useEffect(() => {
    const el = scrollRef.current?.querySelector('.crew-roster-day.is-today, .crew-roster-td.is-today');
    if (el) el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [year, monthIndex, view, scheduleRows.length]);

  const crewOnFlight = useMemo(() => {
    if (!selected || cellKind(selected.activity) !== 'flight') return selected ? [selected] : [];
    const key = flightGroupKey(selected);
    return assignments.filter((item) => flightGroupKey(item) === key && cellKind(item.activity) === 'flight');
  }, [selected, assignments]);

  function shiftMonth(delta: number) {
    const next = new Date(Date.UTC(year, monthIndex + delta, 1));
    setYear(next.getUTCFullYear());
    setMonthIndex(next.getUTCMonth());
  }

  function toggleActivity(key: ActivityFilterKey) {
    setActivityFilters((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
  }

  function shown(row: RosterAssignment | null) {
    if (!row) return null;
    if (activityFilters.length > 0 && !activityFilters.includes(activityFilterKey(row.activity))) return null;
    return row;
  }

  function clearStandbyPreview() {
    setStandbyPreview(null);
    setStandbyAck(false);
  }

  async function previewStandby() {
    if (!standbyFrom || !standbyTo || !standbyPlace.trim() || workers.length === 0) return;
    if (standbyFrom < operationalDayKey()) return;
    setSavingStandby(true);
    try {
      const slots = await onPreviewRotation(standbyFrom, standbyTo, standbyPlace.trim(), workers.map((worker) => worker.id));
      setStandbyPreview(slots);
      setStandbyAck(false);
    } catch {
      clearStandbyPreview();
    } finally {
      setSavingStandby(false);
    }
  }

  async function submitStandby(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onStandbyClose || workers.length === 0 || standbyPreview === null) return;
    const overlaps = standbyPreview.some((slot) => slot.overlaps.length > 0);
    if (overlaps && !standbyAck) return;
    if (standbyFrom < operationalDayKey()) return;
    setSavingStandby(true);
    try {
      await onDraftRotation(standbyFrom, standbyTo, standbyPlace.trim(), workers.map((worker) => worker.id), overlaps);
      clearStandbyPreview();
      setStandbyFrom('');
      setStandbyTo('');
      setStandbyPlace('');
      onStandbyClose();
    } catch {
      /* Workspace already surfaces the error. */
    } finally {
      setSavingStandby(false);
    }
  }

  return (
    <div className="crew-schedule-panel crew-schedule-v02">
      <p className="status crew-schedule-hint">{rosterPublish ? copy.crew.scheduleAssignHint : copy.crew.scheduleReadOnly}</p>

      <div className="crew-schedule-controls">
        <div className="crew-month-nav">
          <button type="button" className="ghost btn-compact crew-month-arrow" onClick={() => shiftMonth(-1)} aria-label={copy.crew.prevMonth}>
            ‹
          </button>
          <strong className="crew-month-label">{monthLabel}</strong>
          <button type="button" className="ghost btn-compact crew-month-arrow" onClick={() => shiftMonth(1)} aria-label={copy.crew.nextMonth}>
            ›
          </button>
        </div>

        <div className="crew-view-toggle" role="group" aria-label={copy.crew.scheduleView}>
          {(['day', 'week', 'month'] as const).map((mode) => (
            <button key={mode} type="button" className={view === mode ? 'crew-mode on' : 'crew-mode'} onClick={() => setView(mode)}>
              {mode === 'day' ? copy.crew.viewDay : mode === 'week' ? copy.crew.viewWeek : copy.crew.viewMonth}
            </button>
          ))}
        </div>

        <div className="crew-schedule-filters">
          <TableSearchBar locale={locale} value={list.q} onChange={list.setQ} id="schedule-person" />
        </div>
      </div>

      <div className="crew-filter-row">
        <span className="crew-filter-label" id="crew-people-filter">{copy.crew.filterPeople}</span>
        <div className="magic-filters" role="group" aria-labelledby="crew-people-filter">
        <button type="button" className={`magic-chip${statusFilter === 'all' ? ' is-on' : ''}`} onClick={() => setStatusFilter('all')}>
          {copy.crew.filterAll}
        </button>
        <button type="button" className={`magic-chip${statusFilter === 'active' ? ' is-on' : ''}`} onClick={() => setStatusFilter('active')}>
          {copy.crew.filterActive}
        </button>
        <button type="button" className={`magic-chip${statusFilter === 'inactive' ? ' is-on' : ''}`} onClick={() => setStatusFilter('inactive')}>
          {copy.crew.filterInactive}
        </button>
        </div>
      </div>
      <div className="crew-filter-row">
        <span className="crew-filter-label" id="crew-calendar-filter">{copy.crew.filterCalendar}</span>
        <div className="magic-filters crew-activity-filters" role="group" aria-labelledby="crew-calendar-filter">
        <button type="button" className={`magic-chip${activityFilters.length === 0 ? ' is-on' : ''}`} onClick={() => setActivityFilters([])}>
          {copy.crew.filterAll}
        </button>
        {ACTIVITY_FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`magic-chip${activityFilters.includes(item.key) ? ' is-on' : ''}`}
            onClick={() => toggleActivity(item.key)}
          >
            {copy.crew[item.label]}
          </button>
        ))}
        </div>
      </div>

      <div className="crew-roster-layout">
        <div className="crew-roster-main panel-light">
          <div className="crew-roster-scroll" ref={scrollRef}>
            <table className="crew-roster-table">
              <thead>
                <tr>
                  <th className="crew-roster-sticky-col">{copy.crew.rosterCrewColumn}</th>
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={`crew-roster-day${col.isToday ? ' is-today' : ''}${col.isPast ? ' is-past' : ''}`}
                    >
                      <span className="crew-roster-dow">{col.weekday}</span>
                      <span className="crew-roster-dom">{col.day}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {workers.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length + 1}>
                      <p className="status">{list.loading ? copy.loading : copy.empty}</p>
                    </td>
                  </tr>
                ) : (
                  workers.map((worker) => (
                    <tr key={worker.id}>
                      <td className="crew-roster-sticky-col">
                        <div className="crew-roster-person">
                          <PersonAvatar name={worker.full_name} photoId={worker.photo_id || null} token={token} />
                          <div className="crew-roster-identity">
                            <span className="crew-directory-name" title={cellText(worker.full_name)}>
                              {cellText(worker.full_name)}
                            </span>
                            <span className="crew-directory-meta" title={cellText(worker.position)}>
                              {cellText(worker.position)}
                            </span>
                          </div>
                        </div>
                      </td>
                      {columns.map((col) => {
                        const stored = assignmentForCell(assignments, worker.id, col.key);
                        const row = shown(stored);
                        const hidden = Boolean(stored && !row);
                        const kind = row ? cellKind(row.activity) : 'available';
                        const labels = cellLabels(kind, row, copy.crew.activityShort);
                        const isSelected = selected?.id === row?.id;
                        const pastEmpty = col.isPast && !row;
                        const draft = row?.publication_status === 'draft';
                        return (
                          <td
                            key={col.key}
                            className={`crew-roster-td${col.isToday ? ' is-today' : ''}${col.isPast ? ' is-past' : ''}`}
                          >
                            <button
                              type="button"
                              draggable={Boolean(row) && worker.can_publish && !col.isPast}
                              disabled={hidden || pastEmpty}
                              title={col.isPast ? copy.crew.pastDayLocked : undefined}
                              className={`crew-roster-cell kind-${kind}${isSelected ? ' is-selected' : ''}${hidden ? ' is-filtered' : ''}${col.isPast ? ' is-past' : ''}${draft ? ' is-draft' : ''}`}
                              onClick={() => {
                                if (dragged.current) {
                                  dragged.current = false;
                                  return;
                                }
                                if (row) {
                                  setSelected(row);
                                  return;
                                }
                                if (!hidden && worker.can_publish && !col.isPast) onCreateAt(worker.id, col.key);
                              }}
                              onDragStart={() => {
                                if (!row || !worker.can_publish || col.isPast) return;
                                dragged.current = true;
                                dragRef.current = { id: row.id, workerId: worker.id };
                              }}
                              onDragEnd={() => {
                                dragRef.current = null;
                              }}
                              onDragOver={(event) => {
                                const drag = dragRef.current;
                                if (drag && worker.can_publish && drag.workerId === worker.id && !stored && !col.isPast) event.preventDefault();
                              }}
                              onDrop={(event) => {
                                event.preventDefault();
                                const drag = dragRef.current;
                                dragRef.current = null;
                                if (!worker.can_publish || !drag || drag.workerId !== worker.id || stored || col.isPast) return;
                                onMove(drag.id, col.key);
                              }}
                            >
                              <span>{hidden ? '·' : labels.line1}</span>
                              {!hidden && draft ? <span className="crew-roster-cell-sub">{copy.crew.publicationDraft}</span> : null}
                              {!hidden && !draft && labels.line2 ? <span className="crew-roster-cell-sub">{labels.line2}</span> : null}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="crew-roster-pager">
            <TablePager locale={locale} page={list.page} pageSize={list.pageSize} total={list.total} onPage={list.setPage} />
          </div>
          <footer className="crew-roster-legend">
            <span className="crew-legend-item">
              <i className="crew-legend-swatch kind-available" /> {copy.crew.legendAvailable}
            </span>
            <span className="crew-legend-item">
              <i className="crew-legend-swatch kind-flight" /> {copy.crew.legendAssigned}
            </span>
            <span className="crew-legend-item">
              <i className="crew-legend-swatch kind-training" /> {copy.crew.legendTraining}
            </span>
            <span className="crew-legend-item">
              <i className="crew-legend-swatch kind-off" /> {copy.crew.legendRest}
            </span>
            <span className="crew-legend-item">
              <i className="crew-legend-swatch kind-past" /> {copy.crew.legendPast}
            </span>
          </footer>
        </div>

        <CrewFlightDetailPanel
          locale={locale}
          assignment={selected && cellKind(selected.activity) === 'flight' ? selected : null}
          otherSelected={Boolean(selected) && cellKind(selected?.activity ?? '') !== 'flight'}
          crewOnFlight={crewOnFlight}
          onEdit={() => {
            if (selected && selectedRoster.canPublish) onEdit(selected);
          }}
          onClear={() => setSelected(null)}
        />
      </div>

      {selected ? (
        <div className="crew-roster-selection-actions panel-light">
          <div className="crew-selection-summary">
            <p className="crew-filter-label">{copy.crew.selectedAssignment}</p>
            <p>
              {cellText(selected.full_name)} · {activityName(selected.activity, copy)} · {assignmentWhen(selected.starts_at, locale)} ·{' '}
              {copy.crew.publication}: {publicationName(selected.publication_status, copy)}
            </p>
            <p className="status">
              {publishNote ||
                (selectedRoster.canPublish
                  ? selected.publication_status === 'draft'
                    ? copy.crew.draftEditHint
                    : copy.crew.publishedEditHint
                  : selectedRoster.canRequestChange
                    ? copy.crew.workerChangeHint
                    : copy.crew.assignmentViewOnly)}
            </p>
          </div>
          <div className="actions">
            {selectedRoster.canPublish ? (
            <button type="button" className="btn-compact" onClick={() => onEdit(selected)}>
              {copy.crew.editAssignment}
            </button>
            ) : null}
            {selectedRoster.canPublish && selected.publication_status === 'draft' ? (
            <button
              type="button"
              className="btn-compact"
              onClick={() => {
                const id = selected.id;
                void onPublishAssignment(id).then((outcome) => {
                  setPublishNote(
                    outcome === 'applied'
                      ? copy.crew.changePublished
                      : outcome === 'published'
                        ? copy.crew.assignmentPublished
                        : outcome === 'failed'
                          ? copy.crew.assignmentPublishFailed
                          : copy.crew.assignmentAlreadyPublished,
                  );
                });
              }}
            >
              {copy.crew.publish}
            </button>
            ) : null}
            {selectedRoster.canRequestChange ? (
            <>
            <input
              value={changeReason}
              onChange={(event) => setChangeReason(event.target.value)}
              placeholder={copy.crew.changeReasonPlaceholder}
              aria-label={copy.crew.changeReasonPlaceholder}
            />
            <button
              type="button"
              className="ghost btn-compact"
              onClick={() => {
                if (!changeReason.trim()) return;
                onRequestChange(selected.id, changeReason.trim());
                setChangeReason('');
              }}
            >
              {copy.crew.requestChange}
            </button>
            </>
            ) : null}
            {selectedRoster.canPublish ? (
            <button type="button" className="ghost danger btn-compact" onClick={() => onDeleteAssignment(selected.id)}>
              {copy.softDelete}
            </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <Modal
        open={Boolean(rosterPublish && standbyOpen)}
        title={copy.crew.standbyRotation}
        closeLabel={copy.cancel}
        onClose={() => {
          if (savingStandby) return;
          onStandbyClose?.();
        }}
      >
        <form className="stack" onSubmit={(event) => void submitStandby(event)}>
          <p className="status">{copy.crew.peoplePerShift}</p>
          <label htmlFor="standby-from">{copy.crew.rotationFrom}</label>
          <input
            id="standby-from"
            type="date"
            required
            min={operationalDayKey()}
            value={standbyFrom}
            onChange={(event) => {
              setStandbyFrom(event.target.value);
              clearStandbyPreview();
            }}
          />
          <label htmlFor="standby-to">{copy.crew.rotationTo}</label>
          <input
            id="standby-to"
            type="date"
            required
            min={standbyFrom || operationalDayKey()}
            value={standbyTo}
            onChange={(event) => {
              setStandbyTo(event.target.value);
              clearStandbyPreview();
            }}
          />
          <label htmlFor="standby-place">{copy.crew.base}</label>
          <input
            id="standby-place"
            required
            value={standbyPlace}
            onChange={(event) => {
              setStandbyPlace(event.target.value);
              clearStandbyPreview();
            }}
          />
          {standbyPreview ? (
            standbyPreview.length === 0 ? (
              <p className="status">{copy.crew.standbyPreviewEmpty}</p>
            ) : (
              <>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{copy.crew.assignmentPeople}</th>
                        <th>{copy.crew.startsAt}</th>
                        <th>{copy.crew.endsAt}</th>
                        <th>{copy.crew.overlapWith}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {standbyPreview.map((slot) => (
                        <tr key={`${slot.workerId}-${slot.startsAt}`}>
                          <td>{slot.fullName || slot.workerId}</td>
                          <td>{slot.startsAt.replace('T', ' ').slice(0, 16)}</td>
                          <td>{slot.endsAt.replace('T', ' ').slice(0, 16)}</td>
                          <td>
                            {slot.overlaps.length === 0
                              ? '—'
                              : slot.overlaps.map((duty) => duty.activity).join(', ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {standbyPreview.some((slot) => slot.overlaps.length > 0) ? (
                  <label className="crew-ack">
                    <input type="checkbox" checked={standbyAck} onChange={(event) => setStandbyAck(event.target.checked)} />
                    {copy.crew.confirmOverlaps}
                  </label>
                ) : (
                  <p className="status">{copy.crew.noOverlaps}</p>
                )}
              </>
            )
          ) : null}
          <div className="actions">
            <button type="button" className="ghost" disabled={savingStandby} onClick={() => onStandbyClose?.()}>
              {copy.cancel}
            </button>
            <button
              type="button"
              className="ghost"
              disabled={savingStandby || workers.length === 0 || !standbyFrom || !standbyTo || !standbyPlace.trim()}
              onClick={() => void previewStandby()}
            >
              {copy.crew.previewRotation}
            </button>
            <button
              type="submit"
              disabled={
                savingStandby ||
                workers.length === 0 ||
                standbyPreview === null ||
                standbyPreview.length === 0 ||
                (standbyPreview.some((slot) => slot.overlaps.length > 0) && !standbyAck)
              }
            >
              {copy.crew.saveStandbyDraft}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function assignmentWhen(iso: string, locale: Locale) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(locale === 'es' ? 'es-VE' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
}

function activityName(activity: string, copy: ReturnType<typeof t>) {
  const key = activityFilterKey(activity);
  const labels: Record<ActivityFilterKey, string> = {
    flight: copy.crew.activityFlight,
    work: copy.crew.activityWork,
    standby: copy.crew.activityStandby,
    training: copy.crew.activityTraining,
    rest: copy.crew.activityRest,
    dayOff: copy.crew.activityDayOff,
    absence: copy.crew.activityAbsence,
    vacation: copy.crew.activityVacation,
    positioning: copy.crew.activityPositioning,
    unavailable: copy.crew.activityUnavailable,
  };
  return labels[key] ?? activity;
}

function publicationName(status: string | null | undefined, copy: ReturnType<typeof t>) {
  if (status === 'published') return copy.crew.publicationPublished;
  if (status === 'amended') return copy.crew.publicationAmended;
  if (status === 'draft') return copy.crew.publicationDraft;
  if (status === 'cancelled') return copy.crew.assignmentStatusCancelled;
  return status || '—';
}