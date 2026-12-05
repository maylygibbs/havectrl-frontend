import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { api, apiItems } from '../api';
import { Locale, t } from '../i18n/catalog';
import { Autocomplete } from '../ui/Autocomplete';
import { DataPanel, ModuleHero, ModuleTabs } from '../ui/ModuleChrome';
import { Modal } from '../ui/Modal';
import { PagedTable } from '../ui/PagedTable';
import { MetricIcon } from '../ui/MetricIcon';
import { cellText } from '../ui/table';

type Tab = 'overview' | 'programs' | 'participants' | 'schedule' | 'sessions' | 'assessments' | 'records';
type Kind =
  | 'program'
  | 'course'
  | 'participant'
  | 'enrollment'
  | 'session'
  | 'template'
  | 'assessment'
  | 'score'
  | 'document'
  | 'material'
  | 'attendance'
  | 'certificate'
  | 'quality';

type Props = {
  locale: Locale;
  token: string;
  reloadToken?: number;
  canWrite: boolean;
  onWrite: (path: string, body: Record<string, unknown>, method?: string) => Promise<boolean>;
};

const empty: Record<Kind, Record<string, string>> = {
  program: { code: '', edition: '', title: '', audience: 'both', responsible: '', description: '', requirements: '', completionRules: '' },
  course: { programId: '', code: '', title: '', startsOn: '', endsOn: '', capacity: '8', site: '', responsible: '' },
  participant: { type: 'external', workerId: '', code: '', fullName: '', email: '', contact: '', company: '' },
  enrollment: { participantId: '', courseId: '', enrolledOn: '', notes: '' },
  session: {
    courseId: '',
    title: '',
    activity: 'theory',
    startsAt: '',
    endsAt: '',
    zone: 'America/Caracas',
    location: '',
    preparation: '',
    aircraftId: '',
    instructorId: '',
    simDevice: '',
    simMinutes: '',
    simNote: '',
  },
  template: { programId: '', code: '', edition: '', title: '', minimum: '' },
  assessment: { enrollmentId: '', templateId: '', attempt: '1', observations: '' },
  score: { assessmentId: '', score: '' },
  document: { participantId: '', title: '', edition: '', issuedOn: '', expiresOn: '', comment: '', internalNote: '' },
  material: { programId: '', title: '', edition: '', category: '', instructions: '' },
  attendance: { sessionId: '', enrollmentId: '', state: 'present', minutes: '', notes: '' },
  certificate: { participantId: '', courseId: '', statement: '', issuedOn: '' },
  quality: { title: '', source: '', owner: '', dueOn: '', notes: '' },
};

export function TrainingPage({ locale, token, reloadToken = 0, canWrite, onWrite }: Props) {
  const copy = t(locale);
  const formCopy = copy.trainingForm;
  const [tab, setTab] = useState<Tab>('overview');
  const [sub, setSub] = useState('catalog');
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [kind, setKind] = useState<Kind | null>(null);
  const [form, setForm] = useState<Record<string, string>>(empty.program);
  const [programs, setPrograms] = useState<Record<string, unknown>[]>([]);
  const [courses, setCourses] = useState<Record<string, unknown>[]>([]);
  const [participants, setParticipants] = useState<Record<string, unknown>[]>([]);
  const [enrollments, setEnrollments] = useState<Record<string, unknown>[]>([]);
  const [crew, setCrew] = useState<Record<string, unknown>[]>([]);
  const [templates, setTemplates] = useState<Record<string, unknown>[]>([]);
  const [fleet, setFleet] = useState<Record<string, unknown>[]>([]);
  const [sessions, setSessions] = useState<Record<string, unknown>[]>([]);

  useEffect(() => {
    if (tab !== 'overview') return;
    void api<Record<string, unknown>>('/training/overview', token)
      .then(setOverview)
      .catch(() => setOverview(null));
  }, [tab, token, reloadToken]);

  useEffect(() => {
    if (!kind) return;
    if (kind === 'course' || kind === 'template' || kind === 'program') {
      void apiItems('/training/programs', token).then(setPrograms).catch(() => setPrograms([]));
    }
    if (kind === 'session' || kind === 'enrollment' || kind === 'course' || kind === 'certificate') {
      void apiItems('/training/courses', token).then(setCourses).catch(() => setCourses([]));
    }
    if (kind === 'enrollment' || kind === 'document' || kind === 'participant' || kind === 'certificate') {
      void apiItems('/training/participants', token).then(setParticipants).catch(() => setParticipants([]));
    }
    if (kind === 'assessment' || kind === 'attendance') {
      void apiItems('/training/enrollments', token).then(setEnrollments).catch(() => setEnrollments([]));
    }
    if (kind === 'assessment') {
      void apiItems('/training/templates', token).then(setTemplates).catch(() => setTemplates([]));
    }
    if (kind === 'participant' || kind === 'session') {
      void apiItems('/crew', token).then(setCrew).catch(() => setCrew([]));
    }
    if (kind === 'session') {
      void apiItems('/aircraft?use=training', token).then(setFleet).catch(() => setFleet([]));
    }
    if (kind === 'attendance') {
      void apiItems('/training/sessions', token).then(setSessions).catch(() => setSessions([]));
    }
    if (kind === 'material' || kind === 'template' || kind === 'course' || kind === 'program') {
      void apiItems('/training/programs', token).then(setPrograms).catch(() => setPrograms([]));
    }
  }, [kind, token, reloadToken]);

  function start(next: Kind, extra: Record<string, string> = {}) {
    setKind(next);
    setForm({ ...empty[next], ...extra });
  }

  function setField(key: string, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!kind) return;
    const path =
      kind === 'program'
        ? '/training/programs'
        : kind === 'course'
          ? '/training/courses'
          : kind === 'participant'
            ? '/training/participants'
            : kind === 'enrollment'
              ? '/training/enrollments'
              : kind === 'session'
                ? '/training/sessions'
                : kind === 'template'
                  ? '/training/templates'
                  : kind === 'assessment'
                    ? '/training/assessments'
                    : kind === 'score'
                      ? `/training/assessments/${form.assessmentId}/score`
                      : kind === 'material'
                        ? '/training/materials'
                        : kind === 'attendance'
                          ? '/training/attendance'
                          : kind === 'certificate'
                            ? '/training/certificates'
                            : kind === 'quality'
                              ? '/training/quality'
                              : '/training/documents';
    const body: Record<string, unknown> = { ...form };
    if (kind === 'course') body.capacity = Number(form.capacity);
    if (kind === 'template') body.minimum = form.minimum === '' ? null : Number(form.minimum);
    if (kind === 'assessment') body.attempt = Number(form.attempt);
    if (kind === 'score') body.score = Number(form.score);
    if (kind === 'attendance' && form.minutes !== '') body.minutes = Number(form.minutes);
    if (kind === 'session' && form.startsAt) body.startsAt = new Date(form.startsAt).toISOString();
    if (kind === 'session' && form.endsAt) body.endsAt = new Date(form.endsAt).toISOString();
    if (kind === 'session' && form.simMinutes !== '') body.simMinutes = Number(form.simMinutes);
    const ok = await onWrite(path, body, kind === 'score' ? 'PUT' : 'POST');
    if (ok) setKind(null);
  }

  async function changeStatus(path: string, status: string) {
    await onWrite(path, { status }, 'PUT');
  }

  const statusLabel: Record<string, string> = {
    draft: formCopy.statusDraft,
    active: formCopy.statusActive,
    archived: formCopy.statusArchived,
    open: formCopy.statusOpen,
    cancelled: formCopy.statusCancelled,
    pending: formCopy.statusPending,
    enrolled: formCopy.statusEnrolled,
    withdrawn: formCopy.statusWithdrawn,
    scheduled: formCopy.statusScheduled,
    confirmed: formCopy.statusConfirmed,
    in_progress: formCopy.statusInProgress,
    signed: formCopy.statusSigned,
    credited: formCopy.statusCredited,
    scored: formCopy.statusScored,
    issued: formCopy.statusIssued,
    closed: formCopy.statusClosed,
    published: formCopy.statusPublished,
    received: formCopy.statusReceived,
    review: formCopy.statusReview,
    validated: formCopy.statusValidated,
    rejected: formCopy.statusRejected,
  };

  function actions(path: string, next: [string, string][]) {
    return (row: Record<string, unknown>) =>
      canWrite ? (
        <div className="actions">
          {next
            .filter(([from]) => String(row.status) === from)
            .map(([, to]) => (
              <button
                key={to}
                type="button"
                className="ghost btn-compact"
                onClick={() => void changeStatus(`${path}/${row.id}/status`, to)}
              >
                {to === 'open'
                  ? formCopy.openCourse
                  : to === 'active'
                    ? formCopy.activate
                  : to === 'archived'
                    ? formCopy.archive
                    : to === 'cancelled'
                      ? formCopy.cancelItem
                      : to === 'enrolled'
                        ? formCopy.enroll
                        : to === 'withdrawn'
                          ? formCopy.withdraw
                          : to === 'scheduled'
                            ? formCopy.schedule
                            : to === 'confirmed'
                              ? formCopy.confirmSession
                              : to === 'in_progress'
                                ? formCopy.startSession
                                : to === 'signed'
                                  ? formCopy.signSession
                                  : to === 'credited'
                                    ? formCopy.creditHours
                                    : to === 'issued'
                                      ? formCopy.issueCertificate
                                      : to === 'closed'
                                        ? formCopy.closeQuality
                                        : to === 'published'
                              ? formCopy.publish
                              : to === 'received'
                                ? formCopy.receive
                                : to === 'review'
                                  ? formCopy.review
                                  : to === 'validated'
                                    ? formCopy.validate
                    : to === 'rejected'
                      ? formCopy.reject
                                        : statusLabel[to] || to}
              </button>
            ))}
        </div>
      ) : null;
  }

  const upcoming = Array.isArray(overview?.upcoming) ? (overview?.upcoming as Record<string, unknown>[]) : [];
  const qualityNotes = Array.isArray(overview?.quality) ? (overview?.quality as Record<string, unknown>[]) : [];
  const activityLabels = {
    theory: formCopy.activityTheory,
    practical_ground: formCopy.activityGround,
    simulator: formCopy.activitySimulator,
    flight: formCopy.activityFlight,
  };
  const outcomeLabels = {
    pass: formCopy.outcomePass,
    fail: formCopy.outcomeFail,
    pending: formCopy.outcomePending,
  };
  const attendanceLabels = {
    present: formCopy.present,
    absent: formCopy.absent,
    late: formCopy.late,
    excused: formCopy.excused,
  };
  const sessionActions: [string, string][] = [
    ['draft', 'scheduled'],
    ['draft', 'cancelled'],
    ['scheduled', 'confirmed'],
    ['scheduled', 'cancelled'],
    ['confirmed', 'in_progress'],
    ['confirmed', 'cancelled'],
    ['in_progress', 'signed'],
    ['signed', 'credited'],
  ];

  return (
    <div className="module-page">
      <ModuleHero title={copy.modules.training} subtitle={copy.moduleSubs.training} image="/heroes/hero-training.jpeg" />
      <ModuleTabs
        tabs={[
          { id: 'overview', label: copy.tabs.trainingOverview },
          { id: 'programs', label: copy.tabs.trainingPrograms },
          { id: 'participants', label: copy.tabs.trainingParticipants },
          { id: 'schedule', label: copy.tabs.trainingSchedule },
          { id: 'sessions', label: copy.tabs.trainingSessions },
          { id: 'assessments', label: copy.tabs.trainingAssessments },
          { id: 'records', label: copy.tabs.trainingRecords },
        ]}
        active={tab}
        onChange={(id) => {
          setTab(id as Tab);
          setKind(null);
          setSub(
            id === 'programs'
              ? 'catalog'
              : id === 'participants'
                ? 'directory'
                : id === 'assessments'
                  ? 'evaluations'
                  : id === 'sessions'
                    ? 'execution'
                    : id === 'records'
                      ? 'documents'
                      : '',
          );
        }}
      />

      {tab === 'overview' ? (
        <>
          <p className="status">{formCopy.overviewNote}</p>
          <div className="metric-grid training-kpis">
            {(
              [
                ['activePrograms', overview?.activePrograms],
                ['activeParticipants', overview?.activeParticipants],
                ['upcomingSessions', overview?.upcomingSessions],
                ['expiredDocuments', overview?.expiredDocuments],
                ['aircraftCount', overview?.aircraftCount],
              ] as const
            ).map(([key, value]) => (
              <button
                key={key}
                type="button"
                className="metric-card"
                onClick={() =>
                  setTab(
                    key === 'activePrograms'
                      ? 'programs'
                      : key === 'activeParticipants'
                        ? 'participants'
                        : key === 'upcomingSessions'
                          ? 'schedule'
                          : key === 'expiredDocuments'
                            ? 'records'
                            : 'overview',
                  )
                }
              >
                <span className="metric-label">
                  <MetricIcon
                    name={
                      key === 'activePrograms'
                        ? 'program'
                        : key === 'activeParticipants'
                          ? 'people'
                          : key === 'upcomingSessions'
                            ? 'session'
                            : key === 'expiredDocuments'
                              ? 'expired'
                              : 'aircraft'
                    }
                  />
                  <span>{formCopy[key]}</span>
                </span>
                <strong className="metric-value">{value == null ? '—' : String(value)}</strong>
              </button>
            ))}
          </div>
          <p className="status">{formCopy.aircraftNote}</p>
          <DataPanel title={formCopy.upcomingTitle}>
            {upcoming.length === 0 ? (
              <p className="status">{copy.empty}</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{copy.columns.starts_at}</th>
                      <th>{copy.columns.title}</th>
                      <th>{copy.columns.course_title}</th>
                      <th>{copy.columns.status}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {upcoming.map((row) => (
                      <tr key={String(row.id)}>
                        <td>{String(row.starts_at ?? '—')}</td>
                        <td>{String(row.title ?? '')}</td>
                        <td>{String(row.course_title ?? '')}</td>
                        <td>{statusLabel[String(row.status)] ?? String(row.status)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </DataPanel>
          {canWrite ? (
            <div className="module-toolbar">
              <button type="button" onClick={() => start('quality')}>
                {formCopy.newQuality}
              </button>
            </div>
          ) : null}
          <DataPanel title={formCopy.qualityTitle}>
            {qualityNotes.length === 0 ? (
              <p className="status">{copy.empty}</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{copy.columns.title}</th>
                      <th>{copy.columns.responsible}</th>
                      <th>{copy.columns.due_on}</th>
                      <th>{copy.columns.status}</th>
                      {canWrite ? <th /> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {qualityNotes.map((row) => (
                      <tr key={String(row.id)}>
                        <td>{String(row.title ?? '')}</td>
                        <td>{String(row.owner ?? '—')}</td>
                        <td>{String(row.due_on ?? '—')}</td>
                        <td>{statusLabel[String(row.status)] ?? String(row.status)}</td>
                        {canWrite ? (
                          <td>
                            <button
                              type="button"
                              className="ghost btn-compact"
                              onClick={() => void changeStatus(`/training/quality/${row.id}/status`, 'closed')}
                            >
                              {formCopy.closeQuality}
                            </button>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </DataPanel>
        </>
      ) : null}

      {tab === 'programs' ? (
        <>
          <div className="module-tabs" role="tablist">
            {(
              [
                ['catalog', formCopy.catalog],
                ['courses', formCopy.courses],
                ['templates', formCopy.templates],
                ['materials', formCopy.materials],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" className={sub === id ? 'module-tab on' : 'module-tab'} onClick={() => { setSub(id); setKind(null); }}>
                {label}
              </button>
            ))}
          </div>
          {sub === 'catalog' ? (
            <Board
              locale={locale}
              token={token}
              reloadToken={reloadToken}
              path="/training/programs"
              title={formCopy.catalog}
              columns={['code', 'edition', 'title', 'audience', 'status']}
              labels={{ status: statusLabel, audience: { internal: formCopy.audienceInternal, external: formCopy.audienceExternal, both: formCopy.audienceBoth } }}
              canWrite={canWrite}
              createLabel={formCopy.newProgram}
              onCreate={() => start('program')}
              renderActions={actions('/training/programs', [
                ['draft', 'active'],
                ['active', 'archived'],
              ])}
            />
          ) : null}
          {sub === 'courses' ? (
            <Board
              locale={locale}
              token={token}
              reloadToken={reloadToken}
              path="/training/courses"
              title={formCopy.courses}
              columns={['code', 'title', 'program_title', 'starts_on', 'capacity', 'status']}
              labels={{ status: statusLabel }}
              canWrite={canWrite}
              createLabel={formCopy.newCourse}
              onCreate={() => start('course')}
              renderActions={actions('/training/courses', [
                ['draft', 'open'],
                ['draft', 'cancelled'],
                ['open', 'cancelled'],
              ])}
            />
          ) : null}
          {sub === 'templates' ? (
            <Board
              locale={locale}
              token={token}
              reloadToken={reloadToken}
              path="/training/templates"
              title={formCopy.templates}
              columns={['code', 'edition', 'title', 'program_title', 'status']}
              labels={{ status: statusLabel }}
              canWrite={canWrite}
              createLabel={formCopy.newTemplate}
              onCreate={() => start('template')}
              renderActions={actions('/training/templates', [
                ['draft', 'published'],
                ['published', 'archived'],
              ])}
            />
          ) : null}
          {sub === 'materials' ? (
            <Board
              locale={locale}
              token={token}
              reloadToken={reloadToken}
              path="/training/materials"
              title={formCopy.materials}
              columns={['title', 'edition', 'program_title', 'category', 'status']}
              labels={{ status: statusLabel }}
              canWrite={canWrite}
              createLabel={formCopy.newMaterial}
              onCreate={() => start('material')}
              renderActions={actions('/training/materials', [
                ['draft', 'published'],
                ['published', 'archived'],
              ])}
            />
          ) : null}
        </>
      ) : null}

      {tab === 'participants' ? (
        <>
          <div className="module-tabs" role="tablist">
            {(
              [
                ['directory', formCopy.directory],
                ['enrollments', formCopy.enrollments],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" className={sub === id ? 'module-tab on' : 'module-tab'} onClick={() => { setSub(id); setKind(null); }}>
                {label}
              </button>
            ))}
          </div>
          {sub === 'directory' ? (
            <Board
              locale={locale}
              token={token}
              reloadToken={reloadToken}
              path="/training/participants"
              title={formCopy.directory}
              columns={['code', 'full_name', 'type', 'email', 'status']}
              labels={{
                status: statusLabel,
                type: { internal: formCopy.typeInternal, external: formCopy.typeExternal },
              }}
              canWrite={canWrite}
              createLabel={formCopy.newParticipant}
              onCreate={() => start('participant')}
              renderActions={actions('/training/participants', [
                ['active', 'archived'],
                ['archived', 'active'],
              ])}
            />
          ) : (
            <Board
              locale={locale}
              token={token}
              reloadToken={reloadToken}
              path="/training/enrollments"
              title={formCopy.enrollments}
              columns={['participant_name', 'course_title', 'enrolled_on', 'status']}
              labels={{ status: statusLabel }}
              canWrite={canWrite}
              createLabel={formCopy.newEnrollment}
              onCreate={() => start('enrollment')}
              renderActions={actions('/training/enrollments', [
                ['pending', 'enrolled'],
                ['pending', 'withdrawn'],
                ['enrolled', 'withdrawn'],
              ])}
            />
          )}
        </>
      ) : null}

      {tab === 'schedule' ? (
        <Board
          locale={locale}
          token={token}
          reloadToken={reloadToken}
          path="/training/sessions"
          title={copy.tabs.trainingSchedule}
          columns={['title', 'course_title', 'activity', 'starts_at', 'status']}
          labels={{
            status: statusLabel,
            activity: activityLabels,
          }}
          canWrite={canWrite}
          createLabel={formCopy.newSession}
          onCreate={() => start('session')}
          renderActions={actions('/training/sessions', sessionActions)}
        />
      ) : null}

      {tab === 'sessions' ? (
        <>
          <p className="status">{formCopy.sessionsNote}</p>
          <div className="module-tabs" role="tablist">
            {(
              [
                ['execution', formCopy.execution],
                ['attendance', formCopy.attendance],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" className={sub === id ? 'module-tab on' : 'module-tab'} onClick={() => { setSub(id); setKind(null); }}>
                {label}
              </button>
            ))}
          </div>
          {sub === 'attendance' ? (
            <Board
              locale={locale}
              token={token}
              reloadToken={reloadToken}
              path="/training/attendance"
              title={formCopy.attendance}
              columns={['participant_name', 'session_title', 'state', 'minutes']}
              labels={{ state: attendanceLabels }}
              canWrite={canWrite}
              createLabel={formCopy.newAttendance}
              onCreate={() => start('attendance')}
            />
          ) : (
            <Board
              locale={locale}
              token={token}
              reloadToken={reloadToken}
              path="/training/sessions"
              title={copy.tabs.trainingSessions}
              columns={['title', 'course_title', 'activity', 'registration', 'instructor_name', 'starts_at', 'status']}
              labels={{
                status: statusLabel,
                activity: activityLabels,
              }}
              canWrite={canWrite}
              createLabel={formCopy.newSession}
              onCreate={() => start('session')}
              renderActions={actions('/training/sessions', sessionActions)}
            />
          )}
        </>
      ) : null}

      {tab === 'assessments' ? (
        <>
          <div className="module-tabs" role="tablist">
            {(
              [
                ['evaluations', formCopy.evaluations],
                ['ranking', formCopy.ranking],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" className={sub === id ? 'module-tab on' : 'module-tab'} onClick={() => { setSub(id); setKind(null); }}>
                {label}
              </button>
            ))}
          </div>
          {sub === 'ranking' ? (
            <>
              <p className="status">{formCopy.meritNote}</p>
              <Board
                locale={locale}
                token={token}
                reloadToken={reloadToken}
                path="/training/merit"
                title={formCopy.ranking}
                columns={['participant_name', 'course_title', 'score', 'attempt', 'passed']}
                canWrite={false}
                createLabel=""
                onCreate={() => undefined}
              />
            </>
          ) : (
            <Board
              locale={locale}
              token={token}
              reloadToken={reloadToken}
              path="/training/assessments"
              title={formCopy.evaluations}
              columns={['participant_name', 'template_title', 'attempt', 'score', 'outcome', 'status']}
              labels={{ status: statusLabel, outcome: outcomeLabels }}
              canWrite={canWrite}
              createLabel={formCopy.newAssessment}
              onCreate={() => start('assessment')}
              renderActions={(row) =>
                canWrite ? (
                  <div className="actions">
                    {String(row.status) === 'draft' || String(row.status) === 'scored' ? (
                      <button
                        type="button"
                        className="ghost btn-compact"
                        onClick={() => start('score', { assessmentId: String(row.id), score: String(row.score ?? '') })}
                      >
                        {formCopy.scoreAction}
                      </button>
                    ) : null}
                    {String(row.status) === 'scored' ? (
                      <button
                        type="button"
                        className="ghost btn-compact"
                        onClick={() => void changeStatus(`/training/assessments/${row.id}/status`, 'published')}
                      >
                        {formCopy.publish}
                      </button>
                    ) : null}
                  </div>
                ) : null
              }
            />
          )}
        </>
      ) : null}

      {tab === 'records' ? (
        <>
          <p className="status">{formCopy.certificateNote}</p>
          <div className="module-tabs" role="tablist">
            {(
              [
                ['documents', copy.tabs.trainingRecords],
                ['certificates', formCopy.certificates],
                ['credits', formCopy.credits],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" className={sub === id ? 'module-tab on' : 'module-tab'} onClick={() => { setSub(id); setKind(null); }}>
                {label}
              </button>
            ))}
          </div>
          {sub === 'certificates' ? (
            <Board
              locale={locale}
              token={token}
              reloadToken={reloadToken}
              path="/training/certificates"
              title={formCopy.certificates}
              columns={['participant_name', 'course_title', 'issued_on', 'status']}
              labels={{ status: statusLabel }}
              canWrite={canWrite}
              createLabel={formCopy.newCertificate}
              onCreate={() => start('certificate')}
              renderActions={actions('/training/certificates', [['draft', 'issued']])}
            />
          ) : null}
          {sub === 'credits' ? (
            <Board
              locale={locale}
              token={token}
              reloadToken={reloadToken}
              path="/training/credits"
              title={formCopy.credits}
              columns={['participant_name', 'session_title', 'activity', 'minutes', 'created_at']}
              labels={{ activity: activityLabels }}
              canWrite={false}
              createLabel=""
              onCreate={() => undefined}
            />
          ) : null}
          {sub === 'documents' ? (
            <Board
              locale={locale}
              token={token}
              reloadToken={reloadToken}
              path="/training/documents"
              title={copy.tabs.trainingRecords}
              columns={['participant_name', 'title', 'edition', 'expires_on', 'status']}
              labels={{ status: statusLabel }}
              canWrite={canWrite}
              createLabel={formCopy.newDocument}
              onCreate={() => start('document')}
              renderActions={actions('/training/documents', [
                ['draft', 'received'],
                ['received', 'review'],
                ['review', 'validated'],
                ['review', 'rejected'],
              ])}
            />
          ) : null}
        </>
      ) : null}

      <Modal
        open={kind != null}
        title={
          kind === 'program'
            ? formCopy.newProgram
            : kind === 'course'
              ? formCopy.newCourse
              : kind === 'participant'
                ? formCopy.newParticipant
                : kind === 'enrollment'
                  ? formCopy.newEnrollment
                  : kind === 'session'
                    ? formCopy.newSession
                    : kind === 'template'
                      ? formCopy.newTemplate
                      : kind === 'assessment'
                        ? formCopy.newAssessment
                        : kind === 'score'
                          ? formCopy.scoreSheet
                          : kind === 'material'
                            ? formCopy.newMaterial
                            : kind === 'attendance'
                              ? formCopy.newAttendance
                              : kind === 'certificate'
                                ? formCopy.newCertificate
                                : kind === 'quality'
                                  ? formCopy.newQuality
                                  : formCopy.newDocument
        }
        closeLabel={copy.cancel}
        onClose={() => setKind(null)}
      >
        {kind ? (
          <form className="stack" onSubmit={submit}>
            {kind === 'program' ? (
              <>
                <Field id="tr-code" label={formCopy.code} value={form.code} onChange={(v) => setField('code', v)} />
                <Field id="tr-edition" label={formCopy.edition} value={form.edition} onChange={(v) => setField('edition', v)} />
                <Field id="tr-title" label={formCopy.title} value={form.title} onChange={(v) => setField('title', v)} />
                <Select
                  id="tr-audience"
                  label={formCopy.audience}
                  value={form.audience}
                  onChange={(v) => setField('audience', v)}
                  options={[
                    ['internal', formCopy.audienceInternal],
                    ['external', formCopy.audienceExternal],
                    ['both', formCopy.audienceBoth],
                  ]}
                />
                <Field id="tr-resp" label={formCopy.responsible} value={form.responsible} onChange={(v) => setField('responsible', v)} required={false} />
                <Area id="tr-desc" label={formCopy.description} value={form.description} onChange={(v) => setField('description', v)} />
                <Area id="tr-req" label={formCopy.requirements} value={form.requirements} onChange={(v) => setField('requirements', v)} />
                <Area id="tr-end" label={formCopy.completionRules} value={form.completionRules} onChange={(v) => setField('completionRules', v)} />
              </>
            ) : null}
            {kind === 'course' ? (
              <>
                <Lookup
                  id="tr-program"
                  label={formCopy.program}
                  value={form.programId}
                  options={programs.map((row) => ({ value: String(row.id), label: `${row.code} · ${row.title}` }))}
                  emptyLabel={copy.empty}
                  onChange={(v) => setField('programId', v)}
                />
                <Field id="tr-ccode" label={formCopy.code} value={form.code} onChange={(v) => setField('code', v)} />
                <Field id="tr-ctitle" label={formCopy.title} value={form.title} onChange={(v) => setField('title', v)} />
                <Field id="tr-start" label={formCopy.startsOn} value={form.startsOn} onChange={(v) => setField('startsOn', v)} type="date" required={false} />
                <Field id="tr-endd" label={formCopy.endsOn} value={form.endsOn} onChange={(v) => setField('endsOn', v)} type="date" required={false} />
                <Field id="tr-cap" label={formCopy.capacity} value={form.capacity} onChange={(v) => setField('capacity', v)} type="number" />
                <Field id="tr-site" label={formCopy.site} value={form.site} onChange={(v) => setField('site', v)} required={false} />
              </>
            ) : null}
            {kind === 'participant' ? (
              <>
                <Select
                  id="tr-type"
                  label={formCopy.participantType}
                  value={form.type}
                  onChange={(v) => setField('type', v)}
                  options={[
                    ['internal', formCopy.typeInternal],
                    ['external', formCopy.typeExternal],
                  ]}
                />
                {form.type === 'internal' ? (
                  <Lookup
                    id="tr-worker"
                    label={formCopy.worker}
                    value={form.workerId}
                    options={crew.map((row) => ({ value: String(row.id), label: String(row.full_name) }))}
                    emptyLabel={copy.empty}
                    onChange={(v) => setField('workerId', v)}
                  />
                ) : (
                  <>
                    <Field id="tr-pname" label={copy.settingsForm.personName} value={form.fullName} onChange={(v) => setField('fullName', v)} />
                    <Field id="tr-pmail" label={copy.email} value={form.email} onChange={(v) => setField('email', v)} type="email" required={false} />
                  </>
                )}
                <Field id="tr-pcode" label={formCopy.code} value={form.code} onChange={(v) => setField('code', v)} />
                <Field id="tr-contact" label={formCopy.contact} value={form.contact} onChange={(v) => setField('contact', v)} required={false} />
                <Field id="tr-co" label={formCopy.company} value={form.company} onChange={(v) => setField('company', v)} required={false} />
              </>
            ) : null}
            {kind === 'enrollment' ? (
              <>
                <Lookup
                  id="tr-part"
                  label={formCopy.participant}
                  value={form.participantId}
                  options={participants.map((row) => ({ value: String(row.id), label: `${row.code} · ${row.full_name}` }))}
                  emptyLabel={copy.empty}
                  onChange={(v) => setField('participantId', v)}
                />
                <Lookup
                  id="tr-course"
                  label={formCopy.course}
                  value={form.courseId}
                  options={courses.map((row) => ({ value: String(row.id), label: `${row.code} · ${row.title}` }))}
                  emptyLabel={copy.empty}
                  onChange={(v) => setField('courseId', v)}
                />
                <Field id="tr-edate" label={formCopy.enrolledOn} value={form.enrolledOn} onChange={(v) => setField('enrolledOn', v)} type="date" required={false} />
              </>
            ) : null}
            {kind === 'session' ? (
              <>
                <Lookup
                  id="tr-scourse"
                  label={formCopy.course}
                  value={form.courseId}
                  options={courses.map((row) => ({ value: String(row.id), label: `${row.code} · ${row.title}` }))}
                  emptyLabel={copy.empty}
                  onChange={(v) => setField('courseId', v)}
                />
                <Field id="tr-stitle" label={formCopy.title} value={form.title} onChange={(v) => setField('title', v)} />
                <Select
                  id="tr-act"
                  label={formCopy.activity}
                  value={form.activity}
                  onChange={(v) => setField('activity', v)}
                  options={[
                    ['theory', formCopy.activityTheory],
                    ['practical_ground', formCopy.activityGround],
                    ['simulator', formCopy.activitySimulator],
                    ['flight', formCopy.activityFlight],
                  ]}
                />
                <Field id="tr-sstart" label={formCopy.startsAt} value={form.startsAt} onChange={(v) => setField('startsAt', v)} type="datetime-local" required={false} />
                <Field id="tr-send" label={formCopy.endsAt} value={form.endsAt} onChange={(v) => setField('endsAt', v)} type="datetime-local" required={false} />
                <Field id="tr-loc" label={formCopy.location} value={form.location} onChange={(v) => setField('location', v)} required={false} />
                <Lookup
                  id="tr-instructor"
                  label={formCopy.instructor}
                  value={form.instructorId}
                  options={crew.map((row) => ({ value: String(row.id), label: String(row.full_name ?? row.employee_code ?? row.id) }))}
                  emptyLabel={copy.empty}
                  onChange={(v) => setField('instructorId', v)}
                />
                <Lookup
                  id="tr-asset"
                  label={formCopy.trainingAsset}
                  value={form.aircraftId}
                  options={fleet.map((row) => ({
                    value: String(row.id),
                    label: `${row.registration ?? row.code ?? row.id}${row.kind === 'simulator' ? ' · sim' : ''}`,
                  }))}
                  emptyLabel={copy.empty}
                  onChange={(v) => setField('aircraftId', v)}
                />
                {form.activity === 'simulator' ? (
                  <>
                    <Field id="tr-simdev" label={formCopy.simDevice} value={form.simDevice} onChange={(v) => setField('simDevice', v)} required={false} />
                    <Field id="tr-simmin" label={formCopy.simMinutes} value={form.simMinutes} onChange={(v) => setField('simMinutes', v)} type="number" required={false} />
                    <Area id="tr-simnote" label={formCopy.simNote} value={form.simNote} onChange={(v) => setField('simNote', v)} />
                  </>
                ) : null}
                <Area id="tr-prep" label={formCopy.preparation} value={form.preparation} onChange={(v) => setField('preparation', v)} />
                <p className="status">{formCopy.sessionsNote}</p>
              </>
            ) : null}
            {kind === 'template' ? (
              <>
                <Lookup
                  id="tr-tprog"
                  label={formCopy.program}
                  value={form.programId}
                  options={programs.map((row) => ({ value: String(row.id), label: `${row.code} · ${row.title}` }))}
                  emptyLabel={copy.empty}
                  onChange={(v) => setField('programId', v)}
                />
                <Field id="tr-tcode" label={formCopy.code} value={form.code} onChange={(v) => setField('code', v)} />
                <Field id="tr-ted" label={formCopy.edition} value={form.edition} onChange={(v) => setField('edition', v)} />
                <Field id="tr-ttitle" label={formCopy.title} value={form.title} onChange={(v) => setField('title', v)} />
                <Field id="tr-min" label={formCopy.minimum} value={form.minimum} onChange={(v) => setField('minimum', v)} type="number" required={false} />
              </>
            ) : null}
            {kind === 'assessment' ? (
              <>
                <Lookup
                  id="tr-enr"
                  label={formCopy.enrollment}
                  value={form.enrollmentId}
                  options={enrollments.map((row) => ({
                    value: String(row.id),
                    label: `${row.participant_name} · ${row.course_title}`,
                  }))}
                  emptyLabel={copy.empty}
                  onChange={(v) => setField('enrollmentId', v)}
                />
                <Lookup
                  id="tr-tpl"
                  label={formCopy.template}
                  value={form.templateId}
                  options={templates
                    .filter((row) => String(row.status) === 'published')
                    .map((row) => ({ value: String(row.id), label: `${row.code} · ${row.title}` }))}
                  emptyLabel={copy.empty}
                  onChange={(v) => setField('templateId', v)}
                />
                <Field id="tr-att" label={formCopy.attempt} value={form.attempt} onChange={(v) => setField('attempt', v)} type="number" />
                <Area id="tr-obs" label={formCopy.observations} value={form.observations} onChange={(v) => setField('observations', v)} />
              </>
            ) : null}
            {kind === 'document' ? (
              <>
                <Lookup
                  id="tr-dpart"
                  label={formCopy.participant}
                  value={form.participantId}
                  options={participants.map((row) => ({ value: String(row.id), label: `${row.code} · ${row.full_name}` }))}
                  emptyLabel={copy.empty}
                  onChange={(v) => setField('participantId', v)}
                />
                <Field id="tr-dtitle" label={formCopy.title} value={form.title} onChange={(v) => setField('title', v)} />
                <Field id="tr-ded" label={formCopy.edition} value={form.edition} onChange={(v) => setField('edition', v)} />
                <Field id="tr-iss" label={formCopy.issuedOn} value={form.issuedOn} onChange={(v) => setField('issuedOn', v)} type="date" required={false} />
                <Field id="tr-exp" label={formCopy.expiresOn} value={form.expiresOn} onChange={(v) => setField('expiresOn', v)} type="date" required={false} />
                <Area id="tr-com" label={formCopy.comment} value={form.comment} onChange={(v) => setField('comment', v)} />
              </>
            ) : null}
            {kind === 'score' ? (
              <Field id="tr-score" label={formCopy.score} value={form.score} onChange={(v) => setField('score', v)} type="number" />
            ) : null}
            {kind === 'material' ? (
              <>
                <Lookup
                  id="tr-mprog"
                  label={formCopy.program}
                  value={form.programId}
                  options={programs.map((row) => ({ value: String(row.id), label: `${row.code} · ${row.title}` }))}
                  emptyLabel={copy.empty}
                  onChange={(v) => setField('programId', v)}
                />
                <Field id="tr-mtitle" label={formCopy.title} value={form.title} onChange={(v) => setField('title', v)} />
                <Field id="tr-med" label={formCopy.edition} value={form.edition} onChange={(v) => setField('edition', v)} />
                <Field id="tr-mcat" label={formCopy.category} value={form.category} onChange={(v) => setField('category', v)} required={false} />
                <Area id="tr-minst" label={formCopy.instructions} value={form.instructions} onChange={(v) => setField('instructions', v)} />
              </>
            ) : null}
            {kind === 'attendance' ? (
              <>
                <Lookup
                  id="tr-asess"
                  label={copy.tabs.trainingSessions}
                  value={form.sessionId}
                  options={sessions.map((row) => ({ value: String(row.id), label: `${row.title} · ${row.course_title ?? ''}` }))}
                  emptyLabel={copy.empty}
                  onChange={(v) => setField('sessionId', v)}
                />
                <Lookup
                  id="tr-aenr"
                  label={formCopy.enrollment}
                  value={form.enrollmentId}
                  options={enrollments.map((row) => ({
                    value: String(row.id),
                    label: `${row.participant_name} · ${row.course_title}`,
                  }))}
                  emptyLabel={copy.empty}
                  onChange={(v) => setField('enrollmentId', v)}
                />
                <Select
                  id="tr-astate"
                  label={formCopy.attendanceState}
                  value={form.state}
                  onChange={(v) => setField('state', v)}
                  options={[
                    ['present', formCopy.present],
                    ['absent', formCopy.absent],
                    ['late', formCopy.late],
                    ['excused', formCopy.excused],
                  ]}
                />
                <Field id="tr-amin" label={formCopy.minutes} value={form.minutes} onChange={(v) => setField('minutes', v)} type="number" required={false} />
              </>
            ) : null}
            {kind === 'certificate' ? (
              <>
                <p className="status">{formCopy.certificateNote}</p>
                <Lookup
                  id="tr-cpart"
                  label={formCopy.participant}
                  value={form.participantId}
                  options={participants.map((row) => ({ value: String(row.id), label: `${row.code} · ${row.full_name}` }))}
                  emptyLabel={copy.empty}
                  onChange={(v) => setField('participantId', v)}
                />
                <Lookup
                  id="tr-ccourse"
                  label={formCopy.course}
                  value={form.courseId}
                  options={courses.map((row) => ({ value: String(row.id), label: `${row.code} · ${row.title}` }))}
                  emptyLabel={copy.empty}
                  onChange={(v) => setField('courseId', v)}
                />
                <Area id="tr-cstmt" label={formCopy.statement} value={form.statement} onChange={(v) => setField('statement', v)} />
                <Field id="tr-ciss" label={formCopy.issuedOn} value={form.issuedOn} onChange={(v) => setField('issuedOn', v)} type="date" required={false} />
              </>
            ) : null}
            {kind === 'quality' ? (
              <>
                <Field id="tr-qtitle" label={formCopy.title} value={form.title} onChange={(v) => setField('title', v)} />
                <Field id="tr-qsrc" label={formCopy.source} value={form.source} onChange={(v) => setField('source', v)} required={false} />
                <Field id="tr-qown" label={formCopy.owner} value={form.owner} onChange={(v) => setField('owner', v)} required={false} />
                <Field id="tr-qdue" label={formCopy.dueOn} value={form.dueOn} onChange={(v) => setField('dueOn', v)} type="date" required={false} />
                <Area id="tr-qnotes" label={formCopy.qualityNotes} value={form.notes} onChange={(v) => setField('notes', v)} />
              </>
            ) : null}
            <div className="actions">
              <button type="button" className="ghost" onClick={() => setKind(null)}>
                {copy.cancel}
              </button>
              <button type="submit">{copy.save}</button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}

function Board({
  locale,
  token,
  reloadToken,
  path,
  title,
  columns,
  labels,
  canWrite,
  createLabel,
  onCreate,
  renderActions,
}: {
  locale: Locale;
  token: string;
  reloadToken: number;
  path: string;
  title?: string;
  columns: string[];
  labels?: Record<string, Record<string, string>>;
  canWrite: boolean;
  createLabel: string;
  onCreate: () => void;
  renderActions?: (row: Record<string, unknown>) => ReactNode;
}) {
  return (
    <>
      {canWrite ? (
        <div className="module-toolbar">
          <button type="button" onClick={onCreate}>
            {createLabel}
          </button>
        </div>
      ) : null}
      <DataPanel title={title || createLabel}>
        <PagedTable
          path={path}
          token={token}
          reloadToken={reloadToken}
          columns={columns}
          locale={locale}
          renderActions={renderActions}
          renderCell={
            labels
              ? (column, row) => {
                  const raw = String(row[column] ?? '');
                  if (labels[column]) return labels[column][raw] ?? raw;
                  return cellText(row[column]);
                }
              : undefined
          }
        />
      </DataPanel>
    </>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  type = 'text',
  required = true,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label htmlFor={id}>
      {label}
      <input id={id} type={type} value={value} required={required} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Area({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label htmlFor={id}>
      {label}
      <textarea id={id} rows={3} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Select({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) {
  return (
    <label htmlFor={id}>
      {label}
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function Lookup({
  id,
  label,
  value,
  options,
  emptyLabel,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  emptyLabel: string;
  onChange: (value: string) => void;
}) {
  return (
    <label htmlFor={id}>
      {label}
      <Autocomplete id={id} options={options} values={value ? [value] : []} emptyLabel={emptyLabel} onChange={(values) => onChange(values[0] ?? '')} />
    </label>
  );
}
