import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Branding } from '../api';
import { Locale, t } from '../i18n/catalog';
import { UsersAccess, type UserDraft } from './settings/UsersAccess';
import { DataPanel } from '../ui/ModuleChrome';
import { Modal } from '../ui/Modal';
import { PagedTable } from '../ui/PagedTable';
import { DataTable } from '../ui/table';

type CompanyForm = {
  displayName: string;
  tagline: string;
  primaryColor: string;
  accentColor: string;
  legalName: string;
  taxId: string;
  address: string;
  contactEmail: string;
  contactPhone: string;
};

export type PresentationPrefs = {
  zone: string;
  dateFormat: string;
  clock: string;
};

type Section =
  | 'preferences'
  | 'company'
  | 'users'
  | 'units'
  | 'alerts'
  | 'templates'
  | 'integrations'
  | 'security';

type Props = {
  locale: Locale;
  token: string;
  reloadToken?: number;
  isAdmin: boolean;
  profiles: Record<string, unknown>[];
  branding: Branding | null;
  company: Record<string, unknown> | null;
  tenantName: string;
  presentation: PresentationPrefs;
  onLocaleChange: (locale: Locale) => void;
  onSavePresentation: (body: PresentationPrefs) => Promise<boolean>;
  onSaveCompany: (body: CompanyForm) => Promise<boolean>;
  onCreateUser: (body: UserDraft) => Promise<boolean>;
  onUpdateUser: (email: string, body: UserDraft) => Promise<boolean>;
  userArrival?: boolean;
  openEditEmail?: string | null;
  arrivalListings?: ('crew' | 'training')[];
  createError?: string;
  onCancelUserCreate?: () => void;
};

const ZONES = ['UTC', 'America/Caracas', 'America/Bogota', 'America/New_York', 'Europe/Madrid'];

export function SettingsPage(props: Props) {
  const copy = t(props.locale);
  const [section, setSection] = useState<Section>(props.userArrival ? 'users' : 'preferences');
  const [companyOpen, setCompanyOpen] = useState(false);
  const [companyForm, setCompanyForm] = useState<CompanyForm>(blankCompany(props));
  const [prefs, setPrefs] = useState<PresentationPrefs>(props.presentation);
  const [draftLocale, setDraftLocale] = useState<Locale>(props.locale);
  const [editingPrefs, setEditingPrefs] = useState(false);
  useEffect(() => {
    if (editingPrefs) return;
    setPrefs(props.presentation);
    setDraftLocale(props.locale);
  }, [props.presentation, props.locale, editingPrefs]);

  const profileOptions = useMemo(() => {
    const order = [
      'admin',
      'jefe_operaciones',
      'jefe_pilotos',
      'jefe_sms',
      'jefe_cabina',
      'jefe_mantenimiento',
      'jefe_despacho',
      'piloto',
      'piloto_al_mando',
      'primer_oficial',
      'tripulante_cabina',
      'despachador',
      'tecnico',
      'jefe_instruccion',
      'responsable_plataforma',
      'instructor',
      'evaluador',
      'coordinador_formacion',
      'emisor_academico',
      'auditor_formacion',
      'alumno_interno',
      'alumno_externo',
    ];
    return props.profiles
      .map((profile) => ({
        code: String(profile.code ?? ''),
        name: String(profile.name ?? profile.code ?? ''),
      }))
      .sort((a, b) => order.indexOf(a.code) - order.indexOf(b.code));
  }, [props.profiles]);
  const integrationRows = useMemo(
    () =>
      [
        ['Map / satellite', 'Mapbox', '2'],
        ['ADS-B tracking', 'ADS-B Exchange', '2'],
        ['Weather', 'The Weather Company', '2'],
        ['NOTAM', copy.settingsForm.vendorOpen, '2'],
        ['AIRAC / navdata', 'Lido', '2'],
        ['Mail', copy.settingsForm.vendorOpen, '—'],
        ['Calls', copy.settingsForm.vendorOpen, '—'],
        ['Assistant', copy.settingsForm.vendorOpen, '—'],
      ].map(([capability, vendor, phase]) => ({
        capability,
        vendor,
        phase,
        status: copy.settingsForm.notConfigured,
      })),
    [copy.settingsForm.notConfigured, copy.settingsForm.vendorOpen],
  );

  const areas: { id: Section; label: string }[] = [
    { id: 'preferences', label: copy.settingsForm.areaPreferences },
    { id: 'company', label: copy.settingsForm.areaCompany },
    { id: 'users', label: copy.settingsForm.areaUsers },
    { id: 'units', label: copy.settingsForm.areaUnits },
    { id: 'alerts', label: copy.settingsForm.areaAlerts },
    { id: 'templates', label: copy.settingsForm.areaTemplates },
    { id: 'integrations', label: copy.settingsForm.areaIntegrations },
    { id: 'security', label: copy.settingsForm.areaSecurity },
  ];

  function openCompanyModal() {
    setCompanyForm(blankCompany(props));
    setCompanyOpen(true);
  }

  async function submitCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await props.onSaveCompany(companyForm);
    if (ok) setCompanyOpen(false);
  }

  function startEditPrefs() {
    setPrefs(props.presentation);
    setDraftLocale(props.locale);
    setEditingPrefs(true);
  }

  function cancelEditPrefs() {
    setPrefs(props.presentation);
    setDraftLocale(props.locale);
    setEditingPrefs(false);
  }

  async function submitPrefs(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await props.onSavePresentation(prefs);
    if (!ok) return;
    if (draftLocale !== props.locale) props.onLocaleChange(draftLocale);
    setEditingPrefs(false);
  }

  return (
    <div className="module-page">
      <header className="settings-heading">
        <div>
          <h1>{copy.modules.settings}</h1>
          <p>{copy.settingsForm.settingsIntro}</p>
        </div>
      </header>
      {props.isAdmin ? (
        <nav className="settings-sections" aria-label={copy.modules.settings}>
          {areas.map((area) => (
            <button
              key={area.id}
              type="button"
              className={section === area.id ? 'is-on' : ''}
              aria-current={section === area.id ? 'page' : undefined}
              onClick={() => {
                setEditingPrefs(false);
                setSection(area.id);
              }}
            >
              <SettingsAreaIcon id={area.id} />
              {area.label}
            </button>
          ))}
        </nav>
      ) : null}

      <Modal open={companyOpen} title={copy.settingsForm.editCompany} closeLabel={copy.cancel} onClose={() => setCompanyOpen(false)}>
        <form className="stack" onSubmit={submitCompany}>
          <label htmlFor="company-name">{copy.columns.name}</label>
          <input id="company-name" value={companyForm.displayName} onChange={(e) => setCompanyForm({ ...companyForm, displayName: e.target.value })} required />
          <label htmlFor="company-legal">{copy.settingsForm.legalName}</label>
          <input id="company-legal" value={companyForm.legalName} onChange={(e) => setCompanyForm({ ...companyForm, legalName: e.target.value })} />
          <label htmlFor="company-tax">{copy.settingsForm.taxId}</label>
          <input id="company-tax" value={companyForm.taxId} onChange={(e) => setCompanyForm({ ...companyForm, taxId: e.target.value })} />
          <label htmlFor="company-address">{copy.settingsForm.address}</label>
          <input id="company-address" value={companyForm.address} onChange={(e) => setCompanyForm({ ...companyForm, address: e.target.value })} />
          <label htmlFor="company-mail">{copy.settingsForm.contactEmail}</label>
          <input id="company-mail" type="email" value={companyForm.contactEmail} onChange={(e) => setCompanyForm({ ...companyForm, contactEmail: e.target.value })} />
          <label htmlFor="company-phone">{copy.settingsForm.contactPhone}</label>
          <input id="company-phone" value={companyForm.contactPhone} onChange={(e) => setCompanyForm({ ...companyForm, contactPhone: e.target.value })} />
          <label htmlFor="company-tagline">{copy.settingsForm.tagline}</label>
          <input id="company-tagline" value={companyForm.tagline} onChange={(e) => setCompanyForm({ ...companyForm, tagline: e.target.value })} />
          <label htmlFor="company-primary">{copy.settingsForm.primaryColor}</label>
          <input id="company-primary" value={companyForm.primaryColor} onChange={(e) => setCompanyForm({ ...companyForm, primaryColor: e.target.value })} pattern="#[0-9A-Fa-f]{6}" required />
          <label htmlFor="company-accent">{copy.settingsForm.accentColor}</label>
          <input id="company-accent" value={companyForm.accentColor} onChange={(e) => setCompanyForm({ ...companyForm, accentColor: e.target.value })} pattern="#[0-9A-Fa-f]{6}" required />
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setCompanyOpen(false)}>{copy.cancel}</button>
            <button type="submit">{copy.save}</button>
          </div>
        </form>
      </Modal>

      {section === 'preferences' || !props.isAdmin ? (
        <DataPanel
          title={copy.settingsForm.areaPreferences}
          action={
            editingPrefs ? null : (
              <button type="button" className="ghost settings-icon-button" aria-label={copy.settingsForm.editPreferences} onClick={startEditPrefs}>
                <PencilIcon />
                <span className="users-tip">{copy.settingsForm.editPreferences}</span>
              </button>
            )
          }
        >
          <p className="status">{copy.settingsForm.preferencesNote}</p>
          <form className="settings-form" onSubmit={submitPrefs}>
            <label htmlFor="pref-lang">{copy.language}</label>
            <select id="pref-lang" value={draftLocale} disabled={!editingPrefs} onChange={(e) => setDraftLocale(e.target.value as Locale)}>
              <option value="en">{copy.english}</option>
              <option value="es">{copy.spanish}</option>
            </select>
            <label htmlFor="pref-zone">{copy.settingsForm.zone}</label>
            <select id="pref-zone" value={prefs.zone} disabled={!editingPrefs} onChange={(e) => setPrefs({ ...prefs, zone: e.target.value })}>
              {ZONES.map((zone) => (
                <option key={zone} value={zone}>{zone}</option>
              ))}
            </select>
            <label htmlFor="pref-date">{copy.settingsForm.dateFormat}</label>
            <select id="pref-date" value={prefs.dateFormat} disabled={!editingPrefs} onChange={(e) => setPrefs({ ...prefs, dateFormat: e.target.value })}>
              <option value="DMY">{copy.settingsForm.dateDmy}</option>
              <option value="MDY">{copy.settingsForm.dateMdy}</option>
            </select>
            <label htmlFor="pref-clock">{copy.settingsForm.clock}</label>
            <select id="pref-clock" value={prefs.clock} disabled={!editingPrefs} onChange={(e) => setPrefs({ ...prefs, clock: e.target.value })}>
              <option value="24">{copy.settingsForm.clock24}</option>
              <option value="12">{copy.settingsForm.clock12}</option>
            </select>
            {editingPrefs ? (
              <div className="actions">
                <button type="button" className="ghost" onClick={cancelEditPrefs}>{copy.cancel}</button>
                <button type="submit">{copy.save}</button>
              </div>
            ) : null}
          </form>
        </DataPanel>
      ) : null}

      {props.isAdmin && section === 'company' ? (
        <div className="settings-grid">
          <DataPanel
            title={copy.settingsForm.areaCompany}
            action={<button type="button" className="ghost btn-compact" onClick={openCompanyModal}>{copy.settingsForm.editCompany}</button>}
          >
            <dl className="settings-dl">
              <div><dt>{copy.columns.name}</dt><dd>{text(props.company?.display_name, props.branding?.displayName, props.tenantName)}</dd></div>
              <div><dt>{copy.settingsForm.legalName}</dt><dd>{text(props.company?.legal_name)}</dd></div>
              <div><dt>{copy.settingsForm.taxId}</dt><dd>{text(props.company?.tax_id)}</dd></div>
              <div><dt>{copy.settingsForm.address}</dt><dd>{text(props.company?.address)}</dd></div>
              <div><dt>{copy.settingsForm.contactEmail}</dt><dd>{text(props.company?.contact_email)}</dd></div>
              <div><dt>{copy.settingsForm.contactPhone}</dt><dd>{text(props.company?.contact_phone)}</dd></div>
              <div><dt>{copy.settingsForm.tagline}</dt><dd>{text(props.company?.tagline, props.branding?.tagline, copy.taglineDefault)}</dd></div>
            </dl>
          </DataPanel>
          <DataPanel title="HAVECTRL">
            <div className="brand-preview">
              <img src="/logo-havectrl.png" alt="HAVECTRL" width={96} height={96} />
              <p>{copy.moduleSubs.settingsLogoNote}</p>
            </div>
          </DataPanel>
        </div>
      ) : null}

      {props.isAdmin && section === 'users' ? (
        <div className="settings-section">
          <UsersAccess
            locale={props.locale}
            token={props.token}
            reloadToken={props.reloadToken}
            profiles={profileOptions}
            openCreate={Boolean(props.userArrival && !props.openEditEmail)}
            openEditEmail={props.openEditEmail}
            defaultListings={props.arrivalListings}
            error={props.createError}
            onCreate={props.onCreateUser}
            onUpdate={props.onUpdateUser}
            onCancelCreate={props.onCancelUserCreate}
          />
        </div>
      ) : null}

      {props.isAdmin && section === 'units' ? (
        <DataPanel title={copy.settingsForm.areaUnits}>
          <p className="status">{copy.settingsForm.unitsNote}</p>
          <p className="status">{copy.settingsForm.preferencesNote}</p>
        </DataPanel>
      ) : null}

      {props.isAdmin && section === 'alerts' ? (
        <DataPanel title={copy.settingsForm.areaAlerts}>
          <p className="status">{copy.settingsForm.alertsNote}</p>
          <p className="status">{copy.settingsForm.alertsSms}</p>
        </DataPanel>
      ) : null}

      {props.isAdmin && section === 'templates' ? (
        <DataPanel title={copy.settingsForm.areaTemplates}>
          <p className="status">{copy.settingsForm.templatesNote}</p>
        </DataPanel>
      ) : null}

      {props.isAdmin && section === 'integrations' ? (
        <DataPanel title={copy.settingsForm.areaIntegrations}>
          <p className="status">{copy.settingsForm.integrationsIntro}</p>
          <DataTable rows={integrationRows} columns={['capability', 'vendor', 'phase', 'status']} locale={props.locale} searchable={false} />
        </DataPanel>
      ) : null}

      {props.isAdmin && section === 'security' ? (
        <div className="settings-section">
          <DataPanel title={copy.settingsForm.areaSecurity}>
            <p className="status">{copy.settingsForm.securitySession}</p>
            <p className="status">{copy.settingsForm.securityTenant}</p>
            <p className="status">{copy.settingsForm.securityNoMfa}</p>
          </DataPanel>
          <DataPanel title={copy.settingsForm.auditTitle}>
            <PagedTable
              path="/settings/audit"
              token={props.token}
              reloadToken={props.reloadToken}
              columns={['created_at', 'actor_email', 'action', 'target']}
              locale={props.locale}
            />
          </DataPanel>
        </div>
      ) : null}
    </div>
  );
}

function blankCompany(props: Props): CompanyForm {
  return {
    displayName: String(props.company?.display_name ?? props.branding?.displayName ?? props.tenantName),
    tagline: String(props.company?.tagline ?? props.branding?.tagline ?? ''),
    primaryColor: String(props.company?.primary_color ?? props.branding?.primaryColor ?? '#0f172a'),
    accentColor: String(props.company?.accent_color ?? props.branding?.accentColor ?? '#2563eb'),
    legalName: String(props.company?.legal_name ?? ''),
    taxId: String(props.company?.tax_id ?? ''),
    address: String(props.company?.address ?? ''),
    contactEmail: String(props.company?.contact_email ?? ''),
    contactPhone: String(props.company?.contact_phone ?? ''),
  };
}

function SettingsAreaIcon({ id }: { id: Section }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };
  switch (id) {
    case 'preferences':
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="3" />
          <path d="M5 19c1.4-3 3.8-4.5 7-4.5S17.6 16 19 19" />
        </svg>
      );
    case 'company':
      return (
        <svg {...common}>
          <path d="M4 20V6l8-3 8 3v14" />
          <path d="M9 20v-5h6v5" />
          <path d="M8 9h.01M12 9h.01M16 9h.01M8 13h.01M12 13h.01M16 13h.01" />
        </svg>
      );
    case 'users':
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3" />
          <circle cx="17" cy="9" r="2.2" />
          <path d="M3.5 19c1.2-2.6 3.2-4 5.5-4s4.3 1.4 5.5 4" />
          <path d="M14.5 15.2c1.6-.3 3.2.3 4.5 2.3" />
        </svg>
      );
    case 'units':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M2 12h20M12 4c2.4 2.2 3.6 5 3.6 8s-1.2 5.8-3.6 8c-2.4-2.2-3.6-5-3.6-8s1.2-5.8 3.6-8Z" />
        </svg>
      );
    case 'alerts':
      return (
        <svg {...common}>
          <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2H4.5L6 16Z" />
          <path d="M10 19a2 2 0 0 0 4 0" />
        </svg>
      );
    case 'templates':
      return (
        <svg {...common}>
          <path d="M7 3h7l5 5v13H7V3Z" />
          <path d="M14 3v5h5M9 13h6M9 17h6" />
        </svg>
      );
    case 'integrations':
      return (
        <svg {...common}>
          <path d="M9 7v4M15 13v4" />
          <path d="M8 7h2a3 3 0 0 1 0 6H9" />
          <path d="M16 17h-2a3 3 0 0 1 0-6h1" />
        </svg>
      );
    case 'security':
      return (
        <svg {...common}>
          <path d="M12 3 5 6v6c0 4.2 2.8 7.2 7 8.5 4.2-1.3 7-4.3 7-8.5V6l-7-3Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
  }
}

function PencilIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4 11.5-11.5Z" />
    </svg>
  );
}

function text(...values: unknown[]) {
  for (const value of values) {
    const shown = String(value ?? '').trim();
    if (shown) return shown;
  }
  return '—';
}
