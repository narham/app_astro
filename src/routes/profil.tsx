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
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-[1.6fr_1fr] md:gap-16">
        <div className="space-y-10">
          <section>
            <p className="text-xs font-semibold uppercase text-primary">01 / Identitas</p>
            <h2 className="mt-2 font-display text-2xl font-semibold">Tentang Kami</h2>
            <p className="mt-3 whitespace-pre-line leading-relaxed text-muted-foreground">{s.about}</p>
          </section>
          <section className="border-y border-border py-7">
            <p className="text-xs font-semibold uppercase text-gold-foreground">02 / Arah</p>
            <h2 className="mt-2 font-display text-2xl font-semibold">Visi</h2>
            <p className="mt-3 whitespace-pre-line leading-relaxed text-accent-foreground">{s.vision}</p>
          </section>
          <section>
            <p className="text-xs font-semibold uppercase text-primary">03 / Komitmen</p>
            <h2 className="mt-2 font-display text-2xl font-semibold">Misi</h2>
            <p className="mt-3 whitespace-pre-line leading-relaxed text-muted-foreground">{s.mission}</p>
          </section>
        </div>
        <aside className="h-fit border-t-2 border-primary bg-card p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase text-primary">Hubungi kami</p>
          <h2 className="mt-2 font-display text-xl font-semibold">Kontak</h2>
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
