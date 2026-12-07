import { describe, expect, it } from 'vitest';
import {
  calculateMacroDistribution,
  calculateRecipeNutrition,
  computeFoodNutritionForServing,
  mergeGroceryItems,
  scaleNutrientProfile,
  sumNutrientProfiles,
} from '../src/calculations/nutrition/nutritionEngine';
import { SAMPLE_REFERENCE_FOODS } from '../src/data/sample/foods';
import { SAMPLE_RECIPES } from '../src/data/sample/recipes';
import { GroceryItem, Recipe } from '../src/types/nutrition';

describe('nutritionEngine', () => {
  it('preserves missing nutrients as null/undefined when scaling', () => {
    const scaled = scaleNutrientProfile({ calories: 200, proteinG: 10, vitaminDMcg: null }, 1.5);
    expect(scaled.calories).toBe(300);
    expect(scaled.proteinG).toBe(15);
    expect(scaled.vitaminDMcg).toBeNull();
    expect(scaled.ironMg).toBeUndefined();
  });

  it('tracks missing nutrient completeness when summing multiple records', () => {
    const agg = sumNutrientProfiles([
      { calories: 200, proteinG: 10, ironMg: 2.0 },
      { calories: 150, proteinG: 8 },
    ]);
    expect(agg.totals.calories).toBe(350);
    expect(agg.totals.proteinG).toBe(18);
    expect(agg.totals.ironMg).toBe(2.0);
    expect(agg.completeness.ironMg?.hasMissingData).toBe(true);
    expect(agg.completeness.ironMg?.presentCount).toBe(1);
    expect(agg.completeness.ironMg?.totalCount).toBe(2);
    expect(agg.totals.vitaminB12Mcg).toBeNull();
  });

  it('scales food serving quantities proportionally across units', () => {
    const ugali = SAMPLE_REFERENCE_FOODS.find((f) => f.id === 'sample_ugali_prepared')!;
    const res = computeFoodNutritionForServing(ugali, 300, 'g', 1);
    // Base is 200g -> 230 kcal, so 300g = 345 kcal
    expect(res.nutrients.calories).toBeCloseTo(345, 2);
    expect(res.nutrients.proteinG).toBeCloseTo(7.8, 2);
  });

  it('calculates recipe totals and per-serving nutrition from ingredients and flags missing ingredients', () => {
    const foodMap = new Map(SAMPLE_REFERENCE_FOODS.map((f) => [f.id, f]));
    const baseRecipe = SAMPLE_RECIPES[0];
    const customRecipe: Recipe = {
      ...baseRecipe,
      servings: 2,
      ingredients: [
        ...baseRecipe.ingredients,
        {
          id: 'missing_spice',
          name: 'Fresh Coriander & Spices',
          quantity: 10,
          unit: 'g',
          groceryCategory: 'pantry',
          nutritionAvailable: false,
        },
      ],
    };

    const summary = calculateRecipeNutrition(customRecipe, foodMap, 4);
    expect(summary.missingIngredientCount).toBe(1);
    expect(summary.missingIngredients).toEqual(['Fresh Coriander & Spices']);
    expect(summary.totalNutrients.calories).toBeGreaterThan(0);
    expect(summary.perServingNutrients.calories!).toBeCloseTo(
      summary.totalNutrients.calories! / 4,
      2
    );
  });

  it('calculates macro energy distribution accurately', () => {
    const dist = calculateMacroDistribution(30, 50, 20);
    // 120 + 200 + 180 = 500 kcal
    expect(dist.macroCaloriesTotal).toBe(500);
    expect(dist.proteinPct).toBe(24);
    expect(dist.carbsPct).toBe(40);
    expect(dist.fatPct).toBe(36);
  });

  it('merges duplicate unpurchased grocery items with compatible units', () => {
    const now = new Date().toISOString();
    const existing: GroceryItem[] = [
      {
        id: '1',
        userId: 'u1',
        name: 'Fresh Tomatoes',
        quantity: 200,
        unit: 'g',
        category: 'vegetables',
        purchased: false,
        createdAt: now,
        updatedAt: now,
      },
    ];
    const incoming: GroceryItem[] = [
      {
        id: '2',
        userId: 'u1',
        name: 'fresh tomatoes',
        quantity: 0.3,
        unit: 'kg',
        category: 'vegetables',
        purchased: false,
        createdAt: now,
        updatedAt: now,
      },
    ];

    const merged = mergeGroceryItems(existing, incoming);
    expect(merged).toHaveLength(1);
    expect(merged[0].quantity).toBe(500);
    expect(merged[0].unit).toBe('g');
  });
});
