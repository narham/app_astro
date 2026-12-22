import { createServerFn } from "@tanstack/react-start";
import { notFound } from "@tanstack/react-router";
import { z } from "zod";
import { publicClient } from "./public-client.server";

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
  const [settings, groups, posts, albums] = await Promise.all([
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
  ]);
  return {
    settings,
    groups: groups.data ?? [],
    posts: posts.data ?? [],
    albums: albums.data ?? [],
  };
});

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
      sb.from("gallery_albums").select("id,title,description,event_date,cover_url").eq("id", data.id).maybeSingle(),
      sb.from("gallery_photos").select("id,url,caption").eq("album_id", data.id).order("created_at").limit(200),
    ]);
    if (album.error) throw new Error("Gagal memuat album");
    if (!album.data) throw notFound();
    return { album: album.data, photos: photos.data ?? [] };
  });
