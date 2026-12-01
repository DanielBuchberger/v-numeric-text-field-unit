import { afterEach, describe, expect, it } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import VNumericTextField from '@/components/VNumericTextField.vue';

let wrapper: VueWrapper | undefined;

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

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

describe('VNumericTextField display', () => {
  it('shows the rounded value when not focused and the full value when focused', async () => {
    const w = mountField();
    expect(inputEl(w).value).toBe('293.46');
    await focus(w);
    expect(inputEl(w).value).toBe('293.456');
    await blur(w);
    expect(inputEl(w).value).toBe('293.46');
  });

  it('shows small values in scientific notation', () => {
    const w = mountField({ modelValue: 1.5e-6 });
    expect(inputEl(w).value).toBe('1.5e-6');
  });
});

describe('VNumericTextField model updates', () => {
  it('does not emit when focus leaves an unchanged field', async () => {
    const w = mountField();
    await focus(w);
    await blur(w);
    expect(w.emitted('update:modelValue')).toBeUndefined();
  });

  it('does not change a small value by focusing and leaving the field', async () => {
    const w = mountField({ modelValue: 1.23456789e-9 });
    await focus(w);
    expect(inputEl(w).value).toBe('1.23456789e-9');
    await blur(w);
    expect(w.emitted('update:modelValue')).toBeUndefined();
  });

  it('Escape discards the edit and keeps the full precision value', async () => {
    const w = mountField();
    await focus(w);
    await w.find('input').setValue('12');
    await w.find('input').trigger('keydown', { key: 'Escape' });
    await flushPromises();
    expect(document.activeElement).not.toBe(inputEl(w));
    expect(w.emitted('update:modelValue')).toBeUndefined();
    expect(inputEl(w).value).toBe('293.46');
  });

  it('emits the parsed value after an edit', async () => {
    const w = mountField();
    await focus(w);
    await w.find('input').setValue('12.5');
    await blur(w);
    expect(w.emitted('update:modelValue')).toEqual([[12.5]]);
  });

  it('keeps the significant digits of small inputs', async () => {
    const w = mountField();
    await focus(w);
    await w.find('input').setValue('1.23456789e-9');
    await blur(w);
    expect(w.emitted('update:modelValue')).toEqual([[1.23456789e-9]]);
  });
});
