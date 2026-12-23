import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Newspaper,
  Pencil,
  Plus,
  QrCode,
  Settings2,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { uploadPrivate, uploadPublic, signedUrl, checkFile } from "@/lib/files";
import { cleanupFeeProof } from "@/lib/files.functions";
import {
  ATTENDANCE_LABEL,
  FEE_STATUS_LABEL,
  rupiah,
  slugify,
  bulan,
  jam,
  tanggal,
} from "@/lib/format";
import { attendanceSummary } from "@/lib/rules";
import { isValidTrainingTimeRange } from "@/lib/training-utils";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Field } from "@/components/field";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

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
      published_at: string | null;
      cover_url: string | null;
    }>
  >([]);
  const [albums, setAlbums] = useState<
    Array<{ id: string; title: string; description: string; event_date: string; cover_url: string | null }>
  >([]);
  const [photos, setPhotos] = useState<
    Array<{ id: string; album_id: string; url: string; path: string | null; caption: string }>
  >([]);
  const [editingPost, setEditingPost] = useState<(typeof posts)[number] | null>(null);
  const [editingAlbum, setEditingAlbum] = useState<(typeof albums)[number] | null>(null);
  const [busy, setBusy] = useState("");
  const [selectedAlbumId, setSelectedAlbumId] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const [settingsResult, postsResult, albumsResult, photosResult] = await Promise.all([
      supabase
        .from("site_settings")
        .select(
          "tagline,about,vision,mission,address,phone,email,bank_info,registration_fee,monthly_fee,ppdb_open",
        )
        .eq("id", true)
        .maybeSingle(),
      supabase
        .from("posts")
        .select("id,title,slug,excerpt,content,published,published_at,cover_url")
        .order("created_at", { ascending: false }),
      supabase
        .from("gallery_albums")
        .select("id,title,description,event_date,cover_url")
        .order("event_date", { ascending: false }),
      supabase
        .from("gallery_photos")
        .select("id,album_id,url,path,caption")
        .order("created_at", { ascending: false }),
    ]);
    if (settingsResult.data) setSettings(settingsResult.data);
    setPosts(postsResult.data ?? []);
    setAlbums(albumsResult.data ?? []);
    setPhotos(photosResult.data ?? []);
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
    if (!result.error) await load();
  }

  async function savePost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy("post");
    setNotice("");
    const data = new FormData(form);
    const title = String(data.get("title") ?? "").trim();
    const coverFile = data.get("cover") as File | null;
    const published = data.get("published") === "on";
    let coverUrl = editingPost?.cover_url ?? null;
    let uploadedPath: string | null = null;
    try {
      if (coverFile && coverFile.size > 0) {
        const fileError = checkFile(coverFile, false);
        if (fileError) throw new Error(fileError);
        const uploaded = await uploadPublic("posts", coverFile);
        coverUrl = uploaded.url;
        uploadedPath = uploaded.path;
      }
      const values = {
        title,
        slug: slugify(title),
        excerpt: String(data.get("excerpt") ?? ""),
        content: String(data.get("content") ?? ""),
        cover_url: coverUrl,
        published,
        published_at: published ? editingPost?.published_at ?? new Date().toISOString() : null,
      };
      const result = editingPost
        ? await supabase.from("posts").update(values).eq("id", editingPost.id)
        : await supabase.from("posts").insert(values);
      if (result.error) throw result.error;
      setNotice(published ? "Berita berhasil dipublikasikan" : "Draf berita berhasil disimpan");
      setEditingPost(null);
      form.reset();
      await load();
    } catch (error) {
      if (uploadedPath) await supabase.storage.from("public-media").remove([uploadedPath]);
      setNotice(messageError(error, "Berita gagal disimpan"));
    } finally {
      setBusy("");
    }
  }

  async function deletePost(id: string) {
    setBusy(id);
    const { error } = await supabase.from("posts").delete().eq("id", id);
    if (error) {
      setNotice(messageError(error, "Berita gagal dihapus"));
    } else {
      setNotice("Berita berhasil dihapus");
      const post = posts.find((item) => item.id === id);
      const path = post?.cover_url?.startsWith("/api/public/media/")
        ? post.cover_url.slice("/api/public/media/".length)
        : null;
      if (path) await supabase.storage.from("public-media").remove([path]);
      await load();
    }
    setBusy("");
  }

  async function togglePostPublished(post: (typeof posts)[number]) {
    setBusy(post.id);
    const published = !post.published;
    const { error } = await supabase
      .from("posts")
      .update({
        published,
        published_at: published ? post.published_at ?? new Date().toISOString() : null,
      })
      .eq("id", post.id);
    setNotice(
      error
        ? messageError(error, "Status berita gagal diperbarui")
        : published
          ? "Berita berhasil dipublikasikan"
          : "Berita dikembalikan menjadi draf",
    );
    setBusy("");
    if (!error) await load();
  }

  async function saveAlbum(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy("album");
    setNotice("");
    const data = new FormData(form);
    const coverFile = data.get("cover") as File | null;
    let coverUrl = editingAlbum?.cover_url ?? null;
    let uploadedPath: string | null = null;
    try {
      if (coverFile && coverFile.size > 0) {
        const fileError = checkFile(coverFile, false);
        if (fileError) throw new Error(fileError);
        const uploaded = await uploadPublic("albums", coverFile);
        coverUrl = uploaded.url;
        uploadedPath = uploaded.path;
      }
      const values = {
        title: String(data.get("title") ?? ""),
        description: String(data.get("description") ?? ""),
        event_date: String(data.get("event_date") ?? ""),
        cover_url: coverUrl,
      };
      const result = editingAlbum
        ? await supabase.from("gallery_albums").update(values).eq("id", editingAlbum.id)
        : await supabase.from("gallery_albums").insert(values);
      if (result.error) throw result.error;
      setNotice(editingAlbum ? "Album berhasil diperbarui" : "Album dokumentasi berhasil dibuat");
      setEditingAlbum(null);
      form.reset();
      await load();
    } catch (error) {
      if (uploadedPath) await supabase.storage.from("public-media").remove([uploadedPath]);
      setNotice(messageError(error, "Album gagal disimpan"));
    } finally {
      setBusy("");
    }
  }

  async function deleteAlbum(id: string) {
    if (!window.confirm("Hapus album beserta semua fotonya?")) return;
    setBusy(id);
    const albumPhotos = photos.filter((photo) => photo.album_id === id);
    const { error } = await supabase.from("gallery_albums").delete().eq("id", id);
    if (error) {
      setNotice(messageError(error, "Album gagal dihapus"));
    } else {
      const album = albums.find((item) => item.id === id);
      const coverPath = album?.cover_url?.startsWith("/api/public/media/")
        ? album.cover_url.slice("/api/public/media/".length)
        : null;
      const paths = [
        ...albumPhotos.flatMap((photo) => photo.path ? [photo.path] : []),
        ...(coverPath ? [coverPath] : []),
      ];
      if (paths.length) await supabase.storage.from("public-media").remove(paths);
      setNotice("Album dan foto berhasil dihapus");
      if (selectedAlbumId === id) setSelectedAlbumId("");
      await load();
    }
    setBusy("");
  }

  async function deletePhoto(photo: (typeof photos)[number]) {
    if (!window.confirm("Hapus foto ini dari album?")) return;
    const { error } = await supabase.from("gallery_photos").delete().eq("id", photo.id);
    if (error) {
      setNotice(messageError(error, "Foto gagal dihapus"));
      return;
    }
    if (photo.path) {
      const { error: storageError } = await supabase.storage.from("public-media").remove([photo.path]);
      if (storageError) setNotice("Foto dihapus dari album, tetapi berkas media gagal dibersihkan.");
      else setNotice("Foto berhasil dihapus");
    } else {
      setNotice("Foto berhasil dihapus");
    }
    await load();
  }

  async function savePhotos(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!selectedAlbumId) {
      setNotice("Pilih album dokumentasi terlebih dahulu.");
      return;
    }
    setBusy("photos");
    setNotice("");
    const files = (new FormData(event.currentTarget).getAll("photos") as File[]).filter(
      (file) => file.size > 0,
    );
    if (files.length === 0) {
      setNotice("Pilih minimal satu foto.");
      setBusy("");
      return;
    }
    let pendingPath: string | null = null;
    try {
      for (const file of files) {
        const fileError = checkFile(file, false);
        if (fileError) throw new Error(fileError);
        const uploaded = await uploadPublic(`gallery/${selectedAlbumId}`, file);
        pendingPath = uploaded.path;
        const { error } = await supabase
          .from("gallery_photos")
          .insert({ album_id: selectedAlbumId, url: uploaded.url, path: uploaded.path, caption: "" });
        if (error) throw error;
        pendingPath = null;
      }
      setNotice(`${files.length} foto berhasil ditambahkan ke album.`);
      form.reset();
      await load();
    } catch (error) {
      if (pendingPath) {
        await supabase.from("gallery_photos").delete().eq("path", pendingPath);
        await supabase.storage.from("public-media").remove([pendingPath]);
      }
      setNotice(messageError(error, "Foto gagal diunggah atau disimpan"));
    } finally {
      setBusy("");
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
              <Input
                id="tagline"
                name="tagline"
                value={settings.tagline}
                onChange={(event) =>
                  setSettings((current) => ({ ...current, tagline: event.target.value }))
                }
              />
            </Field>
            <Field label="Telepon" htmlFor="phone">
              <Input
                id="phone"
                name="phone"
                value={settings.phone}
                onChange={(event) =>
                  setSettings((current) => ({ ...current, phone: event.target.value }))
                }
              />
            </Field>
            <Field label="Email" htmlFor="email">
              <Input
                id="email"
                name="email"
                type="email"
                value={settings.email}
                onChange={(event) =>
                  setSettings((current) => ({ ...current, email: event.target.value }))
                }
              />
            </Field>
            <Field label="Alamat" htmlFor="address">
              <Input
                id="address"
                name="address"
                value={settings.address}
                onChange={(event) =>
                  setSettings((current) => ({ ...current, address: event.target.value }))
                }
              />
            </Field>
            <Field label="Tentang SSB" htmlFor="about">
              <Textarea
                id="about"
                name="about"
                value={settings.about}
                onChange={(event) =>
                  setSettings((current) => ({ ...current, about: event.target.value }))
                }
              />
            </Field>
            <Field label="Visi" htmlFor="vision">
              <Textarea
                id="vision"
                name="vision"
                value={settings.vision}
                onChange={(event) =>
                  setSettings((current) => ({ ...current, vision: event.target.value }))
                }
              />
            </Field>
            <Field label="Misi" htmlFor="mission">
              <Textarea
                id="mission"
                name="mission"
                value={settings.mission}
                onChange={(event) =>
                  setSettings((current) => ({ ...current, mission: event.target.value }))
                }
              />
            </Field>
            <Field label="Informasi rekening" htmlFor="bank_info">
              <Textarea
                id="bank_info"
                name="bank_info"
                value={settings.bank_info}
                onChange={(event) =>
                  setSettings((current) => ({ ...current, bank_info: event.target.value }))
                }
              />
            </Field>
            <Field label="Biaya PPDB" htmlFor="registration_fee">
              <Input
                id="registration_fee"
                name="registration_fee"
                type="number"
                min="0"
                value={settings.registration_fee}
                onChange={(event) =>
                  setSettings((current) => ({
                    ...current,
                    registration_fee: Number(event.target.value),
                  }))
                }
              />
            </Field>
            <Field label="Biaya SPP bulanan" htmlFor="monthly_fee">
              <Input
                id="monthly_fee"
                name="monthly_fee"
                type="number"
                min="0"
                value={settings.monthly_fee}
                onChange={(event) =>
                  setSettings((current) => ({
                    ...current,
                    monthly_fee: Number(event.target.value),
                  }))
                }
              />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="ppdb_open"
                checked={settings.ppdb_open}
                onChange={(event) =>
                  setSettings((current) => ({ ...current, ppdb_open: event.target.checked }))
                }
              />{" "}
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
          <form key={editingPost?.id ?? "new-post"} onSubmit={savePost} className="grid gap-3">
            <Field label="Judul" htmlFor="post_title">
              <Input id="post_title" name="title" defaultValue={editingPost?.title} required />
            </Field>
            <Field label="Ringkasan" htmlFor="post_excerpt">
              <Textarea id="post_excerpt" name="excerpt" defaultValue={editingPost?.excerpt} required />
            </Field>
            <Field label="Isi berita" htmlFor="post_content">
              <Textarea id="post_content" name="content" defaultValue={editingPost?.content} rows={8} required />
            </Field>
            <Field label="Sampul berita" htmlFor="post_cover">
              <Input id="post_cover" name="cover" type="file" accept="image/*" />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="published" defaultChecked={editingPost?.published ?? true} /> Publikasikan
            </label>
            <Button type="submit" disabled={busy === "post"}>
              {busy === "post" ? "Menyimpan..." : editingPost ? "Simpan perubahan" : "Tambah berita"}
            </Button>
            {editingPost ? (
              <Button type="button" variant="outline" onClick={() => setEditingPost(null)}>
                Batal ubah
              </Button>
            ) : null}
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
                    {post.published ? "Dipublikasi" : "Draf"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditingPost(post)}>
                    Ubah
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy === post.id}
                    onClick={() => void togglePostPublished(post)}
                  >
                    {post.published ? "Jadikan draft" : "Terbitkan"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy === post.id}
                    onClick={() => {
                      if (window.confirm(`Hapus berita “${post.title}”?`)) void deletePost(post.id);
                    }}
                  >
                    Hapus
                  </Button>
                </div>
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
            key={editingAlbum?.id ?? "new-album"}
            onSubmit={saveAlbum}
            className="grid gap-3 sm:grid-cols-[1fr_1fr_180px_auto] sm:items-end"
          >
            <Field label="Judul album" htmlFor="album_title">
              <Input id="album_title" name="title" defaultValue={editingAlbum?.title} required />
            </Field>
            <Field label="Deskripsi" htmlFor="album_description">
              <Input id="album_description" name="description" defaultValue={editingAlbum?.description} />
            </Field>
            <Field label="Tanggal" htmlFor="album_date">
              <Input id="album_date" name="event_date" type="date" defaultValue={editingAlbum?.event_date} required />
            </Field>
            <Field label="Sampul album" htmlFor="album_cover">
              <Input id="album_cover" name="cover" type="file" accept="image/*" />
            </Field>
            <Button type="submit" disabled={busy === "album"}>
              {busy === "album" ? "Menyimpan..." : editingAlbum ? "Simpan perubahan" : "Tambah"}
            </Button>
            {editingAlbum ? (
              <Button type="button" variant="outline" onClick={() => setEditingAlbum(null)}>
                Batal ubah
              </Button>
            ) : null}
          </form>
          <form
            onSubmit={savePhotos}
            className="mt-5 grid gap-3 rounded-md border p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          >
            <Field label="Album tujuan" htmlFor="photo_album">
              <select
                id="photo_album"
                value={selectedAlbumId}
                onChange={(event) => setSelectedAlbumId(event.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Pilih album</option>
                {albums.map((album) => (
                  <option key={album.id} value={album.id}>
                    {album.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Foto galeri" htmlFor="gallery_photos">
              <Input id="gallery_photos" name="photos" type="file" accept="image/*" multiple />
            </Field>
            <Button type="submit" disabled={busy === "photos"}>
              {busy === "photos" ? "Mengunggah..." : "Unggah foto"}
            </Button>
          </form>
          <div className="mt-4 grid gap-2">
            {albums.map((album) => (
              <div key={album.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-sm">
                <button type="button" className="text-left" onClick={() => setSelectedAlbumId(album.id)}>
                  <strong>{album.title}</strong>
                  <span className="ml-2 text-muted-foreground">{album.event_date}</span>
                </button>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditingAlbum(album)}>Ubah</Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy === album.id}
                    onClick={() => void deleteAlbum(album.id)}
                  >
                    Hapus
                  </Button>
                </div>
              </div>
            ))}
          </div>
          {selectedAlbumId ? (
            <div className="mt-5 border-t pt-4">
              <h3 className="font-semibold">
                Foto: {albums.find((album) => album.id === selectedAlbumId)?.title ?? "Album"}
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {photos.filter((photo) => photo.album_id === selectedAlbumId).map((photo) => (
                  <div key={photo.id} className="overflow-hidden rounded-sm border">
                    <img src={photo.url} alt={photo.caption || "Foto dokumentasi"} className="aspect-[4/3] w-full object-cover" />
                    <div className="p-2">
                      <Button size="sm" variant="outline" onClick={() => void deletePhoto(photo)}>
                        Hapus foto
                      </Button>
                    </div>
                  </div>
                ))}
                {photos.filter((photo) => photo.album_id === selectedAlbumId).length === 0 ? (
                  <p className="col-span-full text-sm text-muted-foreground">Belum ada foto di album ini.</p>
                ) : null}
              </div>
            </div>
          ) : null}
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
  const [coaches, setCoaches] = useState<Array<{ id: string; full_name: string; email: string }>>(
    [],
  );
  const [parents, setParents] = useState<
    Array<{ id: string; full_name: string; email: string; phone: string }>
  >([]);
  const [relations, setRelations] = useState<
    Array<{ id: string; parent_id: string; player_id: string }>
  >([]);
  const [coachAssignments, setCoachAssignments] = useState<
    Array<{ id: string; coach_id: string; age_group_id: string }>
  >([]);
  const [coachTrainingAssignments, setCoachTrainingAssignments] = useState<
    Array<{ coach_id: string; training_group_id: string }>
  >([]);
  const [selectedCoachId, setSelectedCoachId] = useState("");
  const [selectedCoachGroupId, setSelectedCoachGroupId] = useState("");
  const [selectedCoachTrainingGroupId, setSelectedCoachTrainingGroupId] = useState("");
  const [selectedParentId, setSelectedParentId] = useState("");
  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const [
      groupResult,
      trainingGroupResult,
      playerResult,
      profileResult,
      relationResult,
      roleResult,
      coachGroupResult,
      coachTrainingGroupResult,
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
      supabase.from("coach_groups").select("id,coach_id,age_group_id"),
      supabase.from("coach_training_groups").select("coach_id,training_group_id"),
    ]);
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
    const coachIds = new Set(
      roleRows.filter((row) => row.role === "pelatih").map((row) => row.user_id),
    );
    const parentIds = new Set(
      roleRows.filter((row) => row.role === "orang_tua").map((row) => row.user_id),
    );
    const profiles = profileResult.data ?? [];
    setCoaches(profiles.filter((profile) => coachIds.has(profile.id)));
    setParents(profiles.filter((profile) => parentIds.has(profile.id)));
    setRelations(relationResult.data ?? []);
    setCoachAssignments(coachGroupResult.data ?? []);
    setCoachTrainingAssignments(coachTrainingGroupResult.data ?? []);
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

  async function saveTrainingGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = await supabase.from("training_groups").insert({
      age_group_id: String(data.get("age_group_id") ?? ""),
      name: String(data.get("name") ?? "").trim(),
      description: String(data.get("description") ?? "").trim(),
    });
    setNotice(
      result.error
        ? messageError(result.error, "Kelompok latihan gagal ditambahkan")
        : "Kelompok latihan ditambahkan",
    );
    if (!result.error) {
      form.reset();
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

  async function assignParent(parentId: string, playerId: string) {
    if (!parentId || !playerId) return;
    const result = await supabase
      .from("parent_players")
      .upsert(
        { parent_id: parentId, player_id: playerId },
        { onConflict: "parent_id,player_id", ignoreDuplicates: true },
      );
    setNotice(
      result.error
        ? messageError(result.error, "Tautan orang tua gagal")
        : "Orang tua berhasil ditautkan ke pemain",
    );
    if (!result.error) await load();
  }

  async function removeRelation(id: string) {
    const { error } = await supabase.from("parent_players").delete().eq("id", id);
    if (error) {
      setNotice(messageError(error, "Tautan orang tua gagal diputuskan"));
      return;
    }
    setNotice("Tautan orang tua berhasil diputuskan");
    await load();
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
    if (!result.error) await load();
  }

  async function removeCoachAssignment(id: string) {
    const { error } = await supabase.from("coach_groups").delete().eq("id", id);
    if (error) {
      setNotice(messageError(error, "Penugasan pelatih gagal dihapus"));
      return;
    }
    setNotice("Penugasan pelatih berhasil dihapus");
    await load();
  }

  async function assignTrainingGroupCoach(coachId: string, trainingGroupId: string) {
    if (!coachId || !trainingGroupId) return;
    const result = await supabase
      .from("coach_training_groups")
      .upsert(
        { coach_id: coachId, training_group_id: trainingGroupId },
        { onConflict: "coach_id,training_group_id", ignoreDuplicates: true },
      );
    setNotice(
      result.error
        ? messageError(result.error, "Penugasan pelatih kelompok latihan gagal")
        : "Pelatih ditugaskan ke kelompok latihan",
    );
    if (!result.error) await load();
  }

  async function removeTrainingGroupCoach(coachId: string, trainingGroupId: string) {
    const { error } = await supabase
      .from("coach_training_groups")
      .delete()
      .eq("coach_id", coachId)
      .eq("training_group_id", trainingGroupId);
    if (error) {
      setNotice(messageError(error, "Penugasan pelatih kelompok latihan gagal dihapus"));
      return;
    }
    setNotice("Penugasan pelatih kelompok latihan dihapus");
    await load();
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
        <CardContent>
          <form
            onSubmit={saveTrainingGroup}
            className="grid gap-3 sm:grid-cols-[minmax(12rem,1fr)_minmax(12rem,1fr)_minmax(12rem,1fr)_auto] sm:items-end"
          >
            <Field label="Kategori umur" htmlFor="training_group_age">
              <select
                id="training_group_age"
                name="age_group_id"
                required
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Pilih kategori umur</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Nama kelompok" htmlFor="training_group_name">
              <Input id="training_group_name" name="name" placeholder="Grup A" required />
            </Field>
            <Field label="Keterangan" htmlFor="training_group_description">
              <Input id="training_group_description" name="description" />
            </Field>
            <Button type="submit" disabled={groups.length === 0}>
              Tambah kelompok
            </Button>
          </form>
          <div className="mt-5 grid gap-4">
            {groups.map((group) => {
              const children = trainingGroups.filter(
                (trainingGroup) => trainingGroup.age_group_id === group.id,
              );
              return (
                <section key={group.id} className="border-t pt-4 first:border-0 first:pt-0">
                  <h3 className="font-semibold">{group.name}</h3>
                  {children.length ? (
                    <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {children.map((trainingGroup) => (
                        <li key={trainingGroup.id} className="rounded-md border p-3 text-sm">
                          <strong>{trainingGroup.name}</strong>
                          {trainingGroup.description ? (
                            <p className="mt-1 text-muted-foreground">
                              {trainingGroup.description}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">
                      Belum ada kelompok latihan.
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Daftar pemain</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            rows={players}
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

      <Card>
        <CardHeader>
          <CardTitle>Penugasan pelatih kategori umur</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              id="coach"
              value={selectedCoachId}
              onChange={(event) => setSelectedCoachId(event.target.value)}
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
              value={selectedCoachGroupId}
              onChange={(event) => setSelectedCoachGroupId(event.target.value)}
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
              disabled={!selectedCoachId || !selectedCoachGroupId}
              onClick={() => void assignCoach(selectedCoachId, selectedCoachGroupId)}
            >
              Tugaskan
            </Button>
          </div>
          <div className="mt-4 grid gap-2">
            {coachAssignments.map((assignment) => (
              <div
                key={assignment.id}
                className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm"
              >
                <span>
                  {coaches.find((coach) => coach.id === assignment.coach_id)?.full_name ?? "Pelatih"}
                  {" - "}
                  {groups.find((group) => group.id === assignment.age_group_id)?.name ?? "Kelompok umur"}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void removeCoachAssignment(assignment.id)}
                >
                  Hapus penugasan
                </Button>
              </div>
            ))}
            {coachAssignments.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada penugasan pelatih.</p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Penugasan pelatih kelompok latihan</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <select
              aria-label="Pilih pelatih untuk kelompok latihan"
              value={selectedCoachId}
              onChange={(event) => setSelectedCoachId(event.target.value)}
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
              aria-label="Pilih kelompok latihan untuk pelatih"
              value={selectedCoachTrainingGroupId}
              onChange={(event) => setSelectedCoachTrainingGroupId(event.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Pilih kelompok latihan</option>
              {trainingGroups.map((trainingGroup) => (
                <option key={trainingGroup.id} value={trainingGroup.id}>
                  {`${groups.find((group) => group.id === trainingGroup.age_group_id)?.name ?? "Kategori"} · ${trainingGroup.name}`}
                </option>
              ))}
            </select>
            <Button
              type="button"
              disabled={!selectedCoachId || !selectedCoachTrainingGroupId}
              onClick={() =>
                void assignTrainingGroupCoach(selectedCoachId, selectedCoachTrainingGroupId)
              }
            >
              Tugaskan
            </Button>
          </div>
          <div className="mt-4 grid gap-2">
            {coachTrainingAssignments.map((assignment) => {
              const trainingGroup = trainingGroups.find(
                (group) => group.id === assignment.training_group_id,
              );
              const coach = coaches.find((item) => item.id === assignment.coach_id);
              return (
                <div
                  key={`${assignment.coach_id}-${assignment.training_group_id}`}
                  className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm"
                >
                  <span>
                    {coach?.full_name || coach?.email || "Pelatih"}
                    {" - "}
                    {groups.find((group) => group.id === trainingGroup?.age_group_id)?.name ??
                      "Kategori"}
                    {" · "}
                    {trainingGroup?.name ?? "Kelompok latihan"}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void removeTrainingGroupCoach(
                        assignment.coach_id,
                        assignment.training_group_id,
                      )
                    }
                  >
                    Hapus penugasan
                  </Button>
                </div>
              );
            })}
            {coachTrainingAssignments.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Belum ada penugasan pelatih kelompok latihan.
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tautan orang tua-pemain</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              id="parent"
              value={selectedParentId}
              onChange={(event) => setSelectedParentId(event.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Pilih orang tua</option>
              {parents.map((parent) => (
                <option key={parent.id} value={parent.id}>
                  {parent.full_name || parent.email}
                </option>
              ))}
            </select>
            <select
              id="child"
              value={selectedPlayerId}
              onChange={(event) => setSelectedPlayerId(event.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Pilih pemain</option>
              {players.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.full_name}
                </option>
              ))}
            </select>
            <Button
              type="button"
              disabled={!selectedParentId || !selectedPlayerId}
              onClick={() => void assignParent(selectedParentId, selectedPlayerId)}
            >
              Tautkan
            </Button>
          </div>
          <div className="mt-4 grid gap-2">
            {relations.map((relation) => (
              <div
                key={relation.id}
                className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm"
              >
                <span>
                  {parents.find((parent) => parent.id === relation.parent_id)?.full_name ??
                    "Orang tua"}{" "}
                  -{" "}
                  {players.find((player) => player.id === relation.player_id)?.full_name ??
                    "Pemain"}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void removeRelation(relation.id)}
                >
                  Putuskan
                </Button>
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
  const [sessionId, setSessionId] = useState("");
  const [statuses, setStatuses] = useState<
    Record<string, { status: "hadir" | "izin" | "sakit" | "alpa"; note: string }>
  >({});
  const [notice, setNotice] = useState("");
  const [loadError, setLoadError] = useState("");
  const [attendanceLoadError, setAttendanceLoadError] = useState("");

  useEffect(() => {
    void (async () => {
      const [sessionResult, playerResult, groupResult, trainingGroupResult] = await Promise.all([
        supabase
          .from("training_sessions")
          .select("id,session_date,start_time,end_time,age_group_id,training_group_id")
          .order("session_date", { ascending: false }),
        supabase
          .from("players")
          .select("id,full_name,age_group_id,training_group_id")
          .eq("status", "aktif")
          .order("full_name"),
        supabase.from("age_groups").select("id,name").order("sort_order"),
        supabase.from("training_groups").select("id,name").order("name"),
      ]);
      const error =
        sessionResult.error ?? playerResult.error ?? groupResult.error ?? trainingGroupResult.error;
      setLoadError(error ? messageError(error, "Data absensi gagal dimuat") : "");
      setSessions(sessionResult.data ?? []);
      setPlayers(playerResult.data ?? []);
      setGroups(groupResult.data ?? []);
      setTrainingGroups(trainingGroupResult.data ?? []);
    })();
  }, []);

  useEffect(() => {
    if (!sessionId) return;
    void supabase
      .from("attendance")
      .select("player_id,status,note")
      .eq("session_id", sessionId)
      .then((result) => {
        setAttendanceLoadError(
          result.error ? messageError(result.error, "Riwayat absensi gagal dimuat") : "",
        );
        const restored: Record<
          string,
          { status: "hadir" | "izin" | "sakit" | "alpa"; note: string }
        > = {};
        for (const row of result.data ?? []) {
          if (
            row.status === "hadir" ||
            row.status === "izin" ||
            row.status === "sakit" ||
            row.status === "alpa"
          ) {
            restored[row.player_id] = { status: row.status, note: row.note };
          }
        }
        setStatuses(restored);
      });
  }, [sessionId]);

  const selected = sessions.find((session) => session.id === sessionId);
  const visiblePlayers = selected
    ? players.filter(
        (player) =>
          player.age_group_id === selected.age_group_id &&
          (!selected.training_group_id || player.training_group_id === selected.training_group_id),
      )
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

  function markAllPresent() {
    setStatuses((current) => {
      const next = { ...current };
      for (const player of visiblePlayers) {
        next[player.id] = { status: "hadir", note: current[player.id]?.note ?? "" };
      }
      return next;
    });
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
        {loadError ? <p className="mb-4 text-sm text-destructive">{loadError}</p> : null}
        <Field label="Sesi latihan" htmlFor="attendance_session">
          <select
            id="attendance_session"
            value={sessionId}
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
                session.session_date,
                groupName,
                trainingGroupName,
                `${session.start_time.slice(0, 5)}-${session.end_time.slice(0, 5)}`,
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
        {attendanceLoadError ? (
          <p className="mt-3 text-sm text-destructive">{attendanceLoadError}</p>
        ) : null}
        {visiblePlayers.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={markAllPresent}>
              Tandai semua hadir
            </Button>
            <Button onClick={() => void saveAttendance()}>
              {admin ? "Simpan absensi" : "Simpan absensi"}
            </Button>
          </div>
        ) : null}
        {notice ? <p className="mt-4 rounded-md bg-primary/5 p-3 text-sm">{notice}</p> : null}
      </CardContent>
    </Card>
  );
}

export function AssessmentModule() {
  const [players, setPlayers] = useState<Array<{ id: string; full_name: string }>>([]);
  const [assessments, setAssessments] = useState<
    Array<{
      id: string;
      player_id: string;
      period: string;
      teknik: number;
      fisik: number;
      taktik: number;
      sikap: number;
      note: string;
    }>
  >([]);
  const [editingId, setEditingId] = useState("");
  const [busy, setBusy] = useState(false);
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

  async function loadAssessments() {
    const result = await supabase
      .from("assessments")
      .select("id,player_id,period,teknik,fisik,taktik,sikap,note")
      .order("created_at", { ascending: false });
    if (result.error) {
      setNotice(messageError(result.error, "Daftar rapor gagal dimuat"));
      return;
    }
    setAssessments(result.data ?? []);
  }

  useEffect(() => {
    void Promise.all([
      supabase
        .from("players")
        .select("id,full_name")
        .eq("status", "aktif")
        .order("full_name")
        .then((result) => setPlayers(result.data ?? [])),
      loadAssessments(),
    ]);
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const values = {
      player_id: form.player_id,
      period: form.period,
      teknik: form.teknik,
      fisik: form.fisik,
      taktik: form.taktik,
      sikap: form.sikap,
      note: form.note,
    };
    const result = editingId
      ? await supabase.from("assessments").update(values).eq("id", editingId)
      : await supabase.from("assessments").insert(values);
    setNotice(
      result.error
        ? messageError(result.error, "Rapor gagal disimpan")
        : editingId
          ? "Rapor berhasil diperbarui"
          : "Rapor perkembangan tersimpan",
    );
    setBusy(false);
    if (!result.error) {
      setForm({ player_id: "", period: "Semester 1 2026", teknik: 70, fisik: 70, taktik: 70, sikap: 70, note: "" });
      setEditingId("");
      await loadAssessments();
    }
  }

  async function removeAssessment(id: string) {
    setBusy(true);
    const { error } = await supabase.from("assessments").delete().eq("id", id);
    setNotice(error ? messageError(error, "Rapor gagal dihapus") : "Rapor berhasil dihapus");
    setBusy(false);
    if (!error) await loadAssessments();
  }

  const assessmentColumns: DataTableColumn<(typeof assessments)[number]>[] = [
    {
      id: "player",
      header: "Pemain",
      cell: (assessment) => players.find((player) => player.id === assessment.player_id)?.full_name ?? "Pemain",
      sortValue: (assessment) => players.find((player) => player.id === assessment.player_id)?.full_name ?? "",
    },
    { id: "period", header: "Periode", cell: (assessment) => assessment.period, sortValue: (assessment) => assessment.period },
    {
      id: "scores",
      header: "Nilai",
      cell: (assessment) => `Teknik ${assessment.teknik} · Fisik ${assessment.fisik} · Taktik ${assessment.taktik} · Sikap ${assessment.sikap}`,
    },
  ];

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
          <div className="sm:col-span-2">
            <Button type="submit" disabled={!form.player_id || busy}>
              {busy ? "Menyimpan..." : editingId ? "Simpan perubahan" : "Simpan rapor"}
            </Button>
            {editingId ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEditingId("");
                  setForm({ player_id: "", period: "Semester 1 2026", teknik: 70, fisik: 70, taktik: 70, sikap: 70, note: "" });
                }}
              >
                Batal ubah
              </Button>
            ) : null}
          </div>
        </form>
        {notice ? <p className="mt-4 rounded-md bg-primary/5 p-3 text-sm">{notice}</p> : null}
        <div className="mt-6">
          <DataTable
            rows={assessments}
            rowKey={(assessment) => assessment.id}
            columns={assessmentColumns}
            rowSearchText={(assessment) => `${assessment.period} ${assessment.note} ${players.find((player) => player.id === assessment.player_id)?.full_name ?? ""}`}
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
                <p className="font-semibold">{players.find((player) => player.id === assessment.player_id)?.full_name ?? "Pemain"}</p>
                <p>{assessment.period}</p>
                <p className="text-muted-foreground">Teknik {assessment.teknik} · Fisik {assessment.fisik} · Taktik {assessment.taktik} · Sikap {assessment.sikap}</p>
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

export function PaymentGatewayModule() {
  const [config, setConfig] = useState<PaymentGatewayConfig>(DEFAULT_PAYMENT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [connectionStatus, setConnectionStatus] = useState<
    "belum_diuji" | "siap" | "perlu_api_key"
  >("belum_diuji");

  useEffect(() => {
    void (async () => {
      setLoading(true);
      const { data, error } = await supabase.storage
        .from("private-files")
        .download("payment-gateway/settings.json");
      if (!error && data) {
        try {
          const saved = JSON.parse(await data.text()) as Partial<PaymentGatewayConfig>;
          setConfig({ ...DEFAULT_PAYMENT_CONFIG, ...saved });
        } catch {
          setNotice("Konfigurasi gateway tidak dapat dibaca dan menggunakan nilai awal.");
        }
      }
      setLoading(false);
    })();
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

    const next: PaymentGatewayConfig = {
      ...config,
      merchant_id: config.merchant_id.trim(),
      client_key: config.client_key.trim(),
      qris_url: config.qris_url.trim(),
      va_prefix: config.va_prefix.trim(),
      callback_url:
        config.callback_url.trim() ||
        (typeof window !== "undefined" ? `${window.location.origin}/api/public/payments/callback` : ""),
      webhook_url:
        config.webhook_url.trim() ||
        (typeof window !== "undefined" ? `${window.location.origin}/api/public/payments/webhook` : ""),
      updated_at: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(next, null, 2)], { type: "application/json" });
    const { error } = await supabase.storage
      .from("private-files")
      .upload("payment-gateway/settings.json", blob, {
        contentType: "application/json",
        upsert: true,
      });

    if (error) {
      setNotice(messageError(error, "Pengaturan gateway gagal disimpan"));
    } else {
      setConfig(next);
      setConnectionStatus("belum_diuji");
      setNotice(
        "Pengaturan gateway tersimpan. Belum ada transaksi yang diproses sampai integrasi API dan webhook aktif.",
      );
    }
    setBusy(false);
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

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings2 className="size-5 text-primary" />
            Payment Gateway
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
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState("all");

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
      { onConflict: "player_id,period", ignoreDuplicates: true },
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

  async function openInvoiceProof(path: string | null) {
    if (!path) return;
    const url = await signedUrl(path);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }

  const invoiceColumns: DataTableColumn<(typeof invoices)[number]>[] = [
    {
      id: "player",
      header: "Pemain",
      cell: (invoice) => players.find((player) => player.id === invoice.player_id)?.full_name ?? "Pemain",
      sortValue: (invoice) => players.find((player) => player.id === invoice.player_id)?.full_name ?? "",
    },
    { id: "period", header: "Periode", cell: (invoice) => bulan(invoice.period), sortValue: (invoice) => invoice.period },
    { id: "amount", header: "Nominal", cell: (invoice) => rupiah(invoice.amount), sortValue: (invoice) => invoice.amount },
    {
      id: "status",
      header: "Status",
      cell: (invoice) => FEE_STATUS_LABEL[invoice.status] ?? invoice.status,
      sortValue: (invoice) => FEE_STATUS_LABEL[invoice.status] ?? invoice.status,
    },
    {
      id: "proof_path",
      header: "Bukti",
      cell: (invoice) => invoice.proof_path ? (
        <Button size="sm" variant="outline" onClick={() => void openInvoiceProof(invoice.proof_path)}>
          Lihat bukti
        </Button>
      ) : "-",
    },
  ];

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
          <DataTable
            rows={invoices}
            rowKey={(invoice) => invoice.id}
            columns={invoiceColumns}
            rowSearchText={(invoice) => `${players.find((player) => player.id === invoice.player_id)?.full_name ?? ""} ${invoice.period} ${invoice.status}`}
            searchPlaceholder="Cari pemain atau periode tagihan"
            filters={[
              {
                id: "status",
                label: "Status tagihan",
                value: invoiceStatusFilter,
                onChange: setInvoiceStatusFilter,
                options: [
                  { value: "all", label: "Semua status" },
                  { value: "belum_bayar", label: "Belum bayar" },
                  { value: "menunggu_verifikasi", label: "Menunggu verifikasi" },
                  { value: "lunas", label: "Lunas" },
                ],
              },
            ]}
            primaryActions={(invoice) => [
              {
                label: "Tandai lunas",
                disabled: invoice.status === "lunas",
                onSelect: () => void verify(invoice.id, "lunas"),
              },
            ]}
            actions={(invoice) => [
              {
                label: "Batalkan pembayaran",
                disabled: invoice.status === "belum_bayar",
                destructive: true,
                confirm: {
                  title: "Batalkan status pembayaran?",
                  description: "Status tagihan akan dikembalikan menjadi belum bayar.",
                  confirmLabel: "Batalkan pembayaran",
                },
                onSelect: () => void verify(invoice.id, "belum_bayar"),
              },
            ]}
            mobileCard={(invoice) => (
              <div className="space-y-1 text-sm">
                <p className="font-semibold">{players.find((player) => player.id === invoice.player_id)?.full_name ?? "Pemain"}</p>
                <p>{bulan(invoice.period)} · {rupiah(invoice.amount)}</p>
                <p className="text-muted-foreground">{FEE_STATUS_LABEL[invoice.status] ?? invoice.status}</p>
              </div>
            )}
            emptyTitle="Belum ada tagihan"
            emptyDescription="Tagihan yang dibuat akan muncul di tabel ini."
          />
          {notice ? <p className="mt-4 rounded-md bg-primary/5 p-3 text-sm">{notice}</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}

export function ParentModule({ parentId }: { parentId: string }) {
  const [bankInfo, setBankInfo] = useState("");
  const [data, setData] = useState<{
    children: Array<{ id: string; full_name: string; age_group_id: string | null }>;
    groups: Array<{ id: string; name: string }>;
    sessions: Array<{
      id: string;
      session_date: string;
      start_time: string;
      end_time: string;
      location: string;
      topic: string;
    }>;
    matches: Array<{
      id: string;
      age_group_id: string;
      match_date: string;
      kickoff_time: string;
      type: string;
      competition: string;
      opponent: string;
      venue: string;
    }>;
    matchLineups: Array<{
      id: string;
      match_id: string;
      player_id: string;
      role: string;
      position: string;
      is_captain: boolean;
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
  }>({
    children: [],
    groups: [],
    sessions: [],
    matches: [],
    matchLineups: [],
    attendance: [],
    assessments: [],
    invoices: [],
  });
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const [relation, settings] = await Promise.all([
      supabase.from("parent_players").select("player_id").eq("parent_id", parentId),
      supabase.from("site_settings").select("bank_info").eq("id", true).maybeSingle(),
    ]);
    setBankInfo(settings.data?.bank_info ?? "");
    if (relation.error) setNotice(messageError(relation.error, "Data anak gagal dimuat"));
    const ids = (relation.data ?? []).map((row) => row.player_id);
    if (ids.length === 0) {
      setData({
        children: [],
        groups: [],
        sessions: [],
        matches: [],
        matchLineups: [],
        attendance: [],
        assessments: [],
        invoices: [],
      });
      return;
    }
    const children = await supabase
      .from("players")
      .select("id,full_name,age_group_id")
      .in("id", ids);
    const childRows = children.data ?? [];
    const groupIds = [
      ...new Set(childRows.map((row) => row.age_group_id).filter(Boolean)),
    ] as string[];
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const [attendance, assessments, invoices, groups, sessions, matches, matchLineups] =
      await Promise.all([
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
        groupIds.length
          ? supabase.from("age_groups").select("id,name").in("id", groupIds)
          : Promise.resolve({ data: [], error: null }),
        groupIds.length
          ? supabase
              .from("training_sessions")
              .select("id,session_date,start_time,end_time,location,topic,age_group_id")
              .in("age_group_id", groupIds)
              .order("session_date", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
        groupIds.length
          ? supabase
              .from("matches")
              .select("id,age_group_id,match_date,kickoff_time,type,competition,opponent,venue")
              .in("age_group_id", groupIds)
              .eq("status", "dijadwalkan")
              .gte("match_date", today)
              .order("match_date")
              .order("kickoff_time")
              .limit(8)
          : Promise.resolve({ data: [], error: null }),
        supabase
          .from("match_lineups")
          .select("id,match_id,player_id,role,position,is_captain")
          .in("player_id", ids),
      ]);
    setData({
      children: childRows,
      groups: groups.data ?? [],
      sessions: sessions.data ?? [],
      matches: matches.data ?? [],
      matchLineups: matchLineups.data ?? [],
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
    let path: string | null = null;
    try {
      path = await uploadPrivate(`fees/${invoiceId}`, "bukti", file);
      const { data, error } = await supabase.rpc("submit_fee_proof", {
        _invoice_id: invoiceId,
        _path: path,
      });
      if (error || data !== true) {
        await cleanupFeeProof({ data: { invoiceId, path } });
        setNotice("Bukti pembayaran gagal dikirim");
      } else {
        setNotice("Bukti pembayaran dikirim untuk diverifikasi");
      }
      await load();
    } catch (error) {
      if (path) await cleanupFeeProof({ data: { invoiceId, path } });
      setNotice(messageError(error, "Bukti pembayaran gagal dikirim"));
    }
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
          {data.children.length ? (
            <div className="flex flex-wrap gap-2">
              {data.children.map((child) => (
                <span key={child.id} className="rounded-md border px-3 py-2 text-sm">
                  {child.full_name}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Belum ada pemain yang tertaut ke akun ini. Hubungi admin untuk menautkan data anak.
            </p>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="size-5 text-primary" />
            Pertandingan anak berikutnya
          </CardTitle>
        </CardHeader>
        <CardContent>
          {data.matches.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {data.matches.map((match) => {
                const matchLineups = data.matchLineups.filter(
                  (lineup) => lineup.match_id === match.id,
                );
                return (
                  <div key={match.id} className="rounded-md border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">SSB Astro M.E · {match.opponent}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {tanggal(match.match_date, "d MMM yyyy")} ·{" "}
                          {match.kickoff_time.slice(0, 5)} ·{" "}
                          {match.venue || "Tempat belum ditentukan"}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {data.groups.find((group) => group.id === match.age_group_id)?.name ??
                            "Kelompok umur"}{" "}
                          · {match.type === "resmi" ? "Resmi" : "Uji coba"}
                        </p>
                      </div>
                    </div>
                    {matchLineups.length ? (
                      <div className="mt-3 border-t pt-3">
                        <p className="text-xs font-semibold uppercase text-primary">
                          Anak masuk susunan
                        </p>
                        <div className="mt-2 grid gap-2">
                          {matchLineups.map((lineup) => (
                            <p key={lineup.id} className="text-sm">
                              <strong>
                                {
                                  data.children.find((child) => child.id === lineup.player_id)
                                    ?.full_name
                                }
                              </strong>
                              <span className="text-muted-foreground">
                                {` · ${lineup.role === "inti" ? "Pemain inti" : "Cadangan"}${lineup.position ? ` · ${lineup.position}` : ""}${lineup.is_captain ? " · Kapten" : ""}`}
                              </span>
                            </p>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="mt-3 border-t pt-3 text-sm text-muted-foreground">
                        Belum masuk susunan tim.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Belum ada pertandingan mendatang untuk kelompok anak.
            </p>
          )}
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
              {data.children.map((child) => {
                const summary = attendanceSummary(
                  data.attendance
                    .filter((row) => row.player_id === child.id)
                    .map((row) => row.status),
                );
                return (
                  <div key={child.id} className="mb-3 text-sm">
                    <p className="font-medium">{child.full_name} · Kehadiran {summary.persenHadir}%</p>
                    <p className="text-muted-foreground">
                      {ATTENDANCE_LABEL.hadir} {summary.hadir}/{summary.total} · {ATTENDANCE_LABEL.izin} {summary.izin} · {ATTENDANCE_LABEL.sakit} {summary.sakit} · {ATTENDANCE_LABEL.alpa} {summary.alpa}
                    </p>
                  </div>
                );
              })}
              {data.children.length > 0 && data.attendance.length === 0 ? (
                <p className="text-sm text-muted-foreground">Belum ada data absensi.</p>
              ) : null}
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
          {bankInfo ? (
            <p className="mb-4 rounded-md bg-muted p-4 text-sm whitespace-pre-line">{bankInfo}</p>
          ) : null}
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
                    {bulan(invoice.period)} · {rupiah(invoice.amount)} · {FEE_STATUS_LABEL[invoice.status] ?? invoice.status}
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
