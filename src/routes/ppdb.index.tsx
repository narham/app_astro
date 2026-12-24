import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, CheckCircle2, Upload } from "lucide-react";
import { SiteLayout, PageHero } from "@/components/site-layout";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { settingsQuery } from "@/lib/site.queries";
import { submitPpdb } from "@/lib/ppdb.functions";
import { cleanupPpdbUpload } from "@/lib/files.functions";
import { checkFile, uploadPrivate } from "@/lib/files";
import { rupiah } from "@/lib/format";
import { PpdbFormPrint, type PpdbPrintRecord } from "@/components/ppdb-form-print";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { createUuidV4 } from "@/lib/uuid";

export const Route = createFileRoute("/ppdb/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  head: () => ({
    meta: [
      { title: "Pendaftaran Online (PPDB) - SSB Astro M.E Makassar" },
      {
        name: "description",
        content: "Daftarkan calon pemain SSB Astro M.E Makassar secara online.",
      },
      { property: "og:title", content: "Pendaftaran Online (PPDB) - SSB Astro M.E Makassar" },
      {
        property: "og:description",
        content: "Formulir pendaftaran calon pemain SSB Astro M.E Makassar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PpdbRegistration,
});

function optionalNumber(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function PpdbRegistration() {
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedCode, setSubmittedCode] = useState("");
  const [submittedRecord, setSubmittedRecord] = useState<PpdbPrintRecord | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"transfer" | "langsung">("transfer");
  const online = useOnlineStatus();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!navigator.onLine) {
      setError("Koneksi internet terputus. Sambungkan perangkat lalu kirim pendaftaran kembali.");
      return;
    }

    const form = event.currentTarget;
    const formData = new FormData(form);
    const photo = formData.get("photo") as File | null;
    const document = formData.get("document") as File | null;
    const proof = formData.get("proof") as File | null;

    if (!photo || photo.size === 0 || !document || document.size === 0) {
      setError("Pasfoto dan akta kelahiran/KK wajib dilampirkan.");
      return;
    }
    if (paymentMethod === "transfer" && (!proof || proof.size === 0)) {
      setError("Bukti transfer wajib dilampirkan untuk metode transfer.");
      return;
    }

    const photoError = photo ? checkFile(photo, false) : null;
    const documentError = document ? checkFile(document, true) : null;
    const proofError = proof && proof.size > 0 ? checkFile(proof, true) : null;
    if (photoError || documentError || proofError) {
      setError(photoError ?? documentError ?? proofError ?? "Berkas tidak valid.");
      return;
    }

    const id = createUuidV4();
    if (!id) {
      setError(
        "Browser tidak mendukung pembuatan ID pendaftaran. Perbarui browser atau gunakan browser lain.",
      );
      return;
    }

    setSubmitting(true);
    const uploadedPaths: string[] = [];
    try {
      const photoPath = await uploadPrivate(`ppdb/${id}`, "pasfoto", photo);
      uploadedPaths.push(photoPath);
      const documentPath = await uploadPrivate(`ppdb/${id}`, "dokumen", document);
      uploadedPaths.push(documentPath);
      const proofPath =
        paymentMethod === "transfer" && proof?.size
          ? await uploadPrivate(`ppdb/${id}`, "bukti-transfer", proof)
          : null;
      if (proofPath) uploadedPaths.push(proofPath);

      const result = await submitPpdb({
        data: {
          id,
          child_name: String(formData.get("child_name") ?? ""),
          birth_date: String(formData.get("birth_date") ?? ""),
          birth_place: String(formData.get("birth_place") ?? ""),
          gender: String(formData.get("gender") ?? "L") as "L" | "P",
          position: String(formData.get("position") ?? ""),
          nickname: String(formData.get("nickname") ?? ""),
          school: String(formData.get("school") ?? ""),
          school_address: String(formData.get("school_address") ?? ""),
          school_grade: String(formData.get("school_grade") ?? ""),
          height_cm: optionalNumber(formData.get("height_cm")),
          weight_kg: optionalNumber(formData.get("weight_kg")),
          blood_type: String(formData.get("blood_type") ?? ""),
          medical_history: String(formData.get("medical_history") ?? ""),
          address: String(formData.get("address") ?? ""),
          parent_name: String(formData.get("parent_name") ?? ""),
          parent_occupation: String(formData.get("parent_occupation") ?? ""),
          parent_email: String(formData.get("parent_email") ?? ""),
          parent_phone: String(formData.get("parent_phone") ?? ""),
          payment_method: paymentMethod,
          photo_path: photoPath,
          document_path: documentPath,
          payment_proof_path: proofPath,
        },
      });

      if (!result.ok) {
        await Promise.all(uploadedPaths.map((path) => cleanupPpdbUpload({ data: { id, path } })));
        setError(result.error);
        return;
      }
      setSubmittedCode(result.reg_code);
      setSubmittedRecord({
        reg_code: result.reg_code,
        created_at: result.created_at,
        child_name: String(formData.get("child_name") ?? ""),
        birth_date: String(formData.get("birth_date") ?? ""),
        birth_place: String(formData.get("birth_place") ?? ""),
        gender: String(formData.get("gender") ?? ""),
        position: String(formData.get("position") ?? ""),
        nickname: String(formData.get("nickname") ?? ""),
        school: String(formData.get("school") ?? ""),
        school_address: String(formData.get("school_address") ?? ""),
        school_grade: String(formData.get("school_grade") ?? ""),
        height_cm: optionalNumber(formData.get("height_cm")),
        weight_kg: optionalNumber(formData.get("weight_kg")),
        blood_type: String(formData.get("blood_type") ?? ""),
        medical_history: String(formData.get("medical_history") ?? ""),
        address: String(formData.get("address") ?? ""),
        parent_name: String(formData.get("parent_name") ?? ""),
        parent_occupation: String(formData.get("parent_occupation") ?? ""),
        parent_email: String(formData.get("parent_email") ?? ""),
        parent_phone: String(formData.get("parent_phone") ?? ""),
        payment_method: paymentMethod,
        registration_fee: result.registration_fee,
        payment_status: proofPath ? "menunggu_verifikasi" : "belum",
        status: "baru",
        photo,
        hasPhoto: Boolean(photoPath),
        hasBirthDocument: Boolean(documentPath),
        hasPaymentProof: Boolean(proofPath),
      });
      form.reset();
    } catch (uploadError) {
      await Promise.all(uploadedPaths.map((path) => cleanupPpdbUpload({ data: { id, path } })));
      setError(uploadError instanceof Error ? uploadError.message : "Pendaftaran gagal disimpan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SiteLayout>
      <PageHero
        title="Pendaftaran Pemain Baru"
        subtitle="Lengkapi data calon pemain dan orang tua sebelum mengirim pendaftaran."
      />
      <section className="mx-auto max-w-5xl px-4 py-10">
        {!settings.ppdb_open ? (
          <Card className="border-destructive/30">
            <CardContent className="flex items-start gap-3 p-6">
              <AlertCircle className="mt-0.5 size-5 text-destructive" />
              <div>
                <p className="font-semibold">Pendaftaran sedang ditutup</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Silakan cek kembali pada periode PPDB berikutnya.
                </p>
              </div>
            </CardContent>
          </Card>
        ) : submittedCode ? (
          <Card className="mx-auto max-w-2xl border-primary/30">
            <CardContent className="p-7 text-center">
              <CheckCircle2 className="mx-auto size-12 text-primary" />
              <h2 className="mt-4 font-display text-2xl font-bold uppercase">
                Pendaftaran berhasil dikirim
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Simpan kode berikut untuk mengecek status pendaftaran.
              </p>
              <p className="mt-5 rounded-md bg-muted px-4 py-4 font-mono text-xl font-bold tracking-wide text-primary">
                {submittedCode}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {submittedRecord ? (
                  <PpdbFormPrint record={submittedRecord} settings={settings} />
                ) : null}
                <Button asChild>
                  <Link to="/ppdb/status">Cek Status</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/ppdb">
                    <ArrowLeft className="size-4" /> Daftar lagi
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1fr_280px]">
            <div className="space-y-6">
              <ol
                className="grid grid-cols-3 border-y border-border py-4 text-xs sm:text-sm"
                aria-label="Kelompok informasi pendaftaran"
              >
                {[
                  { label: "Calon pemain", target: "ppdb-calon-pemain" },
                  { label: "Orang tua", target: "ppdb-orang-tua" },
                  { label: "Pembayaran", target: "ppdb-pembayaran" },
                ].map(({ label, target }, index) => (
                  <li key={target} className="font-medium">
                    <a
                      href={`#${target}`}
                      className="flex min-h-10 items-center gap-2 rounded-sm hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-xs text-secondary-foreground">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span>{label}</span>
                    </a>
                  </li>
                ))}
              </ol>
              <Card id="ppdb-calon-pemain" className="scroll-mt-20">
                <CardHeader>
                  <p className="text-xs font-semibold uppercase text-primary">01 / Identitas</p>
                  <CardTitle>Data Calon Pemain</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-5 sm:grid-cols-2">
                  <Field label="Nama lengkap" htmlFor="child_name">
                    <Input id="child_name" name="child_name" required />
                  </Field>
                  <Field label="Nama panggilan" htmlFor="nickname">
                    <Input id="nickname" name="nickname" />
                  </Field>
                  <Field label="Tempat lahir" htmlFor="birth_place">
                    <Input id="birth_place" name="birth_place" required />
                  </Field>
                  <Field label="Tanggal lahir" htmlFor="birth_date">
                    <Input id="birth_date" name="birth_date" type="date" required />
                  </Field>
                  <div className="grid gap-2">
                    <Label htmlFor="gender">Jenis kelamin</Label>
                    <select
                      id="gender"
                      name="gender"
                      required
                      className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="L">Laki-laki</option>
                      <option value="P">Perempuan</option>
                    </select>
                  </div>
                  <Field label="Posisi bermain" htmlFor="position">
                    <Input
                      id="position"
                      name="position"
                      placeholder="Kiper, bek, gelandang, atau penyerang"
                    />
                  </Field>
                  <Field label="Sekolah" htmlFor="school">
                    <Input id="school" name="school" />
                  </Field>
                  <Field label="Kelas" htmlFor="school_grade">
                    <Input id="school_grade" name="school_grade" />
                  </Field>
                  <div className="grid gap-2 sm:col-span-2">
                    <Label htmlFor="address">Alamat rumah</Label>
                    <Textarea id="address" name="address" required minLength={5} maxLength={300} />
                  </div>
                  <div className="grid gap-2 sm:col-span-2">
                    <Label htmlFor="school_address">Alamat sekolah</Label>
                    <Textarea id="school_address" name="school_address" maxLength={300} />
                  </div>
                  <Field label="Tinggi badan (cm)" htmlFor="height_cm">
                    <Input
                      id="height_cm"
                      name="height_cm"
                      type="number"
                      min="1"
                      max="300"
                      step="0.1"
                    />
                  </Field>
                  <Field label="Berat badan (kg)" htmlFor="weight_kg">
                    <Input
                      id="weight_kg"
                      name="weight_kg"
                      type="number"
                      min="1"
                      max="300"
                      step="0.1"
                    />
                  </Field>
                  <Field label="Golongan darah" htmlFor="blood_type">
                    <Input id="blood_type" name="blood_type" placeholder="A, B, AB, atau O" />
                  </Field>
                  <div className="grid gap-2 sm:col-span-2">
                    <Label htmlFor="medical_history">Riwayat penyakit kronis / alergi</Label>
                    <Textarea id="medical_history" name="medical_history" maxLength={500} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="photo">Pasfoto</Label>
                    <Input id="photo" name="photo" type="file" accept="image/*" required />
                    <p className="text-xs text-muted-foreground">Gambar, maksimal 5 MB.</p>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="document">Akta kelahiran / KK</Label>
                    <Input
                      id="document"
                      name="document"
                      type="file"
                      accept="image/*,.pdf"
                      required
                    />
                    <p className="text-xs text-muted-foreground">Gambar atau PDF, maksimal 5 MB.</p>
                  </div>
                </CardContent>
              </Card>

              <Card id="ppdb-orang-tua" className="scroll-mt-20">
                <CardHeader>
                  <p className="text-xs font-semibold uppercase text-primary">02 / Wali</p>
                  <CardTitle>Data Orang Tua</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-5 sm:grid-cols-2">
                  <Field label="Nama orang tua/wali" htmlFor="parent_name">
                    <Input id="parent_name" name="parent_name" required />
                  </Field>
                  <Field label="Pekerjaan" htmlFor="parent_occupation">
                    <Input id="parent_occupation" name="parent_occupation" />
                  </Field>
                  <Field label="Email" htmlFor="parent_email">
                    <Input id="parent_email" name="parent_email" type="email" required />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Nomor WhatsApp / telepon" htmlFor="parent_phone">
                      <Input id="parent_phone" name="parent_phone" required />
                    </Field>
                  </div>
                </CardContent>
              </Card>

              <Card id="ppdb-pembayaran" className="scroll-mt-20">
                <CardHeader>
                  <p className="text-xs font-semibold uppercase text-primary">03 / Administrasi</p>
                  <CardTitle>Pembayaran Pendaftaran</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="flex cursor-pointer items-start gap-3 rounded-md border p-4 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                      <input
                        type="radio"
                        name="payment_method"
                        value="transfer"
                        checked={paymentMethod === "transfer"}
                        onChange={() => setPaymentMethod("transfer")}
                        className="mt-1"
                      />
                      <span>
                        <span className="font-semibold">Transfer bank</span>
                        <span className="mt-1 block text-sm text-muted-foreground">
                          Unggah bukti pembayaran.
                        </span>
                      </span>
                    </label>
                    <label className="flex cursor-pointer items-start gap-3 rounded-md border p-4 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                      <input
                        type="radio"
                        name="payment_method"
                        value="langsung"
                        checked={paymentMethod === "langsung"}
                        onChange={() => setPaymentMethod("langsung")}
                        className="mt-1"
                      />
                      <span>
                        <span className="font-semibold">Bayar langsung</span>
                        <span className="mt-1 block text-sm text-muted-foreground">
                          Bayar di sekretariat SSB.
                        </span>
                      </span>
                    </label>
                  </div>
                  {settings.bank_info ? (
                    <p className="rounded-md bg-muted p-4 text-sm whitespace-pre-line">
                      {settings.bank_info}
                    </p>
                  ) : null}
                  {paymentMethod === "transfer" ? (
                    <div className="grid gap-2">
                      <Label htmlFor="proof">Bukti transfer</Label>
                      <Input id="proof" name="proof" type="file" accept="image/*,.pdf" required />
                      <p className="text-xs text-muted-foreground">
                        Gambar atau PDF, maksimal 5 MB.
                      </p>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </div>

            <aside className="lg:sticky lg:top-24 lg:self-start">
              <Card>
                <CardHeader>
                  <CardTitle>Ringkasan</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm text-muted-foreground">Biaya pendaftaran</span>
                    <strong className="tabular-nums">{rupiah(settings.registration_fee)}</strong>
                  </div>
                  {error ? (
                    <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                      {error}
                    </p>
                  ) : null}
                  {!online ? (
                    <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                      Perangkat sedang offline. Pendaftaran belum dapat dikirim.
                    </p>
                  ) : null}
                  <Button type="submit" className="w-full" disabled={submitting || !online}>
                    <Upload className="size-4" />
                    {submitting ? "Mengirim..." : "Kirim Pendaftaran"}
                  </Button>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Dokumen disimpan tertutup dan hanya dapat diakses oleh pengurus berwenang.
                  </p>
                </CardContent>
              </Card>
            </aside>
          </form>
        )}
      </section>
    </SiteLayout>
  );
}
