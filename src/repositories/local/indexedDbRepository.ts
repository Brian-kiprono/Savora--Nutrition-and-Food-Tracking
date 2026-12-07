import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { createDefaultUserProfile, SCHEMA_VERSION } from '../../config/app';
import { SAMPLE_REFERENCE_FOODS } from '../../data/sample/foods';
import { SAMPLE_RECIPES } from '../../data/sample/recipes';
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
import {
  ExportBundle,
  INutritionRepository,
  SyncOutboxItem,
} from '../interfaces/INutritionRepository';

interface SavoraIDBSchema extends DBSchema {
  profiles: { key: string; value: UserProfile };
  foods: { key: string; value: FoodRecord; indexes: { 'by-name': string } };
  diaryEntries: { key: string; value: DiaryEntry; indexes: { 'by-date': string } };
  savedMeals: { key: string; value: SavedMeal };
  recipes: { key: string; value: Recipe };
  collections: { key: string; value: RecipeCollection };
  mealPlans: { key: string; value: MealPlanEntry; indexes: { 'by-date': string } };
  planTemplates: { key: string; value: MealPlanTemplate };
  groceries: { key: string; value: GroceryItem };
  hydration: { key: string; value: HydrationEntry; indexes: { 'by-date': string } };
  weights: { key: string; value: WeightEntry; indexes: { 'by-date': string } };
  notifications: { key: string; value: AppNotification };
  syncOutbox: { key: string; value: SyncOutboxItem };
  meta: { key: string; value: { key: string; value: unknown } };
}

const DB_NAME = 'savora_nutrition_db';
const DB_VERSION = 1;

export class IndexedDbRepository implements INutritionRepository {
  private dbPromise: Promise<IDBPDatabase<SavoraIDBSchema>> | null = null;

  private async getDb(): Promise<IDBPDatabase<SavoraIDBSchema>> {
    if (!this.dbPromise) {
      this.dbPromise = openDB<SavoraIDBSchema>(DB_NAME, DB_VERSION, {
        upgrade(db) {
          if (!db.objectStoreNames.contains('profiles')) {
            db.createObjectStore('profiles', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('foods')) {
            const foodStore = db.createObjectStore('foods', { keyPath: 'id' });
            foodStore.createIndex('by-name', 'name');
          }
          if (!db.objectStoreNames.contains('diaryEntries')) {
            const diaryStore = db.createObjectStore('diaryEntries', { keyPath: 'id' });
            diaryStore.createIndex('by-date', 'date');
          }
          if (!db.objectStoreNames.contains('savedMeals')) {
            db.createObjectStore('savedMeals', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('recipes')) {
            db.createObjectStore('recipes', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('collections')) {
            db.createObjectStore('collections', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('mealPlans')) {
            const mpStore = db.createObjectStore('mealPlans', { keyPath: 'id' });
            mpStore.createIndex('by-date', 'date');
          }
          if (!db.objectStoreNames.contains('planTemplates')) {
            db.createObjectStore('planTemplates', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('groceries')) {
            db.createObjectStore('groceries', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('hydration')) {
            const hydStore = db.createObjectStore('hydration', { keyPath: 'id' });
            hydStore.createIndex('by-date', 'date');
          }
          if (!db.objectStoreNames.contains('weights')) {
            const wStore = db.createObjectStore('weights', { keyPath: 'id' });
            wStore.createIndex('by-date', 'date');
          }
          if (!db.objectStoreNames.contains('notifications')) {
            db.createObjectStore('notifications', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('syncOutbox')) {
            db.createObjectStore('syncOutbox', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('meta')) {
            db.createObjectStore('meta', { keyPath: 'key' });
          }
        },
      });
    }
    return this.dbPromise;
  }

  private async enqueueSync(
    entityType: SyncOutboxItem['entityType'],
    entityId: string,
    operation: 'upsert' | 'delete'
  ): Promise<void> {
    const db = await this.getDb();
    await db.put('syncOutbox', {
      id: `${entityType}:${entityId}`,
      entityType,
      entityId,
      operation,
      updatedAt: new Date().toISOString(),
    });
  }

  async getProfile(userId: string): Promise<UserProfile> {
    const db = await this.getDb();
    const existing = await db.get('profiles', userId);
    if (existing) return existing;
    const created = createDefaultUserProfile(userId);
    await db.put('profiles', created);
    return created;
  }

  async saveProfile(profile: UserProfile): Promise<void> {
    const db = await this.getDb();
    const updated = { ...profile, updatedAt: new Date().toISOString() };
    await db.put('profiles', updated);
    await this.enqueueSync('profile', profile.id, 'upsert');
  }

  async getAllFoods(): Promise<FoodRecord[]> {
    const db = await this.getDb();
    const custom = await db.getAll('foods');
    const customIds = new Set(custom.map((f) => f.id));
    const merged = [...custom, ...SAMPLE_REFERENCE_FOODS.filter((s) => !customIds.has(s.id))];
    return merged;
  }

  async saveCustomFood(food: FoodRecord): Promise<void> {
    const db = await this.getDb();
    await db.put('foods', food);
    await this.enqueueSync('food', food.id, 'upsert');
  }

  async deleteCustomFood(foodId: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('foods', foodId);
    await this.enqueueSync('food', foodId, 'delete');
  }

  async getFavoriteFoodIds(): Promise<string[]> {
    const db = await this.getDb();
    const rec = await db.get('meta', 'favoriteFoodIds');
    return Array.isArray(rec?.value) ? (rec.value as string[]) : [];
  }

  async toggleFavoriteFood(foodId: string): Promise<string[]> {
    const db = await this.getDb();
    const current = await this.getFavoriteFoodIds();
    const next = current.includes(foodId)
      ? current.filter((id) => id !== foodId)
      : [...current, foodId];
    await db.put('meta', { key: 'favoriteFoodIds', value: next });
    return next;
  }

  async getRecentSearches(): Promise<string[]> {
    const db = await this.getDb();
    const rec = await db.get('meta', 'recentSearches');
    return Array.isArray(rec?.value) ? (rec.value as string[]) : [];
  }

  async addRecentSearch(query: string): Promise<string[]> {
    const trimmed = query.trim();
    if (!trimmed) return this.getRecentSearches();
    const db = await this.getDb();
    const current = await this.getRecentSearches();
    const next = [trimmed, ...current.filter((q) => q.toLowerCase() !== trimmed.toLowerCase())].slice(
      0,
      8
    );
    await db.put('meta', { key: 'recentSearches', value: next });
    return next;
  }

  async getDiaryEntriesByDateRange(startDate: string, endDate: string): Promise<DiaryEntry[]> {
    const db = await this.getDb();
    const range = IDBKeyRange.bound(startDate, endDate);
    return db.getAllFromIndex('diaryEntries', 'by-date', range);
  }

  async getAllDiaryEntries(): Promise<DiaryEntry[]> {
    const db = await this.getDb();
    return db.getAll('diaryEntries');
  }

  async saveDiaryEntry(entry: DiaryEntry): Promise<void> {
    const db = await this.getDb();
    await db.put('diaryEntries', entry);
    await this.enqueueSync('diary', entry.id, 'upsert');
  }

  async saveDiaryEntriesBatch(entries: DiaryEntry[]): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction('diaryEntries', 'readwrite');
    for (const entry of entries) {
      await tx.store.put(entry);
    }
    await tx.done;
    for (const entry of entries) {
      await this.enqueueSync('diary', entry.id, 'upsert');
    }
  }

  async deleteDiaryEntry(entryId: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('diaryEntries', entryId);
    await this.enqueueSync('diary', entryId, 'delete');
  }

  async getSavedMeals(): Promise<SavedMeal[]> {
    const db = await this.getDb();
    return db.getAll('savedMeals');
  }

  async saveMealTemplate(meal: SavedMeal): Promise<void> {
    const db = await this.getDb();
    await db.put('savedMeals', meal);
    await this.enqueueSync('savedMeal', meal.id, 'upsert');
  }

  async deleteSavedMeal(mealId: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('savedMeals', mealId);
    await this.enqueueSync('savedMeal', mealId, 'delete');
  }

  async getRecipes(): Promise<Recipe[]> {
    const db = await this.getDb();
    const stored = await db.getAll('recipes');
    const storedIds = new Set(stored.map((r) => r.id));
    return [...stored, ...SAMPLE_RECIPES.filter((r) => !storedIds.has(r.id))];
  }

  async saveRecipe(recipe: Recipe): Promise<void> {
    const db = await this.getDb();
    await db.put('recipes', recipe);
    await this.enqueueSync('recipe', recipe.id, 'upsert');
  }

  async deleteRecipe(recipeId: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('recipes', recipeId);
    await this.enqueueSync('recipe', recipeId, 'delete');
  }

  async getFavoriteRecipeIds(): Promise<string[]> {
    const db = await this.getDb();
    const rec = await db.get('meta', 'favoriteRecipeIds');
    return Array.isArray(rec?.value) ? (rec.value as string[]) : [];
  }

  async toggleFavoriteRecipe(recipeId: string): Promise<string[]> {
    const db = await this.getDb();
    const current = await this.getFavoriteRecipeIds();
    const next = current.includes(recipeId)
      ? current.filter((id) => id !== recipeId)
      : [...current, recipeId];
    await db.put('meta', { key: 'favoriteRecipeIds', value: next });
    return next;
  }

  async getCollections(): Promise<RecipeCollection[]> {
    const db = await this.getDb();
    return db.getAll('collections');
  }

  async saveCollection(collection: RecipeCollection): Promise<void> {
    const db = await this.getDb();
    await db.put('collections', collection);
  }

  async getMealPlansByDateRange(startDate: string, endDate: string): Promise<MealPlanEntry[]> {
    const db = await this.getDb();
    const range = IDBKeyRange.bound(startDate, endDate);
    return db.getAllFromIndex('mealPlans', 'by-date', range);
  }

  async getAllMealPlans(): Promise<MealPlanEntry[]> {
    const db = await this.getDb();
    return db.getAll('mealPlans');
  }

  async saveMealPlan(entry: MealPlanEntry): Promise<void> {
    const db = await this.getDb();
    await db.put('mealPlans', entry);
    await this.enqueueSync('mealPlan', entry.id, 'upsert');
  }

  async deleteMealPlan(entryId: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('mealPlans', entryId);
    await this.enqueueSync('mealPlan', entryId, 'delete');
  }

  async getPlanTemplates(): Promise<MealPlanTemplate[]> {
    const db = await this.getDb();
    return db.getAll('planTemplates');
  }

  async savePlanTemplate(template: MealPlanTemplate): Promise<void> {
    const db = await this.getDb();
    await db.put('planTemplates', template);
  }

  async getGroceries(): Promise<GroceryItem[]> {
    const db = await this.getDb();
    return db.getAll('groceries');
  }

  async saveGroceries(items: GroceryItem[]): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction('groceries', 'readwrite');
    await tx.store.clear();
    for (const item of items) {
      await tx.store.put(item);
    }
    await tx.done;
  }

  async deleteGroceryItem(itemId: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('groceries', itemId);
    await this.enqueueSync('grocery', itemId, 'delete');
  }

  async getHydrationEntries(startDate?: string, endDate?: string): Promise<HydrationEntry[]> {
    const db = await this.getDb();
    if (startDate && endDate) {
      return db.getAllFromIndex('hydration', 'by-date', IDBKeyRange.bound(startDate, endDate));
    }
    return db.getAll('hydration');
  }

  async saveHydrationEntry(entry: HydrationEntry): Promise<void> {
    const db = await this.getDb();
    await db.put('hydration', entry);
    await this.enqueueSync('hydration', entry.id, 'upsert');
  }

  async deleteHydrationEntry(entryId: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('hydration', entryId);
    await this.enqueueSync('hydration', entryId, 'delete');
  }

  async getWeightEntries(): Promise<WeightEntry[]> {
    const db = await this.getDb();
    return db.getAll('weights');
  }

  async saveWeightEntry(entry: WeightEntry): Promise<void> {
    const db = await this.getDb();
    await db.put('weights', entry);
    await this.enqueueSync('weight', entry.id, 'upsert');
  }

  async deleteWeightEntry(entryId: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('weights', entryId);
    await this.enqueueSync('weight', entryId, 'delete');
  }

  async getNotifications(): Promise<AppNotification[]> {
    const db = await this.getDb();
    const all = await db.getAll('notifications');
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async saveNotification(notification: AppNotification): Promise<void> {
    const db = await this.getDb();
    await db.put('notifications', notification);
  }

  async markAllNotificationsRead(): Promise<void> {
    const db = await this.getDb();
    const all = await db.getAll('notifications');
    const tx = db.transaction('notifications', 'readwrite');
    for (const item of all) {
      await tx.store.put({ ...item, read: true });
    }
    await tx.done;
  }

  async getOutboxCount(): Promise<number> {
    const db = await this.getDb();
    return db.count('syncOutbox');
  }

  async exportAllData(userId: string): Promise<ExportBundle> {
    const db = await this.getDb();
    const [
      profile,
      customFoods,
      diaryEntries,
      savedMeals,
      recipes,
      collections,
      mealPlans,
      planTemplates,
      groceries,
      hydration,
      weights,
    ] = await Promise.all([
      this.getProfile(userId),
      db.getAll('foods'),
      db.getAll('diaryEntries'),
      db.getAll('savedMeals'),
      db.getAll('recipes'),
      db.getAll('collections'),
      db.getAll('mealPlans'),
      db.getAll('planTemplates'),
      db.getAll('groceries'),
      db.getAll('hydration'),
      db.getAll('weights'),
    ]);

    return {
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      profile,
      customFoods,
      diaryEntries,
      savedMeals,
      recipes,
      collections,
      mealPlans,
      planTemplates,
      groceries,
      hydration,
      weights,
    };
  }

  async clearAllData(): Promise<void> {
    const db = await this.getDb();
    const stores: Array<keyof SavoraIDBSchema> = [
      'profiles',
      'foods',
      'diaryEntries',
      'savedMeals',
      'recipes',
      'collections',
      'mealPlans',
      'planTemplates',
      'groceries',
      'hydration',
      'weights',
      'notifications',
      'syncOutbox',
      'meta',
    ];
    for (const storeName of stores) {
      await db.clear(storeName as never);
    }
  }
}

export const localRepository = new IndexedDbRepository();
