interface ApiRequest {
  query?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
}

export default function handler(_req: ApiRequest, res: ApiResponse) {
  res.status(200).json({
    status: 'ok',
    environment: 'serverless',
    providers: {
      openFoodFacts: { configured: true, requiresKey: false },
      usdaFdc: { configured: Boolean(process.env.USDA_FDC_API_KEY?.trim()), requiresKey: true },
    },
  });
}
