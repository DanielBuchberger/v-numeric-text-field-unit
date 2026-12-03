# v-numeric-text-field-unit

Vue 3 component for numeric text fields with unit conversion.

## Installation

```bash
npm install @enrag/v-numeric-text-field-unit
```

## Upgrading from 4.x to 5.0.0

1. **Unit switch: the bound settings object is no longer mutated.** The field emits a new settings object
   (`update:settings`). Where the parent reads `settings.currentUnit` (to show the unit elsewhere, to switch a
   block, to convert), bind it two-way: `v-model:settings="settings"` instead of `:settings="settings"`. With a
   one-way binding the field still switches, the parent's object keeps its unit. Components that pass settings on
   need `v-model:settings` down the whole chain (a `computed` in between needs a setter).
2. **An empty field gives `null` instead of `NaN`** (both components; the model type of `VNumericTextFieldUnit` is
   `number | null`). Check code that tests `isNaN(value)`: `isNaN(null)` is `false`, and `null` counts as 0 in
   arithmetic. Saved values do not change, `JSON.stringify(NaN)` has always been `null`.
3. **Standard volumes are their own quantities.** `volumeflow` has only m³ units, `molarVolume` only m³/mol and
   m³/kmol. Use `standardVolumeflow` (Nm³/h, Nm³/s) and `standardMolarVolume` (Nm³/mol, Nm³/kmol); also in
   `convert(value, 'standardVolumeflow', 'Nm³/s', …)`. The SI units are the same as before (Nm³/s, Nm³/mol),
   stored values stay valid. `settingsNormVolumeFlow` is now the same as `settingsStandardVolumeFlow`.

## Usage

### Basic Example with Temperature Units

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { VNumericTextFieldUnit, settingsTemperature } from '@enrag/v-numeric-text-field-unit'

const temperature = ref(273.15 + 20)
const temperatureSettings = ref(settingsTemperature) // a unit switch emits a new object, the preset stays unchanged
</script>

<template>
  <div>
    <VNumericTextFieldUnit 
      v-model="temperature"
      v-model:settings="temperatureSettings"
      label="Temperature"
    />
    <p>Current value: {{ temperature }} {{ temperatureSettings.currentUnit?.unit }}</p>
  </div>
</template>
```

### Custom Settings with Min/Max Values

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { VNumericTextFieldUnit } from '@enrag/v-numeric-text-field-unit'
import type { NumericTextFieldUnitSettings } from '@enrag/v-numeric-text-field-unit'

const processingTemp = ref(85)
const customSettings = ref<NumericTextFieldUnitSettings<'temperature'>>({
  type: 'temperature',
  label: 'Processing Temperature',
  min: 0,
  max: 150,
  baseUnit: '°C',
  units: [
    { unit: '°C', precision: 2 },
    { unit: '°F', precision: 2 },
    { unit: 'K', precision: 2 }
  ]
})
</script>

<template>
  <div>
    <h2>Custom Temperature Range</h2>
    <VNumericTextFieldUnit 
      v-model="processingTemp"
      v-model:settings="customSettings"
    />
    <p>Value: {{ processingTemp }} {{ customSettings.currentUnit?.unit }}</p>
    <p class="info">Range: {{ customSettings.min }}–{{ customSettings.max }}</p>
  </div>
</template>

<style scoped>
.info {
  font-size: 0.9em;
  color: #666;
}
</style>
```

### Available Preset Settings

The package includes pre-configured settings for common units:

```typescript
import {
  settingsLength,
  settingsMassFlow,
  settingsVolumeFlow,
  settingsPressure,
  settingsTemperature,
  settingsDensity,
  settingsStandardVolumeFlow
} from '@enrag/v-numeric-text-field-unit'
```

`settingsNormVolumeFlow` is a deprecated alias of `settingsStandardVolumeFlow` (quantity `standardVolumeflow`).

Switching the unit in the field emits a new settings object, the bound object is never mutated, so presets can be
bound directly. To read the chosen unit in the parent, bind `v-model:settings`.

### Using VNumericTextField (Without Units)

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { VNumericTextField } from '@enrag/v-numeric-text-field-unit'

const value = ref(0)
</script>

<template>
  <VNumericTextField v-model="value" label="Enter a number" />
</template>
```

## Input

- Only text that is a number or can still become one is accepted while typing (`-`, `1.`, `1e-` are fine,
  `1.2.3` or letters are not). A typed `.` or `,` becomes the decimal separator of the field.
- Pasted text is normalised: spaces and apostrophes as thousands separators are removed, with `.` and `,` the
  last one is the decimal separator (`1.234,5` and `1,234.5` become 1234.5), a separator occurring more than once is
  a thousands separator. A single separator: the decimal separator of the field is decimal, the other one is a
  thousands separator if exactly three digits follow (`1,234` is 1234 in a `.` field, `1,5` is 1.5).
- `group-digits` (or `groupDigits` in `setNumericTextFieldDefaults`, off by default) groups the digits of the
  unfocused display in threes: `1 234 567,89`. The symbol is `group-symbol` (or `groupSymbol` in
  `setNumericTextFieldDefaults`, e.g. `.` for `1.234.567,89`, `,` for `1,234,567.89`, `'`), never the decimal
  separator of the field; without one (or when it equals the decimal separator) a narrow no-break space or the
  space / apostrophe of `locale` (de-CH: `1'234'567.89`). The focused field is edited without grouping. Values
  beyond `maxExpo` (default 5) are shown in scientific notation, raise it to group large values.
- The model is updated when the field loses the focus or on <kbd>Enter</kbd>. <kbd>Escape</kbd> discards the edit.
- Outside the exponent range `minExpo`…`maxExpo` (default -3…5) values are shown in scientific notation (`1.5e-6`).
  The focused field shows the full value, the unfocused one the value rounded to `precision`.
- `integer` accepts neither a decimal point nor a negative exponent.
- <kbd>Alt</kbd>+<kbd>↓</kbd> in `VNumericTextFieldUnit` opens the unit menu.

### Languages: decimal separator and texts

Display and input use `.` (default) or `,` as decimal separator; the model is always a number. The defaults apply
to all fields and are reactive, so a language switch updates every field at once (a field that shows a validation
error shows it again in the new language):

```typescript
import { setNumericTextFieldDefaults } from '@enrag/v-numeric-text-field-unit'

// on every language switch, e.g. with vue-i18n
setNumericTextFieldDefaults({
  locale: 'de-AT', // decimal separator from Intl.NumberFormat: ','
  messages: {
    min: (limit, unit) => `Eingabe unter dem Minimum von ${limit} ${unit}`,
    max: (limit, unit) => `Eingabe über dem Maximum von ${limit} ${unit}`,
    changeUnit: 'Einheit wechseln (Alt+Pfeil nach unten)',
  },
})
```

- Decimal separator of a field: prop `decimal-separator`, else `decimalSeparator` of the defaults, else the one of
  `locale`, else `.`.
- `messages` are merged: texts that are not set keep their (English) default. The limit comes formatted with the
  decimal separator of the field. `VNumericTextFieldUnit` also takes `messages` as prop for a single field.

```vue
<VNumericTextFieldUnit v-model="value" :settings="settings" decimal-separator="," />
```

Own validation `rules` get the text of the field; read it with `parseNumberText`, which accepts both separators and digit grouping (with `.` or `,` as group symbol pass the symbol of the field as second argument; by default the one of `setNumericTextFieldDefaults` is used):

```typescript
import { parseNumberText } from '@enrag/v-numeric-text-field-unit'

const positive = (text: string) => parseNumberText(text) > 0 || 'Must be positive'
```

## Quantities and Units

Every quantity is a table of factors to its SI unit, available as `QUANTITIES`. The `type` of the settings selects
the quantity, `baseUnit` (default: the SI unit) is the unit of the model value.

| Quantity (`type`) | SI unit | Units |
|---|---|---|
| area | `m²` | `m²`, `dm²`, `cm²`, `mm²`, `km²` |
| areaSpecificMassflow | `kg/(m²*s)` | `kg/(m²*s)`, `kg/(m²*h)`, `t/(m²*h)`, `t/(m²*d)` |
| density | `kg/m³` | `kg/m³`, `g/m³`, `g/cm³`, `t/m³`, `kg/dm³`, `kg/l` |
| dynamicViscosity | `Pas` | `Pas`, `mPas`, `µPas` |
| energy | `J` | `J`, `kJ`, `MJ`, `GJ`, `Wh`, `kWh`, `MWh`, `kcal` |
| energyFlow | `W` | `W`, `kW`, `MW`, `J/s`, `MJ/h`, `MJ/min` |
| force | `N` | `N`, `daN`, `kN` |
| heatFlux | `W/m²` | `W/m²`, `kW/m²`, `MW/m²` |
| heatTransferCoefficient | `W/(m²*K)` | `W/(m²*K)`, `kW/(m²*K)`, `MW/(m²*K)`, `W/m²K`, `kW/m²K` |
| kinematicViscosity | `m²/s` | `m²/s` |
| length | `m` | `km`, `m`, `dm`, `cm`, `mm`, `µm`, `Å` |
| mass | `kg` | `kg`, `g`, `mg`, `t` |
| massflow | `kg/s` | `kg/s`, `kg/h`, `t/h`, `kg/min`, `t/d` |
| molarEnergy | `J/mol` | `J/mol`, `J/kmol`, `kJ/mol`, `kJ/kmol`, `MJ/mol`, `MJ/kmol` |
| molarEntropy | `J/molK` | `J/molK`, `J/kmolK`, `kJ/molK`, `kJ/kmolK` |
| molarFlow | `mol/s` | `mol/s`, `kmol/s`, `mol/h`, `kmol/h` |
| molarMass | `kg/mol` | `kg/mol`, `g/mol`, `kg/kmol` |
| molarVolume | `m³/mol` | `m³/mol`, `m³/kmol` |
| pressure | `Pa` | `Pa`, `kPa`, `MPa`, `bar`, `mbar`, `atm`, `hPa`, `mmWS`, `mmH₂O` |
| ratio | `''` | `''`, `%`, `‰`, `ppm`, `h/a`, `%vol`, `%mol`, `%mass` |
| rotationalSpeed | `Hz` | `Hz`, `rpm`, `1/s`, `1/min` |
| specificEnergy | `J/kg` | `J/kg`, `kJ/kg`, `MJ/kg`, `kWh/kg`, `MWh/kg`, `kcal/kg`, `MJ/t`, `GJ/t`, `kWh/t` |
| specificEntropy | `J/kgK` | `J/kgK`, `kJ/kgK`, `MJ/kgK` |
| specificStandardVolume | `Nm³/kg` | `Nm³/kg`, `Nm³/t` |
| specificSurface | `m²/kg` | `m²/kg`, `cm²/g`, `m²/g` |
| standardDensity | `kg/Nm³` | `kg/Nm³`, `g/Nm³`, `g/Ncm³`, `mg/Nm³` |
| standardMolarVolume | `Nm³/mol` | `Nm³/mol`, `Nm³/kmol` |
| standardVolumeflow | `Nm³/s` | `Nm³/h`, `Nm³/s` |
| swellIndex | `m³/kg` | `m³/kg`, `ml/2g` |
| temperature | `K` | `°C`, `K`, `°F` |
| temperatureDifference | `K` | `K`, `°C`, `°F` |
| thermalConductivity | `W/(m*K)` | `W/(m*K)`, `kW/(m*K)`, `MW/(m*K)`, `GW/(m*K)`, `W/mK`, `kW/mK`, `MW/mK`, `GW/mK` |
| time | `s` | `ms`, `s`, `min`, `h`, `d` |
| unitless | `''` | `''` |
| velocity | `m/s` | `m/s`, `m/min`, `km/h` |
| volume | `m³` | `m³`, `dm³`, `l`, `cm³`, `ml` |
| volumeflow | `m³/s` | `m³/h`, `m³/s` |
| volumetricEnergy | `J/Nm³` | `J/Nm³`, `kJ/Nm³`, `MJ/Nm³`, `kWh/Nm³`, `MWh/Nm³`, `kcal/Nm³` |

The calorie is the thermochemical one (1 kcal = 4.184 kJ). `temperatureDifference` converts without the zero point
offset (a difference of 10 °C is 10 K). Standard volumes (Nm³) are the quantities `standardVolumeflow` and
`standardMolarVolume`, the operating volumes `volumeflow` and `molarVolume` have only m³ units.

### Converter API

```typescript
import { useUnitConverter } from '@enrag/v-numeric-text-field-unit'

const { convert, getUnits, getSIUnit } = useUnitConverter()

convert(1, 'pressure', 'bar', 'kPa') // 100
convert(68, 'temperature', '°F', '°C') // 20
getUnits('massflow') // ['kg/s', 'kg/h', 't/h', 'kg/min', 't/d']
getSIUnit('energyFlow') // 'W'
```

Conversions keep the full floating point precision; fractional factors (t/h, °F) are applied as numerator and
denominator, so a conversion and its way back give the typed value exactly at 15 digits. A zero point shift
(temperatures) is rounded to the precision of its operands: 300.1 K is 26.95 °C, not 26.950000000000045 °C.

The field shows a typed value again as typed, and the full (focused) display of converted values has 12 significant
digits, so no float noise like 6.85000000000002 appears.

## Features

- 📊 Numeric input with validation, paste normalisation and scientific notation
- 🔄 Automatic unit conversion
- 📏 38 quantities, from temperature and pressure to grate load and Blaine fineness
- ✨ Full TypeScript support
- 🎨 Vuetify 4 integration

## License

MIT
