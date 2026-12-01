import type { Converter, QuantityType } from '../types';
import type { DynamicViscosityUnit } from '../units';

const convertToSI = (value: number, from: DynamicViscosityUnit): number => {
  switch (from) {
    case 'Pas':
      return value;
    case 'mPas':
      return value * 1e-3;
    case 'µPas':
      return value * 1e-6;
    default:
      throw Error(`Unknown DynamicViscosity unit ${from}`);
  }
};
const convertFromSI = (value: number, to: DynamicViscosityUnit): number => {
  switch (to) {
    case 'Pas':
      return value;
    case 'mPas':
      return value * 1e3;
    case 'µPas':
      return value * 1e6;
    default:
      throw Error(`Unknown DynamicViscosity unit ${to}`);
  }
};

const type: QuantityType = 'dynamicViscosity';

const converter: Converter<typeof type> = {
  type: type,
  SIUnit: 'Pas',
  convert: (value: number, from: DynamicViscosityUnit, to: DynamicViscosityUnit): number => {
    value = convertToSI(value, from);
    return convertFromSI(value, to);
  },
};

export default converter;
