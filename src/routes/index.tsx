import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Trophy } from "lucide-react";
const logoUrl = "/logo-ssb.png";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SiteLayout } from "@/components/site-layout";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { homeQuery } from "@/lib/site.queries";
import { tanggal } from "@/lib/format";
import { publicMediaUrl, splitPublicMatches } from "@/lib/match-utils";
import type { Database } from "@/integrations/supabase/types";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(homeQuery),
  head: () => ({
    meta: [
      { title: "SSB Astro M.E Makassar - Sekolah Sepak Bola" },
      {
        name: "description",
        content:
          "Sekolah sepak bola SSB Astro M.E Makassar. Lihat profil, berita, dokumentasi kegiatan, dan daftar pemain baru secara online.",
      },
      { property: "og:title", content: "SSB Astro M.E Makassar - Sekolah Sepak Bola" },
      {
        property: "og:description",
        content: "Profil, berita, dokumentasi, dan pendaftaran online SSB Astro M.E Makassar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Index() {
  const { data } = useSuspenseQuery(homeQuery);
  const { settings, groups, posts, albums, matches, roster, sectionErrors } = data;
  const matchSections = splitPublicMatches(matches);
  const statsByPlayer = new Map(roster.stats.map((stat) => [stat.id, stat]));
  return (
    <SiteLayout>
      <section className="bg-hero border-b border-gold/30 text-secondary-foreground">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-4 px-4 pt-0 pb-2 sm:grid-cols-[minmax(0,1fr)_10rem] sm:gap-8 sm:py-14 md:grid-cols-[1.15fr_0.85fr] md:gap-12 md:py-16">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase text-gold">
              <span className="h-px w-8 bg-gold" />
              Sekolah Sepak Bola · Makassar
            </p>
            <h1 className="mt-2 max-w-2xl font-display text-3xl font-semibold leading-[1.05] sm:mt-4 sm:text-5xl md:text-6xl">
              SSB Astro M.E <span className="text-gold">Makassar</span>
            </h1>
            <p className="mt-2 max-w-xl text-base leading-relaxed opacity-80 sm:mt-5 sm:text-lg">
              {settings.tagline}
            </p>
            <div className="mt-3 flex flex-wrap gap-3 sm:mt-6">
              {settings.ppdb_open ? (
                <Button asChild>
                  <Link to="/ppdb">
                    Daftar PPDB <ArrowRight className="size-4" />
                  </Link>
                </Button>
              ) : null}
              <Button
                asChild
                variant="outline"
                className="border-secondary-foreground/30 bg-transparent text-secondary-foreground hover:bg-secondary-foreground/10 hover:text-secondary-foreground"
              >
                <Link to="/ppdb/status">Cek status</Link>
              </Button>
            </div>
          </div>
          <div className="home-hero-mark mx-auto aspect-square w-full max-w-[5.5rem] place-items-center border border-gold/25 bg-background/30 p-2 sm:max-w-[10rem] sm:p-5 md:max-w-[24rem] md:p-10">
            <img
              src={logoUrl}
              alt="Logo SSB Astro M.E Makassar"
              fetchPriority="high"
              className="h-full max-h-20 w-auto object-contain sm:max-h-40 md:max-h-80"
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-2 sm:py-10">
        <div className="grid gap-5 md:grid-cols-[0.8fr_1.2fr] md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase text-primary">Sambutan</p>
            <h2 className="mt-2 font-display text-2xl font-bold uppercase sm:text-3xl">
              Tumbuh bersama sepak bola
            </h2>
          </div>
          <div>
            <p className="leading-relaxed text-muted-foreground">{settings.about}</p>
            <Button asChild variant="link" className="mt-1 px-0">
              <Link to="/profil">
                Tentang SSB <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="bg-muted">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase text-primary">Kalender tim</p>
              <h2 className="mt-1 font-display text-2xl font-bold uppercase sm:text-3xl">
                Pertandingan Berikutnya
              </h2>
            </div>
            <Link
              to="/pertandingan"
              className="shrink-0 text-sm font-semibold text-primary hover:underline"
            >
              Semua jadwal
            </Link>
          </div>
          {matchSections.featured ? (
            <div className="grid gap-3 lg:grid-cols-[1.15fr_0.85fr]">
              <HomeMatchCard match={matchSections.featured} featured />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                {matchSections.upcoming.length ? (
                  matchSections.upcoming.map((match) => (
                    <HomeMatchCard key={match.id} match={match} />
                  ))
                ) : (
                  <p className="flex min-h-24 items-center rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                    Belum ada jadwal berikutnya.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="rounded-md border border-dashed p-6 text-sm text-muted-foreground">
              Jadwal pertandingan akan ditampilkan di sini.
            </p>
          )}
          <div className="mt-7 flex items-end justify-between gap-4">
            <h3 className="font-display text-xl font-bold uppercase">Hasil Terakhir</h3>
            <Link to="/pertandingan" className="text-sm font-semibold text-primary hover:underline">
              Semua hasil
            </Link>
          </div>
          {matchSections.results.length ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {matchSections.results.map((match) => (
                <HomeMatchCard key={match.id} match={match} />
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">Belum ada hasil pertandingan.</p>
          )}
        </div>
      </section>

      {sectionErrors.groups ? (
        <section className="mx-auto max-w-6xl px-4 pt-4" role="alert">
          <p className="rounded-sm border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            {sectionErrors.groups}
          </p>
        </section>
      ) : null}
      {groups.length > 0 ? (
        <section className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase text-primary">Pemain aktif</p>
              <h2 className="mt-1 font-display text-2xl font-bold uppercase sm:text-3xl">
                Skuad Kami
              </h2>
            </div>
            <Link
              to="/pemain"
              className="shrink-0 text-sm font-semibold text-primary hover:underline"
            >
              Semua pemain
            </Link>
          </div>
          <Tabs defaultValue={groups[0]!.id}>
            <TabsList className="flex h-auto max-w-full justify-start gap-1 overflow-x-auto">
              {groups.map((group) => (
                <TabsTrigger key={group.id} value={group.id}>
                  {group.name}
                </TabsTrigger>
              ))}
            </TabsList>
            {groups.map((group) => {
              const players = roster.players
                .filter((player) => player.age_group_id === group.id)
                .slice(0, 5);
              return (
                <TabsContent key={group.id} value={group.id} className="mt-4">
                  {players.length ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
                      {players.map((player) => {
                        const photoUrl = publicMediaUrl(player.public_photo_path);
                        const stats = statsByPlayer.get(player.id);
                        return (
                          <Link
                            key={player.id}
                            to="/pemain/$playerId"
                            params={{ playerId: player.id }}
                            className="group block cursor-pointer overflow-hidden rounded-sm border border-border bg-card transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <div className="aspect-[4/5] bg-muted">
                              {photoUrl ? (
                                <img
                                  src={photoUrl}
                                  alt={`Foto ${player.full_name}`}
                                  loading="lazy"
                                  className="size-full object-cover"
                                />
                              ) : (
                                <div className="grid size-full place-items-center font-display text-5xl font-bold text-muted-foreground">
                                  {player.full_name.slice(0, 1).toUpperCase()}
                                </div>
                              )}
                            </div>
                            <div className="p-3">
                              <h3 className="truncate font-display font-bold uppercase group-hover:text-primary">
                                {player.full_name}
                              </h3>
                              <p className="mt-1 truncate text-sm text-muted-foreground">
                                {player.position || "Pemain"}
                              </p>
                              <div className="mt-2 flex items-center justify-between border-t pt-2 text-sm">
                                <span className="font-semibold">
                                  {player.jersey_number !== null ? `#${player.jersey_number}` : "-"}
                                </span>
                                {stats ? (
                                  <span className="text-xs text-muted-foreground">
                                    {stats.goals} gol
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="rounded-md border border-dashed p-6 text-sm text-muted-foreground">
                      Belum ada pemain yang ditampilkan untuk kelompok ini.
                    </p>
                  )}
                </TabsContent>
              );
            })}
          </Tabs>
        </section>
      ) : null}

      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-3xl font-bold uppercase">Berita Terbaru</h2>
          <Link to="/berita" className="text-sm font-semibold text-primary hover:underline">
            Semua berita
          </Link>
        </div>
        {posts.length === 0 ? (
          <p
            role={sectionErrors.posts ? "alert" : undefined}
            className={`mt-6 text-sm ${sectionErrors.posts ? "text-destructive" : "text-muted-foreground"}`}
          >
            {sectionErrors.posts || "Belum ada berita."}
          </p>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-3">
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
                  <div className="bg-hero flex aspect-video items-center justify-center border-b border-gold/20">
                    <img
                      src={logoUrl}
                      alt="Logo SSB Astro M.E Makassar"
                      loading="lazy"
                      className="h-20 w-auto opacity-90"
                    />
                  </div>
                )}
                <div className="p-5">
                  <p className="text-xs text-muted-foreground">{tanggal(p.published_at)}</p>
                  <h3 className="mt-1 font-display text-xl font-semibold group-hover:text-primary">
                    {p.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{p.excerpt}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {sectionErrors.albums ? (
        <section className="mx-auto max-w-6xl px-4 pb-4" role="alert">
          <p className="rounded-sm border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            {sectionErrors.albums}
          </p>
        </section>
      ) : null}
      {albums.length > 0 ? (
        <section className="bg-muted">
          <div className="mx-auto max-w-6xl px-4 py-14">
            <div className="flex items-end justify-between gap-4">
              <h2 className="font-display text-3xl font-bold uppercase">Dokumentasi</h2>
              <Link
                to="/dokumentasi"
                className="text-sm font-semibold text-primary hover:underline"
              >
                Semua album
              </Link>
            </div>
            <div className="mt-6 grid gap-6 md:grid-cols-3">
              {albums.map((a) => (
                <Link
                  key={a.id}
                  to="/dokumentasi/$albumId"
                  params={{ albumId: a.id }}
                  className="overflow-hidden rounded-sm border border-border bg-card"
                >
                  {a.cover_url ? (
                    <img
                      src={a.cover_url}
                      alt=""
                      loading="lazy"
                      className="aspect-video w-full object-cover"
                    />
                  ) : (
                    <div className="bg-hero aspect-video" />
                  )}
                  <div className="p-4">
                    <h3 className="font-display text-lg font-semibold">{a.title}</h3>
                    <p className="text-xs text-muted-foreground">{tanggal(a.event_date)}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="bg-secondary text-secondary-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 border-t border-gold/40 px-4 py-12 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase text-gold">Penerimaan pemain</p>
            <h2 className="mt-2 font-display text-3xl font-semibold">Siap bergabung?</h2>
            <p className="mt-2 max-w-xl leading-relaxed opacity-75">
              Daftarkan putra-putri Anda secara online, lalu pantau statusnya kapan saja.
            </p>
          </div>
          {settings.ppdb_open ? (
            <Button asChild size="lg" variant="secondary">
              <Link to="/ppdb">Buka Formulir PPDB</Link>
            </Button>
          ) : null}
        </div>
      </section>
    </SiteLayout>
  );
}

type HomeMatch = Database["public"]["Functions"]["public_matches"]["Returns"][number];

function HomeMatchCard({ match, featured = false }: { match: HomeMatch; featured?: boolean }) {
  const finished = match.status === "selesai";
  return (
    <Link
      to="/pertandingan/$matchId"
      params={{ matchId: match.id }}
      className={`group block rounded-md border transition-colors hover:border-primary/50 ${
        featured
          ? "border-secondary bg-secondary p-5 text-secondary-foreground sm:p-6"
          : "bg-card p-4"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span
          className={`rounded-sm px-2 py-1 font-semibold ${featured ? "bg-gold text-gold-foreground" : "bg-primary/10 text-primary"}`}
        >
          {match.type === "resmi" ? "Resmi" : "Uji coba"}
        </span>
        <span className={featured ? "opacity-75" : "text-muted-foreground"}>
          {match.age_group_name}
        </span>
        <span
          className={`ml-auto inline-flex items-center gap-1 ${featured ? "opacity-75" : "text-muted-foreground"}`}
        >
          <CalendarDays className="size-3.5" />
          {tanggal(match.match_date, "d MMM yyyy")} · {match.kickoff_time.slice(0, 5)}
        </span>
      </div>
      {match.competition ? (
        <p className={`mt-4 text-xs ${featured ? "opacity-70" : "text-muted-foreground"}`}>
          {match.competition}
        </p>
      ) : null}
      <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="min-w-0">
          <p className={`text-xs ${featured ? "opacity-70" : "text-muted-foreground"}`}>
            SSB Astro M.E
          </p>
          <p className="truncate font-display text-base font-bold uppercase">Makassar</p>
        </div>
        <strong className={`font-display ${featured ? "text-2xl" : "text-xl"}`}>
          {finished ? `${match.our_score ?? 0} - ${match.opponent_score ?? 0}` : "VS"}
        </strong>
        <div className="min-w-0 text-right">
          <p className={`text-xs ${featured ? "opacity-70" : "text-muted-foreground"}`}>Lawan</p>
          <p className="truncate font-display text-base font-bold uppercase">{match.opponent}</p>
        </div>
      </div>
      {featured ? (
        <p className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-gold">
          Detail pertandingan{" "}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
        </p>
      ) : null}
    </Link>
  );
}
