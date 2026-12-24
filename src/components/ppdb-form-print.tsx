import { useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PAYMENT_STATUS_LABEL, PPDB_STATUS_LABEL, rupiah, tanggal } from "@/lib/format";

export type PpdbPrintRecord = {
  reg_code: string;
  created_at: string;
  child_name: string;
  birth_date?: string | null;
  birth_place?: string | null;
  gender?: string | null;
  position?: string | null;
  nickname?: string | null;
  school?: string | null;
  school_address?: string | null;
  school_grade?: string | null;
  height_cm?: number | null;
  weight_kg?: number | null;
  blood_type?: string | null;
  medical_history?: string | null;
  address?: string | null;
  parent_name?: string | null;
  parent_occupation?: string | null;
  parent_phone?: string | null;
  parent_email?: string | null;
  payment_method?: string | null;
  registration_fee: number | null;
  payment_status?: string | null;
  status?: string | null;
  age_group?: string | null;
  photo?: string | File | null;
  hasPhoto?: boolean;
  hasBirthDocument?: boolean;
  hasPaymentProof?: boolean;
};

export type PpdbPrintSettings = {
  name?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
};

export function PpdbFormPrint({
  record,
  settings,
  mode = "lengkap",
  triggerLabel = "Cetak / Unduh Formulir SSB",
}: {
  record: PpdbPrintRecord;
  settings: PpdbPrintSettings;
  mode?: "lengkap" | "ringkas";
  triggerLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <Printer className="size-4" />
        {triggerLabel}
      </Button>
      <PpdbFormPrintDialog
        open={open}
        onOpenChange={setOpen}
        record={record}
        settings={settings}
        mode={mode}
      />
    </>
  );
}

export function PpdbFormPrintDialog({
  record,
  settings,
  mode = "lengkap",
  open,
  onOpenChange,
  notice,
}: {
  record: PpdbPrintRecord;
  settings: PpdbPrintSettings;
  mode?: "lengkap" | "ringkas";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notice?: string | undefined;
}) {
  const [photoPreview, setPhotoPreview] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [downloadSuccess, setDownloadSuccess] = useState("");

  useEffect(() => {
    if (!record.photo) {
      setPhotoPreview("");
      return;
    }
    if (typeof record.photo === "string") {
      setPhotoPreview(record.photo);
      return;
    }
    const objectUrl = URL.createObjectURL(record.photo);
    setPhotoPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [record.photo]);

  async function loadImageDataUrl(url: string): Promise<string | null> {
    try {
      const response = await fetch(url, { mode: "cors", cache: "no-store" });
      if (!response.ok) return null;
      const blob = await response.blob();
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
    } catch {
      return null;
    }
  }

  async function downloadPdf() {
    const sheet = document.querySelector<HTMLElement>(".ppdb-print-root");
    if (!sheet) {
      setDownloadError("Lembar formulir belum siap untuk diunduh.");
      return;
    }

    setDownloading(true);
    setDownloadError("");
    setDownloadSuccess("");
    const paymentLabel = record.payment_status
      ? (PAYMENT_STATUS_LABEL[record.payment_status] ?? record.payment_status)
      : "Belum tercatat";
    const registrationLabel = record.status
      ? (PPDB_STATUS_LABEL[record.status] ?? record.status)
      : "Sedang diperiksa";
    const today = tanggal(new Date().toISOString(), "d MMMM yyyy");
    try {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF("p", "mm", "a4");
      const logoUrl = "/logo-ssb.png";
      const logoDataUrl = await loadImageDataUrl(logoUrl);
      const pageWidth = pdf.internal.pageSize.getWidth();
      const margin = 10;
      const contentWidth = pageWidth - margin * 2;
      let y = 12;

      const ensureSpace = (needed: number) => {
        if (y + needed > 287) {
          pdf.addPage();
          y = 12;
        }
      };
      const tableRow = (
        leftLabel: string,
        leftValue?: string | null,
        rightLabel?: string,
        rightValue?: string | null,
        rowHeight = 9,
      ) => {
        ensureSpace(rowHeight);
        const leftLabelWidth = 28;
        const leftValueWidth = 62;
        const rightLabelWidth = 33;
        const rightValueWidth = contentWidth - leftLabelWidth - leftValueWidth - rightLabelWidth;
        const rightStart = margin + leftLabelWidth + leftValueWidth;
        const rightValueStart = rightStart + rightLabelWidth;

        pdf.setDrawColor(0);
        pdf.setFontSize(8);
        pdf.rect(margin, y, contentWidth, rowHeight);
        pdf.line(margin + leftLabelWidth, y, margin + leftLabelWidth, y + rowHeight);
        pdf.line(
          margin + leftLabelWidth + leftValueWidth,
          y,
          margin + leftLabelWidth + leftValueWidth,
          y + rowHeight,
        );
        pdf.line(rightValueStart, y, rightValueStart, y + rowHeight);

        pdf.setFont("helvetica", "bold");
        pdf.text(leftLabel, margin + 2, y + 5.5);
        pdf.setFont("helvetica", "normal");
        pdf.text(
          pdf.splitTextToSize(leftValue?.trim() || "", leftValueWidth - 4),
          margin + leftLabelWidth + 2,
          y + 5,
        );

        if (rightLabel) {
          pdf.setFont("helvetica", "bold");
          pdf.text(rightLabel, rightStart + 2, y + 5.5);
          pdf.setFont("helvetica", "normal");
          pdf.text(
            pdf.splitTextToSize(rightValue?.trim() || "", rightValueWidth - 4),
            rightValueStart + 2,
            y + 5,
          );
        }
        y += rowHeight;
      };
      const heading = (text: string) => {
        ensureSpace(12);
        pdf.setDrawColor(0);
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(11);
        pdf.text(text, margin, y);
        y += 2;
        pdf.line(margin, y, pageWidth - margin, y);
        y += 6;
      };

      const headerTop = y;
      if (logoDataUrl) {
        try {
          pdf.addImage(logoDataUrl, "PNG", margin, headerTop - 2, 18, 18);
        } catch {
          // Logo gagal dimuat: tetap lanjutkan PDF tanpa logo.
        }
      }

      pdf.setTextColor(0, 0, 0);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(10);
      pdf.text(settings.name || "SSB Astro M.E Makassar", pageWidth / 2, y, { align: "center" });
      y += 5;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      pdf.text(settings.address || "Alamat sekretariat", pageWidth / 2, y, { align: "center" });
      y += 4;
      pdf.text([settings.phone, settings.email].filter(Boolean).join(" - "), pageWidth / 2, y, {
        align: "center",
      });
      y += 12;

      pdf.setDrawColor(0);
      pdf.setLineWidth(0.5);
      pdf.line(margin, y - 4, pageWidth - margin, y - 4);

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(13);
      pdf.text(
        mode === "lengkap" ? "FORMULIR PENDAFTARAN SISWA BARU" : "BUKTI PENDAFTARAN SISWA BARU",
        pageWidth / 2,
        y,
        { align: "center" },
      );
      y += 8;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      pdf.text(`Kode: ${record.reg_code}`, margin, y);
      pdf.text(`Tanggal: ${tanggal(record.created_at, "d MMMM yyyy")}`, margin + 70, y);
      y += 7;

      if (mode === "lengkap") {
        if (photoPreview) {
          const photoDataUrl = await loadImageDataUrl(photoPreview);
          if (photoDataUrl) {
            try {
              const format = photoDataUrl.startsWith("data:image/png")
                ? "PNG"
                : photoDataUrl.startsWith("data:image/webp")
                  ? "WEBP"
                  : "JPEG";
              pdf.rect(pageWidth - margin - 30, headerTop - 2, 30, 40);
              pdf.addImage(photoDataUrl, format, pageWidth - margin - 30, headerTop - 2, 30, 40);
            } catch {
              pdf.rect(pageWidth - margin - 30, headerTop - 2, 30, 40);
              pdf.setFont("helvetica", "normal");
              pdf.setFontSize(8);
              pdf.text("PAS FOTO", pageWidth - margin - 15, headerTop + 20, { align: "center" });
            }
          }
        } else {
          pdf.rect(pageWidth - margin - 30, headerTop - 2, 30, 40);
          pdf.setFont("helvetica", "normal");
          pdf.setFontSize(8);
          pdf.text("PAS FOTO", pageWidth - margin - 15, headerTop + 20, { align: "center" });
        }

        heading("A. Biodata Calon Pemain");
        tableRow("Nama lengkap", record.child_name, "Nama panggilan", record.nickname);
        tableRow(
          "Tempat lahir",
          record.birth_place,
          "Tanggal lahir",
          record.birth_date ? tanggal(record.birth_date) : "",
        );
        tableRow(
          "Jenis kelamin",
          record.gender === "L" ? "Laki-laki" : record.gender === "P" ? "Perempuan" : "",
          "Posisi bermain",
          record.position,
        );
        tableRow("Asal sekolah", record.school, "Kelas", record.school_grade);
        tableRow("Alamat rumah", record.address, undefined, undefined, 12);
        tableRow("Alamat sekolah", record.school_address, undefined, undefined, 12);
        tableRow(
          "Tinggi badan",
          record.height_cm == null ? "" : `${record.height_cm} cm`,
          "Berat badan",
          record.weight_kg == null ? "" : `${record.weight_kg} kg`,
        );
        tableRow(
          "Golongan darah",
          record.blood_type,
          "Riwayat penyakit / alergi",
          record.medical_history,
          12,
        );

        heading("B. Orang Tua / Wali & Pembayaran");
        tableRow("Nama wali", record.parent_name, "Pekerjaan", record.parent_occupation);
        tableRow("No. WhatsApp", record.parent_phone, "Email", record.parent_email);
        tableRow(
          "Metode pembayaran",
          record.payment_method === "transfer"
            ? "Transfer bank"
            : record.payment_method === "langsung"
              ? "Bayar langsung"
              : "-",
          "Biaya saat daftar",
          record.registration_fee == null ? "Belum tercatat" : rupiah(record.registration_fee),
        );
        tableRow("Status pembayaran", paymentLabel, "Status seleksi", registrationLabel);

        heading("C. Checklist Persyaratan");
        const checklist = [
          record.hasBirthDocument
            ? "[x] Akta kelahiran (1 lembar)"
            : "[ ] Akta kelahiran (1 lembar)",
          record.hasBirthDocument ? "[x] Fotokopi KK (1 lembar)" : "[ ] Fotokopi KK (1 lembar)",
          record.hasPhoto ? "[x] Pasfoto 3 x 4 (digital)" : "[ ] Pasfoto 3 x 4 (digital)",
          record.payment_method === "transfer" && record.hasPaymentProof
            ? "[x] Bukti transfer"
            : "[ ] Bukti transfer",
          "[ ] Sepatu bola",
          "[ ] Shin guard",
        ];
        pdf.setDrawColor(0);
        pdf.setFontSize(8);
        for (let index = 0; index < checklist.length; index += 2) {
          ensureSpace(8);
          pdf.rect(margin, y, contentWidth, 8);
          pdf.line(margin + contentWidth / 2, y, margin + contentWidth / 2, y + 8);
          pdf.setFont("helvetica", "normal");
          pdf.text(checklist[index] ?? "", margin + 2, y + 5.5);
          pdf.text(checklist[index + 1] ?? "", margin + contentWidth / 2 + 2, y + 5.5);
          y += 8;
        }

        heading("D. Pernyataan Kesanggupan");
        const statement =
          "Saya menyatakan data benar dan bersedia mematuhi peraturan SSB, disiplin, sportivitas, hadir latihan, serta ketentuan iuran bulanan (SPP).";
        const statementLines = pdf.splitTextToSize(statement, contentWidth);
        pdf.rect(margin, y, contentWidth, statementLines.length * 4.5 + 8);
        pdf.setFont("helvetica", "normal");
        pdf.text(statementLines, margin + 2, y + 5);
        y += statementLines.length * 4.5 + 12;

        heading("E. Pengesahan");
        pdf.text("Makassar, " + today, pageWidth - margin, y - 1, { align: "right" });
        const signatures = ["Orang Tua / Wali", "Calon Pemain", "Pengurus / Ketua SSB"];
        signatures.forEach((label, index) => {
          const x = margin + index * (contentWidth / 3);
          pdf.line(x + 4, y + 24, x + contentWidth / 3 - 4, y + 24);
          pdf.text(label, x + contentWidth / 6, y + 29, { align: "center" });
        });
      } else {
        heading("Ringkasan Pendaftaran");
        tableRow("Nama calon pemain", record.child_name);
        tableRow("Status pendaftaran", registrationLabel, "Status pembayaran", paymentLabel);
        tableRow(
          "Metode pembayaran",
          record.payment_method === "transfer"
            ? "Transfer bank"
            : record.payment_method === "langsung"
              ? "Bayar langsung"
              : "-",
          "Biaya pendaftaran",
          record.registration_fee == null ? "Belum tercatat" : rupiah(record.registration_fee),
        );
        y += 8;
        const note =
          "Simpan bukti ini dan bawa bersama dokumen persyaratan saat verifikasi di sekretariat SSB. Data alamat dan dokumen pribadi tidak dicetak pada bukti ringkas ini.";
        const noteLines = pdf.splitTextToSize(note, contentWidth);
        pdf.setFont("helvetica", "normal");
        pdf.text(noteLines, margin, y);
        y += noteLines.length * 4.5 + 22;
        pdf.line(margin, y, margin + 70, y);
        pdf.text("Orang Tua / Wali", margin + 35, y + 5, { align: "center" });
        pdf.line(pageWidth - margin - 70, y, pageWidth - margin, y);
        pdf.text("Petugas Sekretariat", pageWidth - margin - 35, y + 5, { align: "center" });
      }

      const blob = pdf.output("blob");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Formulir-SSB-${record.reg_code}.pdf`;
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      setDownloadSuccess("PDF disiapkan. Periksa folder unduhan browser.");
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : "PDF gagal dibuat.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="ppdb-print-dialog max-h-[90vh] max-w-4xl overflow-y-auto">
        <DialogHeader className="ppdb-print-dialog-header">
          <DialogTitle>Pratinjau formulir SSB</DialogTitle>
        </DialogHeader>
        {notice ? (
          <p role="status" className="text-sm text-muted-foreground">
            {notice}
          </p>
        ) : null}
        {downloadError ? (
          <p role="alert" className="text-sm text-destructive">
            {downloadError}
          </p>
        ) : null}
        {downloadSuccess ? (
          <p role="status" className="text-sm text-success">
            {downloadSuccess}
          </p>
        ) : null}
        <FormSheet record={record} settings={settings} mode={mode} photoPreview={photoPreview} />
        <DialogFooter className="ppdb-print-actions">
          <Button
            type="button"
            variant="outline"
            disabled={downloading}
            onClick={() => void downloadPdf()}
          >
            <Download className="size-4" />
            {downloading ? "Menyiapkan PDF..." : "Unduh PDF"}
          </Button>
          <Button type="button" onClick={() => window.print()}>
            <Printer className="size-4" />
            Cetak / Simpan PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FormSheet({
  record,
  settings,
  mode,
  photoPreview,
}: {
  record: PpdbPrintRecord;
  settings: PpdbPrintSettings;
  mode: "lengkap" | "ringkas";
  photoPreview: string;
}) {
  const full = mode === "lengkap";
  const today = tanggal(new Date().toISOString(), "d MMMM yyyy");
  const paymentLabel = record.payment_status
    ? (PAYMENT_STATUS_LABEL[record.payment_status] ?? record.payment_status)
    : "Belum tercatat";
  const registrationLabel = record.status
    ? (PPDB_STATUS_LABEL[record.status] ?? record.status)
    : "Sedang diperiksa";

  return (
    <article className="ppdb-print-root mx-auto w-full max-w-[210mm] border border-border bg-white p-6 text-black shadow-sm sm:p-8">
      <header className="flex items-center gap-4 border-b-2 border-black pb-3">
        <img
          src="/logo-ssb.png"
          alt="Logo SSB Astro M.E Makassar"
          className="size-16 object-contain"
        />
        <div className="min-w-0 flex-1 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.12em]">Formulir Resmi</p>
          <h1 className="mt-1 text-xl font-extrabold uppercase">
            {settings.name || "SSB Astro M.E Makassar"}
          </h1>
          <p className="mt-1 text-xs">{settings.address || "Alamat sekretariat"}</p>
          <p className="text-xs">
            {[settings.phone, settings.email].filter(Boolean).join(" · ") ||
              "Telepon / WhatsApp · Email"}
          </p>
        </div>
        {full ? (
          <div className="grid h-[40mm] w-[30mm] shrink-0 place-items-center border border-black text-center text-[10px]">
            {photoPreview ? (
              <img
                src={photoPreview}
                alt={`Pasfoto ${record.child_name}`}
                className="size-full object-cover"
              />
            ) : (
              <span>
                Pasfoto
                <br />3 × 4
              </span>
            )}
          </div>
        ) : null}
      </header>

      <div className="py-3 text-center">
        <h2 className="text-base font-bold uppercase">
          {full ? "Formulir Pendaftaran Siswa Baru" : "Bukti Pendaftaran Siswa Baru"}
        </h2>
        <div className="mt-2 flex flex-wrap justify-center gap-x-6 gap-y-1 text-xs">
          <p>
            <strong>Kode:</strong> {record.reg_code}
          </p>
          <p>
            <strong>Tanggal:</strong> {tanggal(record.created_at, "d MMMM yyyy")}
          </p>
          {full ? (
            <p>
              <strong>Kelompok umur:</strong> {record.age_group || "Diisi pengurus"}
            </p>
          ) : null}
        </div>
      </div>

      {full ? (
        <>
          <PrintSection title="A. Biodata Calon Pemain">
            <FormFieldsTable
              rows={[
                {
                  label: "Nama lengkap",
                  value: record.child_name,
                  secondLabel: "Nama panggilan",
                  secondValue: record.nickname,
                },
                {
                  label: "Tempat lahir",
                  value: record.birth_place,
                  secondLabel: "Tanggal lahir",
                  secondValue: record.birth_date ? tanggal(record.birth_date) : "",
                },
                {
                  label: "Jenis kelamin",
                  value:
                    record.gender === "L" ? "Laki-laki" : record.gender === "P" ? "Perempuan" : "",
                  secondLabel: "Posisi bermain",
                  secondValue: record.position,
                },
                {
                  label: "Asal sekolah",
                  value: record.school,
                  secondLabel: "Kelas",
                  secondValue: record.school_grade,
                },
                { label: "Alamat rumah", value: record.address, wide: true },
                { label: "Alamat sekolah", value: record.school_address, wide: true },
                {
                  label: "Tinggi badan",
                  value:
                    record.height_cm === null || record.height_cm === undefined
                      ? ""
                      : `${record.height_cm} cm`,
                  secondLabel: "Berat badan",
                  secondValue:
                    record.weight_kg === null || record.weight_kg === undefined
                      ? ""
                      : `${record.weight_kg} kg`,
                },
                {
                  label: "Golongan darah",
                  value: record.blood_type,
                  secondLabel: "Riwayat penyakit kronis / alergi",
                  secondValue: record.medical_history,
                },
              ]}
            />
          </PrintSection>

          <PrintSection title="B. Data Orang Tua / Wali & Pembayaran">
            <FormFieldsTable
              rows={[
                {
                  label: "Nama orang tua / wali",
                  value: record.parent_name,
                  secondLabel: "Pekerjaan",
                  secondValue: record.parent_occupation,
                },
                {
                  label: "No. WhatsApp / telepon",
                  value: record.parent_phone,
                  secondLabel: "Email",
                  secondValue: record.parent_email,
                },
                {
                  label: "Metode pembayaran",
                  value:
                    record.payment_method === "transfer"
                      ? "Transfer bank"
                      : record.payment_method === "langsung"
                        ? "Bayar langsung"
                        : "-",
                  secondLabel: "Biaya saat mendaftar",
                  secondValue:
                    record.registration_fee === null
                      ? "Belum tercatat"
                      : rupiah(record.registration_fee),
                },
                {
                  label: "Status pembayaran",
                  value: paymentLabel,
                  secondLabel: "Status seleksi",
                  secondValue: registrationLabel,
                },
              ]}
            />
          </PrintSection>

          <PrintSection title="C. Checklist Persyaratan">
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              <Checklist checked />
              <Checklist checked={record.hasPhoto ?? Boolean(record.photo)}>
                Pasfoto 3 × 4 (digital)
              </Checklist>
              <Checklist checked={record.hasBirthDocument}>
                Fotokopi akta kelahiran (1 lembar)
              </Checklist>
              <Checklist checked={record.hasBirthDocument}>Fotokopi KK (1 lembar)</Checklist>
              {record.payment_method === "transfer" ? (
                <Checklist checked={record.hasPaymentProof}>Bukti transfer</Checklist>
              ) : null}
              <Checklist checked={false}>Sepatu bola</Checklist>
              <Checklist checked={false}>Shin guard</Checklist>
            </div>
          </PrintSection>

          <PrintSection title="D. Pernyataan Kesanggupan & Tata Tertib">
            <p className="text-xs leading-relaxed">
              Saya menyatakan bahwa data yang diberikan benar. Saya bersedia mematuhi peraturan SSB,
              menjaga disiplin dan sportivitas, mengikuti jadwal latihan, serta memenuhi ketentuan
              iuran bulanan (SPP) yang berlaku.
            </p>
            <div className="mt-2 grid grid-cols-2 gap-3 text-xs">
              <PrintField label="Nama panggilan pemain" />
              <PrintField label="Catatan pengurus" />
            </div>
          </PrintSection>

          <div className="mt-4 text-right text-xs">Makassar, {today}</div>
          <div className="mt-2 grid grid-cols-3 gap-3 text-center text-xs">
            <Signature label="Orang Tua / Wali" />
            <Signature label="Calon Pemain" />
            <Signature label="Pengurus / Ketua SSB" stamp />
          </div>
        </>
      ) : (
        <>
          <PrintSection title="Ringkasan Pendaftaran">
            <PrintField label="Nama calon pemain" value={record.child_name} />
            <PrintField label="Status pendaftaran" value={registrationLabel} />
            <PrintField label="Status pembayaran" value={paymentLabel} />
            <PrintField
              label="Metode pembayaran"
              value={
                record.payment_method === "transfer"
                  ? "Transfer bank"
                  : record.payment_method === "langsung"
                    ? "Bayar langsung"
                    : "-"
              }
            />
            <PrintField
              label="Biaya pendaftaran"
              value={
                record.registration_fee === null
                  ? "Belum tercatat"
                  : rupiah(record.registration_fee)
              }
            />
          </PrintSection>
          <p className="mt-4 text-xs leading-relaxed">
            Simpan bukti ini dan bawa bersama dokumen persyaratan saat verifikasi di sekretariat
            SSB. Data alamat, nomor telepon, dan dokumen pribadi tidak dicetak pada bukti ringkas
            ini.
          </p>
          <div className="mt-12 grid grid-cols-2 gap-8 text-center text-xs">
            <Signature label="Orang Tua / Wali" />
            <Signature label="Petugas Sekretariat" />
          </div>
        </>
      )}
      <footer className="mt-4 border-t border-black pt-2 text-center text-[9px]">
        Dokumen dicetak dari sistem pendaftaran {settings.name || "SSB Astro M.E Makassar"}.
      </footer>
    </article>
  );
}

function PrintSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-3 break-inside-avoid">
      <h3 className="border-b border-black pb-1 text-xs font-bold uppercase">{title}</h3>
      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">{children}</div>
    </section>
  );
}

type FormFieldsTableRow = {
  label: string;
  value?: string | null | undefined;
  secondLabel?: string | undefined;
  secondValue?: string | null | undefined;
  wide?: boolean | undefined;
};

function FormFieldsTable({ rows }: { rows: FormFieldsTableRow[] }) {
  return (
    <table className="col-span-2 w-full table-fixed border-collapse text-[10px]">
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <th className="w-[22%] border border-black p-1 text-left font-semibold">{row.label}</th>
            <td colSpan={row.wide ? 3 : 1} className="border border-black px-1 py-0.5">
              <span className="block min-h-5">{row.value || " "}</span>
            </td>
            {!row.wide && row.secondLabel ? (
              <>
                <th className="w-[22%] border border-black p-1 text-left font-semibold">
                  {row.secondLabel}
                </th>
                <td className="border border-black px-1 py-0.5">
                  <span className="block min-h-5">{row.secondValue || " "}</span>
                </td>
              </>
            ) : null}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PrintField({
  label,
  value,
  wide = false,
}: {
  label: string;
  value?: string | null | undefined;
  wide?: boolean;
}) {
  return (
    <div className={`min-w-0 ${wide ? "col-span-2" : ""}`}>
      <p className="text-[10px] font-semibold">{label}</p>
      <p className="min-h-5 border-b border-dotted border-black pb-0.5 text-xs">{value || " "}</p>
    </div>
  );
}

function Checklist({
  checked,
  children,
}: {
  checked?: boolean | undefined;
  children?: React.ReactNode;
}) {
  return (
    <p>
      {checked ? "[x]" : "[ ]"} {children ?? "Formulir pendaftaran"}
    </p>
  );
}

function Signature({ label, stamp = false }: { label: string; stamp?: boolean }) {
  return (
    <div className="flex min-h-24 flex-col items-center justify-between">
      {stamp ? <span className="text-[9px]">Ruang stempel</span> : <span aria-hidden="true" />}
      <div className="w-full border-t border-black pt-1">{label}</div>
    </div>
  );
}
