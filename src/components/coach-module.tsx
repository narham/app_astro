import { useCallback, useEffect, useState, type FormEvent } from "react";
import { DataTable, type DataTableColumn, type DataTableFilter } from "@/components/data-table";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { ACCOUNT_STATUS_LABEL } from "@/lib/format";

type AgeGroup = { id: string; name: string };
type TrainingGroup = { id: string; age_group_id: string; name: string; description: string };
type Coach = {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  status: string;
  ageGroupIds: string[];
  trainingGroupIds: string[];
  playerCount: number;
};
type Assignment = {
  id: string;
  coach_id: string;
  coach_name: string;
  kind: "age_group" | "training_group";
  age_group_id: string;
  age_group_name: string;
  target_name: string;
  training_group_id: string | null;
};

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function BadgeList({ values, empty = "Belum ditugaskan" }: { values: string[]; empty?: string }) {
  return values.length ? (
    <div className="flex min-w-36 flex-wrap gap-1">
      {values.map((value) => (
        <span key={value} className="rounded-sm bg-muted px-2 py-1 text-xs">
          {value}
        </span>
      ))}
    </div>
  ) : (
    <span className="text-sm text-muted-foreground">{empty}</span>
  );
}

export function CoachModule() {
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [ageGroups, setAgeGroups] = useState<AgeGroup[]>([]);
  const [trainingGroups, setTrainingGroups] = useState<TrainingGroup[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [assignmentCoach, setAssignmentCoach] = useState<Coach | null>(null);
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [selectedAgeGroupId, setSelectedAgeGroupId] = useState("");
  const [selectedTrainingGroupId, setSelectedTrainingGroupId] = useState("");
  const [assignmentAgeFilter, setAssignmentAgeFilter] = useState("all");
  const [assignmentKindFilter, setAssignmentKindFilter] = useState("all");
  const [assignmentGroupFilter, setAssignmentGroupFilter] = useState("all");
  const [editingGroup, setEditingGroup] = useState<TrainingGroup | null>(null);
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    const [
      profileResult,
      roleResult,
      ageGroupResult,
      trainingGroupResult,
      ageAssignmentResult,
      trainingAssignmentResult,
      playerResult,
    ] = await Promise.all([
      supabase.from("profiles").select("id,full_name,email,phone,status").order("full_name"),
      supabase.from("user_roles").select("user_id,role").eq("role", "pelatih"),
      supabase.from("age_groups").select("id,name").order("sort_order"),
      supabase.from("training_groups").select("id,age_group_id,name,description").order("name"),
      supabase.from("coach_groups").select("id,coach_id,age_group_id"),
      supabase.from("coach_training_groups").select("coach_id,training_group_id"),
      supabase.from("players").select("id,age_group_id,training_group_id").eq("status", "aktif"),
    ]);
    const error =
      profileResult.error ??
      roleResult.error ??
      ageGroupResult.error ??
      trainingGroupResult.error ??
      ageAssignmentResult.error ??
      trainingAssignmentResult.error ??
      playerResult.error;
    if (error) {
      setLoadError(errorMessage(error, "Data pelatih gagal dimuat."));
      setLoading(false);
      return;
    }

    const profileRows = profileResult.data ?? [];
    const coachIds = new Set((roleResult.data ?? []).map((role) => role.user_id));
    const ageRows = ageGroupResult.data ?? [];
    const trainingRows = trainingGroupResult.data ?? [];
    const ageAssignments = ageAssignmentResult.data ?? [];
    const trainingAssignments = trainingAssignmentResult.data ?? [];
    const players = playerResult.data ?? [];
    const trainingById = new Map(trainingRows.map((group) => [group.id, group]));
    const assignedAgeIds = (coachId: string) =>
      ageAssignments.filter((row) => row.coach_id === coachId).map((row) => row.age_group_id);
    const assignedTrainingIds = (coachId: string) =>
      trainingAssignments
        .filter((row) => row.coach_id === coachId)
        .map((row) => row.training_group_id);
    const coachRows: Coach[] = profileRows
      .filter((profile) => coachIds.has(profile.id))
      .map((profile) => {
        const ageGroupIds = assignedAgeIds(profile.id);
        const trainingGroupIds = assignedTrainingIds(profile.id);
        const assignedAgeSet = new Set(ageGroupIds);
        const assignedTrainingSet = new Set(trainingGroupIds);
        const playerIds = new Set(
          players
            .filter(
              (player) =>
                (player.age_group_id !== null && assignedAgeSet.has(player.age_group_id)) ||
                (player.training_group_id !== null &&
                  assignedTrainingSet.has(player.training_group_id)),
            )
            .map((player) => player.id),
        );
        return { ...profile, ageGroupIds, trainingGroupIds, playerCount: playerIds.size };
      });
    const coachById = new Map(coachRows.map((coach) => [coach.id, coach]));
    const ageNameById = new Map(ageRows.map((group) => [group.id, group.name]));
    const assignmentRows: Assignment[] = [
      ...ageAssignments.map((row) => ({
        id: row.id,
        coach_id: row.coach_id,
        coach_name:
          coachById.get(row.coach_id)?.full_name || coachById.get(row.coach_id)?.email || "Pelatih",
        kind: "age_group" as const,
        age_group_id: row.age_group_id,
        age_group_name: ageNameById.get(row.age_group_id) ?? "Kategori umur",
        target_name: ageNameById.get(row.age_group_id) ?? "Kategori umur",
        training_group_id: null,
      })),
      ...trainingAssignments.map((row) => {
        const group = trainingById.get(row.training_group_id);
        return {
          id: `${row.coach_id}-${row.training_group_id}`,
          coach_id: row.coach_id,
          coach_name:
            coachById.get(row.coach_id)?.full_name ||
            coachById.get(row.coach_id)?.email ||
            "Pelatih",
          kind: "training_group" as const,
          age_group_id: group?.age_group_id ?? "",
          age_group_name: ageNameById.get(group?.age_group_id ?? "") ?? "Kategori umur",
          target_name: group?.name ?? "Kelompok latihan",
          training_group_id: row.training_group_id,
        };
      }),
    ];
    setCoaches(coachRows);
    setAssignmentCoach((current) =>
      current ? (coachRows.find((coach) => coach.id === current.id) ?? current) : null,
    );
    setAgeGroups(ageRows);
    setTrainingGroups(trainingRows);
    setAssignments(assignmentRows);
    setNotice("");
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openAssignment(coach: Coach) {
    setAssignmentCoach(coach);
    setSelectedAgeGroupId("");
    setSelectedTrainingGroupId("");
    setAssignmentAgeFilter("all");
    setAssignmentOpen(true);
  }

  async function assignAgeGroup() {
    if (!assignmentCoach || !selectedAgeGroupId) return;
    if (assignmentCoach.ageGroupIds.includes(selectedAgeGroupId)) {
      setNotice("Pelatih sudah ditugaskan ke kategori umur tersebut.");
      return;
    }
    setBusy("assignment");
    const { error } = await supabase
      .from("coach_groups")
      .upsert(
        { coach_id: assignmentCoach.id, age_group_id: selectedAgeGroupId },
        { onConflict: "coach_id,age_group_id", ignoreDuplicates: true },
      );
    setNotice(
      error
        ? errorMessage(error, "Penugasan kategori umur gagal.")
        : "Kategori umur berhasil ditugaskan.",
    );
    if (!error) {
      setSelectedAgeGroupId("");
      await load();
    }
    setBusy("");
  }

  async function assignTrainingGroup() {
    if (!assignmentCoach || !selectedTrainingGroupId) return;
    if (assignmentCoach.trainingGroupIds.includes(selectedTrainingGroupId)) {
      setNotice("Pelatih sudah ditugaskan ke kelompok latihan tersebut.");
      return;
    }
    setBusy("assignment");
    const { error } = await supabase
      .from("coach_training_groups")
      .upsert(
        { coach_id: assignmentCoach.id, training_group_id: selectedTrainingGroupId },
        { onConflict: "coach_id,training_group_id", ignoreDuplicates: true },
      );
    setNotice(
      error
        ? errorMessage(error, "Penugasan kelompok latihan gagal.")
        : "Kelompok latihan berhasil ditugaskan.",
    );
    if (!error) {
      setSelectedTrainingGroupId("");
      await load();
    }
    setBusy("");
  }

  async function removeAssignment(assignment: Assignment) {
    setBusy(assignment.id);
    const result =
      assignment.kind === "age_group"
        ? await supabase.from("coach_groups").delete().eq("id", assignment.id)
        : await supabase
            .from("coach_training_groups")
            .delete()
            .eq("coach_id", assignment.coach_id)
            .eq("training_group_id", assignment.training_group_id ?? "");
    setNotice(
      result.error
        ? errorMessage(result.error, "Penugasan gagal dihapus.")
        : "Penugasan pelatih berhasil dihapus.",
    );
    if (!result.error) await load();
    setBusy("");
  }

  async function saveTrainingGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const values = {
      age_group_id: String(data.get("age_group_id") ?? ""),
      name: String(data.get("name") ?? "").trim(),
      description: String(data.get("description") ?? "").trim(),
    };
    setBusy("training-group");
    const result = editingGroup
      ? await supabase.from("training_groups").update(values).eq("id", editingGroup.id)
      : await supabase.from("training_groups").insert(values);
    setNotice(
      result.error
        ? errorMessage(result.error, "Kelompok latihan gagal disimpan.")
        : editingGroup
          ? "Kelompok latihan diperbarui."
          : "Kelompok latihan ditambahkan.",
    );
    if (!result.error) {
      setGroupDialogOpen(false);
      setEditingGroup(null);
      await load();
    }
    setBusy("");
  }

  async function deleteTrainingGroup(group: TrainingGroup) {
    setBusy(group.id);
    const { error } = await supabase.from("training_groups").delete().eq("id", group.id);
    setNotice(
      error
        ? "Kelompok latihan belum dapat dihapus. Pindahkan pemain, jadwal, dan penugasan yang masih menggunakannya terlebih dahulu."
        : `Kelompok latihan ${group.name} dihapus.`,
    );
    if (!error) await load();
    setBusy("");
  }

  const ageGroupNames = new Map(ageGroups.map((group) => [group.id, group.name]));
  const trainingGroupNames = new Map(trainingGroups.map((group) => [group.id, group.name]));
  const coachColumns: DataTableColumn<Coach>[] = [
    {
      id: "name",
      header: "Pelatih",
      cell: (coach) => (
        <div>
          <p className="font-medium">{coach.full_name || coach.email}</p>
          <p className="text-xs text-muted-foreground">{coach.email}</p>
        </div>
      ),
      sortValue: (coach) => coach.full_name || coach.email,
      className: "min-w-52",
    },
    {
      id: "phone",
      header: "Telepon",
      cell: (coach) => coach.phone || "-",
      sortValue: (coach) => coach.phone,
    },
    {
      id: "status",
      header: "Status akun",
      cell: (coach) => (
        <span className="rounded-sm bg-muted px-2 py-1 text-xs">
          {ACCOUNT_STATUS_LABEL[coach.status] ?? coach.status}
        </span>
      ),
      sortValue: (coach) => ACCOUNT_STATUS_LABEL[coach.status] ?? coach.status,
    },
    {
      id: "age_groups",
      header: "Kategori umur",
      cell: (coach) => (
        <BadgeList
          values={coach.ageGroupIds.map((id) => ageGroupNames.get(id) ?? "Kategori umur")}
        />
      ),
      sortValue: (coach) => coach.ageGroupIds.map((id) => ageGroupNames.get(id) ?? "").join(", "),
      className: "min-w-40 whitespace-normal",
    },
    {
      id: "training_groups",
      header: "Kelompok latihan",
      cell: (coach) => (
        <BadgeList
          values={coach.trainingGroupIds.map(
            (id) => trainingGroupNames.get(id) ?? "Kelompok latihan",
          )}
        />
      ),
      sortValue: (coach) =>
        coach.trainingGroupIds.map((id) => trainingGroupNames.get(id) ?? "").join(", "),
      className: "min-w-40 whitespace-normal",
    },
    {
      id: "players",
      header: "Pemain binaan",
      cell: (coach) => coach.playerCount,
      sortValue: (coach) => coach.playerCount,
    },
  ];
  const assignmentColumns: DataTableColumn<Assignment>[] = [
    {
      id: "coach",
      header: "Pelatih",
      cell: (assignment) => assignment.coach_name,
      sortValue: (assignment) => assignment.coach_name,
    },
    {
      id: "kind",
      header: "Jenis",
      cell: (assignment) =>
        assignment.kind === "age_group" ? "Kategori umur" : "Kelompok latihan",
      sortValue: (assignment) => assignment.kind,
    },
    {
      id: "age_group_name",
      header: "Kategori umur",
      cell: (assignment) => assignment.age_group_name,
      sortValue: (assignment) => assignment.age_group_name,
    },
    {
      id: "target",
      header: "Penugasan",
      cell: (assignment) => assignment.target_name,
      sortValue: (assignment) => assignment.target_name,
    },
  ];
  const groupColumns: DataTableColumn<TrainingGroup>[] = [
    {
      id: "age_group",
      header: "Kategori umur",
      cell: (group) => ageGroupNames.get(group.age_group_id) ?? "Kategori umur",
      sortValue: (group) => ageGroupNames.get(group.age_group_id) ?? "",
    },
    {
      id: "name",
      header: "Nama kelompok",
      cell: (group) => <span className="font-medium">{group.name}</span>,
      sortValue: (group) => group.name,
    },
    {
      id: "description",
      header: "Keterangan",
      cell: (group) => group.description || "-",
      sortValue: (group) => group.description,
      className: "max-w-80 whitespace-normal",
    },
  ];
  const assignmentFilters: DataTableFilter<Assignment>[] = [
    {
      id: "kind",
      label: "Jenis penugasan",
      value: assignmentKindFilter,
      onChange: setAssignmentKindFilter,
      options: [
        { value: "all", label: "Semua jenis" },
        { value: "age_group", label: "Kategori umur" },
        { value: "training_group", label: "Kelompok latihan" },
      ],
    },
    {
      id: "age_group_id",
      label: "Kategori umur",
      value: assignmentGroupFilter,
      onChange: setAssignmentGroupFilter,
      options: [
        { value: "all", label: "Semua kategori" },
        ...ageGroups.map((group) => ({ value: group.id, label: group.name })),
      ],
      getValue: (assignment) => assignment.age_group_id,
    },
  ];

  const activeCoachCount = coaches.filter((coach) => coach.status === "active").length;
  const unassignedCoachCount = coaches.filter(
    (coach) =>
      coach.status === "active" &&
      coach.ageGroupIds.length === 0 &&
      coach.trainingGroupIds.length === 0,
  ).length;
  const ageAssignmentCount = assignments.filter(
    (assignment) => assignment.kind === "age_group",
  ).length;
  const trainingAssignmentCount = assignments.filter(
    (assignment) => assignment.kind === "training_group",
  ).length;
  const filteredTrainingGroups = trainingGroups.filter(
    (group) => assignmentAgeFilter === "all" || group.age_group_id === assignmentAgeFilter,
  );

  return (
    <div className="grid gap-6">
      {notice ? (
        <p role="status" className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
          {notice}
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Pelatih aktif", activeCoachCount],
          ["Belum ditugaskan", unassignedCoachCount],
          ["Penugasan kategori umur", ageAssignmentCount],
          ["Penugasan kelompok latihan", trainingAssignmentCount],
        ].map(([label, count]) => (
          <Card key={label}>
            <CardContent className="p-4">
              <p className="text-2xl font-semibold tabular-nums">{count}</p>
              <p className="text-sm text-muted-foreground">{label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daftar pelatih</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            rows={coaches}
            loading={loading}
            loadError={loadError}
            onRetry={() => void load()}
            rowKey={(coach) => coach.id}
            columns={coachColumns}
            rowSearchText={(coach) =>
              `${coach.full_name} ${coach.email} ${coach.phone} ${coach.status} ${coach.ageGroupIds.map((id) => ageGroupNames.get(id)).join(" ")} ${coach.trainingGroupIds.map((id) => trainingGroupNames.get(id)).join(" ")}`
            }
            searchPlaceholder="Cari nama, email, telepon, atau kelompok"
            primaryActions={(coach) => [
              { label: "Tugaskan", onSelect: () => openAssignment(coach) },
            ]}
            mobileCard={(coach) => (
              <div className="space-y-3">
                <div>
                  <p className="font-medium">{coach.full_name || coach.email}</p>
                  <p className="break-all text-sm text-muted-foreground">{coach.email}</p>
                </div>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Telepon</dt>
                    <dd>{coach.phone || "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Status akun</dt>
                    <dd>{ACCOUNT_STATUS_LABEL[coach.status] ?? coach.status}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Pemain binaan</dt>
                    <dd>{coach.playerCount}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="mb-1 text-xs text-muted-foreground">Kategori umur</dt>
                    <dd>
                      <BadgeList
                        values={coach.ageGroupIds.map(
                          (id) => ageGroupNames.get(id) ?? "Kategori umur",
                        )}
                      />
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="mb-1 text-xs text-muted-foreground">Kelompok latihan</dt>
                    <dd>
                      <BadgeList
                        values={coach.trainingGroupIds.map(
                          (id) => trainingGroupNames.get(id) ?? "Kelompok latihan",
                        )}
                      />
                    </dd>
                  </div>
                </dl>
              </div>
            )}
            emptyTitle="Belum ada akun pelatih"
            emptyDescription="Akun dengan peran pelatih akan muncul di sini."
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Penugasan aktif</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            rows={assignments}
            loading={loading}
            loadError={loadError}
            onRetry={() => void load()}
            rowKey={(assignment) => assignment.id}
            columns={assignmentColumns}
            rowSearchText={(assignment) =>
              `${assignment.coach_name} ${assignment.kind} ${assignment.age_group_name} ${assignment.target_name}`
            }
            searchPlaceholder="Cari pelatih atau penugasan"
            filters={assignmentFilters}
            actions={(assignment) => [
              {
                label: "Hapus penugasan",
                destructive: true,
                disabled: busy === assignment.id,
                confirm: {
                  title: "Hapus penugasan pelatih?",
                  description: `${assignment.coach_name} tidak lagi ditugaskan ke ${assignment.target_name}.`,
                  confirmLabel: "Hapus penugasan",
                },
                onSelect: () => void removeAssignment(assignment),
              },
            ]}
            emptyTitle="Belum ada penugasan"
            emptyDescription="Penugasan pelatih akan muncul di sini."
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Kelompok latihan</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            rows={trainingGroups}
            loading={loading}
            loadError={loadError}
            onRetry={() => void load()}
            rowKey={(group) => group.id}
            columns={groupColumns}
            rowSearchText={(group) =>
              `${group.name} ${group.description} ${ageGroupNames.get(group.age_group_id) ?? ""}`
            }
            searchPlaceholder="Cari nama atau kategori umur"
            toolbar={
              <Button
                onClick={() => {
                  setEditingGroup(null);
                  setGroupDialogOpen(true);
                }}
              >
                Tambah kelompok
              </Button>
            }
            primaryActions={(group) => [
              {
                label: "Ubah",
                onSelect: () => {
                  setEditingGroup(group);
                  setGroupDialogOpen(true);
                },
              },
            ]}
            actions={(group) => [
              {
                label: "Hapus kelompok",
                destructive: true,
                disabled: busy === group.id,
                confirm: {
                  title: "Hapus kelompok latihan?",
                  description: `Kelompok ${group.name} akan dihapus. Pastikan belum digunakan oleh pemain, jadwal, atau penugasan.`,
                  confirmLabel: "Hapus kelompok",
                },
                onSelect: () => void deleteTrainingGroup(group),
              },
            ]}
            emptyTitle="Belum ada kelompok latihan"
            emptyDescription="Tambahkan kelompok latihan untuk mengatur penugasan dan pemain."
          />
        </CardContent>
      </Card>

      <Dialog open={assignmentOpen} onOpenChange={setAssignmentOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Tugaskan pelatih</DialogTitle>
          </DialogHeader>
          {assignmentCoach ? (
            <div className="space-y-5">
              <p className="text-sm text-muted-foreground">
                {assignmentCoach.full_name || assignmentCoach.email}
              </p>
              <section className="space-y-3 border-t pt-4">
                <h3 className="font-semibold">Kategori umur</h3>
                <Field label="Pilih kategori umur" htmlFor="coach-age-group">
                  <Select value={selectedAgeGroupId} onValueChange={setSelectedAgeGroupId}>
                    <SelectTrigger id="coach-age-group">
                      <SelectValue placeholder="Pilih kategori" />
                    </SelectTrigger>
                    <SelectContent>
                      {ageGroups.map((group) => (
                        <SelectItem
                          key={group.id}
                          value={group.id}
                          disabled={assignmentCoach.ageGroupIds.includes(group.id)}
                        >
                          {group.name}
                          {assignmentCoach.ageGroupIds.includes(group.id)
                            ? " · sudah ditugaskan"
                            : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Button
                  type="button"
                  disabled={!selectedAgeGroupId || busy === "assignment"}
                  onClick={() => void assignAgeGroup()}
                >
                  Simpan kategori umur
                </Button>
              </section>
              <section className="space-y-3 border-t pt-4">
                <h3 className="font-semibold">Kelompok latihan</h3>
                <Field label="Filter kategori umur" htmlFor="coach-training-age-filter">
                  <Select value={assignmentAgeFilter} onValueChange={setAssignmentAgeFilter}>
                    <SelectTrigger id="coach-training-age-filter">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua kategori</SelectItem>
                      {ageGroups.map((group) => (
                        <SelectItem key={group.id} value={group.id}>
                          {group.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Pilih kelompok latihan" htmlFor="coach-training-group">
                  <Select
                    value={selectedTrainingGroupId}
                    onValueChange={setSelectedTrainingGroupId}
                  >
                    <SelectTrigger id="coach-training-group">
                      <SelectValue placeholder="Pilih kelompok latihan" />
                    </SelectTrigger>
                    <SelectContent>
                      {filteredTrainingGroups.map((group) => (
                        <SelectItem
                          key={group.id}
                          value={group.id}
                          disabled={assignmentCoach.trainingGroupIds.includes(group.id)}
                        >
                          {ageGroupNames.get(group.age_group_id) ?? "Kategori"} · {group.name}
                          {assignmentCoach.trainingGroupIds.includes(group.id)
                            ? " · sudah ditugaskan"
                            : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Button
                  type="button"
                  disabled={!selectedTrainingGroupId || busy === "assignment"}
                  onClick={() => void assignTrainingGroup()}
                >
                  Simpan kelompok latihan
                </Button>
              </section>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={groupDialogOpen}
        onOpenChange={(open) => {
          setGroupDialogOpen(open);
          if (!open) setEditingGroup(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingGroup ? "Ubah kelompok latihan" : "Tambah kelompok latihan"}
            </DialogTitle>
          </DialogHeader>
          <form
            key={editingGroup?.id ?? "new-training-group"}
            onSubmit={saveTrainingGroup}
            className="grid gap-4"
          >
            <Field label="Kategori umur" htmlFor="training-group-age">
              <Select name="age_group_id" defaultValue={editingGroup?.age_group_id ?? ""} required>
                <SelectTrigger id="training-group-age">
                  <SelectValue placeholder="Pilih kategori umur" />
                </SelectTrigger>
                <SelectContent>
                  {ageGroups.map((group) => (
                    <SelectItem key={group.id} value={group.id}>
                      {group.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Nama kelompok" htmlFor="training-group-name">
              <Input
                id="training-group-name"
                name="name"
                defaultValue={editingGroup?.name ?? ""}
                required
              />
            </Field>
            <Field label="Keterangan" htmlFor="training-group-description">
              <Input
                id="training-group-description"
                name="description"
                defaultValue={editingGroup?.description ?? ""}
              />
            </Field>
            <Button type="submit" disabled={busy === "training-group" || ageGroups.length === 0}>
              {busy === "training-group"
                ? "Menyimpan..."
                : editingGroup
                  ? "Simpan perubahan"
                  : "Tambah kelompok"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
