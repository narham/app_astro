import { createServerFn } from "@tanstack/react-start";
import { notFound } from "@tanstack/react-router";
import { z } from "zod";
import { publicClient } from "./public-client.server";
import { projectPublicRosterRow } from "./match-utils";

const FALLBACK_SETTINGS = {
  name: "SSB Astro M.E Makassar",
  tagline: "",
  about: "",
  vision: "",
  mission: "",
  address: "",
  phone: "",
  email: "",
  bank_info: "",
  registration_fee: 0,
  monthly_fee: 0,
  ppdb_open: true,
};

async function loadMatches() {
  const { data, error } = await publicClient().rpc("public_matches");
  if (error) throw new Error("Gagal memuat pertandingan");
  return data ?? [];
}

async function loadRoster() {
  const [roster, stats] = await Promise.all([
    publicClient().rpc("public_roster"),
    loadPlayerStats(),
  ]);
  if (roster.error) throw new Error("Gagal memuat skuad pemain");
  return { players: (roster.data ?? []).map(projectPublicRosterRow), stats };
}

async function loadPlayerStats() {
  const { data, error } = await publicClient().rpc("public_player_stats");
  if (error) throw new Error("Gagal memuat statistik pemain");
  return data ?? [];
}

async function loadStandings() {
  const { data, error } = await publicClient().rpc("public_standings");
  if (error) throw new Error("Gagal memuat rekap pertandingan");
  return data ?? [];
}

async function loadSettings() {
  const { data, error } = await publicClient()
    .from("site_settings")
    .select(
      "name,tagline,about,vision,mission,address,phone,email,bank_info,registration_fee,monthly_fee,ppdb_open",
    )
    .maybeSingle();
  if (error) throw new Error("Gagal memuat pengaturan situs");
  return data ?? FALLBACK_SETTINGS;
}

export const getSettings = createServerFn({ method: "GET" }).handler(async () => loadSettings());

export const getHome = createServerFn({ method: "GET" }).handler(async () => {
  const sb = publicClient();
  const [settings, groupResult, postResult, albumResult, matches, roster, standings] =
    await Promise.all([
      loadSettings(),
      sb.from("age_groups").select("id,name,description").order("sort_order"),
      sb
        .from("posts")
        .select("id,title,slug,excerpt,cover_url,published_at")
        .eq("published", true)
        .order("published_at", { ascending: false })
        .limit(3),
      sb
        .from("gallery_albums")
        .select("id,title,event_date,cover_url")
        .order("event_date", { ascending: false })
        .limit(3),
      loadMatches(),
      loadRoster(),
      loadStandings(),
    ]);
  return {
    settings,
    groups: groupResult.data ?? [],
    posts: postResult.data ?? [],
    albums: albumResult.data ?? [],
    sectionErrors: {
      groups: groupResult.error ? "Kelompok pemain gagal dimuat." : "",
      posts: postResult.error ? "Berita gagal dimuat." : "",
      albums: albumResult.error ? "Dokumentasi gagal dimuat." : "",
    },
    matches,
    roster,
    standings,
  };
});

export const getMatches = createServerFn({ method: "GET" }).handler(async () => loadMatches());

export const getMatch = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { data: matches, error } = await publicClient().rpc("public_match", { _id: data.id });
    if (error) throw new Error("Gagal memuat detail pertandingan");
    const match = matches?.[0];
    if (!match) throw notFound();
    return match;
  });

export const getRoster = createServerFn({ method: "GET" }).handler(async () => loadRoster());

export const getPublicCoaches = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicClient().rpc("public_coaches");
  if (error) throw new Error("Gagal memuat daftar pelatih");
  return data ?? [];
});

export const getStandings = createServerFn({ method: "GET" }).handler(async () => loadStandings());

export const getPlayerStats = createServerFn({ method: "GET" }).handler(async () =>
  loadPlayerStats(),
);

export const getPosts = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicClient()
    .from("posts")
    .select("id,title,slug,excerpt,cover_url,published_at")
    .eq("published", true)
    .order("published_at", { ascending: false })
    .limit(60);
  if (error) throw new Error("Gagal memuat berita");
  return data;
});

export const getPost = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ slug: z.string().min(1).max(120) }).parse(d))
  .handler(async ({ data }) => {
    const { data: post, error } = await publicClient()
      .from("posts")
      .select("id,title,slug,excerpt,content,cover_url,published_at")
      .eq("published", true)
      .eq("slug", data.slug)
      .maybeSingle();
    if (error) throw new Error("Gagal memuat berita");
    if (!post) throw notFound();
    return post;
  });

export const getAlbums = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicClient()
    .from("gallery_albums")
    .select("id,title,description,event_date,cover_url")
    .order("event_date", { ascending: false })
    .limit(60);
  if (error) throw new Error("Gagal memuat dokumentasi");
  return data;
});

export const getAlbum = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const sb = publicClient();
    const [album, photos] = await Promise.all([
      sb
        .from("gallery_albums")
        .select("id,title,description,event_date,cover_url")
        .eq("id", data.id)
        .maybeSingle(),
      sb
        .from("gallery_photos")
        .select("id,url,caption")
        .eq("album_id", data.id)
        .order("created_at")
        .limit(200),
    ]);
    if (album.error) throw new Error("Gagal memuat album");
    if (!album.data) throw notFound();
    return { album: album.data, photos: photos.data ?? [] };
  });
