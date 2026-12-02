// Text handling of the numeric input: which (partial) texts are allowed while typing, normalisation of typed and
// pasted text, and the repair of texts that became invalid by an edit.
//
// All checks work on the canonical text with '.' as decimal separator. The field shows the display text with the
// configured separator; both have the same length, so caret positions carry over.

import type { DecimalSeparator } from '@/config';

/** display text -> canonical text ('.' as decimal separator) */
export const toCanonicalText = (text: string): string => text.replace(/,/g, '.');

/** canonical text -> display text with the given decimal separator */
export const toDisplayText = (text: string, separator: DecimalSeparator): string =>
  separator == ',' ? text.replace(/\./g, ',') : text;

/** parses a display text with '.' or ',' as decimal separator, e.g. for validation rules */
export const parseNumberText = (text: string): number => parseFloat(toCanonicalText(text));

const PARTIAL_NUMBER = /^[+-]?\d*(\.\d*)?(e[+-]?\d*)?$/i;
const PARTIAL_INTEGER = /^[+-]?\d*(e\+?\d*)?$/i;

/** text that is a number or can still become one by typing on (e.g. '-', '1.', '1e', '1e-') */
export const isPartialNumber = (text: string, integer = false): boolean =>
  (integer ? PARTIAL_INTEGER : PARTIAL_NUMBER).test(text);

/** typed text: decimal comma and typographic minus */
export const normalizeTypedText = (text: string): string => text.replace(/,/g, '.').replace(/−/g, '-');

/**
 * pasted text: also spaces and apostrophes as thousands separators; with '.' and ',' the last of them is the decimal
 * separator ('1.234,5' and '1,234.5' -> '1234.5'), a separator occurring more than once is a thousands separator
 * ('1.234.567' -> '1234567')
 */
export const normalizePastedText = (text: string): string => {
  let result = text.trim().replace(/[\s  '’]/g, '').replace(/−/g, '-');
  const [mantissa, ...exponent] = result.split(/(?=[eE])/);
  let digits = mantissa;
  const lastDot = digits.lastIndexOf('.');
  const lastComma = digits.lastIndexOf(',');
  if (lastDot != -1 && lastComma != -1) {
    const decimal = lastDot > lastComma ? '.' : ',';
    const thousands = decimal == '.' ? ',' : '.';
    digits = digits.split(thousands).join('');
  } else {
    for (const separator of ['.', ',']) {
      if (digits.split(separator).length > 2) digits = digits.split(separator).join('');
    }
  }
  result = digits.replace(',', '.') + exponent.join('');
  return result;
};

/**
 * repairs a text an edit made invalid, e.g. deleting the 'e' of '1e-5' leaves '1-5': signs that are neither at the
 * start nor directly after the 'e' are removed ('15'). Returns null if the text cannot be repaired.
 */
export const repairPartialNumber = (
  text: string,
  caret: number,
  integer = false,
): { text: string; caret: number } | null => {
  let repaired = '';
  let newCaret = caret;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    const isSign = char == '-' || char == '+';
    const allowedSign = index == 0 || /e/i.test(text[index - 1]);
    if (isSign && !allowedSign) {
      if (index < caret) newCaret--;
      continue;
    }
    repaired += char;
  }
  return isPartialNumber(repaired, integer) ? { text: repaired, caret: newCaret } : null;
};
