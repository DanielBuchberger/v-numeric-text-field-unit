import type { Converter, QuantityType } from '../types';
import type { KinematicViscosityUnit } from '../units';

const convertToSI = (value: number, from: KinematicViscosityUnit): number => {
  switch (from) {
    case 'm²/s':
      return value;
    default:
      throw Error(`Unknown KinematicViscosity unit ${from}`);
  }
};
const convertFromSI = (value: number, to: KinematicViscosityUnit): number => {
  switch (to) {
    case 'm²/s':
      return value;
    default:
      throw Error(`Unknown KinematicViscosity unit ${to}`);
  }
};

const type: QuantityType = 'kinematicViscosity';

const converter: Converter<typeof type> = {
  type: type,
  SIUnit: 'm²/s',
  convert: (value: number, from: KinematicViscosityUnit, to: KinematicViscosityUnit): number => {
    value = convertToSI(value, from);
    return convertFromSI(value, to);
  },
};

export default converter;
