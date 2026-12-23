import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { PageHero, SiteLayout } from "@/components/site-layout";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { rosterQuery } from "@/lib/site.queries";
import { publicMediaUrl } from "@/lib/match-utils";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/pemain/$playerId")({
  loader: async ({ context, params }) => {
    if (!UUID.test(params.playerId)) throw notFound();
    const roster = await context.queryClient.ensureQueryData(rosterQuery);
    const player = roster.players.find((item) => item.id === params.playerId);
    if (!player) throw notFound();
    return {
      player,
      stats: roster.stats.find((item) => item.id === player.id) ?? null,
    };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [
          { title: "Profil Pemain - SSB Astro M.E Makassar" },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    const { player } = loaderData;
    const title = `${player.full_name} - Pemain SSB Astro M.E Makassar`;
    const description = `Profil ${player.full_name}, pemain ${player.age_group_name} SSB Astro M.E Makassar.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: PlayerProfilePage,
  errorComponent: RouteError,
  notFoundComponent: () => (
    <SiteLayout>
      <RouteNotFound />
    </SiteLayout>
  ),
});

function PlayerProfilePage() {
  const { player, stats } = Route.useLoaderData();
  const photoUrl = publicMediaUrl(player.public_photo_path);

  return (
    <SiteLayout>
      <PageHero title={player.full_name} subtitle={player.age_group_name} />
      <article className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
        <Link
          to="/pemain"
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="size-4" /> Semua pemain
        </Link>
        <div className="mt-8 grid gap-8 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:items-center">
          <div className="aspect-[4/5] overflow-hidden bg-muted">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={`Foto ${player.full_name}`}
                fetchPriority="high"
                className="size-full object-cover"
              />
            ) : (
              <div className="grid size-full place-items-center font-display text-8xl font-bold text-muted-foreground">
                {player.full_name.slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>
          <section>
            <p className="text-xs font-semibold uppercase text-primary">Profil pemain</p>
            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-y py-5">
              <div>
                <dt className="text-xs text-muted-foreground">Kelompok umur</dt>
                <dd className="mt-1 font-semibold">{player.age_group_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Posisi</dt>
                <dd className="mt-1 font-semibold">{player.position || "Belum ditentukan"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Nomor punggung</dt>
                <dd className="mt-1 font-semibold">
                  {player.jersey_number !== null ? `#${player.jersey_number}` : "Belum ditentukan"}
                </dd>
              </div>
            </dl>
            <section className="mt-6">
              <h2 className="font-display text-xl font-bold uppercase">Statistik pertandingan</h2>
              <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["Laga", stats?.appearances ?? 0],
                  ["Starter", stats?.starts ?? 0],
                  ["Gol", stats?.goals ?? 0],
                  ["Assist", stats?.assists ?? 0],
                ].map(([label, value]) => (
                  <div key={label} className="border-t-2 border-primary py-3">
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="font-display text-2xl font-bold">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-xs text-muted-foreground">
                Statistik dihitung dari pertandingan yang telah dipublikasikan.
              </p>
            </section>
          </section>
        </div>
      </article>
    </SiteLayout>
  );
}
