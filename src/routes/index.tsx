import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, ClipboardCheck, Trophy, Users } from "lucide-react";
const logoUrl = "/logo-ssb.png";
import { Button } from "@/components/ui/button";
import { SiteLayout } from "@/components/site-layout";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { homeQuery } from "@/lib/site.queries";
import { tanggal } from "@/lib/format";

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

const FEATURES = [
  { icon: Users, title: "Kelompok umur", text: "Latihan disesuaikan dengan usia dan tahap perkembangan anak." },
  { icon: CalendarDays, title: "Jadwal & absensi", text: "Orang tua dapat memantau jadwal dan kehadiran latihan." },
  { icon: ClipboardCheck, title: "Rapor perkembangan", text: "Pelatih menilai teknik, fisik, taktik, dan sikap." },
  { icon: Trophy, title: "Jalur kompetisi", text: "Kesempatan tampil di turnamen dan pertandingan." },
];

function Index() {
  const { data } = useSuspenseQuery(homeQuery);
  const { settings, groups, posts, albums } = data;
  return (
    <SiteLayout>
      <section className="bg-hero text-secondary-foreground">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-[1.3fr_1fr] md:py-20">
          <div>
            <p className="inline-block rounded-full border border-gold/50 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-gold">
              Sekolah Sepak Bola · Makassar
            </p>
            <h1 className="mt-5 font-display text-5xl font-bold uppercase leading-[1.05] md:text-7xl">
              SSB Astro M.E <span className="text-gold">Makassar</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg opacity-90">{settings.tagline}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              {settings.ppdb_open ? (
                <Button asChild size="lg">
                  <Link to="/ppdb">
                    Daftar Sekarang <ArrowRight className="size-4" />
                  </Link>
                </Button>
              ) : null}
              <Button asChild size="lg" variant="outline" className="border-secondary-foreground/40 bg-transparent text-secondary-foreground hover:bg-secondary-foreground/10 hover:text-secondary-foreground">
                <Link to="/ppdb/status">Cek Status Pendaftaran</Link>
              </Button>
            </div>
          </div>
          <div className="flex justify-center">
            <img
              src={logoUrl}
              alt="Logo SSB Astro M.E Makassar"
              fetchPriority="high"
              className="h-72 w-auto drop-shadow-2xl md:h-96"
              onError={(event) => { event.currentTarget.style.display = "none"; const fallback = event.currentTarget.nextElementSibling; if (fallback instanceof HTMLElement) fallback.classList.remove("hidden"); }}
            />
            <span className="hidden h-72 w-72 items-center justify-center rounded-full border-8 border-gold/30 bg-primary text-5xl font-bold text-primary-foreground md:h-96 md:w-96">SSB</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="grid gap-10 md:grid-cols-[1fr_1.2fr]">
          <div>
            <h2 className="font-display text-3xl font-bold uppercase">Sekilas SSB</h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">{settings.about}</p>
            <Button asChild variant="link" className="mt-2 px-0">
              <Link to="/profil">
                Baca profil lengkap <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-lg border border-border bg-card p-5 shadow-card">
                <f.icon className="size-6 text-primary" />
                <h3 className="mt-3 font-display text-lg font-semibold uppercase">{f.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {groups.length > 0 ? (
        <section className="bg-muted">
          <div className="mx-auto max-w-6xl px-4 py-14">
            <h2 className="font-display text-3xl font-bold uppercase">Kelompok Umur</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {groups.map((g) => (
                <div key={g.id} className="rounded-lg border-t-4 border-primary bg-card p-5">
                  <p className="font-display text-3xl font-bold text-primary">{g.name}</p>
                  <p className="mt-2 text-sm text-muted-foreground">{g.description}</p>
                </div>
              ))}
            </div>
          </div>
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
          <p className="mt-6 text-muted-foreground">Belum ada berita.</p>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {posts.map((p) => (
              <Link
                key={p.id}
                to="/berita/$slug"
                params={{ slug: p.slug }}
                className="group overflow-hidden rounded-lg border border-border bg-card transition-shadow hover:shadow-card"
              >
                {p.cover_url ? (
                  <img src={p.cover_url} alt="" loading="lazy" className="aspect-video w-full object-cover" />
                ) : (
                  <div className="bg-hero flex aspect-video items-center justify-center">
                    <img src={logoUrl} alt="Logo SSB Astro M.E Makassar" loading="lazy" className="h-20 w-auto opacity-90" />
                  </div>
                )}
                <div className="p-5">
                  <p className="text-xs text-muted-foreground">{tanggal(p.published_at)}</p>
                  <h3 className="mt-1 font-display text-xl font-semibold group-hover:text-primary">{p.title}</h3>
                  <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{p.excerpt}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {albums.length > 0 ? (
        <section className="bg-muted">
          <div className="mx-auto max-w-6xl px-4 py-14">
            <div className="flex items-end justify-between gap-4">
              <h2 className="font-display text-3xl font-bold uppercase">Dokumentasi</h2>
              <Link to="/dokumentasi" className="text-sm font-semibold text-primary hover:underline">
                Semua album
              </Link>
            </div>
            <div className="mt-6 grid gap-6 md:grid-cols-3">
              {albums.map((a) => (
                <Link
                  key={a.id}
                  to="/dokumentasi/$albumId"
                  params={{ albumId: a.id }}
                  className="overflow-hidden rounded-lg bg-card"
                >
                  {a.cover_url ? (
                    <img src={a.cover_url} alt="" loading="lazy" className="aspect-video w-full object-cover" />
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

      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-12 md:flex-row md:items-center">
          <div>
            <h2 className="font-display text-3xl font-bold uppercase">Siap bergabung?</h2>
            <p className="mt-1 opacity-90">Daftarkan putra-putri Anda secara online, lalu pantau statusnya kapan saja.</p>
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
