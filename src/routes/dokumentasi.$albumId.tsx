import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { SiteLayout } from "@/components/site-layout";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { albumQuery } from "@/lib/site.queries";
import { tanggal } from "@/lib/format";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/dokumentasi/$albumId")({
  loader: ({ context, params }) => {
    if (!UUID.test(params.albumId)) throw notFound();
    return context.queryClient.ensureQueryData(albumQuery(params.albumId));
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: "Dokumentasi - SSB Astro M.E Makassar" }, { name: "robots", content: "noindex" }] };
    }
    const title = `${loaderData.album.title} - Dokumentasi SSB Astro M.E Makassar`;
    const description = loaderData.album.description || "Album foto kegiatan SSB Astro M.E Makassar.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: AlbumPage,
  errorComponent: RouteError,
  notFoundComponent: () => (
    <SiteLayout>
      <RouteNotFound />
    </SiteLayout>
  ),
});

function AlbumPage() {
  const { albumId } = Route.useParams();
  const { data } = useSuspenseQuery(albumQuery(albumId));
  return (
    <SiteLayout>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <Link to="/dokumentasi" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
          <ArrowLeft className="size-4" /> Semua album
        </Link>
        <p className="mt-8 text-xs font-semibold uppercase text-primary">Dokumentasi klub</p>
        <h1 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">{data.album.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{tanggal(data.album.event_date)}</p>
        {data.album.description ? <p className="mt-4 max-w-3xl text-muted-foreground">{data.album.description}</p> : null}
        {data.photos.length === 0 ? (
          <p className="mt-8 text-muted-foreground">Album ini belum berisi foto.</p>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {data.photos.map((p) => (
              <figure key={p.id} className="overflow-hidden rounded-sm border border-border bg-card">
                <a href={p.url} target="_blank" rel="noreferrer">
                  <img src={p.url} alt={p.caption || data.album.title} loading="lazy" className="aspect-square w-full object-cover" />
                </a>
                {p.caption ? <figcaption className="p-2 text-xs text-muted-foreground">{p.caption}</figcaption> : null}
              </figure>
            ))}
          </div>
        )}
      </div>
    </SiteLayout>
  );
}
