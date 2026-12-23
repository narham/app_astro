import { useEffect, useState, type FormEvent } from "react";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

type Player = { id: string; full_name: string };
type Assessment = {
  id: string;
  player_id: string;
  period: string;
  teknik: number;
  fisik: number;
  taktik: number;
  sikap: number;
  note: string;
};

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

const EMPTY_FORM = {
  player_id: "",
  period: "Semester 1 2026",
  teknik: 70,
  fisik: 70,
  taktik: 70,
  sikap: 70,
  note: "",
};

export function AssessmentModule() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [editingId, setEditingId] = useState("");
  const [busy, setBusy] = useState(false);
  const [playersLoading, setPlayersLoading] = useState(true);
  const [playersError, setPlayersError] = useState("");
  const [assessmentsLoading, setAssessmentsLoading] = useState(true);
  const [assessmentsError, setAssessmentsError] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [notice, setNotice] = useState("");

  async function loadAssessments() {
    setAssessmentsLoading(true);
    setAssessmentsError("");
    try {
      const result = await supabase
        .from("assessments")
        .select("id,player_id,period,teknik,fisik,taktik,sikap,note")
        .order("created_at", { ascending: false });
      if (result.error) throw result.error;
      setAssessments(result.data ?? []);
    } catch (error) {
      setAssessmentsError(errorText(error, "Daftar rapor gagal dimuat."));
    } finally {
      setAssessmentsLoading(false);
    }
  }

  async function loadPlayers() {
    setPlayersLoading(true);
    setPlayersError("");
    try {
      const result = await supabase
        .from("players")
        .select("id,full_name")
        .eq("status", "aktif")
        .order("full_name");
      if (result.error) throw result.error;
      setPlayers(result.data ?? []);
    } catch (error) {
      setPlayersError(errorText(error, "Daftar pemain gagal dimuat."));
    } finally {
      setPlayersLoading(false);
    }
  }

  useEffect(() => {
    void loadPlayers();
    void loadAssessments();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.player_id || busy || playersLoading || playersError) return;
    setBusy(true);
    setNotice("");
    try {
      const result = editingId
        ? await supabase.from("assessments").update(form).eq("id", editingId)
        : await supabase.from("assessments").insert(form);
      if (result.error) throw result.error;
      setNotice(editingId ? "Rapor berhasil diperbarui" : "Rapor perkembangan tersimpan");
      setForm(EMPTY_FORM);
      setEditingId("");
      await loadAssessments();
    } catch (error) {
      setNotice(errorText(error, "Rapor gagal disimpan"));
    } finally {
      setBusy(false);
    }
  }

  async function removeAssessment(id: string) {
    setBusy(true);
    setNotice("");
    try {
      const { error } = await supabase.from("assessments").delete().eq("id", id);
      if (error) throw error;
      setNotice("Rapor berhasil dihapus");
      await loadAssessments();
    } catch (error) {
      setNotice(errorText(error, "Rapor gagal dihapus"));
    } finally {
      setBusy(false);
    }
  }

  const playerName = (playerId: string) =>
    players.find((player) => player.id === playerId)?.full_name ?? "Pemain";
  const assessmentColumns: DataTableColumn<Assessment>[] = [
    {
      id: "player",
      header: "Pemain",
      cell: (assessment) => playerName(assessment.player_id),
      sortValue: (assessment) => playerName(assessment.player_id),
    },
    {
      id: "period",
      header: "Periode",
      cell: (assessment) => assessment.period,
      sortValue: (assessment) => assessment.period,
    },
    {
      id: "scores",
      header: "Nilai",
      cell: (assessment) =>
        `Teknik ${assessment.teknik} · Fisik ${assessment.fisik} · Taktik ${assessment.taktik} · Sikap ${assessment.sikap}`,
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Rapor perkembangan</CardTitle>
      </CardHeader>
      <CardContent>
        {playersError ? (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 text-sm text-destructive"
          >
            <p>{playersError}</p>
            <Button type="button" size="sm" variant="outline" onClick={() => void loadPlayers()}>
              Coba lagi
            </Button>
          </div>
        ) : null}
        {assessmentsError ? (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 text-sm text-destructive"
          >
            <p>{assessmentsError}</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void loadAssessments()}
            >
              Coba lagi
            </Button>
          </div>
        ) : null}
        {assessmentsLoading ? (
          <p className="mb-4 text-sm text-muted-foreground">Memuat rapor...</p>
        ) : null}
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
          <Field label="Pemain" htmlFor="assessment_player">
            <select
              id="assessment_player"
              value={form.player_id}
              disabled={playersLoading || Boolean(playersError)}
              onChange={(event) =>
                setForm((value) => ({ ...value, player_id: event.target.value }))
              }
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              required
            >
              <option value="">Pilih pemain</option>
              {players.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.full_name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Periode" htmlFor="assessment_period">
            <Input
              id="assessment_period"
              value={form.period}
              onChange={(event) => setForm((value) => ({ ...value, period: event.target.value }))}
              required
            />
          </Field>
          {(["teknik", "fisik", "taktik", "sikap"] as const).map((key) => (
            <Field
              key={key}
              label={`${key.charAt(0).toUpperCase()}${key.slice(1)} (0-100)`}
              htmlFor={key}
            >
              <Input
                id={key}
                type="number"
                min="0"
                max="100"
                value={form[key]}
                onChange={(event) =>
                  setForm((value) => ({ ...value, [key]: Number(event.target.value) }))
                }
              />
            </Field>
          ))}
          <div className="sm:col-span-2">
            <Field label="Catatan pelatih" htmlFor="assessment_note">
              <Textarea
                id="assessment_note"
                value={form.note}
                onChange={(event) => setForm((value) => ({ ...value, note: event.target.value }))}
              />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button
              type="submit"
              disabled={!form.player_id || busy || playersLoading || Boolean(playersError)}
            >
              {busy ? "Menyimpan..." : editingId ? "Simpan perubahan" : "Simpan rapor"}
            </Button>
            {editingId ? (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setEditingId("");
                  setForm(EMPTY_FORM);
                }}
              >
                Batal ubah
              </Button>
            ) : null}
          </div>
        </form>
        {notice ? (
          <p role="status" className="mt-4 rounded-md bg-primary/5 p-3 text-sm">
            {notice}
          </p>
        ) : null}
        <div className="mt-6">
          <DataTable
            rows={assessments}
            rowKey={(assessment) => assessment.id}
            columns={assessmentColumns}
            rowSearchText={(assessment) =>
              `${assessment.period} ${assessment.note} ${playerName(assessment.player_id)}`
            }
            searchPlaceholder="Cari pemain atau periode rapor"
            primaryActions={(assessment) => [
              {
                label: "Ubah",
                disabled: busy,
                onSelect: () => {
                  setEditingId(assessment.id);
                  setForm({
                    player_id: assessment.player_id,
                    period: assessment.period,
                    teknik: assessment.teknik,
                    fisik: assessment.fisik,
                    taktik: assessment.taktik,
                    sikap: assessment.sikap,
                    note: assessment.note,
                  });
                },
              },
            ]}
            actions={(assessment) => [
              {
                label: "Hapus rapor",
                destructive: true,
                disabled: busy,
                confirm: {
                  title: "Hapus rapor?",
                  description: "Data rapor ini akan dihapus permanen.",
                  confirmLabel: "Hapus rapor",
                },
                onSelect: () => void removeAssessment(assessment.id),
              },
            ]}
            mobileCard={(assessment) => (
              <div className="space-y-1 text-sm">
                <p className="font-semibold">{playerName(assessment.player_id)}</p>
                <p>{assessment.period}</p>
                <p className="text-muted-foreground">
                  Teknik {assessment.teknik} · Fisik {assessment.fisik} · Taktik {assessment.taktik}{" "}
                  · Sikap {assessment.sikap}
                </p>
                {assessment.note ? <p>{assessment.note}</p> : null}
              </div>
            )}
            emptyTitle="Belum ada rapor"
            emptyDescription="Rapor yang disimpan akan muncul di daftar ini."
          />
        </div>
      </CardContent>
    </Card>
  );
}
