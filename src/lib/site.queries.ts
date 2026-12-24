import { queryOptions } from "@tanstack/react-query";
import {
  getAlbum,
  getAlbums,
  getHome,
  getMatch,
  getMatches,
  getPlayerStats,
  getPost,
  getPosts,
  getPublicCoaches,
  getRoster,
  getSettings,
  getStandings,
} from "./site.functions";

export const homeQuery = queryOptions({ queryKey: ["site", "home"], queryFn: () => getHome() });
export const settingsQuery = queryOptions({
  queryKey: ["site", "settings"],
  queryFn: () => getSettings(),
});
export const postsQuery = queryOptions({ queryKey: ["site", "posts"], queryFn: () => getPosts() });
export const postQuery = (slug: string) =>
  queryOptions({ queryKey: ["site", "post", slug], queryFn: () => getPost({ data: { slug } }) });
export const albumsQuery = queryOptions({
  queryKey: ["site", "albums"],
  queryFn: () => getAlbums(),
});
export const matchesQuery = queryOptions({
  queryKey: ["site", "matches"],
  queryFn: () => getMatches(),
});
export const standingsQuery = queryOptions({
  queryKey: ["site", "standings"],
  queryFn: () => getStandings(),
});
export const coachesQuery = queryOptions({
  queryKey: ["site", "coaches"],
  queryFn: () => getPublicCoaches(),
});
export const rosterQuery = queryOptions({
  queryKey: ["site", "roster"],
  queryFn: () => getRoster(),
});
export const playerStatsQuery = queryOptions({
  queryKey: ["site", "player-stats"],
  queryFn: () => getPlayerStats(),
});
export const matchQuery = (id: string) =>
  queryOptions({ queryKey: ["site", "match", id], queryFn: () => getMatch({ data: { id } }) });
export const albumQuery = (id: string) =>
  queryOptions({ queryKey: ["site", "album", id], queryFn: () => getAlbum({ data: { id } }) });
