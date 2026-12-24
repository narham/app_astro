import { useEffect, useState } from "react";
import { DataTable, type DataTableColumn, type DataTableFilter } from "@/components/data-table";
import { PpdbFormPrintDialog, type PpdbPrintRecord } from "@/components/ppdb-form-print";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { settingsQuery } from "@/lib/site.queries";
import { PAYMENT_STATUS_LABEL, rupiah, tanggal } from "@/lib/format";
import { signedUrl } from "@/lib/files";
import { useQuery } from "@tanstack/react-query";

export type PpdbApplication = {
  id: string;
  reg_code: string;
  child_name: string;
  parent_name: string;
  parent_occupation: string;
  parent_email: string;
  parent_phone: string;
  birth_date: string;
  birth_place: string;
  gender: string;
  position: string;
  nickname: string;
  school: string;
  school_address: string;
  school_grade: string;
  height_cm: number | null;
  weight_kg: number | null;
  blood_type: string;
  medical_history: string;
  address: string;
  payment_method: string;
  registration_fee: number | null;
  payment_status: string;
  status: string;
  admin_note: string;
  created_at: string;
  photo_path: string | null;
  document_path: string | null;
  payment_proof_path: string | null;
};

type PaymentEvent = {
  id: string;
  entity_id: string;
  status_before: string | null;
  status_after: string;
  actor_id: string | null;
  created_at: string;
};

type AgeGroup = { id: string; name: string };
type AccountName = { id: string; full_name: string };

export function PpdbAdminModule({
  applications,
  paymentEvents,
  accounts,
  ageGroups,
  selectedGroupIds,
  applicationNotes,
  loading,
  loadError,
  busyId,
  notice,
  tempPassword,
  onRetry,
  onGroupChange,
  onNoteChange,
  onAccept,
  onReject,
  onVerifyPayment,
  onOpenPrivateFile,
}: {
  applications: PpdbApplication[];
  paymentEvents: PaymentEvent[];
  accounts: AccountName[];
  ageGroups: AgeGroup[];
  selectedGroupIds: Record<string, string>;
  applicationNotes: Record<string, string>;
  loading: boolean;
  loadError: string;
  busyId: string;
  notice: string;
  tempPassword: string;
  onRetry: () => void;
  onGroupChange: (applicationId: string, groupId: string) => void;
  onNoteChange: (applicationId: string, note: string) => void;
  onAccept: (applicationId: string) => void;
  onReject: (applicationId: string) => void;
  onVerifyPayment: (applicationId: string, status: "lunas" | "belum") => void;
  onOpenPrivateFile: (path: string | null) => void;
}) {
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [printApplication, setPrintApplication] = useState<PpdbApplication | null>(null);
  const [printPhotoUrl, setPrintPhotoUrl] = useState("");
  const [printPhotoError, setPrintPhotoError] = useState("");
  const [printPhotoLoading, setPrintPhotoLoading] = useState(false);
  const settings = useQuery(settingsQuery);

  useEffect(() => {
    let cancelled = false;
    setPrintPhotoUrl("");
    setPrintPhotoError("");
    setPrintPhotoLoading(Boolean(printApplication?.photo_path));
    if (!printApplication?.photo_path) return;
    void signedUrl(printApplication.photo_path)
      .then((url) => {
        if (cancelled) return;
        if (!url) {
          setPrintPhotoError("Pasfoto privat tidak dapat dimuat; formulir tetap bisa dicetak.");
          return;
        }
        setPrintPhotoUrl(url);
      })
      .catch(() => {
        if (!cancelled) {
          setPrintPhotoError("Pasfoto privat tidak dapat dimuat; formulir tetap bisa dicetak.");
        }
      })
      .finally(() => {
        if (!cancelled) setPrintPhotoLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [printApplication]);

  function renderPaymentHistory(applicationId: string) {
    const events = paymentEvents.filter((event) => event.entity_id === applicationId);
    if (!events.length) return <span className="text-muted-foreground">Belum tercatat</span>;
    return (
      <details>
        <summary className="cursor-pointer text-sm">Riwayat ({events.length})</summary>
        <ol className="mt-2 space-y-2 text-xs">
          {events.map((event) => (
            <li key={event.id}>
              <span className="font-medium">
                {event.status_before
                  ? (PAYMENT_STATUS_LABEL[event.status_before] ?? event.status_before)
                  : "Pendaftaran dibuat"}
                {" → "}
                {PAYMENT_STATUS_LABEL[event.status_after] ?? event.status_after}
              </span>
              <span className="block text-muted-foreground">
                {tanggal(event.created_at, "d MMM yyyy, HH:mm")}
                {event.actor_id
                  ? ` · ${accounts.find((account) => account.id === event.actor_id)?.full_name ?? event.actor_id}`
                  : " · Sistem/pendaftar"}
              </span>
            </li>
          ))}
        </ol>
      </details>
    );
  }

  const columns: DataTableColumn<PpdbApplication>[] = [
    {
      id: "reg_code",
      header: "Kode",
      cell: (application) => application.reg_code,
      sortValue: (application) => application.reg_code,
    },
    {
      id: "child_name",
      header: "Calon pemain",
      cell: (application) => <span className="font-medium">{application.child_name}</span>,
      sortValue: (application) => application.child_name,
    },
    {
      id: "birth_date",
      header: "Tanggal lahir",
      cell: (application) => tanggal(application.birth_date, "d MMM yyyy"),
      sortValue: (application) => application.birth_date,
    },
    {
      id: "parent_name",
      header: "Orang tua",
      cell: (application) => application.parent_name,
      sortValue: (application) => application.parent_name,
    },
    {
      id: "parent_email",
      header: "Email",
      cell: (application) => application.parent_email,
      sortValue: (application) => application.parent_email,
    },
    {
      id: "payment_status",
      header: "Pembayaran",
      cell: (application) =>
        `${PAYMENT_STATUS_LABEL[application.payment_status] ?? application.payment_status} · ${application.registration_fee === null ? "Nominal lama tidak tercatat" : rupiah(application.registration_fee)}`,
      sortValue: (application) => application.payment_status,
    },
    {
      id: "payment_history",
      header: "Riwayat pembayaran",
      cell: (application) => renderPaymentHistory(application.id),
    },
    {
      id: "status",
      header: "Seleksi",
      cell: (application) =>
        application.status === "baru"
          ? "Menunggu seleksi"
          : application.status === "diterima"
            ? "Diterima"
            : "Ditolak",
      sortValue: (application) => application.status,
    },
    {
      id: "age_group",
      header: "Kelompok umur",
      cell: (application) =>
        application.status !== "baru" ? (
          (ageGroups.find((group) => group.id === selectedGroupIds[application.id])?.name ?? "-")
        ) : (
          <Select
            value={selectedGroupIds[application.id] || "none"}
            onValueChange={(groupId) => onGroupChange(application.id, groupId)}
          >
            <SelectTrigger
              aria-label={`Kelompok umur ${application.child_name}`}
              className="min-w-40"
            >
              <SelectValue placeholder="Pilih kelompok" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Pilih kelompok</SelectItem>
              {ageGroups.map((group) => (
                <SelectItem key={group.id} value={group.id}>
                  {group.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ),
    },
    {
      id: "admin_note",
      header: "Catatan admin",
      cell: (application) =>
        application.status === "baru" ? (
          <Textarea
            value={applicationNotes[application.id] ?? ""}
            onChange={(event) => onNoteChange(application.id, event.target.value)}
            maxLength={500}
            rows={2}
            aria-label={`Catatan admin untuk ${application.child_name}`}
          />
        ) : (
          application.admin_note || "-"
        ),
      className: "min-w-56 whitespace-normal",
    },
  ];

  const filters: DataTableFilter<PpdbApplication>[] = [
    {
      id: "status",
      label: "Status seleksi",
      value: statusFilter,
      onChange: setStatusFilter,
      options: [
        { value: "all", label: "Semua status" },
        { value: "baru", label: "Menunggu seleksi" },
        { value: "diterima", label: "Diterima" },
        { value: "ditolak", label: "Ditolak" },
      ],
    },
    {
      id: "payment_status",
      label: "Pembayaran",
      value: paymentFilter,
      onChange: setPaymentFilter,
      options: [
        { value: "all", label: "Semua pembayaran" },
        { value: "belum", label: "Belum bayar" },
        { value: "menunggu_verifikasi", label: "Menunggu verifikasi" },
        { value: "lunas", label: "Lunas" },
      ],
    },
  ];

  const printRecord: PpdbPrintRecord | null = printApplication
    ? {
        ...printApplication,
        age_group:
          ageGroups.find((group) => group.id === selectedGroupIds[printApplication.id])?.name ??
          null,
        photo: printPhotoUrl || null,
        hasPhoto: Boolean(printApplication.photo_path),
        hasBirthDocument: Boolean(printApplication.document_path),
        hasPaymentProof: Boolean(printApplication.payment_proof_path),
      }
    : null;

  return (
    <section className="space-y-4">
      {notice ? (
        <p className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">{notice}</p>
      ) : null}
      {tempPassword ? (
        <div className="rounded-md border border-primary/30 bg-primary/5 p-4 text-sm">
          <p className="font-semibold">Kata sandi sementara akun orang tua baru</p>
          <p className="mt-1 font-mono text-base">{tempPassword}</p>
          <p className="mt-2 text-muted-foreground">
            Berikan sekali kepada orang tua. Sistem tidak menampilkannya kembali.
          </p>
        </div>
      ) : null}
      <DataTable
        rows={applications}
        loading={loading}
        loadError={loadError}
        onRetry={onRetry}
        rowKey={(application) => application.id}
        columns={columns}
        mobileCard={(application) => (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground">{application.reg_code}</p>
                <p className="font-semibold">{application.child_name}</p>
              </div>
              <span className="shrink-0 rounded-sm bg-muted px-2 py-1 text-xs">
                {application.status === "baru"
                  ? "Menunggu seleksi"
                  : application.status === "diterima"
                    ? "Diterima"
                    : "Ditolak"}
              </span>
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Tanggal lahir</dt>
                <dd>{tanggal(application.birth_date, "d MMM yyyy")}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Orang tua</dt>
                <dd>{application.parent_name}</dd>
              </div>
              <div className="col-span-2 min-w-0">
                <dt className="text-xs text-muted-foreground">Email</dt>
                <dd className="break-all">{application.parent_email}</dd>
              </div>
            </dl>
            <div className="rounded-sm bg-muted p-3 text-sm">
              <p className="text-xs text-muted-foreground">Pembayaran pendaftaran</p>
              <p className="font-medium">
                {PAYMENT_STATUS_LABEL[application.payment_status] ?? application.payment_status}
                {" · "}
                {application.registration_fee === null
                  ? "Nominal lama tidak tercatat"
                  : rupiah(application.registration_fee)}
              </p>
            </div>
            <div>
              <p className="mb-1 text-xs text-muted-foreground">Kelompok umur</p>
              {application.status === "baru" ? (
                <Select
                  value={selectedGroupIds[application.id] || "none"}
                  onValueChange={(groupId) => onGroupChange(application.id, groupId)}
                >
                  <SelectTrigger aria-label={`Kelompok umur ${application.child_name}`}>
                    <SelectValue placeholder="Pilih kelompok" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Pilih kelompok</SelectItem>
                    {ageGroups.map((group) => (
                      <SelectItem key={group.id} value={group.id}>
                        {group.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-sm">
                  {ageGroups.find((group) => group.id === selectedGroupIds[application.id])?.name ??
                    "-"}
                </p>
              )}
            </div>
            {application.status === "baru" ? (
              <div>
                <p className="mb-1 text-xs text-muted-foreground">Catatan admin</p>
                <Textarea
                  value={applicationNotes[application.id] ?? ""}
                  onChange={(event) => onNoteChange(application.id, event.target.value)}
                  maxLength={500}
                  rows={2}
                  aria-label={`Catatan admin untuk ${application.child_name}`}
                />
              </div>
            ) : (
              <p className="text-sm">{application.admin_note || "Tidak ada catatan admin."}</p>
            )}
            <div>
              <p className="mb-1 text-xs text-muted-foreground">Riwayat pembayaran</p>
              {renderPaymentHistory(application.id)}
            </div>
          </div>
        )}
        rowSearchText={(application) =>
          `${application.reg_code} ${application.child_name} ${application.birth_date} ${application.parent_name} ${application.parent_email} ${application.parent_phone} ${application.payment_status} ${application.status} ${application.admin_note}`
        }
        searchPlaceholder="Cari kode, calon pemain, atau orang tua"
        filters={filters}
        primaryActions={(application) =>
          application.status === "baru"
            ? [
                {
                  label: "Terima",
                  disabled: busyId === application.id || !selectedGroupIds[application.id],
                  onSelect: () => onAccept(application.id),
                },
                {
                  label: "Tolak",
                  destructive: true,
                  disabled: busyId === application.id,
                  confirm: {
                    title: "Tolak pendaftaran?",
                    description: `Pendaftaran ${application.child_name} akan ditolak.`,
                    confirmLabel: "Tolak pendaftaran",
                  },
                  onSelect: () => onReject(application.id),
                },
              ]
            : []
        }
        actions={(application) => [
          {
            label: "Cetak formulir SSB",
            onSelect: () => {
              setPrintPhotoUrl("");
              setPrintApplication(application);
            },
          },
          {
            label: "Tandai lunas",
            disabled: busyId === application.id || application.payment_status === "lunas",
            onSelect: () => onVerifyPayment(application.id, "lunas"),
          },
          {
            label: "Tandai belum bayar",
            disabled: busyId === application.id || application.payment_status === "belum",
            onSelect: () => onVerifyPayment(application.id, "belum"),
          },
          {
            label: "Lihat pasfoto",
            disabled: !application.photo_path,
            onSelect: () => onOpenPrivateFile(application.photo_path),
          },
          {
            label: "Lihat akta/KK",
            disabled: !application.document_path,
            onSelect: () => onOpenPrivateFile(application.document_path),
          },
          {
            label: "Lihat bukti bayar",
            disabled: !application.payment_proof_path,
            onSelect: () => onOpenPrivateFile(application.payment_proof_path),
          },
        ]}
        emptyTitle="Belum ada pendaftar PPDB"
        emptyDescription="Pendaftar dengan status apa pun akan muncul di tabel ini."
      />
      {printApplication && printRecord ? (
        <PpdbFormPrintDialog
          open={Boolean(printApplication)}
          onOpenChange={(open) => {
            if (!open) setPrintApplication(null);
          }}
          record={printRecord}
          settings={settings.data ?? { name: "SSB Astro M.E Makassar" }}
          notice={printPhotoLoading ? "Memuat pasfoto privat..." : printPhotoError}
        />
      ) : null}
      {settings.isError ? (
        <p role="status" className="text-sm text-muted-foreground">
          Pengaturan kop tidak tersedia; nama SSB bawaan akan digunakan pada formulir.
        </p>
      ) : null}
    </section>
  );
}
