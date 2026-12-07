import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  lookupOpenFoodFactsBarcode,
  queryOpenFoodFacts,
  queryUsdaFoodDataCentral,
} from './server/foodProviders';

dotenv.config({ path: '.env.local' });
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Lightweight per-IP sliding window rate limiter for external food proxy routes
const rateLimits = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(ip: string, maxRequests = 40, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateLimits.get(ip);
  if (!entry || entry.resetAt <= now) {
    rateLimits.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  // Security headers compatible with iframe preview & production hosting
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (IS_PROD) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      environment: IS_PROD ? 'production' : 'development',
      providers: {
        openFoodFacts: { configured: true, requiresKey: false },
        usdaFdc: { configured: Boolean(process.env.USDA_FDC_API_KEY?.trim()), requiresKey: true },
      },
    });
  });

  app.get('/api/foods/search', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Rate limit exceeded. Please pause briefly before searching again.' });
      return;
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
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

    const combined = [...usdaRes.items, ...offRes.items];
    res.json({
      results: combined,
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
  });

  app.get('/api/foods/barcode/:code', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Rate limit exceeded.' });
      return;
    }

    const code = String(req.params.code || '').replace(/[^0-9A-Za-z]/g, '').slice(0, 32);
    if (code.length < 6) {
      res.status(400).json({ found: false, error: 'Barcode must contain at least 6 characters.' });
      return;
    }

    const userAgent =
      process.env.OPEN_FOOD_FACTS_USER_AGENT?.trim() || 'SavoraNutritionPlatform/1.0';
    const result = await lookupOpenFoodFactsBarcode(code, userAgent);
    res.json(result);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { maxAge: '7d', index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Savora server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Savora server:', err);
  process.exit(1);
});
