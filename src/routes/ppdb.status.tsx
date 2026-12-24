import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertCircle, ArrowRight, Check, Copy, Upload } from "lucide-react";
import { PageHero, SiteLayout } from "@/components/site-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PPDB_STATUS_LABEL, PAYMENT_STATUS_LABEL, rupiah, tanggal } from "@/lib/format";
import { checkFile, uploadPrivate } from "@/lib/files";
import { attachPpdbProof, checkPpdbStatus } from "@/lib/ppdb.functions";
import { cleanupPpdbUpload } from "@/lib/files.functions";
import { settingsQuery } from "@/lib/site.queries";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PpdbFormPrint } from "@/components/ppdb-form-print";
import { useOnlineStatus } from "@/hooks/use-online-status";

export const Route = createFileRoute("/ppdb/status")({
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  head: () => ({
    meta: [
      { title: "Cek Status Pendaftaran - SSB Astro M.E Makassar" },
      {
        name: "description",
        content: "Pantau status pendaftaran calon pemain SSB Astro M.E Makassar.",
      },
      { property: "og:title", content: "Cek Status Pendaftaran - SSB Astro M.E Makassar" },
      {
        property: "og:description",
        content: "Lihat status seleksi dan pembayaran PPDB SSB Astro M.E Makassar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PpdbStatus,
});

type StatusData = {
  id: string;
  child_name: string;
  created_at: string;
  payment_method: string;
  payment_status: string;
  registration_fee: number | null;
  reg_code: string;
  status: string;
  nickname?: string | null;
  school_address?: string | null;
  school_grade?: string | null;
  height_cm?: number | null;
  weight_kg?: number | null;
  blood_type?: string | null;
  medical_history?: string | null;
  parent_occupation?: string | null;
};

function PpdbStatus() {
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const [checking, setChecking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<StatusData | null>(null);
  const [lookup, setLookup] = useState({ code: "", birth_date: "" });
  const [copied, setCopied] = useState(false);
  const online = useOnlineStatus();

  async function copyRegistrationCode() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.reg_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Kode pendaftaran tidak dapat disalin di perangkat ini.");
    }
  }

  async function handleLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecking(true);
    setError("");
    setResult(null);
    try {
      const response = await checkPpdbStatus({ data: lookup });
      if (!response.found) {
        setError("Pendaftaran tidak ditemukan. Periksa kode dan tanggal lahir.");
        return;
      }
      setResult(response);
    } catch {
      setError("Status pendaftaran gagal dimuat.");
    } finally {
      setChecking(false);
    }
  }

  async function handleProof(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!result) return;
    const file = new FormData(event.currentTarget).get("proof") as File | null;
    if (!file || file.size === 0) {
      setError("Pilih bukti transfer terlebih dahulu.");
      return;
    }
    const fileError = checkFile(file, true);
    if (fileError) {
      setError(fileError);
      return;
    }

    setUploading(true);
    setError("");
    let path: string | null = null;
    try {
      path = await uploadPrivate(`ppdb/${result.id}`, "bukti-transfer", file);
      const attached = await attachPpdbProof({
        data: { code: lookup.code, birth_date: lookup.birth_date, path },
      });
      if (!attached.ok) throw new Error("Bukti transfer gagal dilampirkan.");
      setResult({ ...result, payment_status: "menunggu_verifikasi", payment_method: "transfer" });
    } catch (proofError) {
      if (path) await cleanupPpdbUpload({ data: { id: result.id, path } });
      setError(
        proofError instanceof Error ? proofError.message : "Bukti transfer gagal dilampirkan.",
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <SiteLayout>
      <PageHero
        title="Cek Status Pendaftaran"
        subtitle="Gunakan kode pendaftaran dan tanggal lahir calon pemain."
      />
      <section className="mx-auto max-w-3xl px-4 py-10">
        <Card>
          <CardHeader>
            <CardTitle>Pelacakan Pendaftaran</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleLookup}
              className="grid gap-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
            >
              <div className="grid gap-2">
                <Label htmlFor="code">Kode pendaftaran</Label>
                <Input
                  id="code"
                  value={lookup.code}
                  onChange={(event) => setLookup((v) => ({ ...v, code: event.target.value }))}
                  placeholder="PPDB-2026-XXXXXX"
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="birth_date">Tanggal lahir</Label>
                <Input
                  id="birth_date"
                  type="date"
                  value={lookup.birth_date}
                  onChange={(event) => setLookup((v) => ({ ...v, birth_date: event.target.value }))}
                  required
                />
              </div>
              <Button type="submit" disabled={checking}>
                {checking ? "Memeriksa..." : "Cek Status"}
                <ArrowRight className="size-4" />
              </Button>
            </form>
            {error ? (
              <p className="mt-5 flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                {error}
              </p>
            ) : null}
          </CardContent>
        </Card>

        {result ? (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Hasil Pendaftaran</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Info label="Nama calon pemain" value={result.child_name} />
                <div className="rounded-sm border border-gold/40 bg-accent/40 p-4">
                  <p className="text-xs text-muted-foreground">Kode pendaftaran</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className="min-w-0 break-all font-mono font-bold tabular-nums">
                      {result.reg_code}
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => void copyRegistrationCode()}
                      aria-label="Salin kode pendaftaran"
                    >
                      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                    </Button>
                  </div>
                </div>
                <Info label="Tanggal daftar" value={tanggal(result.created_at)} />
                <Info
                  label="Biaya pendaftaran saat mendaftar"
                  value={
                    result.registration_fee === null
                      ? "Belum tercatat"
                      : rupiah(result.registration_fee)
                  }
                />
                <Info
                  label="Status seleksi"
                  value={PPDB_STATUS_LABEL[result.status] ?? result.status}
                />
                <Info
                  label="Status pembayaran"
                  value={PAYMENT_STATUS_LABEL[result.payment_status] ?? result.payment_status}
                />
                <Info
                  label="Metode pembayaran"
                  value={result.payment_method === "transfer" ? "Transfer bank" : "Bayar langsung"}
                />
              </div>
              <ol
                className="grid gap-3 border-y border-border py-5 sm:grid-cols-3"
                aria-label="Tahapan pendaftaran"
              >
                {[
                  { label: "Pendaftaran dikirim", state: "complete" },
                  {
                    label: "Seleksi",
                    state:
                      result.status === "ditolak"
                        ? "rejected"
                        : result.status === "diterima"
                          ? "complete"
                          : "current",
                  },
                  {
                    label: "Pembayaran",
                    state:
                      result.payment_status === "lunas"
                        ? "complete"
                        : result.status === "ditolak"
                          ? "waiting"
                          : "current",
                  },
                ].map((step, index) => (
                  <li
                    key={step.label}
                    className="flex items-center gap-3 sm:flex-col sm:items-start"
                  >
                    <span
                      className={`grid size-7 shrink-0 place-items-center rounded-full border text-xs font-semibold ${step.state === "complete" ? "border-success bg-success text-success-foreground" : step.state === "rejected" ? "border-destructive bg-destructive text-destructive-foreground" : step.state === "current" ? "border-primary text-primary" : "border-border text-muted-foreground"}`}
                    >
                      {step.state === "complete" ? <Check className="size-4" /> : index + 1}
                    </span>
                    <span>
                      <span className="block text-sm font-medium">{step.label}</span>
                      <span
                        className={`text-xs ${step.state === "rejected" ? "text-destructive" : "text-muted-foreground"}`}
                      >
                        {step.state === "complete"
                          ? "Selesai"
                          : step.state === "rejected"
                            ? "Ditolak"
                            : step.state === "current"
                              ? "Berlangsung"
                              : "Menunggu"}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
              {result.status === "baru" &&
              result.payment_method === "transfer" &&
              result.payment_status === "belum" ? (
                <form onSubmit={handleProof} className="rounded-md border p-4">
                  <p className="font-semibold">Lampirkan bukti transfer</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Gunakan berkas gambar atau PDF maksimal 5 MB.
                  </p>
                  {!online ? (
                    <p className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                      Perangkat sedang offline. Bukti transfer belum dapat diunggah.
                    </p>
                  ) : null}
                  <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="grid flex-1 gap-2">
                      <Label htmlFor="proof">Bukti transfer</Label>
                      <Input id="proof" name="proof" type="file" accept="image/*,.pdf" required />
                    </div>
                    <Button type="submit" disabled={uploading || !online}>
                      <Upload className="size-4" />
                      {uploading ? "Mengunggah..." : "Unggah Bukti"}
                    </Button>
                  </div>
                </form>
              ) : null}

              <div className="flex flex-wrap gap-3">
                <PpdbFormPrint
                  record={result}
                  settings={settings}
                  mode="ringkas"
                  triggerLabel="Cetak / Unduh Bukti & Formulir SSB"
                />
                <Button asChild variant="outline">
                  <Link to="/ppdb">Daftar pemain baru</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </section>
    </SiteLayout>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-semibold">{value}</p>
    </div>
  );
}
