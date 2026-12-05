export type Magnitude =
  | 'time'
  | 'length'
  | 'speed'
  | 'verticalSpeed'
  | 'mass'
  | 'volume'
  | 'temperature'
  | 'pressure'
  | 'fuel'
  | 'flow';

export const MAGNITUDES: Magnitude[] = [
  'time',
  'length',
  'speed',
  'verticalSpeed',
  'mass',
  'volume',
  'temperature',
  'pressure',
  'fuel',
  'flow',
];

export const UNITS: Record<Magnitude, string[]> = {
  time: ['HH:MM', 'h', 'min', 's'],
  length: ['NM', 'km', 'm', 'ft', 'mi', 'in'],
  speed: ['kt', 'km/h', 'm/s', 'mph', 'ft/min'],
  verticalSpeed: ['ft/min', 'm/s', 'm/min'],
  mass: ['kg', 'lb', 'g', 'oz', 'mg', 't'],
  volume: ['L', 'US gal', 'Imperial gal', 'm³', 'mL'],
  temperature: ['°C', '°F', 'K'],
  pressure: ['hPa', 'inHg', 'psi', 'Pa', 'kPa', 'bar', 'mmHg'],
  fuel: ['L', 'US gal', 'Imperial gal', 'kg', 'lb'],
  flow: ['L/h', 'US gal/h', 'Imperial gal/h', 'kg/h', 'lb/h'],
};

/** Nominal family densities at 15 °C (Measurement Canada V-18). Not a delivery measurement. */
export const FUEL_TYPES: { id: string; kgPerLiter: number }[] = [
  { id: 'Jet A-1', kgPerLiter: 0.8 },
  { id: 'Jet A', kgPerLiter: 0.8 },
  { id: 'Jet B', kgPerLiter: 0.76 },
  { id: 'JP-8', kgPerLiter: 0.8 },
  { id: 'AVGAS 100LL', kgPerLiter: 0.71 },
  { id: 'AVGAS 100/130', kgPerLiter: 0.71 },
  { id: 'AVGAS UL91', kgPerLiter: 0.71 },
];

const TO_BASE: Record<'length' | 'speed' | 'mass' | 'volume' | 'pressure', Record<string, number>> = {
  length: { m: 1, km: 1000, ft: 0.3048, in: 0.0254, NM: 1852, mi: 1609.344 },
  speed: { kt: 1.852, 'km/h': 1, mph: 1.609344, 'm/s': 3.6, 'ft/min': 0.018288 },
  mass: { mg: 1e-6, g: 0.001, kg: 1, t: 1000, lb: 0.45359237, oz: 0.028349523125 },
  volume: { mL: 0.001, L: 1, 'm³': 1000, 'US gal': 3.785411784, 'Imperial gal': 4.54609 },
  pressure: { Pa: 1, hPa: 100, kPa: 1000, inHg: 3386.389, psi: 6894.757293168, bar: 100000, mmHg: 133.322387415 },
};

const VERTICAL_MPS: Record<string, number> = { 'm/s': 1, 'm/min': 1 / 60, 'ft/min': 0.3048 / 60 };
const FUEL_VOLUME: Record<string, number> = { L: 1, 'US gal': 3.785411784, 'Imperial gal': 4.54609 };
const FUEL_MASS: Record<string, number> = { kg: 1, lb: 0.45359237 };
const FLOW_VOLUME: Record<string, number> = { 'L/h': 1, 'US gal/h': 3.785411784, 'Imperial gal/h': 4.54609 };
const FLOW_MASS: Record<string, number> = { 'kg/h': 1, 'lb/h': 0.45359237 };

export type ConvertResult =
  | { ok: true; value: number; text: string; unit: string; estimated?: boolean }
  | { ok: false; reason: 'empty' | 'invalid' | 'range' | 'unit' };

export function convertUnit(magnitude: Magnitude, raw: string, from: string, to: string, fuelId?: string): ConvertResult {
  const input = raw.trim();
  if (!input) return { ok: false, reason: 'empty' };
  if (!UNITS[magnitude].includes(from) || !UNITS[magnitude].includes(to)) {
    return { ok: false, reason: 'unit' };
  }
  const value = magnitude === 'time' ? timeToHours(input, from) : readNumber(input);
  if (value == null) return { ok: false, reason: 'invalid' };
  if (magnitude === 'temperature') {
    const kelvin = toKelvin(value, from);
    if (kelvin == null || kelvin < 0) return { ok: false, reason: 'range' };
    return finish(fromKelvin(kelvin, to), to);
  }
  if (magnitude === 'time') {
    if (value < 0) return { ok: false, reason: 'range' };
    if (to === 'HH:MM') return { ok: true, value, text: clockFromHours(value), unit: to };
    return finish(fromHours(value, to), to);
  }
  if (magnitude === 'verticalSpeed') {
    return finish((value * VERTICAL_MPS[from]) / VERTICAL_MPS[to], to);
  }
  if (magnitude === 'fuel') return convertFuel(value, from, to, fuelId);
  if (magnitude === 'flow') return convertFlow(value, from, to);
  if (value < 0) return { ok: false, reason: 'range' };
  const table = TO_BASE[magnitude];
  return finish((value * table[from]) / table[to], to);
}

function convertFuel(value: number, from: string, to: string, fuelId?: string): ConvertResult {
  if (value < 0) return { ok: false, reason: 'range' };
  const fromVolume = from in FUEL_VOLUME;
  const toVolume = to in FUEL_VOLUME;
  if (fromVolume === toVolume) {
    const table = fromVolume ? FUEL_VOLUME : FUEL_MASS;
    return finish((value * table[from]) / table[to], to);
  }
  const density = FUEL_TYPES.find((item) => item.id === fuelId)?.kgPerLiter;
  if (!density) return { ok: false, reason: 'unit' };
  const kilograms = fromVolume ? value * FUEL_VOLUME[from] * density : value * FUEL_MASS[from];
  const out = toVolume ? kilograms / density / FUEL_VOLUME[to] : kilograms / FUEL_MASS[to];
  const done = finish(out, to);
  return done.ok ? { ...done, estimated: true } : done;
}

function convertFlow(value: number, from: string, to: string): ConvertResult {
  if (value < 0) return { ok: false, reason: 'range' };
  const volume = from in FLOW_VOLUME && to in FLOW_VOLUME;
  const mass = from in FLOW_MASS && to in FLOW_MASS;
  if (!volume && !mass) return { ok: false, reason: 'unit' };
  const table = volume ? FLOW_VOLUME : FLOW_MASS;
  return finish((value * table[from]) / table[to], to);
}

export function formatMeasure(value: number): string {
  if (!Number.isFinite(value)) return '';
  const text = value.toFixed(9).replace(/\.?0+$/, '');
  return text === '-0' ? '0' : text;
}

function finish(value: number, unit: string): ConvertResult {
  if (!Number.isFinite(value)) return { ok: false, reason: 'invalid' };
  return { ok: true, value, text: formatMeasure(value), unit };
}

function readNumber(input: string): number | null {
  if (!/^-?\d+(\.\d+)?$/.test(input)) return null;
  const value = Number(input);
  return Number.isFinite(value) ? value : null;
}

function timeToHours(input: string, unit: string): number | null {
  if (unit === 'HH:MM') {
    const match = /^(\d+):([0-5]\d)$/.exec(input);
    if (!match) return null;
    return Number(match[1]) + Number(match[2]) / 60;
  }
  const value = readNumber(input);
  if (value == null) return null;
  if (unit === 's') return value / 3600;
  if (unit === 'min') return value / 60;
  if (unit === 'h') return value;
  return null;
}

function fromHours(hours: number, unit: string): number {
  if (unit === 'min') return hours * 60;
  if (unit === 's') return hours * 3600;
  return hours;
}

function clockFromHours(hours: number): string {
  const total = Math.round(hours * 60);
  const whole = Math.floor(total / 60);
  const minutes = total % 60;
  return `${whole}:${String(minutes).padStart(2, '0')}`;
}

function toKelvin(value: number, unit: string): number | null {
  if (unit === 'K') return value;
  if (unit === '°C') return value + 273.15;
  if (unit === '°F') return ((value - 32) * 5) / 9 + 273.15;
  return null;
}

function fromKelvin(kelvin: number, unit: string): number {
  if (unit === 'K') return kelvin;
  if (unit === '°C') return kelvin - 273.15;
  return ((kelvin - 273.15) * 9) / 5 + 32;
}
