import { useEffect, useState, type FormEvent } from "react";
import { CreditCard, QrCode, Settings2 } from "lucide-react";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";

type PaymentGatewayConfig = {
  enabled: boolean;
  provider: "manual" | "midtrans" | "xendit" | "doku" | "duitku";
  environment: "sandbox" | "production";
  merchant_id: string;
  client_key: string;
  qris_enabled: boolean;
  qris_url: string;
  va_enabled: boolean;
  va_prefix: string;
  va_banks: string[];
  callback_url: string;
  webhook_url: string;
  updated_at: string;
};

const DEFAULT_PAYMENT_CONFIG: PaymentGatewayConfig = {
  enabled: false,
  provider: "manual",
  environment: "sandbox",
  merchant_id: "",
  client_key: "",
  qris_enabled: false,
  qris_url: "",
  va_enabled: false,
  va_prefix: "",
  va_banks: [],
  callback_url: "",
  webhook_url: "",
  updated_at: "",
};

const paymentConfigSchema = z.object({
  enabled: z.boolean().default(DEFAULT_PAYMENT_CONFIG.enabled),
  provider: z
    .enum(["manual", "midtrans", "xendit", "doku", "duitku"])
    .default(DEFAULT_PAYMENT_CONFIG.provider),
  environment: z.enum(["sandbox", "production"]).default(DEFAULT_PAYMENT_CONFIG.environment),
  merchant_id: z.string().default(DEFAULT_PAYMENT_CONFIG.merchant_id),
  client_key: z.string().default(DEFAULT_PAYMENT_CONFIG.client_key),
  qris_enabled: z.boolean().default(DEFAULT_PAYMENT_CONFIG.qris_enabled),
  qris_url: z.string().default(DEFAULT_PAYMENT_CONFIG.qris_url),
  va_enabled: z.boolean().default(DEFAULT_PAYMENT_CONFIG.va_enabled),
  va_prefix: z.string().default(DEFAULT_PAYMENT_CONFIG.va_prefix),
  va_banks: z.array(z.string()).default(DEFAULT_PAYMENT_CONFIG.va_banks),
  callback_url: z.string().default(DEFAULT_PAYMENT_CONFIG.callback_url),
  webhook_url: z.string().default(DEFAULT_PAYMENT_CONFIG.webhook_url),
  updated_at: z.string().default(DEFAULT_PAYMENT_CONFIG.updated_at),
});

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function PaymentGatewayModule() {
  const [config, setConfig] = useState<PaymentGatewayConfig>(DEFAULT_PAYMENT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [loadError, setLoadError] = useState("");
  const [connectionStatus, setConnectionStatus] = useState<
    "belum_diuji" | "siap" | "perlu_api_key"
  >("belum_diuji");

  async function load() {
    setLoading(true);
    setLoadError("");
    try {
      const storage = supabase.storage.from("private-files");
      const listing = await storage.list("payment-gateway", {
        search: "settings.json",
        limit: 1,
      });
      if (listing.error) throw listing.error;
      const exists = listing.data?.some((item) => item.name === "settings.json") ?? false;
      if (!exists) {
        setConfig(DEFAULT_PAYMENT_CONFIG);
        return;
      }

      const { data, error } = await storage.download("payment-gateway/settings.json");
      if (error) throw error;
      if (!data) throw new Error("Konfigurasi gateway tidak ditemukan.");
      const saved = paymentConfigSchema.parse(JSON.parse(await data.text()));
      setConfig({ ...DEFAULT_PAYMENT_CONFIG, ...saved });
    } catch (error) {
      setLoadError(errorText(error, "Konfigurasi gateway gagal dimuat."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function updateConfig<K extends keyof PaymentGatewayConfig>(
    key: K,
    value: PaymentGatewayConfig[K],
  ) {
    setConfig((current) => ({ ...current, [key]: value }));
  }

  function toggleBank(bank: string) {
    setConfig((current) => ({
      ...current,
      va_banks: current.va_banks.includes(bank)
        ? current.va_banks.filter((item) => item !== bank)
        : [...current.va_banks, bank],
    }));
  }

  async function saveConfig(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");

    if (config.enabled && config.provider === "manual") {
      setNotice("Pilih penyedia gateway sebelum mengaktifkan pembayaran otomatis.");
      setBusy(false);
      return;
    }
    if (
      config.enabled &&
      config.provider !== "manual" &&
      config.environment === "production" &&
      (!config.merchant_id.trim() || !config.client_key.trim())
    ) {
      setNotice("Merchant ID dan Client Key wajib diisi sebelum mode produksi diaktifkan.");
      setBusy(false);
      return;
    }

    try {
      const next: PaymentGatewayConfig = {
        ...config,
        merchant_id: config.merchant_id.trim(),
        client_key: config.client_key.trim(),
        qris_url: config.qris_url.trim(),
        va_prefix: config.va_prefix.trim(),
        callback_url:
          config.callback_url.trim() || `${window.location.origin}/api/public/payments/callback`,
        webhook_url:
          config.webhook_url.trim() || `${window.location.origin}/api/public/payments/webhook`,
        updated_at: new Date().toISOString(),
      };
      const blob = new Blob([JSON.stringify(next, null, 2)], { type: "application/json" });
      const { error } = await supabase.storage
        .from("private-files")
        .upload("payment-gateway/settings.json", blob, {
          contentType: "application/json",
          upsert: true,
        });
      if (error) throw error;
      setConfig(next);
      setConnectionStatus("belum_diuji");
      setNotice(
        "Pengaturan gateway tersimpan. Belum ada transaksi yang diproses sampai integrasi API dan webhook aktif.",
      );
    } catch (error) {
      setNotice(errorText(error, "Pengaturan gateway gagal disimpan."));
    } finally {
      setBusy(false);
    }
  }

  function checkConfiguration() {
    if (!config.enabled) {
      setConnectionStatus("belum_diuji");
      setNotice("Gateway masih dinonaktifkan.");
      return;
    }
    if (!config.merchant_id.trim() || !config.client_key.trim()) {
      setConnectionStatus("perlu_api_key");
      setNotice("Identitas merchant dan Client Key belum lengkap.");
      return;
    }
    if (!config.qris_enabled && !config.va_enabled) {
      setConnectionStatus("perlu_api_key");
      setNotice("Aktifkan minimal satu metode: QRIS atau Virtual Account.");
      return;
    }
    setConnectionStatus("siap");
    setNotice(
      "Konfigurasi dasar siap. Uji bayar dan webhook tetap membutuhkan koneksi penyedia serta rahasia server.",
    );
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-muted-foreground">
          Memuat pengaturan gateway...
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
            <Settings2 className="size-5 text-primary" />
            Pengaturan pembayaran digital
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveConfig} className="grid gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Status gateway" htmlFor="gateway_enabled">
                <label className="flex h-10 items-center gap-3 rounded-md border px-3 text-sm">
                  <input
                    id="gateway_enabled"
                    type="checkbox"
                    checked={config.enabled}
                    onChange={(event) => updateConfig("enabled", event.target.checked)}
                  />
                  Aktifkan pembayaran otomatis
                </label>
              </Field>
              <Field label="Penyedia" htmlFor="provider">
                <select
                  id="provider"
                  value={config.provider}
                  onChange={(event) =>
                    updateConfig("provider", event.target.value as PaymentGatewayConfig["provider"])
                  }
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="manual">Manual / belum dipilih</option>
                  <option value="midtrans">Midtrans</option>
                  <option value="xendit">Xendit</option>
                  <option value="doku">DOKU</option>
                  <option value="duitku">Duitku</option>
                </select>
              </Field>
              <Field label="Lingkungan" htmlFor="environment">
                <select
                  id="environment"
                  value={config.environment}
                  onChange={(event) =>
                    updateConfig(
                      "environment",
                      event.target.value as PaymentGatewayConfig["environment"],
                    )
                  }
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="sandbox">Sandbox / uji coba</option>
                  <option value="production">Produksi</option>
                </select>
              </Field>
              <Field label="Merchant ID" htmlFor="merchant_id">
                <Input
                  id="merchant_id"
                  value={config.merchant_id}
                  onChange={(event) => updateConfig("merchant_id", event.target.value)}
                  placeholder="ID merchant penyedia"
                />
              </Field>
              <Field
                label="Client Key publik"
                htmlFor="client_key"
                hint="Bukan Server Key. Rahasia tetap disimpan sebagai Lovable Secret."
              >
                <Input
                  id="client_key"
                  value={config.client_key}
                  onChange={(event) => updateConfig("client_key", event.target.value)}
                  placeholder="Client Key"
                />
              </Field>
              <Field label="URL callback aplikasi" htmlFor="callback_url">
                <Input
                  id="callback_url"
                  value={config.callback_url}
                  onChange={(event) => updateConfig("callback_url", event.target.value)}
                  placeholder="https://domain-ssb/api/public/payments/callback"
                />
              </Field>
              <Field label="URL webhook penyedia" htmlFor="webhook_url">
                <Input
                  id="webhook_url"
                  value={config.webhook_url}
                  onChange={(event) => updateConfig("webhook_url", event.target.value)}
                  placeholder="https://domain-ssb/api/public/payments/webhook"
                />
              </Field>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Card className="border-primary/20 shadow-none">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <QrCode className="size-5 text-primary" /> QRIS
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={config.qris_enabled}
                      onChange={(event) => updateConfig("qris_enabled", event.target.checked)}
                    />
                    Aktifkan QRIS
                  </label>
                  <Field label="QRIS ID / URL statis" htmlFor="qris_url">
                    <Input
                      id="qris_url"
                      value={config.qris_url}
                      onChange={(event) => updateConfig("qris_url", event.target.value)}
                      placeholder="String QRIS atau URL aset QRIS"
                    />
                  </Field>
                </CardContent>
              </Card>

              <Card className="border-primary/20 shadow-none">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <CreditCard className="size-5 text-primary" /> Virtual Account
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={config.va_enabled}
                      onChange={(event) => updateConfig("va_enabled", event.target.checked)}
                    />
                    Aktifkan Virtual Account
                  </label>
                  <Field label="Prefiks nomor VA" htmlFor="va_prefix">
                    <Input
                      id="va_prefix"
                      value={config.va_prefix}
                      onChange={(event) => updateConfig("va_prefix", event.target.value)}
                      placeholder="Opsional"
                    />
                  </Field>
                  <div className="grid gap-2">
                    <Label>Bank aktif</Label>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      {["BCA", "BNI", "BRI", "Mandiri", "Permata", "CIMB Niaga"].map((bank) => (
                        <label
                          key={bank}
                          className="flex items-center gap-2 rounded-md border px-3 py-2"
                        >
                          <input
                            type="checkbox"
                            checked={config.va_banks.includes(bank)}
                            onChange={() => toggleBank(bank)}
                          />
                          {bank}
                        </label>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="rounded-md border border-border bg-muted p-4 text-sm text-foreground">
              Rahasia penyedia seperti Server Key, API Secret, atau Webhook Secret tidak boleh
              dimasukkan ke modul ini. Simpan sebagai rahasia server dan hubungkan melalui Server
              Function atau route publik TanStack Start.
            </div>

            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={busy}>
                {busy ? "Menyimpan..." : "Simpan pengaturan"}
              </Button>
              <Button type="button" variant="outline" onClick={checkConfiguration}>
                Periksa konfigurasi
              </Button>
            </div>
          </form>

          {notice ? (
            <p className="mt-4 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
              {notice}
            </p>
          ) : null}
          {connectionStatus !== "belum_diuji" ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Status:{" "}
              {connectionStatus === "siap"
                ? "Konfigurasi dasar siap"
                : "Perlu melengkapi identitas/metode pembayaran"}
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
