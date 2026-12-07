import type { FoodRecord, NutrientProfile } from '../src/types/nutrition';

interface CachedSearch {
  expiresAt: number;
  data: unknown;
}

const serverCache = new Map<string, CachedSearch>();
const CACHE_TTL_MS = 10 * 60 * 1000;

function readNum(val: unknown): number | null {
  return typeof val === 'number' && Number.isFinite(val) ? Math.round(val * 100) / 100 : null;
}

function sanitizeHttpUrl(url?: unknown): string | undefined {
  if (typeof url !== 'string' || !url.trim()) return undefined;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function mapOffProduct(product: Record<string, unknown>): FoodRecord | null {
  const name =
    (typeof product.product_name === 'string' && product.product_name.trim()) ||
    (typeof product.generic_name === 'string' && product.generic_name.trim()) ||
    '';
  if (!name) return null;

  const nutriments = (product.nutriments as Record<string, unknown>) || {};
  const sodiumG = readNum(nutriments.sodium_100g);
  const nutrientsPerServing: NutrientProfile = {
    calories: readNum(nutriments['energy-kcal_100g']),
    proteinG: readNum(nutriments.proteins_100g),
    carbsG: readNum(nutriments.carbohydrates_100g),
    fatG: readNum(nutriments.fat_100g),
    fiberG: readNum(nutriments.fiber_100g),
    sugarG: readNum(nutriments.sugars_100g),
    saturatedFatG: readNum(nutriments['saturated-fat_100g']),
    sodiumMg: sodiumG !== null ? Math.round(sodiumG * 1000) : null,
    potassiumMg: readNum(nutriments.potassium_100g) !== null ? Math.round((readNum(nutriments.potassium_100g) ?? 0) * 1000) : null,
    calciumMg: readNum(nutriments.calcium_100g) !== null ? Math.round((readNum(nutriments.calcium_100g) ?? 0) * 1000) : null,
    ironMg: readNum(nutriments.iron_100g) !== null ? Math.round((readNum(nutriments.iron_100g) ?? 0) * 1000 * 10) / 10 : null,
    vitaminCMg: readNum(nutriments['vitamin-c_100g']) !== null ? Math.round((readNum(nutriments['vitamin-c_100g']) ?? 0) * 1000 * 10) / 10 : null,
  };

  const allergensTags = Array.isArray(product.allergens_tags)
    ? (product.allergens_tags as string[]).map((t) =>
        t.replace(/^en:/, '').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
      )
    : [];

  const code = typeof product.code === 'string' ? product.code : String(product._id || Math.random());

  return {
    id: `off_${code}`,
    name,
    brand: typeof product.brands === 'string' && product.brands.trim() ? product.brands.split(',')[0].trim() : undefined,
    cuisine: 'Packaged / Global',
    category: 'packaged',
    source: 'open_food_facts',
    verificationStatus: 'external_verified',
    barcode: typeof product.code === 'string' ? product.code : undefined,
    imageUrl: sanitizeHttpUrl(product.image_front_small_url || product.image_url),
    servingSize: 100,
    servingUnit: 'g',
    servingGramWeight: 100,
    nutrientsPerServing,
    ingredientsText:
      typeof product.ingredients_text === 'string' && product.ingredients_text.trim()
        ? product.ingredients_text.slice(0, 600)
        : undefined,
    allergens: allergensTags,
    isEstimate: false,
    notes: 'Per 100g Open Food Facts record. Missing micronutrients remain blank.',
    lastUpdatedAt: new Date().toISOString(),
  };
}

export async function queryOpenFoodFacts(
  query: string,
  userAgent: string
): Promise<{ available: boolean; items: FoodRecord[]; error?: string }> {
  const cacheKey = `off:${query.toLowerCase()}`;
  const cached = serverCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { available: true, items: cached.data as FoodRecord[] };
  }

  try {
    const url = new URL('https://world.openfoodfacts.org/cgi/search.pl');
    url.searchParams.set('search_terms', query);
    url.searchParams.set('search_simple', '1');
    url.searchParams.set('action', 'process');
    url.searchParams.set('json', '1');
    url.searchParams.set('page_size', '12');
    url.searchParams.set(
      'fields',
      'code,product_name,generic_name,brands,nutriments,ingredients_text,allergens_tags,image_front_small_url'
    );

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': userAgent },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return { available: false, items: [], error: `Open Food Facts HTTP ${res.status}` };
    }

    const payload = (await res.json()) as { products?: Array<Record<string, unknown>> };
    const mapped = (payload.products ?? [])
      .map(mapOffProduct)
      .filter((item): item is FoodRecord => item !== null);

    serverCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data: mapped });
    return { available: true, items: mapped };
  } catch (err) {
    return {
      available: false,
      items: [],
      error: err instanceof Error ? err.message : 'Open Food Facts unreachable',
    };
  }
}

export async function lookupOpenFoodFactsBarcode(
  barcode: string,
  userAgent: string
): Promise<{ found: boolean; food?: FoodRecord; error?: string }> {
  const cleanCode = barcode.replace(/[^0-9A-Za-z]/g, '');
  if (!cleanCode) return { found: false, error: 'Invalid barcode' };

  const cacheKey = `off_barcode:${cleanCode}`;
  const cached = serverCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data as { found: boolean; food?: FoodRecord };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleanCode)}.json`,
      {
        headers: { 'User-Agent': userAgent },
        signal: controller.signal,
      }
    );
    clearTimeout(timeout);

    if (!res.ok) {
      return { found: false, error: `Barcode API HTTP ${res.status}` };
    }
    const payload = (await res.json()) as { status?: number; product?: Record<string, unknown> };
    if (payload.status !== 1 || !payload.product) {
      return { found: false };
    }
    const mapped = mapOffProduct(payload.product);
    if (!mapped) return { found: false };

    const result = { found: true, food: mapped };
    serverCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data: result });
    return result;
  } catch (err) {
    return {
      found: false,
      error: err instanceof Error ? err.message : 'Barcode service unavailable',
    };
  }
}

interface UsdaFoodNutrient {
  nutrientId?: number;
  nutrientName?: string;
  unitName?: string;
  value?: number;
}

export async function queryUsdaFoodDataCentral(
  query: string,
  apiKey?: string
): Promise<{ configured: boolean; available: boolean; items: FoodRecord[]; error?: string }> {
  if (!apiKey || !apiKey.trim()) {
    return { configured: false, available: false, items: [] };
  }

  const cacheKey = `usda:${query.toLowerCase()}`;
  const cached = serverCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { configured: true, available: true, items: cached.data as FoodRecord[] };
  }

  try {
    const url = new URL('https://api.nal.usda.gov/fdc/v1/foods/search');
    url.searchParams.set('api_key', apiKey.trim());
    url.searchParams.set('query', query);
    url.searchParams.set('pageSize', '10');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url.toString(), { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) {
      return {
        configured: true,
        available: false,
        items: [],
        error: `USDA FDC HTTP ${res.status}`,
      };
    }

    const payload = (await res.json()) as {
      foods?: Array<{
        fdcId: number;
        description: string;
        brandOwner?: string;
        dataType?: string;
        ingredients?: string;
        foodNutrients?: UsdaFoodNutrient[];
      }>;
    };

    const items: FoodRecord[] = (payload.foods ?? []).map((f) => {
      const getById = (id: number): number | null => {
        const found = f.foodNutrients?.find((n) => n.nutrientId === id);
        return found && typeof found.value === 'number' && Number.isFinite(found.value)
          ? Math.round(found.value * 100) / 100
          : null;
      };
      return {
        id: `usda_${f.fdcId}`,
        name: f.description,
        brand: f.brandOwner || undefined,
        cuisine: 'USDA Reference',
        category: f.brandOwner ? 'branded' : 'generic',
        source: 'usda_fdc',
        verificationStatus: 'external_verified',
        servingSize: 100,
        servingUnit: 'g',
        servingGramWeight: 100,
        nutrientsPerServing: {
          calories: getById(1008),
          proteinG: getById(1003),
          carbsG: getById(1005),
          fatG: getById(1004),
          fiberG: getById(1079),
          sugarG: getById(2000),
          sodiumMg: getById(1093),
          potassiumMg: getById(1092),
          calciumMg: getById(1087),
          ironMg: getById(1089),
          vitaminCMg: getById(1162),
          vitaminAMcg: getById(1106),
          vitaminDMcg: getById(1114),
          vitaminB12Mcg: getById(1178),
        },
        ingredientsText: f.ingredients || undefined,
        allergens: [],
        isEstimate: false,
        notes: `USDA FoodData Central (${f.dataType ?? 'Reference'}) per 100g.`,
        lastUpdatedAt: new Date().toISOString(),
      };
    });

    serverCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data: items });
    return { configured: true, available: true, items };
  } catch (err) {
    return {
      configured: true,
      available: false,
      items: [],
      error: err instanceof Error ? err.message : 'USDA FDC unavailable',
    };
  }
}
