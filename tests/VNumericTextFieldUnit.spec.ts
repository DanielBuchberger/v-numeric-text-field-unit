import { afterEach, describe, expect, it } from 'vitest';
import { reactive } from 'vue';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import VNumericTextFieldUnit from '@/components/VNumericTextFieldUnit.vue';
import { settingsTemperature, type NumericTextFieldUnitSettings } from '@/types/unitsettings';
import type { QuantityType } from '@/plugins/unitConverter/types';

type Settings = NumericTextFieldUnitSettings<QuantityType>;

// every test gets its own copy of the preset
const temperature = (extra: Partial<Settings> = {}): Settings => ({ ...structuredClone(settingsTemperature), ...extra });

let wrapper: VueWrapper | undefined;

const mountField = (props: { modelValue: number | null; settings: Settings; [key: string]: unknown }) => {
  wrapper = mount(VNumericTextFieldUnit, { props, attachTo: document.body });
  return wrapper;
};

const inputEl = (w: VueWrapper) => w.find('input').element as HTMLInputElement;
const suffix = (w: VueWrapper) => w.find('.v-text-field__suffix').text();

// open the unit menu and pick a unit
const pickUnit = async (w: VueWrapper, unit: string) => {
  await w.find('.switch-unit-button').trigger('click');
  await flushPromises();
  const items = Array.from(document.querySelectorAll<HTMLElement>('.v-list-item'));
  const item = items.find((el) => el.textContent?.trim() === unit);
  if (!item) throw new Error(`unit ${unit} not in menu: ${items.map((el) => el.textContent).join(', ')}`);
  item.click();
  await flushPromises();
};

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
});

describe('VNumericTextFieldUnit unit switch', () => {
  it('converts the base value into the current unit', () => {
    const w = mountField({ modelValue: 293.15, settings: temperature() });
    expect(inputEl(w).value).toBe('20');
    expect(suffix(w)).toBe('°C');
  });

  it('one-way :settings: the field switches, the bound object stays unchanged', async () => {
    const settings = reactive(temperature());
    const w = mountField({ modelValue: 293.15, settings });
    await pickUnit(w, 'K');
    expect(suffix(w)).toBe('K');
    expect(inputEl(w).value).toBe('293.15');
    expect(settings.currentUnit).toBeUndefined();
    expect(settingsTemperature.currentUnit).toBeUndefined();
  });

  it('v-model:settings: the parent receives a new settings object', async () => {
    const settings = temperature();
    const w = mountField({
      modelValue: 293.15,
      settings,
      'onUpdate:settings': (value: Settings) => w.setProps({ settings: value }),
    });
    await pickUnit(w, '°F');
    const emitted = w.emitted<[Settings]>('update:settings')!;
    expect(emitted).toHaveLength(1);
    expect(emitted[0][0].currentUnit?.unit).toBe('°F');
    expect(emitted[0][0]).not.toBe(settings);
    expect(settings.currentUnit).toBeUndefined();
    expect(suffix(w)).toBe('°F');
    expect(inputEl(w).value).toBe('68');
  });

  it('follows a current unit set by the parent', async () => {
    const w = mountField({ modelValue: 293.15, settings: temperature() });
    await w.setProps({ settings: temperature({ currentUnit: { unit: 'K', precision: 1 } }) });
    await flushPromises();
    expect(suffix(w)).toBe('K');
    expect(inputEl(w).value).toBe('293.2');
  });

  it('does not emit the model when focus leaves an unchanged field', async () => {
    const w = mountField({ modelValue: 293.15, settings: temperature() });
    inputEl(w).focus();
    await flushPromises();
    inputEl(w).blur();
    await flushPromises();
    expect(w.emitted('update:modelValue')).toBeUndefined();
  });
});

describe('VNumericTextFieldUnit validation', () => {
  it('validates again when the parent replaces the settings object', async () => {
    const w = mountField({ modelValue: 293.15, settings: temperature() });
    await flushPromises();
    expect(w.text()).not.toContain('Input below minimum');
    await w.setProps({ settings: temperature({ min: 373.15 }) });
    await flushPromises();
    expect(w.text()).toContain('Input below minimum value of 100 °C');
  });

  it('validates again after a unit switch', async () => {
    const w = mountField({ modelValue: 293.15, settings: reactive(temperature({ min: 373.15 })) });
    await flushPromises();
    await pickUnit(w, 'K');
    expect(w.text()).toContain('Input below minimum value of 373.15 K');
  });

  it('accepts a value exactly at the converted minimum', async () => {
    // 300.1 K - 273.15 = 26.950000000000045 °C in floating point
    const w = mountField({ modelValue: 300.1, settings: temperature({ min: 300.1 }) });
    inputEl(w).focus();
    await flushPromises();
    await w.find('input').setValue('26.95');
    inputEl(w).blur();
    await flushPromises();
    expect(w.text()).not.toContain('Input below minimum');
  });
});

const wait = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms));
const menuItems = () => Array.from(document.querySelectorAll<HTMLElement>('.v-list-item'));

describe('VNumericTextFieldUnit unit menu', () => {
  it('Alt+ArrowDown opens the menu on the current unit, choosing returns the focus to the input', async () => {
    const w = mountField({
      modelValue: 293.15,
      settings: temperature({ currentUnit: { unit: 'K', precision: 2 } }),
      'onUpdate:settings': (value: Settings) => w.setProps({ settings: value }),
    });
    inputEl(w).focus();
    await flushPromises();
    await w.find('input').trigger('keydown', { key: 'ArrowDown', altKey: true });
    await flushPromises();
    await wait();
    expect(document.activeElement?.textContent?.trim()).toBe('K');
    const fahrenheit = menuItems().find((el) => el.textContent?.trim() == '°F')!;
    fahrenheit.focus();
    fahrenheit.click();
    await flushPromises();
    await wait();
    const emitted = w.emitted<[Settings]>('update:settings')!;
    expect(emitted[emitted.length - 1][0].currentUnit?.unit).toBe('°F');
    expect(document.activeElement).toBe(inputEl(w));
  });

  it('marks the current unit in the menu', async () => {
    const w = mountField({ modelValue: 293.15, settings: temperature() });
    await w.find('.switch-unit-button').trigger('click');
    await flushPromises();
    const active = menuItems().filter((el) => el.classList.contains('v-list-item--active'));
    expect(active.map((el) => el.textContent?.trim())).toEqual(['°C']);
  });

  it('takes the z-index of the dialog the field is in', async () => {
    document.body.innerHTML = '<div role="dialog" style="z-index: 2400"><div id="host"></div></div>';
    wrapper = mount(VNumericTextFieldUnit, {
      props: { modelValue: 293.15, settings: temperature() },
      attachTo: '#host',
    });
    await wrapper.find('.switch-unit-button').trigger('click');
    await flushPromises();
    expect(document.querySelector<HTMLElement>('.v-menu')?.style.zIndex).toBe('3400');
  });

  it('ignores a dialog elsewhere on the page', async () => {
    document.body.innerHTML = '<div role="dialog" style="z-index: 2400"></div><div id="host"></div>';
    wrapper = mount(VNumericTextFieldUnit, {
      props: { modelValue: 293.15, settings: temperature() },
      attachTo: '#host',
    });
    await wrapper.find('.switch-unit-button').trigger('click');
    await flushPromises();
    expect(document.querySelector<HTMLElement>('.v-menu')?.style.zIndex).toBe('9999');
  });

  it('renders the consumer append slot next to the unit menu', () => {
    wrapper = mount(VNumericTextFieldUnit, {
      props: { modelValue: 293.15, settings: temperature() },
      slots: { append: '<span class="custom-append">i</span>' },
      attachTo: document.body,
    });
    expect(wrapper.find('.custom-append').exists()).toBe(true);
    expect(wrapper.find('.switch-unit-button').exists()).toBe(true);
  });
});

describe('VNumericTextFieldUnit precision and styling', () => {
  it('uses the precision prop of the field when the unit has none', () => {
    const settings: Settings = { type: 'length', baseUnit: 'm', units: [{ unit: 'm' }] };
    const w = mountField({ modelValue: 1.23456, settings, precision: 4 });
    expect(inputEl(w).value).toBe('1.2346');
  });

  it('prefers the precision of the unit', () => {
    const settings: Settings = { type: 'length', baseUnit: 'm', units: [{ unit: 'm', precision: 1 }] };
    const w = mountField({ modelValue: 1.23456, settings, precision: 4 });
    expect(inputEl(w).value).toBe('1.2');
  });

  it('styles the unit button inline, without a CSS file', () => {
    const w = mountField({ modelValue: 293.15, settings: temperature() });
    expect((w.find('.switch-unit-button').element as HTMLElement).style.pointerEvents).toBe('auto');
  });
});

describe('VNumericTextFieldUnit shows typed values again exactly', () => {
  // [type, base unit, shown unit, typed text]: the worst cases of a survey over all unit pairs
  const cases: [QuantityType, string, string, string][] = [
    ['temperature', 'K', '°C', '6.85'],
    ['temperature', '°C', 'K', '-99.969'],
    ['temperature', '°C', '°F', '-100'],
    ['temperature', 'K', '°F', '-1'],
    ['temperature', '°F', '°C', '2.46913578024'],
    ['areaSpecificMassflow', 'kg/(m²*s)', 't/(m²*d)', '9.889'],
    ['areaSpecificMassflow', 'kg/(m²*s)', 'kg/(m²*h)', '-998'],
    ['energy', 'J', 'kcal', '-88.1'],
    ['massflow', 'kg/s', 't/h', '12.345'],
    ['ratio', '', '%', '0.1'],
    ['pressure', 'Pa', 'mmWS', '123.4'],
  ];
  it.each(cases)('%s: base %s, shown %s, typed %s', async (type, base, shown, text) => {
    const settings = {
      type,
      baseUnit: base,
      currentUnit: { unit: shown, precision: 1 },
      units: [{ unit: shown, precision: 1 }, { unit: base, precision: 1 }],
    } as unknown as Settings;
    const w = mountField({
      modelValue: 0,
      settings,
      'onUpdate:modelValue': (value: number) => w.setProps({ modelValue: value }),
    });
    inputEl(w).focus();
    await flushPromises();
    await w.find('input').setValue(text);
    inputEl(w).blur();
    await flushPromises();
    inputEl(w).focus();
    await flushPromises();
    expect(inputEl(w).value).toBe(text);
  });

  it('shows a converted value without noise after a unit switch', async () => {
    const settings = reactive(temperature());
    const w = mountField({ modelValue: 280, settings });
    await pickUnit(w, '°F');
    inputEl(w).focus();
    await flushPromises();
    expect(inputEl(w).value).toBe('44.33');
    await pickUnit(w, '°C');
    inputEl(w).focus();
    await flushPromises();
    expect(inputEl(w).value).toBe('6.85');
  });
});

describe('VNumericTextFieldUnit empty value (5.0.0)', () => {
  it('an emptied field gives null', async () => {
    const w = mountField({ modelValue: 293.15, settings: temperature() });
    inputEl(w).focus();
    await flushPromises();
    await w.find('input').setValue('');
    inputEl(w).blur();
    await flushPromises();
    expect(w.emitted('update:modelValue')).toEqual([[null]]);
  });

  it('null shows an empty field, typing gives a number again', async () => {
    const w = mountField({ modelValue: null, settings: temperature() });
    expect(inputEl(w).value).toBe('');
    inputEl(w).focus();
    await flushPromises();
    await w.find('input').setValue('20');
    inputEl(w).blur();
    await flushPromises();
    expect(w.emitted('update:modelValue')).toEqual([[293.15]]);
  });
});
