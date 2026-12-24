import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, ClipboardCheck, QrCode, RefreshCw, Square } from "lucide-react";
import { DataTable, type DataTableColumn, type DataTableFilter } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/field";
import { supabase } from "@/integrations/supabase/client";
import { ATTENDANCE_LABEL, jam, tanggal } from "@/lib/format";
import { attendanceQrPlayerId, attendanceSummary } from "@/lib/rules";

type TrainingSession = {
  id: string;
  session_date: string;
  start_time: string;
  end_time: string;
  age_group_id: string;
  training_group_id: string | null;
};

type Player = {
  id: string;
  full_name: string;
  age_group_id: string | null;
  training_group_id: string | null;
  jersey_number: number | null;
  position: string;
};

type AttendanceRecord = {
  id: string;
  player_id: string;
  status: string;
  recorded_at: string | null;
};

type ScanResult = { kind: "success" | "duplicate" | "rejected" | "failure"; message: string };
type AttendanceView = Player & {
  record: AttendanceRecord | undefined;
  attendanceStatus: string;
};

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

function localDateValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function defaultSession(sessions: TrainingSession[]) {
  if (!sessions.length) return "";
  const today = localDateValue(new Date());
  const ordered = [...sessions].sort((first, second) =>
    `${first.session_date}T${first.start_time}`.localeCompare(
      `${second.session_date}T${second.start_time}`,
    ),
  );
  const todaySessions = ordered.filter((session) => session.session_date === today);
  if (todaySessions[0]) return todaySessions[0].id;
  const upcoming = ordered.find((session) => session.session_date > today);
  return upcoming?.id ?? ordered.at(-1)?.id ?? "";
}

function recordedAt(value: string | null) {
  if (!value) return "Belum ada waktu scan";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Waktu scan tidak tersedia";
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function AttendanceModule({ admin, coach = false }: { admin: boolean; coach?: boolean }) {
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [groups, setGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [trainingGroups, setTrainingGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [attendanceRows, setAttendanceRows] = useState<AttendanceRecord[]>([]);
  const [sessionId, setSessionId] = useState("");
  const [viewMode, setViewMode] = useState<"report" | "scan">(admin ? "report" : "scan");
  const [notice, setNotice] = useState<ScanResult | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attendanceLoadError, setAttendanceLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadRetry, setLoadRetry] = useState(0);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [cameraOptions, setCameraOptions] = useState<MediaDeviceInfo[]>([]);
  const [cameraId, setCameraId] = useState("");
  const [attendanceReload, setAttendanceReload] = useState(0);
  const [statusFilter, setStatusFilter] = useState("all");
  const videoRef = useRef<HTMLVideoElement>(null);
  const scanLockRef = useRef(false);
  const lastScannedValueRef = useRef("");
  const recordAttendanceRef = useRef<(value: string) => Promise<ScanResult>>(async () => ({
    kind: "failure",
    message: "Absensi belum siap.",
  }));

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
        setLoadError(messageError(error, "Data absensi gagal dimuat."));
        setLoading(false);
        return;
      }
      const nextSessions = sessionResult.data ?? [];
      setLoadError("");
      setSessions(nextSessions);
      setGroups(groupResult.data ?? []);
      setTrainingGroups(trainingGroupResult.data ?? []);
      setSessionId((current) =>
        nextSessions.some((session) => session.id === current)
          ? current
          : defaultSession(nextSessions),
      );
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
          .select("id,full_name,age_group_id,training_group_id,jersey_number,position")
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
          setAttendanceLoadError(messageError(error, "Roster atau rekap absensi gagal dimuat."));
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
  const scanMode = !admin || (coach && viewMode === "scan");

  const recordQrAttendance = useCallback(
    async (value: string): Promise<ScanResult> => {
      if (!navigator.onLine) {
        return {
          kind: "failure",
          message: "Koneksi internet terputus. Absensi belum tersimpan.",
        };
      }
      const playerId = attendanceQrPlayerId(value);
      if (!playerId) {
        return {
          kind: "rejected",
          message: "QR tidak dikenali. Gunakan QR pemain dari akun orang tua.",
        };
      }
      const player = players.find((item) => item.id === playerId);
      if (
        !player ||
        !selected ||
        player.age_group_id !== selected.age_group_id ||
        (selected.training_group_id && player.training_group_id !== selected.training_group_id)
      ) {
        return { kind: "rejected", message: "QR ini bukan pemain aktif pada sesi yang dipilih." };
      }
      const existing = attendanceRows.find((row) => row.player_id === playerId);
      if (existing) {
        return {
          kind: "duplicate",
          message: `${player.full_name} sudah tercatat: ${ATTENDANCE_LABEL[existing.status as keyof typeof ATTENDANCE_LABEL] ?? existing.status}.`,
        };
      }

      try {
        const result = await supabase
          .from("attendance")
          .insert({ session_id: sessionId, player_id: playerId, status: "hadir" })
          .select("id,player_id,status,recorded_at")
          .single();
        if (result.error) {
          if (result.error.code === "23505") {
            setAttendanceReload((current) => current + 1);
            return {
              kind: "duplicate",
              message: `${player.full_name} sudah tercatat untuk sesi ini.`,
            };
          }
          throw result.error;
        }
        setAttendanceRows((rows) => [...rows, result.data]);
        return { kind: "success", message: `${player.full_name} berhasil dicatat hadir.` };
      } catch (error) {
        return { kind: "failure", message: messageError(error, "Absensi gagal disimpan.") };
      }
    },
    [attendanceRows, players, selected, sessionId],
  );

  useEffect(() => {
    recordAttendanceRef.current = recordQrAttendance;
  }, [recordQrAttendance]);

  useEffect(() => {
    if (!scannerOpen || !scanMode || !videoRef.current) return;
    let active = true;
    let controls: { stop: () => void } | undefined;
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            "Akses kamera tidak tersedia. Buka aplikasi melalui HTTPS atau localhost, lalu izinkan akses kamera.",
          );
        }
        const selectedCamera = cameraId;
        if (!selectedCamera) {
          const permissionStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: "environment" } },
          });
          permissionStream.getTracks().forEach((track) => track.stop());
          const devices = (await navigator.mediaDevices.enumerateDevices()).filter(
            (device) => device.kind === "videoinput",
          );
          if (!active) return;
          setCameraOptions(devices);
          const rearCamera = devices.find((device) =>
            /back|rear|environment|belakang/i.test(device.label),
          );
          if (rearCamera) {
            setCameraId(rearCamera.deviceId);
            return;
          }
        }
        const { BrowserQRCodeReader } = await import("@zxing/browser");
        if (!active || !videoRef.current) return;
        const reader = new BrowserQRCodeReader();
        controls = await reader.decodeFromVideoDevice(
          selectedCamera || undefined,
          videoRef.current,
          (result) => {
            if (!result || scanLockRef.current) return;
            const value = result.getText().trim();
            if (value === lastScannedValueRef.current) return;
            scanLockRef.current = true;
            lastScannedValueRef.current = value;
            void recordAttendanceRef
              .current(value)
              .then((outcome) => {
                setNotice(outcome);
                if (outcome.kind === "failure" || outcome.kind === "rejected") {
                  lastScannedValueRef.current = "";
                }
              })
              .finally(() => {
                window.setTimeout(() => {
                  scanLockRef.current = false;
                }, 900);
              });
          },
        );
        if (!active) controls.stop();
      } catch (error) {
        if (active) {
          setCameraError(messageError(error, "Kamera tidak dapat dibuka."));
          setScannerOpen(false);
        }
      }
    })();
    return () => {
      active = false;
      controls?.stop();
    };
  }, [cameraId, scanMode, scannerOpen]);

  function startScanner() {
    scanLockRef.current = false;
    lastScannedValueRef.current = "";
    setCameraError("");
    setNotice(null);
    setScannerOpen(true);
  }

  function stopScanner() {
    setScannerOpen(false);
    scanLockRef.current = false;
  }

  const reportRows: AttendanceView[] = visiblePlayers.map((player) => {
    const record = attendanceByPlayer.get(player.id);
    return { ...player, record, attendanceStatus: record?.status ?? "belum_scan" };
  });
  const reportColumns: DataTableColumn<AttendanceView>[] = [
    {
      id: "full_name",
      header: "Nama pemain",
      cell: (player) => <span className="font-medium">{player.full_name}</span>,
      sortValue: (player) => player.full_name,
    },
    {
      id: "jersey_number",
      header: "No. punggung",
      cell: (player) => player.jersey_number ?? "-",
      sortValue: (player) => player.jersey_number,
    },
    {
      id: "position",
      header: "Posisi",
      cell: (player) => player.position || "-",
      sortValue: (player) => player.position,
    },
    {
      id: "attendanceStatus",
      header: "Status",
      cell: (player) =>
        player.attendanceStatus === "belum_scan"
          ? "Belum scan"
          : (ATTENDANCE_LABEL[player.attendanceStatus as keyof typeof ATTENDANCE_LABEL] ??
            player.attendanceStatus),
      sortValue: (player) => player.attendanceStatus,
    },
    {
      id: "recorded_at",
      header: "Waktu dicatat",
      cell: (player) => (player.record ? recordedAt(player.record.recorded_at) : "-"),
      sortValue: (player) => player.record?.recorded_at ?? "",
    },
  ];
  const reportFilters: DataTableFilter<AttendanceView>[] = [
    {
      id: "status",
      label: "Status kehadiran",
      value: statusFilter,
      onChange: setStatusFilter,
      options: [
        { value: "all", label: "Semua status" },
        { value: "hadir", label: "Hadir" },
        { value: "belum_scan", label: "Belum scan" },
      ],
      getValue: (player) => player.record?.status ?? "belum_scan",
    },
  ];

  return (
    <section className="space-y-5" aria-label={admin ? "Modul absensi" : "Scan QR kehadiran"}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          {scanMode ? (
            <QrCode className="size-5 text-primary" />
          ) : (
            <ClipboardCheck className="size-5 text-primary" />
          )}
          {scanMode ? "Scan QR" : "Rekap kehadiran"}
        </h2>
        {admin && coach ? (
          <div className="inline-flex rounded-md border border-input p-1" aria-label="Mode absensi">
            <Button
              type="button"
              size="sm"
              variant={viewMode === "report" ? "secondary" : "ghost"}
              onClick={() => {
                stopScanner();
                setViewMode("report");
              }}
            >
              Rekap
            </Button>
            <Button
              type="button"
              size="sm"
              variant={viewMode === "scan" ? "secondary" : "ghost"}
              onClick={() => setViewMode("scan")}
            >
              Scan QR
            </Button>
          </div>
        ) : null}
      </header>

      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 text-sm text-destructive"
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
          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:max-w-xl"
        >
          <option value="">Pilih sesi</option>
          {sessions.map((session) => {
            const groupName =
              groups.find((group) => group.id === session.age_group_id)?.name ?? "Kelompok";
            const trainingGroupName = session.training_group_id
              ? trainingGroups.find((group) => group.id === session.training_group_id)?.name
              : null;
            const label = [
              tanggal(session.session_date, "EEE, d MMM"),
              groupName,
              trainingGroupName,
              `${jam(session.start_time)}-${jam(session.end_time)}`,
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <option key={session.id} value={session.id}>
                {label}
              </option>
            );
          })}
        </select>
      </Field>
      <div className="flex justify-end">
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
      {loading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Memuat sesi...
        </p>
      ) : null}
      {attendanceLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Memuat roster dan rekap sesi...
        </p>
      ) : null}
      {attendanceLoadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 text-sm text-destructive"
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
      {!loading && !loadError && !sessions.length ? (
        <p className="text-sm text-muted-foreground">Belum ada sesi latihan yang dapat diakses.</p>
      ) : null}
      {!loading && !loadError && sessions.length > 0 && !sessionId ? (
        <p className="text-sm text-muted-foreground">
          Pilih sesi latihan untuk melihat data kehadiran.
        </p>
      ) : null}

      {!loading && !attendanceLoading && sessionId && !attendanceLoadError ? (
        <>
          <div className="grid grid-cols-2 gap-3 border-y py-4 sm:grid-cols-4">
            <Summary label="Roster" value={summary.total} />
            <Summary label="Hadir" value={summary.hadir} />
            <Summary label="Belum scan" value={notScannedCount} />
            <Summary label="Persentase hadir" value={`${summary.persenHadir}%`} />
          </div>
          {scanMode ? (
            <section className="space-y-3" aria-label="Pemindai QR kehadiran">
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
                <>
                  {cameraOptions.length > 1 ? (
                    <Field label="Kamera" htmlFor="attendance_camera">
                      <select
                        id="attendance_camera"
                        value={cameraId}
                        onChange={(event) => setCameraId(event.target.value)}
                        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:max-w-xl"
                      >
                        {cameraOptions.map((camera, index) => (
                          <option key={camera.deviceId} value={camera.deviceId}>
                            {camera.label || `Kamera ${index + 1}`}
                          </option>
                        ))}
                      </select>
                    </Field>
                  ) : null}
                  <div className="aspect-video w-full max-w-xl overflow-hidden rounded-md border border-border bg-muted">
                    <video ref={videoRef} className="size-full object-cover" />
                  </div>
                </>
              ) : null}
              {cameraError ? (
                <p role="alert" className="text-sm text-destructive">
                  {cameraError}
                </p>
              ) : null}
              {notice ? (
                <p
                  role="status"
                  aria-live="assertive"
                  className={`rounded-md border p-3 text-sm font-medium ${notice.kind === "success" ? "border-success/40 bg-success/10 text-success" : notice.kind === "duplicate" ? "border-border bg-muted text-foreground" : "border-destructive/40 bg-destructive/10 text-destructive"}`}
                >
                  {notice.kind === "success" ? (
                    <CheckCircle2 className="mr-2 inline size-4" />
                  ) : null}
                  {notice.message}
                </p>
              ) : null}
              {visiblePlayers.length ? (
                <div className="divide-y rounded-sm border border-border">
                  {reportRows.map((player) => (
                    <div
                      key={player.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="font-medium">{player.full_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {[
                            player.jersey_number === null ? null : `#${player.jersey_number}`,
                            player.position || null,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "Pemain"}
                          {player.record?.recorded_at
                            ? ` · ${recordedAt(player.record.recorded_at)}`
                            : " · Belum scan"}
                        </p>
                      </div>
                      <span
                        className={`text-sm ${player.attendanceStatus === "hadir" ? "text-success" : "text-muted-foreground"}`}
                      >
                        {player.attendanceStatus === "belum_scan"
                          ? "Belum scan"
                          : (ATTENDANCE_LABEL[
                              player.attendanceStatus as keyof typeof ATTENDANCE_LABEL
                            ] ?? player.attendanceStatus)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Tidak ada pemain aktif pada sesi ini.
                </p>
              )}
            </section>
          ) : (
            <DataTable
              rows={reportRows}
              rowKey={(player) => player.id}
              columns={reportColumns}
              rowSearchText={(player) =>
                `${player.full_name} ${player.jersey_number ?? ""} ${player.position} ${player.attendanceStatus}`
              }
              searchPlaceholder="Cari nama, nomor punggung, atau posisi"
              filters={reportFilters}
              mobileCard={(player) => (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{player.full_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {[
                          player.jersey_number === null ? null : `#${player.jersey_number}`,
                          player.position || null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Pemain"}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-sm bg-muted px-2 py-1 text-xs">
                      {player.attendanceStatus === "belum_scan"
                        ? "Belum scan"
                        : (ATTENDANCE_LABEL[
                            player.attendanceStatus as keyof typeof ATTENDANCE_LABEL
                          ] ?? player.attendanceStatus)}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {player.record
                      ? `Dicatat ${recordedAt(player.record.recorded_at)}`
                      : "Belum ada scan kehadiran"}
                  </p>
                </div>
              )}
              emptyTitle="Tidak ada pemain pada sesi ini"
              emptyDescription="Pemain aktif pada sesi latihan akan muncul di sini."
            />
          )}
        </>
      ) : null}
    </section>
  );
}

function Summary({ label, value }: { label: string; value: number | string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}
