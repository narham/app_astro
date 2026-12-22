import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/coming-soon";

export const Route = createFileRoute("/app")({
  head: () => ({
    meta: [
      { title: "Ruang Internal - SSB Astro M.E Makassar" },
      { name: "description", content: "Ruang Internal SSB Astro M.E Makassar sedang disiapkan." },
      { property: "og:title", content: "Ruang Internal - SSB Astro M.E Makassar" },
      { property: "og:description", content: "Ruang Internal SSB Astro M.E Makassar sedang disiapkan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => <ComingSoon title="Ruang Internal" />,
});
