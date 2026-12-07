export type ThemePreference = 'system' | 'light' | 'dark';
export type MeasurementSystem = 'metric' | 'imperial';
export type DateFormatPreference = 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY';
export type TimeFormatPreference = '24h' | '12h';
export type CurrencyCode = 'KES' | 'USD' | 'EUR' | 'GBP' | 'UGX' | 'TZS';

export type NutritionGoalType =
  | 'general_health'
  | 'weight_management'
  | 'weight_gain'
  | 'muscle_development'
  | 'maintenance'
  | 'consistency'
  | 'nutritional_awareness';

export type ActivityLevel =
  | 'sedentary'
  | 'lightly_active'
  | 'moderately_active'
  | 'very_active'
  | 'athlete';

export type BiologicalSex = 'female' | 'male' | 'unspecified';

export type MealCategory = 'breakfast' | 'lunch' | 'dinner' | 'snack' | string;

export type FoodCategory =
  | 'generic'
  | 'branded'
  | 'packaged'
  | 'restaurant'
  | 'local_dish'
  | 'ingredient'
  | 'user_created'
  | 'imported';

export type FoodDataSource =
  | 'open_food_facts'
  | 'usda_fdc'
  | 'local_reference_sample'
  | 'recipe_calculated'
  | 'user_created';

export type VerificationStatus = 'external_verified' | 'ingredient_estimated' | 'user_record' | 'sample_reference';

export interface NutrientProfile {
  calories?: number | null;
  proteinG?: number | null;
  carbsG?: number | null;
  fatG?: number | null;
  fiberG?: number | null;
  sugarG?: number | null;
  addedSugarG?: number | null;
  saturatedFatG?: number | null;
  transFatG?: number | null;
  sodiumMg?: number | null;
  potassiumMg?: number | null;
  calciumMg?: number | null;
  ironMg?: number | null;
  vitaminAMcg?: number | null;
  vitaminCMg?: number | null;
  vitaminDMcg?: number | null;
  vitaminB12Mcg?: number | null;
}

export type NutrientKey = keyof NutrientProfile;

export interface ServingOption {
  id: string;
  label: string;
  amount: number;
  unit: string;
  gramWeight?: number;
}

export interface FoodRecord {
  id: string;
  name: string;
  brand?: string;
  cuisine?: string;
  category: FoodCategory;
  source: FoodDataSource;
  verificationStatus: VerificationStatus;
  barcode?: string;
  imageUrl?: string;
  servingSize: number;
  servingUnit: string;
  servingGramWeight?: number;
  densityGPerMl?: number;
  alternativeServings?: ServingOption[];
  nutrientsPerServing: NutrientProfile;
  ingredientsText?: string;
  allergens: string[];
  isEstimate: boolean;
  notes?: string;
  lastUpdatedAt: string;
  createdByUserId?: string;
}

export interface DiaryEntry {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  mealCategory: MealCategory;
  foodId: string;
  foodName: string;
  brand?: string;
  source: FoodDataSource;
  verificationStatus: VerificationStatus;
  isEstimate: boolean;
  quantity: number;
  servingSize: number;
  servingUnit: string;
  baseNutrientsPerServing: NutrientProfile;
  nutrients: NutrientProfile;
  recipeId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedMealItem {
  foodId: string;
  foodName: string;
  brand?: string;
  quantity: number;
  servingSize: number;
  servingUnit: string;
  baseNutrientsPerServing: NutrientProfile;
  source: FoodDataSource;
  verificationStatus: VerificationStatus;
  isEstimate: boolean;
}

export interface SavedMeal {
  id: string;
  userId: string;
  name: string;
  defaultCategory: MealCategory;
  items: SavedMealItem[];
  createdAt: string;
  updatedAt: string;
}

export interface RecipeIngredient {
  id: string;
  foodId?: string;
  name: string;
  quantity: number;
  unit: string;
  groceryCategory: GroceryCategory;
  nutrientsForQuantity?: NutrientProfile;
  nutritionAvailable: boolean;
  notes?: string;
}

export interface Recipe {
  id: string;
  userId?: string;
  title: string;
  description: string;
  imageUrl?: string;
  cuisine: string;
  categories: string[];
  tags: string[];
  difficulty: 'easy' | 'medium' | 'challenging';
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  servings: number;
  ingredients: RecipeIngredient[];
  instructions: string[];
  allergens: string[];
  isFavorite?: boolean;
  collectionIds?: string[];
  personalNotes?: string;
  isUserCreated: boolean;
  source: FoodDataSource;
  createdAt: string;
  updatedAt: string;
}

export interface RecipeCollection {
  id: string;
  userId: string;
  name: string;
  description?: string;
  createdAt: string;
}

export interface MealPlanEntry {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  mealCategory: MealCategory;
  title: string;
  recipeId?: string;
  foodId?: string;
  servings: number;
  estimatedNutrients: NutrientProfile;
  isEstimate: boolean;
  notes?: string;
  convertedToDiaryAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MealPlanTemplate {
  id: string;
  userId: string;
  name: string;
  description?: string;
  items: Array<{
    dayOffset: number; // 0..6
    mealCategory: MealCategory;
    title: string;
    recipeId?: string;
    foodId?: string;
    servings: number;
    estimatedNutrients: NutrientProfile;
    isEstimate: boolean;
  }>;
  createdAt: string;
}

export type GroceryCategory =
  | 'fruits'
  | 'vegetables'
  | 'meat'
  | 'fish'
  | 'dairy'
  | 'grains'
  | 'pantry'
  | 'beverages'
  | 'other';

export interface GroceryItem {
  id: string;
  userId: string;
  name: string;
  quantity: number;
  unit: string;
  category: GroceryCategory;
  estimatedPrice?: number | null;
  currency?: CurrencyCode;
  purchased: boolean;
  notes?: string;
  sourceRecipeId?: string;
  sourcePlanDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HydrationEntry {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  amountMl: number;
  containerLabel?: string;
  createdAt: string;
}

export interface WeightEntry {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  waistCm?: number | null;
  bodyFatPercent?: number | null;
  notes?: string;
  createdAt: string;
}

export interface NutritionTargets {
  calories?: number | null;
  proteinG?: number | null;
  carbsG?: number | null;
  fatG?: number | null;
  fiberG?: number | null;
  hydrationMl: number;
  methodology: 'mifflin_st_jeor_estimate' | 'custom_manual';
  lastCalculatedAt: string;
}

export interface NotificationSettings {
  inAppEnabled: boolean;
  browserEnabled: boolean;
  mealLoggingReminder: boolean;
  mealLoggingTime: string;
  hydrationReminder: boolean;
  hydrationIntervalHours: number;
  mealPlanningReminder: boolean;
  groceryPrepReminder: boolean;
  progressTrackingReminder: boolean;
}

export interface PrivacySettings {
  consentGiven: boolean;
  consentTimestamp?: string;
  storeSensitiveBodyMetrics: boolean;
  analyticsOptIn: boolean;
}

export interface UserProfile {
  id: string;
  displayName: string;
  email?: string;
  age?: number | null;
  biologicalSex?: BiologicalSex;
  heightCm?: number | null;
  currentWeightKg?: number | null;
  activityLevel: ActivityLevel;
  goal: NutritionGoalType;
  dietaryPreferences: string[];
  allergies: string[];
  intolerances: string[];
  preferredCuisines: string[];
  customMealCategories: string[];
  measurementSystem: MeasurementSystem;
  dateFormat: DateFormatPreference;
  timeFormat: TimeFormatPreference;
  currency: CurrencyCode;
  theme: ThemePreference;
  trackWeightProgress: boolean;
  onboardingCompleted: boolean;
  targets: NutritionTargets;
  notifications: NotificationSettings;
  privacy: PrivacySettings;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  category: 'meal' | 'hydration' | 'planner' | 'grocery' | 'system';
  read: boolean;
  createdAt: string;
}

export type AuthMode = 'local_development' | 'firebase_auth';

export interface AuthUser {
  uid: string;
  email?: string;
  displayName: string;
  emailVerified: boolean;
  provider: 'local' | 'email_password' | 'google';
  mode: AuthMode;
}

export interface SyncStatus {
  backendConfigured: boolean;
  mode: 'local_only' | 'cloud_ready_unauthenticated' | 'cloud_synced' | 'sync_error';
  lastSyncedAt?: string;
  pendingLocalChanges: number;
  message: string;
}

export interface NutrientCompleteness {
  presentCount: number;
  totalCount: number;
  hasMissingData: boolean;
}

export interface NutrientAggregate {
  totals: NutrientProfile;
  completeness: Partial<Record<NutrientKey, NutrientCompleteness>>;
}
