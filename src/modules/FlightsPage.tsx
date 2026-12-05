import { FormEvent, useEffect, useMemo, useState } from 'react';
import { api, type FlightsAccess } from '../api';
import { Locale, t } from '../i18n/catalog';
import { DataPanel, ModuleHero, ModuleTabs } from '../ui/ModuleChrome';
import { Modal } from '../ui/Modal';
import { FlightDetailPanel } from './FlightDetailPanel';
import { UnitConverterPanel } from './flights/UnitConverterPanel';
import { emptyPlan, planForm } from './flights/fpl/flight-plan';
import { FlightPlanEditor, type PlanRecord } from './flights/fpl/FlightPlanEditor';
import { WeightBalancePanel } from './flights/WeightBalancePanel';
import { PagedTable } from '../ui/PagedTable';
import { scrollToOpenedSection } from '../ui/scroll-section';
import { cellText } from '../ui/table';
import { flightColumnLabel } from './flights/flight-labels';
import { CloseIcon, PlusIcon } from './flights/flight-icons';

export type FlightForm = {
  code: string;
  aircraftId: string;
  flightDate: string;
  origin: string;
  destination: string;
  eobt: string;
  status: string;
};

type Props = {
  locale: Locale;
  token: string;
  reloadToken?: number;
  flightsAccess?: FlightsAccess;
  detail: Record<string, unknown> | null;
  aircraftOptions: Record<string, unknown>[];
  flightForm: FlightForm;
  showFlightForm: boolean;
  onOpen: (id: string) => void;
  onCloseDetail: () => void;
  onStartCreateFlight: () => void;
  onFlightFormChange: (form: FlightForm) => void;
  onShowFlightForm: (show: boolean) => void;
  onSubmitFlight: (event: FormEvent<HTMLFormElement>) => void;
  onAddLeg: (flightId: string, body: { origin: string; destination: string; eet: string }) => Promise<boolean>;
  onDeleteLeg: (legId: string) => Promise<boolean>;
  onSaveFlightLog: (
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
  ) => Promise<boolean>;
  crewOptions: { id: string; full_name: string }[];
  onNotice: (message: string) => void;
  onError: (message: string) => void;
};

export function FlightsPage({
  locale,
  token,
  reloadToken = 0,
  flightsAccess = 'full',
  detail,
  aircraftOptions,
  flightForm,
  showFlightForm,
  onOpen,
  onCloseDetail,
  onStartCreateFlight,
  onFlightFormChange,
  onShowFlightForm,
  onSubmitFlight,
  onAddLeg,
  onDeleteLeg,
  onSaveFlightLog,
  crewOptions,
  onNotice,
  onError,
}: Props) {
  const copy = t(locale);
  const canWrite = flightsAccess === 'full';
  const [tab, setTab] = useState<'plan' | 'log' | 'wb' | 'converter'>(flightsAccess === 'log' ? 'log' : 'plan');
  const [plan, setPlan] = useState<PlanRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const registration = String(detail?.registration ?? '');
  const planFromDetail = useMemo(() => {
    if (!detail) return null;
    const raw = (detail.plan as Record<string, unknown> | null) ?? null;
    const form = planForm({ form: (raw?.form as Record<string, unknown>) ?? { identification: raw?.identification, route: raw?.route } });
    if (detail.origin) form.departure = form.departure || String(detail.origin);
    if (detail.destination) form.destination = form.destination || String(detail.destination);
    if (detail.eobt) form.departureTime = form.departureTime || String(detail.eobt);
    return {
      message: String(raw?.message ?? 'FPL'),
      status: String(raw?.presentation_status ?? raw?.fpl_status ?? 'draft'),
      evidence: String(raw?.evidence ?? ''),
      notes: String(raw?.notes ?? ''),
      form: { ...emptyPlan(), ...form },
      passengers: Array.isArray(raw?.passengers) ? (raw.passengers as PlanRecord['passengers']) : [],
      date: String(detail.flight_date ?? ''),
      reference: String(detail.code ?? ''),
      registration,
    } satisfies PlanRecord;
  }, [detail, registration]);

  useEffect(() => {
    setPlan(null);
  }, [detail?.id]);

  useEffect(() => {
    if (flightsAccess === 'log' && (tab === 'plan' || tab === 'wb')) setTab('log');
  }, [flightsAccess, tab]);

  return (
    <div className="module-page">
      <ModuleHero
        title={copy.modules.flights}
        subtitle={copy.moduleSubs.flights}
        image="/heroes/hero-flights.jpeg"
        meta={detail ? `${detail.registration ?? ''} · ${detail.code ?? ''}` : undefined}
      />
      <ModuleTabs
        tabs={[
          ...(canWrite ? [{ id: 'plan', label: copy.tabs.flightPlan }] : []),
          { id: 'log', label: copy.tabs.dailyLog },
          ...(canWrite ? [{ id: 'wb', label: copy.tabs.weightBalance }] : []),
          { id: 'converter', label: copy.tabs.unitConverter },
        ]}
        active={tab}
        onChange={(id) => {
          setTab(id as typeof tab);
          onCloseDetail();
          onShowFlightForm(false);
        }}
      />

      <Modal
        open={showFlightForm}
        title={copy.flightsForm.newFlight}
        closeLabel={copy.cancel}
        onClose={() => onShowFlightForm(false)}
      >
        <form className="stack" onSubmit={onSubmitFlight}>
          <label htmlFor="flight-code">{copy.flightsForm.code}</label>
          <input
            id="flight-code"
            value={flightForm.code}
            onChange={(e) => onFlightFormChange({ ...flightForm, code: e.target.value })}
            required
          />
          <label htmlFor="flight-aircraft">{copy.flightsForm.aircraft}</label>
          <select
            id="flight-aircraft"
            value={flightForm.aircraftId}
            onChange={(e) => onFlightFormChange({ ...flightForm, aircraftId: e.target.value })}
            required
          >
            <option value="">—</option>
            {aircraftOptions.filter((ac) => ac.kind !== 'simulator').map((ac) => (
              <option key={String(ac.id)} value={String(ac.id)}>
                {String(ac.registration)} · {String(ac.model)}
              </option>
            ))}
          </select>
          <label htmlFor="flight-date">{copy.flightsForm.flightDate}</label>
          <input
            id="flight-date"
            type="date"
            value={flightForm.flightDate}
            onChange={(e) => onFlightFormChange({ ...flightForm, flightDate: e.target.value })}
            required
          />
          <label htmlFor="flight-origin">{copy.flightsForm.origin}</label>
          <input
            id="flight-origin"
            value={flightForm.origin}
            onChange={(e) => onFlightFormChange({ ...flightForm, origin: e.target.value })}
            required
            maxLength={4}
          />
          <label htmlFor="flight-destination">{copy.flightsForm.destination}</label>
          <input
            id="flight-destination"
            value={flightForm.destination}
            onChange={(e) => onFlightFormChange({ ...flightForm, destination: e.target.value })}
            required
            maxLength={4}
          />
          <label htmlFor="flight-eobt">{copy.flightsForm.eobt}</label>
          <input
            id="flight-eobt"
            value={flightForm.eobt}
            onChange={(e) => onFlightFormChange({ ...flightForm, eobt: e.target.value })}
            placeholder="0800"
          />
          <label htmlFor="flight-status">{copy.flightsForm.status}</label>
          <select
            id="flight-status"
            value={flightForm.status}
            onChange={(e) => onFlightFormChange({ ...flightForm, status: e.target.value })}
          >
            <option value="planned">{copy.flightsForm.opPlanned}</option>
            <option value="assigned">{copy.flightsForm.opAssigned}</option>
            <option value="ready">{copy.flightsForm.opReady}</option>
            <option value="departed">{copy.flightsForm.opDeparted}</option>
            <option value="arrived">{copy.flightsForm.opArrived}</option>
            <option value="cancelled">{copy.flightsForm.opCancelled}</option>
          </select>
          <div className="actions">
            <button type="button" className="ghost" onClick={() => onShowFlightForm(false)}>
              {copy.cancel}
            </button>
            <button type="submit">{copy.flightsForm.newFlight}</button>
          </div>
        </form>
      </Modal>

      {tab === 'plan' && canWrite && (
        <>
          <div className="module-toolbar">
            <button type="button" className="settings-icon-button" aria-label={copy.flightsForm.newFlight} onClick={onStartCreateFlight}>
              <PlusIcon />
              <span className="users-tip">{copy.flightsForm.newFlight}</span>
            </button>
          </div>
          <DataPanel title={copy.tabs.flightPlan}>
            <PagedTable
              path="/flights"
              token={token}
              reloadToken={reloadToken}
              columns={['code', 'registration', 'origin', 'destination', 'status', 'fpl_status', 'review_status']}
              locale={locale}
              onOpen={(id) => {
                void Promise.resolve(onOpen(id)).then(() => scrollToOpenedSection());
              }}
              compactOpen
              selectedId={detail ? String(detail.id) : null}
              renderCell={(column, row) => flightColumnLabel(locale, column, row[column]) ?? cellText(row[column])}
            />
          </DataPanel>
          {detail && (plan ?? planFromDetail) ? (
            <section className="panel-light" data-opened-section>
              <div className="module-toolbar">
                <button type="button" className="ghost settings-icon-button" aria-label={copy.flightsForm.closeFlight} onClick={onCloseDetail}>
                  <CloseIcon />
                  <span className="users-tip">{copy.flightsForm.closeFlight}</span>
                </button>
              </div>
              <FlightPlanEditor
                locale={locale}
                data={plan ?? planFromDetail!}
                onChange={(next) => {
                  if (typeof next === 'function') setPlan((current) => (current ? next(current) : current));
                  else setPlan(next);
                }}
                registration={registration}
                busy={busy}
                onSave={async () => {
                  const current = plan ?? planFromDetail!;
                  setBusy(true);
                  try {
                    await api(`/flights/${detail.id}/plan`, token, {
                      method: 'PUT',
                      body: JSON.stringify({
                        message: current.message,
                        format: current.form.format,
                        status: current.status,
                        evidence: current.evidence,
                        notes: current.notes,
                        form: current.form,
                        passengers: current.passengers,
                      }),
                    });
                    onNotice(copy.saved);
                    onOpen(String(detail.id));
                  } catch (err) {
                    onError(err instanceof Error ? err.message : 'Request failed');
                  } finally {
                    setBusy(false);
                  }
                }}
              />
            </section>
          ) : null}
        </>
      )}

      {tab === 'log' && (
        <DataPanel title={copy.tabs.dailyLog}>
          <PagedTable
            path="/flights"
            token={token}
            reloadToken={reloadToken}
            columns={['code', 'registration', 'origin', 'destination', 'review_status', 'status']}
            locale={locale}
            onOpen={(id) => {
              void Promise.resolve(onOpen(id)).then(() => scrollToOpenedSection());
            }}
            compactOpen
            selectedId={detail ? String(detail.id) : null}
            renderCell={(column, row) => flightColumnLabel(locale, column, row[column]) ?? cellText(row[column])}
          />
          {detail ? (
            <section className="panel-light" data-opened-section>
              <FlightDetailPanel
                locale={locale}
                detail={detail}
                canWrite={canWrite}
                onAddLeg={onAddLeg}
                onDeleteLeg={onDeleteLeg}
                onSaveLog={onSaveFlightLog}
                crewOptions={crewOptions}
                onClose={onCloseDetail}
              />
            </section>
          ) : (
            <p className="status">{copy.flightsForm.emptyLog}</p>
          )}
        </DataPanel>
      )}

      {tab === 'wb' && canWrite ? (
        <DataPanel title={copy.tabs.weightBalance}>
          <PagedTable
            path="/flights"
            token={token}
            reloadToken={reloadToken}
            columns={['code', 'registration', 'origin', 'destination', 'status']}
            locale={locale}
            onOpen={(id) => {
              void Promise.resolve(onOpen(id)).then(() => scrollToOpenedSection());
            }}
            compactOpen
            selectedId={detail ? String(detail.id) : null}
            renderCell={(column, row) => flightColumnLabel(locale, column, row[column]) ?? cellText(row[column])}
          />
          {detail ? (
            <section className="panel-light" data-opened-section>
              <WeightBalancePanel
                locale={locale}
                token={token}
                flight={detail}
                initial={(detail.weightBalance as Record<string, unknown> | null) ?? null}
                onClose={onCloseDetail}
                onNotice={onNotice}
                onError={onError}
              />
            </section>
          ) : (
            <p className="status">{copy.flightsForm.emptyWb}</p>
          )}
        </DataPanel>
      ) : null}
      {tab === 'converter' ? (
        <DataPanel title={copy.tabs.unitConverter}>
          <UnitConverterPanel locale={locale} />
        </DataPanel>
      ) : null}
    </div>
  );
}
