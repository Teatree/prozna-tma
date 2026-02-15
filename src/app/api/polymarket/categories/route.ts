import { NextResponse } from "next/server";
import { GAMMA_API_URL } from "@/constants/api";

// Force dynamic rendering
export const dynamic = "force-dynamic";

export type PolymarketCategory = {
  id: string;
  label: string;
  slug: string;
  parentCategory?: string;
};

export async function GET() {
  try {
    const response = await fetch(`${GAMMA_API_URL}/categories`, {
      headers: { "Content-Type": "application/json" },
      cache: "no-store", // Disable cache to avoid issues
    });

    if (!response.ok) {
      console.error("Gamma API error:", response.status);
      throw new Error(`Gamma API error: ${response.status}`);
    }

    const categories: PolymarketCategory[] = await response.json();

    // Sort all categories by label
    const sortedCategories = categories.sort((a, b) => a.label.localeCompare(b.label));

    return NextResponse.json(sortedCategories);
  } catch (error) {
    console.error("Error fetching categories:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to fetch categories",
      },
      { status: 500 }
    );
  }
}
