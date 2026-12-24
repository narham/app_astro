import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function RouteError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="font-display text-2xl font-semibold uppercase">Halaman gagal dimuat</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Terjadi kesalahan saat mengambil data. Silakan coba lagi.
      </p>
      <Button
        className="mt-6"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Coba lagi
      </Button>
    </div>
  );
}

export function RouteNotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="font-display text-2xl font-semibold uppercase">Tidak ditemukan</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Data yang Anda cari tidak ada atau sudah dihapus.
      </p>
      <Button asChild className="mt-6">
        <Link to="/">Ke beranda</Link>
      </Button>
    </div>
  );
}
