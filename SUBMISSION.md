# RugPulse AI — Superteam Submission

RugPulse AI is a real-time Solana token radar built with Birdeye Data.

It scans fresh token launches, compares them against live trending activity, enriches them with Birdeye token security signals, and converts the data into a simple trader verdict: WATCH, SPECULATIVE, DANGER, or AVOID.

## Birdeye endpoints used

- `/defi/v2/tokens/new_listing` — fresh token discovery
- `/defi/token_trending` — market attention and momentum reference
- `/defi/token_security` — risk and security enrichment
- `/defi/price` — price checks for individual token pages/function testing

## Why it is useful

New Solana launches move fast, but most dashboards show raw lists with no prioritization. RugPulse compresses multiple Birdeye data streams into a clear risk/momentum score so users can avoid obvious danger while spotting early momentum faster.

## Technical depth

- Netlify Functions proxy to avoid CORS and protect the Birdeye key
- Server-side 45-second cache for speed and lower API waste
- Multi-endpoint token normalization
- Momentum/Safety/Freshness scoring engine
- Security flag handling
- Token logos/icons when returned by Birdeye
- Mobile-ready trading terminal interface
