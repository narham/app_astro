import type { Database } from "@/integrations/supabase/types";

export type MatchSummary = Pick<
  Database["public"]["Functions"]["public_matches"]["Returns"][number],
  "id" | "status" | "match_date" | "kickoff_time"
>;

export type PublicRosterRecord =
  Database["public"]["Functions"]["public_roster"]["Returns"][number];

export const PUBLIC_ROSTER_FIELDS = [
  "id",
  "full_name",
  "position",
  "jersey_number",
  "age_group_id",
  "age_group_name",
  "public_photo_path",
] as const satisfies ReadonlyArray<keyof PublicRosterRecord>;

export function publicMediaUrl(path: string | null) {
  return path ? `/api/public/media/${path}` : null;
}

function matchTime(match: MatchSummary) {
  return Date.parse(`${match.match_date}T${match.kickoff_time.slice(0, 5)}:00+08:00`);
}

export function splitPublicMatches<T extends MatchSummary>(matches: T[], now = new Date()) {
  const upcoming = matches
    .filter((match) => match.status === "dijadwalkan" && matchTime(match) >= now.getTime())
    .sort((first, second) => matchTime(first) - matchTime(second));
  const results = matches
    .filter((match) => match.status === "selesai")
    .sort((first, second) => matchTime(second) - matchTime(first));

  return {
    featured: upcoming[0] ?? null,
    upcoming: upcoming.slice(1, 4),
    results: results.slice(0, 3),
  };
}

export function projectPublicRosterRow(row: PublicRosterRecord): PublicRosterRecord {
  return {
    id: row.id,
    full_name: row.full_name,
    position: row.position,
    jersey_number: row.jersey_number,
    age_group_id: row.age_group_id,
    age_group_name: row.age_group_name,
    public_photo_path: row.public_photo_path,
  };
}
