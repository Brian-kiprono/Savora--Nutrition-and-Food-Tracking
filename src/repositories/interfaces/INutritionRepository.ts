import {
  AppNotification,
  DiaryEntry,
  FoodRecord,
  GroceryItem,
  HydrationEntry,
  MealPlanEntry,
  MealPlanTemplate,
  Recipe,
  RecipeCollection,
  SavedMeal,
  UserProfile,
  WeightEntry,
} from '../../types/nutrition';

export interface SyncOutboxItem {
  id: string;
  entityType:
    | 'profile'
    | 'food'
    | 'diary'
    | 'savedMeal'
    | 'recipe'
    | 'mealPlan'
    | 'grocery'
    | 'hydration'
    | 'weight';
  entityId: string;
  operation: 'upsert' | 'delete';
  updatedAt: string;
}

export interface ExportBundle {
  schemaVersion: number;
  exportedAt: string;
  profile: UserProfile;
  customFoods: FoodRecord[];
  diaryEntries: DiaryEntry[];
  savedMeals: SavedMeal[];
  recipes: Recipe[];
  collections: RecipeCollection[];
  mealPlans: MealPlanEntry[];
  planTemplates: MealPlanTemplate[];
  groceries: GroceryItem[];
  hydration: HydrationEntry[];
  weights: WeightEntry[];
}

export interface INutritionRepository {
  getProfile(userId: string): Promise<UserProfile>;
  saveProfile(profile: UserProfile): Promise<void>;

  getAllFoods(): Promise<FoodRecord[]>;
  saveCustomFood(food: FoodRecord): Promise<void>;
  deleteCustomFood(foodId: string): Promise<void>;

  getFavoriteFoodIds(): Promise<string[]>;
  toggleFavoriteFood(foodId: string): Promise<string[]>;
  getRecentSearches(): Promise<string[]>;
  addRecentSearch(query: string): Promise<string[]>;

  getDiaryEntriesByDateRange(startDate: string, endDate: string): Promise<DiaryEntry[]>;
  getAllDiaryEntries(): Promise<DiaryEntry[]>;
  saveDiaryEntry(entry: DiaryEntry): Promise<void>;
  saveDiaryEntriesBatch(entries: DiaryEntry[]): Promise<void>;
  deleteDiaryEntry(entryId: string): Promise<void>;

  getSavedMeals(): Promise<SavedMeal[]>;
  saveMealTemplate(meal: SavedMeal): Promise<void>;
  deleteSavedMeal(mealId: string): Promise<void>;

  getRecipes(): Promise<Recipe[]>;
  saveRecipe(recipe: Recipe): Promise<void>;
  deleteRecipe(recipeId: string): Promise<void>;
  getFavoriteRecipeIds(): Promise<string[]>;
  toggleFavoriteRecipe(recipeId: string): Promise<string[]>;

  getCollections(): Promise<RecipeCollection[]>;
  saveCollection(collection: RecipeCollection): Promise<void>;

  getMealPlansByDateRange(startDate: string, endDate: string): Promise<MealPlanEntry[]>;
  getAllMealPlans(): Promise<MealPlanEntry[]>;
  saveMealPlan(entry: MealPlanEntry): Promise<void>;
  deleteMealPlan(entryId: string): Promise<void>;
  getPlanTemplates(): Promise<MealPlanTemplate[]>;
  savePlanTemplate(template: MealPlanTemplate): Promise<void>;

  getGroceries(): Promise<GroceryItem[]>;
  saveGroceries(items: GroceryItem[]): Promise<void>;
  deleteGroceryItem(itemId: string): Promise<void>;

  getHydrationEntries(startDate?: string, endDate?: string): Promise<HydrationEntry[]>;
  saveHydrationEntry(entry: HydrationEntry): Promise<void>;
  deleteHydrationEntry(entryId: string): Promise<void>;

  getWeightEntries(): Promise<WeightEntry[]>;
  saveWeightEntry(entry: WeightEntry): Promise<void>;
  deleteWeightEntry(entryId: string): Promise<void>;

  getNotifications(): Promise<AppNotification[]>;
  saveNotification(notification: AppNotification): Promise<void>;
  markAllNotificationsRead(): Promise<void>;

  getOutboxCount(): Promise<number>;
  exportAllData(userId: string): Promise<ExportBundle>;
  clearAllData(): Promise<void>;
}
