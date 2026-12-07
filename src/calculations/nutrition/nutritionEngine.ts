import {
  ActivityLevel,
  DiaryEntry,
  FoodRecord,
  GroceryItem,
  HydrationEntry,
  MealCategory,
  NutrientAggregate,
  NutrientCompleteness,
  NutrientKey,
  NutrientProfile,
  NutritionTargets,
  Recipe,
  RecipeIngredient,
  UserProfile,
  WeightEntry,
} from '../../types/nutrition';
import { convertUnit, normalizeUnitKey, roundInternal } from '../units/unitConverter';

export const ALL_NUTRIENT_KEYS: NutrientKey[] = [
  'calories',
  'proteinG',
  'carbsG',
  'fatG',
  'fiberG',
  'sugarG',
  'addedSugarG',
  'saturatedFatG',
  'transFatG',
  'sodiumMg',
  'potassiumMg',
  'calciumMg',
  'ironMg',
  'vitaminAMcg',
  'vitaminCMg',
  'vitaminDMcg',
  'vitaminB12Mcg',
];

/**
 * Scales a NutrientProfile by a positive multiplier.
 * Strictly preserves null/undefined so missing nutritional fields NEVER become 0.
 */
export function scaleNutrientProfile(
  profile: NutrientProfile,
  multiplier: number
): NutrientProfile {
  if (!Number.isFinite(multiplier) || multiplier < 0) {
    throw new Error('Serving multiplier must be a non-negative finite number.');
  }
  const result: NutrientProfile = {};
  for (const key of ALL_NUTRIENT_KEYS) {
    const val = profile[key];
    if (val === null || val === undefined) {
      if (key in profile) result[key] = null;
      continue;
    }
    result[key] = roundInternal(val * multiplier, 4);
  }
  return result;
}

/**
 * Sums multiple NutrientProfiles while tracking completeness per nutrient.
 * If NO item has a given nutrient, the summed value remains undefined (never fabricated 0).
 */
export function sumNutrientProfiles(profiles: NutrientProfile[]): NutrientAggregate {
  const totals: NutrientProfile = {};
  const completeness: Partial<Record<NutrientKey, NutrientCompleteness>> = {};

  if (profiles.length === 0) {
    return { totals, completeness };
  }

  for (const key of ALL_NUTRIENT_KEYS) {
    let sum = 0;
    let presentCount = 0;

    for (const p of profiles) {
      const val = p[key];
      if (val !== null && val !== undefined && Number.isFinite(val)) {
        sum += val;
        presentCount += 1;
      }
    }

    completeness[key] = {
      presentCount,
      totalCount: profiles.length,
      hasMissingData: presentCount < profiles.length,
    };

    if (presentCount > 0) {
      totals[key] = roundInternal(sum, 4);
    } else {
      totals[key] = null;
    }
  }

  return { totals, completeness };
}

/**
 * Computes scaled nutrition for a food item given a target serving size, unit, and quantity.
 */
export function computeFoodNutritionForServing(
  food: FoodRecord,
  servingSize: number,
  servingUnit: string,
  quantity: number
): { nutrients: NutrientProfile; multiplier: number; conversionUsed: boolean } {
  const safeQty = Math.max(0, quantity);
  if (normalizeUnitKey(servingUnit) === normalizeUnitKey(food.servingUnit)) {
    const ratio = food.servingSize > 0 ? servingSize / food.servingSize : 1;
    const multiplier = ratio * safeQty;
    return {
      nutrients: scaleNutrientProfile(food.nutrientsPerServing, multiplier),
      multiplier,
      conversionUsed: false,
    };
  }

  // Check named alternative servings on the food record
  const alt = food.alternativeServings?.find(
    (s) => normalizeUnitKey(s.unit) === normalizeUnitKey(servingUnit) || s.label === servingUnit
  );
  if (alt && alt.gramWeight && food.servingGramWeight && food.servingGramWeight > 0) {
    const baseRatio = (alt.gramWeight * (servingSize / (alt.amount || 1))) / food.servingGramWeight;
    const multiplier = baseRatio * safeQty;
    return {
      nutrients: scaleNutrientProfile(food.nutrientsPerServing, multiplier),
      multiplier,
      conversionUsed: true,
    };
  }

  // Attempt dimensional unit conversion
  const converted = convertUnit(servingSize, servingUnit, food.servingUnit, food.densityGPerMl);
  if (converted.ok && converted.value !== undefined && food.servingSize > 0) {
    const multiplier = (converted.value / food.servingSize) * safeQty;
    return {
      nutrients: scaleNutrientProfile(food.nutrientsPerServing, multiplier),
      multiplier,
      conversionUsed: true,
    };
  }

  // Fallback when converting via gram weight
  if (food.servingGramWeight && food.servingGramWeight > 0) {
    const toGrams = convertUnit(servingSize, servingUnit, 'g', food.densityGPerMl);
    if (toGrams.ok && toGrams.value !== undefined) {
      const multiplier = (toGrams.value / food.servingGramWeight) * safeQty;
      return {
        nutrients: scaleNutrientProfile(food.nutrientsPerServing, multiplier),
        multiplier,
        conversionUsed: true,
      };
    }
  }

  // Direct fallback ratio when units are incompatible
  const multiplier = safeQty;
  return {
    nutrients: scaleNutrientProfile(food.nutrientsPerServing, multiplier),
    multiplier,
    conversionUsed: false,
  };
}

export function recalculateDiaryEntry(entry: DiaryEntry, newQuantity: number): DiaryEntry {
  const safeQty = Math.max(0.05, newQuantity);
  return {
    ...entry,
    quantity: roundInternal(safeQty, 3),
    nutrients: scaleNutrientProfile(entry.baseNutrientsPerServing, safeQty),
    updatedAt: new Date().toISOString(),
  };
}

export function calculateDailyTotals(entries: DiaryEntry[]): NutrientAggregate {
  return sumNutrientProfiles(entries.map((e) => e.nutrients));
}

export function calculateMealTotals(
  entries: DiaryEntry[]
): Record<MealCategory, NutrientAggregate> {
  const grouped: Record<string, NutrientProfile[]> = {};
  for (const e of entries) {
    if (!grouped[e.mealCategory]) grouped[e.mealCategory] = [];
    grouped[e.mealCategory].push(e.nutrients);
  }
  const output: Record<string, NutrientAggregate> = {};
  for (const [cat, profiles] of Object.entries(grouped)) {
    output[cat] = sumNutrientProfiles(profiles);
  }
  return output;
}

export interface RecipeNutritionSummary {
  totalNutrients: NutrientProfile;
  perServingNutrients: NutrientProfile;
  completeness: Partial<Record<NutrientKey, NutrientCompleteness>>;
  availableIngredientCount: number;
  missingIngredientCount: number;
  missingIngredients: string[];
  isEstimate: boolean;
}

export function calculateIngredientNutrients(
  ingredient: RecipeIngredient,
  food?: FoodRecord
): { profile: NutrientProfile; available: boolean } {
  if (ingredient.nutrientsForQuantity && ingredient.nutritionAvailable) {
    return { profile: ingredient.nutrientsForQuantity, available: true };
  }
  if (!food) {
    return { profile: {}, available: false };
  }
  const computed = computeFoodNutritionForServing(
    food,
    ingredient.quantity,
    ingredient.unit,
    1
  );
  return { profile: computed.nutrients, available: true };
}

export function calculateRecipeNutrition(
  recipe: Recipe,
  foodMap: Map<string, FoodRecord>,
  overrideServings?: number
): RecipeNutritionSummary {
  const servings = Math.max(1, overrideServings ?? recipe.servings ?? 1);
  const availableProfiles: NutrientProfile[] = [];
  const missingIngredients: string[] = [];

  for (const ing of recipe.ingredients) {
    const food = ing.foodId ? foodMap.get(ing.foodId) : undefined;
    const { profile, available } = calculateIngredientNutrients(ing, food);
    if (available) {
      availableProfiles.push(profile);
    } else {
      missingIngredients.push(ing.name);
    }
  }

  const summed = sumNutrientProfiles(availableProfiles);
  const perServingNutrients = scaleNutrientProfile(summed.totals, 1 / servings);

  return {
    totalNutrients: summed.totals,
    perServingNutrients,
    completeness: summed.completeness,
    availableIngredientCount: availableProfiles.length,
    missingIngredientCount: missingIngredients.length,
    missingIngredients,
    isEstimate: true,
  };
}

export interface MacroDistribution {
  proteinCalories: number;
  carbsCalories: number;
  fatCalories: number;
  macroCaloriesTotal: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
}

export function calculateMacroDistribution(
  proteinG?: number | null,
  carbsG?: number | null,
  fatG?: number | null
): MacroDistribution {
  const pCal = Math.max(0, proteinG ?? 0) * 4;
  const cCal = Math.max(0, carbsG ?? 0) * 4;
  const fCal = Math.max(0, fatG ?? 0) * 9;
  const total = pCal + cCal + fCal;

  if (total <= 0) {
    return {
      proteinCalories: 0,
      carbsCalories: 0,
      fatCalories: 0,
      macroCaloriesTotal: 0,
      proteinPct: 0,
      carbsPct: 0,
      fatPct: 0,
    };
  }

  return {
    proteinCalories: roundInternal(pCal, 1),
    carbsCalories: roundInternal(cCal, 1),
    fatCalories: roundInternal(fCal, 1),
    macroCaloriesTotal: roundInternal(total, 1),
    proteinPct: roundInternal((pCal / total) * 100, 1),
    carbsPct: roundInternal((cCal / total) * 100, 1),
    fatPct: roundInternal((fCal / total) * 100, 1),
  };
}

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  lightly_active: 1.375,
  moderately_active: 1.55,
  very_active: 1.725,
  athlete: 1.9,
};

/**
 * Estimates general daily energy and macro targets using Mifflin-St Jeor when body inputs are provided.
 * Enforces safe minimum floors and explicitly returns estimated targets (never medical prescriptions).
 */
export function estimateNutritionTargets(profile: UserProfile): NutritionTargets | null {
  const { age, heightCm, currentWeightKg, biologicalSex, activityLevel, goal } = profile;
  if (!age || !heightCm || !currentWeightKg) {
    return null;
  }

  const sexOffset = biologicalSex === 'male' ? 5 : biologicalSex === 'female' ? -161 : -78;
  const bmr = 10 * currentWeightKg + 6.25 * heightCm - 5 * age + sexOffset;
  const tdee = bmr * (ACTIVITY_MULTIPLIERS[activityLevel] ?? 1.55);

  let calorieTarget = tdee;
  if (goal === 'weight_management') {
    calorieTarget = Math.max(1400, tdee - 350);
  } else if (goal === 'weight_gain' || goal === 'muscle_development') {
    calorieTarget = tdee + 250;
  }

  const roundedCal = Math.round(calorieTarget / 10) * 10;
  // Balanced evidence-based macro split
  const proteinRatio = goal === 'muscle_development' ? 0.25 : 0.2;
  const fatRatio = 0.28;
  const carbRatio = 1 - proteinRatio - fatRatio;

  const proteinG = Math.round((roundedCal * proteinRatio) / 4);
  const fatG = Math.round((roundedCal * fatRatio) / 9);
  const carbsG = Math.round((roundedCal * carbRatio) / 4);
  const fiberG = Math.max(22, Math.round((roundedCal / 1000) * 14));
  const hydrationMl = Math.min(3500, Math.max(1800, Math.round((currentWeightKg * 33) / 50) * 50));

  return {
    calories: roundedCal,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    hydrationMl,
    methodology: 'mifflin_st_jeor_estimate',
    lastCalculatedAt: new Date().toISOString(),
  };
}

/**
 * Merges duplicate grocery items with matching name & compatible units.
 */
export function mergeGroceryItems(existing: GroceryItem[], incoming: GroceryItem[]): GroceryItem[] {
  const result = [...existing.map((i) => ({ ...i }))];

  for (const item of incoming) {
    const normalizedName = item.name.trim().toLowerCase();
    const match = result.find(
      (r) =>
        r.name.trim().toLowerCase() === normalizedName &&
        !r.purchased &&
        (normalizeUnitKey(r.unit) === normalizeUnitKey(item.unit) ||
          convertUnit(item.quantity, item.unit, r.unit).ok)
    );

    if (match) {
      if (normalizeUnitKey(match.unit) === normalizeUnitKey(item.unit)) {
        match.quantity = roundInternal(match.quantity + item.quantity, 2);
      } else {
        const conv = convertUnit(item.quantity, item.unit, match.unit);
        if (conv.ok && conv.value !== undefined) {
          match.quantity = roundInternal(match.quantity + conv.value, 2);
        } else {
          result.push(item);
          continue;
        }
      }
      match.updatedAt = new Date().toISOString();
    } else {
      result.push(item);
    }
  }

  return result;
}

export interface DailyAnalyticsPoint {
  date: string;
  entriesCount: number;
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  fiberG: number | null;
  hydrationMl: number;
}

export function buildDailyAnalyticsSeries(
  dates: string[],
  diaryEntries: DiaryEntry[],
  hydrationEntries: HydrationEntry[]
): DailyAnalyticsPoint[] {
  return dates.map((date) => {
    const dayDiary = diaryEntries.filter((d) => d.date === date);
    const dayHydration = hydrationEntries
      .filter((h) => h.date === date)
      .reduce((acc, h) => acc + h.amountMl, 0);

    if (dayDiary.length === 0) {
      return {
        date,
        entriesCount: 0,
        calories: null,
        proteinG: null,
        carbsG: null,
        fatG: null,
        fiberG: null,
        hydrationMl: dayHydration,
      };
    }

    const agg = calculateDailyTotals(dayDiary);
    return {
      date,
      entriesCount: dayDiary.length,
      calories: agg.totals.calories ?? null,
      proteinG: agg.totals.proteinG ?? null,
      carbsG: agg.totals.carbsG ?? null,
      fatG: agg.totals.fatG ?? null,
      fiberG: agg.totals.fiberG ?? null,
      hydrationMl: dayHydration,
    };
  });
}

export function computeRecordedAverages(points: DailyAnalyticsPoint[]): {
  recordedDays: number;
  avgCalories: number | null;
  avgProteinG: number | null;
  avgCarbsG: number | null;
  avgFatG: number | null;
  avgFiberG: number | null;
  avgHydrationMl: number | null;
} {
  const logged = points.filter((p) => p.entriesCount > 0);
  const averageKey = (vals: Array<number | null>): number | null => {
    const present = vals.filter((v): v is number => v !== null && Number.isFinite(v));
    if (present.length === 0) return null;
    return roundInternal(present.reduce((a, b) => a + b, 0) / present.length, 1);
  };

  const hydrationDays = points.filter((p) => p.hydrationMl > 0);

  return {
    recordedDays: logged.length,
    avgCalories: averageKey(logged.map((p) => p.calories)),
    avgProteinG: averageKey(logged.map((p) => p.proteinG)),
    avgCarbsG: averageKey(logged.map((p) => p.carbsG)),
    avgFatG: averageKey(logged.map((p) => p.fatG)),
    avgFiberG: averageKey(logged.map((p) => p.fiberG)),
    avgHydrationMl:
      hydrationDays.length > 0
        ? Math.round(hydrationDays.reduce((a, b) => a + b.hydrationMl, 0) / hydrationDays.length)
        : null,
  };
}

export function computeWeightSummary(entries: WeightEntry[]): {
  latest?: WeightEntry;
  previous?: WeightEntry;
  changeFromPreviousKg: number | null;
  change7DayKg: number | null;
} {
  if (entries.length === 0) {
    return { changeFromPreviousKg: null, change7DayKg: null };
  }
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted[sorted.length - 1];
  const previous = sorted.length > 1 ? sorted[sorted.length - 2] : undefined;
  const changeFromPreviousKg = previous
    ? roundInternal(latest.weightKg - previous.weightKg, 2)
    : null;

  const latestMs = new Date(latest.date).getTime();
  const weekAgo = sorted.find((e) => {
    const diffDays = (latestMs - new Date(e.date).getTime()) / (1000 * 60 * 60 * 24);
    return diffDays >= 6 && diffDays <= 10;
  });

  return {
    latest,
    previous,
    changeFromPreviousKg,
    change7DayKg: weekAgo ? roundInternal(latest.weightKg - weekAgo.weightKg, 2) : null,
  };
}
