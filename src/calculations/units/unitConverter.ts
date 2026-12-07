export type UnitDimension = 'mass' | 'volume' | 'count';

export interface UnitDefinition {
  unit: string;
  dimension: UnitDimension;
  toBaseFactor: number; // grams for mass, ml for volume, 1 for count
  label: string;
}

const UNIT_REGISTRY: Record<string, UnitDefinition> = {
  g: { unit: 'g', dimension: 'mass', toBaseFactor: 1, label: 'grams (g)' },
  gram: { unit: 'g', dimension: 'mass', toBaseFactor: 1, label: 'grams (g)' },
  grams: { unit: 'g', dimension: 'mass', toBaseFactor: 1, label: 'grams (g)' },
  mg: { unit: 'mg', dimension: 'mass', toBaseFactor: 0.001, label: 'milligrams (mg)' },
  kg: { unit: 'kg', dimension: 'mass', toBaseFactor: 1000, label: 'kilograms (kg)' },
  oz: { unit: 'oz', dimension: 'mass', toBaseFactor: 28.349523125, label: 'ounces (oz)' },
  lb: { unit: 'lb', dimension: 'mass', toBaseFactor: 453.59237, label: 'pounds (lb)' },
  lbs: { unit: 'lb', dimension: 'mass', toBaseFactor: 453.59237, label: 'pounds (lb)' },
  ml: { unit: 'ml', dimension: 'volume', toBaseFactor: 1, label: 'milliliters (ml)' },
  l: { unit: 'L', dimension: 'volume', toBaseFactor: 1000, label: 'liters (L)' },
  liter: { unit: 'L', dimension: 'volume', toBaseFactor: 1000, label: 'liters (L)' },
  tsp: { unit: 'tsp', dimension: 'volume', toBaseFactor: 4.92892, label: 'teaspoon (tsp)' },
  tbsp: { unit: 'tbsp', dimension: 'volume', toBaseFactor: 14.7868, label: 'tablespoon (tbsp)' },
  cup: { unit: 'cup', dimension: 'volume', toBaseFactor: 240, label: 'cup (240 ml)' },
  cups: { unit: 'cup', dimension: 'volume', toBaseFactor: 240, label: 'cup (240 ml)' },
  fl_oz: { unit: 'fl oz', dimension: 'volume', toBaseFactor: 29.5735, label: 'fluid oz' },
  serving: { unit: 'serving', dimension: 'count', toBaseFactor: 1, label: 'serving' },
  piece: { unit: 'piece', dimension: 'count', toBaseFactor: 1, label: 'piece' },
  slice: { unit: 'slice', dimension: 'count', toBaseFactor: 1, label: 'slice' },
  bowl: { unit: 'bowl', dimension: 'count', toBaseFactor: 1, label: 'bowl' },
  plate: { unit: 'plate', dimension: 'count', toBaseFactor: 1, label: 'plate' },
};

export function normalizeUnitKey(unit: string): string {
  return unit.trim().toLowerCase().replace(/\s+/g, '_');
}

export function getUnitDefinition(unit: string): UnitDefinition | undefined {
  return UNIT_REGISTRY[normalizeUnitKey(unit)];
}

export interface UnitConversionResult {
  ok: boolean;
  value?: number;
  reason?: string;
}

/**
 * Converts between units safely.
 * Refuses cross-dimension mass <-> volume conversion unless an explicit food density (g/ml) is supplied.
 */
export function convertUnit(
  amount: number,
  fromUnit: string,
  toUnit: string,
  densityGPerMl?: number
): UnitConversionResult {
  if (!Number.isFinite(amount) || amount < 0) {
    return { ok: false, reason: 'Amount must be a non-negative finite number.' };
  }

  const fromKey = normalizeUnitKey(fromUnit);
  const toKey = normalizeUnitKey(toUnit);
  if (fromKey === toKey) {
    return { ok: true, value: amount };
  }

  const fromDef = UNIT_REGISTRY[fromKey];
  const toDef = UNIT_REGISTRY[toKey];

  if (!fromDef || !toDef) {
    return {
      ok: false,
      reason: `Unsupported unit conversion between "${fromUnit}" and "${toUnit}".`,
    };
  }

  if (fromDef.dimension === toDef.dimension) {
    if (fromDef.dimension === 'count' && fromDef.unit !== toDef.unit) {
      return {
        ok: false,
        reason: `Cannot convert distinct count units ("${fromUnit}" to "${toUnit}") without serving weight.`,
      };
    }
    const baseValue = amount * fromDef.toBaseFactor;
    return { ok: true, value: baseValue / toDef.toBaseFactor };
  }

  // Mass <-> Volume only allowed when explicit food density is provided
  if (
    ((fromDef.dimension === 'mass' && toDef.dimension === 'volume') ||
      (fromDef.dimension === 'volume' && toDef.dimension === 'mass')) &&
    densityGPerMl &&
    densityGPerMl > 0
  ) {
    if (fromDef.dimension === 'volume') {
      const ml = amount * fromDef.toBaseFactor;
      const grams = ml * densityGPerMl;
      return { ok: true, value: grams / toDef.toBaseFactor };
    } else {
      const grams = amount * fromDef.toBaseFactor;
      const ml = grams / densityGPerMl;
      return { ok: true, value: ml / toDef.toBaseFactor };
    }
  }

  return {
    ok: false,
    reason: `Cannot convert ${fromDef.dimension} ("${fromUnit}") to ${toDef.dimension} ("${toUnit}") without food-specific density.`,
  };
}

export function formatWeightDisplay(weightKg: number, system: 'metric' | 'imperial'): string {
  if (system === 'imperial') {
    const lbs = weightKg * 2.2046226218;
    return `${roundDisplay(lbs, 1)} lb`;
  }
  return `${roundDisplay(weightKg, 1)} kg`;
}

export function formatVolumeDisplay(ml: number, system: 'metric' | 'imperial'): string {
  if (system === 'imperial') {
    const flOz = ml / 29.5735;
    return `${roundDisplay(flOz, 1)} fl oz`;
  }
  if (ml >= 1000) {
    return `${roundDisplay(ml / 1000, 2)} L`;
  }
  return `${Math.round(ml)} ml`;
}

export function roundInternal(value: number, decimals = 4): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function roundDisplay(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const factor = Math.pow(10, decimals);
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return decimals === 0 ? Math.round(rounded).toString() : rounded.toFixed(decimals).replace(/\.0$/, '');
}
