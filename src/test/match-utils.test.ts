import { describe, expect, it } from "vitest";
import {
  projectPublicRosterRow,
  PUBLIC_ROSTER_FIELDS,
  splitPublicMatches,
  type MatchSummary,
  type PublicRosterRecord,
} from "@/lib/match-utils";

const matches: MatchSummary[] = [
  { id: "later", status: "dijadwalkan", match_date: "2026-12-24", kickoff_time: "15:00:00" },
  { id: "first", status: "dijadwalkan", match_date: "2026-12-23", kickoff_time: "11:00:00" },
  { id: "past", status: "dijadwalkan", match_date: "2026-12-23", kickoff_time: "09:00:00" },
  { id: "cancelled", status: "batal", match_date: "2026-12-25", kickoff_time: "12:00:00" },
  { id: "older-result", status: "selesai", match_date: "2026-12-20", kickoff_time: "12:00:00" },
  { id: "newer-result", status: "selesai", match_date: "2026-12-22", kickoff_time: "12:00:00" },
];

describe("pemisahan jadwal pertandingan publik", () => {
  it("menonjolkan laga terdekat dan mengurutkan jadwal berikutnya", () => {
    const result = splitPublicMatches(matches, new Date("2026-12-23T10:00:00+08:00"));
    expect(result.featured?.id).toBe("first");
    expect(result.upcoming.map((match) => match.id)).toEqual(["later"]);
  });

  it("mengurutkan hasil terbaru lebih dulu dan mengecualikan laga batal", () => {
    const result = splitPublicMatches(matches, new Date("2026-12-23T10:00:00+08:00"));
    expect(result.results.map((match) => match.id)).toEqual(["newer-result", "older-result"]);
    expect(result.featured?.id).not.toBe("cancelled");
  });
});

describe("proyeksi data pemain publik", () => {
  it("hanya mengembalikan kolom allowlist dan membuang biodata privat", () => {
    const row = {
      id: "player-id",
      full_name: "Pemain Contoh",
      position: "Penyerang",
      jersey_number: 9,
      age_group_id: "group-id",
      age_group_name: "U-12",
      public_photo_path: "players/player-id/photo.jpg",
      birth_date: "2014-01-01",
      school: "Sekolah Contoh",
      address: "Alamat privat",
      parent_phone: "08123456789",
    } as PublicRosterRecord & Record<string, unknown>;

    const projected = projectPublicRosterRow(row);
    expect(Object.keys(projected)).toEqual(PUBLIC_ROSTER_FIELDS);
    expect(projected).not.toHaveProperty("birth_date");
    expect(projected).not.toHaveProperty("school");
    expect(projected).not.toHaveProperty("address");
    expect(projected).not.toHaveProperty("parent_phone");
  });
});
