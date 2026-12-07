import { lookupOpenFoodFactsBarcode } from '../../../server/foodProviders';

interface ApiRequest {
  query?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const rawCode = req.query?.code;
  const code = (Array.isArray(rawCode) ? rawCode[0] : rawCode || '')
    .replace(/[^0-9A-Za-z]/g, '')
    .slice(0, 32);

  if (code.length < 6) {
    res.status(400).json({ found: false, error: 'Barcode must contain at least 6 characters.' });
    return;
  }

  const userAgent =
    process.env.OPEN_FOOD_FACTS_USER_AGENT?.trim() || 'SavoraNutritionPlatform/1.0';
  const result = await lookupOpenFoodFactsBarcode(code, userAgent);
  res.status(200).json(result);
}
