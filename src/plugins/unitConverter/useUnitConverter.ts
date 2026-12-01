import { QUANTITIES, type UnitDefinition } from './quantities';
import type { Unit, QuantityType, Converter } from './types';
import type { NumericTextFieldUnitSettings } from '@/types/unitsettings';

const quantity = (type: QuantityType) => {
  const definition = QUANTITIES[type];
  if (definition == undefined) {
    throw new Error(`converter not found: ${type}`);
  }
  return definition;
};

const unitDefinition = (type: QuantityType, unit: string): Required<UnitDefinition> => {
  const definition = (quantity(type).units as Record<string, number | UnitDefinition>)[unit];
  if (definition == undefined) {
    throw new Error(`Unknown ${type} unit ${unit}`);
  }
  return typeof definition == 'number'
    ? { factor: definition, offset: 0 }
    : { factor: definition.factor, offset: definition.offset ?? 0 };
};

/** rounds to decimal places, shifting in the exponent like lodash.round (1.005 -> 1.01, not 1) */
const roundDecimals = (value: number, precision: number): number => {
  if (!precision || !Number.isFinite(value)) return Math.round(value);
  const shift = (number: number, exponent: number) => {
    const [mantissa, numberExponent = '0'] = `${number}`.split('e');
    return Number(`${mantissa}e${Number(numberExponent) + exponent}`);
  };
  return shift(Math.round(shift(value, precision)), -precision);
};

/**
 * without precision: 15 significant digits, removes floating point artifacts (https://floating-point-gui.de/)
 * without losing digits of small values; with precision: decimal places
 */
const round = (value: number | string, precision?: number): number => {
  const number = typeof value == 'number' ? value : Number.parseFloat(value);
  if (precision == undefined) {
    return Number.isFinite(number) ? Number(number.toPrecision(15)) : number;
  }
  return roundDecimals(number, precision);
};

/**
 * converts between two units of a quantity; the SI value and the result are rounded to 15 significant digits,
 * so the subtraction of a zero point offset does not lift float noise into the result (68 °F -> 20 °C, not
 * 20.0000000000001 °C)
 */
const convert = <T extends QuantityType>(value: number, type: T, from: Unit<T>, to: Unit<T>): number => {
  const source = unitDefinition(type, from);
  const target = unitDefinition(type, to);
  if (from == to) return value;
  const si = round((value + source.offset) * source.factor);
  return round(si / target.factor - target.offset);
};

const getSIUnit = <T extends QuantityType>(type: T): Unit<T> => quantity(type).si as Unit<T>;

/** all units of a quantity */
const getUnits = <T extends QuantityType>(type: T): Unit<T>[] => Object.keys(quantity(type).units) as Unit<T>[];

const getConverter = <T extends QuantityType>(type: T): Converter<T> => ({
  type,
  SIUnit: getSIUnit(type),
  convert: (value: number, from: Unit<T>, to: Unit<T>) => convert(value, type, from, to),
});

const getCoefficientAndExponent = (value: number, precision?: number): { coefficient: number; exponent: number } => {
  const [coefficient, exponent] = value
    .toExponential(precision)
    .split('e')
    .map((x) => parseFloat(x));
  return { coefficient, exponent };
};

/**
 * decimal notation inside [minExpo, maxExpo], scientific notation (1.5e-6) outside;
 * precision = decimal places (of the coefficient in scientific notation)
 */
const numberToScientificNotation = ({
  value,
  minExpo,
  maxExpo,
  precision,
}: {
  value: number | string;
  minExpo?: number;
  maxExpo?: number;
  precision?: number;
}): string => {
  value = typeof value == 'string' ? parseFloat(value) : value;
  const { exponent } = getCoefficientAndExponent(value);
  const belowMin = minExpo != undefined && exponent < minExpo;
  const aboveMax = maxExpo != undefined && exponent > maxExpo;
  if (!belowMin && !aboveMax) {
    // without limits, numbers >= 1e21 are printed as 1e+21 by JavaScript
    return round(value, precision).toString().replace('e+', 'e');
  }
  // rounding the coefficient may carry into the exponent (9.999e-7 -> 1.00e-6), so take both after rounding
  const rounded =
    precision != undefined ? getCoefficientAndExponent(value, precision) : getCoefficientAndExponent(round(value));
  return `${rounded.coefficient}e${rounded.exponent}`;
};

const convertWithSettings = (value: number, settings: NumericTextFieldUnitSettings<QuantityType>) => {
  const fromUnit = settings.baseUnit ?? getSIUnit(settings.type);
  const toUnit = settings.currentUnit?.unit ?? settings.units[0].unit;
  return convert(value, settings.type, fromUnit, toUnit);
};

export function useUnitConverter() {
  return { convert, convertWithSettings, getSIUnit, getUnits, getConverter, numberToScientificNotation, round };
}
