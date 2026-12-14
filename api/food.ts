/**
 * USDA FoodData Central search, relayed so the API key stays on the server.
 * Like the coach relay, it only passes the request through; mapping the
 * nutrients happens client-side in `src/engine/usda.ts`, where it's tested.
 *
 * Set USDA_API_KEY in Vercel (free at api.data.gov/signup). Without it the
 * shared DEMO_KEY is used, which is heavily rate-limited — the response says
 * so, and the app tells you.
 */

interface FoodRequest {
  method?: string;
  query?: { q?: string | string[] };
}

interface FoodResponse {
  status: (code: number) => FoodResponse;
  json: (body: unknown) => void;
  setHeader?: (name: string, value: string) => void;
}

const FIELDS = ['fdcId', 'description', 'dataType', 'brandOwner', 'brandName', 'servingSize', 'servingSizeUnit', 'householdServingFullText'] as const;

export default async function handler(req: FoodRequest, res: FoodResponse): Promise<void> {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const raw = req.query?.q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, 100);
  if (!q) {
    res.status(400).json({ error: 'Missing search.' });
    return;
  }

  const key = process.env.USDA_API_KEY;
  const params = new URLSearchParams({
    api_key: key || 'DEMO_KEY',
    query: q,
    pageSize: '15',
    dataType: 'Foundation,SR Legacy,Survey (FNDDS),Branded',
  });

  try {
    const upstream = await fetch(`https://api.nal.usda.gov/fdc/v1/foods/search?${params}`);
    if (upstream.status === 429) {
      res.status(429).json({ error: key ? 'USDA rate limit reached — try again in a minute.' : 'The shared demo key is rate-limited. Add USDA_API_KEY in Vercel.', demo: !key });
      return;
    }
    if (!upstream.ok) {
      res.status(502).json({ error: `USDA error ${upstream.status}` });
      return;
    }
    const data = (await upstream.json()) as { foods?: Record<string, unknown>[] };
    const foods = (data.foods ?? []).map((f) => {
      const out: Record<string, unknown> = {};
      for (const k of FIELDS) if (f[k] !== undefined) out[k] = f[k];
      out.foodNutrients = ((f.foodNutrients as Record<string, unknown>[]) ?? []).map((n) => ({
        nutrientNumber: n.nutrientNumber,
        nutrientName: n.nutrientName,
        unitName: n.unitName,
        value: n.value,
      }));
      return out;
    });
    res.setHeader?.('Cache-Control', 's-maxage=86400');
    res.status(200).json({ foods, demo: !key });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Food search failed.' });
  }
}
