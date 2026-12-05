import { FormEvent, useEffect, useState } from 'react';
import { Locale, t } from '../i18n/catalog';
import { Autocomplete } from '../ui/Autocomplete';
import { FileDrop } from '../ui/FileDrop';
import { ModuleHero, ModuleTabs } from '../ui/ModuleChrome';
import { Modal } from '../ui/Modal';
import { CrewDataPanel, documentCategoryLabel } from './crew/CrewDataPanel';
import { CrewFlightTeamModal } from './crew/CrewFlightTeamModal';
import type { DutyOverlap, FlightTeamBody, StandbySlotPreview } from './crew/crew-duty';
import { CrewDirectory } from './crew/CrewDirectory';
import { CrewExperiencePanel } from './crew/CrewExperiencePanel';
import { CrewSchedulePanel } from './crew/CrewSchedulePanel';
import {
  ASSIGNMENT_ZONES,
  assignmentWhenOnDay,
  bumpAssignmentEnd,
  instantFromParts,
  isAssignmentZone,
  operationalDayKey,
  partsFromInstant,
  type AssignmentScheduleStatus,
  type AssignmentZone,
  type RosterAssignment,
} from './crew/crew-schedule-roster';
import { CREW_DOCUMENT_CATEGORIES, type CrewEndorsementDraft } from './crew/crew-utils';

const CLOCK_HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));
const CLOCK_MINUTES = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0'));

export type AssignmentSave = {
  workerIds: string[];
  activity: string;
  startsAt: string;
  endsAt: string;
  notes: string;
  title: string;
  zone: AssignmentZone;
  location: string;
  reference: string;
  dutyFunction: string;
  scheduleStatus: AssignmentScheduleStatus;
  changeReason: string;
  flightCode: string | null;
  origin: string | null;
  destination: string | null;
  aircraftRegistration: string | null;
};

type AssignmentDraft = {
  mode: 'create' | 'edit';
  id: string | null;
  lockedWorkerId: string | null;
  homeWorkerId: string | null;
  lockedName: string;
  dayLabel: string;
  workerIds: string[];
  activity: string;
  flightCode: string;
  zone: AssignmentZone;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  title: string;
  location: string;
  reference: string;
  dutyFunction: string;
  scheduleStatus: AssignmentScheduleStatus;
  changeReason: string;
  notes: string;
};

const ACTIVITY_VALUES = [
  'Flight Duty',
  'Work',
  'Standby',
  'Training',
  'Rest',
  'Day Off',
  'Absence',
  'Vacation',
  'Positioning',
  'Unavailable',
] as const;

function activityLabel(activity: string, crew: ReturnType<typeof t>['crew']) {
  const labels: Record<(typeof ACTIVITY_VALUES)[number], string> = {
    'Flight Duty': crew.activityFlight,
    Work: crew.activityWork,
    Standby: crew.activityStandby,
    Training: crew.activityTraining,
    Rest: crew.activityRest,
    'Day Off': crew.activityDayOff,
    Absence: crew.activityAbsence,
    Vacation: crew.activityVacation,
    Positioning: crew.activityPositioning,
    Unavailable: crew.activityUnavailable,
  };
  return labels[activity as (typeof ACTIVITY_VALUES)[number]] ?? activity;
}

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

export type CrewDocumentForm = {
  category: string;
  title: string;
  documentNumber: string;
  issuer: string;
  expiresOn: string;
  effectiveOn: string;
  privateNote: string;
  status: string;
  country: string;
  authority: string;
  classification: string;
  noExpiryReason: string;
  endorsements: CrewEndorsementDraft[];
  replacesId: string;
};

export type WorkerFocus = 'identity' | 'license' | 'medical' | 'uniform';

export type WorkerForm = {
  employeeCode: string;
  fullName: string;
  position: string;
  base: string;
  team: string;
  email: string;
  status: string;
  licenseNumber: string;
  licenseExpires: string;
  medicalExpires: string;
  uniformShirt: string;
  uniformPants: string;
  uniformShoes: string;
};

type Props = {
  locale: Locale;
  token: string;
  reloadToken?: number;
  rows: Record<string, unknown>[];
  scheduleRows: Record<string, unknown>[];
  rosterPublish?: boolean;
  detail: Record<string, unknown> | null;
  form: WorkerForm;
  showForm: boolean;
  workerFocus: WorkerFocus;
  editingId: string | null;
  onSelect: (id: string) => void;
  onFormChange: (form: WorkerForm) => void;
  onShowForm: (show: boolean) => void;
  onStartCreate?: () => void;
  createdPersonId?: string | null;
  onStartEdit: (row: Record<string, unknown>, focus?: WorkerFocus) => void;
  onStartEditUser?: (row: Record<string, unknown>) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onDelete: (id: string) => void;
  onCreateAssignment: (payload: AssignmentSave) => Promise<boolean>;
  onUpdateAssignment: (id: string, payload: AssignmentSave) => Promise<boolean>;
  onMoveAssignment: (id: string, dayKey: string) => Promise<void>;
  assignableFlights: { code: string; origin: string; destination: string; registration: string }[];
  onDeleteAssignment: (assignmentId: string) => void;
  onPublishAssignment: (assignmentId: string) => Promise<'published' | 'already' | 'applied' | 'failed'>;
  onRequestChange: (assignmentId: string, reason: string) => void;
  onReviewChange: (requestId: string, decision: 'approve' | 'reject') => void;
  onReviewDocument: (id: string, decision: 'accept' | 'reject') => void;
  onExportPdf: (kind: 'profile' | 'schedule' | 'experience') => void;
  onAddPrevious: (origin: string, minutes: string, asOf: string, category: string, night: string, instrument: string) => Promise<boolean>;
  onPreviewRotation: (from: string, to: string, place: string, people: string[]) => Promise<StandbySlotPreview[]>;
  onDraftRotation: (from: string, to: string, place: string, people: string[], acknowledgeConflicts: boolean) => Promise<void>;
  onPreviewFlightTeam: (body: FlightTeamBody) => Promise<DutyOverlap[]>;
  onSaveFlightTeam: (body: FlightTeamBody, acknowledgeConflicts: boolean) => Promise<boolean>;
  crewDocumentForm: CrewDocumentForm;
  showCrewDocumentForm: boolean;
  editingCrewDocumentId: string | null;
  onCrewDocumentFormChange: (form: CrewDocumentForm) => void;
  onShowCrewDocumentForm: (show: boolean) => void;
  onStartCreateCrewDocument: (category: string) => void;
  onStartEditCrewDocument: (row: Record<string, unknown>) => void;
  onStartRenewCrewDocument: (row: Record<string, unknown>) => void;
  onSubmitCrewDocument: (event: FormEvent<HTMLFormElement>) => void;
  onDeleteCrewDocument: (id: string) => void;
  onUploadFile: (file: File) => void;
  onAttachDocumentFile: (documentId: string, file: File) => void;
  onUploadPhoto: (file: File) => void;
  onDownloadFile: (id: string, name: string) => void;
  onPreviewFile: (id: string, name: string, mime: string) => void;
  onDeleteFile: (id: string) => void;
};

function WorkerFormFields({
  copy,
  form,
  focus,
  editingId,
  positions,
  bases,
  onFormChange,
  onSubmit,
  onCancel,
}: {
  copy: ReturnType<typeof t>;
  form: WorkerForm;
  focus: WorkerFocus;
  editingId: string | null;
  positions: string[];
  bases: string[];
  onFormChange: (form: WorkerForm) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
}) {
  const teams = [
    { value: 'operations', label: copy.crew.teamOperations },
    { value: 'maintenance', label: copy.crew.teamMaintenance },
    { value: 'cabin', label: copy.crew.teamCabin },
  ];
  return (
    <form className="stack" onSubmit={onSubmit}>
      {focus === 'identity' ? (
        <>
          <label htmlFor="fullName">{copy.crew.fullName}</label>
          <input id="fullName" value={form.fullName} onChange={(e) => onFormChange({ ...form, fullName: e.target.value })} required />
          <label htmlFor="employeeCode">{copy.crew.employeeCode}</label>
          <input id="employeeCode" value={form.employeeCode} onChange={(e) => onFormChange({ ...form, employeeCode: e.target.value })} required />
          <label htmlFor="position">{copy.crew.position}</label>
          <Autocomplete
            id="position"
            allowCustom
            options={positions.map((value) => ({ value, label: value }))}
            values={form.position ? [form.position] : []}
            placeholder={copy.crew.position}
            emptyLabel={copy.empty}
            onChange={(values) => onFormChange({ ...form, position: values[0] ?? '' })}
          />
          <label htmlFor="base">{copy.crew.base}</label>
          <Autocomplete
            id="base"
            allowCustom
            options={bases.map((value) => ({ value, label: value }))}
            values={form.base ? [form.base] : []}
            placeholder={copy.crew.base}
            emptyLabel={copy.empty}
            onChange={(values) => onFormChange({ ...form, base: values[0] ?? '' })}
          />
          <span id="team-label">{copy.crew.team}</span>
          <div className="magic-filters" role="group" aria-labelledby="team-label">
            {teams.map((team) => (
              <button
                key={team.value}
                type="button"
                className={`magic-chip${form.team === team.value ? ' is-on' : ''}`}
                onClick={() => onFormChange({ ...form, team: team.value })}
              >
                {team.label}
              </button>
            ))}
          </div>
          <label htmlFor="workerEmail">{copy.email}</label>
          <input id="workerEmail" type="email" value={form.email} onChange={(e) => onFormChange({ ...form, email: e.target.value })} />
          {editingId ? (
            <>
              <span id="status-label">{copy.crew.status}</span>
              <div className="magic-filters" role="group" aria-labelledby="status-label">
                <button type="button" className={`magic-chip${form.status === 'active' ? ' is-on' : ''}`} onClick={() => onFormChange({ ...form, status: 'active' })}>
                  {copy.crew.filterActive}
                </button>
                <button type="button" className={`magic-chip${form.status === 'inactive' ? ' is-on' : ''}`} onClick={() => onFormChange({ ...form, status: 'inactive' })}>
                  {copy.crew.filterInactive}
                </button>
              </div>
            </>
          ) : null}
        </>
      ) : null}
      {focus === 'license' ? (
        <>
          <label htmlFor="licenseNumber">{copy.crew.licenseNumber}</label>
          <input id="licenseNumber" value={form.licenseNumber} onChange={(e) => onFormChange({ ...form, licenseNumber: e.target.value })} />
          <label htmlFor="licenseExpires">{copy.crew.licenseExpires}</label>
          <input id="licenseExpires" type="date" value={form.licenseExpires} onChange={(e) => onFormChange({ ...form, licenseExpires: e.target.value })} />
        </>
      ) : null}
      {focus === 'medical' ? (
        <>
          <label htmlFor="medicalExpires">{copy.crew.medicalExpires}</label>
          <input id="medicalExpires" type="date" value={form.medicalExpires} onChange={(e) => onFormChange({ ...form, medicalExpires: e.target.value })} />
        </>
      ) : null}
      {focus === 'uniform' ? (
        <>
          <label htmlFor="uniformShirt">{copy.crew.shirt}</label>
          <input id="uniformShirt" value={form.uniformShirt} maxLength={40} onChange={(e) => onFormChange({ ...form, uniformShirt: e.target.value })} />
          <label htmlFor="uniformPants">{copy.crew.pants}</label>
          <input id="uniformPants" value={form.uniformPants} maxLength={40} onChange={(e) => onFormChange({ ...form, uniformPants: e.target.value })} />
          <label htmlFor="uniformShoes">{copy.crew.shoes}</label>
          <input id="uniformShoes" value={form.uniformShoes} maxLength={40} onChange={(e) => onFormChange({ ...form, uniformShoes: e.target.value })} />
        </>
      ) : null}
      <div className="actions">
        <button type="button" className="ghost" onClick={onCancel}>
          {copy.cancel}
        </button>
        <button type="submit" disabled={focus === 'identity' && (!form.position || !form.base || !form.team)}>
          {focus === 'identity' && !editingId ? copy.crew.createWorker : copy.save}
        </button>
      </div>
    </form>
  );
}

export function CrewPage({
  locale,
  token,
  reloadToken = 0,
  rows,
  detail,
  form,
  showForm,
  workerFocus,
  editingId,
  onSelect,
  onFormChange,
  onShowForm,
  onStartCreate,
  createdPersonId = null,
  onStartEdit,
  onStartEditUser,
  onSubmit,
  onDelete,
  scheduleRows,
  rosterPublish = false,
  onCreateAssignment,
  onUpdateAssignment,
  onMoveAssignment,
  onDeleteAssignment,
  onPublishAssignment,
  onRequestChange,
  onReviewChange,
  onReviewDocument,
  onExportPdf,
  onAddPrevious,
  onPreviewRotation,
  onDraftRotation,
  onPreviewFlightTeam,
  onSaveFlightTeam,
  assignableFlights,
  crewDocumentForm,
  showCrewDocumentForm,
  editingCrewDocumentId,
  onCrewDocumentFormChange,
  onShowCrewDocumentForm,
  onStartCreateCrewDocument,
  onStartEditCrewDocument,
  onStartRenewCrewDocument,
  onSubmitCrewDocument,
  onDeleteCrewDocument,
  onUploadFile,
  onAttachDocumentFile,
  onUploadPhoto,
  onDownloadFile,
  onPreviewFile,
  onDeleteFile,
}: Props) {
  const copy = t(locale);
  const [tab, setTab] = useState<'data' | 'schedule' | 'experience'>('data');
  const [draft, setDraft] = useState<AssignmentDraft | null>(null);
  const [standbyOpen, setStandbyOpen] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);
  const selectedId = detail ? String(detail.id) : null;

  useEffect(() => {
    if (!createdPersonId) return;
    setTab('data');
  }, [createdPersonId]);

  function formatDayLabel(dayKey: string) {
    const [year, month, day] = dayKey.split('-').map(Number);
    if (!year || !month || !day) return dayKey;
    return new Date(year, month - 1, day).toLocaleDateString(locale === 'es' ? 'es-VE' : 'en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  function emptyDraft(range = assignmentWhenOnDay(operationalDayKey())): AssignmentDraft {
    return {
      mode: 'create',
      id: null,
      lockedWorkerId: null,
      homeWorkerId: null,
      lockedName: '',
      dayLabel: '',
      workerIds: [],
      activity: '',
      flightCode: '',
      zone: range.zone,
      startDate: range.startDate,
      startTime: range.startTime,
      endDate: range.endDate,
      endTime: range.endTime,
      title: '',
      location: '',
      reference: '',
      dutyFunction: '',
      scheduleStatus: 'draft',
      changeReason: '',
      notes: '',
    };
  }

  function patchWhen(next: Partial<Pick<AssignmentDraft, 'startDate' | 'startTime' | 'endDate' | 'endTime' | 'zone'>>) {
    if (!draft) return;
    const zone = next.zone ?? draft.zone;
    const startDate = next.startDate ?? draft.startDate;
    const startTime = next.startTime ?? draft.startTime;
    const bumped = bumpAssignmentEnd({
      startDate,
      startTime,
      endDate: next.endDate ?? draft.endDate,
      endTime: next.endTime ?? draft.endTime,
      zone,
    });
    setDraft({
      ...draft,
      ...next,
      zone,
      startDate,
      startTime,
      endDate: bumped.endDate,
      endTime: bumped.endTime,
    });
  }

  function openOnDay(workerId: string, dayKey: string) {
    if (dayKey < operationalDayKey()) return;
    const person = rows.find((row) => String(row.id) === workerId);
    setDraft({
      ...emptyDraft(assignmentWhenOnDay(dayKey)),
      lockedWorkerId: workerId,
      lockedName: person ? String(person.full_name ?? '') : '',
      dayLabel: formatDayLabel(dayKey),
      workerIds: [workerId],
    });
  }

  function openEdit(row: RosterAssignment) {
    const person = rows.find((item) => String(item.id) === row.worker_id);
    const zone: AssignmentZone = isAssignmentZone(row.zone) ? row.zone : 'America/Caracas';
    const start = partsFromInstant(row.starts_at, zone);
    const end = partsFromInstant(row.ends_at, zone);
    const status: AssignmentScheduleStatus = row.schedule_status === 'cancelled' ? 'cancelled' : 'draft';
    setDraft({
      mode: 'edit',
      id: row.id,
      lockedWorkerId: row.activity === 'Flight Duty' ? row.worker_id : null,
      homeWorkerId: row.worker_id,
      lockedName: person ? String(person.full_name ?? '') : '',
      dayLabel: start.date ? formatDayLabel(start.date) : '',
      workerIds: [row.worker_id],
      activity: row.activity,
      flightCode: row.flight_code ?? '',
      zone,
      startDate: start.date,
      startTime: start.time || '08:00',
      endDate: end.date,
      endTime: end.time || '10:00',
      title: String(row.title ?? '').trim() || row.activity,
      location: String(row.location ?? ''),
      reference: String(row.reference ?? ''),
      dutyFunction: String(row.duty_function ?? ''),
      scheduleStatus: status,
      changeReason: String(row.change_reason ?? ''),
      notes: row.notes ?? '',
    });
  }

  async function submitAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    const startsAt = instantFromParts(draft.startDate, draft.startTime, draft.zone);
    const endsAt = instantFromParts(draft.endDate, draft.endTime, draft.zone);
    const flight = assignableFlights.find((item) => item.code === draft.flightCode);
    const payload: AssignmentSave = {
      workerIds: draft.lockedWorkerId ? [draft.lockedWorkerId] : draft.workerIds,
      activity: draft.activity,
      startsAt,
      endsAt,
      notes: draft.notes,
      title: draft.title.trim(),
      zone: draft.zone,
      location: draft.location.trim(),
      reference: draft.reference.trim(),
      dutyFunction: draft.dutyFunction.trim(),
      scheduleStatus: draft.mode === 'edit' ? draft.scheduleStatus : 'draft',
      changeReason: draft.changeReason.trim(),
      flightCode: draft.activity === 'Flight Duty' ? draft.flightCode || null : null,
      origin: flight?.origin ?? null,
      destination: flight?.destination ?? null,
      aircraftRegistration: flight?.registration ?? null,
    };
    const ok =
      draft.mode === 'edit' && draft.id
        ? await onUpdateAssignment(draft.id, payload)
        : await onCreateAssignment(payload);
    if (ok) setDraft(null);
  }

  return (
    <div className="module-page crew-module">
      <ModuleHero
        title={copy.modules.crew}
        subtitle={copy.crew.heroSubtitle}
        image="/heroes/hero-crew.jpeg"
      />

      <header className={`module-head crew-module-head${tab === 'schedule' ? ' crew-module-head-schedule' : ''}`}>
        <ModuleTabs
          tabs={[
            { id: 'data', label: copy.tabs.crewData },
            { id: 'schedule', label: copy.tabs.crewSchedule },
            { id: 'experience', label: copy.tabs.crewExperience },
          ]}
          active={tab}
          onChange={(id) => {
            const next = id as typeof tab;
            setTab(next);
            setStandbyOpen(false);
            setTeamOpen(false);
            setDraft(null);
            onShowForm(false);
            onShowCrewDocumentForm(false);
          }}
        />
        {tab === 'schedule' ? (
          <div className="crew-schedule-actions">
            {rosterPublish ? (
              <button
                type="button"
                className="ghost"
                onClick={() => {
                  setDraft(null);
                  setTeamOpen(false);
                  setStandbyOpen(true);
                }}
              >
                {copy.crew.standbyRotation}
              </button>
            ) : null}
            {rosterPublish ? (
              <button
                type="button"
                className="ghost"
                onClick={() => {
                  setDraft(null);
                  setStandbyOpen(false);
                  setTeamOpen(true);
                }}
              >
                {copy.crew.flightTeam}
              </button>
            ) : null}
            <button
              type="button"
              className="crew-assign-flight-btn"
              onClick={() => {
                setStandbyOpen(false);
                setTeamOpen(false);
                setDraft(emptyDraft());
              }}
            >
              {copy.crew.assignEntry}
            </button>
          </div>
        ) : null}
      </header>

      <Modal
        open={showForm}
        title={
          workerFocus === 'license'
            ? copy.crew.editLicenses
            : workerFocus === 'medical'
              ? copy.crew.editMedical
              : workerFocus === 'uniform'
                ? copy.crew.editUniform
              : editingId
                ? copy.crew.editFile
                : copy.crew.newWorker
        }
        closeLabel={copy.cancel}
        onClose={() => onShowForm(false)}
      >
        <WorkerFormFields
          copy={copy}
          form={form}
          focus={workerFocus}
          editingId={editingId}
          positions={[...new Set(rows.map((row) => String(row.position ?? '')).filter(Boolean))]}
          bases={[...new Set(rows.map((row) => String(row.base ?? '')).filter(Boolean))]}
          onFormChange={onFormChange}
          onSubmit={onSubmit}
          onCancel={() => onShowForm(false)}
        />
      </Modal>

      <Modal
        open={showCrewDocumentForm}
        title={
          editingCrewDocumentId
            ? copy.aircraftForm.editDocument
            : crewDocumentForm.replacesId
              ? copy.crew.renew
              : copy.crew.newDocument
        }
        closeLabel={copy.cancel}
        onClose={() => onShowCrewDocumentForm(false)}
      >
        <form className="stack" onSubmit={onSubmitCrewDocument}>
          <FileDrop
            key={editingCrewDocumentId ?? crewDocumentForm.replacesId ?? 'new-document'}
            id="crew-doc-pdf"
            name="credentialPdf"
            accept="application/pdf,.pdf"
            locale={locale}
            hint={copy.crew.documentFormFileHint}
          />
          <label htmlFor="crew-doc-category">{copy.crew.documentType}</label>
          <select
            id="crew-doc-category"
            value={crewDocumentForm.category}
            onChange={(e) =>
              onCrewDocumentFormChange({
                ...crewDocumentForm,
                category: e.target.value,
                endorsements:
                  e.target.value === 'license' && crewDocumentForm.endorsements.length === 0
                    ? [{ model: '', dutyRole: '' }]
                    : crewDocumentForm.endorsements,
              })
            }
            required
          >
            {CREW_DOCUMENT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {documentCategoryLabel(copy, category)}
              </option>
            ))}
          </select>
          <label htmlFor="crew-doc-number">{copy.crew.documentNumber}</label>
          <input
            id="crew-doc-number"
            value={crewDocumentForm.documentNumber}
            onChange={(e) => onCrewDocumentFormChange({ ...crewDocumentForm, documentNumber: e.target.value })}
          />
          <label htmlFor="crew-doc-country">{copy.crew.country}</label>
          <input
            id="crew-doc-country"
            value={crewDocumentForm.country}
            onChange={(e) => onCrewDocumentFormChange({ ...crewDocumentForm, country: e.target.value })}
          />
          <label htmlFor="crew-doc-authority">{copy.crew.authority}</label>
          <input
            id="crew-doc-authority"
            value={crewDocumentForm.authority}
            onChange={(e) => onCrewDocumentFormChange({ ...crewDocumentForm, authority: e.target.value })}
          />
          <label htmlFor="crew-doc-class">{copy.crew.classification}</label>
          <input
            id="crew-doc-class"
            value={crewDocumentForm.classification}
            onChange={(e) => onCrewDocumentFormChange({ ...crewDocumentForm, classification: e.target.value })}
          />
          {crewDocumentForm.category === 'license' ? (
            <fieldset className="crew-endorsement-fields">
              <legend>{copy.crew.addRating}</legend>
              <div className="crew-endorsement-rows">
                {crewDocumentForm.endorsements.map((row, index) => (
                  <div className="crew-endorsement-row" key={row.id ?? index}>
                    <label>
                      {copy.crew.ratingModel}
                      <input
                        value={row.model}
                        maxLength={4}
                        onChange={(e) => {
                          const endorsements = crewDocumentForm.endorsements.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, model: e.target.value.toUpperCase() } : item,
                          );
                          onCrewDocumentFormChange({ ...crewDocumentForm, endorsements });
                        }}
                      />
                    </label>
                    <label>
                      {copy.crew.ratingDuty}
                      <input
                        value={row.dutyRole}
                        onChange={(e) => {
                          const endorsements = crewDocumentForm.endorsements.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, dutyRole: e.target.value } : item,
                          );
                          onCrewDocumentFormChange({ ...crewDocumentForm, endorsements });
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      className="ghost btn-compact"
                      onClick={() =>
                        onCrewDocumentFormChange({
                          ...crewDocumentForm,
                          endorsements: crewDocumentForm.endorsements.filter((_, itemIndex) => itemIndex !== index),
                        })
                      }
                    >
                      {copy.crew.removeRating}
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="ghost btn-compact"
                onClick={() =>
                  onCrewDocumentFormChange({
                    ...crewDocumentForm,
                    endorsements: [...crewDocumentForm.endorsements, { model: '', dutyRole: '' }],
                  })
                }
              >
                {copy.crew.addRatingRow}
              </button>
            </fieldset>
          ) : null}
          <label htmlFor="crew-doc-effective">{copy.crew.effectiveOn}</label>
          <input
            id="crew-doc-effective"
            type="date"
            value={crewDocumentForm.effectiveOn}
            onChange={(e) => onCrewDocumentFormChange({ ...crewDocumentForm, effectiveOn: e.target.value })}
          />
          <label htmlFor="crew-doc-expires">{copy.crew.documentExpires}</label>
          <input
            id="crew-doc-expires"
            type="date"
            value={crewDocumentForm.expiresOn}
            onChange={(e) => onCrewDocumentFormChange({ ...crewDocumentForm, expiresOn: e.target.value })}
          />
          {!crewDocumentForm.expiresOn ? (
            <>
              <label htmlFor="crew-doc-no-expiry">{copy.crew.noExpiryReason}</label>
              <input
                id="crew-doc-no-expiry"
                value={crewDocumentForm.noExpiryReason}
                required={crewDocumentForm.category === 'license'}
                onChange={(e) => onCrewDocumentFormChange({ ...crewDocumentForm, noExpiryReason: e.target.value })}
              />
            </>
          ) : null}
          {crewDocumentForm.category === 'medical' ? (
            <>
              <label htmlFor="crew-doc-private">{copy.crew.privateNote}</label>
              <textarea
                id="crew-doc-private"
                rows={2}
                value={crewDocumentForm.privateNote}
                onChange={(e) => onCrewDocumentFormChange({ ...crewDocumentForm, privateNote: e.target.value })}
              />
            </>
          ) : null}
          <div className="actions">
            <button type="button" className="ghost" onClick={() => onShowCrewDocumentForm(false)}>
              {copy.cancel}
            </button>
            <button type="submit">{editingCrewDocumentId ? copy.save : copy.create}</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={draft !== null}
        title={draft?.mode === 'edit' ? copy.crew.editAssignment : copy.crew.newAssignment}
        closeLabel={copy.cancel}
        dialogClassName="crew-assignment-dialog"
        onClose={() => setDraft(null)}
      >
        {draft ? (
          <form className="stack" lang={locale === 'es' ? 'es-VE' : 'en-GB'} onSubmit={submitAssignment}>
            <p className="hint">{copy.crew.assignmentCaptureHint}</p>
            {draft.lockedWorkerId ? (
              <p className="status crew-assignment-for">
                {copy.crew.assignmentForWorker}: <strong>{draft.lockedName}</strong>
                {draft.dayLabel ? ` · ${draft.dayLabel}` : ''}
              </p>
            ) : (
              <>
                <label htmlFor="assignment-people">{copy.crew.assignmentPeople}</label>
                <Autocomplete
                  id="assignment-people"
                  options={rows.map((row) => ({ value: String(row.id), label: String(row.full_name ?? '') }))}
                  values={draft.workerIds}
                  placeholder={copy.crew.searchCrew}
                  emptyLabel={copy.empty}
                  onChange={(workerIds) => setDraft({ ...draft, workerIds: workerIds.slice(-1) })}
                />
              </>
            )}
            {draft.mode === 'edit' && draft.activity !== 'Flight Duty' ? <p className="hint">{copy.crew.reassignHint}</p> : null}
            <label htmlFor="assignment-activity">{copy.crew.activity}</label>
            <select
              id="assignment-activity"
              required
              value={draft.activity}
              onChange={(event) => {
                const activity = event.target.value;
                const lockFlight = draft.mode === 'edit' && activity === 'Flight Duty';
                setDraft({
                  ...draft,
                  activity,
                  flightCode: activity === 'Flight Duty' ? draft.flightCode : '',
                  title: draft.title.trim() ? draft.title : activityLabel(activity, copy.crew),
                  lockedWorkerId: lockFlight ? draft.homeWorkerId : draft.mode === 'edit' ? null : draft.lockedWorkerId,
                  workerIds: lockFlight && draft.homeWorkerId ? [draft.homeWorkerId] : draft.workerIds,
                });
              }}
            >
              <option value="">{copy.crew.chooseActivity}</option>
              {ACTIVITY_VALUES.map((value) => (
                <option key={value} value={value}>
                  {activityLabel(value, copy.crew)}
                </option>
              ))}
            </select>
            <label htmlFor="assignment-title">{copy.crew.assignmentTitle}</label>
            <input
              id="assignment-title"
              required
              minLength={2}
              maxLength={100}
              value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            />
            {draft.activity === 'Flight Duty' ? (
              <>
                <label htmlFor="assignment-flight-code">{copy.crew.flightCode}</label>
                <Autocomplete
                  id="assignment-flight-code"
                  options={assignableFlights.map((flight) => ({
                    value: flight.code,
                    label: `${flight.code} ${flight.origin}-${flight.destination} ${flight.registration}`,
                  }))}
                  values={draft.flightCode ? [draft.flightCode] : []}
                  placeholder={copy.crew.searchFlight}
                  emptyLabel={copy.empty}
                  onChange={(values) => {
                    const flightCode = values[0] ?? '';
                    setDraft({
                      ...draft,
                      flightCode,
                      reference: draft.reference.trim() ? draft.reference : flightCode,
                    });
                  }}
                />
              </>
            ) : null}
            <fieldset className="crew-when">
              <legend>{copy.crew.startsAt}</legend>
              <label htmlFor="assignment-start-date">{copy.crew.assignmentDate}</label>
              <input
                id="assignment-start-date"
                type="date"
                required
                min={draft.mode === 'create' ? operationalDayKey() : undefined}
                value={draft.startDate}
                onChange={(event) => patchWhen({ startDate: event.target.value })}
              />
              <span className="crew-clock-label">{copy.crew.assignmentTime}</span>
              <ClockSelect
                id="assignment-start-time"
                value={draft.startTime}
                hourLabel={copy.crew.assignmentHour}
                minuteLabel={copy.crew.assignmentMinute}
                onChange={(startTime) => patchWhen({ startTime })}
              />
            </fieldset>
            <fieldset className="crew-when">
              <legend>{copy.crew.endsAt}</legend>
              <label htmlFor="assignment-end-date">{copy.crew.assignmentDate}</label>
              <input
                id="assignment-end-date"
                type="date"
                required
                min={draft.startDate || undefined}
                value={draft.endDate}
                onChange={(event) => patchWhen({ endDate: event.target.value })}
              />
              <span className="crew-clock-label">{copy.crew.assignmentTime}</span>
              <ClockSelect
                id="assignment-end-time"
                value={draft.endTime}
                hourLabel={copy.crew.assignmentHour}
                minuteLabel={copy.crew.assignmentMinute}
                onChange={(endTime) => patchWhen({ endTime })}
              />
            </fieldset>
            <label htmlFor="assignment-zone">{copy.crew.assignmentZone}</label>
            <select
              id="assignment-zone"
              value={draft.zone}
              onChange={(event) => patchWhen({ zone: event.target.value as AssignmentZone })}
            >
              {ASSIGNMENT_ZONES.map((zone) => (
                <option key={zone} value={zone}>
                  {zone === 'UTC' ? copy.crew.zoneUtc : copy.crew.zoneCaracas}
                </option>
              ))}
            </select>
            <p className="hint">{copy.crew.assignmentOvernightHint}</p>
            <label htmlFor="assignment-duty">{copy.crew.assignmentDutyFunction}</label>
            <input
              id="assignment-duty"
              maxLength={80}
              value={draft.dutyFunction}
              onChange={(event) => setDraft({ ...draft, dutyFunction: event.target.value })}
            />
            <label htmlFor="assignment-location">{copy.crew.assignmentLocation}</label>
            <input
              id="assignment-location"
              maxLength={80}
              value={draft.location}
              onChange={(event) => setDraft({ ...draft, location: event.target.value })}
            />
            <label htmlFor="assignment-reference">{copy.crew.assignmentReference}</label>
            <input
              id="assignment-reference"
              maxLength={100}
              value={draft.reference}
              onChange={(event) => setDraft({ ...draft, reference: event.target.value })}
            />
            {draft.mode === 'edit' ? (
              <>
                <label htmlFor="assignment-status">{copy.crew.assignmentStatus}</label>
                <select
                  id="assignment-status"
                  value={draft.scheduleStatus}
                  onChange={(event) =>
                    setDraft({ ...draft, scheduleStatus: event.target.value as AssignmentScheduleStatus })
                  }
                >
                  <option value="draft">{copy.crew.assignmentStatusDraft}</option>
                  <option value="cancelled">{copy.crew.assignmentStatusCancelled}</option>
                </select>
                {draft.scheduleStatus === 'cancelled' ? (
                  <>
                    <label htmlFor="assignment-reason">{copy.crew.assignmentChangeReason}</label>
                    <input
                      id="assignment-reason"
                      required
                      maxLength={200}
                      value={draft.changeReason}
                      onChange={(event) => setDraft({ ...draft, changeReason: event.target.value })}
                    />
                  </>
                ) : null}
              </>
            ) : null}
            <label htmlFor="assignment-notes">{copy.crew.notes}</label>
            <input
              id="assignment-notes"
              value={draft.notes}
              placeholder={copy.crew.assignmentNotesHint}
              onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
            />
            <div className="actions">
              <button type="button" className="ghost" onClick={() => setDraft(null)}>
                {copy.cancel}
              </button>
              <button
                type="submit"
                disabled={
                  (!draft.lockedWorkerId && draft.workerIds.length === 0) ||
                  !draft.activity ||
                  draft.title.trim().length < 2 ||
                  (draft.activity === 'Flight Duty' && !draft.flightCode) ||
                  (draft.mode === 'edit' && draft.scheduleStatus === 'cancelled' && !draft.changeReason.trim())
                }
              >
                {copy.save}
              </button>
            </div>
          </form>
        ) : null}
      </Modal>

      <div className={tab === 'schedule' ? 'crew-shell crew-shell-roster' : 'crew-shell split-layout'}>
        {tab === 'data' || tab === 'experience' ? (
          <CrewDirectory
            key={tab}
            locale={locale}
            token={token}
            reloadToken={reloadToken}
            selectedId={selectedId}
            onSelect={onSelect}
            onAddWorker={tab === 'data' ? onStartCreate : undefined}
            empty={copy.empty}
          />
        ) : null}

        <div className={tab === 'schedule' ? 'crew-roster-page' : 'split-main crew-main'}>
          {tab === 'data' ? (
            detail ? (
              <CrewDataPanel
                locale={locale}
                detail={detail}
                fileAccess={detail.fileAccess !== false}
                canReview={rosterPublish && detail.fileAccess !== false}
                onEdit={() => onStartEdit(detail, 'identity')}
                onEditUniform={() => onStartEdit(detail, 'uniform')}
                onEditUser={onStartEditUser ? () => onStartEditUser(detail) : undefined}
                onDeactivate={rosterPublish ? () => onDelete(String(detail.id)) : undefined}
                onAddDocument={onStartCreateCrewDocument}
                onEditDocument={onStartEditCrewDocument}
                onRenewDocument={onStartRenewCrewDocument}
                onDeleteDocument={onDeleteCrewDocument}
                onReviewDocument={onReviewDocument}
                token={token}
                reloadToken={reloadToken}
                onUploadFile={onUploadFile}
                onAttachDocumentFile={onAttachDocumentFile}
                onUploadPhoto={onUploadPhoto}
                onDownloadFile={onDownloadFile}
                onPreviewFile={onPreviewFile}
                onDeleteFile={onDeleteFile}
              />
            ) : (
              <p className="status">{copy.crew.selectWorker}</p>
            )
          ) : null}

          {tab === 'schedule' ? (
            <CrewSchedulePanel
              locale={locale}
              token={token}
              reloadToken={reloadToken}
              scheduleRows={scheduleRows}
              rosterPublish={rosterPublish}
              onCreateAt={openOnDay}
              onEdit={openEdit}
              onMove={onMoveAssignment}
              onDeleteAssignment={onDeleteAssignment}
              onPublishAssignment={onPublishAssignment}
              onRequestChange={onRequestChange}
              onPreviewRotation={onPreviewRotation}
              onDraftRotation={onDraftRotation}
              standbyOpen={standbyOpen}
              onStandbyClose={() => setStandbyOpen(false)}
            />
          ) : null}

          {tab === 'schedule' && detail && Array.isArray(detail.changeRequests) ? (
            <ul>
              {(detail.changeRequests as Record<string, unknown>[]).map((row) => (
                <li key={String(row.id)}>
                  {String(row.reason ?? '')} · {changeStatusLabel(copy, String(row.status ?? ''))}
                  {rosterPublish && String(row.status) === 'requested' ? (
                    <span className="actions">
                      <button type="button" className="ghost btn-compact" onClick={() => onReviewChange(String(row.id), 'approve')}>
                        {copy.crew.accept}
                      </button>
                      <button type="button" className="ghost btn-compact" onClick={() => onReviewChange(String(row.id), 'reject')}>
                        {copy.crew.reject}
                      </button>
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}

          {tab === 'experience' ? (
            <CrewExperiencePanel
              locale={locale}
              token={token}
              detail={detail}
              fileAccess={detail?.fileAccess !== false}
              onExport={onExportPdf}
              onAddPrevious={onAddPrevious}
            />
          ) : null}
          {tab === 'data' && detail ? (
            <div className="actions">
              {detail.fileAccess !== false ? (
                <button type="button" className="ghost btn-compact" onClick={() => onExportPdf('profile')}>
                  {copy.crew.exportPdf}
                </button>
              ) : null}
              <button type="button" className="ghost btn-compact" onClick={() => onExportPdf('schedule')}>
                {copy.tabs.crewSchedule}
              </button>
            </div>
          ) : null}
        </div>
      </div>
      <CrewFlightTeamModal
        locale={locale}
        open={teamOpen}
        people={rows.map((row) => ({ id: String(row.id), full_name: String(row.full_name ?? '') }))}
        flights={assignableFlights}
        onClose={() => setTeamOpen(false)}
        onPreview={onPreviewFlightTeam}
        onSave={onSaveFlightTeam}
      />
    </div>
  );
}

function changeStatusLabel(copy: ReturnType<typeof t>, status: string) {
  if (status === 'requested') return copy.crew.changeRequested;
  if (status === 'approved') return copy.crew.changeApproved;
  if (status === 'rejected') return copy.crew.changeRejected;
  if (status === 'cancelled') return copy.crew.assignmentStatusCancelled;
  return status || '—';
}
