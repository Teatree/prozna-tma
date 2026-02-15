import { useQuery } from "@tanstack/react-query";

export type PolymarketCategory = {
  id: string;
  label: string;
  slug: string;
  parentCategory?: string;
};

export default function useCategories() {
  return useQuery({
    queryKey: ["polymarket-categories"],
    queryFn: async (): Promise<PolymarketCategory[]> => {
      const response = await fetch("/api/polymarket/categories");

      if (!response.ok) {
        throw new Error("Failed to fetch categories");
      }

      const data = await response.json();
      
      // Handle error response
      if (data.error) {
        throw new Error(data.error);
      }
      
      // Ensure we return an array
      if (!Array.isArray(data)) {
        console.error("Categories response is not an array:", data);
        return [];
      }

      return data;
    },
    staleTime: 1000 * 60 * 60, // 1 hour
    retry: 2,
  });
}
