export type Equipment = 'unknown' | 'yes' | 'no';

export type PlanForm = {
  format: 'icao' | 'inac';
  scope: '' | 'national' | 'international';
  formNumber: string;
  addressees: string;
  filingTime: string;
  originator: string;
  specificAddress: string;
  delegated: boolean;
  identification: string;
  rules: string;
  flightType: string;
  number: string;
  aircraftType: string;
  wake: string;
  comNav: string;
  surveillance: string;
  departure: string;
  departureTime: string;
  speed: string;
  level: string;
  route: string;
  destination: string;
  eet: string;
  alternate: string;
  alternate2: string;
  other: string;
  endurance: string;
  persons: string;
  radioU: Equipment;
  radioV: Equipment;
  radioE: Equipment;
  survivalP: Equipment;
  survivalD: Equipment;
  survivalM: Equipment;
  survivalJ: Equipment;
  jackets: Equipment;
  jacketL: Equipment;
  jacketF: Equipment;
  jacketU: Equipment;
  jacketV: Equipment;
  dinghies: Equipment;
  dinghyNumber: string;
  dinghyCapacity: string;
  dinghyCover: Equipment;
  dinghyColor: string;
  aircraftColor: string;
  remarks: string;
  remarksNone: boolean;
  pic: string;
  picLicense: string;
  fo: string;
  foLicense: string;
  filedBy: string;
  filedLicense: string;
  company: string;
  changes: string;
  manifestFlight: string;
  manifestRemarks: string;
};

export type PlanPassenger = { name: string; surname: string; document: string; nationality: string };

export type PlanRecord = {
  message: string;
  status: string;
  evidence: string;
  notes: string;
  form: PlanForm;
  passengers: PlanPassenger[];
  date?: string;
  reference?: string;
  registration?: string;
};

const EQUIPMENT: Equipment[] = ['unknown', 'yes', 'no'];

export function emptyPlan(): PlanForm {
  return {
    format: 'icao',
    scope: '',
    formNumber: '',
    addressees: '',
    filingTime: '',
    originator: '',
    specificAddress: '',
    delegated: false,
    identification: '',
    rules: '',
    flightType: '',
    number: '',
    aircraftType: '',
    wake: '',
    comNav: '',
    surveillance: '',
    departure: '',
    departureTime: '',
    speed: '',
    level: '',
    route: '',
    destination: '',
    eet: '',
    alternate: '',
    alternate2: '',
    other: '',
    endurance: '',
    persons: '',
    radioU: 'unknown',
    radioV: 'unknown',
    radioE: 'unknown',
    survivalP: 'unknown',
    survivalD: 'unknown',
    survivalM: 'unknown',
    survivalJ: 'unknown',
    jackets: 'unknown',
    jacketL: 'unknown',
    jacketF: 'unknown',
    jacketU: 'unknown',
    jacketV: 'unknown',
    dinghies: 'unknown',
    dinghyNumber: '',
    dinghyCapacity: '',
    dinghyCover: 'unknown',
    dinghyColor: '',
    aircraftColor: '',
    remarks: '',
    remarksNone: false,
    pic: '',
    picLicense: '',
    fo: '',
    foLicense: '',
    filedBy: '',
    filedLicense: '',
    company: '',
    changes: '',
    manifestFlight: '',
    manifestRemarks: '',
  };
}

function asEquipment(value: unknown): Equipment {
  return EQUIPMENT.includes(value as Equipment) ? (value as Equipment) : 'unknown';
}

export function planForm(data: { form?: unknown; fields?: Record<string, unknown> } | PlanForm): PlanForm {
  if (data && typeof data === 'object' && 'identification' in data && !('form' in data) && !('fields' in data)) {
    return { ...emptyPlan(), ...(data as PlanForm) };
  }
  const row = data as { form?: unknown; fields?: Record<string, unknown> };
  if (row.form && typeof row.form === 'object') {
    const raw = row.form as Record<string, unknown>;
    const base = emptyPlan();
    for (const key of Object.keys(base) as (keyof PlanForm)[]) {
      if (raw[key] === undefined) continue;
      if (typeof base[key] === 'boolean') (base as Record<string, unknown>)[key] = Boolean(raw[key]);
      else if (EQUIPMENT.includes(base[key] as Equipment)) (base as Record<string, unknown>)[key] = asEquipment(raw[key]);
      else (base as Record<string, unknown>)[key] = String(raw[key] ?? '');
    }
    if (base.format !== 'inac') base.format = 'icao';
    return base;
  }
  const fields = row.fields ?? {};
  return { ...emptyPlan(), identification: String(fields['7'] ?? ''), other: String(fields['18'] ?? '') };
}

export const editingPlanForm = planForm;

export function wrapFormText(value: string, width: number) {
  const result: string[] = [];
  for (const paragraph of String(value || '').split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if (line && line.length + word.length + 1 > width) {
        result.push(line);
        line = '';
      }
      if (word.length > width) {
        if (line) {
          result.push(line);
          line = '';
        }
        for (let i = 0; i < word.length; i += width) result.push(word.slice(i, i + width));
      } else line += (line ? ' ' : '') + word;
    }
    if (line || !paragraph) result.push(line);
  }
  return result;
}

export function populatedPassengers(value: unknown): unknown {
  return Array.isArray(value)
    ? value.filter(
        (row) =>
          !row ||
          typeof row !== 'object' ||
          ['name', 'surname', 'document', 'nationality'].some((key) =>
            String((row as Record<string, unknown>)[key] ?? '').trim(),
          ),
      )
    : value;
}

const clock = /^(?:[01]\d|2[0-3])[0-5]\d$/;
const duration = /^\d{2}[0-5]\d$/;

export function planIssues(f: PlanForm, message = 'FPL', complete = true) {
  const issues: string[] = [];
  if (f.remarksNone && f.remarks.trim()) issues.push('remarksNone');
  const check = (key: keyof PlanForm, regex: RegExp, label: string, required = true) => {
    const value = String(f[key] || '');
    if ((complete && required && !value) || (value && !regex.test(value))) issues.push(label);
  };
  check('identification', /^(?=.{1,7}$)[A-Z0-9]+(?:-[A-Z0-9]+)?$/, 'identification');
  check('departure', /^[A-Z]{4}$/, 'departure');
  check('departureTime', clock, 'departureTime');
  check('destination', /^[A-Z]{4}$/, 'destination');
  if (f.delegated) {
    check('filingTime', /^(?:0[1-9]|[12]\d|3[01])(?:[01]\d|2[0-3])[0-5]\d$/, 'filingTime', false);
    check('originator', /^[A-Z]{8}$/, 'originator', false);
    if (f.addressees && f.addressees.split(/\s+/).some((item) => !/^[A-Z]{8}$/.test(item))) issues.push('addressees');
  }
  if (message !== 'FPL') {
    if (complete && message === 'CHG' && !f.changes) issues.push('chgBox');
    return issues;
  }
  check('rules', /^[IVYZ]$/, 'rules');
  check('flightType', /^[SNGMX]$/, 'flightType');
  check('number', /^[1-9]\d?$/, 'number', false);
  check('aircraftType', /^[A-Z0-9]{2,4}$/, 'aircraftType');
  check('wake', /^[HML]$/, 'wake');
  check('comNav', /^[A-Z0-9]+$/, 'comNav');
  check('surveillance', /^[A-Z0-9]+$/, 'surveillance');
  check('speed', /^(?:[KN]\d{4}|M\d{3})$/, 'speed');
  check('level', /^(?:[FA]\d{3}|[SM]\d{4}|VFR)$/, 'level');
  check('eet', duration, 'eet');
  check('alternate', /^[A-Z]{4}$/, 'alternate', false);
  check('alternate2', /^[A-Z]{4}$/, 'alternate2', false);
  check('endurance', duration, 'endurance');
  check('persons', /^(?:\d{1,3}|TBN)$/, 'persons');
  if (complete && !f.route) issues.push('route');
  if (complete && !f.other) issues.push('other');
  if (complete && !f.pic) issues.push('pic');
  if (complete && f.format === 'inac' && !f.scope) issues.push('inacScope');
  for (const [k, tag] of [
    ['departure', 'DEP/'],
    ['destination', 'DEST/'],
    ['aircraftType', 'TYP/'],
    ['alternate', 'ALTN/'],
    ['alternate2', 'ALTN/'],
  ] as const) {
    if (complete && f[k] === 'ZZZZ' && !f.other.includes(tag)) issues.push(`missingTag:${tag}`);
  }
  if (complete && f.departure === 'AFIL' && !f.other.includes('DEP/')) issues.push('afil');
  if (complete && ['Y', 'Z'].includes(f.rules) && !/(?:^|\s)(IFR|VFR)(?:\s|$)/.test(f.route)) issues.push('rulesChange');
  if (f.dinghies === 'yes') {
    check('dinghyNumber', /^\d{1,2}$/, 'dinghyNumber');
    check('dinghyCapacity', /^\d{1,3}$/, 'dinghyCapacity');
    if (complete && !f.dinghyColor) issues.push('dinghyColor');
  }
  return issues;
}

export function planFields(f: PlanForm) {
  return {
    '7': f.identification.replace(/-/g, ''),
    '8': f.rules + f.flightType,
    '9': (f.number === '1' ? '' : f.number) + f.aircraftType + '/' + f.wake,
    '10': f.comNav + '/' + f.surveillance,
    '13': f.departure + f.departureTime,
    '15': f.speed + f.level + ' ' + f.route,
    '16': f.destination + f.eet + ' ' + [f.alternate, f.alternate2].filter(Boolean).join(' '),
    '18': f.other,
    '19': 'E/' + f.endurance + ' P/' + f.persons + ' C/' + f.pic,
  };
}
