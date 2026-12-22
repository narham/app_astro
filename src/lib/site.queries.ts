import { queryOptions } from "@tanstack/react-query";
import { getAlbum, getAlbums, getHome, getPost, getPosts, getSettings } from "./site.functions";

export const homeQuery = queryOptions({ queryKey: ["site", "home"], queryFn: () => getHome() });
export const settingsQuery = queryOptions({ queryKey: ["site", "settings"], queryFn: () => getSettings() });
export const postsQuery = queryOptions({ queryKey: ["site", "posts"], queryFn: () => getPosts() });
export const postQuery = (slug: string) =>
  queryOptions({ queryKey: ["site", "post", slug], queryFn: () => getPost({ data: { slug } }) });
export const albumsQuery = queryOptions({ queryKey: ["site", "albums"], queryFn: () => getAlbums() });
export const albumQuery = (id: string) =>
  queryOptions({ queryKey: ["site", "album", id], queryFn: () => getAlbum({ data: { id } }) });
