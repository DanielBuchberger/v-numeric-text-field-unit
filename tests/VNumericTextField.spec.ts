import { afterEach, describe, expect, it, vi } from 'vitest';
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

  it('Enter commits the value and keeps the focus; the blur afterwards does not emit again', async () => {
    const w = mount(VNumericTextField, {
      props: {
        modelValue: 1,
        precision: 2,
        hover: false,
        'onUpdate:modelValue': (value: number | null) => w.setProps({ modelValue: value }),
      },
      attachTo: document.body,
    });
    wrapper = w;
    await focus(w);
    await w.find('input').setValue('12.345');
    await w.find('input').trigger('keydown', { key: 'Enter' });
    await flushPromises();
    expect(w.emitted('update:modelValue')).toEqual([[12.345]]);
    expect(document.activeElement).toBe(inputEl(w));
    expect(inputEl(w).value).toBe('12.345');
    await blur(w);
    expect(w.emitted('update:modelValue')).toHaveLength(1);
    expect(inputEl(w).value).toBe('12.35');
  });
});

// simulates typing: beforeinput, and the browser's insertion if it was not prevented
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

// focus, empty the field and put the caret at the end
const focusEmpty = async (w: VueWrapper) => {
  await focus(w);
  await w.find('input').setValue('');
};

describe('VNumericTextField typing and pasting', () => {
  it('lets digits through natively and rejects letters', async () => {
    const w = mountField();
    await focusEmpty(w);
    expect(await type(w, '4')).toBe(false);
    expect(await type(w, 'x')).toBe(true);
    expect(await type(w, '2')).toBe(false);
    expect(inputEl(w).value).toBe('42');
  });

  it('turns a typed decimal comma into a point', async () => {
    const w = mountField();
    await focusEmpty(w);
    await type(w, '1');
    await type(w, ',');
    await type(w, '5');
    expect(inputEl(w).value).toBe('1.5');
  });

  it('rejects a second decimal point, a second e and a misplaced minus', async () => {
    const w = mountField();
    await focusEmpty(w);
    for (const char of '1.5') await type(w, char);
    expect(await type(w, '.')).toBe(true);
    expect(await type(w, 'e')).toBe(false);
    expect(await type(w, 'e')).toBe(true);
    expect(await type(w, '-')).toBe(false); // directly after e
    expect(await type(w, '-')).toBe(true);
    expect(inputEl(w).value).toBe('1.5e-');
  });

  it('integer mode rejects the decimal point', async () => {
    const w = mountField({ integer: true });
    await focusEmpty(w);
    await type(w, '7');
    expect(await type(w, '.')).toBe(true);
    expect(await type(w, ',')).toBe(true);
    expect(inputEl(w).value).toBe('7');
  });

  it('normalises pasted text with thousands separators and decimal comma', async () => {
    const w = mountField();
    await focusEmpty(w);
    await paste(w, '1.234,5');
    expect(inputEl(w).value).toBe('1234.5');
    await blur(w);
    expect(w.emitted('update:modelValue')).toEqual([[1234.5]]);
  });

  it('rejects pasted text that is no number', async () => {
    const w = mountField();
    await focusEmpty(w);
    await type(w, '3');
    await paste(w, 'abc');
    expect(inputEl(w).value).toBe('3');
  });

  it('repairs an edit that leaves a minus without its e (Android, deletion)', async () => {
    const w = mountField();
    await focus(w);
    await w.find('input').setValue('1e-5');
    await w.find('input').setValue('1-5');
    await flushPromises();
    expect(inputEl(w).value).toBe('15');
  });

  it('undoes an edit that bypassed beforeinput and cannot become a number', async () => {
    const w = mountField();
    await focus(w);
    await w.find('input').setValue('12');
    await w.find('input').setValue('12x');
    await flushPromises();
    expect(inputEl(w).value).toBe('12');
  });

  it('registers no document-wide listeners', () => {
    const spy = vi.spyOn(document, 'addEventListener');
    mountField();
    expect(spy.mock.calls.map((call) => call[0])).not.toContain('selectionchange');
    spy.mockRestore();
  });
});

describe('VNumericTextField integer', () => {
  it('shows large integers in decimal notation, focused and unfocused', async () => {
    const w = mountField({ integer: true, modelValue: 1 });
    await focus(w);
    await w.find('input').setValue('42e6');
    await blur(w);
    expect(w.emitted('update:modelValue')).toEqual([[42000000]]);
    await w.setProps({ modelValue: 42000000 });
    expect(inputEl(w).value).toBe('42000000');
    await focus(w);
    expect(inputEl(w).value).toBe('42000000');
  });

  it('cannot get a decimal into the model (42e6, then remove the exponent)', async () => {
    const w = mountField({ integer: true, modelValue: 42000000 });
    await focus(w);
    await w.find('input').setValue('4.2');
    await flushPromises();
    expect(inputEl(w).value).toBe('42000000');
    await blur(w);
    expect(w.emitted('update:modelValue')).toBeUndefined();
  });

  it('rounds a committed value to an integer', async () => {
    const w = mountField({ integer: true, modelValue: 1 });
    await focus(w);
    await w.find('input').setValue('25e1');
    await blur(w);
    expect(w.emitted('update:modelValue')).toEqual([[250]]);
  });
});

describe('VNumericTextField fallback watcher', () => {
  it('does not loop when the previous text was invalid too (hover, focus, remove the exponent)', async () => {
    const errors: unknown[] = [];
    const w = mount(VNumericTextField, {
      props: { modelValue: 42000000, integer: true, hover: true },
      attachTo: document.body,
      global: { config: { errorHandler: (error: unknown) => errors.push(error) } },
    });
    wrapper = w;
    await w.find('input').trigger('mouseover'); // 4.3.0 showed 4.2e7 here, invalid for integer input
    await focus(w);
    await w.find('input').setValue('4.2');
    await flushPromises();
    expect(errors).toEqual([]);
    expect(inputEl(w).value).toBe('42000000');
    await blur(w);
    expect(w.emitted('update:modelValue')).toBeUndefined();
  });

  it('returns to the last valid text, not to an invalid previous one', async () => {
    const w = mountField({ modelValue: 1 });
    await focus(w);
    (w.vm as unknown as { input: string }).input = '1.2.3'; // invalid text set from outside
    await flushPromises();
    await w.find('input').setValue('1x');
    await flushPromises();
    expect(inputEl(w).value).toBe('1');
  });
});

describe('VNumericTextField empty value (5.0.0)', () => {
  it('an emptied field gives null, without console error', async () => {
    const errors: unknown[] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => errors.push(args);
    try {
      const w = mountField();
      await focus(w);
      await w.find('input').setValue('');
      await blur(w);
      expect(w.emitted('update:modelValue')).toEqual([[null]]);
      expect(inputEl(w).value).toBe('');
      expect(errors).toEqual([]);
    } finally {
      console.error = original;
    }
  });

  it('Enter on an empty field gives null', async () => {
    const w = mountField();
    await focus(w);
    await w.find('input').setValue('');
    await w.find('input').trigger('keydown', { key: 'Enter' });
    await flushPromises();
    expect(w.emitted('update:modelValue')).toEqual([[null]]);
  });
});
