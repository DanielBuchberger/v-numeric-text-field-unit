import { describe, expect, it } from 'vitest';
import { QUANTITIES, QUANTITY_TYPES, type UnitDefinition } from '@/plugins/unitConverter/quantities';
import type { QuantityType } from '@/plugins/unitConverter/types';
import { useUnitConverter } from '@/plugins/unitConverter/useUnitConverter';

const { convert, getConverter, getSIUnit, getUnits } = useUnitConverter();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const conv = (value: number, type: QuantityType, from: string, to: string) => convert(value, type, from as any, to as any);

const unitsOf = (type: QuantityType) => getUnits(type) as string[];

describe('quantity table', () => {
  it.each(QUANTITY_TYPES)('%s: the SI unit is one of its units, with factor 1 and no offset', (type) => {
    const si = getSIUnit(type);
    expect(unitsOf(type)).toContain(si);
    expect((QUANTITIES[type].units as Record<string, number | UnitDefinition>)[si]).toBe(1);
  });

  it.each(QUANTITY_TYPES)('%s: all factors are finite and positive', (type) => {
    for (const definition of Object.values(QUANTITIES[type].units as Record<string, number | UnitDefinition>)) {
      const factor = typeof definition == 'number' ? definition : definition.factor;
      expect(Number.isFinite(factor) && factor > 0).toBe(true);
    }
  });

  it('getConverter wraps convert', () => {
    const converter = getConverter('pressure');
    expect(converter.type).toBe('pressure');
    expect(converter.SIUnit).toBe('Pa');
    expect(converter.convert(1, 'bar', 'kPa')).toBe(100);
  });

  it('throws for unknown quantities and units', () => {
    expect(() => conv(1, 'nonsense' as QuantityType, 'm', 'm')).toThrow('converter not found: nonsense');
    expect(() => conv(1, 'length', 'furlong', 'm')).toThrow('Unknown length unit furlong');
    expect(() => conv(1, 'length', 'm', 'furlong')).toThrow('Unknown length unit furlong');
  });
});

describe('round trip over all unit pairs', () => {
  const cases = QUANTITY_TYPES.flatMap((type) =>
    unitsOf(type).flatMap((from) => unitsOf(type).map((to) => [type, from, to] as const)),
  );
  it.each(cases)('%s: %s -> %s -> back', (type, from, to) => {
    for (const value of [0, 1, -3.7, 1234.5678, 2.5e-7]) {
      const there = conv(value, type, from, to);
      expect(Number.isFinite(there)).toBe(true);
      expect(conv(there, type, to, from)).toBeCloseTo(value, 9);
    }
  });

  it.each(QUANTITY_TYPES)('%s: converting to the same unit is the identity', (type) => {
    for (const unit of unitsOf(type)) {
      expect(conv(42.5, type, unit, unit)).toBe(42.5);
    }
  });
});

describe('conversion factors', () => {
  // [type, value, from, expected, to]: value in `from` equals expected in `to`
  const factors: [QuantityType, number, string, number, string][] = [
    ['area', 1, 'km²', 1e6, 'm²'],
    ['area', 1, 'm²', 1e4, 'cm²'],
    ['areaSpecificMassflow', 24, 't/(m²*d)', 1, 't/(m²*h)'],
    ['areaSpecificMassflow', 3.6, 't/(m²*h)', 1, 'kg/(m²*s)'],
    ['density', 1, 'g/cm³', 1000, 'kg/m³'],
    ['density', 1000, 'g/m³', 1, 'kg/m³'],
    ['density', 2.1, 't/m³', 2100, 'kg/m³'],
    ['density', 1, 'kg/l', 1, 'kg/dm³'],
    ['dynamicViscosity', 1, 'Pas', 1000, 'mPas'],
    ['dynamicViscosity', 1, 'mPas', 1000, 'µPas'],
    ['energy', 1, 'kWh', 3.6, 'MJ'],
    ['energy', 1, 'GJ', 1e6, 'kJ'],
    ['energy', 1, 'kcal', 4.184, 'kJ'],
    ['energyFlow', 1, 'MW', 1000, 'kW'],
    ['energyFlow', 3.6, 'MJ/h', 1, 'kW'],
    ['energyFlow', 0.06, 'MJ/min', 1, 'kW'],
    ['force', 1, 'daN', 10, 'N'],
    ['force', 1, 'kN', 100, 'daN'],
    ['heatFlux', 1, 'kW/m²', 1000, 'W/m²'],
    ['heatTransferCoefficient', 1, 'kW/(m²*K)', 1000, 'W/(m²*K)'],
    ['heatTransferCoefficient', 1, 'W/m²K', 1, 'W/(m²*K)'],
    ['length', 1, 'km', 1e6, 'mm'],
    ['length', 1, 'Å', 1e-10, 'm'],
    ['length', 1, 'mm', 1000, 'µm'],
    ['mass', 1, 't', 1e6, 'g'],
    ['mass', 1, 'g', 1000, 'mg'],
    ['massflow', 3.6, 't/h', 1, 'kg/s'],
    ['massflow', 1, 'kg/s', 3600, 'kg/h'],
    ['massflow', 24, 't/d', 1, 't/h'],
    ['massflow', 60, 'kg/h', 1, 'kg/min'],
    ['molarEnergy', 1, 'kJ/mol', 1000, 'J/mol'],
    ['molarEnergy', 1, 'kJ/kmol', 1, 'J/mol'],
    ['molarEntropy', 1, 'kJ/molK', 1e6, 'J/kmolK'],
    ['molarFlow', 3.6, 'kmol/h', 1, 'mol/s'],
    ['molarFlow', 1, 'kmol/s', 1000, 'mol/s'],
    ['molarMass', 1, 'kg/kmol', 1, 'g/mol'],
    ['molarVolume', 22.414, 'm³/kmol', 0.022414, 'm³/mol'],
    ['pressure', 1, 'bar', 1e5, 'Pa'],
    ['pressure', 1, 'atm', 1013.25, 'mbar'],
    ['pressure', 1, 'hPa', 1, 'mbar'],
    ['pressure', 1000, 'mmWS', 98.0665, 'mbar'],
    ['pressure', 1, 'mmH₂O', 1, 'mmWS'],
    ['ratio', 1, '%', 10, '‰'],
    ['ratio', 1, '', 1e6, 'ppm'],
    ['ratio', 8760, 'h/a', 1, ''],
    ['rotationalSpeed', 60, 'rpm', 1, 'Hz'],
    ['rotationalSpeed', 1, '1/s', 60, '1/min'],
    ['specificEnergy', 1, 'kWh/kg', 3600, 'kJ/kg'],
    ['specificEnergy', 1, 'MWh/kg', 3600, 'MJ/kg'],
    ['specificEnergy', 1, 'kcal/kg', 4.184, 'kJ/kg'],
    ['specificEnergy', 1, 'GJ/t', 1, 'MJ/kg'],
    ['specificEnergy', 1, 'MJ/t', 1, 'kJ/kg'],
    ['specificEnergy', 1, 'kWh/t', 3.6, 'MJ/t'],
    ['specificEntropy', 1, 'kJ/kgK', 1000, 'J/kgK'],
    ['specificStandardVolume', 1000, 'Nm³/t', 1, 'Nm³/kg'],
    ['specificSurface', 1, 'm²/kg', 10, 'cm²/g'],
    ['specificSurface', 1, 'm²/g', 1000, 'm²/kg'],
    ['standardDensity', 1, 'g/Ncm³', 1000, 'kg/Nm³'],
    ['standardDensity', 1, 'g/Nm³', 1000, 'mg/Nm³'],
    ['standardVolumeflow', 1, 'Nm³/s', 3600, 'Nm³/h'],
    ['swellIndex', 1, 'ml/2g', 5e-4, 'm³/kg'],
    ['temperature', 0, '°C', 273.15, 'K'],
    ['temperature', 100, '°C', 212, '°F'],
    ['temperature', -40, '°F', -40, '°C'],
    ['temperature', 32, '°F', 273.15, 'K'],
    ['temperatureDifference', 10, '°C', 10, 'K'],
    ['temperatureDifference', 18, '°F', 10, 'K'],
    ['thermalConductivity', 1, 'kW/(m*K)', 1000, 'W/(m*K)'],
    ['thermalConductivity', 1, 'kW/mK', 1000, 'W/mK'],
    ['thermalConductivity', 1, 'W/mK', 1, 'W/(m*K)'],
    ['time', 1, 'd', 24, 'h'],
    ['time', 1, 'h', 60, 'min'],
    ['time', 1, 's', 1000, 'ms'],
    ['velocity', 3.6, 'km/h', 1, 'm/s'],
    ['velocity', 60, 'm/min', 1, 'm/s'],
    ['volume', 1, 'm³', 1000, 'l'],
    ['volume', 1, 'l', 1000, 'ml'],
    ['volume', 1, 'dm³', 1, 'l'],
    ['volumeflow', 1, 'm³/s', 3600, 'm³/h'],
    ['volumetricEnergy', 1, 'kWh/Nm³', 3.6, 'MJ/Nm³'],
    ['volumetricEnergy', 1, 'kcal/Nm³', 4.184, 'kJ/Nm³'],
  ];
  it.each(factors)('%s: %d %s = %d %s', (type, value, from, expected, to) => {
    expect(conv(value, type, from, to)).toBeCloseTo(expected, 9);
  });

  it('results are free of floating point artifacts', () => {
    expect(conv(300.1, 'temperature', 'K', '°C')).toBe(26.95); // 26.950000000000045 without rounding
    expect(conv(3.6, 'massflow', 't/h', 'kg/s')).toBe(1);
    expect(conv(1, 'massflow', 'kg/s', 't/h')).toBe(3.6);
    expect(conv(68, 'temperature', '°F', '°C')).toBe(20);
  });

  it('keeps the significant digits of small and large values', () => {
    expect(conv(1.23456789e-9, 'length', 'm', 'm')).toBe(1.23456789e-9);
    expect(conv(1.23456789e-9, 'length', 'km', 'm')).toBe(1.23456789e-6);
    expect(conv(9.87654321e20, 'energy', 'J', 'kJ')).toBe(9.87654321e17);
  });
});
