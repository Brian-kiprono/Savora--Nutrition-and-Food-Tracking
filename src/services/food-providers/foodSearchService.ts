import { FoodRecord } from '../../types/nutrition';

export interface ExternalFoodSearchResponse {
  results: FoodRecord[];
  providers: {
    openFoodFacts: { available: boolean; count: number; error?: string };
    usdaFdc: { configured: boolean; available: boolean; count: number; error?: string };
  };
  cached: boolean;
}

const searchCache = new Map<string, { timestamp: number; data: ExternalFoodSearchResponse }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

export function filterLocalFoods(
  foods: FoodRecord[],
  query: string,
  options?: {
    cuisine?: string;
    category?: string;
    excludeAllergens?: string[];
  }
): FoodRecord[] {
  const q = query.trim().toLowerCase();
  return foods.filter((food) => {
    if (options?.cuisine && options.cuisine !== 'all') {
      if ((food.cuisine ?? '').toLowerCase() !== options.cuisine.toLowerCase()) return false;
    }
    if (options?.category && options.category !== 'all') {
      if (food.category !== options.category) return false;
    }
    if (options?.excludeAllergens && options.excludeAllergens.length > 0) {
      const lowerExclude = options.excludeAllergens.map((a) => a.toLowerCase());
      if (food.allergens.some((a) => lowerExclude.includes(a.toLowerCase()))) return false;
    }
    if (!q) return true;
    return (
      food.name.toLowerCase().includes(q) ||
      (food.brand ?? '').toLowerCase().includes(q) ||
      (food.cuisine ?? '').toLowerCase().includes(q) ||
      (food.ingredientsText ?? '').toLowerCase().includes(q) ||
      (food.barcode ?? '').toLowerCase() === q
    );
  });
}

export async function searchExternalFoodProviders(
  query: string,
  signal?: AbortSignal
): Promise<ExternalFoodSearchResponse> {
  const q = query.trim();
  if (q.length < 2) {
    return {
      results: [],
      providers: {
        openFoodFacts: { available: true, count: 0 },
        usdaFdc: { configured: false, available: false, count: 0 },
      },
      cached: false,
    };
  }

  const cacheKey = q.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return { ...cached.data, cached: true };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      results: [],
      providers: {
        openFoodFacts: { available: false, count: 0, error: 'Offline mode — local catalog only' },
        usdaFdc: { configured: false, available: false, count: 0 },
      },
      cached: false,
    };
  }

  const res = await fetch(`/api/foods/search?q=${encodeURIComponent(q)}`, { signal });
  if (!res.ok) {
    throw new Error(`Food search request failed (${res.status})`);
  }
  const data = (await res.json()) as ExternalFoodSearchResponse;
  searchCache.set(cacheKey, { timestamp: Date.now(), data });
  return data;
}

export async function lookupFoodByBarcode(barcode: string): Promise<{
  found: boolean;
  food?: FoodRecord;
  error?: string;
}> {
  const cleaned = barcode.replace(/[^0-9A-Za-z]/g, '');
  if (cleaned.length < 6) {
    return { found: false, error: 'Enter a valid barcode (at least 6 digits).' };
  }
  const res = await fetch(`/api/foods/barcode/${encodeURIComponent(cleaned)}`);
  if (!res.ok) {
    return { found: false, error: `Barcode lookup failed (${res.status})` };
  }
  return (await res.json()) as { found: boolean; food?: FoodRecord; error?: string };
}
