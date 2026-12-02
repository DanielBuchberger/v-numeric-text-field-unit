import { afterEach, describe, expect, it } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import VNumericTextField from '@/components/VNumericTextField.vue';
import VNumericTextFieldUnit from '@/components/VNumericTextFieldUnit.vue';
import { DEFAULT_MESSAGES, decimalSeparatorOf, setNumericTextFieldDefaults } from '@/config';
import { parseNumberText, toCanonicalText, toDisplayText } from '@/utils/numberInput';
import { settingsTemperature, type NumericTextFieldUnitSettings } from '@/types/unitsettings';
import type { QuantityType } from '@/plugins/unitConverter/types';

let wrapper: VueWrapper | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
  setNumericTextFieldDefaults({ decimalSeparator: undefined, locale: undefined, messages: DEFAULT_MESSAGES });
});

const mountField = (props: Record<string, unknown> = {}) => {
  wrapper = mount(VNumericTextField, {
    props: { modelValue: 293.456, precision: 2, hover: false, ...props },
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
const focusEmpty = async (w: VueWrapper) => {
  await focus(w);
  await w.find('input').setValue('');
};

// beforeinput, and the browser's insertion if it was not prevented
const type = async (w: VueWrapper, data: string) => {
  const element = inputEl(w);
  const event = new InputEvent('beforeinput', { data, inputType: 'insertText', cancelable: true, bubbles: true });
  element.dispatchEvent(event);
  if (!event.defaultPrevented) {
    const start = element.selectionStart ?? element.value.length;
    const end = element.selectionEnd ?? start;
    element.value = element.value.slice(0, start) + data + element.value.slice(end);
    element.setSelectionRange(start + data.length, start + data.length);
    element.dispatchEvent(new Event('input', { bubbles: true }));
  }
  await flushPromises();
  return event.defaultPrevented;
};

const paste = async (w: VueWrapper, text: string) => {
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
  inputEl(w).dispatchEvent(event);
  await flushPromises();
};

describe('separator helpers', () => {
  it('converts between display and canonical text', () => {
    expect(toDisplayText('-1.5e-6', ',')).toBe('-1,5e-6');
    expect(toDisplayText('-1.5e-6', '.')).toBe('-1.5e-6');
    expect(toCanonicalText('-1,5e-6')).toBe('-1.5e-6');
  });

  it('parses both separators', () => {
    expect(parseNumberText('26,95')).toBe(26.95);
    expect(parseNumberText('26.95')).toBe(26.95);
  });
});

describe('VNumericTextField with decimal comma', () => {
  it('shows the value with a comma, rounded and full', async () => {
    const w = mountField({ decimalSeparator: ',' });
    expect(inputEl(w).value).toBe('293,46');
    await focus(w);
    expect(inputEl(w).value).toBe('293,456');
    await blur(w);
    expect(w.emitted('update:modelValue')).toBeUndefined();
  });

  it('shows scientific notation with a comma', () => {
    const w = mountField({ decimalSeparator: ',', modelValue: 1.5e-6 });
    expect(inputEl(w).value).toBe('1,5e-6');
  });

  it('typing: a comma is inserted natively, a point becomes a comma, a second separator is rejected', async () => {
    const w = mountField({ decimalSeparator: ',' });
    await focusEmpty(w);
    await type(w, '1');
    expect(await type(w, ',')).toBe(false);
    await type(w, '5');
    expect(inputEl(w).value).toBe('1,5');
    expect(await type(w, '.')).toBe(true);
    expect(await type(w, ',')).toBe(true);
    expect(inputEl(w).value).toBe('1,5');
    await blur(w);
    expect(w.emitted('update:modelValue')).toEqual([[1.5]]);
  });

  it('typing a point gives a comma', async () => {
    const w = mountField({ decimalSeparator: ',' });
    await focusEmpty(w);
    await type(w, '2');
    await type(w, '.');
    await type(w, '5');
    expect(inputEl(w).value).toBe('2,5');
  });

  it('pasting normalises to the comma', async () => {
    const w = mountField({ decimalSeparator: ',' });
    await focusEmpty(w);
    await paste(w, '1.234,5');
    expect(inputEl(w).value).toBe('1234,5');
    await blur(w);
    expect(w.emitted('update:modelValue')).toEqual([[1234.5]]);
  });

  it('Enter commits a comma value', async () => {
    const w = mountField({ decimalSeparator: ',' });
    await focus(w);
    await w.find('input').setValue('12,5');
    await w.find('input').trigger('keydown', { key: 'Enter' });
    await flushPromises();
    expect(w.emitted('update:modelValue')).toEqual([[12.5]]);
  });

  it('repairs a deleted e with a comma in the text', async () => {
    const w = mountField({ decimalSeparator: ',' });
    await focus(w);
    await w.find('input').setValue('1,5e-5');
    await w.find('input').setValue('1,5-5');
    await flushPromises();
    expect(inputEl(w).value).toBe('1,55');
  });
});

describe('global default', () => {
  it('applies to every field and changes them at once', async () => {
    const w = mountField();
    expect(inputEl(w).value).toBe('293.46');
    setNumericTextFieldDefaults({ decimalSeparator: ',' });
    await flushPromises();
    expect(inputEl(w).value).toBe('293,46');
  });

  it('is overridden by the prop', async () => {
    setNumericTextFieldDefaults({ decimalSeparator: ',' });
    const w = mountField({ decimalSeparator: '.' });
    expect(inputEl(w).value).toBe('293.46');
  });
});

describe('VNumericTextFieldUnit with decimal comma', () => {
  type Settings = NumericTextFieldUnitSettings<QuantityType>;
  const temperature = (extra: Partial<Settings> = {}): Settings => ({ ...structuredClone(settingsTemperature), ...extra });

  it('passes the separator on and checks the limits with a comma', async () => {
    wrapper = mount(VNumericTextFieldUnit, {
      props: { modelValue: 300.1, settings: temperature({ min: 300.1 }), decimalSeparator: ',' },
      attachTo: document.body,
    });
    const w = wrapper;
    expect(inputEl(w).value).toBe('26,95');
    await focus(w);
    await w.find('input').setValue('26,95');
    await blur(w);
    expect(w.text()).not.toContain('Input below minimum');
    await focus(w);
    await w.find('input').setValue('25,5');
    await blur(w);
    expect(w.text()).toContain('Input below minimum value of 26,95 °C');
  });

  it('follows the global default', async () => {
    setNumericTextFieldDefaults({ decimalSeparator: ',' });
    wrapper = mount(VNumericTextFieldUnit, {
      props: { modelValue: 293.65, settings: temperature() },
      attachTo: document.body,
    });
    expect(inputEl(wrapper).value).toBe('20,5');
  });
});

describe('locale', () => {
  it('gives the decimal separator of a locale', () => {
    expect(decimalSeparatorOf('de-AT')).toBe(',');
    expect(decimalSeparatorOf('fr-FR')).toBe(',');
    expect(decimalSeparatorOf('en-US')).toBe('.');
    expect(decimalSeparatorOf('de-CH')).toBe('.');
    expect(decimalSeparatorOf(undefined)).toBe('.');
    expect(decimalSeparatorOf('not a locale!')).toBe('.');
  });

  it('sets the separator of all fields, a language switch updates them', async () => {
    setNumericTextFieldDefaults({ locale: 'de-AT' });
    const w = mountField();
    expect(inputEl(w).value).toBe('293,46');
    setNumericTextFieldDefaults({ locale: 'en-GB' });
    await flushPromises();
    expect(inputEl(w).value).toBe('293.46');
  });

  it('a global decimalSeparator and the prop take precedence over the locale', async () => {
    setNumericTextFieldDefaults({ locale: 'de-AT', decimalSeparator: '.' });
    const w = mountField();
    expect(inputEl(w).value).toBe('293.46');
    w.unmount();
    setNumericTextFieldDefaults({ decimalSeparator: undefined });
    wrapper = mountField({ decimalSeparator: '.' });
    expect(inputEl(wrapper).value).toBe('293.46');
  });
});

describe('messages', () => {
  type Settings = NumericTextFieldUnitSettings<QuantityType>;
  const temperature = (extra: Partial<Settings> = {}): Settings => ({ ...structuredClone(settingsTemperature), ...extra });
  const mountUnit = (props: Record<string, unknown> = {}) => {
    wrapper = mount(VNumericTextFieldUnit, {
      props: { modelValue: 290, settings: temperature({ min: 300.1 }), ...props },
      attachTo: document.body,
    });
    return wrapper;
  };
  const validate = async (w: VueWrapper) => {
    await focus(w);
    await w.find('input').setValue('10');
    await blur(w);
  };

  it('uses the global texts, limits with the separator of the field', async () => {
    setNumericTextFieldDefaults({
      locale: 'de-AT',
      messages: { min: (limit, unit) => `Mindestens ${limit} ${unit}`, changeUnit: 'Einheit wechseln' },
    });
    const w = mountUnit();
    await validate(w);
    expect(w.text()).toContain('Mindestens 26,95 °C');
    expect(w.find('.switch-unit-button').attributes('aria-label')).toBe('Einheit wechseln');
  });

  it('keeps the default for texts that are not set', async () => {
    setNumericTextFieldDefaults({ messages: { min: (limit, unit) => `Mindestens ${limit} ${unit}` } });
    const w = mountUnit({ settings: temperature({ max: 280 }) });
    await validate(w);
    expect(w.text()).toContain('Input above maximum value of 6.85 °C');
  });

  it('texts of the field override the global ones', async () => {
    setNumericTextFieldDefaults({ messages: { min: () => 'global' } });
    const w = mountUnit({ messages: { min: (limit: string) => `field ${limit}` } });
    await validate(w);
    expect(w.text()).toContain('field 26.95');
    expect(w.text()).not.toContain('global');
  });

  it('a field showing an error shows it again in the new language', async () => {
    const w = mountUnit();
    await validate(w);
    expect(w.text()).toContain('Input below minimum value of 26.95 °C');
    setNumericTextFieldDefaults({ locale: 'de-AT', messages: { min: (limit, unit) => `Mindestens ${limit} ${unit}` } });
    await flushPromises();
    expect(w.text()).toContain('Mindestens 26,95 °C');
  });

  it('a valid field shows no error after a language switch', async () => {
    const w = mountUnit({ modelValue: 310 });
    setNumericTextFieldDefaults({ locale: 'de-AT', messages: { min: () => 'Fehler' } });
    await flushPromises();
    expect(w.text()).not.toContain('Fehler');
  });
});
