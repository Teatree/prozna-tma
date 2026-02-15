export const QUERY_STALE_TIMES = {
  BALANCE: 5_000, // 5 seconds
  POSITIONS: 10_000, // 10 seconds
  MARKETS: 300_000, // 5 minutes
  ORDERS: 10_000, // 10 seconds
} as const;

export const QUERY_REFETCH_INTERVALS = {
  BALANCE: 15_000, // 15 seconds (was 3s) - balance doesn't change often
  POSITIONS: 15_000, // 15 seconds (was 5s)
  ORDERS: 10_000, // 10 seconds (was 3s)
} as const;

export const POLLING_DURATION = 30_000; // 30 seconds
export const POLLING_INTERVAL = 5_000; // 5 seconds (was 2s)
