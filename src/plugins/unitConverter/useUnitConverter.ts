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
  if (typeof definition != 'number') {
    return { factor: definition.factor, divisor: definition.divisor ?? 1, offset: definition.offset ?? 0 };
  }
  // 1e-3, 1e-6, ...: dividing by 1000 is exact to the last bit, multiplying by the binary 0.001 is not
  const inverse = Math.round(1 / definition);
  if (definition < 1 && Math.abs(1 / definition - inverse) < 1e-9 * inverse) {
    return { factor: 1, divisor: inverse, offset: 0 };
  }
  return { factor: definition, divisor: 1, offset: 0 };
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

/** rounds to 15 significant digits of scale, i.e. to the precision the operands of a subtraction had */
const roundRelativeTo = (value: number, scale: number): number => {
  if (!Number.isFinite(value) || !Number.isFinite(scale) || scale == 0) return value;
  return roundDecimals(value, 14 - Math.floor(Math.log10(Math.abs(scale))));
};

/**
 * converts between two units of a quantity; the SI value and the result are rounded to 15 significant digits.
 * Subtracting a zero point offset cancels leading digits, so that result is rounded relative to the larger operand:
 * 280 K -> 6.85 °C (not 6.85000000000002), 273.151 K -> 0.001 °C
 */
const convert = <T extends QuantityType>(value: number, type: T, from: Unit<T>, to: Unit<T>): number => {
  const source = unitDefinition(type, from);
  const target = unitDefinition(type, to);
  if (from == to) return value;
  // adding or subtracting a zero point cancels leading digits when the signs differ: round relative to the larger
  // operand, then the result has the precision its operands had (-373.119 °C + 273.15 -> -99.969 K exactly)
  const shift = (x: number, offset: number) => (offset == 0 ? x : roundRelativeTo(x + offset, Math.max(Math.abs(x), Math.abs(offset))));
  const si = (shift(value, source.offset) * source.factor) / source.divisor;
  return shift((si * target.divisor) / target.factor, -target.offset);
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
