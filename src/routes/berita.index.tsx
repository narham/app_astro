import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageHero, SiteLayout } from "@/components/site-layout";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { postsQuery } from "@/lib/site.queries";
import { tanggal } from "@/lib/format";

export const Route = createFileRoute("/berita/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(postsQuery),
  head: () => ({
    meta: [
      { title: "Berita & Informasi - SSB Astro M.E Makassar" },
      {
        name: "description",
        content: "Berita, pengumuman, dan informasi terbaru SSB Astro M.E Makassar.",
      },
      { property: "og:title", content: "Berita & Informasi - SSB Astro M.E Makassar" },
      {
        property: "og:description",
        content: "Berita, pengumuman, dan informasi terbaru SSB Astro M.E Makassar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BeritaPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function BeritaPage() {
  const { data: posts } = useSuspenseQuery(postsQuery);
  return (
    <SiteLayout>
      <PageHero
        title="Berita & Informasi"
        subtitle="Pengumuman, kegiatan, dan kabar terbaru dari SSB."
      />
      <div className="mx-auto max-w-6xl px-4 py-12">
        {posts.length === 0 ? (
          <p className="text-muted-foreground">Belum ada berita.</p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => (
              <Link
                key={p.id}
                to="/berita/$slug"
                params={{ slug: p.slug }}
                className="group overflow-hidden rounded-sm border border-border bg-card transition-colors hover:border-primary/40"
              >
                {p.cover_url ? (
                  <img
                    src={p.cover_url}
                    alt=""
                    loading="lazy"
                    className="aspect-video w-full object-cover"
                  />
                ) : (
                  <div className="bg-hero aspect-video border-b border-gold/20" />
                )}
                <div className="p-5">
                  <p className="text-xs text-muted-foreground">{tanggal(p.published_at)}</p>
                  <h2 className="mt-1 font-display text-xl font-semibold group-hover:text-primary">
                    {p.title}
                  </h2>
                  <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{p.excerpt}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </SiteLayout>
  );
}
