import { afterEach, describe, expect, it } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import VNumericTextField from '@/components/VNumericTextField.vue';
import VNumericTextFieldUnit from '@/components/VNumericTextFieldUnit.vue';
import { DEFAULT_MESSAGES, groupSymbolOf, resolveGroupSymbol, setNumericTextFieldDefaults } from '@/config';
import { groupDigits, normalizePastedText, parseNumberText } from '@/utils/numberInput';
import type { NumericTextFieldUnitSettings } from '@/types/unitsettings';
import type { QuantityType } from '@/plugins/unitConverter/types';

const NNBSP = ' '; // narrow no-break space

let wrapper: VueWrapper | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
  setNumericTextFieldDefaults({
    decimalSeparator: undefined,
    locale: undefined,
    groupDigits: false,
    groupSymbol: undefined,
    messages: DEFAULT_MESSAGES,
  });
});

const mountField = (props: Record<string, unknown> = {}) => {
  wrapper = mount(VNumericTextField, {
    props: { modelValue: 1234567.891, precision: 2, hover: false, maxExpo: 9, ...props },
    attachTo: document.body,
  });
  return wrapper;
};
const inputEl = (w: VueWrapper) => w.find('input').element as HTMLInputElement;
const focus = async (w: VueWrapper) => {
  inputEl(w).focus();
  await flushPromises();
};
const blur = async (w: VueWrapper) => {
  inputEl(w).blur();
  await flushPromises();
};
const paste = async (w: VueWrapper, text: string) => {
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
  inputEl(w).dispatchEvent(event);
  await flushPromises();
};

describe('normalizePastedText with the separator of the field', () => {
  it.each([
    // [pasted, field separator, canonical]
    ['1,234', '.', '1234'],
    ['1,5', '.', '1.5'],
    ['1,2345', '.', '1.2345'],
    ['1.234', '.', '1.234'],
    ['1.234', ',', '1234'],
    ['1.5', ',', '1.5'],
    ['1,234', ',', '1.234'],
    ['12,345,678', '.', '12345678'],
    ['12.345.678', ',', '12345678'],
    ['1.234,5', '.', '1234.5'],
    ['1,234.5', ',', '1234.5'],
    ['1 234,5', ',', '1234.5'],
    ["1'234.5", '.', '1234.5'],
    ['-1,234e3', '.', '-1234e3'],
  ] as const)('%j in a %j field -> %j', (pasted, separator, expected) => {
    expect(normalizePastedText(pasted, separator)).toBe(expected);
  });
});

describe('groupDigits', () => {
  it.each([
    ['1234567.891', '1 234 567.891'],
    ['-1234567', '-1 234 567'],
    ['1234', '1 234'],
    ['123', '123'],
    ['0.123456', '0.123456'],
    ['1.5e6', '1.5e6'],
  ])('%j -> %j', (text, expected) => {
    expect(groupDigits(text, ' ')).toBe(expected);
  });

  it('parseNumberText ignores grouping', () => {
    expect(parseNumberText(`1${NNBSP}234${NNBSP}567,89`)).toBe(1234567.89);
    expect(parseNumberText('1’234.5')).toBe(1234.5);
  });

  it('symbol: spaces and apostrophes of the locale, never . or ,', () => {
    expect(groupSymbolOf(undefined)).toBe(NNBSP);
    expect(["'", '’']).toContain(groupSymbolOf('de-CH')); // apostrophe, depending on the ICU version
    expect(groupSymbolOf('de-DE')).toBe(NNBSP); // '.' would be read as decimal separator
    expect(groupSymbolOf('en-US')).toBe(NNBSP); // ','
    expect(/^[\s  ]$/.test(groupSymbolOf('fr-FR'))).toBe(true);
  });
});

describe('VNumericTextField grouping', () => {
  it('is off by default', () => {
    const w = mountField();
    expect(inputEl(w).value).toBe('1234567.89');
  });

  it('groups the unfocused display only, editing is ungrouped', async () => {
    const w = mountField({ groupDigits: true, decimalSeparator: ',' });
    expect(inputEl(w).value).toBe(`1${NNBSP}234${NNBSP}567,89`);
    await focus(w);
    expect(inputEl(w).value).toBe('1234567,891');
    await blur(w);
    expect(inputEl(w).value).toBe(`1${NNBSP}234${NNBSP}567,89`);
    expect(w.emitted('update:modelValue')).toBeUndefined();
  });

  it('follows the global default and the locale symbol', async () => {
    const w = mountField();
    setNumericTextFieldDefaults({ groupDigits: true, locale: 'de-CH' });
    await flushPromises();
    const symbol = groupSymbolOf('de-CH');
    expect(inputEl(w).value).toBe(`1${symbol}234${symbol}567.89`);
  });

  it('integer fields are grouped too', () => {
    const w = mountField({ groupDigits: true, integer: true, modelValue: 42000000 });
    expect(inputEl(w).value).toBe(`42${NNBSP}000${NNBSP}000`);
  });

  it('scientific notation stays ungrouped', () => {
    const w = mountField({ groupDigits: true, modelValue: 2.5e7, maxExpo: 5 });
    expect(inputEl(w).value).toBe('2.5e7');
  });
});

describe('VNumericTextField paste with the separator of the field', () => {
  it("'1,234' is 1234 in a '.' field", async () => {
    const w = mountField();
    await focus(w);
    await w.find('input').setValue('');
    await paste(w, '1,234');
    await blur(w);
    expect(w.emitted('update:modelValue')).toEqual([[1234]]);
  });

  it("'1,234' is 1.234 in a ',' field", async () => {
    const w = mountField({ decimalSeparator: ',' });
    await focus(w);
    await w.find('input').setValue('');
    await paste(w, '1,234');
    expect(inputEl(w).value).toBe('1,234');
    await blur(w);
    expect(w.emitted('update:modelValue')).toEqual([[1.234]]);
  });

  it("'1.234' is 1234 in a ',' field", async () => {
    const w = mountField({ decimalSeparator: ',' });
    await focus(w);
    await w.find('input').setValue('');
    await paste(w, '1.234');
    await blur(w);
    expect(w.emitted('update:modelValue')).toEqual([[1234]]);
  });
});

describe('VNumericTextFieldUnit grouping', () => {
  it('validates the grouped display correctly', async () => {
    const settings = {
      type: 'pressure',
      baseUnit: 'Pa',
      min: 1000,
      units: [{ unit: 'Pa', precision: 0 }],
    } as unknown as NumericTextFieldUnitSettings<QuantityType>;
    wrapper = mount(VNumericTextFieldUnit, {
      props: { modelValue: 101325, settings, groupDigits: true },
      attachTo: document.body,
    });
    expect(inputEl(wrapper).value).toBe(`101${NNBSP}325`);
    await wrapper.setProps({ settings: { ...settings, min: 2000 } }); // triggers a validation of the grouped text
    await flushPromises();
    expect(wrapper.text()).not.toContain('Input below minimum');
    await wrapper.setProps({ settings: { ...settings, min: 200000 } });
    await flushPromises();
    expect(wrapper.text()).toContain('Input below minimum value of 200000 Pa');
  });
});

describe('group symbol (5.1.0)', () => {
  it('resolveGroupSymbol: prop, defaults, never the decimal separator', () => {
    expect(resolveGroupSymbol('.', ',')).toBe('.');
    expect(resolveGroupSymbol(',', '.')).toBe(',');
    expect(resolveGroupSymbol('.', '.')).toBe(NNBSP); // would read as decimal point
    expect(resolveGroupSymbol(',', ',')).toBe(NNBSP);
    expect(resolveGroupSymbol('1', '.')).toBe(NNBSP);
    expect(resolveGroupSymbol('e', '.')).toBe(NNBSP);
    setNumericTextFieldDefaults({ groupSymbol: "'" });
    expect(resolveGroupSymbol(undefined, '.')).toBe("'");
    expect(resolveGroupSymbol(' ', '.')).toBe(' '); // prop wins
  });

  it.each([
    // [group symbol, decimal separator, display]
    ['.', ',', '1.234.567,89'],
    [',', '.', '1,234,567.89'],
    [' ', ',', '1 234 567,89'],
    ["'", '.', "1'234'567.89"],
    ['.', '.', `1${NNBSP}234${NNBSP}567.89`], // collision: symbol of the locale
  ] as const)('%j with decimal %j -> %j', (groupSymbol, decimalSeparator, expected) => {
    const w = mountField({ groupDigits: true, groupSymbol, decimalSeparator });
    expect(inputEl(w).value).toBe(expected);
  });

  it("'.' grouping: editing is ungrouped, blur groups again, the value is unchanged", async () => {
    const w = mountField({ groupDigits: true, groupSymbol: '.', decimalSeparator: ',' });
    await focus(w);
    expect(inputEl(w).value).toBe('1234567,891');
    await blur(w);
    expect(inputEl(w).value).toBe('1.234.567,89');
    expect(w.emitted('update:modelValue')).toBeUndefined();
  });

  it('follows the defaults (language switch)', async () => {
    const w = mountField();
    setNumericTextFieldDefaults({ groupDigits: true, groupSymbol: '.', decimalSeparator: ',' });
    await flushPromises();
    expect(inputEl(w).value).toBe('1.234.567,89');
    setNumericTextFieldDefaults({ groupSymbol: ',', decimalSeparator: '.' });
    await flushPromises();
    expect(inputEl(w).value).toBe('1,234,567.89');
  });

  it('parseNumberText with the group symbol of the field', () => {
    expect(parseNumberText('1.234.567,89', '.')).toBe(1234567.89);
    expect(parseNumberText('1,234,567.89', ',')).toBe(1234567.89);
    expect(parseNumberText('1,5', '.')).toBe(1.5);
    expect(parseNumberText(`1${NNBSP}234,5`)).toBe(1234.5);
  });

  it('parseNumberText uses the group symbol of the defaults', () => {
    setNumericTextFieldDefaults({ groupSymbol: '.', decimalSeparator: ',' });
    expect(parseNumberText('1.234,5')).toBe(1234.5);
  });

  it('VNumericTextFieldUnit validates a text grouped with .', async () => {
    const settings = {
      type: 'pressure',
      baseUnit: 'Pa',
      min: 1000,
      units: [{ unit: 'Pa', precision: 0 }],
    } as unknown as NumericTextFieldUnitSettings<QuantityType>;
    wrapper = mount(VNumericTextFieldUnit, {
      props: { modelValue: 101325, settings, groupDigits: true, groupSymbol: '.', decimalSeparator: ',' },
      attachTo: document.body,
    });
    expect(inputEl(wrapper).value).toBe('101.325');
    await wrapper.setProps({ settings: { ...settings, min: 2000 } }); // 101.325 must not be read as 101,325
    await flushPromises();
    expect(wrapper.text()).not.toContain('Input below minimum');
    await wrapper.setProps({ settings: { ...settings, min: 200000 } });
    await flushPromises();
    expect(wrapper.text()).toContain('Input below minimum value of 200000 Pa');
  });
});
