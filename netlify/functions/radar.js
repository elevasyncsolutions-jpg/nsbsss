const { birdeye, json, listFrom, normalizeToken, securityRisk, computeScore, getApiKey } = require('./_birdeye');

let memoryCache = null;
let memoryCacheAt = 0;
const CACHE_MS = 45000;

function demoPayload(reason = 'Birdeye unavailable') {
  const sample = [
    { name: 'Meme Radar', symbol: 'RADAR', address: 'So11111111111111111111111111111111111111112', liquidity: 240000, volume24h: 920000, change24h: 41, rank: 7, logo: 'https://raw.githubusercontent.com/solana-labs/token-list/main/assets/mainnet/So11111111111111111111111111111111111111112/logo.png' },
    { name: 'Pulse Cat', symbol: 'PCAT', address: 'DemoToken222222222222222222222222222222222222', liquidity: 38000, volume24h: 180000, change24h: 26, rank: 19, logo: '' },
    { name: 'Risky Rocket', symbol: 'RUGX', address: 'DemoToken333333333333333333333333333333333333', liquidity: 2100, volume24h: 96000, change24h: 88, rank: 31, logo: '' },
    { name: 'Deep Liquidity', symbol: 'DLQ', address: 'DemoToken444444444444444444444444444444444444', liquidity: 510000, volume24h: 240000, change24h: 7, rank: 44, logo: '' },
  ];
  const tokens = sample.map((t, i) => {
    const sec = i === 2 ? { flags: ['mint authority', 'weak liquidity'] } : { flags: [] };
    return { ...t, ...computeScore(t, sec), isDemo: true };
  }).sort((a, b) => b.score - a.score);
  return { ok: true, mode: 'demo', reason, tokens, apiCalls: 0, generatedAt: new Date().toISOString() };
}

exports.handler = async function(event) {
  if (event.httpMethod === 'OPTIONS') return json(204, {});

  if (!getApiKey()) return json(200, demoPayload('Missing BIRDEYE_API_KEY in Netlify environment'));

  const now = Date.now();
  if (memoryCache && now - memoryCacheAt < CACHE_MS) {
    return json(200, { ...memoryCache, cached: true, cacheAgeMs: now - memoryCacheAt });
  }

  let apiCalls = 0;
  try {
    const [newListingRes, trendingRes] = await Promise.allSettled([
      birdeye('/defi/v2/tokens/new_listing', { limit: 16, meme_platform_enabled: true }, { timeoutMs: 6500 }).then(x => { apiCalls++; return x; }),
      birdeye('/defi/token_trending', { sort_by: 'rank', sort_type: 'asc', offset: 0, limit: 24 }, { timeoutMs: 6500 }).then(x => { apiCalls++; return x; }),
    ]);

    const fresh = newListingRes.status === 'fulfilled' ? listFrom(newListingRes.value) : [];
    const trending = trendingRes.status === 'fulfilled' ? listFrom(trendingRes.value) : [];

    const byAddress = new Map();
    [...trending, ...fresh].forEach(raw => {
      const token = normalizeToken(raw);
      if (!token.address) return;
      const old = byAddress.get(token.address) || {};
      byAddress.set(token.address, { ...old, ...token, raw: { ...old.raw, ...raw } });
    });

    let baseTokens = Array.from(byAddress.values()).filter(t => t.address).slice(0, 12);
    if (!baseTokens.length) return json(200, demoPayload('Birdeye returned no token list data'));

    const hydrated = await Promise.all(baseTokens.map(async (token, index) => {
      let sec = { flags: [], raw: {} };
      if (index < 8) {
        try {
          const s = await birdeye('/defi/token_security', { address: token.address }, { timeoutMs: 4200 });
          apiCalls++;
          sec = securityRisk(s);
        } catch (_) {}
      }
      return { ...token, ...computeScore(token, sec), securityRaw: sec.raw };
    }));

    const payload = {
      ok: true,
      mode: 'live',
      cached: false,
      apiCalls,
      endpoints: ['/defi/v2/tokens/new_listing', '/defi/token_trending', '/defi/token_security'],
      generatedAt: new Date().toISOString(),
      tokens: hydrated.sort((a, b) => b.score - a.score),
      sourceStatus: {
        newListing: newListingRes.status,
        trending: trendingRes.status,
      },
    };

    memoryCache = payload;
    memoryCacheAt = Date.now();
    return json(200, payload, { 'Cache-Control': 'public, max-age=20, stale-while-revalidate=45' });
  } catch (error) {
    return json(200, demoPayload(error.message || 'Live API failed'));
  }
};
