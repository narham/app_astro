import { useState } from "react";
import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageHero, SiteLayout } from "@/components/site-layout";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { rosterQuery } from "@/lib/site.queries";
import { publicMediaUrl } from "@/lib/match-utils";

export const Route = createFileRoute("/pemain")({
  loader: ({ context }) => context.queryClient.ensureQueryData(rosterQuery),
  head: () => ({
    meta: [
      { title: "Skuad Pemain - SSB Astro M.E Makassar" },
      {
        name: "description",
        content: "Daftar pemain aktif SSB Astro M.E Makassar menurut kelompok umur dan posisi.",
      },
      { property: "og:title", content: "Skuad Pemain - SSB Astro M.E Makassar" },
      {
        property: "og:description",
        content: "Daftar pemain aktif SSB Astro M.E Makassar menurut kelompok umur dan posisi.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlayersRoute,
});

function PlayersRoute() {
  return <Outlet />;
}

export function PlayersPage() {
  const { data } = useSuspenseQuery(rosterQuery);
  const [group, setGroup] = useState("all");
  const [position, setPosition] = useState("all");
  const [search, setSearch] = useState("");
  const groups = [
    ...new Map(
      data.players.map((player) => [player.age_group_id, player.age_group_name]),
    ).entries(),
  ];
  const positions = [
    ...new Set(data.players.map((player) => player.position).filter(Boolean)),
  ].sort();
  const statsById = new Map(data.stats.map((stat) => [stat.id, stat]));
  const topScorers = data.stats.filter((player) => player.goals > 0).slice(0, 5);
  const visiblePlayers = data.players.filter(
    (player) =>
      (group === "all" || player.age_group_id === group) &&
      (position === "all" || player.position === position) &&
      player.full_name
        .toLocaleLowerCase("id-ID")
        .includes(search.trim().toLocaleLowerCase("id-ID")),
  );

  return (
    <SiteLayout>
      <PageHero title="Skuad Pemain" subtitle="Kenali pemain aktif SSB Astro M.E Makassar." />
      <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
        {topScorers.length ? (
          <section className="mb-8 border-b pb-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase text-primary">Rekap pemain</p>
                <h2 className="mt-1 font-display text-2xl font-bold uppercase">Pencetak Gol</h2>
              </div>
              <span className="text-xs text-muted-foreground">Dari laga selesai</span>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {topScorers.map((player, index) => (
                <Link
                  key={player.id}
                  to="/pemain/$playerId"
                  params={{ playerId: player.id }}
                  className="group flex items-center justify-between gap-3 rounded-sm bg-muted px-3 py-2 transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs text-muted-foreground">
                      {index + 1} · {player.age_group_name}
                    </p>
                    <p className="truncate font-semibold group-hover:text-primary">
                      {player.full_name}
                    </p>
                  </div>
                  <strong className="font-display text-xl">{player.goals}</strong>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
        <div className="mb-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_12rem]">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari nama pemain"
            aria-label="Cari nama pemain"
          />
          <Select value={group} onValueChange={setGroup}>
            <SelectTrigger aria-label="Kelompok umur">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua kelompok</SelectItem>
              {groups.map(([id, name]) => (
                <SelectItem key={id} value={id}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={position} onValueChange={setPosition}>
            <SelectTrigger aria-label="Posisi">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua posisi</SelectItem>
              {positions.map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {visiblePlayers.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {visiblePlayers.map((player) => {
              const photoUrl = publicMediaUrl(player.public_photo_path);
              const stats = statsById.get(player.id);
              return (
                <Link
                  key={player.id}
                  to="/pemain/$playerId"
                  params={{ playerId: player.id }}
                  className="group block cursor-pointer overflow-hidden rounded-md border bg-card transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="aspect-[4/5] overflow-hidden bg-muted">
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt={`Foto ${player.full_name}`}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="grid size-full place-items-center font-display text-6xl font-bold text-muted-foreground">
                        {player.full_name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="p-3 sm:p-4">
                    <p className="text-xs font-semibold uppercase text-primary">
                      {player.age_group_name}
                    </p>
                    <h2 className="mt-1 truncate font-display text-lg font-bold uppercase group-hover:text-primary">
                      {player.full_name}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {player.position || "Posisi belum ditentukan"}
                    </p>
                    <div className="mt-3 flex items-center justify-between border-t pt-2 text-sm">
                      <span className="font-semibold">
                        {player.jersey_number !== null ? `#${player.jersey_number}` : "Tanpa nomor"}
                      </span>
                      {stats ? (
                        <span className="text-xs text-muted-foreground">
                          {stats.appearances} laga · {stats.goals} gol
                        </span>
                      ) : null}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
            Tidak ada pemain yang cocok dengan saringan.
          </p>
        )}
      </div>
    </SiteLayout>
  );
}
