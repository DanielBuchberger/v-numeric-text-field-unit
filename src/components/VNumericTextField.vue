<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { VTextField } from 'vuetify/components';
import { useUnitConverter } from '@/plugins/unitConverter/useUnitConverter';
import {
  isPartialNumber,
  normalizePastedText,
  normalizeTypedText,
  repairPartialNumber,
  toCanonicalText,
  toDisplayText,
  groupDigits,
} from '@/utils/numberInput';
import { resolveDecimalSeparator, resolveGroupDigits, resolveGroupSymbol, type DecimalSeparator } from '@/config';

const model = defineModel<number | null>({ default: 0 });

export interface Props {
  precision?: number;
  minExpo?: number;
  maxExpo?: number;
  integer?: boolean;
  hover?: boolean;
  /** '.' or ','; default from setNumericTextFieldDefaults (decimalSeparator, else locale, else '.') */
  decimalSeparator?: DecimalSeparator;
  /** groups the digits of the unfocused display (1 234 567,89); default from setNumericTextFieldDefaults (off) */
  groupDigits?: boolean;
  /** symbol of the grouping ('.', ',', ' ', "'"), never the decimal separator; default from setNumericTextFieldDefaults */
  groupSymbol?: string;
}

const props = withDefaults(defineProps<Props>(), {
  precision: 2,
  minExpo: -3,
  maxExpo: 5,
  integer: false,
  hover: true,
  decimalSeparator: undefined,
  groupDigits: undefined,
  groupSymbol: undefined,
});

// display and input use the separator, all checks and parsing work on the canonical text with '.'
const separator = computed(() => resolveDecimalSeparator(props.decimalSeparator));
const display = (canonical: string) => toDisplayText(canonical, separator.value);
const isValidText = (text: string) => isPartialNumber(toCanonicalText(text), props.integer);
const grouping = computed(() => resolveGroupDigits(props.groupDigits));
const groupSymbol = computed(() => resolveGroupSymbol(props.groupSymbol, separator.value));

const { numberToScientificNotation, round } = useUnitConverter();

const focused = ref<boolean>(false);
const mouseOver = ref<boolean>(false);
// text shown when the field got the focus (or after Enter), null while not focused
let inputOnFocus: string | null = null;

const textfield = ref<VTextField | null>(null);
const isValid = computed(() => textfield.value?.isValid);

// significant digits of the full (unrounded) display: a value converted from another unit carries float noise in
// the last of its ~16 digits (6.85000000000002); 12 digits hide it and are more than any input needs
const FULL_DISPLAY_DIGITS = 12;

const numberToString = (x: number | null, round: boolean = true): string => {
  if (x == null || isNaN(x)) return '';
  let precision: number | undefined = undefined;
  if (isValid.value == false || mouseOver.value == true) precision = undefined;
  else precision = props.integer ? 0 : round ? props.precision : undefined;
  if (precision == undefined && Number.isFinite(x)) x = Number(x.toPrecision(FULL_DISPLAY_DIGITS));

  // integer: always decimal notation, the scientific one has a decimal point (4.2e7) that integer input rejects
  const canonical = numberToScientificNotation({
    value: x,
    minExpo: props.integer ? undefined : props.minExpo,
    maxExpo: props.integer ? undefined : props.maxExpo,
    precision,
  });
  // grouped only in the rounded display; the full display (focus, hover) is the text that is edited. Grouped after
  // the decimal separator is set, so a '.' as group symbol is not turned into a decimal comma
  const text = display(canonical);
  return precision != undefined && grouping.value ? groupDigits(text, groupSymbol.value) : text;
};

const input = ref<string>(numberToString(model.value));
// last text that was a (partial) number, the fallback watcher returns to it
let lastValidInput = isValidText(input.value) ? input.value : '';

const inputElement = (): HTMLInputElement | null =>
  (textfield.value?.$el as HTMLElement | undefined)?.querySelector('input') ?? null;

// sets the text and the caret; the DOM value is written as well, because the field does not render again when the
// text returns to the value it had before the rejected edit
const setInput = (text: string, caret: number) => {
  input.value = text;
  nextTick(() => {
    const element = inputElement();
    if (element == null) return;
    if (element.value !== text) element.value = text;
    if (document.activeElement === element) element.setSelectionRange(caret, caret);
  });
};

// inserts display text at the selection, if the result can still become a number
const insertText = (element: HTMLInputElement, text: string) => {
  const start = element.selectionStart ?? element.value.length;
  const end = element.selectionEnd ?? start;
  const candidate = element.value.slice(0, start) + text + element.value.slice(end);
  if (isValidText(candidate)) setInput(candidate, start + text.length);
};

// typed text: rejected if the input could no longer become a number; '.' and ',' both become the configured decimal
// separator. Native insertion (and the browser's undo history) is kept whenever the text needs no change.
const onBeforeInput = (event: Event) => {
  const inputEvent = event as InputEvent;
  if (!inputEvent.cancelable || inputEvent.data == null) return; // deletions, composition: checked by the watcher
  if (inputEvent.inputType == 'insertFromPaste') return; // handled by onPaste
  const element = inputEvent.target as HTMLInputElement;
  const canonical =
    inputEvent.inputType == 'insertFromDrop'
      ? normalizePastedText(inputEvent.data, separator.value)
      : normalizeTypedText(inputEvent.data);
  const text = display(canonical);
  const start = element.selectionStart ?? element.value.length;
  const end = element.selectionEnd ?? start;
  const candidate = element.value.slice(0, start) + text + element.value.slice(end);
  if (text == inputEvent.data && isValidText(candidate)) return;
  inputEvent.preventDefault();
  insertText(element, text);
};

// pasted text: thousands separators and decimal separator are normalised ('1.234,5' -> 1234.5)
const onPaste = (event: ClipboardEvent) => {
  const pasted = event.clipboardData?.getData('text/plain');
  if (pasted == undefined) return;
  event.preventDefault();
  insertText(event.target as HTMLInputElement, display(normalizePastedText(pasted, separator.value)));
};

// fallback for edits that bypass beforeinput (Android composition, autofill, deletions): an invalid text is repaired
// (deleting the 'e' of '1e-5' gives '15') or the edit is undone. It returns to the last valid text, not to the
// previous one: the previous text can be invalid too, and two invalid texts would undo each other endlessly.
watch(input, (text) => {
  if (text == null) {
    input.value = ''; // clearable sets null
    return;
  }
  if (isValidText(text)) {
    lastValidInput = text;
    return;
  }
  if (!focused.value) return;
  const caret = inputElement()?.selectionStart ?? text.length;
  const repaired = repairPartialNumber(toCanonicalText(text), caret, props.integer);
  if (repaired) setInput(display(repaired.text), repaired.caret);
  else setInput(lastValidInput, Math.max(0, caret - (text.length - lastValidInput.length)));
});

const prepareAndParseInput = () => {
  let text = toCanonicalText(input.value);
  if (text.length == 0) return NaN;
  const sign = /^[+-]/.test(text) ? text[0] : '';
  let rest = text.slice(sign.length);
  if (rest == '' || rest == '.') {
    // solely a sign or a decimal separator
    text = '0';
  } else {
    if (/^e/i.test(rest)) rest = '1' + rest; // no number before e
    text = (sign == '-' ? '-' : '') + rest;
  }
  input.value = display(text);
  const parsedValue = round(parseFloat(text));
  return props.integer ? Math.round(parsedValue) : parsedValue;
};

// parses the text into the model, an empty field gives null; nothing happens if the text is unchanged since focus
// (parsing it again could change the model). Returns the new model value, undefined if nothing changed.
const commit = (): number | null | undefined => {
  if (inputOnFocus != null && input.value === inputOnFocus) return undefined;
  const parsedValue = prepareAndParseInput();
  const value = isNaN(parsedValue) ? null : parsedValue;
  model.value = value;
  return value;
};

const onEnter = () => {
  const parsedValue = commit();
  if (parsedValue === undefined) return;
  input.value = numberToString(parsedValue, false);
  inputOnFocus = input.value;
};

const handleEscape = () => {
  // discard the edit and unfocus: restore the unrounded text shown on focus, so the blur sees an unchanged
  // input and leaves the model alone (the rounded text would overwrite the model with the rounded value)
  input.value = inputOnFocus ?? numberToString(model.value, false);
  textfield.value?.blur();
};

const onKeyDown = (event: KeyboardEvent) => {
  if (event.isComposing) return;
  if (event.key == 'Escape') handleEscape();
  else if (event.key == 'Enter') onEnter();
};

const onFocusChange = (newValue: boolean) => {
  focused.value = newValue;
  if (focused.value) {
    input.value = numberToString(model.value, false);
    inputOnFocus = input.value;
  } else {
    const committed = commit();
    inputOnFocus = null;
    input.value = numberToString(committed === undefined ? model.value : committed);
  }
};

const onMouseOver = () => {
  mouseOver.value = true;
  if (!props.hover || focused.value) return;
  input.value = numberToString(model.value, false);
};

const onMouseOut = () => {
  mouseOver.value = false;
  if (!props.hover || focused.value) return;
  input.value = numberToString(model.value, true);
};

const validate = () => {
  textfield.value?.validate();
  return textfield.value?.isValid;
};

// a changed separator or grouping (e.g. language switch) is shown at once
watch([separator, grouping, groupSymbol], () => {
  input.value = numberToString(model.value, !focused.value);
  if (focused.value) inputOnFocus = input.value;
});

watch(
  () => model.value,
  (newValue: number | null) => {
    if (focused.value) {
      // e.g. after Enter: show the full value, and count it as unchanged for the blur
      input.value = numberToString(newValue, false);
      inputOnFocus = input.value;
    } else {
      input.value = numberToString(newValue, true);
    }
  },
);

defineExpose({
  isValid,
  validate,
  input,
  focused,
});
</script>

<template>
  <v-text-field
    ref="textfield"
    v-model="input"
    @beforeinput="onBeforeInput"
    @keydown="onKeyDown"
    @mouseout="onMouseOut"
    @mouseover="onMouseOver"
    @paste="onPaste"
    @update:focused="onFocusChange"
  >
    <!-- have to skip ts checks -->
    <!-- @vue-skip -->
    <template v-for="(slot, name) in $slots" #[name]="slot">
      <slot :name="name" v-bind="slot"></slot>
    </template>
  </v-text-field>
</template>
