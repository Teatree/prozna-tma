import { NextRequest, NextResponse } from "next/server";

/**
 * Sports Status API Route
 *
 * Fetches game status from TheSportsDB (free API)
 * Returns: gameTime, status (upcoming/live/finished), score
 *
 * TheSportsDB Free API: https://www.thesportsdb.com/api.php
 */

interface SportsEvent {
  idEvent: string;
  strEvent: string;
  strHomeTeam: string;
  strAwayTeam: string;
  dateEvent: string;
  strTime: string;
  strStatus: string | null;
  intHomeScore: string | null;
  intAwayScore: string | null;
  strTimestamp: string | null;
}

interface TheSportsDBResponse {
  events: SportsEvent[] | null;
}

// Team name mappings for TheSportsDB
const NBA_TEAM_CODES: Record<string, string> = {
  "lal": "Los Angeles Lakers",
  "nyk": "New York Knicks",
  "bos": "Boston Celtics",
  "gsw": "Golden State Warriors",
  "mia": "Miami Heat",
  "chi": "Chicago Bulls",
  "lac": "Los Angeles Clippers",
  "dal": "Dallas Mavericks",
  "phi": "Philadelphia 76ers",
  "phx": "Phoenix Suns",
  "den": "Denver Nuggets",
  "mil": "Milwaukee Bucks",
  "atl": "Atlanta Hawks",
  "bkn": "Brooklyn Nets",
  "cha": "Charlotte Hornets",
  "cle": "Cleveland Cavaliers",
  "det": "Detroit Pistons",
  "hou": "Houston Rockets",
  "ind": "Indiana Pacers",
  "mem": "Memphis Grizzlies",
  "min": "Minnesota Timberwolves",
  "nop": "New Orleans Pelicans",
  "okc": "Oklahoma City Thunder",
  "orl": "Orlando Magic",
  "por": "Portland Trail Blazers",
  "sac": "Sacramento Kings",
  "sas": "San Antonio Spurs",
  "tor": "Toronto Raptors",
  "uta": "Utah Jazz",
  "was": "Washington Wizards",
};

const NHL_TEAM_CODES: Record<string, string> = {
  "bos": "Boston Bruins",
  "tb": "Tampa Bay Lightning",
  "nyr": "New York Rangers",
  "nyi": "New York Islanders",
  "pit": "Pittsburgh Penguins",
  "phi": "Philadelphia Flyers",
  "wsh": "Washington Capitals",
  "car": "Carolina Hurricanes",
  "fla": "Florida Panthers",
  "njd": "New Jersey Devils",
  "cbj": "Columbus Blue Jackets",
  "det": "Detroit Red Wings",
  "buf": "Buffalo Sabres",
  "ott": "Ottawa Senators",
  "mtl": "Montreal Canadiens",
  "tor": "Toronto Maple Leafs",
  "col": "Colorado Avalanche",
  "dal": "Dallas Stars",
  "min": "Minnesota Wild",
  "stl": "St. Louis Blues",
  "wpg": "Winnipeg Jets",
  "nsh": "Nashville Predators",
  "chi": "Chicago Blackhawks",
  "ari": "Arizona Coyotes",
  "vgk": "Vegas Golden Knights",
  "sea": "Seattle Kraken",
  "edm": "Edmonton Oilers",
  "cgy": "Calgary Flames",
  "van": "Vancouver Canucks",
  "lak": "Los Angeles Kings",
  "ana": "Anaheim Ducks",
  "sjs": "San Jose Sharks",
};

// Parse event slug to extract sport and teams
function parseEventSlug(slug: string): { sport: string; team1: string; team2: string; date: string } | null {
  // Pattern: sport-team1-team2-YYYY-MM-DD
  const match = slug.match(/^(nba|nhl|nfl|mlb|soccer|tennis|esports)-([a-z]+)-([a-z]+)-(\d{4}-\d{2}-\d{2})$/i);
  if (!match) return null;

  const [, sport, team1Code, team2Code, date] = match;

  // Get full team names based on sport
  let team1 = team1Code;
  let team2 = team2Code;

  if (sport.toLowerCase() === "nba") {
    team1 = NBA_TEAM_CODES[team1Code.toLowerCase()] || team1Code;
    team2 = NBA_TEAM_CODES[team2Code.toLowerCase()] || team2Code;
  } else if (sport.toLowerCase() === "nhl") {
    team1 = NHL_TEAM_CODES[team1Code.toLowerCase()] || team1Code;
    team2 = NHL_TEAM_CODES[team2Code.toLowerCase()] || team2Code;
  }

  return { sport: sport.toUpperCase(), team1, team2, date };
}

// Parse game time from event description
function parseGameTimeFromDescription(description: string): Date | null {
  // Pattern: "scheduled for February 1 at 7:00PM ET"
  const match = description.match(/scheduled for (\w+ \d+) at (\d+:\d+(?:AM|PM)) ET/i);
  if (!match) return null;

  const [, dateStr, timeStr] = match;
  const currentYear = new Date().getFullYear();

  // Parse the date and time
  const fullDateStr = `${dateStr}, ${currentYear} ${timeStr}`;
  const gameDate = new Date(fullDateStr);

  if (isNaN(gameDate.getTime())) return null;

  // Adjust for ET timezone (UTC-5 or UTC-4 for DST)
  // For simplicity, assume ET is UTC-5
  const etOffset = 5 * 60; // minutes
  const localOffset = gameDate.getTimezoneOffset();
  const diff = localOffset - etOffset;
  gameDate.setMinutes(gameDate.getMinutes() - diff);

  return gameDate;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const slug = searchParams.get("slug");
  const description = searchParams.get("description");

  if (!slug) {
    return NextResponse.json({ error: "slug is required" }, { status: 400 });
  }

  try {
    // Parse the slug
    const parsedSlug = parseEventSlug(slug);

    // Try to parse game time from description
    let gameTime: Date | null = null;
    if (description) {
      gameTime = parseGameTimeFromDescription(description);
    }

    // Default response
    let status: "upcoming" | "live" | "finished" = "upcoming";
    let homeScore: number | null = null;
    let awayScore: number | null = null;

    // Try to fetch from TheSportsDB
    if (parsedSlug) {
      const { sport, team1, team2, date } = parsedSlug;

      // TheSportsDB API for events on a specific day
      // Note: TheSportsDB free tier has limited functionality
      // For NBA: league id is 4387
      const leagueIds: Record<string, string> = {
        "NBA": "4387",
        "NHL": "4380",
        "NFL": "4391",
        "MLB": "4424",
      };

      const leagueId = leagueIds[sport];
      if (leagueId) {
        try {
          // Fetch events for the date
          const apiUrl = `https://www.thesportsdb.com/api/v1/json/3/eventsday.php?d=${date}&l=${leagueId}`;
          const response = await fetch(apiUrl, {
            next: { revalidate: 60 }, // Cache for 1 minute
          });

          if (response.ok) {
            const data: TheSportsDBResponse = await response.json();

            if (data.events) {
              // Find matching event
              const event = data.events.find(e => {
                const homeMatch = e.strHomeTeam?.toLowerCase().includes(team1.toLowerCase().split(" ").pop() || "") ||
                  e.strHomeTeam?.toLowerCase().includes(team2.toLowerCase().split(" ").pop() || "");
                const awayMatch = e.strAwayTeam?.toLowerCase().includes(team1.toLowerCase().split(" ").pop() || "") ||
                  e.strAwayTeam?.toLowerCase().includes(team2.toLowerCase().split(" ").pop() || "");
                return homeMatch || awayMatch;
              });

              if (event) {
                // Parse game time from API
                if (event.strTimestamp) {
                  gameTime = new Date(event.strTimestamp);
                } else if (event.dateEvent && event.strTime) {
                  gameTime = new Date(`${event.dateEvent}T${event.strTime}`);
                }

                // Determine status
                if (event.strStatus) {
                  const statusLower = event.strStatus.toLowerCase();
                  if (statusLower.includes("ft") || statusLower.includes("finished") || statusLower.includes("aet")) {
                    status = "finished";
                  } else if (statusLower.includes("live") || statusLower.includes("ht") || /^\d/.test(event.strStatus)) {
                    status = "live";
                  }
                }

                // Get scores
                if (event.intHomeScore !== null) {
                  homeScore = parseInt(event.intHomeScore) || 0;
                }
                if (event.intAwayScore !== null) {
                  awayScore = parseInt(event.intAwayScore) || 0;
                }
              }
            }
          }
        } catch (apiError) {
          console.error("TheSportsDB API error:", apiError);
          // Continue with fallback
        }
      }
    }

    // Fallback status calculation based on time

    // If we still don't have gameTime, try to construct it from the slug date
    if (!gameTime && parsedSlug && parsedSlug.date) {
      // Slug has YYYY-MM-DD. We don't have a specific time, but we can assume a typical start time
      // or just use the date. Let's assume 19:00 (7 PM) local time as a placeholder
      // so the UI shows something instead of nothing.
      // Use UTC to avoid timezone/hydration issues initially
      gameTime = new Date(`${parsedSlug.date}T19:00:00Z`);
    }

    if (status === "upcoming" && gameTime) {
      const now = new Date();
      const gameTimeMs = gameTime.getTime();
      const nowMs = now.getTime();

      // If game time was more than 3 hours ago, likely finished
      if (nowMs - gameTimeMs > 3 * 60 * 60 * 1000) {
        status = "finished";
      }
      // If game time was between 0-3 hours ago, likely live
      else if (nowMs > gameTimeMs) {
        status = "live";
      }
    }

    return NextResponse.json({
      slug,
      gameTime: gameTime?.toISOString() || null,
      status,
      homeScore,
      awayScore,
      parsedSlug,
    });

  } catch (error) {
    console.error("Sports status error:", error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Failed to fetch sports status",
    }, { status: 500 });
  }
}
