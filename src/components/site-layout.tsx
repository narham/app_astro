import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarDays, Home, Menu, Newspaper, UserRound, Users } from "lucide-react";
const logoUrl = "/logo-ssb.png";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";

const NAV = [
  { to: "/", label: "Beranda" },
  { to: "/pertandingan", label: "Pertandingan" },
  { to: "/pemain", label: "Pemain" },
  { to: "/profil", label: "Profil" },
  { to: "/berita", label: "Berita" },
  { to: "/dokumentasi", label: "Dokumentasi" },
  { to: "/ppdb", label: "PPDB" },
] as const;

const MOBILE_NAV = [
  { to: "/", label: "Beranda", icon: Home },
  { to: "/pertandingan", label: "Pertandingan", icon: CalendarDays },
  { to: "/pemain", label: "Pemain", icon: Users },
  { to: "/berita", label: "Berita", icon: Newspaper },
] as const;

function AccountButton({ onClick }: { onClick?: () => void }) {
  const { session } = useAuth();
  return session ? (
    <Button asChild variant="secondary" {...(onClick ? { onClick } : {})}>
      <Link to="/app">Ruang Internal</Link>
    </Button>
  ) : (
    <Button asChild variant="secondary" {...(onClick ? { onClick } : {})}>
      <Link to="/masuk">Masuk</Link>
    </Button>
  );
}

export function SiteLayout({
  children,
  mobileNavigation = true,
}: {
  children: ReactNode;
  mobileNavigation?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { session } = useAuth();
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            <img src={logoUrl} alt="Logo SSB Astro M.E Makassar" className="h-10 w-auto shrink-0" />
            <span className="truncate font-display text-base font-semibold leading-tight sm:text-lg">
              <span className="uppercase">SSB Astro M.E</span>{" "}
              <span className="hidden text-primary sm:inline">Makassar</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Menu utama">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.to === "/" }}
                className="rounded-sm px-2.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:text-primary"
              >
                {item.label}
              </Link>
            ))}
            <div className="ml-2">
              <AccountButton />
            </div>
          </nav>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="md:hidden" aria-label="Buka menu">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 border-l border-border p-6">
              <SheetTitle className="font-display uppercase">Menu</SheetTitle>
              <nav className="mt-4 flex flex-col gap-1" aria-label="Menu utama">
                {NAV.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    activeOptions={{ exact: item.to === "/" }}
                    onClick={() => setOpen(false)}
                    className="rounded-md px-3 py-2.5 text-base font-medium data-[status=active]:bg-accent data-[status=active]:text-primary"
                  >
                    {item.label}
                  </Link>
                ))}
                <div className="mt-4">
                  <AccountButton onClick={() => setOpen(false)} />
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </header>
      <main
        className={
          mobileNavigation
            ? "flex-1 pb-[calc(3.75rem+env(safe-area-inset-bottom))] md:pb-0"
            : "flex-1"
        }
      >
        {children}
      </main>
      <footer
        className={`bg-secondary text-secondary-foreground ${mobileNavigation ? "pb-[calc(3.75rem+env(safe-area-inset-bottom))] md:pb-0" : ""}`}
      >
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
          <div className="flex items-start gap-4">
            <img
              src={logoUrl}
              alt="Logo SSB Astro M.E Makassar"
              loading="lazy"
              className="h-20 w-auto shrink-0"
            />
            <div>
              <p className="font-display text-xl font-semibold">SSB Astro M.E Makassar</p>
              <p className="mt-2 max-w-xs text-sm leading-relaxed opacity-75">
                Sekolah sepak bola untuk anak dan remaja di Makassar.
              </p>
            </div>
          </div>
          <div>
            <p className="font-display text-sm font-semibold uppercase text-gold">Jelajahi</p>
            <ul className="mt-3 space-y-2 text-sm opacity-85">
              {NAV.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="hover:underline">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-display text-sm font-semibold uppercase text-gold">Pendaftaran</p>
            <ul className="mt-3 space-y-2 text-sm opacity-85">
              <li>
                <Link to="/ppdb" className="hover:underline">
                  Daftar pemain baru
                </Link>
              </li>
              <li>
                <Link to="/ppdb/status" className="hover:underline">
                  Cek status pendaftaran
                </Link>
              </li>
              <li>
                <Link to="/masuk" className="hover:underline">
                  Masuk ruang internal
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-sidebar-border py-4 text-center text-xs opacity-60">
          © {new Date().getFullYear()} SSB Astro M.E Makassar
        </div>
      </footer>
      {mobileNavigation ? (
        <nav
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background/95 px-1 pt-1 backdrop-blur-md md:hidden"
          style={{ paddingBottom: "max(0.25rem, env(safe-area-inset-bottom))" }}
          aria-label="Navigasi ponsel"
        >
          {MOBILE_NAV.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: to === "/" }}
              className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-sm px-1 text-[10px] font-medium text-muted-foreground data-[status=active]:text-primary"
            >
              <Icon className="size-4" />
              <span>{label}</span>
            </Link>
          ))}
          <Link
            to={session ? "/app" : "/masuk"}
            activeOptions={{ exact: true }}
            className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-sm px-1 text-[10px] font-medium text-muted-foreground data-[status=active]:text-primary"
          >
            <UserRound className="size-4" />
            <span>{session ? "Ruang" : "Masuk"}</span>
          </Link>
        </nav>
      ) : null}
    </div>
  );
}

export function PageHero({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <section className="bg-hero relative overflow-hidden border-b border-gold/30 text-secondary-foreground">
      <div className="mx-auto max-w-6xl px-4 py-7 sm:py-10 md:py-14">
        <p className="mb-2 text-xs font-semibold uppercase text-gold">SSB Astro M.E Makassar</p>
        <h1 className="max-w-4xl font-display text-2xl font-semibold leading-tight sm:text-4xl md:text-5xl">
          {title}
        </h1>
        {subtitle ? <p className="mt-3 max-w-2xl leading-relaxed opacity-80">{subtitle}</p> : null}
      </div>
    </section>
  );
}
