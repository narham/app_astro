import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CalendarPlus, ListChecks, Plus, Trophy } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { tanggal } from "@/lib/format";
import { useAuth } from "@/hooks/use-auth";
import { signedUrl } from "@/lib/files";

type MatchRow = Tables<"matches">;
type MatchLineupRow = Tables<"match_lineups">;
type MatchCoachRow = Tables<"match_coaches">;
type MatchView = MatchRow & { age_group_name: string };
type PlayerDraft = {
  selected: boolean;
  role: "inti" | "cadangan";
  position: string;
  is_captain: boolean;
  goals: number;
  assists: number;
};
type CoachDraft = { selected: boolean; role: string };

const STATUS_LABEL: Record<string, string> = {
  dijadwalkan: "Dijadwalkan",
  selesai: "Selesai",
  batal: "Dibatalkan",
};
const TYPE_LABEL: Record<string, string> = { resmi: "Resmi", ujicoba: "Uji coba" };
const COACH_ROLES = [
  ["pelatih_kepala", "Pelatih kepala"],
  ["asisten", "Asisten"],
  ["pelatih_kiper", "Pelatih kiper"],
  ["ofisial", "Ofisial"],
] as const;

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function MatchModule() {
  const auth = useAuth();
  const [groups, setGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [matches, setMatches] = useState<MatchView[]>([]);
  const [typeFilter, setTypeFilter] = useState("all");
  const [groupFilter, setGroupFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [matchOpen, setMatchOpen] = useState(false);
  const [editing, setEditing] = useState<MatchRow | null>(null);
  const [scoreMatch, setScoreMatch] = useState<MatchView | null>(null);
  const [lineupMatch, setLineupMatch] = useState<MatchView | null>(null);
  const [players, setPlayers] = useState<
    Array<Pick<Tables<"players">, "id" | "full_name" | "jersey_number" | "photo_path">>
  >([]);
  const [playerPhotoUrls, setPlayerPhotoUrls] = useState<Record<string, string>>({});
  const [existingLineups, setExistingLineups] = useState<MatchLineupRow[]>([]);
  const [playerDraft, setPlayerDraft] = useState<Record<string, PlayerDraft>>({});
  const [coaches, setCoaches] = useState<Array<{ coach_id: string; full_name: string }>>([]);
  const [existingCoachIds, setExistingCoachIds] = useState<string[]>([]);
  const [coachDraft, setCoachDraft] = useState<Record<string, CoachDraft>>({});
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setNotice("");
    const [groupResult, matchResult] = await Promise.all([
      supabase.from("age_groups").select("id,name").order("sort_order"),
      supabase.from("matches").select("*").order("match_date").order("kickoff_time"),
    ]);
    if (groupResult.error || matchResult.error) {
      setNotice(errorMessage(groupResult.error ?? matchResult.error, "Pertandingan gagal dimuat."));
      return;
    }
    let visibleGroups = groupResult.data ?? [];
    if (!auth.isAdmin && auth.user?.id) {
      const { data: assignments, error } = await supabase
        .from("coach_groups")
        .select("age_group_id")
        .eq("coach_id", auth.user.id);
      if (error) {
        setNotice(errorMessage(error, "Kelompok pelatih gagal dimuat."));
        return;
      }
      const groupIds = new Set((assignments ?? []).map((assignment) => assignment.age_group_id));
      visibleGroups = visibleGroups.filter((group) => groupIds.has(group.id));
    }
    const groupNames = new Map(visibleGroups.map((group) => [group.id, group.name]));
    setGroups(visibleGroups);
    setMatches(
      (matchResult.data ?? []).map((match) => ({
        ...match,
        age_group_name: groupNames.get(match.age_group_id) ?? "Kelompok umur",
      })),
    );
  }, [auth.isAdmin, auth.user?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveMatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const values = {
      type: String(data.get("type")) as "resmi" | "ujicoba",
      competition: String(data.get("competition") ?? ""),
      opponent: String(data.get("opponent") ?? "").trim(),
      age_group_id: String(data.get("age_group_id") ?? ""),
      match_date: String(data.get("match_date") ?? ""),
      kickoff_time: String(data.get("kickoff_time") ?? ""),
      venue: String(data.get("venue") ?? "").trim(),
      home_away: String(data.get("home_away")) as "kandang" | "tandang",
      note: String(data.get("note") ?? "").trim(),
      updated_at: new Date().toISOString(),
    };
    setBusy(editing?.id ?? "new");
    setNotice("");
    const result = editing
      ? await supabase.from("matches").update(values).eq("id", editing.id)
      : await supabase
          .from("matches")
          .insert({ ...values, created_by: auth.user?.id ?? null, status: "dijadwalkan" });
    if (result.error) {
      setNotice(errorMessage(result.error, "Pertandingan gagal disimpan."));
    } else {
      setMatchOpen(false);
      setEditing(null);
      await load();
    }
    setBusy("");
  }

  async function saveScore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!scoreMatch) return;
    const data = new FormData(event.currentTarget);
    setBusy(scoreMatch.id);
    const { error } = await supabase
      .from("matches")
      .update({
        our_score: Number(data.get("our_score")),
        opponent_score: Number(data.get("opponent_score")),
        status: "selesai",
        updated_at: new Date().toISOString(),
      })
      .eq("id", scoreMatch.id);
    if (error) setNotice(errorMessage(error, "Hasil pertandingan gagal disimpan."));
    else {
      setScoreMatch(null);
      await load();
    }
    setBusy("");
  }

  async function setMatchPublished(match: MatchView) {
    setBusy(match.id);
    const { error } = await supabase
      .from("matches")
      .update({ published: !match.published, updated_at: new Date().toISOString() })
      .eq("id", match.id);
    setNotice(
      error
        ? errorMessage(error, "Status publikasi gagal diperbarui.")
        : match.published
          ? "Pertandingan disembunyikan dari web."
          : "Pertandingan ditampilkan di web.",
    );
    if (!error) await load();
    setBusy("");
  }

  async function cancelMatch(match: MatchView) {
    setBusy(match.id);
    const { error } = await supabase
      .from("matches")
      .update({ status: "batal", published: false, updated_at: new Date().toISOString() })
      .eq("id", match.id);
    setNotice(
      error ? errorMessage(error, "Pertandingan gagal dibatalkan.") : "Pertandingan dibatalkan.",
    );
    if (!error) await load();
    setBusy("");
  }

  async function deleteMatch(match: MatchView) {
    setBusy(match.id);
    const { error } = await supabase.from("matches").delete().eq("id", match.id);
    setNotice(error ? errorMessage(error, "Pertandingan gagal dihapus.") : "Pertandingan dihapus.");
    if (!error) await load();
    setBusy("");
  }

  async function openLineup(match: MatchView) {
    setLineupMatch(match);
    setBusy(`lineup-${match.id}`);
    const [playerResult, lineupResult, coachResult, coachAssignments] = await Promise.all([
      supabase
        .from("players")
        .select("id,full_name,jersey_number,photo_path")
        .eq("age_group_id", match.age_group_id)
        .eq("status", "aktif")
        .order("full_name"),
      supabase.from("match_lineups").select("*").eq("match_id", match.id),
      supabase.rpc("group_coaches", { _age_group_id: match.age_group_id }),
      supabase.from("match_coaches").select("*").eq("match_id", match.id),
    ]);
    const error =
      playerResult.error ?? lineupResult.error ?? coachResult.error ?? coachAssignments.error;
    if (error) {
      setNotice(errorMessage(error, "Susunan tim gagal dimuat."));
      setBusy("");
      return;
    }
    const availablePlayers = playerResult.data ?? [];
    const lineups = lineupResult.data ?? [];
    const coachRows = coachAssignments.data ?? [];
    const photoEntries = await Promise.all(
      availablePlayers.map(async (player) => {
        const url = player.photo_path ? await signedUrl(player.photo_path) : null;
        return url ? ([player.id, url] as const) : null;
      }),
    );
    setPlayers(availablePlayers);
    setExistingLineups(lineups);
    setPlayerPhotoUrls(Object.fromEntries(photoEntries.filter((entry) => entry !== null)));
    setPlayerDraft(
      Object.fromEntries(
        availablePlayers.map((player) => {
          const current = lineups.find((lineup) => lineup.player_id === player.id);
          return [
            player.id,
            {
              selected: Boolean(current),
              role: current?.role === "inti" ? "inti" : "cadangan",
              position: current?.position ?? "",
              is_captain: current?.is_captain ?? false,
              goals: current?.goals ?? 0,
              assists: current?.assists ?? 0,
            } satisfies PlayerDraft,
          ];
        }),
      ),
    );
    setCoaches(coachResult.data ?? []);
    setExistingCoachIds(coachRows.map((coach) => coach.coach_id));
    setCoachDraft(
      Object.fromEntries(
        (coachResult.data ?? []).map((coach) => {
          const current = coachRows.find((row) => row.coach_id === coach.coach_id);
          return [coach.coach_id, { selected: Boolean(current), role: current?.role ?? "asisten" }];
        }),
      ),
    );
    setBusy("");
  }

  function updatePlayerDraft(playerId: string, updates: Partial<PlayerDraft>) {
    setPlayerDraft((current) => {
      const previous = current[playerId];
      if (!previous) return current;
      const next: Record<string, PlayerDraft> = {
        ...current,
        [playerId]: { ...previous, ...updates },
      };
      if (updates.is_captain) {
        for (const id of Object.keys(next)) {
          const draft = next[id];
          if (id !== playerId && draft) next[id] = { ...draft, is_captain: false };
        }
      }
      return next;
    });
  }

  function updateCoachDraft(coachId: string, updates: Partial<CoachDraft>) {
    setCoachDraft((current) => {
      const previous = current[coachId];
      return previous ? { ...current, [coachId]: { ...previous, ...updates } } : current;
    });
  }

  async function saveLineup() {
    if (!lineupMatch) return;
    setBusy(`lineup-${lineupMatch.id}`);
    setNotice("");
    const selectedLineups = Object.entries(playerDraft)
      .filter(([, draft]) => draft.selected)
      .map(([playerId, draft]) => ({
        match_id: lineupMatch.id,
        player_id: playerId,
        role: draft.role,
        position: draft.position,
        is_captain: draft.is_captain,
        goals: draft.goals,
        assists: draft.assists,
      }));
    const retainedPlayerIds = new Set(selectedLineups.map((lineup) => lineup.player_id));
    for (const row of existingLineups) {
      if (!retainedPlayerIds.has(row.player_id)) {
        const { error } = await supabase.from("match_lineups").delete().eq("id", row.id);
        if (error) {
          setNotice(errorMessage(error, "Pemain gagal dikeluarkan dari susunan."));
          setBusy("");
          return;
        }
      }
    }
    if (selectedLineups.length) {
      const { error } = await supabase
        .from("match_lineups")
        .upsert(selectedLineups, { onConflict: "match_id,player_id" });
      if (error) {
        setNotice(errorMessage(error, "Susunan pemain gagal disimpan."));
        setBusy("");
        return;
      }
    }
    const selectedCoaches = Object.entries(coachDraft)
      .filter(([, draft]) => draft.selected)
      .map(([coachId, draft]) => ({
        match_id: lineupMatch.id,
        coach_id: coachId,
        role: draft.role,
      }));
    const retainedCoachIds = new Set(selectedCoaches.map((coach) => coach.coach_id));
    for (const coachId of existingCoachIds) {
      if (!retainedCoachIds.has(coachId)) {
        const { error } = await supabase
          .from("match_coaches")
          .delete()
          .eq("match_id", lineupMatch.id)
          .eq("coach_id", coachId);
        if (error) {
          setNotice(errorMessage(error, "Pelatih gagal dikeluarkan dari susunan."));
          setBusy("");
          return;
        }
      }
    }
    if (selectedCoaches.length) {
      const { error } = await supabase
        .from("match_coaches")
        .upsert(selectedCoaches, { onConflict: "match_id,coach_id" });
      if (error) {
        setNotice(errorMessage(error, "Penugasan pelatih gagal disimpan."));
        setBusy("");
        return;
      }
    }
    setNotice("Susunan pemain dan pelatih tersimpan.");
    setLineupMatch(null);
    await load();
    setBusy("");
  }

  const columns: DataTableColumn<MatchView>[] = [
    {
      id: "match_date",
      header: "Tanggal & jam",
      cell: (match) => (
        <>
          <p className="font-medium">{tanggal(match.match_date, "d MMM yyyy")}</p>
          <p className="text-xs text-muted-foreground">{match.kickoff_time.slice(0, 5)}</p>
        </>
      ),
      sortValue: (match) => `${match.match_date}T${match.kickoff_time}`,
    },
    {
      id: "type",
      header: "Jenis",
      cell: (match) => TYPE_LABEL[match.type] ?? match.type,
      sortValue: (match) => match.type,
    },
    {
      id: "competition",
      header: "Kompetisi",
      cell: (match) => match.competition || "-",
      sortValue: (match) => match.competition,
    },
    {
      id: "opponent",
      header: "Lawan",
      cell: (match) => <span className="font-medium">{match.opponent}</span>,
      sortValue: (match) => match.opponent,
    },
    {
      id: "age_group_name",
      header: "Kelompok umur",
      cell: (match) => match.age_group_name,
      sortValue: (match) => match.age_group_name,
    },
    {
      id: "venue",
      header: "Tempat",
      cell: (match) => (
        <>
          <p>{match.venue || "-"}</p>
          <p className="text-xs text-muted-foreground">
            {match.home_away === "kandang" ? "Kandang" : "Tandang"}
          </p>
        </>
      ),
      sortValue: (match) => match.venue,
    },
    {
      id: "score",
      header: "Hasil",
      cell: (match) =>
        match.status === "selesai" ? `${match.our_score ?? 0} - ${match.opponent_score ?? 0}` : "-",
      sortValue: (match) => match.our_score,
    },
    {
      id: "status",
      header: "Status",
      cell: (match) => STATUS_LABEL[match.status] ?? match.status,
      sortValue: (match) => match.status,
    },
    {
      id: "published",
      header: "Web",
      cell: (match) => (match.published ? "Tampil" : "Tersembunyi"),
      sortValue: (match) => (match.published ? "Tampil" : "Tersembunyi"),
    },
  ];

  return (
    <div className="space-y-4">
      {notice ? <p className="rounded-md border bg-muted p-3 text-sm">{notice}</p> : null}
      <DataTable
        rows={matches}
        rowKey={(match) => match.id}
        columns={columns}
        rowSearchText={(match) =>
          `${match.type} ${match.competition} ${match.opponent} ${match.age_group_name} ${match.venue} ${match.status}`
        }
        searchPlaceholder="Cari lawan, kompetisi, atau kelompok umur"
        filters={[
          {
            id: "type",
            label: "Jenis",
            value: typeFilter,
            onChange: setTypeFilter,
            options: [
              { value: "all", label: "Semua jenis" },
              { value: "resmi", label: "Resmi" },
              { value: "ujicoba", label: "Uji coba" },
            ],
          },
          {
            id: "age_group_id",
            label: "Kelompok umur",
            value: groupFilter,
            onChange: setGroupFilter,
            options: [
              { value: "all", label: "Semua kelompok" },
              ...groups.map((group) => ({ value: group.id, label: group.name })),
            ],
          },
          {
            id: "status",
            label: "Status",
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: "all", label: "Semua status" },
              { value: "dijadwalkan", label: "Dijadwalkan" },
              { value: "selesai", label: "Selesai" },
              { value: "batal", label: "Dibatalkan" },
            ],
          },
        ]}
        toolbar={
          <Button
            onClick={() => {
              setEditing(null);
              setMatchOpen(true);
            }}
          >
            <Plus className="size-4" />
            Tambah pertandingan
          </Button>
        }
        mobileCard={(match) => (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">
                  {TYPE_LABEL[match.type]}
                  {match.competition ? ` · ${match.competition}` : ""}
                </p>
                <p className="font-semibold">{match.opponent}</p>
                <p className="text-sm text-muted-foreground">{match.age_group_name}</p>
              </div>
              <span className="shrink-0 rounded-sm bg-muted px-2 py-1 text-xs">
                {STATUS_LABEL[match.status]}
              </span>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Tanggal</dt>
                <dd>
                  {tanggal(match.match_date, "d MMM yyyy")} · {match.kickoff_time.slice(0, 5)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Hasil</dt>
                <dd>
                  {match.status === "selesai"
                    ? `${match.our_score ?? 0} - ${match.opponent_score ?? 0}`
                    : "Belum dimainkan"}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-muted-foreground">Tempat</dt>
                <dd>
                  {match.venue || "Belum ditentukan"} ·{" "}
                  {match.home_away === "kandang" ? "Kandang" : "Tandang"}
                </dd>
              </div>
            </dl>
          </div>
        )}
        primaryActions={(match) => [
          {
            label: "Susunan tim",
            disabled: busy === match.id,
            onSelect: () => void openLineup(match),
          },
        ]}
        actions={(match) => [
          {
            label: "Ubah",
            onSelect: () => {
              setEditing(match);
              setMatchOpen(true);
            },
          },
          {
            label: "Isi hasil",
            disabled: match.status === "batal",
            onSelect: () => setScoreMatch(match),
          },
          {
            label: match.published ? "Sembunyikan di web" : "Tampilkan di web",
            disabled: match.status === "batal" || busy === match.id,
            onSelect: () => void setMatchPublished(match),
          },
          ...(match.status === "batal"
            ? []
            : [
                {
                  label: "Batalkan",
                  destructive: true,
                  disabled: busy === match.id,
                  confirm: {
                    title: "Batalkan pertandingan?",
                    description: `Pertandingan melawan ${match.opponent} akan dibatalkan dan disembunyikan dari web.`,
                    confirmLabel: "Batalkan pertandingan",
                  },
                  onSelect: () => void cancelMatch(match),
                },
              ]),
          {
            label: "Hapus",
            destructive: true,
            disabled: busy === match.id,
            confirm: {
              title: "Hapus pertandingan?",
              description: `Pertandingan melawan ${match.opponent} dan susunannya akan dihapus permanen.`,
              confirmLabel: "Hapus pertandingan",
            },
            onSelect: () => void deleteMatch(match),
          },
        ]}
        emptyTitle="Belum ada pertandingan"
        emptyDescription="Jadwal pertandingan yang dibuat akan muncul di sini."
      />

      <Dialog
        open={matchOpen}
        onOpenChange={(open) => {
          setMatchOpen(open);
          if (!open) setEditing(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Ubah pertandingan" : "Tambah pertandingan"}</DialogTitle>
          </DialogHeader>
          <form
            key={editing?.id ?? "new-match"}
            onSubmit={saveMatch}
            className="grid gap-3 sm:grid-cols-2"
          >
            <Field label="Jenis pertandingan" htmlFor="match_type">
              <select
                id="match_type"
                name="type"
                defaultValue={editing?.type ?? "resmi"}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="resmi">Resmi</option>
                <option value="ujicoba">Uji coba</option>
              </select>
            </Field>
            <Field label="Kelompok umur" htmlFor="match_group">
              <select
                id="match_group"
                name="age_group_id"
                defaultValue={editing?.age_group_id ?? groups[0]?.id ?? ""}
                required
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Kompetisi atau turnamen" htmlFor="match_competition">
              <Input
                id="match_competition"
                name="competition"
                defaultValue={editing?.competition}
              />
            </Field>
            <Field label="Lawan" htmlFor="match_opponent">
              <Input
                id="match_opponent"
                name="opponent"
                defaultValue={editing?.opponent}
                required
              />
            </Field>
            <Field label="Tanggal" htmlFor="match_date">
              <Input
                id="match_date"
                name="match_date"
                type="date"
                defaultValue={editing?.match_date}
                required
              />
            </Field>
            <Field label="Jam" htmlFor="match_time">
              <Input
                id="match_time"
                name="kickoff_time"
                type="time"
                defaultValue={editing?.kickoff_time.slice(0, 5)}
                required
              />
            </Field>
            <Field label="Tempat" htmlFor="match_venue">
              <Input id="match_venue" name="venue" defaultValue={editing?.venue} />
            </Field>
            <Field label="Kandang/tandang" htmlFor="match_home_away">
              <select
                id="match_home_away"
                name="home_away"
                defaultValue={editing?.home_away ?? "kandang"}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="kandang">Kandang</option>
                <option value="tandang">Tandang</option>
              </select>
            </Field>
            <Field label="Catatan" htmlFor="match_note">
              <Input id="match_note" name="note" defaultValue={editing?.note} />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={Boolean(busy)}>
                {busy ? "Menyimpan..." : editing ? "Simpan perubahan" : "Tambah pertandingan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(scoreMatch)} onOpenChange={(open) => !open && setScoreMatch(null)}>
        {scoreMatch ? (
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Isi hasil pertandingan</DialogTitle>
            </DialogHeader>
            <form key={scoreMatch.id} onSubmit={saveScore} className="grid gap-4">
              <p className="text-sm text-muted-foreground">
                SSB Astro M.E Makassar · {scoreMatch.opponent}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Skor SSB" htmlFor="our_score">
                  <Input
                    id="our_score"
                    name="our_score"
                    type="number"
                    min="0"
                    defaultValue={scoreMatch.our_score ?? 0}
                    required
                  />
                </Field>
                <Field label={`Skor ${scoreMatch.opponent}`} htmlFor="opponent_score">
                  <Input
                    id="opponent_score"
                    name="opponent_score"
                    type="number"
                    min="0"
                    defaultValue={scoreMatch.opponent_score ?? 0}
                    required
                  />
                </Field>
              </div>
              <Button type="submit" disabled={busy === scoreMatch.id}>
                Simpan hasil
              </Button>
            </form>
          </DialogContent>
        ) : null}
      </Dialog>

      <Dialog open={Boolean(lineupMatch)} onOpenChange={(open) => !open && setLineupMatch(null)}>
        {lineupMatch ? (
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
            <DialogHeader>
              <DialogTitle>Susunan tim · {lineupMatch.opponent}</DialogTitle>
            </DialogHeader>
            {busy === `lineup-${lineupMatch.id}` ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Memuat pemain dan pelatih...
              </p>
            ) : (
              <div className="space-y-6">
                <section className="space-y-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-semibold">Pemain</h3>
                    <span className="text-xs text-muted-foreground">
                      Pilih pemain kelompok {lineupMatch.age_group_name}
                    </span>
                  </div>
                  {players.map((player) => {
                    const draft = playerDraft[player.id];
                    if (!draft) return null;
                    return (
                      <div key={player.id} className="rounded-md border p-3">
                        <label className="flex min-w-0 items-center gap-3">
                          <input
                            type="checkbox"
                            checked={draft.selected}
                            onChange={(event) =>
                              updatePlayerDraft(player.id, { selected: event.target.checked })
                            }
                            className="size-5 shrink-0 accent-primary"
                          />
                          {playerPhotoUrls[player.id] ? (
                            <img
                              src={playerPhotoUrls[player.id]}
                              alt=""
                              className="size-10 rounded object-cover"
                            />
                          ) : (
                            <span className="grid size-10 shrink-0 place-items-center rounded bg-muted font-semibold">
                              {player.full_name.slice(0, 1)}
                            </span>
                          )}
                          <span className="min-w-0 flex-1 truncate font-medium">
                            {player.full_name}
                            {player.jersey_number ? ` · #${player.jersey_number}` : ""}
                          </span>
                        </label>
                        {draft.selected ? (
                          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                            <Field label="Peran" htmlFor={`lineup_role_${player.id}`}>
                              <select
                                id={`lineup_role_${player.id}`}
                                value={draft.role}
                                onChange={(event) =>
                                  updatePlayerDraft(player.id, {
                                    role: event.target.value as "inti" | "cadangan",
                                  })
                                }
                                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                              >
                                <option value="inti">Pemain inti</option>
                                <option value="cadangan">Cadangan</option>
                              </select>
                            </Field>
                            <Field label="Posisi bermain" htmlFor={`lineup_position_${player.id}`}>
                              <Input
                                id={`lineup_position_${player.id}`}
                                value={draft.position}
                                onChange={(event) =>
                                  updatePlayerDraft(player.id, { position: event.target.value })
                                }
                              />
                            </Field>
                            <label className="flex items-center gap-2 self-end pb-2 text-sm">
                              <input
                                type="checkbox"
                                checked={draft.is_captain}
                                onChange={(event) =>
                                  updatePlayerDraft(player.id, { is_captain: event.target.checked })
                                }
                                className="size-4 accent-primary"
                              />
                              Kapten
                            </label>
                            {lineupMatch.status === "selesai" ? (
                              <div className="grid grid-cols-2 gap-2">
                                <Field label="Gol" htmlFor={`lineup_goals_${player.id}`}>
                                  <Input
                                    id={`lineup_goals_${player.id}`}
                                    type="number"
                                    min="0"
                                    value={draft.goals}
                                    onChange={(event) =>
                                      updatePlayerDraft(player.id, {
                                        goals: Number(event.target.value),
                                      })
                                    }
                                  />
                                </Field>
                                <Field label="Assist" htmlFor={`lineup_assists_${player.id}`}>
                                  <Input
                                    id={`lineup_assists_${player.id}`}
                                    type="number"
                                    min="0"
                                    value={draft.assists}
                                    onChange={(event) =>
                                      updatePlayerDraft(player.id, {
                                        assists: Number(event.target.value),
                                      })
                                    }
                                  />
                                </Field>
                              </div>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                  {players.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Belum ada pemain aktif di kelompok ini.
                    </p>
                  ) : null}
                </section>
                <section className="space-y-3">
                  <h3 className="font-semibold">Pelatih dan ofisial</h3>
                  {coaches.map((coach) => {
                    const draft = coachDraft[coach.coach_id];
                    if (!draft) return null;
                    return (
                      <div
                        key={coach.coach_id}
                        className="grid gap-3 rounded-md border p-3 sm:grid-cols-[1fr_220px] sm:items-center"
                      >
                        <label className="flex items-center gap-3 font-medium">
                          <input
                            type="checkbox"
                            checked={draft.selected}
                            onChange={(event) =>
                              updateCoachDraft(coach.coach_id, { selected: event.target.checked })
                            }
                            className="size-5 accent-primary"
                          />
                          {coach.full_name}
                        </label>
                        <select
                          value={draft.role}
                          disabled={!draft.selected}
                          onChange={(event) =>
                            updateCoachDraft(coach.coach_id, { role: event.target.value })
                          }
                          className="h-10 rounded-md border border-input bg-background px-3 text-sm disabled:opacity-50"
                        >
                          {COACH_ROLES.map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                  {coaches.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Belum ada pelatih yang ditugaskan ke kelompok ini.
                    </p>
                  ) : null}
                </section>
                <div className="flex justify-end">
                  <Button
                    onClick={() => void saveLineup()}
                    disabled={busy === `lineup-${lineupMatch.id}`}
                  >
                    Simpan susunan
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}
