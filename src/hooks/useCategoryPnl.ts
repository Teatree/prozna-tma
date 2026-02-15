import { useQuery } from "@tanstack/react-query";

export interface CategoryPnl {
  category: string;
  pnl: number;
  volume: number;
  rank: number | null;
}

const CATEGORIES = [
  "SPORTS",
  "POLITICS",
  "CRYPTO",
  "ECONOMICS",
  "TECH",
  "FINANCE",
  "CULTURE",
  "MENTIONS",
  "WEATHER",
] as const;

export default function useCategoryPnl(walletAddress: string | undefined) {
  return useQuery({
    queryKey: ["category-pnl", walletAddress],
    queryFn: async (): Promise<CategoryPnl[]> => {
      if (!walletAddress) return [];

      const results = await Promise.all(
        CATEGORIES.map(async (category) => {
          try {
            const resp = await fetch(
              `https://data-api.polymarket.com/v1/leaderboard?user=${walletAddress}&timePeriod=ALL&category=${category}`
            );
            if (!resp.ok) return null;
            const data = await resp.json();
            if (!data?.[0]) return { category, pnl: 0, volume: 0, rank: null };
            const pnl = parseFloat(data[0].pnl);
            const vol = parseFloat(data[0].vol || "0");
            const rank = data[0].rank ? parseInt(data[0].rank) : null;
            return { category, pnl: isNaN(pnl) ? 0 : pnl, volume: isNaN(vol) ? 0 : vol, rank };
          } catch {
            return { category, pnl: 0, volume: 0, rank: null };
          }
        })
      );

      return (results.filter(r => r !== null) as CategoryPnl[]).sort((a, b) => b.pnl - a.pnl);
    },
    enabled: !!walletAddress,
    staleTime: 300_000, // 5 minutes
  });
}
