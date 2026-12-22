import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { PageHero, SiteLayout } from "@/components/site-layout";

export function ComingSoon({ title }: { title: string }) {
  return (
    <SiteLayout>
      <PageHero title={title} />
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-lg text-muted-foreground">Halaman ini sedang disiapkan dan belum dapat digunakan.</p>
        <Button asChild className="mt-6">
          <Link to="/">Ke beranda</Link>
        </Button>
      </div>
    </SiteLayout>
  );
}
