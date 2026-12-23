import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  CalendarDays,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Square,
  Trash2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { uploadPrivate, uploadPublic, signedUrl, checkFile } from "@/lib/files";
import { jam, tanggal } from "@/lib/format";
import { attendanceQrPlayerId, attendanceSummary } from "@/lib/rules";
import { isValidTrainingTimeRange } from "@/lib/training-utils";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Field } from "@/components/field";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
function messageError(error: unknown, fallback: string) {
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

export function PlayerAdminModule({
  onOpenCoaches,
  onOpenParents,
}: {
  onOpenCoaches: () => void;
  onOpenParents: () => void;
}) {
  const [groups, setGroups] = useState<Array<{ id: string; name: string; description: string }>>(
    [],
  );
  const [trainingGroups, setTrainingGroups] = useState<
    Array<{ id: string; age_group_id: string; name: string; description: string }>
  >([]);
  const [players, setPlayers] = useState<
    Array<{
      id: string;
      full_name: string;
      birth_date: string;
      birth_place: string;
      gender: string;
      position: string;
      jersey_number: number | null;
      photo_path: string | null;
      public_photo_path: string | null;
      age_group_id: string | null;
      address: string;
      school: string;
      status: string;
      joined_at: string;
      training_group_id: string | null;
    }>
  >([]);
  const [editingPlayer, setEditingPlayer] = useState<(typeof players)[number] | null>(null);
  const [playerDialogOpen, setPlayerDialogOpen] = useState(false);
  const [playerGroupFilter, setPlayerGroupFilter] = useState("all");
  const [playerStatusFilter, setPlayerStatusFilter] = useState("all");
  const [busyPlayerId, setBusyPlayerId] = useState("");
  const [playerPhotos, setPlayerPhotos] = useState<Record<string, string>>({});
  const [parents, setParents] = useState<
    Array<{ id: string; full_name: string; email: string; phone: string }>
  >([]);
  const [relations, setRelations] = useState<
    Array<{ id: string; parent_id: string; player_id: string }>
  >([]);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  async function load() {
    setLoading(true);
    setLoadError("");
    const [
      groupResult,
      trainingGroupResult,
      playerResult,
      profileResult,
      relationResult,
      roleResult,
    ] = await Promise.all([
      supabase.from("age_groups").select("id,name,description").order("sort_order"),
      supabase.from("training_groups").select("id,age_group_id,name,description").order("name"),
      supabase
        .from("players")
        .select(
          "id,full_name,birth_date,birth_place,gender,position,jersey_number,photo_path,public_photo_path,age_group_id,training_group_id,address,school,status,joined_at",
        )
        .order("full_name"),
      supabase.from("profiles").select("id,full_name,email,phone").eq("status", "active"),
      supabase.from("parent_players").select("id,parent_id,player_id"),
      supabase.from("user_roles").select("user_id,role"),
    ]);
    const error =
      groupResult.error ??
      trainingGroupResult.error ??
      playerResult.error ??
      profileResult.error ??
      relationResult.error ??
      roleResult.error;
    if (error) {
      setLoadError(messageError(error, "Data pemain gagal dimuat."));
      setLoading(false);
      return;
    }
    const playerRows = playerResult.data ?? [];
    setGroups(groupResult.data ?? []);
    setTrainingGroups(trainingGroupResult.data ?? []);
    setPlayers(playerRows);
    const photoEntries: Array<[string, string]> = [];
    await Promise.all(
      playerRows.map(async (player) => {
        if (!player.photo_path) return;
        const url = await signedUrl(player.photo_path);
        if (url) photoEntries.push([player.id, url]);
      }),
    );
    setPlayerPhotos(Object.fromEntries(photoEntries));
    const roleRows = roleResult.data ?? [];
    const parentIds = new Set(
      roleRows.filter((row) => row.role === "orang_tua").map((row) => row.user_id),
    );
    const profiles = profileResult.data ?? [];
    setParents(profiles.filter((profile) => parentIds.has(profile.id)));
    setRelations(relationResult.data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function saveGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const result = await supabase.from("age_groups").insert({
      name: String(data.get("name") ?? ""),
      description: String(data.get("description") ?? ""),
      sort_order: Number(data.get("sort_order") ?? 0),
    });
    setNotice(
      result.error
        ? messageError(result.error, "Kelompok gagal ditambahkan")
        : "Kelompok umur ditambahkan",
    );
    if (!result.error) {
      event.currentTarget.reset();
      await load();
    }
  }

  async function savePlayer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const values = {
      full_name: String(data.get("full_name") ?? ""),
      birth_date: String(data.get("birth_date") ?? ""),
      birth_place: String(data.get("birth_place") ?? ""),
      gender: String(data.get("gender") ?? "L") as "L" | "P",
      position: String(data.get("position") ?? ""),
      age_group_id:
        trainingGroups.find((group) => group.id === data.get("training_group_id"))?.age_group_id ??
        (String(data.get("age_group_id") || "") || null),
      training_group_id: String(data.get("training_group_id") || "") || null,
      address: String(data.get("address") ?? ""),
      school: String(data.get("school") ?? ""),
      jersey_number: Number(data.get("jersey_number") || 0) || null,
    };
    const photoFile = data.get("photo") as File | null;
    if (photoFile && photoFile.size > 0) {
      const fileError = checkFile(photoFile, false);
      if (fileError) {
        setNotice(fileError);
        return;
      }
    }
    setBusyPlayerId(editingPlayer?.id ?? "new");
    setNotice("");
    try {
      let photoPath = editingPlayer?.photo_path ?? null;
      if (editingPlayer) {
        if (photoFile && photoFile.size > 0) {
          photoPath = await uploadPrivate("players", editingPlayer.id, photoFile);
        }
        await updatePlayer(editingPlayer.id, { ...values, photo_path: photoPath });
      } else {
        const { data: inserted, error } = await supabase
          .from("players")
          .insert({ ...values, photo_path: null })
          .select("id")
          .single();
        if (error) throw error;
        if (photoFile && photoFile.size > 0) {
          photoPath = await uploadPrivate("players", inserted.id, photoFile);
          await updatePlayer(inserted.id, { ...values, photo_path: photoPath });
        }
      }
      setNotice(
        editingPlayer ? "Data pemain berhasil diperbarui." : "Pemain berhasil ditambahkan.",
      );
      event.currentTarget.reset();
      setPlayerDialogOpen(false);
      setEditingPlayer(null);
      await load();
    } catch (error) {
      setNotice(messageError(error, "Data pemain gagal disimpan."));
    } finally {
      setBusyPlayerId("");
    }
  }

  async function updatePlayer(
    id: string,
    values: {
      full_name: string;
      birth_date: string;
      birth_place: string;
      gender: "L" | "P";
      position: string;
      age_group_id: string | null;
      training_group_id: string | null;
      address: string;
      school: string;
      jersey_number: number | null;
      photo_path: string | null;
    },
  ) {
    const result = await supabase.from("players").update(values).eq("id", id);
    if (result.error) throw result.error;
  }

  async function setPlayerStatus(player: (typeof players)[number]) {
    const status = player.status === "aktif" ? "nonaktif" : "aktif";
    setBusyPlayerId(player.id);
    const result = await supabase.from("players").update({ status }).eq("id", player.id);
    setNotice(
      result.error
        ? messageError(result.error, "Status pemain gagal diperbarui.")
        : `Pemain ${status === "aktif" ? "diaktifkan" : "dinonaktifkan"}.`,
    );
    if (!result.error) await load();
    setBusyPlayerId("");
  }

  async function deletePlayer(player: (typeof players)[number]) {
    setBusyPlayerId(player.id);
    const result = await supabase.from("players").delete().eq("id", player.id);
    setNotice(
      result.error
        ? messageError(result.error, "Pemain gagal dihapus.")
        : "Pemain berhasil dihapus.",
    );
    if (!result.error) await load();
    setBusyPlayerId("");
  }

  async function setPublicPlayerPhoto(player: (typeof players)[number]) {
    setBusyPlayerId(player.id);
    setNotice("");
    try {
      if (player.public_photo_path) {
        const { error: removeError } = await supabase.storage
          .from("public-media")
          .remove([player.public_photo_path]);
        if (removeError) throw removeError;
        const { error } = await supabase
          .from("players")
          .update({ public_photo_path: null })
          .eq("id", player.id);
        if (error) throw error;
        setNotice(`Foto publik ${player.full_name} disembunyikan.`);
      } else {
        if (!player.photo_path) throw new Error("Pemain belum memiliki foto privat.");
        const privateUrl = await signedUrl(player.photo_path);
        if (!privateUrl) throw new Error("Foto privat tidak dapat dibuka.");
        const response = await fetch(privateUrl);
        if (!response.ok) throw new Error("Foto privat gagal diunduh.");
        const blob = await response.blob();
        const extension = blob.type.split("/")[1]?.replace(/[^a-z0-9]/gi, "") || "jpg";
        const file = new File([blob], `foto-${player.id}.${extension}`, {
          type: blob.type || "image/jpeg",
        });
        const fileError = checkFile(file, false);
        if (fileError) throw new Error(fileError);
        const uploaded = await uploadPublic(`players/${player.id}`, file);
        const { error } = await supabase
          .from("players")
          .update({ public_photo_path: uploaded.path })
          .eq("id", player.id);
        if (error) {
          await supabase.storage.from("public-media").remove([uploaded.path]);
          throw error;
        }
        setNotice(`Foto ${player.full_name} sekarang tampil di web.`);
      }
      await load();
    } catch (error) {
      setNotice(messageError(error, "Foto publik gagal diperbarui."));
    } finally {
      setBusyPlayerId("");
    }
  }

  const parentById = new Map(parents.map((parent) => [parent.id, parent]));
  const parentIdsByPlayer = new Map<string, string[]>();
  for (const relation of relations) {
    const parentIds = parentIdsByPlayer.get(relation.player_id) ?? [];
    parentIds.push(relation.parent_id);
    parentIdsByPlayer.set(relation.player_id, parentIds);
  }
  const parentsForPlayer = (playerId: string) =>
    (parentIdsByPlayer.get(playerId) ?? [])
      .map((parentId) => parentById.get(parentId))
      .filter((parent) => parent !== undefined);
  const playerColumns: DataTableColumn<(typeof players)[number]>[] = [
    {
      id: "full_name",
      header: "Pemain",
      cell: (player) => (
        <div className="flex items-center gap-3">
          {playerPhotos[player.id] ? (
            <img
              src={playerPhotos[player.id]}
              alt={`Foto ${player.full_name}`}
              className="size-9 shrink-0 rounded-md object-cover"
            />
          ) : (
            <div
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-md bg-muted text-sm font-semibold"
            >
              {player.full_name.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="font-medium">{player.full_name}</p>
            <p className="max-w-56 truncate text-xs text-muted-foreground">
              {player.address || "Alamat belum diisi"}
            </p>
          </div>
        </div>
      ),
      sortValue: (player) => player.full_name,
    },
    {
      id: "age_group_id",
      header: "Kelompok umur",
      cell: (player) =>
        groups.find((group) => group.id === player.age_group_id)?.name ?? "Tanpa kelompok",
      sortValue: (player) => groups.find((group) => group.id === player.age_group_id)?.name ?? "",
    },
    {
      id: "training_group_id",
      header: "Kelompok latihan",
      cell: (player) =>
        trainingGroups.find((group) => group.id === player.training_group_id)?.name ??
        "Belum ditentukan",
      sortValue: (player) =>
        trainingGroups.find((group) => group.id === player.training_group_id)?.name ?? "",
    },
    {
      id: "birth_date",
      header: "Lahir",
      cell: (player) => (
        <>
          <p>{tanggal(player.birth_date, "d MMM yyyy")}</p>
          <p className="text-xs text-muted-foreground">
            {player.birth_place} · {player.gender === "P" ? "Perempuan" : "Laki-laki"}
          </p>
        </>
      ),
      sortValue: (player) => player.birth_date,
    },
    {
      id: "position",
      header: "Posisi",
      cell: (player) => player.position || "-",
      sortValue: (player) => player.position,
    },
    {
      id: "jersey_number",
      header: "No. punggung",
      cell: (player) => player.jersey_number ?? "-",
      sortValue: (player) => player.jersey_number,
    },
    {
      id: "school",
      header: "Sekolah",
      cell: (player) => player.school || "-",
      sortValue: (player) => player.school,
    },
    {
      id: "parents",
      header: "Orang tua",
      cell: (player) => {
        const playerParents = parentsForPlayer(player.id);
        return playerParents.length ? (
          playerParents.map((parent) => (
            <p key={parent.id}>
              {parent.full_name || parent.email} · {parent.phone || "Tanpa telepon"}
            </p>
          ))
        ) : (
          <span className="text-muted-foreground">Belum tertaut</span>
        );
      },
      sortValue: (player) =>
        parentsForPlayer(player.id)
          .map((parent) => parent.full_name)
          .join(", "),
      className: "max-w-64 whitespace-normal",
    },
    {
      id: "joined_at",
      header: "Bergabung",
      cell: (player) => tanggal(player.joined_at, "d MMM yyyy"),
      sortValue: (player) => player.joined_at,
    },
    {
      id: "status",
      header: "Status",
      cell: (player) => (player.status === "aktif" ? "Aktif" : "Nonaktif"),
      sortValue: (player) => player.status,
    },
    {
      id: "public_photo_path",
      header: "Foto publik",
      cell: (player) => (player.public_photo_path ? "Tampil" : "Tidak tampil"),
      sortValue: (player) => (player.public_photo_path ? "Tampil" : "Tidak tampil"),
    },
  ];

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Kelompok umur</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={saveGroup}
            className="grid gap-3 sm:grid-cols-[180px_1fr_120px_auto] sm:items-end"
          >
            <Field label="Nama" htmlFor="group_name">
              <Input id="group_name" name="name" placeholder="U-10" required />
            </Field>
            <Field label="Deskripsi" htmlFor="group_description">
              <Input id="group_description" name="description" />
            </Field>
            <Field label="Urutan" htmlFor="group_sort">
              <Input id="group_sort" name="sort_order" type="number" defaultValue="1" />
            </Field>
            <Button type="submit">Tambah</Button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2">
            {groups.map((group) => (
              <span key={group.id} className="rounded-md border px-3 py-2 text-sm">
                <strong>{group.name}</strong> · {group.description}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Kelompok latihan</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {trainingGroups.length} kelompok latihan dikelola di modul Pelatih.
          </p>
          <Button type="button" variant="outline" onClick={onOpenCoaches}>
            Buka modul Pelatih
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Daftar pemain</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            rows={players}
            loading={loading}
            loadError={loadError}
            onRetry={() => void load()}
            rowKey={(player) => player.id}
            columns={playerColumns}
            mobileCard={(player) => (
              <div className="space-y-3">
                {playerColumns[0]?.cell(player)}
                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                  {playerColumns.slice(1).map((column) => (
                    <div key={column.id} className={column.id === "parents" ? "col-span-2" : ""}>
                      <dt className="text-xs text-muted-foreground">{column.header}</dt>
                      <dd>{column.cell(player)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            rowSearchText={(player) =>
              `${player.full_name} ${player.birth_date} ${player.birth_place} ${player.position} ${player.school} ${player.address} ${player.status} ${parentsForPlayer(
                player.id,
              )
                .map((parent) => `${parent.full_name} ${parent.email} ${parent.phone}`)
                .join(" ")}`
            }
            searchPlaceholder="Cari pemain, sekolah, atau orang tua"
            filters={[
              {
                id: "age_group_id",
                label: "Kelompok umur",
                value: playerGroupFilter,
                onChange: setPlayerGroupFilter,
                options: [
                  { value: "all", label: "Semua kelompok" },
                  { value: "none", label: "Tanpa kelompok" },
                  ...groups.map((group) => ({ value: group.id, label: group.name })),
                ],
                getValue: (player) => player.age_group_id ?? "none",
              },
              {
                id: "status",
                label: "Status",
                value: playerStatusFilter,
                onChange: setPlayerStatusFilter,
                options: [
                  { value: "all", label: "Semua status" },
                  { value: "aktif", label: "Aktif" },
                  { value: "nonaktif", label: "Nonaktif" },
                ],
              },
            ]}
            toolbar={
              <Button
                onClick={() => {
                  setEditingPlayer(null);
                  setPlayerDialogOpen(true);
                }}
              >
                <Plus className="size-4" />
                Tambah pemain
              </Button>
            }
            primaryActions={(player) => [
              {
                label: "Ubah data",
                onSelect: () => {
                  setEditingPlayer(player);
                  setPlayerDialogOpen(true);
                },
              },
            ]}
            actions={(player) => [
              {
                label: player.status === "aktif" ? "Nonaktifkan" : "Aktifkan",
                disabled: busyPlayerId === player.id,
                onSelect: () => void setPlayerStatus(player),
              },
              {
                label: player.public_photo_path
                  ? "Sembunyikan foto publik"
                  : "Tampilkan foto publik",
                disabled:
                  busyPlayerId === player.id || (!player.photo_path && !player.public_photo_path),
                onSelect: () => void setPublicPlayerPhoto(player),
              },
              {
                label: "Hapus pemain",
                destructive: true,
                disabled: busyPlayerId === player.id,
                confirm: {
                  title: "Hapus data pemain?",
                  description: `Data ${player.full_name} akan dihapus permanen.`,
                  confirmLabel: "Hapus pemain",
                },
                onSelect: () => void deletePlayer(player),
              },
            ]}
            emptyTitle="Belum ada pemain"
            emptyDescription="Pemain yang terdaftar akan muncul di tabel ini."
          />
        </CardContent>
      </Card>

      <Dialog
        open={playerDialogOpen}
        onOpenChange={(open) => {
          setPlayerDialogOpen(open);
          if (!open) setEditingPlayer(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingPlayer ? "Ubah data pemain" : "Tambah pemain"}</DialogTitle>
          </DialogHeader>
          <form
            key={editingPlayer?.id ?? "new-player"}
            onSubmit={savePlayer}
            className="grid gap-3 sm:grid-cols-2"
          >
            <Field label="Nama pemain" htmlFor="player_full_name">
              <Input
                id="player_full_name"
                name="full_name"
                defaultValue={editingPlayer?.full_name}
                required
              />
            </Field>
            <Field label="Tanggal lahir" htmlFor="player_birth_date">
              <Input
                id="player_birth_date"
                name="birth_date"
                type="date"
                defaultValue={editingPlayer?.birth_date}
                required
              />
            </Field>
            <Field label="Tempat lahir" htmlFor="player_birth_place">
              <Input
                id="player_birth_place"
                name="birth_place"
                defaultValue={editingPlayer?.birth_place}
                required
              />
            </Field>
            <Field label="Kelompok umur" htmlFor="player_group">
              <select
                id="player_group"
                name="age_group_id"
                defaultValue={editingPlayer?.age_group_id ?? ""}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Belum ditentukan</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Kelompok latihan" htmlFor="player_training_group">
              <select
                id="player_training_group"
                name="training_group_id"
                defaultValue={editingPlayer?.training_group_id ?? ""}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Belum ditentukan</option>
                {trainingGroups.map((trainingGroup) => (
                  <option key={trainingGroup.id} value={trainingGroup.id}>
                    {`${groups.find((group) => group.id === trainingGroup.age_group_id)?.name ?? "Kategori"} · ${trainingGroup.name}`}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Jenis kelamin" htmlFor="player_gender">
              <select
                id="player_gender"
                name="gender"
                defaultValue={editingPlayer?.gender ?? "L"}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </Field>
            <Field label="Posisi" htmlFor="player_position">
              <Input id="player_position" name="position" defaultValue={editingPlayer?.position} />
            </Field>
            <Field label="Nomor punggung" htmlFor="player_jersey_number">
              <Input
                id="player_jersey_number"
                name="jersey_number"
                type="number"
                min="1"
                defaultValue={editingPlayer?.jersey_number ?? ""}
              />
            </Field>
            <Field label="Sekolah" htmlFor="player_school">
              <Input id="player_school" name="school" defaultValue={editingPlayer?.school} />
            </Field>
            <Field label="Alamat" htmlFor="player_address">
              <Input id="player_address" name="address" defaultValue={editingPlayer?.address} />
            </Field>
            <Field label="Foto pemain" htmlFor="player_photo">
              <Input id="player_photo" name="photo" type="file" accept="image/*" />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={Boolean(busyPlayerId)}>
                {busyPlayerId
                  ? "Menyimpan..."
                  : editingPlayer
                    ? "Simpan perubahan"
                    : "Tambah pemain"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>


      <section className="flex flex-col gap-3 border-t py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {relations.length} tautan orang tua-pemain dikelola di modul Orang Tua.
        </p>
        <Button type="button" variant="outline" onClick={onOpenParents}>
          Buka modul Orang Tua
        </Button>
      </section>
      {notice ? (
        <p className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">{notice}</p>
      ) : null}
    </div>
  );
}

type TrainingSession = {
  id: string;
  age_group_id: string;
  training_group_id: string | null;
  session_date: string;
  start_time: string;
  end_time: string;
  location: string;
  topic: string;
};

function trainingError(error: unknown, fallback: string) {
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

export function TrainingModule({ admin }: { admin: boolean }) {
  const [groups, setGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [trainingGroups, setTrainingGroups] = useState<
    Array<{ id: string; age_group_id: string; name: string }>
  >([]);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [editingSession, setEditingSession] = useState<TrainingSession | null>(null);
  const [groupFilter, setGroupFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState<"all" | "upcoming" | "past">("all");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingSessionId, setDeletingSessionId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [
        groupResult,
        trainingGroupResult,
        sessionResult,
        coachGroupResult,
        coachTrainingGroupResult,
      ] = await Promise.all([
        supabase.from("age_groups").select("id,name").order("sort_order"),
        supabase.from("training_groups").select("id,age_group_id,name").order("name"),
        supabase
          .from("training_sessions")
          .select(
            "id,age_group_id,training_group_id,session_date,start_time,end_time,location,topic",
          )
          .order("session_date", { ascending: true })
          .order("start_time", { ascending: true }),
        supabase.from("coach_groups").select("age_group_id"),
        supabase.from("coach_training_groups").select("training_group_id"),
      ]);
      const error =
        groupResult.error ??
        trainingGroupResult.error ??
        sessionResult.error ??
        coachGroupResult.error ??
        coachTrainingGroupResult.error;
      if (error) throw error;

      const availableGroups = groupResult.data ?? [];
      const assignedAgeGroupIds = new Set(
        (coachGroupResult.data ?? []).map((assignment) => assignment.age_group_id),
      );
      const trainingGroupRows = trainingGroupResult.data ?? [];
      const assignedTrainingGroupIds = new Set(
        (coachTrainingGroupResult.data ?? []).map((assignment) => assignment.training_group_id),
      );
      for (const trainingGroup of trainingGroupRows) {
        if (assignedTrainingGroupIds.has(trainingGroup.id)) {
          assignedAgeGroupIds.add(trainingGroup.age_group_id);
        }
      }
      setGroups(
        admin
          ? availableGroups
          : availableGroups.filter((group) => assignedAgeGroupIds.has(group.id)),
      );
      setTrainingGroups(
        admin
          ? trainingGroupRows
          : trainingGroupRows.filter((group) => assignedTrainingGroupIds.has(group.id)),
      );
      setSessions(sessionResult.data ?? []);
    } catch (error) {
      setLoadError(trainingError(error, "Jadwal latihan gagal dimuat."));
    } finally {
      setLoading(false);
    }
  }, [admin]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const startTime = String(data.get("start_time") ?? "");
    const endTime = String(data.get("end_time") ?? "");
    if (!isValidTrainingTimeRange(startTime, endTime)) {
      setNotice("Waktu selesai harus setelah waktu mulai.");
      return;
    }

    const trainingGroupId = String(data.get("training_group_id") || "") || null;
    const trainingGroup = trainingGroups.find((group) => group.id === trainingGroupId);
    const values = {
      age_group_id: trainingGroup?.age_group_id ?? String(data.get("age_group_id") ?? ""),
      training_group_id: trainingGroupId,
      session_date: String(data.get("session_date") ?? ""),
      start_time: startTime,
      end_time: endTime,
      location: String(data.get("location") ?? "").trim(),
      topic: String(data.get("topic") ?? "").trim(),
    };
    setSaving(true);
    setNotice("");
    try {
      if (editingSession) {
        const result = await supabase
          .from("training_sessions")
          .update(values)
          .eq("id", editingSession.id);
        if (result.error) throw result.error;
      } else {
        const result = await supabase.from("training_sessions").insert(values);
        if (result.error) throw result.error;
      }
      setNotice(editingSession ? "Jadwal latihan diperbarui." : "Jadwal latihan tersimpan.");
      form.reset();
      setEditingSession(null);
      await load();
    } catch (error) {
      setNotice(trainingError(error, "Jadwal latihan gagal disimpan."));
    } finally {
      setSaving(false);
    }
  }

  async function remove(session: TrainingSession) {
    if (
      !window.confirm(
        "Hapus jadwal ini? Jadwal yang sudah memiliki absensi tidak dapat dihapus.",
      )
    ) {
      return;
    }
    setDeletingSessionId(session.id);
    setNotice("");
    try {
      const attendance = await supabase
        .from("attendance")
        .select("id", { count: "exact", head: true })
        .eq("session_id", session.id);
      if (attendance.error) throw attendance.error;
      if ((attendance.count ?? 0) > 0) {
        setNotice("Jadwal ini sudah memiliki absensi. Riwayat absensi harus dipertahankan.");
        return;
      }

      const result = await supabase.from("training_sessions").delete().eq("id", session.id);
      if (result.error) throw result.error;
      setSessions((current) => current.filter((item) => item.id !== session.id));
      if (editingSession?.id === session.id) setEditingSession(null);
      setNotice("Jadwal latihan berhasil dihapus.");
    } catch (error) {
      setNotice(trainingError(error, "Jadwal latihan gagal dihapus."));
    } finally {
      setDeletingSessionId("");
    }
  }

  function edit(session: TrainingSession) {
    setEditingSession(session);
    setNotice("");
  }

  function cancelEdit() {
    setEditingSession(null);
    setNotice("");
  }

  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const currentTime = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const groupNames = new Map(groups.map((group) => [group.id, group.name]));
  const trainingGroupNames = new Map(trainingGroups.map((group) => [group.id, group.name]));
  const isUpcoming = (session: TrainingSession) =>
    session.session_date > today ||
    (session.session_date === today && jam(session.start_time) >= currentTime);
  const searchTerm = search.trim().toLocaleLowerCase("id-ID");
  const matchingSessions = sessions.filter((session) => {
    const upcoming = isUpcoming(session);
    const trainingGroupName = session.training_group_id
      ? (trainingGroupNames.get(session.training_group_id) ?? "")
      : "";
    const groupName = `${groupNames.get(session.age_group_id) ?? "Kelompok"} ${trainingGroupName}`;
    const matchesSearch = `${groupName} ${session.location} ${session.topic}`
      .toLocaleLowerCase("id-ID")
      .includes(searchTerm);
    return (
      (groupFilter === "all" || session.age_group_id === groupFilter) &&
      (periodFilter === "all" || (periodFilter === "upcoming" ? upcoming : !upcoming)) &&
      matchesSearch
    );
  });
  const upcomingSessions = matchingSessions
    .filter(isUpcoming)
    .sort((first, second) =>
      `${first.session_date}${first.start_time}`.localeCompare(
        `${second.session_date}${second.start_time}`,
      ),
    );
  const pastSessions = matchingSessions
    .filter((session) => !isUpcoming(session))
    .sort((first, second) =>
      `${second.session_date}${second.start_time}`.localeCompare(
        `${first.session_date}${first.start_time}`,
      ),
    );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarDays className="size-5 text-primary" />
          Jadwal latihan
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <form
          key={editingSession?.id ?? "new"}
          onSubmit={save}
          className="grid gap-3 border-b pb-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div className="sm:col-span-2 lg:col-span-3">
            <h3 className="font-display text-lg font-bold uppercase">
              {editingSession ? "Ubah jadwal" : "Tambah jadwal"}
            </h3>
          </div>
          <Field label="Kelompok umur" htmlFor="session_group">
            <select
              id="session_group"
              name="age_group_id"
              defaultValue={editingSession?.age_group_id ?? ""}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              required
            >
              <option value="">Pilih kelompok</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Kelompok latihan" htmlFor="session_training_group">
            <select
              id="session_training_group"
              name="training_group_id"
              defaultValue={editingSession?.training_group_id ?? ""}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Seluruh kategori umur</option>
              {trainingGroups.map((trainingGroup) => (
                <option key={trainingGroup.id} value={trainingGroup.id}>
                  {groupNames.get(trainingGroup.age_group_id) ?? "Kategori"} · {trainingGroup.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tanggal" htmlFor="session_date">
            <Input
              id="session_date"
              name="session_date"
              type="date"
              defaultValue={editingSession?.session_date}
              required
            />
          </Field>
          <Field label="Mulai" htmlFor="start_time">
            <Input
              id="start_time"
              name="start_time"
              type="time"
              defaultValue={editingSession ? jam(editingSession.start_time) : "16:00"}
              required
            />
          </Field>
          <Field label="Selesai" htmlFor="end_time">
            <Input
              id="end_time"
              name="end_time"
              type="time"
              defaultValue={editingSession ? jam(editingSession.end_time) : "17:30"}
              required
            />
          </Field>
          <Field label="Lokasi" htmlFor="location">
            <Input
              id="location"
              name="location"
              defaultValue={editingSession?.location ?? ""}
              required
            />
          </Field>
          <Field label="Materi" htmlFor="topic">
            <Input id="topic" name="topic" defaultValue={editingSession?.topic ?? ""} />
          </Field>
          <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3">
            <Button type="submit" disabled={saving || loading || groups.length === 0}>
              {saving ? "Menyimpan..." : editingSession ? "Simpan perubahan" : "Tambah jadwal"}
            </Button>
            {editingSession ? (
              <Button type="button" variant="outline" onClick={cancelEdit} disabled={saving}>
                Batal
              </Button>
            ) : null}
            {groups.length === 0 && !loading ? (
              <p className="self-center text-sm text-muted-foreground">
                Tidak ada kelompok yang dapat dikelola.
              </p>
            ) : null}
          </div>
        </form>

        {notice ? (
          <p role="status" className="rounded-md bg-primary/5 p-3 text-sm">
            {notice}
          </p>
        ) : null}
        {loadError ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 text-sm text-destructive">
            <p>{loadError}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
              Coba lagi
            </Button>
          </div>
        ) : null}

        <section aria-labelledby="training-session-list-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 id="training-session-list-title" className="font-display text-lg font-bold uppercase">
                Daftar jadwal
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {upcomingSessions.length} mendatang · {pastSessions.length} riwayat
              </p>
            </div>
            <div className="grid w-full gap-2 sm:grid-cols-[minmax(12rem,1fr)_12rem_12rem] lg:w-auto">
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari lokasi atau materi"
                aria-label="Cari jadwal latihan"
              />
              <select
                aria-label="Filter kelompok umur"
                value={groupFilter}
                onChange={(event) => setGroupFilter(event.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="all">Semua kelompok</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter periode jadwal"
                value={periodFilter}
                onChange={(event) =>
                  setPeriodFilter(event.target.value as "all" | "upcoming" | "past")
                }
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="all">Semua periode</option>
                <option value="upcoming">Mendatang</option>
                <option value="past">Riwayat</option>
              </select>
            </div>
          </div>

          {loading && sessions.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">Memuat jadwal latihan...</p>
          ) : matchingSessions.length ? (
            <div className="mt-4 space-y-5">
              {[
                { title: "Jadwal mendatang", records: upcomingSessions, upcoming: true },
                { title: "Riwayat latihan", records: pastSessions, upcoming: false },
              ].map(({ title, records, upcoming }) =>
                records.length ? (
                  <section key={title} aria-label={title}>
                    <h4 className="mb-2 text-sm font-semibold">{title}</h4>
                    <div className="grid gap-2">
                      {records.map((session) => (
                        <article
                          key={session.id}
                          className="flex flex-col justify-between gap-3 rounded-md border p-4 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold">
                              {tanggal(session.session_date, "EEEE, d MMM yyyy")} · {jam(session.start_time)}-
                              {jam(session.end_time)}
                            </p>
                            <p className="mt-1 truncate text-sm text-muted-foreground">
                              {groupNames.get(session.age_group_id) ?? "Kelompok"}
                              {session.training_group_id
                                ? ` · ${trainingGroupNames.get(session.training_group_id) ?? "Kelompok latihan"}`
                                : ""}
                              {` · ${session.location}`}
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                              {session.topic || "Materi belum ditentukan"}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <span
                              className={`mr-1 rounded-sm px-2 py-1 text-xs font-semibold ${
                                upcoming ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {upcoming ? "Mendatang" : "Riwayat"}
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={saving || Boolean(deletingSessionId)}
                              onClick={() => edit(session)}
                            >
                              <Pencil /> Ubah
                            </Button>
                            {admin ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                disabled={saving || Boolean(deletingSessionId)}
                                onClick={() => void remove(session)}
                              >
                                <Trash2 />
                                {deletingSessionId === session.id ? "Menghapus..." : "Hapus"}
                              </Button>
                            ) : null}
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                ) : null,
              )}
            </div>
          ) : !loading && !loadError ? (
            <p className="mt-4 rounded-md border border-dashed p-6 text-sm text-muted-foreground">
              {sessions.length
                ? "Tidak ada jadwal yang sesuai dengan filter."
                : "Belum ada jadwal latihan."}
            </p>
          ) : null}
        </section>
      </CardContent>
    </Card>
  );
}

export function AttendanceModule({ admin }: { admin: boolean }) {
  const [sessions, setSessions] = useState<
    Array<{
      id: string;
      session_date: string;
      start_time: string;
      end_time: string;
      age_group_id: string;
      training_group_id: string | null;
    }>
  >([]);
  const [groups, setGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [trainingGroups, setTrainingGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [players, setPlayers] = useState<
    Array<{
      id: string;
      full_name: string;
      age_group_id: string | null;
      training_group_id: string | null;
    }>
  >([]);
  const [attendanceRows, setAttendanceRows] = useState<
    Array<{
      id: string;
      player_id: string;
      status: string;
      recorded_at: string | null;
    }>
  >([]);
  const [sessionId, setSessionId] = useState("");
  const [notice, setNotice] = useState("");
  const [loadError, setLoadError] = useState("");
  const [attendanceLoadError, setAttendanceLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadRetry, setLoadRetry] = useState(0);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [savingPlayerId, setSavingPlayerId] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const scanLockRef = useRef(false);
  const lastScannedValueRef = useRef("");
  const [attendanceReload, setAttendanceReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      const [sessionResult, groupResult, trainingGroupResult] = await Promise.all([
        supabase
          .from("training_sessions")
          .select("id,session_date,start_time,end_time,age_group_id,training_group_id")
          .order("session_date", { ascending: false }),
        supabase.from("age_groups").select("id,name").order("sort_order"),
        supabase.from("training_groups").select("id,name").order("name"),
      ]);
      const error = sessionResult.error ?? groupResult.error ?? trainingGroupResult.error;
      if (cancelled) return;
      if (error) {
        setLoadError(messageError(error, "Data absensi gagal dimuat"));
        setLoading(false);
        return;
      }
      setLoadError("");
      setSessions(sessionResult.data ?? []);
      setGroups(groupResult.data ?? []);
      setTrainingGroups(trainingGroupResult.data ?? []);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [loadRetry]);

  useEffect(() => {
    if (!sessionId) {
      setPlayers([]);
      setAttendanceRows([]);
      setAttendanceLoadError("");
      setAttendanceLoading(false);
      setScannerOpen(false);
      return;
    }
    let cancelled = false;
    setAttendanceLoading(true);
    setAttendanceLoadError("");
    setScannerOpen(false);
    void (async () => {
      try {
        const selectedSession = sessions.find((session) => session.id === sessionId);
        if (!selectedSession) return;
        let playerQuery = supabase
          .from("players")
          .select("id,full_name,age_group_id,training_group_id")
          .eq("status", "aktif")
          .eq("age_group_id", selectedSession.age_group_id)
          .order("full_name");
        if (selectedSession.training_group_id) {
          playerQuery = playerQuery.eq("training_group_id", selectedSession.training_group_id);
        }
        const [playerResult, attendanceResult] = await Promise.all([
          playerQuery,
          supabase
            .from("attendance")
            .select("id,player_id,status,recorded_at")
            .eq("session_id", sessionId),
        ]);
        const error = playerResult.error ?? attendanceResult.error;
        if (error) throw error;
        if (cancelled) return;
        setPlayers(playerResult.data ?? []);
        setAttendanceRows(attendanceResult.data ?? []);
      } catch (error) {
        if (!cancelled) {
          setAttendanceLoadError(messageError(error, "Roster atau rekap absensi gagal dimuat"));
        }
      } finally {
        if (!cancelled) setAttendanceLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attendanceReload, sessionId, sessions]);

  const selected = sessions.find((session) => session.id === sessionId);
  const visiblePlayers = selected
    ? players.filter(
        (player) =>
          player.age_group_id === selected.age_group_id &&
          (!selected.training_group_id || player.training_group_id === selected.training_group_id),
      )
    : [];
  const attendanceByPlayer = new Map(attendanceRows.map((row) => [row.player_id, row]));
  const summary = attendanceSummary(
    visiblePlayers.map((player) => attendanceByPlayer.get(player.id)?.status ?? "belum_scan"),
  );
  const notScannedCount = visiblePlayers.filter(
    (player) => !attendanceByPlayer.has(player.id),
  ).length;

  const recordQrAttendance = useCallback(
    async (value: string) => {
      const playerId = attendanceQrPlayerId(value);
      if (!playerId) {
        setNotice("QR tidak dikenali. Gunakan QR pemain dari akun orang tua.");
        return;
      }
      const player = players.find((item) => item.id === playerId);
      if (
        !player ||
        !selected ||
        player.age_group_id !== selected.age_group_id ||
        (selected.training_group_id && player.training_group_id !== selected.training_group_id)
      ) {
        setNotice("QR ini bukan pemain aktif pada sesi yang dipilih.");
        return;
      }
      const existing = attendanceRows.find((row) => row.player_id === playerId);
      if (existing) {
        setNotice(`${player.full_name} sudah tercatat: ${existing.status}.`);
        return;
      }

      setSavingPlayerId(playerId);
      setNotice("");
      try {
        const result = await supabase
          .from("attendance")
          .insert({ session_id: sessionId, player_id: playerId, status: "hadir" })
          .select("id,player_id,status,recorded_at")
          .single();
        if (result.error) {
          if (result.error.code === "23505") {
            setNotice(`${player.full_name} sudah tercatat untuk sesi ini.`);
            setAttendanceReload((value) => value + 1);
            return;
          }
          throw result.error;
        }
        setAttendanceRows((rows) => [...rows, result.data]);
        setNotice(`${player.full_name} berhasil dicatat hadir.`);
      } catch (error) {
        setNotice(messageError(error, "Absensi gagal disimpan"));
      } finally {
        setSavingPlayerId("");
      }
    },
    [attendanceRows, players, selected, sessionId],
  );

  const recordQrAttendanceRef = useRef(recordQrAttendance);
  useEffect(() => {
    recordQrAttendanceRef.current = recordQrAttendance;
  }, [recordQrAttendance]);

  useEffect(() => {
    if (!scannerOpen || admin || !videoRef.current) return;
    let active = true;
    let controls: { stop: () => void } | undefined;
    void import("@zxing/browser")
      .then(({ BrowserQRCodeReader }) => {
        if (!active || !videoRef.current) return;
        const reader = new BrowserQRCodeReader();
        return reader.decodeFromVideoDevice(undefined, videoRef.current, (result) => {
          if (!result || scanLockRef.current) return;
          const value = result.getText().trim();
          if (value === lastScannedValueRef.current) return;
          scanLockRef.current = true;
          lastScannedValueRef.current = value;
          void recordQrAttendanceRef.current(value).finally(() => {
            window.setTimeout(() => {
              scanLockRef.current = false;
            }, 800);
          });
        });
      })
      .then((nextControls) => {
        if (!nextControls) return;
        controls = nextControls;
        if (!active) controls.stop();
      })
      .catch((error: unknown) => {
        if (active) {
          setCameraError(messageError(error, "Kamera tidak dapat dibuka."));
          setScannerOpen(false);
        }
      });
    return () => {
      active = false;
      controls?.stop();
    };
  }, [admin, scannerOpen]);

  function startScanner() {
    scanLockRef.current = false;
    lastScannedValueRef.current = "";
    setCameraError("");
    setScannerOpen(true);
  }

  function stopScanner() {
    setScannerOpen(false);
    scanLockRef.current = false;
  }

  const attendanceStatusLabel: Record<string, string> = {
    hadir: "Hadir",
    izin: "Izin",
    sakit: "Sakit",
    alpa: "Alpa",
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {admin ? (
            <ClipboardCheck className="size-5 text-primary" />
          ) : (
            <QrCode className="size-5 text-primary" />
          )}
          {admin ? "Rekap kehadiran" : "Absensi QR"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loadError ? (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 text-sm text-destructive"
          >
            <p>{loadError}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLoadRetry((value) => value + 1)}
            >
              Coba lagi
            </Button>
          </div>
        ) : null}
        <Field label="Sesi latihan" htmlFor="attendance_session">
          <select
            id="attendance_session"
            value={sessionId}
            disabled={loading || Boolean(loadError)}
            onChange={(event) => setSessionId(event.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Pilih sesi</option>
            {sessions.map((session) => {
              const groupName =
                groups.find((group) => group.id === session.age_group_id)?.name ?? "Kelompok";
              const trainingGroupName = session.training_group_id
                ? trainingGroups.find((group) => group.id === session.training_group_id)?.name
                : null;
              const sessionLabel = [
                tanggal(session.session_date, "EEE, d MMM"),
                groupName,
                trainingGroupName,
                `${jam(session.start_time)}-${jam(session.end_time)}`,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <option key={session.id} value={session.id}>
                  {sessionLabel}
                </option>
              );
            })}
          </select>
        </Field>
        {!loading && !loadError && sessions.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Belum ada sesi latihan yang dapat diakses.
          </p>
        ) : null}
        {!loading && !loadError && sessions.length > 0 && !sessionId ? (
          <p className="mt-3 text-sm text-muted-foreground">
            {admin
              ? "Pilih sesi untuk melihat rekap kehadiran."
              : "Pilih sesi latihan untuk mulai memindai QR pemain."}
          </p>
        ) : null}
        <div className="mt-3 flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Muat ulang rekap sesi"
            title="Muat ulang rekap sesi"
            disabled={!sessionId || attendanceLoading}
            onClick={() => setAttendanceReload((value) => value + 1)}
          >
            <RefreshCw className="size-4" />
          </Button>
        </div>
        {loading ? <p className="mt-4 text-sm text-muted-foreground">Memuat sesi...</p> : null}
        {attendanceLoading ? (
          <p className="mt-4 text-sm text-muted-foreground">Memuat roster dan rekap sesi...</p>
        ) : null}
        {attendanceLoadError ? (
          <div
            role="alert"
            className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-destructive"
          >
            <p>{attendanceLoadError}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAttendanceReload((value) => value + 1)}
            >
              Coba lagi
            </Button>
          </div>
        ) : null}
        {!loading && !attendanceLoading && sessionId && !attendanceLoadError ? (
          visiblePlayers.length ? (
            <>
              <div className="mt-5 grid grid-cols-2 gap-3 border-y py-4 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Roster</p>
                  <p className="text-xl font-semibold tabular-nums">{summary.total}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Hadir</p>
                  <p className="text-xl font-semibold tabular-nums">{summary.hadir}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Belum scan</p>
                  <p className="text-xl font-semibold tabular-nums">{notScannedCount}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Persentase hadir</p>
                  <p className="text-xl font-semibold tabular-nums">{summary.persenHadir}%</p>
                </div>
              </div>
              {!admin ? (
                <section className="mt-5 space-y-3" aria-label="Pemindai QR kehadiran">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="flex items-center gap-2 font-semibold">
                        <QrCode className="size-4" />
                        Scan QR pemain
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        Arahkan QR ke tengah kamera. Kamera tetap aktif untuk scan berikutnya.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant={scannerOpen ? "outline" : "default"}
                      onClick={scannerOpen ? stopScanner : startScanner}
                      disabled={Boolean(attendanceLoadError)}
                    >
                      {scannerOpen ? <Square className="size-4" /> : <Camera className="size-4" />}
                      {scannerOpen ? "Hentikan scan" : "Mulai scan"}
                    </Button>
                  </div>
                  {scannerOpen ? (
                    <div className="aspect-video w-full max-w-xl overflow-hidden rounded-md bg-black">
                      <video ref={videoRef} className="size-full object-cover" />
                    </div>
                  ) : null}
                  {cameraError ? (
                    <p role="alert" className="text-sm text-destructive">
                      {cameraError}
                    </p>
                  ) : null}
                </section>
              ) : null}
              <div className="mt-5 divide-y">
                {visiblePlayers.map((player) => {
                  const record = attendanceByPlayer.get(player.id);
                  return (
                    <div
                      key={player.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="font-medium">{player.full_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {record?.recorded_at
                            ? `Dicatat ${new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(record.recorded_at))}`
                            : record
                              ? "Waktu scan lama tidak tersedia"
                              : "Belum ada scan kehadiran"}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-sm ${record?.status === "hadir" ? "text-emerald-700" : "text-muted-foreground"}`}
                      >
                        {record?.status === "hadir" ? <CheckCircle2 className="size-4" /> : null}
                        {record
                          ? (attendanceStatusLabel[record.status] ?? record.status)
                          : "Belum scan"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              Tidak ada pemain aktif pada sesi ini.
            </p>
          )
        ) : null}
        {savingPlayerId ? (
          <p className="mt-4 text-sm text-muted-foreground">Menyimpan scan...</p>
        ) : null}
        {notice ? (
          <p role="status" className="mt-4 rounded-md bg-primary/5 p-3 text-sm">
            {notice}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
