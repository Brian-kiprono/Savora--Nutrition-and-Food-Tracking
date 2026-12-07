import {
  queryOpenFoodFacts,
  queryUsdaFoodDataCentral,
} from '../../server/foodProviders';

interface ApiRequest {
  query?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const rawQ = req.query?.q;
  const q = (Array.isArray(rawQ) ? rawQ[0] : rawQ || '').trim().slice(0, 120);
  if (q.length < 2) {
    res.status(400).json({ error: 'Query must be at least 2 characters.' });
    return;
  }

  const userAgent =
    process.env.OPEN_FOOD_FACTS_USER_AGENT?.trim() || 'SavoraNutritionPlatform/1.0';
  const usdaKey = process.env.USDA_FDC_API_KEY;

  const [offRes, usdaRes] = await Promise.all([
    queryOpenFoodFacts(q, userAgent),
    queryUsdaFoodDataCentral(q, usdaKey),
  ]);

  res.status(200).json({
    results: [...usdaRes.items, ...offRes.items],
    providers: {
      openFoodFacts: {
        available: offRes.available,
        count: offRes.items.length,
        error: offRes.error,
      },
      usdaFdc: {
        configured: usdaRes.configured,
        available: usdaRes.available,
        count: usdaRes.items.length,
        error: usdaRes.error,
      },
    },
    cached: false,
  });
}
