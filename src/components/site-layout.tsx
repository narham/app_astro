import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Menu } from "lucide-react";
const logoUrl = "/logo-ssb.png";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";

const NAV = [
  { to: "/", label: "Beranda" },
  { to: "/profil", label: "Profil" },
  { to: "/berita", label: "Berita" },
  { to: "/dokumentasi", label: "Dokumentasi" },
  { to: "/ppdb", label: "PPDB" },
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

export function SiteLayout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <img src={logoUrl} alt="Logo SSB Astro M.E Makassar" className="h-11 w-auto shrink-0" />
            <span className="truncate font-display text-lg font-semibold uppercase leading-tight">
              SSB Astro M.E <span className="text-primary">Makassar</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Menu utama">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.to === "/" }}
                className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:text-primary"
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
            <SheetContent side="right" className="w-72 p-6">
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
      <main className="flex-1">{children}</main>
      <footer className="bg-secondary text-secondary-foreground">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div className="flex items-start gap-4">
            <img src={logoUrl} alt="Logo SSB Astro M.E Makassar" loading="lazy" className="h-20 w-auto shrink-0" />
            <div>
              <p className="font-display text-xl font-semibold uppercase">SSB Astro M.E Makassar</p>
              <p className="mt-1 text-sm opacity-75">Sekolah sepak bola untuk anak dan remaja di Makassar.</p>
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
    </div>
  );
}

export function PageHero({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <section className="bg-hero text-secondary-foreground">
      <div className="mx-auto max-w-6xl px-4 py-12 md:py-16">
        <h1 className="font-display text-4xl font-bold uppercase md:text-5xl">{title}</h1>
        {subtitle ? <p className="mt-3 max-w-2xl text-base opacity-85">{subtitle}</p> : null}
      </div>
    </section>
  );
}
