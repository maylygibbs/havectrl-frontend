import { FormEvent, useEffect, useMemo, useState } from 'react';
import { apiPage } from '../../api';
import { Locale, t } from '../../i18n/catalog';
import { Modal } from '../../ui/Modal';
import { PersonAvatar } from '../../ui/PersonAvatar';
import { TablePager } from '../../ui/TablePager';
import { usePagedResource } from '../../ui/usePagedResource';

export type AccountUser = {
  id: string;
  email: string;
  name: string;
  active: boolean;
  profile: string;
  profileName: string;
  profiles: string[];
  profileNames: string[];
  position: string;
  base: string;
  employeeCode: string;
  listings: DirectoryListing[];
};

export type DirectoryListing = 'crew' | 'training';

export type UserDraft = {
  name: string;
  email: string;
  password: string;
  profiles: string[];
  listings: DirectoryListing[];
  active: boolean;
};

type ProfileOption = { code: string; name: string };
type RoleGroupId = 'direction' | 'operations' | 'training' | 'other';

const ROLE_GROUP_CODES: Record<Exclude<RoleGroupId, 'other'>, string[]> = {
  direction: ['admin', 'jefe_operaciones', 'jefe_pilotos', 'jefe_sms', 'jefe_cabina', 'jefe_mantenimiento', 'jefe_despacho'],
  operations: ['piloto', 'piloto_al_mando', 'primer_oficial', 'tripulante_cabina', 'despachador', 'tecnico'],
  training: [
    'jefe_instruccion',
    'responsable_plataforma',
    'instructor',
    'evaluador',
    'coordinador_formacion',
    'emisor_academico',
    'auditor_formacion',
    'alumno_interno',
    'alumno_externo',
  ],
};

const ROLE_GROUP_ORDER: RoleGroupId[] = ['direction', 'operations', 'training', 'other'];

function groupIdFor(code: string): RoleGroupId {
  if (ROLE_GROUP_CODES.direction.includes(code)) return 'direction';
  if (ROLE_GROUP_CODES.operations.includes(code)) return 'operations';
  if (ROLE_GROUP_CODES.training.includes(code)) return 'training';
  return 'other';
}

type Props = {
  locale: Locale;
  token: string;
  reloadToken?: number;
  profiles: ProfileOption[];
  openCreate?: boolean;
  openEditEmail?: string | null;
  defaultListings?: DirectoryListing[];
  error?: string;
  onCreate: (body: UserDraft) => Promise<boolean>;
  onUpdate: (email: string, body: UserDraft) => Promise<boolean>;
  onCancelCreate?: () => void;
};

function toAccountUser(row: Record<string, unknown>): AccountUser {
  return {
    id: String(row.id ?? ''),
    email: String(row.email ?? ''),
    name: String(row.name ?? ''),
    active: row.active === true,
    profile: String(row.profile ?? ''),
    profileName: String(row.profile_name ?? ''),
    profiles: Array.isArray(row.profiles)
      ? row.profiles.map((code) => String(code))
      : row.profile
        ? [String(row.profile)]
        : [],
    profileNames: Array.isArray(row.profile_names)
      ? row.profile_names.map((name) => String(name))
      : row.profile_name
        ? [String(row.profile_name)]
        : [],
    position: String(row.position ?? ''),
    base: String(row.base ?? ''),
    employeeCode: String(row.employee_code ?? ''),
    listings: Array.isArray(row.listings)
      ? row.listings.filter((value): value is DirectoryListing => value === 'crew' || value === 'training')
      : ['crew'],
  };
}

const emptyDraft = (): UserDraft => ({
  name: '',
  email: '',
  password: '',
  profiles: [],
  listings: ['crew'],
  active: true,
});

export function UsersAccess({
  locale,
  token,
  reloadToken = 0,
  profiles,
  openCreate = false,
  openEditEmail = null,
  defaultListings,
  error = '',
  onCreate,
  onUpdate,
  onCancelCreate,
}: Props) {
  const copy = t(locale);
  const [status, setStatus] = useState('all');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<UserDraft>(emptyDraft);
  const [formTab, setFormTab] = useState<'basics' | 'link' | 'roles'>('basics');
  const [roleQuery, setRoleQuery] = useState('');
  const extraQuery = useMemo(
    () => ({ active: status === 'all' ? '' : status === 'active' ? 'true' : 'false' }),
    [status],
  );
  const list = usePagedResource('/settings/users', token, reloadToken, undefined, extraQuery);
  const visible = list.items.map(toAccountUser);

  function blankDraft(): UserDraft {
    return {
      ...emptyDraft(),
      listings: defaultListings?.length ? defaultListings : ['crew'],
    };
  }

  function startCreate() {
    setEditing(null);
    setForm(blankDraft());
    setFormTab('basics');
    setRoleQuery('');
    setOpen(true);
  }

  useEffect(() => {
    if (!openCreate || openEditEmail) return;
    startCreate();
  }, [openCreate, openEditEmail]);

  useEffect(() => {
    if (!openEditEmail) return;
    let stop = false;
    apiPage<Record<string, unknown>>('/settings/users', token, 1, openEditEmail)
      .then((page) => {
        if (stop) return;
        const match = page.items
          .map(toAccountUser)
          .find((user) => user.email.toLowerCase() === openEditEmail.toLowerCase());
        if (match) startEdit(match);
      })
      .catch(() => undefined);
    return () => {
      stop = true;
    };
  }, [openEditEmail, token]);

  function closeForm() {
    const leave = Boolean(openCreate || openEditEmail);
    setOpen(false);
    setEditing(null);
    setForm(blankDraft());
    if (leave) onCancelCreate?.();
  }

  function startEdit(user: AccountUser) {
    setEditing(user.email);
    setForm({
      name: user.name,
      email: user.email,
      password: '',
      profiles: user.profiles.length ? user.profiles : user.profile ? [user.profile] : [],
      listings: user.listings.length ? user.listings : ['crew'],
      active: user.active,
    });
    setFormTab('basics');
    setRoleQuery('');
    setOpen(true);
  }

  function toggleProfile(code: string, on: boolean) {
    setForm((current) => ({
      ...current,
      profiles: on ? [...current.profiles.filter((item) => item !== code), code] : current.profiles.filter((item) => item !== code),
    }));
  }

  const selectedProfiles = useMemo(
    () => profiles.filter((profile) => form.profiles.includes(profile.code)),
    [profiles, form.profiles],
  );

  const roleGroups = useMemo(() => {
    const needle = roleQuery.trim().toLocaleLowerCase();
    const visibleProfiles = profiles.filter((profile) => {
      if (!needle) return true;
      return `${profile.name} ${profile.code}`.toLocaleLowerCase().includes(needle);
    });
    return ROLE_GROUP_ORDER.map((id) => ({
      id,
      items: visibleProfiles.filter((profile) => groupIdFor(profile.code) === id),
    })).filter((group) => group.items.length > 0);
  }, [profiles, roleQuery]);

  const groupLabel: Record<RoleGroupId, string> = {
    direction: copy.settingsForm.roleGroupDirection,
    operations: copy.settingsForm.roleGroupOperations,
    training: copy.settingsForm.roleGroupTraining,
    other: copy.settingsForm.roleGroupOther,
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !passwordReady) {
      setFormTab('basics');
      return;
    }
    if (!form.listings.length) {
      setFormTab('link');
      return;
    }
    if (!form.profiles.length) {
      setFormTab('roles');
      return;
    }
    const ok = editing ? await onUpdate(editing, form) : await onCreate(form);
    if (!ok) return;
    setOpen(false);
    setEditing(null);
    setForm(blankDraft());
  }

  const passwordReady = editing ? form.password.length === 0 || form.password.length >= 8 : form.password.length >= 8;

  return (
    <section className="panel-light users-access">
      <header className="panel-head users-access-head">
        <div>
          <h2>{copy.settingsForm.usersTitle}</h2>
          <p className="status">{copy.settingsForm.usersIntro}</p>
        </div>
        <button type="button" className="users-create" onClick={startCreate}>
          <PlusIcon />
          {copy.settingsForm.createUser}
        </button>
      </header>

      <div className="users-toolbar">
        <label className="table-search">
          <span className="sr-only">{copy.settingsForm.userSearch}</span>
          <input
            type="search"
            value={list.q}
            placeholder={copy.settingsForm.userSearch}
            autoComplete="off"
            onChange={(event) => list.setQ(event.target.value)}
          />
        </label>
        <label className="users-status">
          <span>{copy.crew.status}</span>
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">{copy.crew.filterAll}</option>
            <option value="active">{copy.settingsForm.userActive}</option>
            <option value="suspended">{copy.settingsForm.userSuspended}</option>
          </select>
        </label>
        <span className="status">{copy.settingsForm.usersCount.replace('{count}', String(list.total))}</span>
      </div>

      <div className="table-wrap">
        <table className="data-table users-table">
          <thead>
            <tr>
              <th>{copy.settingsForm.userColumn}</th>
              <th>{copy.settingsForm.roleColumn}</th>
              <th>{copy.crew.status}</th>
              <th>{copy.settingsForm.actionsColumn}</th>
            </tr>
          </thead>
          <tbody>
            {list.loading && visible.length === 0 ? (
              <tr>
                <td colSpan={4}>
                  <p className="status">{copy.loading}</p>
                </td>
              </tr>
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan={4}>
                  <p className="status">{copy.settingsForm.usersEmpty}</p>
                </td>
              </tr>
            ) : (
              visible.map((user) => (
                <tr key={user.email}>
                  <td>
                    <div className="user-identity">
                      <PersonAvatar name={user.name} />
                      <div className="user-cell">
                        <strong>
                          {user.name}
                          {user.employeeCode ? ` (${user.employeeCode})` : ''}
                        </strong>
                        <small>{user.email}</small>
                        <small>{user.id.slice(0, 8)}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="user-cell">
                      <div className="user-roles">
                        {(user.profileNames.length ? user.profileNames : [user.profileName || user.profile].filter(Boolean)).map((role) => (
                          <span className="user-role" key={role}>{role}</span>
                        ))}
                      </div>
                      {user.position ? <small>{user.position}{user.base ? ` · ${user.base}` : ''}</small> : null}
                    </div>
                  </td>
                  <td>
                    <span className={user.active ? 'user-state is-active' : 'user-state is-off'}>
                      {user.active ? copy.settingsForm.userActive : copy.settingsForm.userSuspended}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="users-edit"
                      aria-label={`${copy.settingsForm.editUser} ${user.name}`}
                      onClick={() => startEdit(user)}
                    >
                      <PencilIcon />
                      <span className="users-tip">{copy.settingsForm.editRow}</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <TablePager locale={locale} page={list.page} pageSize={list.pageSize} total={list.total} onPage={list.setPage} />

      <Modal
        open={open}
        title={editing ? copy.settingsForm.editUser : copy.settingsForm.createUser}
        closeLabel={copy.cancel}
        onClose={closeForm}
        dialogClassName="modal-dialog-md"
      >
        <form className="user-form" onSubmit={submit} noValidate>
          <div className="user-form-tabs" role="tablist">
            {([
              ['basics', copy.settingsForm.tabBasics],
              ['link', copy.settingsForm.tabLink],
              ['roles', copy.settingsForm.tabRoles],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={formTab === id}
                className={formTab === id ? 'is-on' : ''}
                onClick={() => setFormTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
          {formTab === 'basics' ? (
            <div role="tabpanel" className="user-form-panel">
              <label htmlFor="user-name">
                {copy.settingsForm.personName}
                <input
                  id="user-name"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  minLength={2}
                  autoFocus
                />
              </label>
              <label htmlFor="user-email">
                {copy.email}
                <input
                  id="user-email"
                  type="email"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                  disabled={editing != null}
                  autoComplete="off"
                />
              </label>
              <label htmlFor="user-password">
                {editing ? copy.settingsForm.passwordOptional : copy.settingsForm.password}
                <input
                  id="user-password"
                  type="password"
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  autoComplete="new-password"
                />
                <small className="status">{editing ? copy.settingsForm.passwordHint : copy.settingsForm.passwordRule}</small>
              </label>
              {editing ? (
                <label htmlFor="user-active">
                  {copy.crew.status}
                  <select
                    id="user-active"
                    value={form.active ? 'active' : 'suspended'}
                    onChange={(event) => setForm({ ...form, active: event.target.value === 'active' })}
                  >
                    <option value="active">{copy.settingsForm.userActive}</option>
                    <option value="suspended">{copy.settingsForm.userSuspended}</option>
                  </select>
                </label>
              ) : null}
            </div>
          ) : null}
          {formTab === 'link' ? (
            <div role="tabpanel" className="user-form-panel">
              <fieldset className="user-role-checks">
                <legend>{copy.settingsForm.linkTo}</legend>
                {([
                  ['crew', copy.settingsForm.linkCrew],
                  ['training', copy.settingsForm.linkTraining],
                ] as const).map(([id, label]) => (
                  <label key={id} htmlFor={`user-link-${id}`}>
                    <input
                      id={`user-link-${id}`}
                      type="checkbox"
                      checked={form.listings.includes(id)}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          listings: event.target.checked
                            ? [...current.listings.filter((item) => item !== id), id]
                            : current.listings.filter((item) => item !== id),
                        }))
                      }
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
              <p className="status">{copy.settingsForm.linkNote}</p>
              {form.listings.length === 0 ? <p className="status">{copy.settingsForm.linkRequired}</p> : null}
            </div>
          ) : null}
          {formTab === 'roles' ? (
            <div role="tabpanel" className="user-form-panel user-access-panel">
              <div className="user-access-toolbar">
                <label className="user-role-search">
                  <span className="sr-only">{copy.settingsForm.roleSearch}</span>
                  <input
                    type="search"
                    value={roleQuery}
                    placeholder={copy.settingsForm.roleSearch}
                    autoComplete="off"
                    onChange={(event) => setRoleQuery(event.target.value)}
                  />
                </label>
                <span className="status">{copy.settingsForm.rolesSelected.replace('{count}', String(form.profiles.length))}</span>
              </div>
              {selectedProfiles.length > 0 ? (
                <div className="user-access-picked">
                  {selectedProfiles.map((profile) => (
                    <button
                      key={profile.code}
                      type="button"
                      className="user-role-chip"
                      onClick={() => toggleProfile(profile.code, false)}
                      aria-label={copy.settingsForm.roleRemove.replace('{name}', profile.name)}
                    >
                      {profile.name}
                      <span aria-hidden="true">×</span>
                    </button>
                  ))}
                </div>
              ) : null}
              <fieldset className="user-role-checks">
                <legend className="sr-only">{copy.settingsForm.rolesLegend}</legend>
                {roleGroups.length === 0 ? (
                  <p className="status">{copy.settingsForm.rolesEmpty}</p>
                ) : (
                  roleGroups.map((group) => (
                    <div className="user-role-group" key={group.id}>
                      <h3>{groupLabel[group.id]}</h3>
                      {group.items.map((profile) => (
                        <label key={profile.code}>
                          <input
                            type="checkbox"
                            checked={form.profiles.includes(profile.code)}
                            onChange={(event) => toggleProfile(profile.code, event.target.checked)}
                          />
                          {profile.name}
                        </label>
                      ))}
                    </div>
                  ))
                )}
              </fieldset>
            </div>
          ) : null}
          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="actions">
            <button type="button" className="ghost" onClick={closeForm}>
              {copy.cancel}
            </button>
            <button type="submit" disabled={!form.name.trim() || !form.email.trim() || !passwordReady || form.listings.length === 0}>
              {copy.settingsForm.saveUser}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4 11.5-11.5Z" />
    </svg>
  );
}
