import { FormEvent, useEffect, useMemo, useState } from 'react';
import { api, apiItems, apiPage, LOOKUP_PAGE_SIZE, uploadFile } from '../api';
import { Locale, t } from '../i18n/catalog';
import { Autocomplete } from '../ui/Autocomplete';
import { ModuleHero, ModuleTabs, StatusPill } from '../ui/ModuleChrome';
import { Modal } from '../ui/Modal';
import { PagedTable } from '../ui/PagedTable';
import { FileField } from '../ui/FileField';
import { MetricIcon } from '../ui/MetricIcon';
import { scrollToOpenedSection } from '../ui/scroll-section';
import { cellText } from '../ui/table';
import {
  CALL_RESULTS,
  CALL_TYPES,
  emptyCallNoteForm,
  emptyMeetingForm,
  emptyMinutesForm,
  initials,
  meetingToForm,
  minutesToForm,
  nextMeetingTransitions,
  nextMinutesTransitions,
  toIso,
  utcWeekDays,
  utcWeekStart,
} from './communication/communication-utils';

type Tab = 'calls' | 'meetings' | 'minutes';
type MeetingForm = ReturnType<typeof emptyMeetingForm>;
type MinutesForm = ReturnType<typeof emptyMinutesForm>;
type CallForm = ReturnType<typeof emptyCallNoteForm>;
type Person = { email: string; name: string; duty: string; presence: string; self?: boolean };

type Props = {
  locale: Locale;
  token: string;
  reloadToken?: number;
  actorEmail: string;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
};

export function CommunicationPage({ locale, token, reloadToken = 0, actorEmail, onNotice, onError }: Props) {
  const copy = t(locale);
  const formCopy = copy.communicationForm;
  const [tab, setTab] = useState<Tab>('meetings');
  const [week, setWeek] = useState(0);
  const [epoch, setEpoch] = useState(0);
  const [people, setPeople] = useState<Person[]>([]);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [selectedEmail, setSelectedEmail] = useState<string | null>(null);
  const [meetings, setMeetings] = useState<Record<string, unknown>[]>([]);
  const [catalogMeetings, setCatalogMeetings] = useState<Record<string, unknown>[]>([]);
  const [selectedMeeting, setSelectedMeeting] = useState<Record<string, unknown> | null>(null);
  const [selectedMinutes, setSelectedMinutes] = useState<Record<string, unknown> | null>(null);
  const [showMeeting, setShowMeeting] = useState(false);
  const [editingMeetingId, setEditingMeetingId] = useState<string | null>(null);
  const [meetingForm, setMeetingForm] = useState<MeetingForm>(emptyMeetingForm());
  const [showMinutes, setShowMinutes] = useState(false);
  const [editingMinutesId, setEditingMinutesId] = useState<string | null>(null);
  const [minutesForm, setMinutesForm] = useState<MinutesForm>(emptyMinutesForm());
  const [minutesFile, setMinutesFile] = useState<File | null>(null);
  const [showCall, setShowCall] = useState(false);
  const [callForm, setCallForm] = useState<CallForm>(emptyCallNoteForm());
  const [rsvpNotes, setRsvpNotes] = useState('');
  const days = useMemo(() => utcWeekDays(week), [week]);
  const weekQuery = useMemo(() => {
    const start = utcWeekStart(week);
    const end = utcWeekStart(week + 1);
    return { weekStart: start.toISOString(), weekEnd: end.toISOString() };
  }, [week]);

  useEffect(() => {
    apiPage<Person>('/communication/directory', token, 1, search, LOOKUP_PAGE_SIZE, { function: role })
      .then((page) => setPeople(page.items ?? []))
      .catch(() => setPeople([]));
  }, [token, reloadToken, epoch, search, role]);

  useEffect(() => {
    apiPage('/communication/meetings', token, 1, '', LOOKUP_PAGE_SIZE, weekQuery)
      .then((page) => setMeetings(page.items ?? []))
      .catch(() => setMeetings([]));
  }, [token, reloadToken, epoch, weekQuery]);

  useEffect(() => {
    apiItems('/communication/meetings', token)
      .then(setCatalogMeetings)
      .catch(() => setCatalogMeetings([]));
  }, [token, reloadToken, epoch]);

  const contact = people.find((row) => row.email === selectedEmail) ?? null;
  const functions = [...new Set(people.map((row) => row.duty).filter(Boolean))];
  const personOptions = people.map((row) => ({
    value: row.email,
    label: row.duty ? `${row.name} · ${row.duty}` : row.name,
  }));
  const withLink = catalogMeetings.filter((row) => row.status === 'scheduled' && row.location_url);
  const answered = catalogMeetings.filter((row) => row.my_response).length;
  const me = actorEmail.toLowerCase();

  function refresh() {
    setEpoch((n) => n + 1);
  }

  async function loadMeeting(id: string) {
    try {
      const row = await api<Record<string, unknown>>(`/communication/meetings/${id}`, token);
      setSelectedMeeting(row);
      scrollToOpenedSection();
      return row;
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
      return null;
    }
  }

  async function loadMinutes(id: string) {
    try {
      const row = await api<Record<string, unknown>>(`/communication/minutes/${id}`, token);
      setSelectedMinutes(row);
      scrollToOpenedSection();
    } catch (err) {
      setSelectedMinutes(null);
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  function startMeeting() {
    setEditingMeetingId(null);
    setMeetingForm(emptyMeetingForm());
    setShowMeeting(true);
  }

  function startMinutes(from?: Record<string, unknown>) {
    setEditingMinutesId(null);
    const form = emptyMinutesForm();
    if (from) {
      form.meetingId = String(from.meeting_id ?? from.id ?? '');
      form.replacesId = String(from.id ?? '');
      form.title = String(from.title ?? '');
      form.attendees = Array.isArray(from.attendees) ? from.attendees.map((item) => String(item)) : [];
      form.meaning = String(from.meaning ?? 'read_acknowledgment');
    }
    setMinutesForm(form);
    setMinutesFile(null);
    setShowMinutes(true);
  }

  async function submitMeeting(event: FormEvent) {
    event.preventDefault();
    const startsAt = toIso(meetingForm.startsAt);
    const endsAt = toIso(meetingForm.endsAt);
    if (!startsAt || !endsAt) return;
    const body = {
      title: meetingForm.title,
      startsAt,
      endsAt,
      timeZone: meetingForm.timeZone,
      agenda: meetingForm.agenda,
      description: meetingForm.description || null,
      status: meetingForm.status,
      provider: meetingForm.provider,
      locationUrl: meetingForm.locationUrl || null,
      participants: meetingForm.participants,
    };
    try {
      if (editingMeetingId) {
        await api(`/communication/meetings/${editingMeetingId}`, token, { method: 'PUT', body: JSON.stringify(body) });
        onNotice(copy.saved);
      } else {
        await api('/communication/meetings', token, { method: 'POST', body: JSON.stringify(body) });
        onNotice(copy.created);
      }
      setShowMeeting(false);
      refresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function submitMinutes(event: FormEvent) {
    event.preventDefault();
    const body = {
      meetingId: minutesForm.meetingId,
      title: minutesForm.title,
      attendees: minutesForm.attendees,
      absent: minutesForm.absent || null,
      topics: minutesForm.topics,
      agreements: minutesForm.agreements,
      actions: minutesForm.actions || null,
      meaning: minutesForm.meaning,
      replacesId: minutesForm.replacesId || null,
    };
    try {
      let id = editingMinutesId;
      if (id) {
        await api(`/communication/minutes/${id}`, token, { method: 'PUT', body: JSON.stringify(body) });
        onNotice(copy.saved);
      } else {
        const created = await api<{ id: string }>('/communication/minutes', token, {
          method: 'POST',
          body: JSON.stringify(body),
        });
        id = created.id;
        onNotice(copy.created);
      }
      if (id && minutesFile) {
        const data = new FormData();
        data.set('file', minutesFile);
        data.set('module', 'communication');
        data.set('entityId', id);
        await uploadFile('/files', token, data);
      }
      setShowMinutes(false);
      refresh();
      if (id) await loadMinutes(id);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function submitCall(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/communication/call-notes', token, {
        method: 'POST',
        body: JSON.stringify({
          title: callForm.title,
          participants: callForm.participants,
          callType: callForm.callType,
          result: callForm.result,
          contextRef: callForm.contextRef || null,
          notes: callForm.notes || null,
        }),
      });
      onNotice(copy.created);
      setShowCall(false);
      setCallForm(emptyCallNoteForm());
      refresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function transitionMeeting(id: string, status: string) {
    try {
      await api(`/communication/meetings/${id}/transition`, token, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      onNotice(copy.saved);
      refresh();
      await loadMeeting(id);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function rsvp(id: string, response: 'accepted' | 'declined') {
    try {
      await api(`/communication/meetings/${id}/response`, token, {
        method: 'POST',
        body: JSON.stringify({ response, notes: rsvpNotes || null }),
      });
      onNotice(copy.saved);
      setRsvpNotes('');
      refresh();
      await loadMeeting(id);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function transitionMinutes(id: string, status: string) {
    try {
      await api(`/communication/minutes/${id}/transition`, token, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      onNotice(copy.saved);
      refresh();
      await loadMinutes(id);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function acknowledge(id: string, meaning: string) {
    try {
      await api(`/communication/minutes/${id}/acknowledgments`, token, {
        method: 'POST',
        body: JSON.stringify({ meaning }),
      });
      onNotice(formCopy.ackRecorded);
      await loadMinutes(id);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  const personName = (email: string) => people.find((row) => row.email.toLowerCase() === email.toLowerCase())?.name || email;

  return (
    <div className="module-page communication-module">
      <ModuleHero title={copy.modules.communication} subtitle={copy.moduleSubs.communication} image="/heroes/hero-communication.jpeg" />
      <ModuleTabs
        tabs={[
          { id: 'calls', label: copy.tabs.commCalls },
          { id: 'meetings', label: copy.tabs.commMeetings },
          { id: 'minutes', label: copy.tabs.commMinutes },
        ]}
        active={tab}
        onChange={(id) => {
          setTab(id as Tab);
          setSelectedMeeting(null);
          setSelectedMinutes(null);
          setShowMeeting(false);
          setShowMinutes(false);
          setShowCall(false);
          setEditingMeetingId(null);
          setEditingMinutesId(null);
        }}
      />

      {tab === 'calls' ? (
        <div className="comm-layout">
          <aside className="panel-light">
            <h2>{formCopy.directoryTitle}</h2>
            <label className="sr-only" htmlFor="comm-search">
              {formCopy.searchPeople}
            </label>
            <input
              id="comm-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={formCopy.searchPeople}
            />
            <select value={role} onChange={(event) => setRole(event.target.value)} aria-label={formCopy.allFunctions}>
              <option value="">{formCopy.allFunctions}</option>
              {functions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <div className="comm-directory">
              {people.map((person) => (
                <button
                  key={person.email}
                  type="button"
                  className={`comm-contact${selectedEmail === person.email ? ' on' : ''}`}
                  onClick={() => setSelectedEmail(person.email)}
                >
                  <span className="comm-avatar" aria-hidden="true">
                    {initials(person.name)}
                  </span>
                  <span>
                    <b>{person.name}</b>
                    <small>{person.duty || '—'}</small>
                    <small>{formCopy.presenceUnknown}</small>
                  </span>
                </button>
              ))}
              {!people.length ? <p className="status">{formCopy.emptyDirectory}</p> : null}
            </div>
          </aside>
          <div>
            <section className="panel-light">
              <h2>{contact ? contact.name : formCopy.coordinationTitle}</h2>
              <div className="comm-video">
                <div className="comm-video-icon" aria-hidden="true" />
                <h3>{formCopy.noCallTitle}</h3>
                <p>{formCopy.noCallBody}</p>
              </div>
              <div className="wk-actions">
                <button type="button" disabled>
                  {formCopy.callPending}
                </button>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => {
                    setCallForm({
                      ...emptyCallNoteForm(),
                      participants: contact ? [contact.email] : [],
                    });
                    setShowCall(true);
                  }}
                >
                  {formCopy.recordCoordination}
                </button>
              </div>
              <p className="status">{formCopy.wifiNote}</p>
              {withLink.map((row) => (
                <p key={String(row.id)}>
                  <a href={String(row.location_url)} target="_blank" rel="noopener noreferrer">
                    {formCopy.openProvider} · {cellText(row.title)}
                  </a>
                </p>
              ))}
            </section>
            <section className="panel-light">
              <h3>{formCopy.callHistory}</h3>
              <PagedTable
                path="/communication/call-notes"
                token={token}
                reloadToken={reloadToken + epoch}
                columns={['title', 'call_type', 'result', 'created_at']}
                locale={locale}
              />
            </section>
          </div>
        </div>
      ) : null}

      {tab === 'meetings' ? (
        <>
          <div className="comm-kpis" role="group" aria-label={copy.tabs.commMeetings}>
            <article>
              <b>{catalogMeetings.length}</b>
              <span className="metric-label">
                <MetricIcon name="meeting" />
                <span>{formCopy.myMeetings}</span>
              </span>
            </article>
            <article>
              <b>{withLink.length}</b>
              <span className="metric-label">
                <MetricIcon name="link" />
                <span>{formCopy.scheduledWithLink}</span>
              </span>
            </article>
            <article>
              <b>{answered}</b>
              <span className="metric-label">
                <MetricIcon name="answered" />
                <span>{formCopy.invitationsAnswered}</span>
              </span>
            </article>
            <article>
              <b>{formCopy.aiNotConfigured}</b>
              <span className="metric-label">
                <MetricIcon name="ai" />
                <span>{formCopy.aiKpi}</span>
              </span>
            </article>
          </div>
          <section className="panel-light">
            <div className="crew-ficha-head">
              <h2>{formCopy.weekAgenda}</h2>
              <div className="wk-actions">
                <button type="button" className="ghost btn-compact" onClick={() => setWeek((n) => n - 1)} aria-label={formCopy.prevWeek}>
                  ‹
                </button>
                <button type="button" className="ghost btn-compact" onClick={() => setWeek(0)}>
                  {formCopy.thisWeek}
                </button>
                <button type="button" className="ghost btn-compact" onClick={() => setWeek((n) => n + 1)} aria-label={formCopy.nextWeek}>
                  ›
                </button>
                <button type="button" className="btn-compact" onClick={startMeeting}>
                  {formCopy.prepareMeeting}
                </button>
              </div>
            </div>
            <div className="comm-calendar">
              {days.map((day) => {
                const key = day.toISOString().slice(0, 10);
                const items = meetings.filter(
                  (row) => String(row.starts_at).slice(0, 10) === key && row.status !== 'cancelled',
                );
                return (
                  <div key={key}>
                    <small>
                      {day.toLocaleDateString(locale === 'es' ? 'es' : 'en', {
                        timeZone: 'UTC',
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </small>
                    {items.map((row) => (
                      <button key={String(row.id)} type="button" onClick={() => void loadMeeting(String(row.id))}>
                        {cellText(row.title)}
                        <small>
                          {String(row.starts_at).slice(11, 16)} — {String(row.ends_at).slice(11, 16)} UTC
                        </small>
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>
            <p className="status">{formCopy.noticeNoEmail}</p>
          </section>
          {selectedMeeting ? (
            <section className="panel-light" data-opened-section>
              <div className="crew-ficha-head">
                <div>
                  <h3>{cellText(selectedMeeting.title)}</h3>
                  <StatusPill status={meetingStatusLabel(copy, String(selectedMeeting.status))} />
                </div>
                <div className="wk-actions">
                  {String(selectedMeeting.status) === 'draft' && String(selectedMeeting.organizer_email).toLowerCase() === me ? (
                    <button
                      type="button"
                      className="ghost btn-compact"
                      onClick={() => {
                        setEditingMeetingId(String(selectedMeeting.id));
                        setMeetingForm(meetingToForm(selectedMeeting));
                        setShowMeeting(true);
                      }}
                    >
                      {copy.save}
                    </button>
                  ) : null}
                  {nextMeetingTransitions(String(selectedMeeting.status)).map((status) => (
                    <button
                      key={status}
                      type="button"
                      className="btn-compact"
                      onClick={() => void transitionMeeting(String(selectedMeeting.id), status)}
                    >
                      {meetingActionLabel(copy, status)}
                    </button>
                  ))}
                </div>
              </div>
              <p>
                {cellText(selectedMeeting.starts_at)} — {cellText(selectedMeeting.ends_at)} · {cellText(selectedMeeting.time_zone)}
              </p>
              <p>{cellText(selectedMeeting.agenda)}</p>
              <p className="status">{formCopy.rsvpHint}</p>
              {String(selectedMeeting.status) === 'scheduled' &&
              Array.isArray(selectedMeeting.participants) &&
              selectedMeeting.participants.some((item) => String(item).toLowerCase() === me) ? (
                <form
                  className="stack"
                  onSubmit={(event) => {
                    event.preventDefault();
                  }}
                >
                  <label htmlFor="rsvp-notes">{formCopy.rsvpNotes}</label>
                  <input id="rsvp-notes" value={rsvpNotes} onChange={(event) => setRsvpNotes(event.target.value)} />
                  <div className="wk-actions">
                    <button type="button" onClick={() => void rsvp(String(selectedMeeting.id), 'accepted')}>
                      {formCopy.rsvpAccept}
                    </button>
                    <button type="button" className="ghost" onClick={() => void rsvp(String(selectedMeeting.id), 'declined')}>
                      {formCopy.rsvpDecline}
                    </button>
                  </div>
                </form>
              ) : null}
              {selectedMeeting.location_url ? (
                <p>
                  <a href={String(selectedMeeting.location_url)} target="_blank" rel="noopener noreferrer">
                    {formCopy.openProvider}
                  </a>
                </p>
              ) : null}
              <p className="status">{formCopy.privacyNote}</p>
            </section>
          ) : (
            <p className="status">{formCopy.emptyMeeting}</p>
          )}
          <PagedTable
            path="/communication/meetings"
            token={token}
            reloadToken={reloadToken + epoch}
            columns={['title', 'starts_at', 'ends_at', 'status', 'provider', 'my_response']}
            locale={locale}
            onOpen={(id) => void loadMeeting(id)}
            selectedId={selectedMeeting ? String(selectedMeeting.id) : null}
            renderCell={(column, row) =>
              column === 'status' ? (
                <StatusPill status={meetingStatusLabel(copy, String(row.status))} />
              ) : column === 'my_response' ? (
                row.my_response ? rsvpLabel(copy, String(row.my_response)) : formCopy.noResponse
              ) : (
                cellText(row[column])
              )
            }
          />
        </>
      ) : null}

      {tab === 'minutes' ? (
        <div className="comm-layout">
          <section className="panel-light">
            <div className="crew-ficha-head">
              <h2>{copy.tabs.commMinutes}</h2>
              <button type="button" className="btn-compact" onClick={() => startMinutes()}>
                {formCopy.writeMinutes}
              </button>
            </div>
            <p className="status">{formCopy.minutesIntro}</p>
            <PagedTable
              path="/communication/minutes"
              token={token}
              reloadToken={reloadToken + epoch}
              columns={['title', 'meeting_title', 'status', 'meaning', 'revision']}
              locale={locale}
              onOpen={(id) => void loadMinutes(id)}
              selectedId={selectedMinutes ? String(selectedMinutes.id) : null}
              renderCell={(column, row) =>
                column === 'status' ? <StatusPill status={minutesStatusLabel(copy, String(row.status))} /> : cellText(row[column])
              }
            />
          </section>
          <aside className="panel-light" data-opened-section={selectedMinutes ? '' : undefined}>
            <h3>{formCopy.participants}</h3>
            {selectedMinutes ? (
              <>
                <h2>{cellText(selectedMinutes.title)}</h2>
                <StatusPill status={minutesStatusLabel(copy, String(selectedMinutes.status))} />
                <p>{formCopy.sourceManual}</p>
                {String(selectedMinutes.content_hash) ? (
                  <p className="status">
                    {formCopy.hash}: {String(selectedMinutes.content_hash).slice(0, 12)}…
                  </p>
                ) : null}
                {(Array.isArray(selectedMinutes.attendees) ? selectedMinutes.attendees : []).map((email) => {
                  const ack = ((selectedMinutes.acknowledgments as Record<string, unknown>[]) ?? []).find(
                    (row) => String(row.author_email).toLowerCase() === String(email).toLowerCase(),
                  );
                  return (
                    <div key={String(email)} className="comm-contact">
                      <span>
                        <b>{String(email).toLowerCase() === me ? formCopy.me : personName(String(email))}</b>
                        <small>{ack ? formCopy.ackRecorded : formCopy.ackMissing}</small>
                      </span>
                    </div>
                  );
                })}
                {String(selectedMinutes.status) === 'pending_acknowledgments' &&
                Array.isArray(selectedMinutes.attendees) &&
                selectedMinutes.attendees.some((item) => String(item).toLowerCase() === me) &&
                !((selectedMinutes.acknowledgments as Record<string, unknown>[]) ?? []).some(
                  (row) => String(row.author_email).toLowerCase() === me,
                ) ? (
                  <button
                    type="button"
                    onClick={() => void acknowledge(String(selectedMinutes.id), String(selectedMinutes.meaning))}
                  >
                    {String(selectedMinutes.meaning) === 'content_agreement' ? formCopy.confirmAgree : formCopy.confirmRead}
                  </button>
                ) : null}
                <div className="wk-actions">
                  {nextMinutesTransitions(String(selectedMinutes.status)).map((status) => (
                    <button
                      key={status}
                      type="button"
                      className="btn-compact"
                      onClick={() => void transitionMinutes(String(selectedMinutes.id), status)}
                    >
                      {minutesActionLabel(copy, status)}
                    </button>
                  ))}
                  {['pending_acknowledgments', 'under_review', 'superseded'].includes(String(selectedMinutes.status)) ? (
                    <button type="button" className="ghost btn-compact" onClick={() => startMinutes(selectedMinutes)}>
                      {formCopy.newVersion}
                    </button>
                  ) : null}
                  {String(selectedMinutes.status) !== 'pending_acknowledgments' &&
                  String(selectedMinutes.status) !== 'superseded' &&
                  String(selectedMinutes.author_email ?? '').toLowerCase() === me ? (
                    <button
                      type="button"
                      className="ghost btn-compact"
                      onClick={() => {
                        setEditingMinutesId(String(selectedMinutes.id));
                        setMinutesForm(minutesToForm(selectedMinutes));
                        setMinutesFile(null);
                        setShowMinutes(true);
                      }}
                    >
                      {copy.save}
                    </button>
                  ) : null}
                </div>
              </>
            ) : (
              <p className="status">{formCopy.emptyMinutes}</p>
            )}
          </aside>
        </div>
      ) : null}

      <Modal
        open={showMeeting}
        title={editingMeetingId ? copy.save : formCopy.prepareMeeting}
        closeLabel={copy.cancel}
        onClose={() => setShowMeeting(false)}
        dialogClassName="modal-dialog-wide"
      >
        <form className="stack ac-form" onSubmit={submitMeeting}>
          <p className="status">{formCopy.noticeNoEmail}</p>
          <label htmlFor="meet-title">{copy.columns.title}</label>
          <input id="meet-title" value={meetingForm.title} onChange={(event) => setMeetingForm({ ...meetingForm, title: event.target.value })} required />
          <label htmlFor="meet-start">{formCopy.when}</label>
          <input id="meet-start" type="datetime-local" value={meetingForm.startsAt} onChange={(event) => setMeetingForm({ ...meetingForm, startsAt: event.target.value })} required />
          <label htmlFor="meet-end">{formCopy.ends}</label>
          <input id="meet-end" type="datetime-local" value={meetingForm.endsAt} onChange={(event) => setMeetingForm({ ...meetingForm, endsAt: event.target.value })} required />
          <label htmlFor="meet-zone">{formCopy.timeZone}</label>
          <input id="meet-zone" value={meetingForm.timeZone} onChange={(event) => setMeetingForm({ ...meetingForm, timeZone: event.target.value })} required />
          <label htmlFor="meet-agenda">{formCopy.agenda}</label>
          <textarea id="meet-agenda" rows={4} value={meetingForm.agenda} onChange={(event) => setMeetingForm({ ...meetingForm, agenda: event.target.value })} required />
          <label htmlFor="meet-desc">{copy.columns.description}</label>
          <textarea id="meet-desc" rows={2} value={meetingForm.description} onChange={(event) => setMeetingForm({ ...meetingForm, description: event.target.value })} />
          <label htmlFor="meet-people">{formCopy.participants}</label>
          <Autocomplete
            id="meet-people"
            multiple
            options={personOptions}
            values={meetingForm.participants}
            placeholder={formCopy.participants}
            emptyLabel={copy.empty}
            onChange={(values) => setMeetingForm({ ...meetingForm, participants: values })}
          />
          <label htmlFor="meet-provider">{formCopy.provider}</label>
          <select id="meet-provider" value={meetingForm.provider} onChange={(event) => setMeetingForm({ ...meetingForm, provider: event.target.value })}>
            <option value="unconfigured">{formCopy.providerNone}</option>
            <option value="teams">{formCopy.providerTeams}</option>
            <option value="zoom">{formCopy.providerZoom}</option>
            <option value="meet">{formCopy.providerMeet}</option>
          </select>
          <label htmlFor="meet-url">{formCopy.link}</label>
          <input id="meet-url" type="url" value={meetingForm.locationUrl} onChange={(event) => setMeetingForm({ ...meetingForm, locationUrl: event.target.value })} />
          <div className="magic-filters" role="group" aria-label={copy.columns.status}>
            {(
              [
                ['draft', formCopy.statusDraft],
                ['scheduled', formCopy.statusScheduled],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`magic-chip${meetingForm.status === value ? ' is-on' : ''}`}
                onClick={() => setMeetingForm({ ...meetingForm, status: value })}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setShowMeeting(false)}>
              {copy.cancel}
            </button>
            <button type="submit">{editingMeetingId ? copy.save : formCopy.prepareMeeting}</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={showMinutes}
        title={editingMinutesId ? copy.save : formCopy.writeMinutes}
        closeLabel={copy.cancel}
        onClose={() => setShowMinutes(false)}
        dialogClassName="modal-dialog-wide"
      >
        <form className="stack ac-form" onSubmit={submitMinutes}>
          <p className="status">{formCopy.effect}</p>
          <label htmlFor="min-meeting">{formCopy.prepareMeeting}</label>
          <Autocomplete
            id="min-meeting"
            options={catalogMeetings.map((row) => ({ value: String(row.id), label: String(row.title ?? '') }))}
            values={minutesForm.meetingId ? [minutesForm.meetingId] : []}
            placeholder={formCopy.prepareMeeting}
            emptyLabel={copy.empty}
            onChange={(values) => setMinutesForm({ ...minutesForm, meetingId: values[0] ?? '' })}
          />
          <label htmlFor="min-title">{copy.columns.title}</label>
          <input id="min-title" value={minutesForm.title} onChange={(event) => setMinutesForm({ ...minutesForm, title: event.target.value })} required />
          <label htmlFor="min-att">{formCopy.attendees}</label>
          <Autocomplete
            id="min-att"
            multiple
            options={personOptions}
            values={minutesForm.attendees}
            placeholder={formCopy.attendees}
            emptyLabel={copy.empty}
            onChange={(values) => setMinutesForm({ ...minutesForm, attendees: values })}
          />
          <label htmlFor="min-abs">{formCopy.absent}</label>
          <textarea id="min-abs" rows={2} value={minutesForm.absent} onChange={(event) => setMinutesForm({ ...minutesForm, absent: event.target.value })} />
          <label htmlFor="min-topics">{formCopy.topics}</label>
          <textarea id="min-topics" rows={3} value={minutesForm.topics} onChange={(event) => setMinutesForm({ ...minutesForm, topics: event.target.value })} required />
          <label htmlFor="min-agr">{formCopy.agreements}</label>
          <textarea id="min-agr" rows={3} value={minutesForm.agreements} onChange={(event) => setMinutesForm({ ...minutesForm, agreements: event.target.value })} required />
          <label htmlFor="min-act">{formCopy.actions}</label>
          <textarea id="min-act" rows={2} value={minutesForm.actions} onChange={(event) => setMinutesForm({ ...minutesForm, actions: event.target.value })} />
          <label htmlFor="min-mean">{formCopy.meaning}</label>
          <select id="min-mean" value={minutesForm.meaning} onChange={(event) => setMinutesForm({ ...minutesForm, meaning: event.target.value })}>
            <option value="read_acknowledgment">{formCopy.meaningRead}</option>
            <option value="content_agreement">{formCopy.meaningAgree}</option>
          </select>
          <label htmlFor="min-file">{formCopy.file}</label>
          <FileField id="min-file" file={minutesFile} locale={locale} onChange={setMinutesFile} />
          <p className="status">{formCopy.fileHint}</p>
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setShowMinutes(false)}>
              {copy.cancel}
            </button>
            <button type="submit" disabled={!minutesForm.meetingId}>
              {editingMinutesId ? copy.save : formCopy.writeMinutes}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={showCall} title={formCopy.recordCoordination} closeLabel={copy.cancel} onClose={() => setShowCall(false)}>
        <form className="stack" onSubmit={submitCall}>
          <label htmlFor="call-title">{copy.columns.title}</label>
          <input id="call-title" value={callForm.title} onChange={(event) => setCallForm({ ...callForm, title: event.target.value })} required />
          <label htmlFor="call-people">{formCopy.participants}</label>
          <Autocomplete
            id="call-people"
            multiple
            options={personOptions}
            values={callForm.participants}
            placeholder={formCopy.participants}
            emptyLabel={copy.empty}
            onChange={(values) => setCallForm({ ...callForm, participants: values })}
          />
          <label htmlFor="call-type">{formCopy.callType}</label>
          <select id="call-type" value={callForm.callType} onChange={(event) => setCallForm({ ...callForm, callType: event.target.value })}>
            {CALL_TYPES.map((value) => (
              <option key={value} value={value}>
                {value === 'audio' ? formCopy.callAudio : formCopy.callVideo}
              </option>
            ))}
          </select>
          <label htmlFor="call-result">{formCopy.callResult}</label>
          <select id="call-result" value={callForm.result} onChange={(event) => setCallForm({ ...callForm, result: event.target.value })}>
            {CALL_RESULTS.map((value) => (
              <option key={value} value={value}>
                {value === 'not_connected'
                  ? formCopy.resultNotConnected
                  : value === 'cancelled'
                    ? formCopy.resultCancelled
                    : formCopy.resultReported}
              </option>
            ))}
          </select>
          <label htmlFor="call-ctx">{formCopy.context}</label>
          <input id="call-ctx" value={callForm.contextRef} onChange={(event) => setCallForm({ ...callForm, contextRef: event.target.value })} />
          <label htmlFor="call-notes">{copy.columns.notes}</label>
          <textarea id="call-notes" rows={3} value={callForm.notes} onChange={(event) => setCallForm({ ...callForm, notes: event.target.value })} />
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setShowCall(false)}>
              {copy.cancel}
            </button>
            <button type="submit">{formCopy.recordCoordination}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function meetingStatusLabel(copy: ReturnType<typeof t>, status: string) {
  if (status === 'scheduled') return copy.communicationForm.statusScheduled;
  if (status === 'cancelled') return copy.communicationForm.statusCancelled;
  if (status === 'ended') return copy.communicationForm.statusEnded;
  return copy.communicationForm.statusDraft;
}

function meetingActionLabel(copy: ReturnType<typeof t>, status: string) {
  if (status === 'scheduled') return copy.communicationForm.schedule;
  if (status === 'cancelled') return copy.communicationForm.cancelMeeting;
  return copy.communicationForm.markEnded;
}

function minutesStatusLabel(copy: ReturnType<typeof t>, status: string) {
  if (status === 'under_review') return copy.communicationForm.minutesUnderReview;
  if (status === 'pending_acknowledgments') return copy.communicationForm.minutesPending;
  if (status === 'superseded') return copy.communicationForm.minutesSuperseded;
  return copy.communicationForm.minutesDraft;
}

function minutesActionLabel(copy: ReturnType<typeof t>, status: string) {
  if (status === 'under_review') return copy.communicationForm.submitReview;
  if (status === 'pending_acknowledgments') return copy.communicationForm.freeze;
  if (status === 'draft') return copy.communicationForm.backToDraft;
  return copy.communicationForm.minutesSuperseded;
}

function rsvpLabel(copy: ReturnType<typeof t>, value: string) {
  if (value === 'accepted') return copy.communicationForm.accepted;
  if (value === 'declined') return copy.communicationForm.declined;
  return copy.communicationForm.noResponse;
}
