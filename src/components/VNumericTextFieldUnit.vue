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

defineOptions({
  inheritAttrs: false,
});

const model = defineModel<number>({ default: 0 });
const settings = defineModel<NumericTextFieldUnitSettings<QuantityType>>(
  'settings',
  { required: true },
);

export interface Props extends PropsNumeric {
  hideUnit?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  minExpo: -3,
  maxExpo: 5,
  hover: true,
  hideUnit: false,
});

const { convert, getSIUnit, round } = useUnitConverter();

const numerictextfield = ref();

const currentUnitSettings = computed(
  () => settings.value.currentUnit ?? settings.value.units[0],
);
const currentUnit = computed(() => currentUnitSettings.value.unit);
// precision of the unit, else the precision prop of the field (was ignored before 4.3.1)
const currentPrecision = computed(() => currentUnitSettings.value.precision ?? props.precision);

const changeUnit = (unit: UnitSettings<QuantityType>) => {
  // mutates the bound settings object on purpose: consumers (P146) read currentUnit from their own object after a
  // unit switch, also with a one-way :settings binding. Bind a copy of a preset, not the shared preset itself.
  settings.value.currentUnit = unit;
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
  const float = parseFloat(v);
  const minConverted = convertLimit(settings.value.min);
  return (
    float >= minConverted ||
    `Input below minimum value of ${minConverted} ${currentUnitSettings.value.unit}`
  );
};

const maxRule = (v: string) => {
  if (settings.value.max == undefined) return true;
  const float = parseFloat(v);
  const maxConverted = convertLimit(settings.value.max);
  return (
    float <= maxConverted ||
    `Input above maximum value of ${maxConverted} ${currentUnitSettings.value.unit}`
  );
};

const rules = computed(() => {
  const rules = [];
  if (Array.isArray(attrs.rules)) rules.push(...attrs.rules);
  rules.push(minRule);
  rules.push(maxRule);
  return rules;
});

const input = computed({
  get() {
    if (isNaN(model.value) || model.value == null) return NaN;
    return convert(
      model.value,
      settings.value.type,
      baseUnit.value,
      currentUnit.value,
    );
  },
  set(newValue: number) {
    model.value = convert(
      newValue,
      settings.value.type,
      currentUnit.value,
      baseUnit.value,
    );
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
            aria-label="Change unit (Alt+ArrowDown)"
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
