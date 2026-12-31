# Test seeds

Made-up data for development. It's never loaded in production, and nothing in [`base`](../base) may depend on it.

`players.json` has saved games to start from. Each one lists only what differs from a new game. Run `pnpm --filter @life-games/far-afield seed` to use the first, or put another's name after it.
