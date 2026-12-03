// Text handling of the numeric input: which (partial) texts are allowed while typing, normalisation of typed and
// pasted text, and the repair of texts that became invalid by an edit.
//
// All checks work on the canonical text with '.' as decimal separator. The field shows the display text with the
// configured separator; both have the same length, so caret positions carry over.

import { resolveDecimalSeparator, resolveGroupSymbol, type DecimalSeparator } from '@/config';

/** display text -> canonical text ('.' as decimal separator) */
export const toCanonicalText = (text: string): string => text.replace(/,/g, '.');

/** canonical text -> display text with the given decimal separator */
export const toDisplayText = (text: string, separator: DecimalSeparator): string =>
  separator == ',' ? text.replace(/\./g, ',') : text;

/**
 * parses a display text with '.' or ',' as decimal separator and optional digit grouping, e.g. for validation rules.
 * groupSymbol: the group symbol of the field (default: the one of the defaults, resolveGroupSymbol); needed when it
 * is '.' or ',' (1.234,5), spaces and apostrophes are always removed
 */
export const parseNumberText = (
  text: string,
  groupSymbol: string = resolveGroupSymbol(undefined, resolveDecimalSeparator(undefined)),
): number => {
  let cleaned = text.replace(GROUP_CHARACTERS, '');
  if (groupSymbol == '.' || groupSymbol == ',') cleaned = cleaned.split(groupSymbol).join('');
  return parseFloat(toCanonicalText(cleaned));
};

const PARTIAL_NUMBER = /^[+-]?\d*(\.\d*)?(e[+-]?\d*)?$/i;
const PARTIAL_INTEGER = /^[+-]?\d*(e\+?\d*)?$/i;

/** text that is a number or can still become one by typing on (e.g. '-', '1.', '1e', '1e-') */
export const isPartialNumber = (text: string, integer = false): boolean =>
  (integer ? PARTIAL_INTEGER : PARTIAL_NUMBER).test(text);

/** typed text: decimal comma and typographic minus */
export const normalizeTypedText = (text: string): string => text.replace(/,/g, '.').replace(/−/g, '-');

// spaces (also no-break and narrow no-break) and apostrophes: thousands separators, never decimal separators
const GROUP_CHARACTERS = /[\s\u00a0\u202f'’]/g;

/**
 * pasted text, normalised to the canonical text ('.' as decimal separator):
 * - spaces and apostrophes are thousands separators and are removed
 * - with '.' and ',' the last of them is the decimal separator ('1.234,5' and '1,234.5' -> '1234.5')
 * - a separator occurring more than once is a thousands separator ('1.234.567' -> '1234567')
 * - a single separator: the decimal separator of the field is decimal; the other one is a thousands separator if
 *   exactly three digits follow ('1,234' in a '.' field -> '1234', '1,5' -> '1.5', '1.234' in a ',' field -> '1234')
 */
export const normalizePastedText = (text: string, decimalSeparator: DecimalSeparator = '.'): string => {
  const cleaned = text.trim().replace(GROUP_CHARACTERS, '').replace(/\u2212/g, '-');
  const [mantissa, ...exponent] = cleaned.split(/(?=[eE])/);
  let digits = mantissa;
  const lastDot = digits.lastIndexOf('.');
  const lastComma = digits.lastIndexOf(',');
  if (lastDot != -1 && lastComma != -1) {
    const thousands = lastDot > lastComma ? ',' : '.';
    digits = digits.split(thousands).join('');
  } else {
    for (const separator of ['.', ','] as const) {
      const parts = digits.split(separator);
      if (parts.length > 2) {
        digits = parts.join('');
      } else if (parts.length == 2 && separator != decimalSeparator && /^\d{3}$/.test(parts[1])) {
        digits = parts.join(''); // the other separator before exactly three digits: thousands
      }
    }
  }
  return digits.replace(',', '.') + exponent.join('');
};

/**
 * groups the integer digits of a canonical decimal text in threes ('1234567.891' -> '1 234 567.891' with the given
 * symbol); texts in scientific notation stay as they are
 */
export const groupDigits = (text: string, symbol: string): string => {
  if (/e/i.test(text)) return text;
  return text.replace(/^([+-]?)(\d+)/, (_match, sign: string, integer: string) =>
    sign + integer.replace(/\B(?=(\d{3})+$)/g, symbol),
  );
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
