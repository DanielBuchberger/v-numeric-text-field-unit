<script setup lang="ts">
import { computed, nextTick, ref, useAttrs, useSlots, watch } from 'vue';
import {
  VMenu,
  VIcon,
  VList,
  VListItem,
  VListItemTitle,
} from 'vuetify/components';
import type {
  NumericTextFieldUnitSettings,
  UnitSettings,
} from '@/types/unitsettings';

import type { QuantityType, Unit } from '@/plugins/unitConverter/types';
import VNumericTextField from './VNumericTextField.vue';
import type { Props as PropsNumeric } from './VNumericTextField.vue';
import { useUnitConverter } from '@/plugins/unitConverter/useUnitConverter';
import {
  numericTextFieldDefaults,
  resolveDecimalSeparator,
  resolveGroupSymbol,
  type NumericTextFieldMessages,
} from '@/config';
import { parseNumberText, toDisplayText } from '@/utils/numberInput';

defineOptions({
  inheritAttrs: false,
});

const model = defineModel<number | null>({ default: 0 });
const settings = defineModel<NumericTextFieldUnitSettings<QuantityType>>(
  'settings',
  { required: true },
);

export interface Props extends PropsNumeric {
  hideUnit?: boolean;
  /** texts of this field, override the defaults from setNumericTextFieldDefaults */
  messages?: Partial<NumericTextFieldMessages>;
}

const props = withDefaults(defineProps<Props>(), {
  minExpo: -3,
  maxExpo: 5,
  hover: true,
  hideUnit: false,
  decimalSeparator: undefined,
  groupDigits: undefined,
  groupSymbol: undefined,
});

const separator = computed(() => resolveDecimalSeparator(props.decimalSeparator));
// the rules read the display text, which can be grouped with '.' or ','
const groupSymbol = computed(() => resolveGroupSymbol(props.groupSymbol, separator.value));
const messages = computed(() => ({ ...numericTextFieldDefaults.messages, ...props.messages }));
// a limit in a validation message, with the decimal separator of the field
const formatLimit = (value: number) => toDisplayText(String(value).replace('e+', 'e'), separator.value);

const { convert, getSIUnit, round } = useUnitConverter();

const numerictextfield = ref();

const currentUnitSettings = computed(
  () => settings.value.currentUnit ?? settings.value.units[0],
);
const currentUnit = computed(() => currentUnitSettings.value.unit);
// precision of the unit, else the precision prop of the field (was ignored before 4.3.1)
const currentPrecision = computed(() => currentUnitSettings.value.precision ?? props.precision);

const changeUnit = (unit: UnitSettings<QuantityType>) => {
  // a new settings object, the bound one is never mutated (the presets are shared objects): with v-model:settings
  // the parent receives it, with a one-way :settings binding the field keeps it until the parent passes new settings
  settings.value = { ...settings.value, currentUnit: unit };
};

const validate = () => {
  return numerictextfield.value?.validate();
};

const attrs = useAttrs();
const slots = useSlots();

const showUnitMenu = computed(() => settings.value.units.length > 1 && !props.hideUnit);
// the component renders its own append slot with the unit menu, the consumer's append content goes into it
const passthroughSlots = computed(() => {
  if (!showUnitMenu.value) return slots;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { append, ...rest } = slots;
  return rest;
});

const siUnit = computed(() => getSIUnit(settings.value.type));
const baseUnit = computed(
  (): Unit<QuantityType> =>
    settings.value.baseUnit ? settings.value.baseUnit : siUnit.value,
);

// limits converted into the current unit, rounded to 15 significant digits: without rounding, a minimum of
// 300.1 K comes out as 26.950000000000045 °C, rejects an input of 26.95 °C and shows the noise in the message
const convertLimit = (limit: number) =>
  round(
    convert<QuantityType>(
      limit,
      settings.value.type,
      baseUnit.value,
      currentUnit.value,
    ),
  );

const minRule = (v: string) => {
  if (settings.value.min == undefined) return true;
  const float = parseNumberText(v, groupSymbol.value);
  const minConverted = convertLimit(settings.value.min);
  return (
    float >= minConverted ||
    messages.value.min(formatLimit(minConverted), currentUnitSettings.value.unit)
  );
};

const maxRule = (v: string) => {
  if (settings.value.max == undefined) return true;
  const float = parseNumberText(v, groupSymbol.value);
  const maxConverted = convertLimit(settings.value.max);
  return (
    float <= maxConverted ||
    messages.value.max(formatLimit(maxConverted), currentUnitSettings.value.unit)
  );
};

const rules = computed(() => {
  const rules = [];
  if (Array.isArray(attrs.rules)) rules.push(...attrs.rules);
  rules.push(minRule);
  rules.push(maxRule);
  return rules;
});

// the number typed in the current unit and the model value it gave: while model and unit are unchanged, the field
// shows the typed number again instead of converting the model back (that could differ in the last digits,
// e.g. -100 °F -> °C -> -99.9999999999994 °F)
let typed: { display: number; model: number; unit: string } | null = null;

const input = computed<number | null>({
  get() {
    if (model.value == null || isNaN(model.value)) return null;
    if (typed && typed.model === model.value && typed.unit === currentUnit.value) return typed.display;
    return convert(
      model.value,
      settings.value.type,
      baseUnit.value,
      currentUnit.value,
    );
  },
  set(newValue: number | null) {
    if (newValue == null) {
      typed = null;
      model.value = null; // empty field
      return;
    }
    const modelValue = convert(
      newValue,
      settings.value.type,
      currentUnit.value,
      baseUnit.value,
    );
    typed = { display: newValue, model: modelValue, unit: currentUnit.value };
    model.value = modelValue;
  },
});

// watch the model ref, not settings.value: the latter is only the object bound at setup, a replaced settings
// object (new unit, new min/max) would not be validated again. Validate after the field shows the new value.
watch(
  settings,
  () => {
    nextTick(validate);
  },
  { deep: true },
);

const attrsFiltered = computed(() => {
  const { rules, ...filtered } = attrs; // remove rules from attrs
  return filtered;
});

const rootElement = (): HTMLElement | undefined => numerictextfield.value?.$el as HTMLElement | undefined;
const inputElement = (): HTMLInputElement | null => rootElement()?.querySelector('input') ?? null;

const menuOpen = ref(false);
const menuZIndex = ref(9999);
const unitList = ref<VList>();
let openedByKeyboard = false;

// z-index of the dialog this field is in (not any dialog on the page), taken when the menu opens: the dialog's
// stack z-index can change while the field lives
const updateMenuZIndex = () => {
  const dialog = rootElement()?.closest<HTMLElement>('[role="dialog"]');
  if (dialog == null) {
    menuZIndex.value = 9999; // fallback
    return;
  }
  const dialogZ = parseInt(getComputedStyle(dialog).zIndex) || 200;
  menuZIndex.value = dialogZ + 1000; // menu always 1000 higher than the dialog
};

watch(menuOpen, (open) => {
  if (open) {
    updateMenuZIndex();
    return;
  }
  if (openedByKeyboard) {
    // back to the input after a choice or Escape, not to the activator icon
    openedByKeyboard = false;
    nextTick(() => inputElement()?.focus());
  }
});

// Alt+ArrowDown in the input opens the unit menu and focuses the current unit (the icon is no tab stop)
const onKeydown = (event: KeyboardEvent) => {
  if (!showUnitMenu.value || !event.altKey || event.key != 'ArrowDown') return;
  event.preventDefault();
  openedByKeyboard = true;
  menuOpen.value = true;
  const index = Math.max(
    0,
    settings.value.units.findIndex((item) => item.unit == currentUnit.value),
  );
  // the menu content renders after the overlay activated
  setTimeout(() => {
    const items = (unitList.value?.$el as HTMLElement | undefined)?.querySelectorAll<HTMLElement>('.v-list-item');
    items?.[index]?.focus();
  });
};

// language switch (texts, decimal separator): a field that shows an error shows it again in the new language
watch([messages, separator], () => {
  if (numerictextfield.value?.isValid === false) nextTick(validate);
});

defineExpose({ numerictextfield });
</script>

<template>
  <v-numeric-text-field
    ref="numerictextfield"
    v-model="input"
    :hover="props.hover"
    :integer="props.integer"
    :label="settings.label"
    :max-expo="props.maxExpo"
    :min-expo="props.minExpo"
    :decimal-separator="props.decimalSeparator"
    :group-digits="props.groupDigits"
    :group-symbol="props.groupSymbol"
    :precision="currentPrecision"
    :rules="rules"
    :suffix="props.hideUnit ? undefined : currentUnit"
    v-bind="attrsFiltered"
    @keydown="onKeydown"
  >
    <!-- have to skip ts checks -->
    <!-- @vue-ignore -->
    <template v-for="(slot, name) in passthroughSlots" #[name]="slot">
      <slot :name="name" v-bind="slot"></slot>
    </template>
    <template v-if="showUnitMenu" #append="slotProps">
      <slot name="append" v-bind="slotProps ?? {}"></slot>
      <v-menu
        v-model="menuOpen"
        close-on-content-click
        location="bottom"
        transition="slide-y-transition"
        :z-index="menuZIndex"
      >
        <template #activator="{ props }">
          <v-icon
            v-bind="props"
            :aria-label="messages.changeUnit"
            class="switch-unit-button"
            role="button"
            style="pointer-events: auto"
            :tabindex="-1"
          >
            mdi-menu-down
          </v-icon>
        </template>
        <v-list ref="unitList">
          <v-list-item
            v-for="(item, index) in settings.units"
            :key="index"
            :active="item.unit == currentUnit"
            @click="changeUnit(item)"
          >
            <v-list-item-title>{{ item.unit }}</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>
    </template>
  </v-numeric-text-field>
</template>

<!-- no <style>: the library build puts styles into a CSS file that consumers never import, so the rule above is inline -->
