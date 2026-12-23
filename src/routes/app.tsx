import { useCallback, useEffect, useState, type FormEvent } from "react";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { ACCOUNT_STATUS_LABEL, ROLE_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/format";
import { suggestAgeGroup } from "@/lib/rules";
import { acceptPpdb, createAccount, revokeRole, updateAccount } from "@/lib/admin.functions";
import { signedUrl } from "@/lib/files";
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
      birth_date: string;
      photo_path: string | null;
      document_path: string | null;
      payment_proof_path: string | null;
    }>
  >([]);
  const [ageGroups, setAgeGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState("");
  const [accountNotice, setAccountNotice] = useState("");
  const [activeAccounts, setActiveAccounts] = useState<
    Array<{
      id: string;
      full_name: string;
      email: string;
      phone: string;
      roles: string[];
      linkedPlayers: string[];
    }>
  >([]);
  const [tempPassword, setTempPassword] = useState("");
  const [ppdbNotice, setPpdbNotice] = useState("");
  const [ppdbTempPassword, setPpdbTempPassword] = useState("");

  useEffect(() => {
    if (!auth.loading && !auth.session) void navigate({ to: "/masuk" });
  }, [auth.loading, auth.session, navigate]);

  const loadAdminData = useCallback(async () => {
    const [
      applicationCount,
      accountCount,
      playerCount,
      accountRows,
      applicationRows,
      groupRows,
      activeRoleRows,
      activeProfileRows,
      parentLinkRows,
      playerRows,
    ] = await Promise.all([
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
        .select(
          "id,reg_code,child_name,parent_name,parent_email,payment_status,birth_date,photo_path,document_path,payment_proof_path",
        )
        .eq("status", "baru")
        .order("created_at", { ascending: false }),
      supabase.from("age_groups").select("id,name").order("sort_order"),
      supabase.from("user_roles").select("user_id,role"),
      supabase.from("profiles").select("id,full_name,email,phone").eq("status", "active"),
      supabase.from("parent_players").select("parent_id,player_id"),
      supabase.from("players").select("id,full_name"),
    ]);
    setCounts({
      applications: applicationCount.count ?? 0,
      accounts: accountCount.count ?? 0,
      players: playerCount.count ?? 0,
    });
    setPendingAccounts(accountRows.data ?? []);
    setApplications(applicationRows.data ?? []);
    setAgeGroups(groupRows.data ?? []);
    const roleMap = new Map<string, string[]>();
    for (const row of activeRoleRows.data ?? []) {
      const roles = roleMap.get(row.user_id) ?? [];
      roles.push(row.role);
      roleMap.set(row.user_id, roles);
    }
    const playerNames = new Map(
      (playerRows.data ?? []).map((player) => [player.id, player.full_name]),
    );
    const linkedPlayerIds = new Map<string, string[]>();
    for (const link of parentLinkRows.data ?? []) {
      const playerIds = linkedPlayerIds.get(link.parent_id) ?? [];
      playerIds.push(link.player_id);
      linkedPlayerIds.set(link.parent_id, playerIds);
    }
    setActiveAccounts(
      (activeProfileRows.data ?? [])
        .map((profile) => ({
          ...profile,
          roles: roleMap.get(profile.id) ?? [],
          linkedPlayers: (linkedPlayerIds.get(profile.id) ?? [])
            .map((playerId) => playerNames.get(playerId))
            .filter((name): name is string => Boolean(name)),
        }))
        .filter((profile) => profile.roles.length > 0),
    );
    setSelectedGroupIds((current) => {
      const next = { ...current };
      for (const application of applicationRows.data ?? []) {
        if (!next[application.id]) {
          const suggested = suggestAgeGroup(
            application.birth_date,
            new Date(),
            (groupRows.data ?? []).map((group) => group.name),
          );
          const suggestedGroup = (groupRows.data ?? []).find((group) => group.name === suggested);
          next[application.id] = suggestedGroup?.id ?? groupRows.data?.[0]?.id ?? "";
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (auth.isAdmin) void loadAdminData();
  }, [auth.isAdmin, loadAdminData]);

  async function createManagedAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAccountNotice("");
    setTempPassword("");
    const data = new FormData(event.currentTarget);
    try {
      const result = await createAccount({
        data: {
          full_name: String(data.get("full_name") ?? ""),
          email: String(data.get("email") ?? ""),
          phone: String(data.get("phone") ?? ""),
          role: String(data.get("role") ?? "orang_tua") as "admin" | "pelatih" | "orang_tua",
        },
      });
      setTempPassword(result.tempPassword ?? "");
      setAccountNotice(`Akun ${result.email} berhasil disiapkan.`);
      event.currentTarget.reset();
      await loadAdminData();
    } catch (error) {
      setAccountNotice(error instanceof Error ? error.message : "Akun gagal dibuat.");
    }
  }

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
    const ageGroupId = selectedGroupIds[id];
    if (!ageGroupId) return;
    setBusyId(id);
    setPpdbNotice("");
    setPpdbTempPassword("");
    try {
      const result = await acceptPpdb({ data: { applicationId: id, ageGroupId } });
      setPpdbTempPassword(result.tempPassword ?? "");
      setPpdbNotice(`Pendaftaran diterima. Akun orang tua: ${result.email}`);
      await loadAdminData();
    } catch (error) {
      setPpdbNotice(error instanceof Error ? error.message : "Pendaftaran gagal diproses.");
    } finally {
      setBusyId("");
    }
  }

  async function revokeAccountRole(id: string, role: "admin" | "pelatih" | "orang_tua") {
    setBusyId(id);
    setAccountNotice("");
    try {
      await revokeRole({ data: { userId: id, role } });
      setAccountNotice("Peran berhasil dicabut.");
      await loadAdminData();
    } catch (error) {
      setAccountNotice(error instanceof Error ? error.message : "Peran gagal dicabut.");
    } finally {
      setBusyId("");
    }
  }

  async function openPrivateFile(path: string | null) {
    if (!path) return;
    const url = await signedUrl(path);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }

  async function rejectApplication(id: string) {
    setBusyId(id);
    setPpdbNotice("");
    try {
      const { error } = await supabase
        .from("ppdb_applications")
        .update({ status: "ditolak", admin_note: "Pendaftaran ditolak oleh admin." })
        .eq("id", id);
      if (error) throw error;
      setPpdbNotice("Pendaftaran ditolak.");
      await loadAdminData();
    } catch (error) {
      setPpdbNotice(error instanceof Error ? error.message : "Pendaftaran gagal ditolak.");
    } finally {
      setBusyId("");
    }
  }

  async function verifyApplicationPayment(id: string, paymentStatus: "lunas" | "belum") {
    setBusyId(id);
    setPpdbNotice("");
    try {
      const { error } = await supabase
        .from("ppdb_applications")
        .update({ payment_status: paymentStatus })
        .eq("id", id);
      if (error) throw error;
      setPpdbNotice(
        paymentStatus === "lunas"
          ? "Pembayaran PPDB ditandai lunas."
          : "Status pembayaran dikembalikan belum dibayar.",
      );
      await loadAdminData();
    } catch (error) {
      setPpdbNotice(error instanceof Error ? error.message : "Status pembayaran gagal diperbarui.");
    } finally {
      setBusyId("");
    }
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
              {ppdbNotice ? (
                <p className="mb-4 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
                  {ppdbNotice}
                </p>
              ) : null}
              {ppdbTempPassword ? (
                <div className="mb-4 rounded-md border border-primary/30 bg-primary/5 p-4 text-sm">
                  <p className="font-semibold">Kata sandi sementara akun orang tua</p>
                  <p className="mt-1 font-mono text-base">{ppdbTempPassword}</p>
                  <p className="mt-2 text-muted-foreground">
                    Berikan sekali kepada orang tua. Sistem tidak menampilkannya kembali.
                  </p>
                </div>
              ) : null}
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
                          <div className="mt-3 max-w-xs">
                            <Label htmlFor={`age_group_${application.id}`}>Kelompok umur</Label>
                            <select
                              id={`age_group_${application.id}`}
                              value={selectedGroupIds[application.id] ?? ""}
                              onChange={(event) =>
                                setSelectedGroupIds((current) => ({
                                  ...current,
                                  [application.id]: event.target.value,
                                }))
                              }
                              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                            >
                              <option value="">Pilih kelompok umur</option>
                              {ageGroups.map((group) => (
                                <option key={group.id} value={group.id}>
                                  {group.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={
                                busyId === application.id || application.payment_status === "lunas"
                              }
                              onClick={() => void verifyApplicationPayment(application.id, "lunas")}
                            >
                              Bayar lunas
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={
                                busyId === application.id || application.payment_status === "belum"
                              }
                              onClick={() => void verifyApplicationPayment(application.id, "belum")}
                            >
                              Belum bayar
                            </Button>
                            {application.photo_path ? (
                              <Button
                                size="sm"
                                variant="outline"
                                type="button"
                                onClick={() => void openPrivateFile(application.photo_path)}
                              >
                                Pasfoto
                              </Button>
                            ) : null}
                            {application.document_path ? (
                              <Button
                                size="sm"
                                variant="outline"
                                type="button"
                                onClick={() => void openPrivateFile(application.document_path)}
                              >
                                Akta / KK
                              </Button>
                            ) : null}
                            {application.payment_proof_path ? (
                              <Button
                                size="sm"
                                variant="outline"
                                type="button"
                                onClick={() => void openPrivateFile(application.payment_proof_path)}
                              >
                                Bukti bayar
                              </Button>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            disabled={
                              busyId === application.id || !selectedGroupIds[application.id]
                            }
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
              <div className="grid gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Buat akun</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={createManagedAccount} className="grid gap-3 sm:grid-cols-2">
                      <div className="grid gap-2">
                        <Label htmlFor="full_name">Nama lengkap</Label>
                        <Input id="full_name" name="full_name" required />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="email">Email</Label>
                        <Input id="email" name="email" type="email" required />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="phone">Nomor telepon</Label>
                        <Input id="phone" name="phone" />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="role">Peran</Label>
                        <select
                          id="role"
                          name="role"
                          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                        >
                          <option value="orang_tua">Orang tua</option>
                          <option value="pelatih">Pelatih</option>
                          <option value="admin">Admin</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <Button type="submit">Buat akun</Button>
                      </div>
                    </form>
                    {tempPassword ? (
                      <div className="mt-4 rounded-md border border-primary/30 bg-primary/5 p-4 text-sm">
                        <p className="font-semibold">Kata sandi sementara</p>
                        <p className="mt-1 font-mono text-base">{tempPassword}</p>
                        <p className="mt-2 text-muted-foreground">
                          Berikan sekali kepada pemilik akun. Sistem tidak menampilkan sandi ini
                          kembali.
                        </p>
                      </div>
                    ) : null}
                    {accountNotice ? (
                      <p className="mt-4 rounded-md border border-border bg-muted p-3 text-sm">
                        {accountNotice}
                      </p>
                    ) : null}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Menunggu persetujuan</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {pendingAccounts.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Tidak ada akun menunggu persetujuan.
                      </p>
                    ) : (
                      <div className="overflow-hidden rounded-md border">
                        <Table className="min-w-[760px]">
                          <TableHeader>
                            <TableRow className="bg-muted/40 hover:bg-muted/40">
                              <TableHead>Nama</TableHead>
                              <TableHead>Email</TableHead>
                              <TableHead>Telepon</TableHead>
                              <TableHead>Tindakan</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {pendingAccounts.map((account) => (
                              <TableRow key={account.id}>
                                <TableCell className="font-medium">
                                  {account.full_name || account.email}
                                </TableCell>
                                <TableCell>{account.email}</TableCell>
                                <TableCell>{account.phone || "-"}</TableCell>
                                <TableCell>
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
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Akun aktif</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {activeAccounts.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Belum ada akun aktif.</p>
                    ) : (
                      <div className="overflow-hidden rounded-md border">
                        <Table className="min-w-[1050px]">
                          <TableHeader>
                            <TableRow className="bg-muted/40 hover:bg-muted/40">
                              <TableHead>Nama</TableHead>
                              <TableHead>Email</TableHead>
                              <TableHead>Telepon</TableHead>
                              <TableHead>Peran</TableHead>
                              <TableHead>Pemain tertaut</TableHead>
                              <TableHead>Tindakan</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {activeAccounts.map((account) => (
                              <TableRow key={account.id}>
                                <TableCell className="font-medium">
                                  {account.full_name || account.email}
                                </TableCell>
                                <TableCell>{account.email}</TableCell>
                                <TableCell>{account.phone || "-"}</TableCell>
                                <TableCell>
                                  <div className="flex flex-wrap gap-1">
                                    {account.roles.map((role) => (
                                      <span
                                        key={`${account.id}-${role}`}
                                        className="rounded-sm bg-muted px-2 py-1 text-xs"
                                      >
                                        {ROLE_LABEL[role] ?? role}
                                      </span>
                                    ))}
                                  </div>
                                </TableCell>
                                <TableCell className="max-w-64 whitespace-normal">
                                  {account.roles.includes("orang_tua")
                                    ? account.linkedPlayers.join(", ") || "Belum tertaut"
                                    : "-"}
                                </TableCell>
                                <TableCell>
                                  <div className="flex flex-wrap gap-2">
                                    {account.roles
                                      .filter((role) => role !== "admin")
                                      .map((role) => (
                                        <Button
                                          key={`${account.id}-revoke-${role}`}
                                          size="sm"
                                          variant="outline"
                                          disabled={busyId === account.id}
                                          onClick={() =>
                                            void revokeAccountRole(
                                              account.id,
                                              role as "pelatih" | "orang_tua",
                                            )
                                          }
                                        >
                                          Cabut {ROLE_LABEL[role] ?? role}
                                        </Button>
                                      ))}
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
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
