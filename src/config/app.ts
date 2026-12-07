import {
  CurrencyCode,
  GroceryCategory,
  MealCategory,
  NutrientKey,
  NotificationSettings,
  PrivacySettings,
  UserProfile,
} from '../types/nutrition';

export const APP_NAME = 'Savora';
export const SCHEMA_VERSION = 1;

export const DEFAULT_MEAL_CATEGORIES: Array<{ id: MealCategory; label: string }> = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snack', label: 'Snacks' },
];

export const GROCERY_CATEGORIES: Array<{ id: GroceryCategory; label: string }> = [
  { id: 'fruits', label: 'Fruits' },
  { id: 'vegetables', label: 'Vegetables' },
  { id: 'meat', label: 'Meat' },
  { id: 'fish', label: 'Fish & Seafood' },
  { id: 'dairy', label: 'Dairy & Eggs' },
  { id: 'grains', label: 'Grains & Flours' },
  { id: 'pantry', label: 'Pantry & Spices' },
  { id: 'beverages', label: 'Beverages' },
  { id: 'other', label: 'Other' },
];

export const CURRENCIES: Record<CurrencyCode, { symbol: string; label: string }> = {
  KES: { symbol: 'KSh', label: 'Kenyan Shilling (KES)' },
  USD: { symbol: '$', label: 'US Dollar (USD)' },
  EUR: { symbol: '€', label: 'Euro (EUR)' },
  GBP: { symbol: '£', label: 'British Pound (GBP)' },
  UGX: { symbol: 'USh', label: 'Ugandan Shilling (UGX)' },
  TZS: { symbol: 'TSh', label: 'Tanzanian Shilling (TZS)' },
};

export const COMMON_ALLERGENS = [
  'Peanuts',
  'Tree nuts',
  'Dairy',
  'Eggs',
  'Fish',
  'Shellfish',
  'Soy',
  'Wheat / Gluten',
  'Sesame',
];

export const DIETARY_PREFERENCES = [
  'Balanced / Omnivore',
  'Vegetarian',
  'Vegan',
  'Pescatarian',
  'Halal',
  'High-Protein',
  'Whole-Food / Minimally Processed',
  'Budget-Conscious',
  'Dairy-Free',
  'Gluten-Free',
];

export const CUISINE_PREFERENCES = [
  'Kenyan & East African',
  'Mediterranean',
  'West African',
  'South Asian',
  'East Asian',
  'Latin American',
  'International Everyday',
];

export const NUTRIENT_LABELS: Record<
  NutrientKey,
  { label: string; unit: string; shortLabel: string; category: 'macro' | 'micro' | 'detail' }
> = {
  calories: { label: 'Energy', shortLabel: 'Calories', unit: 'kcal', category: 'macro' },
  proteinG: { label: 'Protein', shortLabel: 'Protein', unit: 'g', category: 'macro' },
  carbsG: { label: 'Carbohydrates', shortLabel: 'Carbs', unit: 'g', category: 'macro' },
  fatG: { label: 'Total Fat', shortLabel: 'Fat', unit: 'g', category: 'macro' },
  fiberG: { label: 'Dietary Fiber', shortLabel: 'Fiber', unit: 'g', category: 'macro' },
  sugarG: { label: 'Total Sugars', shortLabel: 'Sugars', unit: 'g', category: 'detail' },
  addedSugarG: { label: 'Added Sugars', shortLabel: 'Added Sugar', unit: 'g', category: 'detail' },
  saturatedFatG: { label: 'Saturated Fat', shortLabel: 'Sat. Fat', unit: 'g', category: 'detail' },
  transFatG: { label: 'Trans Fat', shortLabel: 'Trans Fat', unit: 'g', category: 'detail' },
  sodiumMg: { label: 'Sodium', shortLabel: 'Sodium', unit: 'mg', category: 'micro' },
  potassiumMg: { label: 'Potassium', shortLabel: 'Potassium', unit: 'mg', category: 'micro' },
  calciumMg: { label: 'Calcium', shortLabel: 'Calcium', unit: 'mg', category: 'micro' },
  ironMg: { label: 'Iron', shortLabel: 'Iron', unit: 'mg', category: 'micro' },
  vitaminAMcg: { label: 'Vitamin A', shortLabel: 'Vit A', unit: 'mcg', category: 'micro' },
  vitaminCMg: { label: 'Vitamin C', shortLabel: 'Vit C', unit: 'mg', category: 'micro' },
  vitaminDMcg: { label: 'Vitamin D', shortLabel: 'Vit D', unit: 'mcg', category: 'micro' },
  vitaminB12Mcg: { label: 'Vitamin B12', shortLabel: 'Vit B12', unit: 'mcg', category: 'micro' },
};

export const HYDRATION_CONTAINERS = [
  { label: 'Small glass', amountMl: 200 },
  { label: 'Standard glass', amountMl: 250 },
  { label: 'Mug / Cup', amountMl: 350 },
  { label: 'Bottle', amountMl: 500 },
  { label: 'Large flask', amountMl: 750 },
];

export const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  inAppEnabled: true,
  browserEnabled: false,
  mealLoggingReminder: false,
  mealLoggingTime: '19:30',
  hydrationReminder: false,
  hydrationIntervalHours: 3,
  mealPlanningReminder: false,
  groceryPrepReminder: false,
  progressTrackingReminder: false,
};

export const DEFAULT_PRIVACY: PrivacySettings = {
  consentGiven: false,
  storeSensitiveBodyMetrics: false,
  analyticsOptIn: false,
};

export function createDefaultUserProfile(id = 'local-user'): UserProfile {
  const now = new Date().toISOString();
  return {
    id,
    displayName: 'Local Profile',
    age: null,
    biologicalSex: 'unspecified',
    heightCm: null,
    currentWeightKg: null,
    activityLevel: 'moderately_active',
    goal: 'general_health',
    dietaryPreferences: ['Balanced / Omnivore'],
    allergies: [],
    intolerances: [],
    preferredCuisines: ['Kenyan & East African', 'International Everyday'],
    customMealCategories: [],
    measurementSystem: 'metric',
    dateFormat: 'YYYY-MM-DD',
    timeFormat: '24h',
    currency: 'KES',
    theme: 'system',
    trackWeightProgress: false,
    onboardingCompleted: false,
    targets: {
      calories: null,
      proteinG: null,
      carbsG: null,
      fatG: null,
      fiberG: null,
      hydrationMl: 2000,
      methodology: 'custom_manual',
      lastCalculatedAt: now,
    },
    notifications: { ...DEFAULT_NOTIFICATIONS },
    privacy: { ...DEFAULT_PRIVACY },
    createdAt: now,
    updatedAt: now,
  };
}
