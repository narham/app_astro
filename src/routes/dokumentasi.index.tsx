import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageHero, SiteLayout } from "@/components/site-layout";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { albumsQuery } from "@/lib/site.queries";
import { tanggal } from "@/lib/format";

export const Route = createFileRoute("/dokumentasi/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(albumsQuery),
  head: () => ({
    meta: [
      { title: "Dokumentasi - SSB Astro M.E Makassar" },
      {
        name: "description",
        content: "Album foto latihan, pertandingan, dan kegiatan SSB Astro M.E Makassar.",
      },
      { property: "og:title", content: "Dokumentasi - SSB Astro M.E Makassar" },
      {
        property: "og:description",
        content: "Album foto latihan, pertandingan, dan kegiatan SSB Astro M.E Makassar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DokumentasiPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function DokumentasiPage() {
  const { data: albums } = useSuspenseQuery(albumsQuery);
  return (
    <SiteLayout>
      <PageHero title="Dokumentasi" subtitle="Foto latihan, pertandingan, dan kegiatan SSB." />
      <div className="mx-auto max-w-6xl px-4 py-12">
        {albums.length === 0 ? (
          <p className="text-muted-foreground">
            Belum ada album foto. Dokumentasi kegiatan akan tampil di sini.
          </p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {albums.map((a) => (
              <Link
                key={a.id}
                to="/dokumentasi/$albumId"
                params={{ albumId: a.id }}
                className="group overflow-hidden rounded-sm border border-border bg-card transition-colors hover:border-primary/40"
              >
                {a.cover_url ? (
                  <img
                    src={a.cover_url}
                    alt=""
                    loading="lazy"
                    className="aspect-video w-full object-cover"
                  />
                ) : (
                  <div className="bg-hero aspect-video border-b border-gold/20" />
                )}
                <div className="p-5">
                  <h2 className="font-display text-xl font-semibold group-hover:text-primary">
                    {a.title}
                  </h2>
                  <p className="text-xs text-muted-foreground">{tanggal(a.event_date)}</p>
                  <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{a.description}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </SiteLayout>
  );
}
