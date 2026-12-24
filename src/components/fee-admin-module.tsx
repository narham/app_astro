import { useEffect, useState, type FormEvent } from "react";
import { CreditCard } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { signedUrl } from "@/lib/files";
import { FEE_STATUS_LABEL, bulan, rupiah, tanggal } from "@/lib/format";

type Player = { id: string; full_name: string; status: string };
type Invoice = {
  id: string;
  player_id: string;
  period: string;
  amount: number;
  status: string;
  proof_path: string | null;
};
type PaymentEvent = {
  id: string;
  entity_id: string;
  status_before: string | null;
  status_after: string;
  actor_id: string | null;
  created_at: string;
};
type Profile = { id: string; full_name: string };

function errorText(error: unknown, fallback: string) {
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return fallback;
}

export function FeeAdminModule() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [paymentEvents, setPaymentEvents] = useState<PaymentEvent[]>([]);
  const [profileNames, setProfileNames] = useState<Record<string, string>>({});
  const [monthlyFee, setMonthlyFee] = useState(0);
  const [notice, setNotice] = useState("");
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState("");

  async function load() {
    setLoading(true);
    setLoadError("");
    try {
      const [playerResult, invoiceResult, settingsResult, eventResult, profileResult] =
        await Promise.all([
          supabase.from("players").select("id,full_name,status").order("full_name"),
          supabase
            .from("fee_invoices")
            .select("id,player_id,period,amount,status,proof_path")
            .order("period", { ascending: false }),
          supabase.from("site_settings").select("monthly_fee").eq("id", true).maybeSingle(),
          supabase
            .from("payment_status_events")
            .select("id,entity_id,status_before,status_after,actor_id,created_at")
            .eq("entity_type", "fee_invoice")
            .order("created_at", { ascending: false }),
          supabase.from("profiles").select("id,full_name").order("full_name"),
        ]);
      const error =
        playerResult.error ??
        invoiceResult.error ??
        settingsResult.error ??
        eventResult.error ??
        profileResult.error;
      if (error) throw error;
      setPlayers(playerResult.data ?? []);
      setInvoices(invoiceResult.data ?? []);
      setMonthlyFee(settingsResult.data?.monthly_fee ?? 0);
      setPaymentEvents(eventResult.data ?? []);
      setProfileNames(
        Object.fromEntries(
          (profileResult.data as Profile[] | null)?.map((profile) => [
            profile.id,
            profile.full_name,
          ]) ?? [],
        ),
      );
    } catch (error) {
      setLoadError(errorText(error, "Data SPP gagal dimuat."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function createInvoices(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const period = String(new FormData(form).get("period") ?? "");
    const activePlayers = players.filter((player) => player.status === "aktif");
    if (!period || !activePlayers.length || busy) return;
    if (monthlyFee <= 0) {
      setNotice("Atur biaya SPP bulanan lebih dari Rp 0 sebelum membuat tagihan.");
      return;
    }
    setBusy("create");
    setNotice("");
    try {
      const result = await supabase
        .from("fee_invoices")
        .upsert(
          activePlayers.map((player) => ({
            player_id: player.id,
            period: `${period}-01`,
            amount: monthlyFee,
          })),
          { onConflict: "player_id,period", ignoreDuplicates: true },
        )
        .select("id");
      if (result.error) throw result.error;
      const created = result.data?.length ?? 0;
      const existing = activePlayers.length - created;
      setNotice(
        `${created} tagihan ${bulan(`${period}-01`)} dibuat${existing ? `; ${existing} tagihan sudah ada` : ""}.`,
      );
      form.reset();
      await load();
    } catch (error) {
      setNotice(errorText(error, "Tagihan gagal dibuat"));
    } finally {
      setBusy("");
    }
  }

  async function verify(id: string, status: "lunas" | "belum_bayar") {
    if (busy) return;
    setBusy(id);
    setNotice("");
    try {
      const result = await supabase
        .from("fee_invoices")
        .update({ status, paid_at: status === "lunas" ? new Date().toISOString() : null })
        .eq("id", id);
      if (result.error) throw result.error;
      setNotice("Status tagihan diperbarui");
      await load();
    } catch (error) {
      setNotice(errorText(error, "Status tagihan gagal diperbarui"));
    } finally {
      setBusy("");
    }
  }

  async function openInvoiceProof(path: string | null) {
    if (!path) return;
    try {
      const url = await signedUrl(path);
      if (!url) throw new Error("Bukti pembayaran tidak dapat dibuka.");
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      setNotice(errorText(error, "Bukti pembayaran gagal dibuka."));
    }
  }

  function paymentHistory(invoiceId: string) {
    const events = paymentEvents.filter((event) => event.entity_id === invoiceId);
    if (!events.length) return <span className="text-muted-foreground">Belum tercatat</span>;
    return (
      <details>
        <summary className="cursor-pointer text-sm">Riwayat ({events.length})</summary>
        <ol className="mt-2 space-y-2 text-xs">
          {events.map((event) => (
            <li key={event.id}>
              <span className="font-medium">
                {event.status_before
                  ? (FEE_STATUS_LABEL[event.status_before] ?? event.status_before)
                  : "Tagihan dibuat"}
                {" → "}
                {FEE_STATUS_LABEL[event.status_after] ?? event.status_after}
              </span>
              <span className="block text-muted-foreground">
                {tanggal(event.created_at, "d MMM yyyy, HH:mm")}
                {event.actor_id
                  ? ` · ${profileNames[event.actor_id] ?? event.actor_id}`
                  : " · Sistem/pendaftar"}
              </span>
            </li>
          ))}
        </ol>
      </details>
    );
  }

  const invoiceColumns: DataTableColumn<Invoice>[] = [
    {
      id: "player",
      header: "Pemain",
      cell: (invoice) =>
        players.find((player) => player.id === invoice.player_id)?.full_name ?? "Pemain",
      sortValue: (invoice) =>
        players.find((player) => player.id === invoice.player_id)?.full_name ?? "",
    },
    {
      id: "period",
      header: "Periode",
      cell: (invoice) => bulan(invoice.period),
      sortValue: (invoice) => invoice.period,
    },
    {
      id: "amount",
      header: "Nominal",
      cell: (invoice) => rupiah(invoice.amount),
      sortValue: (invoice) => invoice.amount,
    },
    {
      id: "status",
      header: "Status",
      cell: (invoice) => FEE_STATUS_LABEL[invoice.status] ?? invoice.status,
      sortValue: (invoice) => FEE_STATUS_LABEL[invoice.status] ?? invoice.status,
    },
    {
      id: "proof_path",
      header: "Bukti",
      cell: (invoice) =>
        invoice.proof_path ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => void openInvoiceProof(invoice.proof_path)}
          >
            Lihat bukti
          </Button>
        ) : (
          "-"
        ),
    },
    {
      id: "payment_history",
      header: "Riwayat",
      cell: (invoice) => paymentHistory(invoice.id),
    },
  ];

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-muted-foreground">
          Memuat tagihan SPP...
        </CardContent>
      </Card>
    );
  }

  if (loadError) {
    return (
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-6">
          <p role="alert" className="text-sm text-destructive">
            {loadError}
          </p>
          <Button type="button" variant="outline" onClick={() => void load()}>
            Coba lagi
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="size-5 text-primary" />
            Buat tagihan SPP
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={createInvoices} className="flex flex-wrap items-end gap-3">
            <Field label="Bulan" htmlFor="fee_period">
              <Input id="fee_period" name="period" type="month" required />
            </Field>
            <div>
              <p className="text-xs text-muted-foreground">Nominal per pemain</p>
              <p className="font-semibold">{rupiah(monthlyFee)}</p>
              {monthlyFee <= 0 ? (
                <p className="mt-1 text-xs text-destructive">
                  Atur biaya SPP lebih dari Rp 0 di pengaturan situs.
                </p>
              ) : null}
            </div>
            <Button
              type="submit"
              disabled={
                busy === "create" ||
                !players.some((player) => player.status === "aktif") ||
                monthlyFee <= 0
              }
            >
              {busy === "create" ? "Membuat tagihan..." : "Buat untuk semua pemain aktif"}
            </Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Verifikasi pembayaran</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            rows={invoices}
            rowKey={(invoice) => invoice.id}
            columns={invoiceColumns}
            rowSearchText={(invoice) =>
              `${players.find((player) => player.id === invoice.player_id)?.full_name ?? ""} ${invoice.period} ${invoice.status}`
            }
            searchPlaceholder="Cari pemain atau periode tagihan"
            filters={[
              {
                id: "status",
                label: "Status tagihan",
                value: invoiceStatusFilter,
                onChange: setInvoiceStatusFilter,
                options: [
                  { value: "all", label: "Semua status" },
                  { value: "belum_bayar", label: "Belum bayar" },
                  { value: "menunggu_verifikasi", label: "Menunggu verifikasi" },
                  { value: "lunas", label: "Lunas" },
                ],
              },
            ]}
            primaryActions={(invoice) => [
              {
                label: "Tandai lunas",
                disabled: invoice.status === "lunas" || Boolean(busy),
                onSelect: () => void verify(invoice.id, "lunas"),
              },
            ]}
            actions={(invoice) => [
              {
                label: "Batalkan pembayaran",
                disabled: invoice.status === "belum_bayar" || Boolean(busy),
                destructive: true,
                confirm: {
                  title: "Batalkan status pembayaran?",
                  description: "Status tagihan akan dikembalikan menjadi belum bayar.",
                  confirmLabel: "Batalkan pembayaran",
                },
                onSelect: () => void verify(invoice.id, "belum_bayar"),
              },
            ]}
            mobileCard={(invoice) => (
              <div className="space-y-1 text-sm">
                <p className="font-semibold">
                  {players.find((player) => player.id === invoice.player_id)?.full_name ?? "Pemain"}
                </p>
                <p>
                  {bulan(invoice.period)} · {rupiah(invoice.amount)}
                </p>
                <p className="text-muted-foreground">
                  {FEE_STATUS_LABEL[invoice.status] ?? invoice.status}
                </p>
                {paymentHistory(invoice.id)}
              </div>
            )}
            emptyTitle="Belum ada tagihan"
            emptyDescription="Tagihan yang dibuat akan muncul di tabel ini."
          />
          {notice ? <p className="mt-4 rounded-md bg-primary/5 p-3 text-sm">{notice}</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}
