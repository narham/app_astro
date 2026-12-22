import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/coming-soon";

export const Route = createFileRoute("/ppdb/status")({
  head: () => ({
    meta: [
      { title: "Cek Status Pendaftaran - SSB Astro M.E Makassar" },
      { name: "description", content: "Cek Status Pendaftaran SSB Astro M.E Makassar sedang disiapkan." },
      { property: "og:title", content: "Cek Status Pendaftaran - SSB Astro M.E Makassar" },
      { property: "og:description", content: "Cek Status Pendaftaran SSB Astro M.E Makassar sedang disiapkan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => <ComingSoon title="Cek Status Pendaftaran" />,
});
