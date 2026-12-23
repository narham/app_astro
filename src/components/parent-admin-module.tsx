import { useCallback, useEffect, useState } from "react";
import { UsersRound } from "lucide-react";
import { DataTable, type DataTableColumn, type DataTableFilter } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { ACCOUNT_STATUS_LABEL } from "@/lib/format";

type Profile = Pick<Tables<"profiles">, "id" | "full_name" | "email" | "phone" | "status">;
type Player = Pick<Tables<"players">, "id" | "full_name" | "age_group_id" | "status">;
type ParentLink = {
  id: string;
  parent_id: string;
  player_id: string;
  player_name: string;
  age_group_name: string;
  player_status: string;
};
type ParentAccount = Profile & { links: ParentLink[] };

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function ParentAdminModule() {
  const [parents, setParents] = useState<ParentAccount[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [links, setLinks] = useState<ParentLink[]>([]);
  const [selectedParent, setSelectedParent] = useState<ParentAccount | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    const [profileResult, roleResult, playerResult, groupResult, linkResult] = await Promise.all([
      supabase.from("profiles").select("id,full_name,email,phone,status").order("full_name"),
      supabase.from("user_roles").select("user_id,role").eq("role", "orang_tua"),
      supabase.from("players").select("id,full_name,age_group_id,status").order("full_name"),
      supabase.from("age_groups").select("id,name"),
      supabase.from("parent_players").select("id,parent_id,player_id"),
    ]);
    const failures = [
      [profileResult.error, "Akun orang tua"],
      [roleResult.error, "Peran akun"],
      [playerResult.error, "Daftar pemain"],
      [groupResult.error, "Kategori umur"],
      [linkResult.error, "Tautan orang tua-pemain"],
    ] as const;
    const failed = failures.filter(([error]) => error);
    if (failed.length) {
      setLoadError(
        failed.map(([error, label]) => `${label}: ${errorText(error, "gagal dimuat")}`).join(" "),
      );
      setLoading(false);
      return;
    }

    const parentIds = new Set((roleResult.data ?? []).map((role) => role.user_id));
    const profiles = (profileResult.data ?? []).filter((profile) => parentIds.has(profile.id));
    const playerRows = playerResult.data ?? [];
    const ageGroupNames = new Map((groupResult.data ?? []).map((group) => [group.id, group.name]));
    const playerById = new Map(playerRows.map((player) => [player.id, player]));
    const linkRows: ParentLink[] = (linkResult.data ?? []).map((link) => {
      const player = playerById.get(link.player_id);
      return {
        ...link,
        player_name: player?.full_name ?? "Pemain tidak ditemukan",
        age_group_name: ageGroupNames.get(player?.age_group_id ?? "") ?? "Belum ditentukan",
        player_status: player?.status ?? "tidak ditemukan",
      };
    });
    const accounts: ParentAccount[] = profiles.map((profile) => ({
      ...profile,
      links: linkRows.filter((link) => link.parent_id === profile.id),
    }));
    setParents(accounts);
    setPlayers(playerRows);
    setLinks(linkRows);
    setSelectedParent((current) =>
      current ? (accounts.find((parent) => parent.id === current.id) ?? null) : null,
    );
    setNotice("");
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openParent(parent: ParentAccount) {
    setSelectedParent(parent);
    setSelectedPlayerId("");
    setDialogOpen(true);
  }

  async function addLink() {
    if (!selectedParent || !selectedPlayerId) return;
    if (
      links.some(
        (link) => link.parent_id === selectedParent.id && link.player_id === selectedPlayerId,
      )
    ) {
      setNotice("Pemain sudah tertaut ke akun orang tua ini.");
      return;
    }
    setBusy("link");
    setNotice("");
    const { error } = await supabase
      .from("parent_players")
      .upsert(
        { parent_id: selectedParent.id, player_id: selectedPlayerId },
        { onConflict: "parent_id,player_id", ignoreDuplicates: true },
      );
    if (error) {
      setNotice(errorText(error, "Pemain gagal ditautkan."));
    } else {
      setSelectedPlayerId("");
      await load();
      setNotice("Pemain berhasil ditautkan.");
    }
    setBusy("");
  }

  async function removeLink(link: ParentLink) {
    setBusy(link.id);
    setNotice("");
    const { error } = await supabase.from("parent_players").delete().eq("id", link.id);
    if (error) {
      setNotice(errorText(error, "Tautan gagal diputuskan."));
    } else {
      await load();
      setNotice("Tautan berhasil diputuskan.");
    }
    setBusy("");
  }

  const parentColumns: DataTableColumn<ParentAccount>[] = [
    {
      id: "name",
      header: "Orang tua",
      cell: (parent) => <span className="font-medium">{parent.full_name || parent.email}</span>,
      sortValue: (parent) => parent.full_name || parent.email,
    },
    {
      id: "email",
      header: "Email",
      cell: (parent) => parent.email,
      sortValue: (parent) => parent.email,
    },
    {
      id: "phone",
      header: "Telepon",
      cell: (parent) => parent.phone || "-",
      sortValue: (parent) => parent.phone,
    },
    {
      id: "children",
      header: "Pemain tertaut",
      cell: (parent) =>
        parent.links.length ? (
          <div className="flex min-w-36 flex-wrap gap-1">
            {parent.links.map((link) => (
              <span key={link.id} className="rounded-sm bg-muted px-2 py-1 text-xs">
                {link.player_name}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">Belum tertaut</span>
        ),
      sortValue: (parent) => parent.links.map((link) => link.player_name).join(", "),
      className: "min-w-48 whitespace-normal",
    },
    {
      id: "status",
      header: "Status akun",
      cell: (parent) => (
        <span className="rounded-sm bg-muted px-2 py-1 text-xs">
          {ACCOUNT_STATUS_LABEL[parent.status] ?? parent.status}
        </span>
      ),
      sortValue: (parent) => ACCOUNT_STATUS_LABEL[parent.status] ?? parent.status,
    },
  ];
  const linkColumns: DataTableColumn<ParentLink>[] = [
    {
      id: "player_name",
      header: "Pemain",
      cell: (link) => <span className="font-medium">{link.player_name}</span>,
      sortValue: (link) => link.player_name,
    },
    {
      id: "age_group_name",
      header: "Kelompok umur",
      cell: (link) => link.age_group_name,
      sortValue: (link) => link.age_group_name,
    },
    {
      id: "player_status",
      header: "Status pemain",
      cell: (link) =>
        link.player_status === "aktif"
          ? "Aktif"
          : link.player_status === "nonaktif"
            ? "Nonaktif"
            : link.player_status,
      sortValue: (link) => link.player_status,
    },
  ];
  const parentFilters: DataTableFilter<ParentAccount>[] = [
    {
      id: "status",
      label: "Status akun",
      value: statusFilter,
      onChange: setStatusFilter,
      options: [
        { value: "all", label: "Semua status" },
        { value: "active", label: "Aktif" },
        { value: "pending", label: "Menunggu persetujuan" },
        { value: "rejected", label: "Ditolak" },
      ],
    },
  ];
  const selectedLinks = selectedParent
    ? links.filter((link) => link.parent_id === selectedParent.id)
    : [];
  const linkedPlayerIds = new Set(selectedLinks.map((link) => link.player_id));
  const availablePlayers = players.filter((player) => !linkedPlayerIds.has(player.id));
  const activeParents = parents.filter((parent) => parent.status === "active").length;
  const linkedPlayerIdsAll = new Set(links.map((link) => link.player_id));
  const playersWithoutParent = players.filter(
    (player) => !linkedPlayerIdsAll.has(player.id),
  ).length;

  return (
    <div className="grid gap-6">
      {notice ? (
        <p role="status" className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
          {notice}
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-2xl font-semibold tabular-nums">{parents.length}</p>
            <p className="text-sm text-muted-foreground">Akun orang tua</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-2xl font-semibold tabular-nums">{activeParents}</p>
            <p className="text-sm text-muted-foreground">Akun aktif</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-2xl font-semibold tabular-nums">{playersWithoutParent}</p>
            <p className="text-sm text-muted-foreground">Pemain belum tertaut</p>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UsersRound className="size-5 text-primary" />
            Daftar orang tua
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="mb-4 text-sm text-muted-foreground">Memuat akun orang tua...</p>
          ) : null}
          <DataTable
            rows={parents}
            loading={loading}
            loadError={loadError}
            onRetry={() => void load()}
            rowKey={(parent) => parent.id}
            columns={parentColumns}
            rowSearchText={(parent) =>
              `${parent.full_name} ${parent.email} ${parent.phone} ${parent.status} ${parent.links.map((link) => link.player_name).join(" ")}`
            }
            searchPlaceholder="Cari nama, email, telepon, atau pemain"
            filters={parentFilters}
            primaryActions={(parent) => [
              { label: "Kelola tautan", onSelect: () => openParent(parent) },
            ]}
            mobileCard={(parent) => (
              <div className="space-y-2">
                <div>
                  <p className="font-semibold">{parent.full_name || parent.email}</p>
                  <p className="break-all text-sm text-muted-foreground">{parent.email}</p>
                </div>
                <p className="text-sm">{parent.phone || "Telepon belum diisi"}</p>
                <p className="text-xs text-muted-foreground">
                  {ACCOUNT_STATUS_LABEL[parent.status] ?? parent.status}
                </p>
                <div className="flex flex-wrap gap-1">
                  {parent.links.length ? (
                    parent.links.map((link) => (
                      <span key={link.id} className="rounded-sm bg-muted px-2 py-1 text-xs">
                        {link.player_name}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">Belum ada pemain tertaut</span>
                  )}
                </div>
              </div>
            )}
            emptyTitle="Belum ada akun orang tua"
            emptyDescription="Akun dengan peran orang tua akan muncul di sini."
          />
        </CardContent>
      </Card>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setSelectedPlayerId("");
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Kelola tautan pemain</DialogTitle>
          </DialogHeader>
          {selectedParent ? (
            <div className="space-y-5">
              <div>
                <p className="font-medium">{selectedParent.full_name || selectedParent.email}</p>
                <p className="text-sm text-muted-foreground">
                  {selectedParent.email} · {selectedParent.phone || "Telepon belum diisi"}
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Select value={selectedPlayerId} onValueChange={setSelectedPlayerId}>
                  <SelectTrigger
                    aria-label="Pilih pemain untuk ditautkan"
                    className="min-w-0 flex-1"
                  >
                    <SelectValue placeholder="Pilih pemain" />
                  </SelectTrigger>
                  <SelectContent>
                    {availablePlayers.map((player) => (
                      <SelectItem key={player.id} value={player.id}>
                        {player.full_name}
                        {player.status === "aktif" ? "" : " · Nonaktif"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  disabled={!selectedPlayerId || busy === "link"}
                  onClick={() => void addLink()}
                >
                  {busy === "link" ? "Menautkan..." : "Tautkan pemain"}
                </Button>
              </div>
              <DataTable
                rows={selectedLinks}
                loading={loading}
                loadError={loadError}
                onRetry={() => void load()}
                rowKey={(link) => link.id}
                columns={linkColumns}
                rowSearchText={(link) =>
                  `${link.player_name} ${link.age_group_name} ${link.player_status}`
                }
                searchPlaceholder="Cari pemain tertaut"
                actions={(link) => [
                  {
                    label: "Putuskan tautan",
                    destructive: true,
                    disabled: busy === link.id,
                    confirm: {
                      title: "Putuskan tautan pemain?",
                      description: `${link.player_name} tidak lagi terhubung ke akun ${selectedParent.full_name || selectedParent.email}.`,
                      confirmLabel: "Putuskan tautan",
                    },
                    onSelect: () => void removeLink(link),
                  },
                ]}
                emptyTitle="Belum ada pemain tertaut"
                emptyDescription="Pilih pemain di atas untuk menambahkan tautan ke akun ini."
              />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
