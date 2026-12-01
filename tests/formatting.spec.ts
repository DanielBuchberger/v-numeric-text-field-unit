import { describe, expect, it } from 'vitest';
import { useUnitConverter } from '@/plugins/unitConverter/useUnitConverter';

const { numberToScientificNotation: fmt, round } = useUnitConverter();

describe('numberToScientificNotation', () => {
  const both = { minExpo: -3, maxExpo: 5 }; // defaults of the components

  it.each([
    [1234.5678, 2, '1234.57'],
    [0.0123, 2, '0.01'],
    [0, 2, '0'],
    [-42.125, 1, '-42.1'],
    [1.5e-6, 2, '1.5e-6'],
    [-2.5e-5, 1, '-2.5e-5'],
    [123456789, 2, '1.23e8'],
    [9.999e-7, 2, '1e-6'], // coefficient rounding carries into the exponent
    [1e-4, 0, '1e-4'],
  ])('%d with precision %d, both limits -> %s', (value, precision, expected) => {
    expect(fmt({ value, precision, ...both })).toBe(expected);
  });

  it('switches to scientific notation exactly outside [minExpo, maxExpo]', () => {
    expect(fmt({ value: 0.001, precision: 4, ...both })).toBe('0.001'); // exponent -3
    expect(fmt({ value: 0.0009, precision: 4, ...both })).toBe('9e-4'); // exponent -4
    expect(fmt({ value: 999999, precision: 0, ...both })).toBe('999999'); // exponent 5
    expect(fmt({ value: 1e6, precision: 0, ...both })).toBe('1e6'); // exponent 6
  });

  it('handles a single limit', () => {
    expect(fmt({ value: 1e-6, minExpo: -3, precision: 2 })).toBe('1e-6');
    expect(fmt({ value: 1e10, minExpo: -3, precision: 0 })).toBe('10000000000');
    expect(fmt({ value: 1e10, maxExpo: 5, precision: 0 })).toBe('1e10');
    expect(fmt({ value: 1e-6, maxExpo: 5, precision: 2 })).toBe('0');
  });

  it('keeps all significant digits without precision', () => {
    expect(fmt({ value: 1.23456789e-9, ...both })).toBe('1.23456789e-9');
    expect(fmt({ value: 293.456789, ...both })).toBe('293.456789');
    expect(fmt({ value: 0.1 + 0.2, ...both })).toBe('0.3');
  });

  it('accepts strings', () => {
    expect(fmt({ value: '1.5e-6', precision: 2, ...both })).toBe('1.5e-6');
  });
});

describe('round', () => {
  it('removes floating point artifacts without precision', () => {
    expect(round(0.1 + 0.2)).toBe(0.3);
    expect(round(1e6 + 0.1 + 0.2)).toBe(1000000.3);
  });

  it('keeps significant digits of small numbers without precision', () => {
    expect(round(1.23456789e-9)).toBe(1.23456789e-9);
    expect(round(3.2e-14)).toBe(3.2e-14);
  });

  it('rounds to decimal places with precision', () => {
    expect(round(293.456, 2)).toBe(293.46);
    expect(round('1.25', 1)).toBe(1.3);
  });
});
