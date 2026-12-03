import { reactive } from 'vue';

export type DecimalSeparator = '.' | ',';

/** texts of the fields; limits come formatted with the decimal separator of the field */
export interface NumericTextFieldMessages {
  /** validation message for a value below settings.min */
  min: (limit: string, unit: string) => string;
  /** validation message for a value above settings.max */
  max: (limit: string, unit: string) => string;
  /** aria-label of the button that opens the unit menu */
  changeUnit: string;
}

export interface NumericTextFieldDefaults {
  /** decimal separator of display and input; takes precedence over locale. The model is a number, independent of it */
  decimalSeparator?: DecimalSeparator;
  /** BCP 47 locale (e.g. 'de-AT'), gives the decimal separator via Intl.NumberFormat if decimalSeparator is not set */
  locale?: string;
  /** groups the digits of the unfocused, rounded display in threes (1 234 567,89); off by default */
  groupDigits?: boolean;
  /**
   * symbol of the digit grouping, e.g. '.' (1.234.567,89), ',' (1,234,567.89), ' ', "'"; never the decimal separator
   * of the field (then the one of locale is used). Not set: a space or apostrophe of locale, else a narrow no-break
   * space
   */
  groupSymbol?: string;
  messages: NumericTextFieldMessages;
}

export const DEFAULT_MESSAGES: NumericTextFieldMessages = {
  min: (limit, unit) => `Input below minimum value of ${limit} ${unit}`,
  max: (limit, unit) => `Input above maximum value of ${limit} ${unit}`,
  changeUnit: 'Change unit (Alt+ArrowDown)',
};

/** defaults of all numeric fields, reactive: changing them (e.g. on a language switch) updates every field */
export const numericTextFieldDefaults = reactive<NumericTextFieldDefaults>({
  decimalSeparator: undefined,
  locale: undefined,
  groupDigits: false,
  groupSymbol: undefined,
  messages: { ...DEFAULT_MESSAGES },
});

/**
 * sets defaults for all numeric fields; a prop of a field takes precedence. messages are merged, so single texts can
 * be set; decimalSeparator: undefined lets the locale decide again.
 */
export const setNumericTextFieldDefaults = (defaults: Partial<Omit<NumericTextFieldDefaults, 'messages'>> & {
  messages?: Partial<NumericTextFieldMessages>;
}) => {
  const { messages, ...rest } = defaults;
  Object.assign(numericTextFieldDefaults, rest);
  if (messages) numericTextFieldDefaults.messages = { ...numericTextFieldDefaults.messages, ...messages };
};

/** decimal separator of a locale ('.' for unknown locales or separators other than '.' and ',') */
export const decimalSeparatorOf = (locale: string | undefined): DecimalSeparator => {
  if (!locale) return '.';
  try {
    const decimal = new Intl.NumberFormat(locale).formatToParts(1.5).find((part) => part.type == 'decimal')?.value;
    return decimal == ',' ? ',' : '.';
  } catch {
    return '.'; // invalid locale tag
  }
};

/** decimal separator of a field: prop, else the defaults (decimalSeparator, then locale), else '.' */
export const resolveDecimalSeparator = (prop: DecimalSeparator | undefined): DecimalSeparator =>
  prop ?? numericTextFieldDefaults.decimalSeparator ?? decimalSeparatorOf(numericTextFieldDefaults.locale);

// narrow no-break space: the thousands separator of SI / ISO 80000, cannot be mistaken for a decimal separator
const DEFAULT_GROUP_SYMBOL = '\u202f';

/**
 * symbol for digit grouping: the one of the locale if it is a space or an apostrophe (de-CH: ’, fr-FR: narrow space),
 * else a narrow no-break space; '.' and ',' are never used, they could be read as decimal separator
 */
export const groupSymbolOf = (locale: string | undefined): string => {
  if (!locale) return DEFAULT_GROUP_SYMBOL;
  try {
    const group = new Intl.NumberFormat(locale).formatToParts(1234567).find((part) => part.type == 'group')?.value;
    return group != undefined && /^[\s\u00a0\u202f'’]$/.test(group) ? group : DEFAULT_GROUP_SYMBOL;
  } catch {
    return DEFAULT_GROUP_SYMBOL;
  }
};

/** digit grouping of a field: prop, else the defaults */
export const resolveGroupDigits = (prop: boolean | undefined): boolean => prop ?? numericTextFieldDefaults.groupDigits ?? false;

/**
 * group symbol of a field: prop, else groupSymbol of the defaults, else the one of locale (groupSymbolOf). A symbol
 * equal to the decimal separator, a digit, a sign or 'e' would make the number unreadable and is ignored
 */
export const resolveGroupSymbol = (prop: string | undefined, decimalSeparator: DecimalSeparator): string => {
  const symbol = prop ?? numericTextFieldDefaults.groupSymbol;
  if (symbol && symbol.length == 1 && symbol != decimalSeparator && !/[\d+\-eE]/.test(symbol)) return symbol;
  return groupSymbolOf(numericTextFieldDefaults.locale);
};
