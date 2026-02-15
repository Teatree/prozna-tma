import { NextRequest, NextResponse } from "next/server";
import { GAMMA_API_URL } from "@/constants/api";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  if (!slug) {
    return NextResponse.json(
      { error: "Event slug is required" },
      { status: 400 }
    );
  }

  try {
    // First, try to fetch by slug to get the event ID
    // The Gamma API /events endpoint supports slug query parameter
    const slugLookupUrl = `${GAMMA_API_URL}/events?slug=${encodeURIComponent(slug)}`;

    const slugResponse = await fetch(slugLookupUrl, {
      headers: { "Content-Type": "application/json" },
      next: { revalidate: 30 },
    });

    if (!slugResponse.ok) {
      console.error("Gamma API slug lookup error:", slugResponse.status);
      throw new Error(`Gamma API error: ${slugResponse.status}`);
    }

    const slugResult = await slugResponse.json();
    const events = Array.isArray(slugResult) ? slugResult : slugResult.value || slugResult.data || [];

    if (!events || events.length === 0) {
      return NextResponse.json(
        { error: "Event not found" },
        { status: 404 }
      );
    }

    const eventId = events[0].id;

    // Now fetch the full event by ID to get all details including markets
    const eventUrl = `${GAMMA_API_URL}/events/${eventId}`;

    const eventResponse = await fetch(eventUrl, {
      headers: { "Content-Type": "application/json" },
      next: { revalidate: 30 },
    });

    if (!eventResponse.ok) {
      if (eventResponse.status === 404) {
        return NextResponse.json(
          { error: "Event not found" },
          { status: 404 }
        );
      }
      console.error("Gamma API event fetch error:", eventResponse.status);
      throw new Error(`Gamma API error: ${eventResponse.status}`);
    }

    const event = await eventResponse.json();

    return NextResponse.json(event);
  } catch (error) {
    console.error("Error fetching event:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to fetch event",
      },
      { status: 500 }
    );
  }
}
