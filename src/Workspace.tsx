import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  api,
  apiItems,
  Branding,
  capabilitiesOf,
  downloadAuthorized,
  fetchStoredFileBlob,
  SessionCapabilities,
  SessionUser,
  sessionProfiles,
  uploadFile,
} from './api';
import { Locale, t } from './i18n/catalog';
import { LocaleFlagMenu } from './LoginScreen';
import { HomePage } from './HomePage';
import { AircraftPage } from './modules/AircraftPage';
import { CommunicationPage } from './modules/CommunicationPage';
import { type AssignmentSave, CrewDocumentForm, CrewPage, type WorkerFocus, WorkerForm } from './modules/CrewPage';
import { standbyShifts, type DutyOverlap, type FlightTeamBody, type StandbySlotPreview } from './modules/crew/crew-duty';
import { dayKeyLocal, operationalDayKey, shiftAssignmentToDay } from './modules/crew/crew-schedule-roster';
import { documentCategoryLabel } from './modules/crew/CrewDataPanel';
import { defaultCrewDocumentTitle, parseCrewEndorsements } from './modules/crew/crew-utils';
import { FlightForm, FlightsPage } from './modules/FlightsPage';
import { LibraryPage } from './modules/LibraryPage';
import { MaintenancePage } from './modules/MaintenancePage';
import { OperationsPage } from './modules/OperationsPage';
import { PresentationPrefs, SettingsPage } from './modules/SettingsPage';
import { SmsPage } from './modules/SmsPage';
import { TrainingPage } from './modules/TrainingPage';
import { NavIcon } from './navIcons';
import { FilePreviewModal } from './ui/FilePreviewModal';
import { useConfirm } from './ui/useConfirm';
import { DetailPanel } from './ui/table';

type ModuleId =
  | 'home'
  | 'crew'
  | 'aircraft'
  | 'flights'
  | 'operations'
  | 'maintenance'
  | 'sms'
  | 'communication'
  | 'library'
  | 'training'
  | 'settings';

const MAIN_NAV: ModuleId[] = [
  'home',
  'crew',
  'aircraft',
  'flights',
  'operations',
  'maintenance',
  'sms',
  'communication',
  'library',
  'training',
];

const emptyFlight = (): FlightForm => ({
  code: '',
  aircraftId: '',
  flightDate: '',
  origin: '',
  destination: '',
  eobt: '',
  status: 'planned',
});

const emptyCrewDocument = (category = 'identity'): CrewDocumentForm => ({
  category,
  title: '',
  documentNumber: '',
  issuer: '',
  expiresOn: '',
  effectiveOn: '',
  privateNote: '',
  status: 'current',
  country: '',
  authority: '',
  classification: '',
  noExpiryReason: '',
  endorsements: category === 'license' ? [{ model: '', dutyRole: '' }] : [],
  replacesId: '',
});

const emptyWorker = (): WorkerForm => ({
  employeeCode: '',
  fullName: '',
  position: '',
  base: '',
  team: 'operations',
  email: '',
  status: 'active',
  licenseNumber: '',
  licenseExpires: '',
  medicalExpires: '',
  uniformShirt: '',
  uniformPants: '',
  uniformShoes: '',
});

type Props = {
  token: string;
  user: SessionUser;
  modules: string[];
  capabilities?: SessionCapabilities;
  tenant: { slug: string; name: string; database?: string };
  branding: Branding | null;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onLogout: () => void;
};

export function Workspace({
  token,
  user,
  modules,
  capabilities,
  tenant,
  branding,
  locale,
  onLocaleChange,
  onLogout,
}: Props) {
  const copy = t(locale);
  const { confirm, dialog: confirmDialog } = useConfirm();
  const visibleMain = MAIN_NAV.filter((id) => modules.includes(id));
  const canSettings = modules.includes('settings');
  const [view, setView] = useState<ModuleId>('home');
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [log, setLog] = useState<Record<string, unknown>[]>([]);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [error, setErrorState] = useState('');
  const [loading, setLoading] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const [notice, setNoticeState] = useState('');
  function setError(message: string) {
    if (message) setNoticeState('');
    setErrorState(message);
  }
  function setNotice(message: string) {
    if (message) setErrorState('');
    setNoticeState(message);
  }
  const [listEpoch, setListEpoch] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<WorkerForm>(emptyWorker);
  const [showForm, setShowForm] = useState(false);
  const [workerFocus, setWorkerFocus] = useState<WorkerFocus>('identity');
  const [scheduleRows, setScheduleRows] = useState<Record<string, unknown>[]>([]);
  const [assignableFlights, setAssignableFlights] = useState<
    { code: string; origin: string; destination: string; registration: string }[]
  >([]);
  const [companySettings, setCompanySettings] = useState<Record<string, unknown> | null>(null);
  const [settingsProfiles, setSettingsProfiles] = useState<Record<string, unknown>[]>([]);
  const [fileRows, setFileRows] = useState<Record<string, unknown>[]>([]);
  const [crewDocumentForm, setCrewDocumentForm] = useState<CrewDocumentForm>(emptyCrewDocument());
  const [showCrewDocumentForm, setShowCrewDocumentForm] = useState(false);
  const [editingCrewDocumentId, setEditingCrewDocumentId] = useState<string | null>(null);
  const [flightForm, setFlightForm] = useState<FlightForm>(emptyFlight);
  const [showFlightForm, setShowFlightForm] = useState(false);
  const [aircraftOptions, setAircraftOptions] = useState<Record<string, unknown>[]>([]);
  const [crewOptions, setCrewOptions] = useState<{ id: string; full_name: string }[]>([]);
  const [filePreview, setFilePreview] = useState<{ id: string; name: string; mime: string } | null>(null);
  const [presentation, setPresentation] = useState<PresentationPrefs>({ zone: 'UTC', dateFormat: 'DMY', clock: '24' });
  const [userReturn, setUserReturn] = useState<ModuleId | null>(null);
  const [userEditEmail, setUserEditEmail] = useState<string | null>(null);
  const [createdPersonId, setCreatedPersonId] = useState<string | null>(null);
  const pendingPersonId = useRef<string | null>(null);
  const pendingNotice = useRef<string | null>(null);
  const roles = sessionProfiles(user);
  const caps = capabilitiesOf(user, capabilities);
  const canReadSms = caps.smsFile;
  const canWriteTraining = caps.trainingWrite;
  const canWriteAircraft = caps.aircraftWrite;
  const flightsAccess = caps.flights;
  const canPublishRoster = caps.rosterPublish;

  const clock = useMemo(() => formatClock(new Date(), locale, presentation), [locale, presentation]);

  useEffect(() => {
    const allowed = [...visibleMain, 'settings' as ModuleId];
    if (allowed.some((id) => id === view)) return;
    setView(allowed[0] ?? 'home');
  }, [modules, view, visibleMain, canSettings]);

  useEffect(() => {
    if (!accountOpen) return;
    function closeOnOutside(event: MouseEvent) {
      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setAccountOpen(false);
    }
    document.addEventListener('mousedown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [accountOpen]);

  useEffect(() => {
    let stop = false;
    setError('');
    if (pendingNotice.current) {
      setNotice(pendingNotice.current);
      pendingNotice.current = null;
    } else {
      setNotice('');
    }
    setDetail(null);
    setShowForm(false);
    setEditingId(null);
    setForm(emptyWorker());
    setRows([]);
    setLog([]);
    setScheduleRows([]);
    setFileRows([]);
    setLoading(true);

    async function load() {
      try {
        if (view === 'home') {
          return;
        }
        if (view === 'operations') {
          const flights = await apiItems('/flights', token);
          if (stop) return;
          setLog(flights);
          return;
        }
        if (view === 'crew') {
          const [crew, assignments, flights] = await Promise.all([
            apiItems('/crew', token),
            api<Record<string, unknown>[]>('/crew/assignments', token),
            canPublishRoster
              ? api<{ code: string; origin: string; destination: string; registration: string }[]>(
                  '/crew/assignable-flights',
                  token,
                )
              : Promise.resolve([]),
          ]);
          if (stop) return;
          setRows(crew);
          setScheduleRows(assignments);
          setAssignableFlights(flights);
          const createdId = pendingPersonId.current;
          pendingPersonId.current = null;
          const firstId = crew[0] ? String(crew[0].id ?? '') : '';
          const idToOpen = createdId || firstId;
          if (!idToOpen) return;
          try {
            const opened = await api<Record<string, unknown>>(`/crew/${idToOpen}`, token);
            if (stop) return;
            setDetail(opened);
            setFileRows(Array.isArray(opened.files) ? (opened.files as Record<string, unknown>[]) : []);
          } catch (err) {
            if (createdId && firstId && createdId !== firstId) {
              const opened = await api<Record<string, unknown>>(`/crew/${firstId}`, token);
              if (stop) return;
              setDetail(opened);
              setFileRows(Array.isArray(opened.files) ? (opened.files as Record<string, unknown>[]) : []);
            } else if (!stop) {
              throw err;
            }
          }
          return;
        }
        if (view === 'settings') {
          const prefs = await api<Record<string, unknown>>('/settings/preferences', token);
          if (stop) return;
          setPresentation({
            zone: String(prefs.presentation_zone ?? 'UTC'),
            dateFormat: String(prefs.presentation_date ?? 'DMY'),
            clock: String(prefs.presentation_clock ?? '24'),
          });
          if (!canSettings) return;
          const [company, profiles] = await Promise.all([
            api<Record<string, unknown> | null>('/settings/company', token),
            api<Record<string, unknown>[]>('/settings/profiles', token),
          ]);
          if (stop) return;
          setCompanySettings(company);
          setSettingsProfiles(profiles);
          return;
        }
        if (view === 'maintenance') {
          const fleet = await apiItems('/aircraft', token);
          if (stop) return;
          setAircraftOptions(fleet);
          return;
        }
        if (view === 'library' || view === 'sms' || view === 'communication' || view === 'training') {
          return;
        }
        const data = await apiItems(`/${view}`, token);
        if (stop) return;
        setRows(data);
        if (view === 'flights') {
          try {
            const crew = await apiItems('/crew', token);
            if (!stop) setCrewOptions(crew as { id: string; full_name: string }[]);
          } catch {
            if (!stop) setCrewOptions([]);
          }
        }
      } catch (err) {
        if (!stop) setError(err instanceof Error ? err.message : 'Request failed');
      } finally {
        if (!stop) {
          setLoading(false);
          setListEpoch((n) => n + 1);
        }
      }
    }
    void load();
    return () => {
      stop = true;
    };
  }, [view, token, canSettings, canPublishRoster]);

  function beginAddUser(from: ModuleId) {
    setShowForm(false);
    setEditingId(null);
    setError('');
    setNotice('');
    setUserEditEmail(null);
    setUserReturn(from);
    setView('settings');
  }

  function beginEditUser(from: ModuleId, personId: string, email: string) {
    setShowForm(false);
    setEditingId(null);
    setError('');
    setNotice('');
    pendingPersonId.current = personId;
    setCreatedPersonId(personId);
    setUserEditEmail(email);
    setUserReturn(from);
    setView('settings');
  }

  function cancelUserCreate() {
    const origin = userReturn;
    setUserReturn(null);
    setUserEditEmail(null);
    setError('');
    if (origin) setView(origin);
  }

  async function reloadSettings() {
    const [company, profiles] = await Promise.all([
      api<Record<string, unknown> | null>('/settings/company', token),
      api<Record<string, unknown>[]>('/settings/profiles', token),
    ]);
    setCompanySettings(company);
    setSettingsProfiles(profiles);
    setListEpoch((n) => n + 1);
  }

  async function savePresentation(body: PresentationPrefs): Promise<boolean> {
    setError('');
    setNotice('');
    try {
      const saved = await api<Record<string, unknown>>('/settings/preferences', token, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      setPresentation({
        zone: String(saved.presentation_zone ?? body.zone),
        dateFormat: String(saved.presentation_date ?? body.dateFormat),
        clock: String(saved.presentation_clock ?? body.clock),
      });
      setNotice(copy.saved);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      return false;
    }
  }

  async function createUser(body: {
    name: string;
    email: string;
    password: string;
    profiles: string[];
    listings: ('crew' | 'training')[];
    active: boolean;
  }): Promise<boolean> {
    setError('');
    setNotice('');
    try {
      const saved = await api<{ id: string; workerId?: string }>('/settings/users', token, {
        method: 'POST',
        body: JSON.stringify({
          name: body.name,
          email: body.email,
          password: body.password,
          profiles: body.profiles,
          listings: body.listings,
        }),
      });
      const origin = userReturn;
      if (origin) {
        pendingNotice.current = copy.settingsForm.userCreated;
        if (origin === 'crew' && saved?.workerId) {
          pendingPersonId.current = saved.workerId;
          setCreatedPersonId(saved.workerId);
        }
        setUserReturn(null);
        setUserEditEmail(null);
        setView(origin);
        return true;
      }
      setNotice(copy.settingsForm.userCreated);
      await reloadSettings();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      return false;
    }
  }

  async function updateUser(
    email: string,
    body: {
      name: string;
      email: string;
      password: string;
      profiles: string[];
      listings: ('crew' | 'training')[];
      active: boolean;
    },
  ): Promise<boolean> {
    setError('');
    setNotice('');
    try {
      await api(`/settings/users/${encodeURIComponent(email)}`, token, {
        method: 'PATCH',
        body: JSON.stringify({
          name: body.name,
          profiles: body.profiles,
          active: body.active,
          password: body.password,
          listings: body.listings,
        }),
      });
      const origin = userReturn;
      if (origin) {
        pendingNotice.current = copy.settingsForm.userUpdated;
        setUserReturn(null);
        setUserEditEmail(null);
        setView(origin);
        return true;
      }
      setNotice(copy.settingsForm.userUpdated);
      await reloadSettings();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      return false;
    }
  }

  async function saveCompany(body: {
    displayName: string;
    tagline: string;
    primaryColor: string;
    accentColor: string;
    legalName: string;
    taxId: string;
    address: string;
    contactEmail: string;
    contactPhone: string;
  }): Promise<boolean> {
    setError('');
    setNotice('');
    try {
      const updated = await api<Record<string, unknown>>('/settings/company', token, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      setCompanySettings(updated);
      setNotice(copy.saved);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      return false;
    }
  }

  async function askSoftDelete(message: string) {
    return confirm({
      title: copy.confirmTitle,
      message,
      confirmLabel: copy.softDelete,
      cancelLabel: copy.cancel,
    });
  }

  async function submitCrewDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail?.id) return;
    const docId = editingCrewDocumentId;
    const categoryLabel = documentCategoryLabel(copy, crewDocumentForm.category);
    const title =
      crewDocumentForm.title.trim() ||
      defaultCrewDocumentTitle(categoryLabel, crewDocumentForm.documentNumber);
    const endorsements = crewDocumentForm.endorsements
      .filter((row) => row.model.trim() && row.dutyRole.trim())
      .map((row, index) => ({
        id: row.id || `row-${index + 1}`,
        model: row.model.trim().toUpperCase(),
        dutyRole: row.dutyRole.trim(),
      }));
    const body = {
      category: crewDocumentForm.category,
      title,
      documentNumber: crewDocumentForm.documentNumber || null,
      issuer: crewDocumentForm.authority || crewDocumentForm.issuer || null,
      expiresOn: crewDocumentForm.expiresOn || null,
      effectiveOn: crewDocumentForm.effectiveOn || null,
      privateNote: crewDocumentForm.privateNote || null,
      status: crewDocumentForm.status || 'current',
      country: crewDocumentForm.country || null,
      authority: crewDocumentForm.authority || null,
      classification: crewDocumentForm.classification || null,
      noExpiryReason: crewDocumentForm.expiresOn ? null : crewDocumentForm.noExpiryReason.trim() || undefined,
      replacesId: crewDocumentForm.replacesId || null,
      endorsements,
    };
    setError('');
    setNotice('');
    const fileInput = event.currentTarget.elements.namedItem('credentialPdf');
    const file = fileInput instanceof HTMLInputElement ? fileInput.files?.[0] ?? null : null;
    if (file && !isCredentialPdf(file)) {
      setError(copy.crew.pdfOnly);
      return;
    }
    if (file && file.size > 15 * 1024 * 1024) {
      setError(copy.crew.pdfTooLarge);
      return;
    }
    try {
      const saved = docId
        ? await api<{ id: string }>(`/crew/documents/${docId}`, token, { method: 'PUT', body: JSON.stringify(body) })
        : await api<{ id: string }>(`/crew/${detail.id}/documents`, token, { method: 'POST', body: JSON.stringify(body) });
      const savedId = String(saved.id || docId);
      let fileFailed = false;
      if (file) {
        try {
          await uploadCredentialPdf(String(detail.id), savedId, file);
        } catch {
          fileFailed = true;
        }
      }
      setShowCrewDocumentForm(false);
      setEditingCrewDocumentId(null);
      setCrewDocumentForm(emptyCrewDocument());
      await openDetail(String(detail.id));
      if (fileFailed) setError(copy.crew.pdfSavedWithoutFile);
      else setNotice(docId ? copy.saved : copy.created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  function isCredentialPdf(file: File) {
    return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  }

  async function uploadCredentialPdf(workerId: string, documentId: string, file: File) {
    if (!isCredentialPdf(file)) throw new Error(copy.crew.pdfOnly);
    if (file.size > 15 * 1024 * 1024) throw new Error(copy.crew.pdfTooLarge);
    const form = new FormData();
    form.append('module', 'crew');
    form.append('entityId', workerId);
    form.append('recordId', documentId);
    form.append('purpose', 'document');
    form.append('file', file);
    await uploadFile('/files', token, form);
  }

  async function attachCrewDocumentFile(documentId: string, file: File) {
    if (!detail?.id) return;
    setError('');
    setNotice('');
    try {
      await uploadCredentialPdf(String(detail.id), documentId, file);
      setNotice(copy.saved);
      await openDetail(String(detail.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function deleteCrewDocument(id: string) {
    if (!(await askSoftDelete(copy.confirmSoftDeleteDocument))) return;
    if (!detail?.id) return;
    setError('');
    try {
      await api(`/crew/documents/${id}`, token, { method: 'DELETE' });
      setNotice(copy.deleted);
      await openDetail(String(detail.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  function startCreateCrewDocument(category: string) {
    setEditingCrewDocumentId(null);
    setCrewDocumentForm(emptyCrewDocument(category || 'identity'));
    setShowCrewDocumentForm(true);
  }

  function startEditCrewDocument(row: Record<string, unknown>) {
    const endorsements = parseCrewEndorsements(row.endorsements);
    setEditingCrewDocumentId(String(row.id));
    setCrewDocumentForm({
      category: String(row.category ?? 'other'),
      title: String(row.title ?? ''),
      documentNumber: String(row.document_number ?? ''),
      issuer: String(row.issuer ?? ''),
      expiresOn: String(row.expires_on ?? '').slice(0, 10),
      effectiveOn: String(row.effective_on ?? '').slice(0, 10),
      privateNote: String(row.private_note ?? ''),
      status: String(row.status ?? 'current'),
      country: String(row.country ?? ''),
      authority: String(row.authority ?? ''),
      classification: String(row.classification ?? ''),
      noExpiryReason: String(row.no_expiry_reason ?? ''),
      endorsements: String(row.category) === 'license' && endorsements.length === 0 ? [{ model: '', dutyRole: '' }] : endorsements,
      replacesId: String(row.replaces_id ?? ''),
    });
    setShowCrewDocumentForm(true);
  }

  function startRenewCrewDocument(row: Record<string, unknown>) {
    const endorsements = parseCrewEndorsements(row.endorsements);
    setEditingCrewDocumentId(null);
    setCrewDocumentForm({
      ...emptyCrewDocument(String(row.category ?? 'license')),
      documentNumber: String(row.document_number ?? ''),
      issuer: String(row.issuer ?? ''),
      country: String(row.country ?? ''),
      authority: String(row.authority ?? ''),
      classification: String(row.classification ?? ''),
      endorsements: String(row.category) === 'license' ? (endorsements.length ? endorsements : [{ model: '', dutyRole: '' }]) : [],
      replacesId: String(row.id),
    });
    setShowCrewDocumentForm(true);
  }

  async function reloadCrew() {
    const [crew, assignments, flights] = await Promise.all([
      apiItems('/crew', token),
      api<Record<string, unknown>[]>('/crew/assignments', token),
      canPublishRoster
        ? api<{ code: string; origin: string; destination: string; registration: string }[]>(
            '/crew/assignable-flights',
            token,
          )
        : Promise.resolve([]),
    ]);
    setRows(crew);
    setScheduleRows(assignments);
    setAssignableFlights(flights);
    setListEpoch((n) => n + 1);
  }

  async function reloadAircraftFiles(_aircraftId: string) {
    setListEpoch((n) => n + 1);
  }

  async function openDetail(id: string) {
    if (!id) return;
    const path = view === 'crew' ? `/crew/${id}` : view === 'aircraft' ? `/aircraft/${id}` : `/flights/${id}`;
    try {
      const data = await api<Record<string, unknown>>(path, token);
      setDetail(data);
      if (view === 'aircraft') await reloadAircraftFiles(id);
      else if (view === 'crew') setListEpoch((n) => n + 1);
    } catch (err) {
      setDetail(null);
      setFileRows([]);
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function uploadModuleFile(module: 'aircraft' | 'crew', file: File) {
    if (!detail?.id) return;
    setError('');
    setNotice('');
    const form = new FormData();
    form.append('module', module);
    form.append('entityId', String(detail.id));
    form.append('file', file);
    try {
      await uploadFile('/files', token, form);
      setNotice(copy.created);
      if (module === 'aircraft') await reloadAircraftFiles(String(detail.id));
      else setListEpoch((n) => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function uploadCrewFile(file: File) {
    return uploadModuleFile('crew', file);
  }

  async function uploadCrewPhoto(file: File) {
    if (!detail?.id) return;
    const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowed.has(file.type)) {
      setError(copy.crew.photoType);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(copy.crew.photoTooLarge);
      return;
    }
    setError('');
    setNotice('');
    const form = new FormData();
    form.append('module', 'crew');
    form.append('entityId', String(detail.id));
    form.append('file', file);
    try {
      await uploadFile('/files', token, form);
      setNotice(copy.crew.photoUpdated);
      await openDetail(String(detail.id));
      setListEpoch((n) => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function downloadStoredFile(id: string, name: string) {
    setError('');
    try {
      const { url } = await fetchStoredFileBlob(id, token);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = name;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  function openFilePreview(id: string, name: string, mime: string) {
    setFilePreview({ id, name, mime });
  }

  async function deleteStoredFile(id: string) {
    if (!(await askSoftDelete(copy.confirmSoftDeleteDocument))) return;
    if (!detail?.id) return;
    setError('');
    try {
      await api(`/files/${id}`, token, { method: 'DELETE' });
      setNotice(copy.deleted);
      setListEpoch((n) => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function reloadOperations() {
    setLog(await apiItems('/flights', token));
    setListEpoch((n) => n + 1);
  }

  async function saveOperation(path: string, body: Record<string, unknown>) {
    setError('');
    setNotice('');
    try {
      await api(path, token, { method: 'POST', body: JSON.stringify(body) });
      setNotice(copy.created);
      await reloadOperations();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      return false;
    }
  }

  async function approveExpense(id: string) {
    setError('');
    setNotice('');
    try {
      await api(`/operations/expenses/${id}/status`, token, {
        method: 'PUT',
        body: JSON.stringify({ status: 'approved' }),
      });
      setNotice(copy.saved);
      await reloadOperations();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      return false;
    }
  }

  async function startCreateFlight() {
    setError('');
    try {
      const aircraft = await apiItems('/aircraft', token);
      setAircraftOptions(aircraft);
      setFlightForm(emptyFlight());
      setShowFlightForm(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function submitFlight(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      await api('/flights', token, {
        method: 'POST',
        body: JSON.stringify(flightForm),
      });
      setShowFlightForm(false);
      setFlightForm(emptyFlight());
      setNotice(copy.created);
      setListEpoch((n) => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function addFlightLeg(
    flightId: string,
    body: { origin: string; destination: string; eet: string },
  ): Promise<boolean> {
    setError('');
    setNotice('');
    try {
      await api(`/flights/${flightId}/legs`, token, { method: 'POST', body: JSON.stringify(body) });
      await openDetail(flightId);
      setNotice(copy.created);
      setListEpoch((n) => n + 1);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      return false;
    }
  }

  async function deleteFlightLeg(legId: string): Promise<boolean> {
    const ok = await confirm({
      title: copy.confirmTitle,
      message: copy.confirmSoftDeleteAssignment,
      confirmLabel: copy.softDelete,
      cancelLabel: copy.cancel,
    });
    if (!ok) return false;
    setError('');
    setNotice('');
    try {
      await api(`/flights/legs/${legId}`, token, { method: 'DELETE' });
      if (detail?.id) await openDetail(String(detail.id));
      setNotice(copy.deleted);
      setListEpoch((n) => n + 1);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      return false;
    }
  }

  async function saveFlightLog(
    flightId: string,
    form: {
      blockMinutes: string;
      flightMinutes: string;
      cycles: string;
      pilotName: string;
      reviewStatus: string;
      notes: string;
      crewWorkerId: string;
      functionCode: string;
      book: string;
      nightMinutes: string;
      instrumentMinutes: string;
    },
  ): Promise<boolean> {
    setError('');
    setNotice('');
    try {
      await api(`/flights/${flightId}/log`, token, {
        method: 'PUT',
        body: JSON.stringify({
          blockMinutes: Number(form.blockMinutes),
          flightMinutes: Number(form.flightMinutes),
          cycles: Number(form.cycles),
          pilotName: form.pilotName,
          reviewStatus: form.reviewStatus,
          notes: form.notes,
          book: form.book,
          nightMinutes: Number(form.nightMinutes),
          instrumentMinutes: Number(form.instrumentMinutes),
          crew: form.crewWorkerId
            ? [{ workerId: form.crewWorkerId, functionCode: form.functionCode, countsAsFlight: form.functionCode !== 'PAX' }]
            : [],
        }),
      });
      await openDetail(flightId);
      setNotice(copy.saved);
      setListEpoch((n) => n + 1);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      return false;
    }
  }

  async function writeTraining(path: string, body: Record<string, unknown>, method = 'POST'): Promise<boolean> {
    setNotice('');
    setError('');
    try {
      await api(path, token, { method, body: JSON.stringify(body) });
      setNotice(copy.saved);
      setListEpoch((n) => n + 1);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      return false;
    }
  }

  async function submitCrew(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    const body =
      workerFocus === 'license'
        ? { licenseNumber: form.licenseNumber || null, licenseExpires: form.licenseExpires || null }
        :       workerFocus === 'medical'
          ? { medicalExpires: form.medicalExpires || null }
          : workerFocus === 'uniform'
            ? {
                uniformShirt: form.uniformShirt,
                uniformPants: form.uniformPants,
                uniformShoes: form.uniformShoes,
              }
          : {
              employeeCode: form.employeeCode,
              fullName: form.fullName,
              position: form.position,
              base: form.base,
              team: form.team,
              email: form.email || null,
              status: editingId ? form.status : 'active',
            };
    const workerId = editingId;
    try {
      const saved = workerId
        ? await api<{ id: string }>(`/crew/${workerId}`, token, { method: 'PUT', body: JSON.stringify(body) })
        : await api<{ id: string }>('/crew', token, { method: 'POST', body: JSON.stringify(body) });
      setNotice(workerId ? copy.saved : copy.created);
      setShowForm(false);
      setEditingId(null);
      setWorkerFocus('identity');
      setForm(emptyWorker());
      await reloadCrew();
      if (saved?.id) await openDetail(saved.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  function assignmentBody(payload: AssignmentSave) {
    const startMs = new Date(payload.startsAt).getTime();
    const endMs = new Date(payload.endsAt).getTime();
    return {
      ok: !Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs && payload.title.trim().length >= 2,
      body: {
        activity: payload.activity,
        startsAt: payload.startsAt,
        endsAt: payload.endsAt,
        notes: payload.notes,
        title: payload.title.trim(),
        zone: payload.zone,
        location: payload.location,
        reference: payload.reference,
        dutyFunction: payload.dutyFunction,
        scheduleStatus: payload.scheduleStatus,
        changeReason: payload.changeReason,
        flightCode: payload.flightCode,
        origin: payload.origin,
        destination: payload.destination,
        aircraftRegistration: payload.aircraftRegistration,
        workerId: payload.workerIds[0],
      },
    };
  }

  async function submitAssignment(payload: AssignmentSave): Promise<boolean> {
    if (payload.workerIds.length === 0 || !payload.activity) {
      setError(copy.crew.assignmentNeedWorker);
      return false;
    }
    const packed = assignmentBody(payload);
    if (!packed.ok) {
      setError(copy.crew.assignmentEndAfterStart);
      return false;
    }
    setError('');
    setNotice('');
    try {
      for (const workerId of payload.workerIds) {
        await api(`/crew/${workerId}/assignments`, token, {
          method: 'POST',
          body: JSON.stringify(packed.body),
        });
      }
      setNotice(copy.created);
      setScheduleRows(await api('/crew/assignments', token));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      return false;
    }
  }

  async function updateAssignment(id: string, payload: AssignmentSave): Promise<boolean> {
    const packed = assignmentBody(payload);
    if (!packed.ok || !payload.activity) {
      setError(copy.crew.assignmentEndAfterStart);
      return false;
    }
    setError('');
    setNotice('');
    try {
      await api(`/crew/assignments/${id}`, token, { method: 'PUT', body: JSON.stringify(packed.body) });
      setNotice(copy.saved);
      setScheduleRows(await api('/crew/assignments', token));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      return false;
    }
  }

  async function moveAssignment(id: string, dayKey: string) {
    const row = scheduleRows.find((item) => String(item.id) === id);
    if (!row) return;
    const starts = String(row.starts_at ?? '');
    const ends = String(row.ends_at ?? '');
    if (dayKeyLocal(starts) === dayKey) return;
    if (dayKey < operationalDayKey()) return;
    const shifted = shiftAssignmentToDay(starts, ends, dayKey);
    if (!shifted) return;
    await updateAssignment(id, {
      workerIds: [String(row.worker_id ?? '')],
      activity: String(row.activity ?? ''),
      startsAt: shifted.startsAt,
      endsAt: shifted.endsAt,
      notes: String(row.notes ?? ''),
      title: String(row.title ?? row.activity ?? 'Duty'),
      zone: row.zone === 'UTC' ? 'UTC' : 'America/Caracas',
      location: String(row.location ?? ''),
      reference: String(row.reference ?? ''),
      dutyFunction: String(row.duty_function ?? ''),
      scheduleStatus: row.schedule_status === 'cancelled' ? 'cancelled' : 'draft',
      changeReason: String(row.change_reason ?? ''),
      flightCode: row.flight_code ? String(row.flight_code) : null,
      origin: row.origin ? String(row.origin) : null,
      destination: row.destination ? String(row.destination) : null,
      aircraftRegistration: row.aircraft_registration ? String(row.aircraft_registration) : null,
    });
  }

  async function deleteAssignment(assignmentId: string) {
    if (!(await askSoftDelete(copy.confirmSoftDeleteAssignment))) return;
    setError('');
    try {
      await api(`/crew/assignments/${assignmentId}`, token, { method: 'DELETE' });
      setNotice(copy.deleted);
      if (detail?.id) await openDetail(String(detail.id));
      setScheduleRows(await api('/crew/assignments', token));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function publishAssignment(assignmentId: string): Promise<'published' | 'already' | 'applied' | 'failed'> {
    setError('');
    try {
      const saved = await api<{ changed?: boolean; appliedChange?: boolean }>(`/crew/assignments/${assignmentId}/publish`, token, { method: 'POST' });
      setScheduleRows(await api('/crew/assignments', token));
      if (detail?.id) await openDetail(String(detail.id));
      if (saved.appliedChange) return 'applied';
      if (saved.changed) return 'published';
      return 'already';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      return 'failed';
    }
  }

  async function requestAssignmentChange(assignmentId: string, reason: string) {
    setError('');
    try {
      await api(`/crew/assignments/${assignmentId}/change-requests`, token, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      setNotice(copy.saved);
      if (detail?.id) await openDetail(String(detail.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function reviewChangeRequest(requestId: string, decision: 'approve' | 'reject') {
    setError('');
    try {
      await api(`/crew/change-requests/${requestId}/review`, token, {
        method: 'POST',
        body: JSON.stringify({ decision: decision === 'approve' ? 'approve' : 'reject' }),
      });
      setNotice(copy.saved);
      if (detail?.id) await openDetail(String(detail.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function reviewCrewDocument(id: string, decision: 'accept' | 'reject') {
    setError('');
    try {
      await api(`/crew/documents/${id}/review`, token, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      setNotice(copy.saved);
      if (detail?.id) await openDetail(String(detail.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function exportCrewPdf(kind: 'profile' | 'schedule' | 'experience') {
    if (!detail?.id) return;
    setError('');
    try {
      await downloadAuthorized(`/crew/${String(detail.id)}/export/${kind}`, token, `crew-${kind}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  function standbyPayload(from: string, to: string, place: string, people: string[]) {
    return { from, to, place, people, shifts: standbyShifts(people.length) };
  }

  async function previewStandbyRotation(from: string, to: string, place: string, people: string[]) {
    setError('');
    try {
      const data = await api<{ slots: StandbySlotPreview[] }>('/crew/standby-rotation', token, {
        method: 'POST',
        body: JSON.stringify({ ...standbyPayload(from, to, place, people), preview: true }),
      });
      return data.slots ?? [];
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      throw err;
    }
  }

  async function draftStandbyRotation(from: string, to: string, place: string, people: string[], acknowledgeConflicts: boolean) {
    setError('');
    try {
      await api('/crew/standby-rotation', token, {
        method: 'POST',
        body: JSON.stringify({
          ...standbyPayload(from, to, place, people),
          batchId: crypto.randomUUID(),
          acknowledgeConflicts,
        }),
      });
      setNotice(copy.saved);
      await reloadCrew();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      throw err;
    }
  }

  async function previewFlightTeam(body: FlightTeamBody) {
    setError('');
    try {
      const data = await api<{ overlaps: DutyOverlap[] }>('/crew/flight-teams', token, {
        method: 'POST',
        body: JSON.stringify({ ...body, preview: true }),
      });
      return data.overlaps ?? [];
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      throw err;
    }
  }

  async function saveFlightTeam(body: FlightTeamBody, acknowledgeConflicts: boolean) {
    setError('');
    try {
      await api('/crew/flight-teams', token, {
        method: 'POST',
        body: JSON.stringify({ ...body, acknowledgeConflicts }),
      });
      setNotice(copy.saved);
      await reloadCrew();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      return false;
    }
  }

  async function addPreviousExperience(origin: string, minutes: string, asOf: string, category: string, night: string, instrument: string) {
    if (!detail?.id) return false;
    setError('');
    try {
      await api(`/crew/${String(detail.id)}/previous-experience`, token, {
        method: 'POST',
        body: JSON.stringify({
          origin,
          flightMinutes: Number(minutes),
          asOf: asOf || undefined,
          category,
          nightMinutes: Math.round(Number(night || 0) * 60),
          instrumentMinutes: Math.round(Number(instrument || 0) * 60),
        }),
      });
      setNotice(copy.saved);
      await openDetail(String(detail.id));
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Request failed';
      setError(message === 'Previous experience cannot be dated in the future' ? copy.crew.previousFuture : message);
      return false;
    }
  }

  async function softDeleteCrew(id: string) {
    if (!(await askSoftDelete(copy.confirmSoftDeleteWorker))) return;
    setError('');
    try {
      await api(`/crew/${id}`, token, { method: 'DELETE' });
      setNotice(copy.deleted);
      setDetail(null);
      await reloadCrew();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  function startEdit(row: Record<string, unknown>, focus: WorkerFocus = 'identity') {
    setWorkerFocus(focus);
    setEditingId(String(row.id));
    setForm({
      employeeCode: String(row.employee_code ?? ''),
      fullName: String(row.full_name ?? ''),
      position: blankCrewField(row.position),
      base: blankCrewField(row.base),
      team: String(row.team ?? 'operations'),
      email: String(row.email ?? ''),
      status: String(row.status ?? 'active'),
      licenseNumber: String(row.license_number ?? ''),
      licenseExpires: String(row.license_expires ?? '').slice(0, 10),
      medicalExpires: String(row.medical_expires ?? '').slice(0, 10),
      uniformShirt: String(row.uniform_shirt ?? ''),
      uniformPants: String(row.uniform_pants ?? ''),
      uniformShoes: String(row.uniform_shoes ?? ''),
    });
    setShowForm(true);
  }

  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const listRows = view === 'sms' && !canReadSms ? [] : rows;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img className="sidebar-logo" src="/brand/logo-transparent.png" alt="HAVECTRL" />
        </div>
        <nav className="sidebar-nav" aria-label="Modules">
          {visibleMain.map((id) => (
            <button
              key={id}
              type="button"
              className={id === view ? 'side-link on' : 'side-link'}
              aria-current={id === view ? 'page' : undefined}
              onClick={() => {
                if (id !== 'settings') setUserReturn(null);
                setView(id);
              }}
            >
              <NavIcon id={id} />
              <span>{copy.modules[id]}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <button
            type="button"
            className={view === 'settings' ? 'side-link on' : 'side-link'}
            onClick={() => {
              setUserReturn(null);
              setView('settings');
            }}
          >
            <NavIcon id="settings" />
            <span>{copy.modules.settings}</span>
          </button>
        </div>
      </aside>

      <div className="main-pane">
        <header className="main-top">
          <div className="main-top-title">
            <strong>{view in copy.modules ? copy.modules[view as keyof typeof copy.modules] : copy.appName}</strong>
          </div>
          <div className="main-tools">
            <time dateTime={new Date().toISOString()}>{clock}</time>
            <LocaleFlagMenu
              locale={locale}
              label={copy.language}
              english={copy.english}
              spanish={copy.spanish}
              onChange={onLocaleChange}
            />
            <div className="account-menu" ref={accountRef}>
              <button
                type="button"
                className="account-trigger"
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                aria-label={user.name}
                onClick={() => setAccountOpen((open) => !open)}
              >
                <span className="session-avatar" aria-hidden="true">
                  {initials || 'HC'}
                </span>
                <svg className="account-chevron" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>
              {accountOpen ? (
                <div className="account-panel" role="menu">
                  <p>{user.name}</p>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountOpen(false);
                      onLogout();
                    }}
                  >
                    {copy.logout}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className={`main-content ${view === 'home' ? 'is-home' : 'is-module'}`}>
          {modules.length === 0 ? <p className="status">{copy.reloadSession}</p> : null}
          {loading && view !== 'home' ? <p className="status">{copy.loading}</p> : null}
          {error ? (
            <p className="error" role="alert">
              {error === 'Manual filing evidence is required once the plan is presented or accepted'
                ? copy.flightsForm.evidenceRequired
                : error}
            </p>
          ) : null}
          {notice ? <p role="status">{notice}</p> : null}

          {view === 'home' ? (
            <HomePage locale={locale} token={token} brandingName={branding?.displayName} onOpenModule={(id) => setView(id)} />
          ) : null}

          {view === 'crew' ? (
            <CrewPage
              locale={locale}
              token={token}
              reloadToken={listEpoch}
              rows={listRows}
              scheduleRows={scheduleRows}
              rosterPublish={canPublishRoster}
              detail={detail}
              form={form}
              showForm={showForm}
              editingId={editingId}
              onSelect={openDetail}
              onFormChange={setForm}
              onShowForm={setShowForm}
              onStartCreate={canSettings ? () => beginAddUser('crew') : undefined}
              createdPersonId={createdPersonId}
              workerFocus={workerFocus}
              onStartEdit={startEdit}
              onStartEditUser={
                canSettings
                  ? (row) => {
                      const email = String(row.email ?? '').trim();
                      if (!email) return;
                      beginEditUser('crew', String(row.id), email);
                    }
                  : undefined
              }
              onSubmit={submitCrew}
              onDelete={softDeleteCrew}
              onCreateAssignment={submitAssignment}
              onUpdateAssignment={updateAssignment}
              onMoveAssignment={moveAssignment}
              assignableFlights={assignableFlights}
              onDeleteAssignment={deleteAssignment}
              onPublishAssignment={publishAssignment}
              onRequestChange={requestAssignmentChange}
              onReviewChange={reviewChangeRequest}
              onReviewDocument={reviewCrewDocument}
              onExportPdf={exportCrewPdf}
              onAddPrevious={addPreviousExperience}
              onPreviewRotation={previewStandbyRotation}
              onDraftRotation={draftStandbyRotation}
              onPreviewFlightTeam={previewFlightTeam}
              onSaveFlightTeam={saveFlightTeam}
              crewDocumentForm={crewDocumentForm}
              showCrewDocumentForm={showCrewDocumentForm}
              editingCrewDocumentId={editingCrewDocumentId}
              onCrewDocumentFormChange={setCrewDocumentForm}
              onShowCrewDocumentForm={setShowCrewDocumentForm}
              onStartCreateCrewDocument={startCreateCrewDocument}
              onStartEditCrewDocument={startEditCrewDocument}
              onStartRenewCrewDocument={startRenewCrewDocument}
              onSubmitCrewDocument={submitCrewDocument}
              onDeleteCrewDocument={deleteCrewDocument}
              onUploadFile={uploadCrewFile}
              onAttachDocumentFile={attachCrewDocumentFile}
              onUploadPhoto={uploadCrewPhoto}
              onDownloadFile={downloadStoredFile}
              onPreviewFile={openFilePreview}
              onDeleteFile={deleteStoredFile}
            />
          ) : null}

          {view === 'aircraft' ? (
            <AircraftPage
              locale={locale}
              token={token}
              reloadToken={listEpoch}
              rows={listRows}
              canWrite={canWriteAircraft}
              detail={detail}
              onSelect={openDetail}
              onRefresh={(id) => {
                setListEpoch((n) => n + 1);
                void apiItems('/aircraft', token).then(setRows);
                if (id) void openDetail(id);
              }}
              onNotice={setNotice}
              onError={setError}
              onDownloadFile={downloadStoredFile}
              onPreviewFile={openFilePreview}
              onDeleteFile={deleteStoredFile}
            />
          ) : null}

          {view === 'flights' ? (
            <FlightsPage
              locale={locale}
              token={token}
              reloadToken={listEpoch}
              flightsAccess={flightsAccess}
              detail={detail}
              aircraftOptions={aircraftOptions}
              flightForm={flightForm}
              showFlightForm={showFlightForm}
              onOpen={openDetail}
              onCloseDetail={() => setDetail(null)}
              onStartCreateFlight={startCreateFlight}
              onFlightFormChange={setFlightForm}
              onShowFlightForm={setShowFlightForm}
              onSubmitFlight={submitFlight}
              onAddLeg={addFlightLeg}
              onDeleteLeg={deleteFlightLeg}
              onSaveFlightLog={saveFlightLog}
              crewOptions={crewOptions}
              onNotice={setNotice}
              onError={setError}
            />
          ) : null}

          {view === 'operations' ? (
            <OperationsPage
              locale={locale}
              token={token}
              reloadToken={listEpoch}
              actorEmail={user.email}
              flights={log}
              onNotice={setNotice}
              onError={setError}
            />
          ) : null}

          {view === 'maintenance' ? (
            <MaintenancePage
              locale={locale}
              token={token}
              reloadToken={listEpoch}
              aircraft={aircraftOptions}
              onNotice={setNotice}
              onError={setError}
            />
          ) : null}

          {view === 'sms' ? (
            <SmsPage locale={locale} token={token} reloadToken={listEpoch} canRead={canReadSms} onNotice={setNotice} onError={setError} />
          ) : null}

          {view === 'communication' ? (
            <CommunicationPage
              locale={locale}
              token={token}
              reloadToken={listEpoch}
              actorEmail={user.email}
              onNotice={setNotice}
              onError={setError}
            />
          ) : null}

          {view === 'training' ? (
            <TrainingPage
              locale={locale}
              token={token}
              reloadToken={listEpoch}
              canWrite={canWriteTraining}
              onWrite={writeTraining}
            />
          ) : null}

          {view === 'library' ? (
            <LibraryPage
              locale={locale}
              token={token}
              reloadToken={listEpoch}
              isAdmin={roles.includes('admin')}
              onNotice={setNotice}
              onError={setError}
            />
          ) : null}

          {view === 'settings' ? (
            <SettingsPage
              locale={locale}
              token={token}
              reloadToken={listEpoch}
              isAdmin={canSettings}
              profiles={settingsProfiles}
              branding={branding}
              company={companySettings}
              tenantName={tenant.name}
              presentation={presentation}
              onLocaleChange={onLocaleChange}
              onSavePresentation={savePresentation}
              onSaveCompany={saveCompany}
              onCreateUser={createUser}
              onUpdateUser={updateUser}
              userArrival={userReturn != null}
              openEditEmail={userEditEmail}
              arrivalListings={userReturn === 'training' ? ['training'] : ['crew']}
              createError={error}
              onCancelUserCreate={cancelUserCreate}
            />
          ) : null}

          {detail && view !== 'crew' && view !== 'aircraft' && view !== 'flights' && view !== 'settings' ? (
            <DetailPanel data={detail} locale={locale} />
          ) : null}
        </main>
      </div>
      {confirmDialog}
      <FilePreviewModal
        locale={locale}
        open={filePreview != null}
        token={token}
        fileId={filePreview?.id ?? null}
        fileName={filePreview?.name ?? ''}
        mimeType={filePreview?.mime ?? ''}
        onClose={() => setFilePreview(null)}
        onDownload={() => {
          if (filePreview) void downloadStoredFile(filePreview.id, filePreview.name);
        }}
      />
    </div>
  );
}

function blankCrewField(value: unknown) {
  const text = String(value ?? '').trim();
  return text === '—' || text === '-' ? '' : text;
}

function formatClock(date: Date, locale: Locale, presentation: PresentationPrefs) {
  const fmt = new Intl.DateTimeFormat(presentation.dateFormat === 'MDY' ? 'en-US' : 'es-VE', {
    weekday: 'short',
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: presentation.clock === '12',
    timeZone: presentation.zone,
    timeZoneName: 'short',
  });
  return fmt.format(date);
}
