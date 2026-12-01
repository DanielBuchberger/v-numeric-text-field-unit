import { describe, expect, it } from 'vitest';
import { isPartialNumber, normalizePastedText, normalizeTypedText, repairPartialNumber } from '@/utils/numberInput';

describe('isPartialNumber', () => {
  it.each(['', '-', '+', '1', '-1.', '.5', '1.5', '1e', '1e-', '1E+5', '-1.5e-7', 'e5', '0.'])('accepts %j', (text) => {
    expect(isPartialNumber(text)).toBe(true);
  });

  it.each(['a', '1a', '1..2', '1.2.3', '1e5e', '1e5.2', '--1', '1-', '1 2', '1,5', '1e--5'])('rejects %j', (text) => {
    expect(isPartialNumber(text)).toBe(false);
  });

  it('integer mode: no decimal point and no negative exponent', () => {
    expect(isPartialNumber('-12', true)).toBe(true);
    expect(isPartialNumber('1e6', true)).toBe(true);
    expect(isPartialNumber('1.5', true)).toBe(false);
    expect(isPartialNumber('1e-3', true)).toBe(false);
  });
});

describe('normalizeTypedText', () => {
  it('turns a decimal comma and a typographic minus into . and -', () => {
    expect(normalizeTypedText(',')).toBe('.');
    expect(normalizeTypedText('−')).toBe('-');
    expect(normalizeTypedText('5')).toBe('5');
  });
});

describe('normalizePastedText', () => {
  it.each([
    ['1,5', '1.5'],
    ['1.234,5', '1234.5'],
    ['1,234.5', '1234.5'],
    ['1.234.567', '1234567'],
    ['1,234,567', '1234567'],
    [' 1 234,5 ', '1234.5'],
    ["1'234.5", '1234.5'],
    ['1 234,5', '1234.5'],
    ['−2,5e-3', '-2.5e-3'],
    ['1.5E6', '1.5E6'],
  ])('%j -> %j', (pasted, expected) => {
    expect(normalizePastedText(pasted)).toBe(expected);
  });
});

describe('repairPartialNumber', () => {
  it('drops a minus that lost its e (delete the e of 1e-5)', () => {
    expect(repairPartialNumber('1-5', 1)).toEqual({ text: '15', caret: 1 });
  });

  it('moves the caret by the removed signs before it', () => {
    expect(repairPartialNumber('13-5', 3)).toEqual({ text: '135', caret: 2 });
  });

  it('keeps signs at the start and after e', () => {
    expect(repairPartialNumber('-1e-5', 0)).toEqual({ text: '-1e-5', caret: 0 });
  });

  it('gives null for texts that cannot be repaired', () => {
    expect(repairPartialNumber('1a', 2)).toBeNull();
    expect(repairPartialNumber('1.2.3', 2)).toBeNull();
  });
});
