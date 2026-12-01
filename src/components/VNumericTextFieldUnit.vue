<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useAttrs, watch } from 'vue';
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
const currentPrecision = computed(() => currentUnitSettings.value.precision);

const changeUnit = (unit: UnitSettings<QuantityType>) => {
  // mutates the bound settings object on purpose: consumers (P146) read currentUnit from their own object after a
  // unit switch, also with a one-way :settings binding. Bind a copy of a preset, not the shared preset itself.
  settings.value.currentUnit = unit;
};

const validate = () => {
  return numerictextfield.value?.validate();
};

const lockUnit = ref<boolean>(false);

const attrs = useAttrs();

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

const dialogElement = ref<HTMLElement | null>(null);

onMounted(() => {
  // Find parent dialog element
  const parent = document.querySelector('[role="dialog"]');
  if (parent) {
    dialogElement.value = parent as HTMLElement;
  }
});

const menuZIndex = computed(() => {
  if (dialogElement.value) {
    const dialogZ =
      parseInt(getComputedStyle(dialogElement.value).zIndex) || 200;
    return dialogZ + 1000; // Menu always 1000 higher than dialog
  }
  return 9999; // fallback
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
    :precision="currentPrecision"
    :rules="rules"
    :suffix="props.hideUnit ? undefined : currentUnit"
    v-bind="attrsFiltered"
  >
    <!-- have to skip ts checks -->
    <!-- @vue-skip -->
    <template v-for="(slot, name) in $slots" #[name]="slot">
      <slot :name="name" v-bind="slot"></slot>
    </template>
    <template v-if="settings.units.length > 1 && !props.hideUnit" #append>
      <v-menu
        close-on-content-click
        location="bottom"
        transition="slide-y-transition"
        :z-index="menuZIndex"
      >
        <template #activator="{ props }">
          <v-icon
            v-bind="props"
            class="switch-unit-button"
            :disabled="lockUnit"
            :tabindex="-1"
          >
            mdi-menu-down
          </v-icon>
        </template>
        <v-list>
          <v-list-item
            v-for="(item, index) in settings.units"
            :key="index"
            @click="changeUnit(item)"
          >
            <v-list-item-title>{{ item.unit }}</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>
    </template>
  </v-numeric-text-field>
</template>

<style scoped>
.switch-unit-button {
  pointer-events: auto;
}
</style>
