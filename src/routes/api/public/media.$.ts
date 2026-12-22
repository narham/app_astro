import { createFileRoute } from "@tanstack/react-router";
import { publicClient } from "@/lib/public-client.server";

// Menyajikan gambar publik (galeri, sampul berita). Hanya membaca bucket public-media.
export const Route = createFileRoute("/api/public/media/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const path = params._splat ?? "";
        if (!path || path.includes("..") || path.length > 300 || !/^[A-Za-z0-9/_.-]+$/.test(path)) {
          return new Response("Not found", { status: 404 });
        }
        const { data, error } = await publicClient().storage.from("public-media").download(path);
        if (error || !data) return new Response("Not found", { status: 404 });
        if (!data.type.startsWith("image/")) return new Response("Not found", { status: 404 });
        return new Response(data, {
          headers: {
            "content-type": data.type,
            "cache-control": "public, max-age=86400",
            "x-content-type-options": "nosniff",
          },
        });
      },
    },
  },
});
