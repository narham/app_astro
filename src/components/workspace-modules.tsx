import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Newspaper,
  Users,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { uploadPrivate, checkFile } from "@/lib/files";
import { rupiah, slugify, bulan } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

function messageError(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function AdminContentModule() {
  const [settings, setSettings] = useState({
    tagline: "",
    about: "",
    vision: "",
    mission: "",
    address: "",
    phone: "",
    email: "",
    bank_info: "",
    registration_fee: 0,
    monthly_fee: 0,
    ppdb_open: true,
  });
  const [posts, setPosts] = useState<
    Array<{
      id: string;
      title: string;
      slug: string;
      excerpt: string;
      content: string;
      published: boolean;
    }>
  >([]);
  const [albums, setAlbums] = useState<
    Array<{ id: string; title: string; description: string; event_date: string }>
  >([]);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const [settingsResult, postsResult, albumsResult] = await Promise.all([
      supabase
        .from("site_settings")
        .select(
          "tagline,about,vision,mission,address,phone,email,bank_info,registration_fee,monthly_fee,ppdb_open",
        )
        .eq("id", true)
        .maybeSingle(),
      supabase
        .from("posts")
        .select("id,title,slug,excerpt,content,published")
        .order("created_at", { ascending: false }),
      supabase
        .from("gallery_albums")
        .select("id,title,description,event_date")
        .order("event_date", { ascending: false }),
    ]);
    if (settingsResult.data) setSettings(settingsResult.data);
    setPosts(postsResult.data ?? []);
    setAlbums(albumsResult.data ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("settings");
    setNotice("");
    const data = new FormData(event.currentTarget);
    const result = await supabase
      .from("site_settings")
      .update({
        tagline: String(data.get("tagline") ?? ""),
        about: String(data.get("about") ?? ""),
        vision: String(data.get("vision") ?? ""),
        mission: String(data.get("mission") ?? ""),
        address: String(data.get("address") ?? ""),
        phone: String(data.get("phone") ?? ""),
        email: String(data.get("email") ?? ""),
        bank_info: String(data.get("bank_info") ?? ""),
        registration_fee: Number(data.get("registration_fee") ?? 0),
        monthly_fee: Number(data.get("monthly_fee") ?? 0),
        ppdb_open: data.get("ppdb_open") === "on",
      })
      .eq("id", true);
    setNotice(
      result.error
        ? messageError(result.error, "Pengaturan gagal disimpan")
        : "Pengaturan situs tersimpan",
    );
    setBusy("");
  }

  async function savePost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("post");
    setNotice("");
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title") ?? "").trim();
    const result = await supabase.from("posts").insert({
      title,
      slug: slugify(title),
      excerpt: String(data.get("excerpt") ?? ""),
      content: String(data.get("content") ?? ""),
      published: data.get("published") === "on",
      published_at: new Date().toISOString(),
    });
    setNotice(
      result.error
        ? messageError(result.error, "Berita gagal disimpan")
        : "Berita berhasil dipublikasikan",
    );
    setBusy("");
    if (!result.error) {
      event.currentTarget.reset();
      await load();
    }
  }

  async function deletePost(id: string) {
    setBusy(id);
    await supabase.from("posts").delete().eq("id", id);
    await load();
    setBusy("");
  }

  async function saveAlbum(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("album");
    setNotice("");
    const data = new FormData(event.currentTarget);
    const result = await supabase.from("gallery_albums").insert({
      title: String(data.get("title") ?? ""),
      description: String(data.get("description") ?? ""),
      event_date: String(data.get("event_date") ?? ""),
    });
    setNotice(
      result.error
        ? messageError(result.error, "Album gagal dibuat")
        : "Album dokumentasi berhasil dibuat",
    );
    setBusy("");
    if (!result.error) {
      event.currentTarget.reset();
      await load();
    }
  }

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Newspaper className="size-5 text-primary" />
            Pengaturan situs
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveSettings} className="grid gap-4 sm:grid-cols-2">
            <Field label="Tagline" htmlFor="tagline">
              <Input id="tagline" name="tagline" defaultValue={settings.tagline} />
            </Field>
            <Field label="Telepon" htmlFor="phone">
              <Input id="phone" name="phone" defaultValue={settings.phone} />
            </Field>
            <Field label="Email" htmlFor="email">
              <Input id="email" name="email" type="email" defaultValue={settings.email} />
            </Field>
            <Field label="Alamat" htmlFor="address">
              <Input id="address" name="address" defaultValue={settings.address} />
            </Field>
            <Field label="Tentang SSB" htmlFor="about">
              <Textarea id="about" name="about" defaultValue={settings.about} />
            </Field>
            <Field label="Visi" htmlFor="vision">
              <Textarea id="vision" name="vision" defaultValue={settings.vision} />
            </Field>
            <Field label="Misi" htmlFor="mission">
              <Textarea id="mission" name="mission" defaultValue={settings.mission} />
            </Field>
            <Field label="Informasi rekening" htmlFor="bank_info">
              <Textarea id="bank_info" name="bank_info" defaultValue={settings.bank_info} />
            </Field>
            <Field label="Biaya PPDB" htmlFor="registration_fee">
              <Input
                id="registration_fee"
                name="registration_fee"
                type="number"
                min="0"
                defaultValue={settings.registration_fee}
              />
            </Field>
            <Field label="Biaya SPP bulanan" htmlFor="monthly_fee">
              <Input
                id="monthly_fee"
                name="monthly_fee"
                type="number"
                min="0"
                defaultValue={settings.monthly_fee}
              />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="ppdb_open" defaultChecked={settings.ppdb_open} />{" "}
              Pendaftaran PPDB dibuka
            </label>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={busy === "settings"}>
                {busy === "settings" ? "Menyimpan..." : "Simpan pengaturan"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Berita</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <form onSubmit={savePost} className="grid gap-3">
            <Field label="Judul" htmlFor="post_title">
              <Input id="post_title" name="title" required />
            </Field>
            <Field label="Ringkasan" htmlFor="post_excerpt">
              <Textarea id="post_excerpt" name="excerpt" required />
            </Field>
            <Field label="Isi berita" htmlFor="post_content">
              <Textarea id="post_content" name="content" rows={8} required />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="published" defaultChecked /> Publikasikan
            </label>
            <Button type="submit" disabled={busy === "post"}>
              Tambah berita
            </Button>
          </form>
          <div className="grid gap-3 content-start">
            {posts.map((post) => (
              <div
                key={post.id}
                className="flex items-start justify-between gap-3 rounded-md border p-4"
              >
                <div>
                  <p className="font-semibold">{post.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {post.published ? "Dipublikasi" : "Draft"}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy === post.id}
                  onClick={() => void deletePost(post.id)}
                >
                  Hapus
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Album dokumentasi</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={saveAlbum}
            className="grid gap-3 sm:grid-cols-[1fr_1fr_180px_auto] sm:items-end"
          >
            <Field label="Judul album" htmlFor="album_title">
              <Input id="album_title" name="title" required />
            </Field>
            <Field label="Deskripsi" htmlFor="album_description">
              <Input id="album_description" name="description" />
            </Field>
            <Field label="Tanggal" htmlFor="album_date">
              <Input id="album_date" name="event_date" type="date" required />
            </Field>
            <Button type="submit" disabled={busy === "album"}>
              Tambah
            </Button>
          </form>
          <div className="mt-4 grid gap-2">
            {albums.map((album) => (
              <div key={album.id} className="rounded-md border p-3 text-sm">
                <strong>{album.title}</strong>
                <span className="ml-2 text-muted-foreground">{album.event_date}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      {notice ? (
        <p className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">{notice}</p>
      ) : null}
    </div>
  );
}

export function PlayerAdminModule() {
  const [groups, setGroups] = useState<Array<{ id: string; name: string; description: string }>>(
    [],
  );
  const [players, setPlayers] = useState<
    Array<{ id: string; full_name: string; age_group_id: string | null; status: string }>
  >([]);
  const [coaches, setCoaches] = useState<Array<{ id: string; full_name: string; email: string }>>(
    [],
  );
  const [notice, setNotice] = useState("");

  async function load() {
    const [groupResult, playerResult, coachResult] = await Promise.all([
      supabase.from("age_groups").select("id,name,description").order("sort_order"),
      supabase.from("players").select("id,full_name,age_group_id,status").order("full_name"),
      supabase.from("profiles").select("id,full_name,email").eq("status", "active"),
    ]);
    setGroups(groupResult.data ?? []);
    setPlayers(playerResult.data ?? []);
    const roleIds = await supabase.from("user_roles").select("user_id").eq("role", "pelatih");
    const ids = new Set((roleIds.data ?? []).map((row) => row.user_id));
    setCoaches((coachResult.data ?? []).filter((profile) => ids.has(profile.id)));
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
    const result = await supabase.from("players").insert({
      full_name: String(data.get("full_name") ?? ""),
      birth_date: String(data.get("birth_date") ?? ""),
      birth_place: String(data.get("birth_place") ?? ""),
      gender: String(data.get("gender") ?? "L") as "L" | "P",
      position: String(data.get("position") ?? ""),
      age_group_id: String(data.get("age_group_id") || "") || null,
      address: String(data.get("address") ?? ""),
      school: String(data.get("school") ?? ""),
      jersey_number: Number(data.get("jersey_number") || 0) || null,
    });
    setNotice(
      result.error ? messageError(result.error, "Pemain gagal ditambahkan") : "Pemain ditambahkan",
    );
    if (!result.error) {
      event.currentTarget.reset();
      await load();
    }
  }

  async function assignCoach(coachId: string, ageGroupId: string) {
    if (!coachId || !ageGroupId) return;
    const result = await supabase
      .from("coach_groups")
      .upsert(
        { coach_id: coachId, age_group_id: ageGroupId },
        { onConflict: "coach_id,age_group_id", ignoreDuplicates: true },
      );
    setNotice(
      result.error
        ? messageError(result.error, "Penugasan pelatih gagal")
        : "Pelatih ditugaskan ke kelompok umur",
    );
  }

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
          <CardTitle className="flex items-center gap-2">
            <Users className="size-5 text-primary" />
            Tambah pemain
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={savePlayer} className="grid gap-3 sm:grid-cols-2">
            <Field label="Nama pemain" htmlFor="full_name">
              <Input id="full_name" name="full_name" required />
            </Field>
            <Field label="Tanggal lahir" htmlFor="birth_date">
              <Input id="birth_date" name="birth_date" type="date" required />
            </Field>
            <Field label="Tempat lahir" htmlFor="birth_place">
              <Input id="birth_place" name="birth_place" required />
            </Field>
            <Field label="Kelompok umur" htmlFor="player_group">
              <select
                id="player_group"
                name="age_group_id"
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
            <Field label="Jenis kelamin" htmlFor="gender">
              <select
                id="gender"
                name="gender"
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </Field>
            <Field label="Posisi" htmlFor="position">
              <Input id="position" name="position" />
            </Field>
            <Field label="Nomor punggung" htmlFor="jersey_number">
              <Input id="jersey_number" name="jersey_number" type="number" min="1" />
            </Field>
            <Field label="Sekolah" htmlFor="school">
              <Input id="school" name="school" />
            </Field>
            <Field label="Alamat" htmlFor="address">
              <Input id="address" name="address" />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit">Tambah pemain</Button>
            </div>
          </form>
          <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {players.map((player) => (
              <div key={player.id} className="rounded-md border p-3">
                <p className="font-semibold">{player.full_name}</p>
                <p className="text-xs text-muted-foreground">
                  {groups.find((group) => group.id === player.age_group_id)?.name ??
                    "Tanpa kelompok"}{" "}
                  · {player.status}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Penugasan pelatih</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              id="coach"
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Pilih pelatih</option>
              {coaches.map((coach) => (
                <option key={coach.id} value={coach.id}>
                  {coach.full_name || coach.email}
                </option>
              ))}
            </select>
            <select
              id="coach_group"
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Pilih kelompok umur</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
            <Button
              type="button"
              onClick={() => {
                const coach = (document.getElementById("coach") as HTMLSelectElement).value;
                const group = (document.getElementById("coach_group") as HTMLSelectElement).value;
                void assignCoach(coach, group);
              }}
            >
              Tugaskan
            </Button>
          </div>
        </CardContent>
      </Card>
      {notice ? (
        <p className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">{notice}</p>
      ) : null}
    </div>
  );
}

export function TrainingModule({ admin }: { admin: boolean }) {
  const [groups, setGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [sessions, setSessions] = useState<
    Array<{
      id: string;
      age_group_id: string;
      session_date: string;
      start_time: string;
      end_time: string;
      location: string;
      topic: string;
    }>
  >([]);
  const [notice, setNotice] = useState("");

  async function load() {
    const [groupResult, sessionResult] = await Promise.all([
      supabase.from("age_groups").select("id,name").order("sort_order"),
      supabase
        .from("training_sessions")
        .select("id,age_group_id,session_date,start_time,end_time,location,topic")
        .order("session_date", { ascending: false }),
    ]);
    setGroups(groupResult.data ?? []);
    setSessions(sessionResult.data ?? []);
  }
  useEffect(() => {
    void load();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const result = await supabase.from("training_sessions").insert({
      age_group_id: String(data.get("age_group_id")),
      session_date: String(data.get("session_date")),
      start_time: String(data.get("start_time")),
      end_time: String(data.get("end_time")),
      location: String(data.get("location")),
      topic: String(data.get("topic") ?? ""),
    });
    setNotice(
      result.error
        ? messageError(result.error, "Jadwal gagal disimpan")
        : "Jadwal latihan tersimpan",
    );
    if (!result.error) {
      event.currentTarget.reset();
      await load();
    }
  }

  async function remove(id: string) {
    await supabase.from("training_sessions").delete().eq("id", id);
    await load();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarDays className="size-5 text-primary" />
          Jadwal latihan
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Kelompok umur" htmlFor="session_group">
            <select
              id="session_group"
              name="age_group_id"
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
          <Field label="Tanggal" htmlFor="session_date">
            <Input id="session_date" name="session_date" type="date" required />
          </Field>
          <Field label="Mulai" htmlFor="start_time">
            <Input id="start_time" name="start_time" type="time" defaultValue="16:00" required />
          </Field>
          <Field label="Selesai" htmlFor="end_time">
            <Input id="end_time" name="end_time" type="time" defaultValue="17:30" required />
          </Field>
          <Field label="Lokasi" htmlFor="location">
            <Input id="location" name="location" required />
          </Field>
          <Field label="Materi" htmlFor="topic">
            <Input id="topic" name="topic" />
          </Field>
          <div className="lg:col-span-3">
            <Button type="submit">Tambah jadwal</Button>
          </div>
        </form>
        {notice ? <p className="mt-4 rounded-md bg-primary/5 p-3 text-sm">{notice}</p> : null}
        <div className="mt-5 grid gap-3">
          {sessions.map((session) => (
            <div
              key={session.id}
              className="flex items-center justify-between gap-3 rounded-md border p-4"
            >
              <div>
                <p className="font-semibold">
                  {session.session_date} · {session.start_time.slice(0, 5)}-
                  {session.end_time.slice(0, 5)}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {groups.find((group) => group.id === session.age_group_id)?.name ?? "Kelompok"} ·{" "}
                  {session.location} · {session.topic}
                </p>
              </div>
              {admin ? (
                <Button size="sm" variant="outline" onClick={() => void remove(session.id)}>
                  Hapus
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function AttendanceModule({ admin }: { admin: boolean }) {
  const [sessions, setSessions] = useState<
    Array<{ id: string; session_date: string; age_group_id: string }>
  >([]);
  const [players, setPlayers] = useState<
    Array<{ id: string; full_name: string; age_group_id: string | null }>
  >([]);
  const [sessionId, setSessionId] = useState("");
  const [statuses, setStatuses] = useState<
    Record<string, { status: "hadir" | "izin" | "sakit" | "alpa"; note: string }>
  >({});
  const [notice, setNotice] = useState("");

  useEffect(() => {
    void (async () => {
      const [sessionResult, playerResult] = await Promise.all([
        supabase
          .from("training_sessions")
          .select("id,session_date,age_group_id")
          .order("session_date", { ascending: false }),
        supabase
          .from("players")
          .select("id,full_name,age_group_id")
          .eq("status", "aktif")
          .order("full_name"),
      ]);
      setSessions(sessionResult.data ?? []);
      setPlayers(playerResult.data ?? []);
    })();
  }, []);

  const selected = sessions.find((session) => session.id === sessionId);
  const visiblePlayers = selected
    ? players.filter((player) => player.age_group_id === selected.age_group_id)
    : [];

  async function saveAttendance() {
    if (!sessionId) return;
    const rows = visiblePlayers.map((player) => ({
      session_id: sessionId,
      player_id: player.id,
      status: statuses[player.id]?.status ?? "hadir",
      note: statuses[player.id]?.note ?? "",
    }));
    const result = await supabase
      .from("attendance")
      .upsert(rows, { onConflict: "session_id,player_id" });
    setNotice(
      result.error ? messageError(result.error, "Absensi gagal disimpan") : "Absensi tersimpan",
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ClipboardCheck className="size-5 text-primary" />
          Absensi digital
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Field label="Sesi latihan" htmlFor="attendance_session">
          <select
            id="attendance_session"
            value={sessionId}
            onChange={(event) => setSessionId(event.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Pilih sesi</option>
            {sessions.map((session) => (
              <option key={session.id} value={session.id}>
                {session.session_date}
              </option>
            ))}
          </select>
        </Field>
        {visiblePlayers.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Pilih sesi untuk menampilkan pemain.</p>
        ) : (
          <div className="mt-4 grid gap-2">
            {visiblePlayers.map((player) => (
              <div
                key={player.id}
                className="grid gap-2 rounded-md border p-3 sm:grid-cols-[1fr_180px_1fr]"
              >
                <strong className="self-center text-sm">{player.full_name}</strong>
                <select
                  value={statuses[player.id]?.status ?? "hadir"}
                  onChange={(event) =>
                    setStatuses((value) => ({
                      ...value,
                      [player.id]: {
                        status: event.target.value as "hadir" | "izin" | "sakit" | "alpa",
                        note: value[player.id]?.note ?? "",
                      },
                    }))
                  }
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="hadir">Hadir</option>
                  <option value="izin">Izin</option>
                  <option value="sakit">Sakit</option>
                  <option value="alpa">Alpa</option>
                </select>
                <Input
                  value={statuses[player.id]?.note ?? ""}
                  onChange={(event) =>
                    setStatuses((value) => ({
                      ...value,
                      [player.id]: {
                        status: value[player.id]?.status ?? "hadir",
                        note: event.target.value,
                      },
                    }))
                  }
                  placeholder="Catatan"
                />
              </div>
            ))}
          </div>
        )}
        {visiblePlayers.length > 0 ? (
          <Button className="mt-4" onClick={() => void saveAttendance()}>
            {admin ? "Simpan absensi" : "Simpan absensi"}
          </Button>
        ) : null}
        {notice ? <p className="mt-4 rounded-md bg-primary/5 p-3 text-sm">{notice}</p> : null}
      </CardContent>
    </Card>
  );
}

export function AssessmentModule() {
  const [players, setPlayers] = useState<Array<{ id: string; full_name: string }>>([]);
  const [form, setForm] = useState({
    player_id: "",
    period: "Semester 1 2026",
    teknik: 70,
    fisik: 70,
    taktik: 70,
    sikap: 70,
    note: "",
  });
  const [notice, setNotice] = useState("");
  useEffect(() => {
    void supabase
      .from("players")
      .select("id,full_name")
      .eq("status", "aktif")
      .order("full_name")
      .then((result) => setPlayers(result.data ?? []));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await supabase.from("assessments").insert({
      player_id: form.player_id,
      period: form.period,
      teknik: form.teknik,
      fisik: form.fisik,
      taktik: form.taktik,
      sikap: form.sikap,
      note: form.note,
    });
    setNotice(
      result.error
        ? messageError(result.error, "Rapor gagal disimpan")
        : "Rapor perkembangan tersimpan",
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Rapor perkembangan</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
          <Field label="Pemain" htmlFor="assessment_player">
            <select
              id="assessment_player"
              value={form.player_id}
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
            <Field key={key} label={`${key[0].toUpperCase()}${key.slice(1)} (0-100)`} htmlFor={key}>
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
          <div className="sm:col-span-2">
            <Button type="submit" disabled={!form.player_id}>
              Simpan rapor
            </Button>
          </div>
        </form>
        {notice ? <p className="mt-4 rounded-md bg-primary/5 p-3 text-sm">{notice}</p> : null}
      </CardContent>
    </Card>
  );
}

export function FeeAdminModule() {
  const [players, setPlayers] = useState<Array<{ id: string; full_name: string }>>([]);
  const [invoices, setInvoices] = useState<
    Array<{
      id: string;
      player_id: string;
      period: string;
      amount: number;
      status: string;
      proof_path: string | null;
    }>
  >([]);
  const [monthlyFee, setMonthlyFee] = useState(0);
  const [notice, setNotice] = useState("");

  async function load() {
    const [playerResult, invoiceResult, settingsResult] = await Promise.all([
      supabase.from("players").select("id,full_name").eq("status", "aktif").order("full_name"),
      supabase
        .from("fee_invoices")
        .select("id,player_id,period,amount,status,proof_path")
        .order("period", { ascending: false }),
      supabase.from("site_settings").select("monthly_fee").eq("id", true).maybeSingle(),
    ]);
    setPlayers(playerResult.data ?? []);
    setInvoices(invoiceResult.data ?? []);
    setMonthlyFee(settingsResult.data?.monthly_fee ?? 0);
  }
  useEffect(() => {
    void load();
  }, []);

  async function createInvoices(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const period = String(new FormData(event.currentTarget).get("period") ?? "");
    if (!period) return;
    const result = await supabase.from("fee_invoices").upsert(
      players.map((player) => ({
        player_id: player.id,
        period: `${period}-01`,
        amount: monthlyFee,
      })),
      { onConflict: "player_id,period", ignoreDuplicates: false },
    );
    setNotice(
      result.error
        ? messageError(result.error, "Tagihan gagal dibuat")
        : `Tagihan ${bulan(`${period}-01`)} dibuat`,
    );
    if (!result.error) await load();
  }

  async function verify(id: string, status: "lunas" | "belum_bayar") {
    const result = await supabase
      .from("fee_invoices")
      .update({ status, paid_at: status === "lunas" ? new Date().toISOString() : null })
      .eq("id", id);
    setNotice(
      result.error
        ? messageError(result.error, "Status tagihan gagal diperbarui")
        : "Status tagihan diperbarui",
    );
    await load();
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
            </div>
            <Button type="submit">Buat untuk semua pemain aktif</Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Verifikasi pembayaran</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3">
            {invoices.map((invoice) => (
              <div
                key={invoice.id}
                className="flex flex-col gap-3 rounded-md border p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold">
                    {players.find((player) => player.id === invoice.player_id)?.full_name ??
                      "Pemain"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {bulan(invoice.period)} · {rupiah(invoice.amount)} · {invoice.status}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={invoice.status === "lunas"}
                    onClick={() => void verify(invoice.id, "lunas")}
                  >
                    Tandai lunas
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={invoice.status === "belum_bayar"}
                    onClick={() => void verify(invoice.id, "belum_bayar")}
                  >
                    Batalkan
                  </Button>
                </div>
              </div>
            ))}
          </div>
          {notice ? <p className="mt-4 rounded-md bg-primary/5 p-3 text-sm">{notice}</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}

export function ParentModule({ parentId }: { parentId: string }) {
  const [data, setData] = useState<{
    children: Array<{ id: string; full_name: string }>;
    sessions: Array<{
      id: string;
      session_date: string;
      start_time: string;
      end_time: string;
      location: string;
      topic: string;
    }>;
    attendance: Array<{ id: string; player_id: string; status: string }>;
    assessments: Array<{
      id: string;
      player_id: string;
      period: string;
      teknik: number;
      fisik: number;
      taktik: number;
      sikap: number;
      note: string;
    }>;
    invoices: Array<{
      id: string;
      player_id: string;
      period: string;
      amount: number;
      status: string;
    }>;
  }>({ children: [], sessions: [], attendance: [], assessments: [], invoices: [] });
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const relation = await supabase
      .from("parent_players")
      .select("player_id")
      .eq("parent_id", parentId);
    const ids = (relation.data ?? []).map((row) => row.player_id);
    if (ids.length === 0) {
      setData({ children: [], sessions: [], attendance: [], assessments: [], invoices: [] });
      return;
    }
    const [children, attendance, assessments, invoices] = await Promise.all([
      supabase.from("players").select("id,full_name").in("id", ids),
      supabase.from("attendance").select("id,player_id,status").in("player_id", ids),
      supabase
        .from("assessments")
        .select("id,player_id,period,teknik,fisik,taktik,sikap,note")
        .in("player_id", ids)
        .order("created_at", { ascending: false }),
      supabase
        .from("fee_invoices")
        .select("id,player_id,period,amount,status")
        .in("player_id", ids)
        .order("period", { ascending: false }),
    ]);
    const childRows = children.data ?? [];
    const ageGroups = await supabase.from("players").select("age_group_id").in("id", ids);
    const groupIds = [
      ...new Set((ageGroups.data ?? []).map((row) => row.age_group_id).filter(Boolean)),
    ] as string[];
    const sessions = groupIds.length
      ? await supabase
          .from("training_sessions")
          .select("id,session_date,start_time,end_time,location,topic")
          .in("age_group_id", groupIds)
          .order("session_date", { ascending: false })
      : { data: [] };
    setData({
      children: childRows,
      sessions: sessions.data ?? [],
      attendance: attendance.data ?? [],
      assessments: assessments.data ?? [],
      invoices: invoices.data ?? [],
    });
  }, [parentId]);
  useEffect(() => {
    void load();
  }, [load]);

  async function uploadProof(invoiceId: string, file: File) {
    const fileError = checkFile(file, true);
    if (fileError) {
      setNotice(fileError);
      return;
    }
    const path = await uploadPrivate(`fees/${invoiceId}`, "bukti", file);
    const { data, error } = await supabase.rpc("submit_fee_proof", {
      _invoice_id: invoiceId,
      _path: path,
    });
    setNotice(
      error || data !== true
        ? "Bukti pembayaran gagal dikirim"
        : "Bukti pembayaran dikirim untuk diverifikasi",
    );
    await load();
  }

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="size-5 text-primary" />
            Anak saya
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {data.children.map((child) => (
              <span key={child.id} className="rounded-md border px-3 py-2 text-sm">
                {child.full_name}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="size-5 text-primary" />
            Jadwal latihan
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2">
            {data.sessions.map((session) => (
              <div key={session.id} className="rounded-md border p-3">
                <strong>{session.session_date}</strong>
                <p className="text-sm text-muted-foreground">
                  {session.start_time.slice(0, 5)}-{session.end_time.slice(0, 5)} ·{" "}
                  {session.location} · {session.topic}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="size-5 text-primary" />
            Absensi & rapor
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="mb-2 font-semibold">Absensi</p>
              {data.attendance.map((row) => (
                <p key={row.id} className="text-sm">
                  {data.children.find((child) => child.id === row.player_id)?.full_name}:{" "}
                  {row.status}
                </p>
              ))}
            </div>
            <div>
              <p className="mb-2 font-semibold">Rapor</p>
              {data.assessments.map((row) => (
                <div key={row.id} className="mb-2 rounded-md border p-3 text-sm">
                  <strong>{row.period}</strong>
                  <p>
                    Teknik {row.teknik} · Fisik {row.fisik} · Taktik {row.taktik} · Sikap{" "}
                    {row.sikap}
                  </p>
                  {row.note ? <p className="mt-1 text-muted-foreground">{row.note}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="size-5 text-primary" />
            Tagihan SPP
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3">
            {data.invoices.map((invoice) => (
              <div
                key={invoice.id}
                className="grid gap-3 rounded-md border p-4 sm:grid-cols-[1fr_1fr] sm:items-end"
              >
                <div>
                  <strong>
                    {data.children.find((child) => child.id === invoice.player_id)?.full_name}
                  </strong>
                  <p className="text-sm text-muted-foreground">
                    {bulan(invoice.period)} · {rupiah(invoice.amount)} · {invoice.status}
                  </p>
                </div>
                {invoice.status !== "lunas" ? (
                  <label className="grid gap-2 text-sm">
                    Unggah bukti
                    <Input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void uploadProof(invoice.id, file);
                      }}
                    />
                  </label>
                ) : (
                  <p className="flex items-center gap-1 text-sm text-primary">
                    <CheckCircle2 className="size-4" />
                    Lunas
                  </p>
                )}
              </div>
            ))}
          </div>
          {notice ? <p className="mt-4 rounded-md bg-primary/5 p-3 text-sm">{notice}</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}
