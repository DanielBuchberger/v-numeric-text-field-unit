import { afterEach, describe, expect, it } from 'vitest';
import { reactive } from 'vue';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import VNumericTextFieldUnit from '@/components/VNumericTextFieldUnit.vue';
import { settingsTemperature, type NumericTextFieldUnitSettings } from '@/types/unitsettings';
import type { QuantityType } from '@/plugins/unitConverter/types';

type Settings = NumericTextFieldUnitSettings<QuantityType>;

// the component writes the chosen unit into the bound object, so every test gets its own copy of the preset
const temperature = (extra: Partial<Settings> = {}): Settings => ({ ...structuredClone(settingsTemperature), ...extra });

let wrapper: VueWrapper | undefined;

const mountField = (props: { modelValue: number; settings: Settings; [key: string]: unknown }) => {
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

  it('writes the chosen unit into the bound settings object (one-way binding, relied on by consumers)', async () => {
    const settings = reactive(temperature());
    const w = mountField({ modelValue: 293.15, settings });
    await pickUnit(w, 'K');
    expect(suffix(w)).toBe('K');
    expect(inputEl(w).value).toBe('293.15');
    expect(settings.currentUnit?.unit).toBe('K');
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
