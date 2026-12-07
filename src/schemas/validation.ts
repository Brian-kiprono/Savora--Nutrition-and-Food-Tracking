import { z } from 'zod';

const safeNumeric = (min: number, max: number) =>
  z.number().finite().min(min).max(max).nullable().optional();

export const NutrientProfileSchema = z.object({
  calories: safeNumeric(0, 15000),
  proteinG: safeNumeric(0, 1000),
  carbsG: safeNumeric(0, 2000),
  fatG: safeNumeric(0, 1000),
  fiberG: safeNumeric(0, 500),
  sugarG: safeNumeric(0, 1000),
  addedSugarG: safeNumeric(0, 1000),
  saturatedFatG: safeNumeric(0, 500),
  transFatG: safeNumeric(0, 200),
  sodiumMg: safeNumeric(0, 50000),
  potassiumMg: safeNumeric(0, 50000),
  calciumMg: safeNumeric(0, 20000),
  ironMg: safeNumeric(0, 1000),
  vitaminAMcg: safeNumeric(0, 50000),
  vitaminCMg: safeNumeric(0, 20000),
  vitaminDMcg: safeNumeric(0, 5000),
  vitaminB12Mcg: safeNumeric(0, 5000),
});

export const CustomFoodInputSchema = z.object({
  name: z.string().trim().min(1, 'Food name is required').max(140),
  brand: z.string().trim().max(100).optional(),
  cuisine: z.string().trim().max(80).optional(),
  category: z.enum([
    'generic',
    'branded',
    'packaged',
    'restaurant',
    'local_dish',
    'ingredient',
    'user_created',
    'imported',
  ]),
  servingSize: z.number().finite().positive('Serving size must be positive').max(5000),
  servingUnit: z.string().trim().min(1).max(32),
  servingGramWeight: z.number().finite().positive().max(5000).optional(),
  nutrientsPerServing: NutrientProfileSchema,
  ingredientsText: z.string().trim().max(1000).optional(),
  allergens: z.array(z.string().trim().max(60)).max(20),
  isEstimate: z.boolean(),
  notes: z.string().trim().max(500).optional(),
});

export const DiaryEntryInputSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (YYYY-MM-DD)'),
  time: z.string().regex(/^\d{2}:\d{2}$/, 'Invalid time format (HH:mm)'),
  mealCategory: z.string().trim().min(1).max(60),
  quantity: z.number().finite().positive('Quantity must be greater than 0').max(100),
  servingSize: z.number().finite().positive().max(10000),
  servingUnit: z.string().trim().min(1).max(40),
  notes: z.string().trim().max(300).optional(),
});

export const WeightEntryInputSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  weightKg: z.number().finite().min(20, 'Weight must be at least 20 kg').max(400),
  waistCm: z.number().finite().min(30).max(250).nullable().optional(),
  bodyFatPercent: z.number().finite().min(2).max(75).nullable().optional(),
  notes: z.string().trim().max(300).optional(),
});

export const HydrationInputSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amountMl: z.number().finite().min(10, 'Minimum 10 ml').max(5000, 'Maximum 5000 ml per entry'),
  containerLabel: z.string().trim().max(60).optional(),
});

export const RecipeInputSchema = z.object({
  title: z.string().trim().min(1, 'Recipe title is required').max(160),
  description: z.string().trim().max(800),
  cuisine: z.string().trim().min(1).max(80),
  difficulty: z.enum(['easy', 'medium', 'challenging']),
  prepTimeMinutes: z.number().int().min(0).max(1440),
  cookTimeMinutes: z.number().int().min(0).max(1440),
  servings: z.number().finite().min(1, 'Must serve at least 1').max(100),
  instructions: z.array(z.string().trim().min(1).max(1000)).min(1, 'Add at least one step'),
});

export const GroceryItemInputSchema = z.object({
  name: z.string().trim().min(1, 'Item name is required').max(120),
  quantity: z.number().finite().positive().max(10000),
  unit: z.string().trim().min(1).max(32),
  category: z.enum([
    'fruits',
    'vegetables',
    'meat',
    'fish',
    'dairy',
    'grains',
    'pantry',
    'beverages',
    'other',
  ]),
  estimatedPrice: z.number().finite().min(0).max(1000000).nullable().optional(),
  notes: z.string().trim().max(300).optional(),
});

export function sanitizeImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/images/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}
