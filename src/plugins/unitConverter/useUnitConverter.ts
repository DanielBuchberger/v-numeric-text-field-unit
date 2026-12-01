import _ from 'lodash';
import type { Unit, QuantityType, Converter } from './types';
import converters from './converters';
import type { NumericTextFieldUnitSettings } from '@/types/unitsettings';

export function useUnitConverter() {
  const convert = <T extends QuantityType>(value: number, type: T, from: Unit<T>, to: Unit<T>): number => {
    const converter = converters.find((item) => item.type == type);
    if (converter == undefined) {
      throw new Error(`converter not found: ${type}`);
    }
    return converter.convert(value, from, to);
  };
  const convertWithSettings = (value: number, settings: NumericTextFieldUnitSettings<QuantityType>) => {
    let fromUnit;
    if (settings.baseUnit == undefined) fromUnit = getSIUnit(settings.type);
    else fromUnit = settings.baseUnit;
    let toUnit;
    if (settings.currentUnit == undefined) toUnit = settings.units[0].unit;
    else toUnit = settings.currentUnit.unit;
    return convert(value, settings.type, fromUnit, toUnit);
  };
  const getSIUnit = (type: QuantityType): Unit<QuantityType> => {
    return getConverter(type).SIUnit;
  };
  const getConverter = (type: QuantityType): Converter<QuantityType> => {
    const converter = converters.find((item) => item.type == type);
    if (converter == undefined) {
      throw new Error(`converter not found: ${type}`);
    }
    return converter;
  };
  const round = (value: number | string, precision?: number): number => {
    const number = _.isNumber(value) ? value : Number.parseFloat(value);
    if (precision == undefined) {
      // avoid floating point artifacts (https://floating-point-gui.de/): 15 significant digits, not decimal places,
      // otherwise small values lose digits (1.23456789e-9 would become 1.235e-9)
      return Number.isFinite(number) ? Number(number.toPrecision(15)) : number;
    }
    return _.round(number, precision);
  };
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
  }) => {
    value = _.isString(value) ? parseFloat(value) : value;
    const { exponent } = getCoefficientAndExponent(value);
    const belowMin = minExpo != undefined && exponent < minExpo;
    const aboveMax = maxExpo != undefined && exponent > maxExpo;
    if (!belowMin && !aboveMax) {
      return round(value, precision).toString();
    }
    // precision = decimal places of the coefficient; rounding it may carry into the exponent (9.999e-7 -> 1.00e-6),
    // so coefficient and exponent are both taken from the rounded number
    const rounded = precision != undefined ? getCoefficientAndExponent(value, precision) : getCoefficientAndExponent(round(value));
    return `${rounded.coefficient}e${rounded.exponent}`;
  };
  const getCoefficientAndExponent = (value: number, precision?: number): { coefficient: number; exponent: number } => {
    const [coefficient, exponent] = value
      .toExponential(precision)
      .split('e')
      .map((x) => parseFloat(x));
    return { coefficient, exponent };
  };
  return { convert, convertWithSettings, getSIUnit, numberToScientificNotation, round };
}
