import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Mail, MapPin, Phone } from "lucide-react";
import { PageHero, SiteLayout } from "@/components/site-layout";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { settingsQuery } from "@/lib/site.queries";

export const Route = createFileRoute("/profil")({
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  head: () => ({
    meta: [
      { title: "Profil - SSB Astro M.E Makassar" },
      { name: "description", content: "Profil, visi, misi, dan kontak SSB Astro M.E Makassar." },
      { property: "og:title", content: "Profil - SSB Astro M.E Makassar" },
      { property: "og:description", content: "Profil, visi, misi, dan kontak SSB Astro M.E Makassar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function ProfilPage() {
  const { data: s } = useSuspenseQuery(settingsQuery);
  return (
    <SiteLayout>
      <PageHero title="Profil SSB" subtitle={s.tagline} />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-[1.6fr_1fr]">
        <div className="space-y-10">
          <section>
            <h2 className="font-display text-2xl font-bold uppercase">Tentang Kami</h2>
            <p className="mt-3 whitespace-pre-line leading-relaxed text-muted-foreground">{s.about}</p>
          </section>
          <section className="rounded-lg border-l-4 border-gold bg-accent p-6">
            <h2 className="font-display text-2xl font-bold uppercase">Visi</h2>
            <p className="mt-3 whitespace-pre-line leading-relaxed text-accent-foreground">{s.vision}</p>
          </section>
          <section>
            <h2 className="font-display text-2xl font-bold uppercase">Misi</h2>
            <p className="mt-3 whitespace-pre-line leading-relaxed text-muted-foreground">{s.mission}</p>
          </section>
        </div>
        <aside className="h-fit rounded-lg border border-border bg-card p-6 shadow-card">
          <h2 className="font-display text-xl font-bold uppercase">Kontak</h2>
          <ul className="mt-4 space-y-4 text-sm">
            <li className="flex gap-3">
              <MapPin className="size-5 shrink-0 text-primary" />
              <span>{s.address}</span>
            </li>
            <li className="flex gap-3">
              <Phone className="size-5 shrink-0 text-primary" />
              <span>{s.phone}</span>
            </li>
            <li className="flex gap-3">
              <Mail className="size-5 shrink-0 text-primary" />
              <span className="break-all">{s.email}</span>
            </li>
          </ul>
        </aside>
      </div>
    </SiteLayout>
  );
}
