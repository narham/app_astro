import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { PageHero, SiteLayout } from "@/components/site-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { matchQuery } from "@/lib/site.queries";
import { publicMediaUrl } from "@/lib/match-utils";
import { tanggal } from "@/lib/format";
import type { Json } from "@/integrations/supabase/types";

export const Route = createFileRoute("/pertandingan/$matchId")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(matchQuery(params.matchId)),
  head: ({ loaderData }) => {
    const title = loaderData
      ? `${loaderData.opponent} - Pertandingan SSB Astro M.E Makassar`
      : "Detail Pertandingan - SSB Astro M.E Makassar";
    return {
      meta: [
        { title },
        {
          name: "description",
          content: "Detail pertandingan dan susunan tim SSB Astro M.E Makassar.",
        },
        { property: "og:title", content: title },
        {
          property: "og:description",
          content: "Detail pertandingan dan susunan tim SSB Astro M.E Makassar.",
        },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: MatchDetailPage,
  errorComponent: RouteError,
  notFoundComponent: () => (
    <SiteLayout>
      <RouteNotFound />
    </SiteLayout>
  ),
});

type LineupPlayer = {
  id: string;
  full_name: string;
  position: string;
  jersey_number: number | null;
  public_photo_path: string | null;
  is_captain: boolean;
  goals: number;
  assists: number;
};
type MatchCoach = { full_name: string; role: string };
const COACH_ROLE_LABEL: Record<string, string> = {
  pelatih_kepala: "Pelatih kepala",
  asisten: "Asisten",
  pelatih_kiper: "Pelatih kiper",
  ofisial: "Ofisial",
};

function parseArray<T>(value: Json): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function MatchDetailPage() {
  const { matchId } = Route.useParams();
  const { data: match } = useSuspenseQuery(matchQuery(matchId));
  const starting = parseArray<LineupPlayer>(match.starting_lineup);
  const substitutes = parseArray<LineupPlayer>(match.substitutes);
  const coaches = parseArray<MatchCoach>(match.coaches);
  const finished = match.status === "selesai";
  return (
    <SiteLayout>
      <PageHero
        title={match.opponent}
        subtitle={`${match.age_group_name} · ${match.type === "resmi" ? "Resmi" : "Uji coba"}${match.competition ? ` · ${match.competition}` : ""}`}
      />
      <article className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:py-12">
        <Button asChild variant="ghost" className="-ml-3">
          <Link to="/pertandingan">
            <ArrowLeft className="size-4" /> Semua pertandingan
          </Link>
        </Button>
        <Card>
          <CardContent className="grid gap-5 p-5 sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:p-8">
            <div className="text-center sm:text-left">
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                {match.home_away === "kandang" ? "Kandang" : "Tandang"}
              </p>
              <p className="mt-1 font-display text-xl font-bold uppercase">
                SSB Astro M.E Makassar
              </p>
            </div>
            <div className="text-center">
              {finished ? (
                <p className="font-display text-4xl font-bold">
                  {match.our_score ?? 0} - {match.opponent_score ?? 0}
                </p>
              ) : (
                <p className="font-display text-2xl font-semibold">
                  {tanggal(match.match_date, "d MMM yyyy")}
                </p>
              )}
              <p className="mt-1 text-sm text-muted-foreground">
                {match.kickoff_time.slice(0, 5)} · {match.venue || "Tempat belum ditentukan"}
              </p>
            </div>
            <div className="text-center sm:text-right">
              <p className="text-xs font-semibold uppercase text-muted-foreground">Lawan</p>
              <p className="mt-1 font-display text-xl font-bold uppercase">{match.opponent}</p>
            </div>
          </CardContent>
        </Card>
        {match.note ? (
          <p className="whitespace-pre-line text-sm text-muted-foreground">{match.note}</p>
        ) : null}
        <section className="grid gap-6 md:grid-cols-2">
          <Lineup title="Pemain inti" players={starting} />
          <Lineup title="Cadangan" players={substitutes} />
        </section>
        <section>
          <h2 className="font-display text-2xl font-bold uppercase">Pelatih dan ofisial</h2>
          {coaches.length ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {coaches.map((coach, index) => (
                <span
                  key={`${coach.full_name}-${index}`}
                  className="rounded-md border px-3 py-2 text-sm"
                >
                  {coach.full_name} · {COACH_ROLE_LABEL[coach.role] ?? coach.role}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">Susunan pelatih belum diumumkan.</p>
          )}
        </section>
      </article>
    </SiteLayout>
  );
}

function Lineup({ title, players }: { title: string; players: LineupPlayer[] }) {
  return (
    <section>
      <h2 className="font-display text-2xl font-bold uppercase">{title}</h2>
      {players.length ? (
        <div className="mt-3 grid gap-2">
          {players.map((player) => {
            const photoUrl = publicMediaUrl(player.public_photo_path);
            return (
              <div key={player.id} className="flex items-center gap-3 rounded-md border p-3">
                {photoUrl ? (
                  <img src={photoUrl} alt="" className="size-11 rounded-sm object-cover" />
                ) : (
                  <span className="grid size-11 shrink-0 place-items-center rounded-sm bg-muted font-semibold">
                    {player.full_name.slice(0, 1)}
                  </span>
                )}
                {player.jersey_number !== null ? (
                  <span className="w-7 text-center font-display text-lg font-bold">
                    {player.jersey_number}
                  </span>
                ) : null}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {player.full_name}
                    {player.is_captain ? " · Kapten" : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {player.position || "Posisi belum ditentukan"}
                  </p>
                </div>
                {player.goals > 0 ? (
                  <span className="text-xs font-semibold">{player.goals} gol</span>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-3 rounded-md border border-dashed p-5 text-sm text-muted-foreground">
          Susunan belum diumumkan.
        </p>
      )}
    </section>
  );
}
