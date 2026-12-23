import { useCallback, useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  Newspaper,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";
import { PageHero, SiteLayout } from "@/components/site-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { ACCOUNT_STATUS_LABEL, ROLE_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/format";
import { acceptPpdb, updateAccount } from "@/lib/admin.functions";
import {
  AdminContentModule,
  PaymentGatewayModule,
  PlayerAdminModule,
  TrainingModule,
  AttendanceModule,
  AssessmentModule,
  FeeAdminModule,
  ParentModule,
} from "@/components/workspace-modules";

export const Route = createFileRoute("/app")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Ruang Internal - SSB Astro M.E Makassar" },
      {
        name: "description",
        content: "Ruang kerja pengurus, pelatih, dan orang tua SSB Astro M.E Makassar.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AppWorkspace,
});

function AppWorkspace() {
  const navigate = useNavigate();
  const auth = useAuth();
  const [counts, setCounts] = useState({ applications: 0, accounts: 0, players: 0 });
  const [pendingAccounts, setPendingAccounts] = useState<
    Array<{ id: string; full_name: string; email: string; phone: string }>
  >([]);
  const [applications, setApplications] = useState<
    Array<{
      id: string;
      reg_code: string;
      child_name: string;
      parent_name: string;
      parent_email: string;
      payment_status: string;
    }>
  >([]);
  const [ageGroups, setAgeGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    if (!auth.loading && !auth.session) void navigate({ to: "/masuk" });
  }, [auth.loading, auth.session, navigate]);

  const loadAdminData = useCallback(async () => {
    const [applicationCount, accountCount, playerCount, accountRows, applicationRows, groupRows] =
      await Promise.all([
        supabase
          .from("ppdb_applications")
          .select("id", { count: "exact", head: true })
          .eq("status", "baru"),
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending"),
        supabase.from("players").select("id", { count: "exact", head: true }),
        supabase
          .from("profiles")
          .select("id,full_name,email,phone")
          .eq("status", "pending")
          .order("full_name"),
        supabase
          .from("ppdb_applications")
          .select("id,reg_code,child_name,parent_name,parent_email,payment_status")
          .eq("status", "baru")
          .order("created_at", { ascending: false }),
        supabase.from("age_groups").select("id,name").order("sort_order"),
      ]);
    setCounts({
      applications: applicationCount.count ?? 0,
      accounts: accountCount.count ?? 0,
      players: playerCount.count ?? 0,
    });
    setPendingAccounts(accountRows.data ?? []);
    setApplications(applicationRows.data ?? []);
    setAgeGroups(groupRows.data ?? []);
    if (!selectedGroupId && groupRows.data?.[0]) setSelectedGroupId(groupRows.data[0].id);
  }, [selectedGroupId]);

  useEffect(() => {
    if (auth.isAdmin) void loadAdminData();
  }, [auth.isAdmin, loadAdminData]);

  async function approveAccount(id: string) {
    setBusyId(id);
    await updateAccount({ data: { userId: id, status: "active", role: "orang_tua" } });
    await loadAdminData();
    setBusyId("");
  }

  async function rejectAccount(id: string) {
    setBusyId(id);
    await updateAccount({ data: { userId: id, status: "rejected", role: null } });
    await loadAdminData();
    setBusyId("");
  }

  async function acceptApplication(id: string) {
    if (!selectedGroupId) return;
    setBusyId(id);
    await acceptPpdb({ data: { applicationId: id, ageGroupId: selectedGroupId } });
    await loadAdminData();
    setBusyId("");
  }

  async function rejectApplication(id: string) {
    setBusyId(id);
    await supabase.from("ppdb_applications").update({ status: "ditolak" }).eq("id", id);
    await loadAdminData();
    setBusyId("");
  }

  if (auth.loading)
    return (
      <SiteLayout>
        <PageHero title="Memuat ruang internal" />
      </SiteLayout>
    );
  if (!auth.session) return null;

  if (!auth.hasAccess) {
    return (
      <SiteLayout>
        <PageHero title="Akun belum dapat digunakan" />
        <section className="mx-auto max-w-xl px-4 py-10">
          <Card>
            <CardContent className="space-y-4 p-6">
              <p>
                Status akun:{" "}
                <strong>
                  {ACCOUNT_STATUS_LABEL[auth.profile?.status ?? "pending"] ??
                    "Menunggu persetujuan"}
                </strong>
              </p>
              <p className="text-sm text-muted-foreground">
                Akun masih menunggu aktivasi atau penugasan peran oleh Admin SSB. Cek kembali
                setelah persetujuan diberikan.
              </p>
              <Button variant="outline" onClick={() => void auth.signOut()}>
                Keluar
              </Button>
            </CardContent>
          </Card>
        </section>
      </SiteLayout>
    );
  }

  const roleLabels = auth.roles.map((role) => ROLE_LABEL[role]).join(", ");

  return (
    <SiteLayout>
      <PageHero
        title="Ruang Internal"
        subtitle={`Masuk sebagai ${auth.profile?.full_name || auth.user?.email} · ${roleLabels}`}
      />
      <section className="mx-auto max-w-6xl px-4 py-10">
        {auth.isAdmin ? (
          <Tabs defaultValue="ringkasan">
            <TabsList className="flex h-auto w-full flex-wrap justify-start">
              <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
              <TabsTrigger value="ppdb">PPDB</TabsTrigger>
              <TabsTrigger value="akun">Akun</TabsTrigger>
              <TabsTrigger value="konten">Konten</TabsTrigger>
              <TabsTrigger value="pemain">Pemain</TabsTrigger>
              <TabsTrigger value="jadwal">Jadwal</TabsTrigger>
              <TabsTrigger value="absensi">Absensi</TabsTrigger>
              <TabsTrigger value="rapor">Rapor</TabsTrigger>
              <TabsTrigger value="spp">SPP</TabsTrigger>
              <TabsTrigger value="gateway">Gateway</TabsTrigger>
            </TabsList>
            <TabsContent value="ringkasan">
              <div className="grid gap-4 sm:grid-cols-3">
                <Stat
                  title="PPDB menunggu seleksi"
                  value={counts.applications}
                  icon={ClipboardCheck}
                />
                <Stat title="Akun menunggu persetujuan" value={counts.accounts} icon={UserCog} />
                <Stat title="Pemain aktif" value={counts.players} icon={Users} />
              </div>
              <ModuleGrid
                items={[
                  ["Kelola akun", "Aktivasi, penolakan, peran, dan cabut akses akun.", UserCog],
                  [
                    "Seleksi PPDB",
                    "Verifikasi berkas dan terima atau tolak pendaftar.",
                    ClipboardCheck,
                  ],
                  ["Data pemain", "Kelola profil pemain, kelompok umur, dan orang tua.", Users],
                  ["Konten web", "Kelola profil SSB, berita, dan dokumentasi.", Newspaper],
                  ["Jadwal & absensi", "Pantau jadwal latihan dan rekap kehadiran.", CalendarDays],
                  ["Keuangan SPP", "Buat tagihan dan verifikasi bukti pembayaran.", CreditCard],
                ]}
              />
            </TabsContent>
            <TabsContent value="ppdb" className="mt-6">
              <div className="mb-4 max-w-xs">
                <Label htmlFor="age_group">Kelompok umur penerimaan</Label>
                <select
                  id="age_group"
                  value={selectedGroupId}
                  onChange={(event) => setSelectedGroupId(event.target.value)}
                  className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">Pilih kelompok umur</option>
                  {ageGroups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </div>
              {applications.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Tidak ada PPDB yang menunggu seleksi.
                </p>
              ) : (
                <div className="grid gap-4">
                  {applications.map((application) => (
                    <Card key={application.id}>
                      <CardContent className="grid gap-4 p-5 md:grid-cols-[1fr_auto] md:items-center">
                        <div>
                          <p className="font-semibold">{application.child_name}</p>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {application.reg_code} · {application.parent_name} ·{" "}
                            {application.parent_email}
                          </p>
                          <p className="mt-1 text-xs">
                            Pembayaran:{" "}
                            {PAYMENT_STATUS_LABEL[application.payment_status] ??
                              application.payment_status}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            disabled={busyId === application.id || !selectedGroupId}
                            onClick={() => void acceptApplication(application.id)}
                          >
                            Terima
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === application.id}
                            onClick={() => void rejectApplication(application.id)}
                          >
                            Tolak
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
            <TabsContent value="akun" className="mt-6">
              {pendingAccounts.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Tidak ada akun menunggu persetujuan.
                </p>
              ) : (
                <div className="grid gap-4">
                  {pendingAccounts.map((account) => (
                    <Card key={account.id}>
                      <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="font-semibold">{account.full_name || account.email}</p>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {account.email} · {account.phone || "Tanpa telepon"}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            disabled={busyId === account.id}
                            onClick={() => void approveAccount(account.id)}
                          >
                            Setujui
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === account.id}
                            onClick={() => void rejectAccount(account.id)}
                          >
                            Tolak
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
            <TabsContent value="konten" className="mt-6">
              <AdminContentModule />
            </TabsContent>
            <TabsContent value="pemain" className="mt-6">
              <PlayerAdminModule />
            </TabsContent>
            <TabsContent value="jadwal" className="mt-6">
              <TrainingModule admin />
            </TabsContent>
            <TabsContent value="absensi" className="mt-6">
              <AttendanceModule admin />
            </TabsContent>
            <TabsContent value="rapor" className="mt-6">
              <AssessmentModule />
            </TabsContent>
            <TabsContent value="spp" className="mt-6">
              <FeeAdminModule />
            </TabsContent>
            <TabsContent value="gateway" className="mt-6">
              <PaymentGatewayModule />
            </TabsContent>
          </Tabs>
        ) : auth.isCoach ? (
          <Tabs defaultValue="jadwal">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="jadwal">Jadwal</TabsTrigger>
              <TabsTrigger value="absensi">Absensi</TabsTrigger>
              <TabsTrigger value="rapor">Rapor</TabsTrigger>
            </TabsList>
            <TabsContent value="jadwal" className="mt-6">
              <TrainingModule admin={false} />
            </TabsContent>
            <TabsContent value="absensi" className="mt-6">
              <AttendanceModule admin={false} />
            </TabsContent>
            <TabsContent value="rapor" className="mt-6">
              <AssessmentModule />
            </TabsContent>
          </Tabs>
        ) : (
          <ParentModule parentId={auth.user?.id ?? ""} />
        )}
        <div className="mt-8 flex justify-end">
          <Button
            variant="outline"
            onClick={() => void auth.signOut().then(() => navigate({ to: "/masuk" }))}
          >
            Keluar
          </Button>
        </div>
      </section>
    </SiteLayout>
  );
}

function Stat({ title, value, icon: Icon }: { title: string; value: number; icon: typeof Users }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-5">
        <Icon className="size-8 text-primary" />
        <div>
          <p className="text-2xl font-bold">{value}</p>
          <p className="text-sm text-muted-foreground">{title}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function ModuleGrid({ items }: { items: Array<[string, string, typeof Users]> }) {
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([title, text, Icon]) => (
        <Card key={title}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Icon className="size-5 text-primary" />
              {title}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{text}</p>
            <p className="mt-4 text-xs font-semibold uppercase text-primary">
              Modul dalam pengembangan bertahap
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
