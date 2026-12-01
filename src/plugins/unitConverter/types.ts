import type { QuantityType, Unit } from './quantities';

export type { QuantityType, Unit } from './quantities';

export interface Converter<T extends QuantityType> {
  type: T;
  SIUnit: Unit<T>;
  convert: (value: number, from: Unit<T>, to: Unit<T>) => number;
}
