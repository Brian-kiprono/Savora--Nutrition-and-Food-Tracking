import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createDefaultUserProfile } from '../../config/app';
import {
  computeFoodNutritionForServing,
  mergeGroceryItems,
  recalculateDiaryEntry,
} from '../../calculations/nutrition/nutritionEngine';
import { localRepository } from '../../repositories/local/indexedDbRepository';
import { authService, LOCAL_DEV_USER } from '../../services/auth/authService';
import { getCurrentSyncStatus } from '../../services/synchronization/syncService';
import {
  AppNotification,
  AuthUser,
  DiaryEntry,
  FoodRecord,
  GroceryItem,
  HydrationEntry,
  MealCategory,
  MealPlanEntry,
  MealPlanTemplate,
  Recipe,
  RecipeCollection,
  SavedMeal,
  SyncStatus,
  UserProfile,
  WeightEntry,
} from '../../types/nutrition';
import { generateId, getCurrentTimeHHMM, getTodayISO } from '../../utils/dateUtils';

export type AppRoute =
  | 'dashboard'
  | 'diary'
  | 'foods'
  | 'nutrition'
  | 'planner'
  | 'recipes'
  | 'groceries'
  | 'hydration'
  | 'analytics'
  | 'settings'
  | 'privacy';

const VALID_ROUTES: AppRoute[] = [
  'dashboard',
  'diary',
  'foods',
  'nutrition',
  'planner',
  'recipes',
  'groceries',
  'hydration',
  'analytics',
  'settings',
  'privacy',
];

function parseRouteFromPath(): AppRoute {
  if (typeof window === 'undefined') return 'dashboard';
  const seg = window.location.pathname.replace(/^\/+/, '').split('/')[0] as AppRoute;
  return VALID_ROUTES.includes(seg) ? seg : 'dashboard';
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'error';
}

interface QuickLogState {
  open: boolean;
  mealCategory: MealCategory;
  date: string;
}

interface AppContextValue {
  loading: boolean;
  route: AppRoute;
  navigate: (route: AppRoute) => void;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  user: AuthUser;
  profile: UserProfile;
  syncStatus: SyncStatus;
  foods: FoodRecord[];
  foodMap: Map<string, FoodRecord>;
  favoriteFoodIds: string[];
  recentSearches: string[];
  diaryEntries: DiaryEntry[];
  savedMeals: SavedMeal[];
  recipes: Recipe[];
  favoriteRecipeIds: string[];
  collections: RecipeCollection[];
  mealPlans: MealPlanEntry[];
  planTemplates: MealPlanTemplate[];
  groceries: GroceryItem[];
  hydrationEntries: HydrationEntry[];
  weightEntries: WeightEntry[];
  notifications: AppNotification[];
  toasts: ToastMessage[];
  quickLog: QuickLogState;
  onboardingOpen: boolean;
  setOnboardingOpen: (open: boolean) => void;
  openQuickLog: (mealCategory?: MealCategory, date?: string) => void;
  closeQuickLog: () => void;
  notifyToast: (text: string, tone?: ToastMessage['tone']) => void;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  logFoodToDiary: (params: {
    food: FoodRecord;
    date: string;
    mealCategory: MealCategory;
    servingSize: number;
    servingUnit: string;
    quantity: number;
    notes?: string;
    recipeId?: string;
  }) => Promise<DiaryEntry>;
  updateDiaryEntryQuantity: (entryId: string, quantity: number) => Promise<void>;
  moveDiaryEntryMeal: (entryId: string, mealCategory: MealCategory) => Promise<void>;
  deleteDiaryEntry: (entryId: string) => Promise<void>;
  duplicateDiaryEntry: (entry: DiaryEntry, targetDate?: string, targetMeal?: MealCategory) => Promise<void>;
  copyPreviousDayToDate: (fromDate: string, toDate: string) => Promise<number>;
  saveCustomFood: (food: FoodRecord) => Promise<void>;
  deleteCustomFood: (foodId: string) => Promise<void>;
  toggleFavoriteFood: (foodId: string) => Promise<void>;
  recordSearchQuery: (query: string) => Promise<void>;
  saveMealTemplate: (name: string, mealCategory: MealCategory, entries: DiaryEntry[]) => Promise<void>;
  applySavedMealToDiary: (meal: SavedMeal, date: string, mealCategory: MealCategory) => Promise<void>;
  deleteSavedMeal: (mealId: string) => Promise<void>;
  saveRecipe: (recipe: Recipe) => Promise<void>;
  deleteRecipe: (recipeId: string) => Promise<void>;
  toggleFavoriteRecipe: (recipeId: string) => Promise<void>;
  saveCollection: (collection: RecipeCollection) => Promise<void>;
  logRecipeToDiary: (recipe: Recipe, servings: number, date: string, mealCategory: MealCategory) => Promise<void>;
  addRecipeIngredientsToGroceries: (recipe: Recipe, servingsMultiplier?: number) => Promise<number>;
  saveMealPlan: (entry: MealPlanEntry) => Promise<void>;
  deleteMealPlan: (entryId: string) => Promise<void>;
  convertPlanToDiary: (plan: MealPlanEntry) => Promise<void>;
  savePlanTemplate: (name: string, weekDates: string[]) => Promise<void>;
  applyPlanTemplate: (template: MealPlanTemplate, weekStartDate: string) => Promise<void>;
  generateGroceriesFromWeekPlan: (weekDates: string[]) => Promise<number>;
  addGroceryItem: (item: Omit<GroceryItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  toggleGroceryPurchased: (itemId: string) => Promise<void>;
  deleteGroceryItem: (itemId: string) => Promise<void>;
  clearPurchasedGroceries: () => Promise<void>;
  logHydration: (amountMl: number, date?: string, containerLabel?: string) => Promise<void>;
  deleteHydrationEntry: (entryId: string) => Promise<void>;
  logWeight: (entry: Omit<WeightEntry, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  deleteWeightEntry: (entryId: string) => Promise<void>;
  markNotificationsRead: () => Promise<void>;
  exportUserDataJson: () => Promise<string>;
  resetAllLocalData: () => Promise<void>;
  refreshSyncStatus: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [route, setRoute] = useState<AppRoute>(parseRouteFromPath);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayISO);
  const [user, setUser] = useState<AuthUser>(LOCAL_DEV_USER);
  const [profile, setProfile] = useState<UserProfile>(() => createDefaultUserProfile('local-user'));
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    backendConfigured: false,
    mode: 'local_only',
    pendingLocalChanges: 0,
    message: 'Initializing local-first persistence...',
  });

  const [foods, setFoods] = useState<FoodRecord[]>([]);
  const [favoriteFoodIds, setFavoriteFoodIds] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>([]);
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [favoriteRecipeIds, setFavoriteRecipeIds] = useState<string[]>([]);
  const [collections, setCollections] = useState<RecipeCollection[]>([]);
  const [mealPlans, setMealPlans] = useState<MealPlanEntry[]>([]);
  const [planTemplates, setPlanTemplates] = useState<MealPlanTemplate[]>([]);
  const [groceries, setGroceries] = useState<GroceryItem[]>([]);
  const [hydrationEntries, setHydrationEntries] = useState<HydrationEntry[]>([]);
  const [weightEntries, setWeightEntries] = useState<WeightEntry[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [quickLog, setQuickLog] = useState<QuickLogState>({
    open: false,
    mealCategory: 'breakfast',
    date: getTodayISO(),
  });

  const notifyToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    const targetPath = nextRoute === 'dashboard' ? '/' : `/${nextRoute}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ route: nextRoute }, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(parseRouteFromPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Theme application (system / light / dark)
  useEffect(() => {
    const applyTheme = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldBeDark =
        profile.theme === 'dark' || (profile.theme === 'system' && prefersDark);
      document.documentElement.classList.toggle('dark', shouldBeDark);
    };
    applyTheme();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [profile.theme]);

  const refreshSyncStatus = useCallback(async () => {
    const status = await getCurrentSyncStatus(user);
    setSyncStatus(status);
  }, [user]);

  useEffect(() => {
    const unsub = authService.subscribe((nextUser) => {
      setUser(nextUser);
    });
    return unsub;
  }, []);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      setLoading(true);
      try {
        const [
          loadedProfile,
          loadedFoods,
          favFoods,
          recent,
          loadedDiary,
          loadedSavedMeals,
          loadedRecipes,
          favRecipes,
          loadedCollections,
          loadedPlans,
          loadedTemplates,
          loadedGroceries,
          loadedHydration,
          loadedWeights,
          loadedNotifications,
        ] = await Promise.all([
          localRepository.getProfile(user.uid),
          localRepository.getAllFoods(),
          localRepository.getFavoriteFoodIds(),
          localRepository.getRecentSearches(),
          localRepository.getAllDiaryEntries(),
          localRepository.getSavedMeals(),
          localRepository.getRecipes(),
          localRepository.getFavoriteRecipeIds(),
          localRepository.getCollections(),
          localRepository.getAllMealPlans(),
          localRepository.getPlanTemplates(),
          localRepository.getGroceries(),
          localRepository.getHydrationEntries(),
          localRepository.getWeightEntries(),
          localRepository.getNotifications(),
        ]);

        if (!active) return;
        setProfile(loadedProfile);
        setFoods(loadedFoods);
        setFavoriteFoodIds(favFoods);
        setRecentSearches(recent);
        setDiaryEntries(loadedDiary);
        setSavedMeals(loadedSavedMeals);
        setRecipes(loadedRecipes);
        setFavoriteRecipeIds(favRecipes);
        setCollections(loadedCollections);
        setMealPlans(loadedPlans);
        setPlanTemplates(loadedTemplates);
        setGroceries(loadedGroceries);
        setHydrationEntries(loadedHydration);
        setWeightEntries(loadedWeights);
        setNotifications(loadedNotifications);

        const status = await getCurrentSyncStatus(user);
        if (active) setSyncStatus(status);
      } catch (err) {
        console.error('Failed to hydrate IndexedDB state:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    hydrate();
    return () => {
      active = false;
    };
  }, [user]);

  const foodMap = useMemo(() => new Map(foods.map((f) => [f.id, f])), [foods]);

  const openQuickLog = useCallback(
    (mealCategory: MealCategory = 'breakfast', date?: string) => {
      setQuickLog({
        open: true,
        mealCategory,
        date: date ?? selectedDate,
      });
    },
    [selectedDate]
  );

  const closeQuickLog = useCallback(() => {
    setQuickLog((prev) => ({ ...prev, open: false }));
  }, []);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      const next: UserProfile = {
        ...profile,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      setProfile(next);
      await localRepository.saveProfile(next);
      await refreshSyncStatus();
    },
    [profile, refreshSyncStatus]
  );

  const logFoodToDiary = useCallback(
    async (params: {
      food: FoodRecord;
      date: string;
      mealCategory: MealCategory;
      servingSize: number;
      servingUnit: string;
      quantity: number;
      notes?: string;
      recipeId?: string;
    }) => {
      const now = new Date().toISOString();
      const singleServing = computeFoodNutritionForServing(
        params.food,
        params.servingSize,
        params.servingUnit,
        1
      );
      const totalServing = computeFoodNutritionForServing(
        params.food,
        params.servingSize,
        params.servingUnit,
        params.quantity
      );

      const entry: DiaryEntry = {
        id: generateId('diary'),
        userId: user.uid,
        date: params.date,
        time: getCurrentTimeHHMM(),
        mealCategory: params.mealCategory,
        foodId: params.food.id,
        foodName: params.food.name,
        brand: params.food.brand,
        source: params.food.source,
        verificationStatus: params.food.verificationStatus,
        isEstimate: params.food.isEstimate,
        quantity: params.quantity,
        servingSize: params.servingSize,
        servingUnit: params.servingUnit,
        baseNutrientsPerServing: singleServing.nutrients,
        nutrients: totalServing.nutrients,
        recipeId: params.recipeId,
        notes: params.notes,
        createdAt: now,
        updatedAt: now,
      };

      await localRepository.saveDiaryEntry(entry);
      setDiaryEntries((prev) => [...prev, entry]);
      await refreshSyncStatus();
      notifyToast(`Added ${params.food.name} to ${params.mealCategory}`, 'success');
      return entry;
    },
    [user.uid, refreshSyncStatus, notifyToast]
  );

  const updateDiaryEntryQuantity = useCallback(
    async (entryId: string, quantity: number) => {
      const target = diaryEntries.find((e) => e.id === entryId);
      if (!target) return;
      const updated = recalculateDiaryEntry(target, quantity);
      await localRepository.saveDiaryEntry(updated);
      setDiaryEntries((prev) => prev.map((e) => (e.id === entryId ? updated : e)));
      await refreshSyncStatus();
    },
    [diaryEntries, refreshSyncStatus]
  );

  const moveDiaryEntryMeal = useCallback(
    async (entryId: string, mealCategory: MealCategory) => {
      const target = diaryEntries.find((e) => e.id === entryId);
      if (!target) return;
      const updated: DiaryEntry = {
        ...target,
        mealCategory,
        updatedAt: new Date().toISOString(),
      };
      await localRepository.saveDiaryEntry(updated);
      setDiaryEntries((prev) => prev.map((e) => (e.id === entryId ? updated : e)));
    },
    [diaryEntries]
  );

  const deleteDiaryEntry = useCallback(
    async (entryId: string) => {
      await localRepository.deleteDiaryEntry(entryId);
      setDiaryEntries((prev) => prev.filter((e) => e.id !== entryId));
      await refreshSyncStatus();
      notifyToast('Diary entry removed', 'info');
    },
    [refreshSyncStatus, notifyToast]
  );

  const duplicateDiaryEntry = useCallback(
    async (entry: DiaryEntry, targetDate?: string, targetMeal?: MealCategory) => {
      const now = new Date().toISOString();
      const copy: DiaryEntry = {
        ...entry,
        id: generateId('diary'),
        date: targetDate ?? entry.date,
        mealCategory: targetMeal ?? entry.mealCategory,
        time: getCurrentTimeHHMM(),
        createdAt: now,
        updatedAt: now,
      };
      await localRepository.saveDiaryEntry(copy);
      setDiaryEntries((prev) => [...prev, copy]);
      notifyToast(`Duplicated ${entry.foodName}`, 'success');
    },
    [notifyToast]
  );

  const copyPreviousDayToDate = useCallback(
    async (fromDate: string, toDate: string) => {
      const sourceEntries = diaryEntries.filter((e) => e.date === fromDate);
      if (sourceEntries.length === 0) return 0;
      const now = new Date().toISOString();
      const clones: DiaryEntry[] = sourceEntries.map((e) => ({
        ...e,
        id: generateId('diary'),
        date: toDate,
        createdAt: now,
        updatedAt: now,
      }));
      await localRepository.saveDiaryEntriesBatch(clones);
      setDiaryEntries((prev) => [...prev, ...clones]);
      notifyToast(`Copied ${clones.length} entries to ${toDate}`, 'success');
      return clones.length;
    },
    [diaryEntries, notifyToast]
  );

  const saveCustomFood = useCallback(
    async (food: FoodRecord) => {
      await localRepository.saveCustomFood(food);
      setFoods((prev) => {
        const exists = prev.some((f) => f.id === food.id);
        return exists ? prev.map((f) => (f.id === food.id ? food : f)) : [food, ...prev];
      });
      notifyToast(`Saved "${food.name}" to your local catalog`, 'success');
    },
    [notifyToast]
  );

  const deleteCustomFood = useCallback(
    async (foodId: string) => {
      await localRepository.deleteCustomFood(foodId);
      setFoods((prev) => prev.filter((f) => f.id !== foodId));
      notifyToast('Custom food removed', 'info');
    },
    [notifyToast]
  );

  const toggleFavoriteFood = useCallback(async (foodId: string) => {
    const next = await localRepository.toggleFavoriteFood(foodId);
    setFavoriteFoodIds(next);
  }, []);

  const recordSearchQuery = useCallback(async (query: string) => {
    const next = await localRepository.addRecentSearch(query);
    setRecentSearches(next);
  }, []);

  const saveMealTemplate = useCallback(
    async (name: string, mealCategory: MealCategory, entries: DiaryEntry[]) => {
      const now = new Date().toISOString();
      const meal: SavedMeal = {
        id: generateId('meal'),
        userId: user.uid,
        name: name.trim(),
        defaultCategory: mealCategory,
        items: entries.map((e) => ({
          foodId: e.foodId,
          foodName: e.foodName,
          brand: e.brand,
          quantity: e.quantity,
          servingSize: e.servingSize,
          servingUnit: e.servingUnit,
          baseNutrientsPerServing: e.baseNutrientsPerServing,
          source: e.source,
          verificationStatus: e.verificationStatus,
          isEstimate: e.isEstimate,
        })),
        createdAt: now,
        updatedAt: now,
      };
      await localRepository.saveMealTemplate(meal);
      setSavedMeals((prev) => [...prev, meal]);
      notifyToast(`Saved meal template "${meal.name}"`, 'success');
    },
    [user.uid, notifyToast]
  );

  const applySavedMealToDiary = useCallback(
    async (meal: SavedMeal, date: string, mealCategory: MealCategory) => {
      const now = new Date().toISOString();
      const newEntries: DiaryEntry[] = meal.items.map((item) => {
        const scaled = recalculateDiaryEntry(
          {
            id: generateId('diary'),
            userId: user.uid,
            date,
            time: getCurrentTimeHHMM(),
            mealCategory,
            foodId: item.foodId,
            foodName: item.foodName,
            brand: item.brand,
            source: item.source,
            verificationStatus: item.verificationStatus,
            isEstimate: item.isEstimate,
            quantity: item.quantity,
            servingSize: item.servingSize,
            servingUnit: item.servingUnit,
            baseNutrientsPerServing: item.baseNutrientsPerServing,
            nutrients: item.baseNutrientsPerServing,
            createdAt: now,
            updatedAt: now,
          },
          item.quantity
        );
        return scaled;
      });
      await localRepository.saveDiaryEntriesBatch(newEntries);
      setDiaryEntries((prev) => [...prev, ...newEntries]);
      notifyToast(`Logged "${meal.name}" (${newEntries.length} items)`, 'success');
    },
    [user.uid, notifyToast]
  );

  const deleteSavedMeal = useCallback(async (mealId: string) => {
    await localRepository.deleteSavedMeal(mealId);
    setSavedMeals((prev) => prev.filter((m) => m.id !== mealId));
  }, []);

  const saveRecipe = useCallback(
    async (recipe: Recipe) => {
      await localRepository.saveRecipe(recipe);
      setRecipes((prev) => {
        const exists = prev.some((r) => r.id === recipe.id);
        return exists ? prev.map((r) => (r.id === recipe.id ? recipe : r)) : [recipe, ...prev];
      });
      notifyToast(`Saved recipe "${recipe.title}"`, 'success');
    },
    [notifyToast]
  );

  const deleteRecipe = useCallback(
    async (recipeId: string) => {
      await localRepository.deleteRecipe(recipeId);
      setRecipes((prev) => prev.filter((r) => r.id !== recipeId));
      notifyToast('Recipe deleted', 'info');
    },
    [notifyToast]
  );

  const toggleFavoriteRecipe = useCallback(async (recipeId: string) => {
    const next = await localRepository.toggleFavoriteRecipe(recipeId);
    setFavoriteRecipeIds(next);
  }, []);

  const saveCollection = useCallback(async (collection: RecipeCollection) => {
    await localRepository.saveCollection(collection);
    setCollections((prev) => [...prev.filter((c) => c.id !== collection.id), collection]);
  }, []);

  const logRecipeToDiary = useCallback(
    async (recipe: Recipe, servings: number, date: string, mealCategory: MealCategory) => {
      const { calculateRecipeNutrition } = await import('../../calculations/nutrition/nutritionEngine');
      const summary = calculateRecipeNutrition(recipe, foodMap);
      const now = new Date().toISOString();
      const entry: DiaryEntry = {
        id: generateId('diary'),
        userId: user.uid,
        date,
        time: getCurrentTimeHHMM(),
        mealCategory,
        foodId: recipe.id,
        foodName: recipe.title,
        source: 'recipe_calculated',
        verificationStatus: 'ingredient_estimated',
        isEstimate: true,
        quantity: servings,
        servingSize: 1,
        servingUnit: 'serving',
        baseNutrientsPerServing: summary.perServingNutrients,
        nutrients: summary.perServingNutrients,
        recipeId: recipe.id,
        notes:
          summary.missingIngredientCount > 0
            ? `Calculated from ingredients (${summary.missingIngredientCount} ingredient(s) lacked nutrition data).`
            : 'Calculated from recipe ingredients.',
        createdAt: now,
        updatedAt: now,
      };
      const scaled = recalculateDiaryEntry(entry, servings);
      await localRepository.saveDiaryEntry(scaled);
      setDiaryEntries((prev) => [...prev, scaled]);
      notifyToast(`Logged ${servings} serving(s) of "${recipe.title}"`, 'success');
    },
    [foodMap, user.uid, notifyToast]
  );

  const addRecipeIngredientsToGroceries = useCallback(
    async (recipe: Recipe, servingsMultiplier = 1) => {
      const now = new Date().toISOString();
      const incoming: GroceryItem[] = recipe.ingredients.map((ing) => ({
        id: generateId('groc'),
        userId: user.uid,
        name: ing.name,
        quantity: Math.round(ing.quantity * servingsMultiplier * 100) / 100,
        unit: ing.unit,
        category: ing.groceryCategory,
        purchased: false,
        sourceRecipeId: recipe.id,
        notes: `From ${recipe.title}`,
        createdAt: now,
        updatedAt: now,
      }));
      const merged = mergeGroceryItems(groceries, incoming);
      await localRepository.saveGroceries(merged);
      setGroceries(merged);
      notifyToast(`Added ingredients from "${recipe.title}" to grocery list`, 'success');
      return incoming.length;
    },
    [groceries, user.uid, notifyToast]
  );

  const saveMealPlan = useCallback(
    async (entry: MealPlanEntry) => {
      await localRepository.saveMealPlan(entry);
      setMealPlans((prev) => {
        const exists = prev.some((p) => p.id === entry.id);
        return exists ? prev.map((p) => (p.id === entry.id ? entry : p)) : [...prev, entry];
      });
    },
    []
  );

  const deleteMealPlan = useCallback(async (entryId: string) => {
    await localRepository.deleteMealPlan(entryId);
    setMealPlans((prev) => prev.filter((p) => p.id !== entryId));
  }, []);

  const convertPlanToDiary = useCallback(
    async (plan: MealPlanEntry) => {
      const now = new Date().toISOString();
      const entry: DiaryEntry = {
        id: generateId('diary'),
        userId: user.uid,
        date: plan.date,
        time: getCurrentTimeHHMM(),
        mealCategory: plan.mealCategory,
        foodId: plan.foodId || plan.recipeId || plan.id,
        foodName: plan.title,
        source: plan.recipeId ? 'recipe_calculated' : 'local_reference_sample',
        verificationStatus: 'ingredient_estimated',
        isEstimate: plan.isEstimate,
        quantity: plan.servings,
        servingSize: 1,
        servingUnit: 'serving',
        baseNutrientsPerServing: plan.estimatedNutrients,
        nutrients: plan.estimatedNutrients,
        recipeId: plan.recipeId,
        notes: 'Logged from meal plan',
        createdAt: now,
        updatedAt: now,
      };
      await localRepository.saveDiaryEntry(entry);
      const updatedPlan: MealPlanEntry = {
        ...plan,
        convertedToDiaryAt: now,
        updatedAt: now,
      };
      await localRepository.saveMealPlan(updatedPlan);
      setDiaryEntries((prev) => [...prev, entry]);
      setMealPlans((prev) => prev.map((p) => (p.id === plan.id ? updatedPlan : p)));
      notifyToast(`Logged "${plan.title}" to ${plan.date} diary`, 'success');
    },
    [user.uid, notifyToast]
  );

  const savePlanTemplate = useCallback(
    async (name: string, weekDates: string[]) => {
      const items = mealPlans
        .filter((p) => weekDates.includes(p.date))
        .map((p) => ({
          dayOffset: Math.max(0, weekDates.indexOf(p.date)),
          mealCategory: p.mealCategory,
          title: p.title,
          recipeId: p.recipeId,
          foodId: p.foodId,
          servings: p.servings,
          estimatedNutrients: p.estimatedNutrients,
          isEstimate: p.isEstimate,
        }));
      const template: MealPlanTemplate = {
        id: generateId('ptpl'),
        userId: user.uid,
        name: name.trim(),
        items,
        createdAt: new Date().toISOString(),
      };
      await localRepository.savePlanTemplate(template);
      setPlanTemplates((prev) => [...prev, template]);
      notifyToast(`Saved weekly template "${template.name}"`, 'success');
    },
    [mealPlans, user.uid, notifyToast]
  );

  const applyPlanTemplate = useCallback(
    async (template: MealPlanTemplate, weekStartDate: string) => {
      const { addDaysISO } = await import('../../utils/dateUtils');
      const now = new Date().toISOString();
      const created: MealPlanEntry[] = template.items.map((item) => ({
        id: generateId('plan'),
        userId: user.uid,
        date: addDaysISO(weekStartDate, item.dayOffset),
        mealCategory: item.mealCategory,
        title: item.title,
        recipeId: item.recipeId,
        foodId: item.foodId,
        servings: item.servings,
        estimatedNutrients: item.estimatedNutrients,
        isEstimate: item.isEstimate,
        createdAt: now,
        updatedAt: now,
      }));
      for (const p of created) {
        await localRepository.saveMealPlan(p);
      }
      setMealPlans((prev) => [...prev, ...created]);
      notifyToast(`Applied template "${template.name}"`, 'success');
    },
    [user.uid, notifyToast]
  );

  const generateGroceriesFromWeekPlan = useCallback(
    async (weekDates: string[]) => {
      const plans = mealPlans.filter((p) => weekDates.includes(p.date) && p.recipeId);
      const now = new Date().toISOString();
      const incoming: GroceryItem[] = [];
      for (const p of plans) {
        const recipe = recipes.find((r) => r.id === p.recipeId);
        if (!recipe) continue;
        const mult = p.servings / Math.max(1, recipe.servings);
        for (const ing of recipe.ingredients) {
          incoming.push({
            id: generateId('groc'),
            userId: user.uid,
            name: ing.name,
            quantity: Math.round(ing.quantity * mult * 100) / 100,
            unit: ing.unit,
            category: ing.groceryCategory,
            purchased: false,
            sourceRecipeId: recipe.id,
            sourcePlanDate: p.date,
            notes: `Meal plan (${p.date})`,
            createdAt: now,
            updatedAt: now,
          });
        }
      }
      if (incoming.length === 0) {
        notifyToast('No planned recipes found in this week to extract ingredients from.', 'info');
        return 0;
      }
      const merged = mergeGroceryItems(groceries, incoming);
      await localRepository.saveGroceries(merged);
      setGroceries(merged);
      notifyToast(`Added ${incoming.length} planned recipe ingredients to Groceries`, 'success');
      return incoming.length;
    },
    [mealPlans, recipes, groceries, user.uid, notifyToast]
  );

  const addGroceryItem = useCallback(
    async (item: Omit<GroceryItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const newItem: GroceryItem = {
        ...item,
        id: generateId('groc'),
        userId: user.uid,
        createdAt: now,
        updatedAt: now,
      };
      const merged = mergeGroceryItems(groceries, [newItem]);
      await localRepository.saveGroceries(merged);
      setGroceries(merged);
    },
    [groceries, user.uid]
  );

  const toggleGroceryPurchased = useCallback(
    async (itemId: string) => {
      const next = groceries.map((g) =>
        g.id === itemId ? { ...g, purchased: !g.purchased, updatedAt: new Date().toISOString() } : g
      );
      await localRepository.saveGroceries(next);
      setGroceries(next);
    },
    [groceries]
  );

  const deleteGroceryItem = useCallback(
    async (itemId: string) => {
      const next = groceries.filter((g) => g.id !== itemId);
      await localRepository.saveGroceries(next);
      setGroceries(next);
    },
    [groceries]
  );

  const clearPurchasedGroceries = useCallback(async () => {
    const next = groceries.filter((g) => !g.purchased);
    await localRepository.saveGroceries(next);
    setGroceries(next);
    notifyToast('Cleared purchased items', 'info');
  }, [groceries, notifyToast]);

  const logHydration = useCallback(
    async (amountMl: number, date?: string, containerLabel?: string) => {
      const entry: HydrationEntry = {
        id: generateId('hyd'),
        userId: user.uid,
        date: date ?? selectedDate,
        time: getCurrentTimeHHMM(),
        amountMl,
        containerLabel,
        createdAt: new Date().toISOString(),
      };
      await localRepository.saveHydrationEntry(entry);
      setHydrationEntries((prev) => [...prev, entry]);
      notifyToast(`Logged ${amountMl} ml water`, 'success');
    },
    [user.uid, selectedDate, notifyToast]
  );

  const deleteHydrationEntry = useCallback(async (entryId: string) => {
    await localRepository.deleteHydrationEntry(entryId);
    setHydrationEntries((prev) => prev.filter((h) => h.id !== entryId));
  }, []);

  const logWeight = useCallback(
    async (entry: Omit<WeightEntry, 'id' | 'userId' | 'createdAt'>) => {
      const full: WeightEntry = {
        ...entry,
        id: generateId('wt'),
        userId: user.uid,
        createdAt: new Date().toISOString(),
      };
      await localRepository.saveWeightEntry(full);
      setWeightEntries((prev) => [...prev, full]);
      notifyToast('Progress measurement saved', 'success');
    },
    [user.uid, notifyToast]
  );

  const deleteWeightEntry = useCallback(async (entryId: string) => {
    await localRepository.deleteWeightEntry(entryId);
    setWeightEntries((prev) => prev.filter((w) => w.id !== entryId));
  }, []);

  const markNotificationsRead = useCallback(async () => {
    await localRepository.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const exportUserDataJson = useCallback(async () => {
    const bundle = await localRepository.exportAllData(user.uid);
    return JSON.stringify(bundle, null, 2);
  }, [user.uid]);

  const resetAllLocalData = useCallback(async () => {
    await localRepository.clearAllData();
    const freshProfile = createDefaultUserProfile(user.uid);
    await localRepository.saveProfile(freshProfile);
    const [freshFoods, freshRecipes] = await Promise.all([
      localRepository.getAllFoods(),
      localRepository.getRecipes(),
    ]);
    setProfile(freshProfile);
    setFoods(freshFoods);
    setFavoriteFoodIds([]);
    setRecentSearches([]);
    setDiaryEntries([]);
    setSavedMeals([]);
    setRecipes(freshRecipes);
    setFavoriteRecipeIds([]);
    setCollections([]);
    setMealPlans([]);
    setPlanTemplates([]);
    setGroceries([]);
    setHydrationEntries([]);
    setWeightEntries([]);
    setNotifications([]);
    notifyToast('All local user records cleared', 'info');
  }, [user.uid, notifyToast]);

  const value: AppContextValue = {
    loading,
    route,
    navigate,
    selectedDate,
    setSelectedDate,
    user,
    profile,
    syncStatus,
    foods,
    foodMap,
    favoriteFoodIds,
    recentSearches,
    diaryEntries,
    savedMeals,
    recipes,
    favoriteRecipeIds,
    collections,
    mealPlans,
    planTemplates,
    groceries,
    hydrationEntries,
    weightEntries,
    notifications,
    toasts,
    quickLog,
    onboardingOpen,
    setOnboardingOpen,
    openQuickLog,
    closeQuickLog,
    notifyToast,
    updateProfile,
    logFoodToDiary,
    updateDiaryEntryQuantity,
    moveDiaryEntryMeal,
    deleteDiaryEntry,
    duplicateDiaryEntry,
    copyPreviousDayToDate,
    saveCustomFood,
    deleteCustomFood,
    toggleFavoriteFood,
    recordSearchQuery,
    saveMealTemplate,
    applySavedMealToDiary,
    deleteSavedMeal,
    saveRecipe,
    deleteRecipe,
    toggleFavoriteRecipe,
    saveCollection,
    logRecipeToDiary,
    addRecipeIngredientsToGroceries,
    saveMealPlan,
    deleteMealPlan,
    convertPlanToDiary,
    savePlanTemplate,
    applyPlanTemplate,
    generateGroceriesFromWeekPlan,
    addGroceryItem,
    toggleGroceryPurchased,
    deleteGroceryItem,
    clearPurchasedGroceries,
    logHydration,
    deleteHydrationEntry,
    logWeight,
    deleteWeightEntry,
    markNotificationsRead,
    exportUserDataJson,
    resetAllLocalData,
    refreshSyncStatus,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
