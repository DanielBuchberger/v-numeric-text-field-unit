/**
 * Units of every quantity as factors to the SI unit of the quantity: value in SI = value * factor.
 * Units with a zero point other than the SI unit (absolute temperatures) give { factor, offset }:
 * value in SI = (value + offset) * factor / divisor.
 *
 * Factors that are fractions are given as per(numerator, denominator), e.g. per(1e3, HOUR) for t/h: multiplying and
 * dividing by exact numbers rounds once per operation, a precomputed 0.2777... or 5/9 would add its own error.
 * Factors below 1 that are the inverse of an integer (1e-3, 1e-6) are divided by that integer automatically.
 *
 * Adding a unit is one line here; the round trip test covers it automatically.
 */
export interface UnitDefinition {
  factor: number;
  divisor?: number;
  offset?: number;
}

/** factor as fraction: value in SI = value * factor / divisor */
const per = (factor: number, divisor: number): UnitDefinition => ({ factor, divisor });

export interface QuantityDefinition {
  si: string;
  units: Readonly<Record<string, number | UnitDefinition>>;
}

const KCAL = 4184; // thermochemical calorie, J/kcal
const KWH = 3.6e6; // J/kWh
const HOUR = 3600; // s
const DAY = 86400; // s

export const QUANTITIES = {
  area: {
    si: 'm²',
    units: { 'm²': 1, 'dm²': 1e-2, 'cm²': 1e-4, 'mm²': 1e-6, 'km²': 1e6 },
  },
  areaSpecificMassflow: {
    // grate load of pelletizing / sintering machines
    si: 'kg/(m²*s)',
    units: { 'kg/(m²*s)': 1, 'kg/(m²*h)': per(1, HOUR), 't/(m²*h)': per(1e3, HOUR), 't/(m²*d)': per(1e3, DAY) },
  },
  density: {
    si: 'kg/m³',
    units: { 'kg/m³': 1, 'g/m³': 1e-3, 'g/cm³': 1e3, 't/m³': 1e3, 'kg/dm³': 1e3, 'kg/l': 1e3 },
  },
  dynamicViscosity: {
    si: 'Pas',
    units: { Pas: 1, mPas: 1e-3, µPas: 1e-6 },
  },
  energy: {
    si: 'J',
    units: { J: 1, kJ: 1e3, MJ: 1e6, GJ: 1e9, Wh: KWH / 1e3, kWh: KWH, MWh: KWH * 1e3, kcal: KCAL },
  },
  energyFlow: {
    si: 'W',
    units: { W: 1, kW: 1e3, MW: 1e6, 'J/s': 1, 'MJ/h': per(1e6, HOUR), 'MJ/min': per(1e6, 60) },
  },
  force: {
    si: 'N',
    units: { N: 1, daN: 10, kN: 1e3 },
  },
  heatFlux: {
    si: 'W/m²',
    units: { 'W/m²': 1, 'kW/m²': 1e3, 'MW/m²': 1e6 },
  },
  heatTransferCoefficient: {
    si: 'W/(m²*K)',
    units: { 'W/(m²*K)': 1, 'kW/(m²*K)': 1e3, 'MW/(m²*K)': 1e6, 'W/m²K': 1, 'kW/m²K': 1e3 },
  },
  kinematicViscosity: {
    si: 'm²/s',
    units: { 'm²/s': 1 },
  },
  length: {
    si: 'm',
    units: { km: 1e3, m: 1, dm: 1e-1, cm: 1e-2, mm: 1e-3, µm: 1e-6, Å: 1e-10 },
  },
  mass: {
    si: 'kg',
    units: { kg: 1, g: 1e-3, mg: 1e-6, t: 1e3 },
  },
  massflow: {
    si: 'kg/s',
    units: { 'kg/s': 1, 'kg/h': per(1, HOUR), 't/h': per(1e3, HOUR), 'kg/min': per(1, 60), 't/d': per(1e3, DAY) },
  },
  molarEnergy: {
    si: 'J/mol',
    units: { 'J/mol': 1, 'J/kmol': 1e-3, 'kJ/mol': 1e3, 'kJ/kmol': 1, 'MJ/mol': 1e6, 'MJ/kmol': 1e3 },
  },
  molarEntropy: {
    si: 'J/molK',
    units: { 'J/molK': 1, 'J/kmolK': 1e-3, 'kJ/molK': 1e3, 'kJ/kmolK': 1 },
  },
  molarFlow: {
    si: 'mol/s',
    units: { 'mol/s': 1, 'kmol/s': 1e3, 'mol/h': per(1, HOUR), 'kmol/h': per(1e3, HOUR) },
  },
  molarMass: {
    si: 'kg/mol',
    units: { 'kg/mol': 1, 'g/mol': 1e-3, 'kg/kmol': 1e-3 },
  },
  molarVolume: {
    si: 'm³/mol',
    units: { 'm³/mol': 1, 'm³/kmol': 1e-3 },
  },
  pressure: {
    si: 'Pa',
    units: { Pa: 1, kPa: 1e3, MPa: 1e6, bar: 1e5, mbar: 1e2, atm: 101325, hPa: 1e2, mmWS: 9.80665, 'mmH₂O': 9.80665 },
  },
  ratio: {
    si: '',
    units: { '': 1, '%': 1e-2, '‰': 1e-3, ppm: 1e-6, 'h/a': per(1, 8760), '%vol': 1e-2, '%mol': 1e-2, '%mass': 1e-2 },
  },
  rotationalSpeed: {
    si: 'Hz',
    units: { Hz: 1, rpm: per(1, 60), '1/s': 1, '1/min': per(1, 60) },
  },
  specificEnergy: {
    si: 'J/kg',
    units: {
      'J/kg': 1,
      'kJ/kg': 1e3,
      'MJ/kg': 1e6,
      'kWh/kg': KWH,
      'MWh/kg': KWH * 1e3,
      'kcal/kg': KCAL,
      'MJ/t': 1e3,
      'GJ/t': 1e6,
      'kWh/t': KWH / 1e3,
    },
  },
  specificEntropy: {
    si: 'J/kgK',
    units: { 'J/kgK': 1, 'kJ/kgK': 1e3, 'MJ/kgK': 1e6 },
  },
  specificStandardVolume: {
    // e.g. air demand per mass of fuel
    si: 'Nm³/kg',
    units: { 'Nm³/kg': 1, 'Nm³/t': 1e-3 },
  },
  specificSurface: {
    // e.g. Blaine fineness
    si: 'm²/kg',
    units: { 'm²/kg': 1, 'cm²/g': 0.1, 'm²/g': 1e3 },
  },
  standardDensity: {
    si: 'kg/Nm³',
    units: { 'kg/Nm³': 1, 'g/Nm³': 1e-3, 'g/Ncm³': 1e3, 'mg/Nm³': 1e-6 },
  },
  standardMolarVolume: {
    // molar volume at standard conditions
    si: 'Nm³/mol',
    units: { 'Nm³/mol': 1, 'Nm³/kmol': 1e-3 },
  },
  standardVolumeflow: {
    si: 'Nm³/s',
    units: { 'Nm³/h': per(1, HOUR), 'Nm³/s': 1 },
  },
  swellIndex: {
    si: 'm³/kg',
    units: { 'm³/kg': 1, 'ml/2g': 5e-4 },
  },
  temperature: {
    si: 'K',
    units: { '°C': { factor: 1, offset: 273.15 }, K: 1, '°F': { factor: 5, divisor: 9, offset: 459.67 } },
  },
  temperatureDifference: {
    // no zero point offset: a difference of 10 °C is 10 K
    si: 'K',
    units: { K: 1, '°C': 1, '°F': per(5, 9) },
  },
  thermalConductivity: {
    si: 'W/(m*K)',
    units: {
      'W/(m*K)': 1,
      'kW/(m*K)': 1e3,
      'MW/(m*K)': 1e6,
      'GW/(m*K)': 1e9,
      'W/mK': 1,
      'kW/mK': 1e3,
      'MW/mK': 1e6,
      'GW/mK': 1e9,
    },
  },
  time: {
    si: 's',
    units: { ms: 1e-3, s: 1, min: 60, h: HOUR, d: DAY },
  },
  unitless: {
    si: '',
    units: { '': 1 },
  },
  velocity: {
    si: 'm/s',
    units: { 'm/s': 1, 'm/min': per(1, 60), 'km/h': per(1e3, HOUR) },
  },
  volume: {
    si: 'm³',
    units: { 'm³': 1, 'dm³': 1e-3, l: 1e-3, 'cm³': 1e-6, ml: 1e-6 },
  },
  volumeflow: {
    // operating volume; a standard volume (Nm³) is the quantity standardVolumeflow
    si: 'm³/s',
    units: { 'm³/h': per(1, HOUR), 'm³/s': 1 },
  },
  volumetricEnergy: {
    si: 'J/Nm³',
    units: { 'J/Nm³': 1, 'kJ/Nm³': 1e3, 'MJ/Nm³': 1e6, 'kWh/Nm³': KWH, 'MWh/Nm³': KWH * 1e3, 'kcal/Nm³': KCAL },
  },
} as const satisfies Record<string, QuantityDefinition>;

export type QuantityType = keyof typeof QUANTITIES;

/** units of a quantity; distributive, so Unit<QuantityType> is the union of all units */
export type Unit<T extends QuantityType> = T extends QuantityType
  ? Extract<keyof (typeof QUANTITIES)[T]['units'], string>
  : never;

export const QUANTITY_TYPES = Object.keys(QUANTITIES) as QuantityType[];
