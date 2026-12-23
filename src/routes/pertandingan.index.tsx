import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Trophy } from "lucide-react";
import { PageHero, SiteLayout } from "@/components/site-layout";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { matchesQuery, standingsQuery } from "@/lib/site.queries";
import { tanggal } from "@/lib/format";
import type { Database } from "@/integrations/supabase/types";

export const Route = createFileRoute("/pertandingan/")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(matchesQuery),
      context.queryClient.ensureQueryData(standingsQuery),
    ]),
  head: () => ({
    meta: [
      { title: "Pertandingan - SSB Astro M.E Makassar" },
      {
        name: "description",
        content:
          "Jadwal pertandingan resmi dan uji coba, hasil terakhir, dan rekap SSB Astro M.E Makassar.",
      },
      { property: "og:title", content: "Pertandingan - SSB Astro M.E Makassar" },
      {
        property: "og:description",
        content: "Jadwal dan hasil pertandingan SSB Astro M.E Makassar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MatchIndexPage,
});

const TYPE_LABEL: Record<string, string> = { resmi: "Resmi", ujicoba: "Uji coba" };

function MatchIndexPage() {
  const { data: matches } = useSuspenseQuery(matchesQuery);
  const { data: standings } = useSuspenseQuery(standingsQuery);
  const [type, setType] = useState("all");
  const [ageGroup, setAgeGroup] = useState("all");
  const groups = [
    ...new Map(matches.map((match) => [match.age_group_id, match.age_group_name])).entries(),
  ];
  const filtered = matches.filter(
    (match) =>
      (type === "all" || match.type === type) &&
      (ageGroup === "all" || match.age_group_id === ageGroup),
  );
  const upcoming = filtered.filter((match) => match.status === "dijadwalkan");
  const results = filtered
    .filter((match) => match.status === "selesai")
    .sort((a, b) =>
      `${b.match_date}T${b.kickoff_time}`.localeCompare(`${a.match_date}T${a.kickoff_time}`),
    );

  return (
    <SiteLayout>
      <PageHero
        title="Pertandingan"
        subtitle="Jadwal, hasil, dan catatan pertandingan SSB Astro M.E Makassar."
      />
      <div className="mx-auto max-w-6xl space-y-12 px-4 py-8 sm:py-12">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Select value={type} onValueChange={setType}>
            <SelectTrigger aria-label="Saring jenis pertandingan" className="sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua jenis</SelectItem>
              <SelectItem value="resmi">Resmi</SelectItem>
              <SelectItem value="ujicoba">Uji coba</SelectItem>
            </SelectContent>
          </Select>
          <Select value={ageGroup} onValueChange={setAgeGroup}>
            <SelectTrigger aria-label="Saring kelompok umur" className="sm:w-48">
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
        </div>

        <section>
          <div className="mb-4 flex items-center gap-2">
            <CalendarDays className="size-5 text-primary" />
            <h2 className="font-display text-2xl font-bold uppercase">Jadwal mendatang</h2>
          </div>
          {upcoming.length ? (
            <div className="grid gap-3 md:grid-cols-2">
              {upcoming.map((match) => (
                <MatchCard key={match.id} match={match} />
              ))}
            </div>
          ) : (
            <p className="rounded-md border border-dashed p-6 text-sm text-muted-foreground">
              Belum ada jadwal mendatang.
            </p>
          )}
        </section>

        <section>
          <div className="mb-4 flex items-center gap-2">
            <Trophy className="size-5 text-primary" />
            <h2 className="font-display text-2xl font-bold uppercase">Hasil terakhir</h2>
          </div>
          {results.length ? (
            <div className="grid gap-3 md:grid-cols-2">
              {results.map((match) => (
                <MatchCard key={match.id} match={match} />
              ))}
            </div>
          ) : (
            <p className="rounded-md border border-dashed p-6 text-sm text-muted-foreground">
              Belum ada hasil pertandingan.
            </p>
          )}
        </section>

        <section>
          <h2 className="font-display text-2xl font-bold uppercase">Rekap resmi SSB</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {standings.map((row) => (
              <Card key={row.age_group_id}>
                <CardContent className="p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-semibold">{row.age_group_name}</h3>
                    <span className="text-xs text-muted-foreground">{row.played} laga</span>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {row.won} menang · {row.drawn} seri · {row.lost} kalah
                  </p>
                  <p className="mt-1 text-sm">
                    Gol {row.goals_for}-{row.goals_against} · <strong>{row.points} poin</strong>
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </SiteLayout>
  );
}

type PublicMatch = Database["public"]["Functions"]["public_matches"]["Returns"][number];

function MatchCard({ match }: { match: PublicMatch }) {
  const finished = match.status === "selesai";
  return (
    <Link to="/pertandingan/$matchId" params={{ matchId: match.id }} className="group block">
      <Card className="h-full transition-colors group-hover:border-primary/50">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-sm bg-primary/10 px-2 py-1 font-semibold text-primary">
              {TYPE_LABEL[match.type] ?? match.type}
            </span>
            <span className="text-muted-foreground">{match.age_group_name}</span>
            <span className="ml-auto text-muted-foreground">
              {tanggal(match.match_date, "d MMM yyyy")} · {match.kickoff_time.slice(0, 5)}
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">
                SSB Astro M.E Makassar {match.home_away === "tandang" ? "(Tandang)" : "(Kandang)"}
              </p>
              <p className="mt-1 truncate font-display text-xl font-bold uppercase">
                {match.opponent}
              </p>
              {match.venue ? (
                <p className="mt-1 truncate text-sm text-muted-foreground">{match.venue}</p>
              ) : null}
            </div>
            {finished ? (
              <strong className="shrink-0 font-display text-2xl">
                {match.our_score ?? 0} - {match.opponent_score ?? 0}
              </strong>
            ) : (
              <ArrowRight className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
