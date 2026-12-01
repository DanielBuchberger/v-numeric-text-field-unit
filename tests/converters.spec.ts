import { describe, expect, it } from 'vitest';
import converters from '@/plugins/unitConverter/converters';
import type { QuantityType } from '@/plugins/unitConverter/types';
import { useUnitConverter } from '@/plugins/unitConverter/useUnitConverter';
import * as units from '@/plugins/unitConverter/units';

const { convert } = useUnitConverter();

// every quantity with the list of its units (keeps the test independent of the converter list)
const UNITS: Record<QuantityType, readonly string[]> = {
  area: units.AREAUNITS,
  density: units.DENSITYUNITS,
  dynamicViscosity: units.DYNAMICVISCOSITYUNITS,
  energyFlow: units.ENERGYFLOWUNITS,
  kinematicViscosity: units.KINEMATICVISCOSITYUNITS,
  length: units.LENGTHUNITS,
  massflow: units.MASSFLOWUNITS,
  molarEnergy: units.MOLARENERGYUNITS,
  molarEntropy: units.MOLARENTROPYUNITS,
  molarMass: units.MOLARMASSUNITS,
  molarVolume: units.MOLARVOLUMEUNITS,
  pressure: units.PRESSUREUNITS,
  ratio: units.RATIOUNITS,
  specificEnergy: units.SPECIFICENERGYUNITS,
  specificEntropy: units.SPECIFICENTROPYUNITS,
  standardDensity: units.STANDARDDENSITYUNITS,
  swellIndex: units.SWELLINDEXUNITS,
  temperature: units.TEMPERATUREUNITS,
  thermalConductivity: units.THERMALCONDUCTIVITYUNITS,
  time: units.TIMEUNIT,
  unitless: units.UNITLESS,
  volumeflow: units.VOLUMEFLOWUNITS,
  volumetricEnergy: units.VOLUMETRICENERGYUNITS,
};
const QUANTITIES = Object.keys(UNITS) as QuantityType[];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const conv = (value: number, type: QuantityType, from: string, to: string) => convert(value, type, from as any, to as any);

describe('converter registry', () => {
  it.each(QUANTITIES)('has exactly one converter for %s', (type) => {
    expect(converters.filter((c) => c.type === type)).toHaveLength(1);
  });

  it.each(QUANTITIES)('SI unit of %s is one of its units', (type) => {
    const converter = converters.find((c) => c.type === type)!;
    expect(UNITS[type]).toContain(converter.SIUnit);
  });
});

describe('round trip over all unit pairs', () => {
  const cases = QUANTITIES.flatMap((type) =>
    UNITS[type].flatMap((from) => UNITS[type].map((to) => [type, from, to] as const)),
  );
  it.each(cases)('%s: %s -> %s -> back', (type, from, to) => {
    for (const value of [0, 1, -3.7, 1234.5678, 2.5e-7]) {
      const there = conv(value, type, from, to);
      expect(Number.isFinite(there)).toBe(true);
      expect(conv(there, type, to, from)).toBeCloseTo(value, 9);
    }
  });

  it.each(QUANTITIES)('%s: converting to the same unit is the identity', (type) => {
    for (const unit of UNITS[type]) {
      expect(conv(42.5, type, unit, unit)).toBeCloseTo(42.5, 12);
    }
  });
});

describe('conversion factors', () => {
  // [type, value, from, expected, to]: value in `from` equals expected in `to`
  const factors: [QuantityType, number, string, number, string][] = [
    ['area', 1, 'km²', 1e6, 'm²'],
    ['area', 1, 'm²', 1e4, 'cm²'],
    ['density', 1, 'g/cm³', 1000, 'kg/m³'],
    ['density', 1000, 'g/m³', 1, 'kg/m³'],
    ['dynamicViscosity', 1, 'Pas', 1000, 'mPas'],
    ['dynamicViscosity', 1, 'mPas', 1000, 'µPas'],
    ['energyFlow', 1, 'MW', 1000, 'kW'],
    ['length', 1, 'km', 1e6, 'mm'],
    ['length', 1, 'Å', 1e-10, 'm'],
    ['massflow', 3.6, 't/h', 1, 'kg/s'],
    ['massflow', 1, 'kg/s', 3600, 'kg/h'],
    ['molarEnergy', 1, 'kJ/mol', 1000, 'J/mol'],
    ['molarEnergy', 1, 'kJ/kmol', 1, 'J/mol'],
    ['molarEntropy', 1, 'kJ/molK', 1e6, 'J/kmolK'],
    ['molarMass', 1, 'kg/kmol', 1, 'g/mol'],
    ['molarVolume', 22.414, 'm³/kmol', 0.022414, 'm³/mol'],
    ['pressure', 1, 'bar', 1e5, 'Pa'],
    ['pressure', 1, 'atm', 1013.25, 'mbar'],
    ['ratio', 1, '%', 10, '‰'],
    ['ratio', 1, '', 1e6, 'ppm'],
    ['ratio', 8760, 'h/a', 1, ''],
    ['specificEnergy', 1, 'kWh/kg', 3600, 'kJ/kg'],
    ['specificEnergy', 1, 'MWh/kg', 3600, 'MJ/kg'],
    ['specificEntropy', 1, 'kJ/kgK', 1000, 'J/kgK'],
    ['standardDensity', 1, 'g/Ncm³', 1000, 'kg/Nm³'],
    ['swellIndex', 1, 'ml/2g', 5e-4, 'm³/kg'],
    ['temperature', 0, '°C', 273.15, 'K'],
    ['temperature', 100, '°C', 212, '°F'],
    ['temperature', -40, '°F', -40, '°C'],
    ['thermalConductivity', 1, 'kW/(m*K)', 1000, 'W/(m*K)'],
    ['thermalConductivity', 1, 'kW/mK', 1000, 'W/mK'],
    ['thermalConductivity', 1, 'W/mK', 1, 'W/(m*K)'],
    ['volumeflow', 1, 'm³/s', 3600, 'm³/h'],
    ['volumetricEnergy', 1, 'kWh/Nm³', 3.6, 'MJ/Nm³'],
  ];
  it.each(factors)('%s: %d %s = %d %s', (type, value, from, expected, to) => {
    expect(conv(value, type, from, to)).toBeCloseTo(expected, 9);
  });

  it('kcal is about 4.184 kJ', () => {
    expect(conv(1, 'specificEnergy', 'kcal/kg', 'kJ/kg')).toBeCloseTo(4.184, 2);
  });
});
