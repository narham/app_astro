import { useEffect, useState, type FormEvent } from "react";
import { Newspaper } from "lucide-react";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { checkFile, uploadPublic } from "@/lib/files";
import { slugify } from "@/lib/format";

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
    Array<{
      id: string;
      title: string;
      description: string;
      event_date: string;
      cover_url: string | null;
    }>
  >([]);
  const [photos, setPhotos] = useState<
    Array<{ id: string; album_id: string; url: string; path: string | null; caption: string }>
  >([]);
  const [editingPost, setEditingPost] = useState<(typeof posts)[number] | null>(null);
  const [editingAlbum, setEditingAlbum] = useState<(typeof albums)[number] | null>(null);
  const [busy, setBusy] = useState("");
  const [selectedAlbumId, setSelectedAlbumId] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  async function load() {
    setLoading(true);
    setLoadError("");
    try {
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
      const error =
        settingsResult.error ?? postsResult.error ?? albumsResult.error ?? photosResult.error;
      if (error) throw error;
      if (settingsResult.data) setSettings(settingsResult.data);
      setPosts(postsResult.data ?? []);
      setAlbums(albumsResult.data ?? []);
      setPhotos(photosResult.data ?? []);
    } catch (error) {
      setLoadError(messageError(error, "Konten gagal dimuat."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-muted-foreground">Memuat konten...</CardContent>
      </Card>
    );
  }

  if (loadError) {
    return (
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-6">
          <p role="alert" className="text-sm text-destructive">
            {loadError}
          </p>
          <Button type="button" variant="outline" onClick={() => void load()}>
            Coba lagi
          </Button>
        </CardContent>
      </Card>
    );
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("settings");
    setNotice("");
    const data = new FormData(event.currentTarget);
    const registrationFee = Number(data.get("registration_fee") ?? 0);
    const monthlyFee = Number(data.get("monthly_fee") ?? 0);
    if (
      !Number.isSafeInteger(registrationFee) ||
      registrationFee < 0 ||
      !Number.isSafeInteger(monthlyFee) ||
      monthlyFee < 0
    ) {
      setNotice("Nominal biaya harus berupa bilangan bulat nol atau lebih.");
      setBusy("");
      return;
    }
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
        registration_fee: registrationFee,
        monthly_fee: monthlyFee,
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
        published_at: published ? (editingPost?.published_at ?? new Date().toISOString()) : null,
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
        published_at: published ? (post.published_at ?? new Date().toISOString()) : null,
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
        ...albumPhotos.flatMap((photo) => (photo.path ? [photo.path] : [])),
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
      const { error: storageError } = await supabase.storage
        .from("public-media")
        .remove([photo.path]);
      if (storageError)
        setNotice("Foto dihapus dari album, tetapi berkas media gagal dibersihkan.");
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
    const invalidFile = files
      .map((file) => ({ file, error: checkFile(file, false) }))
      .find((entry) => entry.error);
    if (invalidFile?.error) {
      setNotice(`${invalidFile.file.name}: ${invalidFile.error}`);
      setBusy("");
      return;
    }

    let pendingPath: string | null = null;
    let failedFileName = "";
    const uploadedFileNames: string[] = [];
    try {
      for (const file of files) {
        failedFileName = file.name;
        const uploaded = await uploadPublic(`gallery/${selectedAlbumId}`, file);
        pendingPath = uploaded.path;
        const { error } = await supabase.from("gallery_photos").insert({
          album_id: selectedAlbumId,
          url: uploaded.url,
          path: uploaded.path,
          caption: "",
        });
        if (error) throw error;
        pendingPath = null;
        uploadedFileNames.push(file.name);
      }
      setNotice(`${files.length} foto berhasil ditambahkan ke album.`);
      form.reset();
      await load();
    } catch (error) {
      if (pendingPath) {
        await supabase.from("gallery_photos").delete().eq("path", pendingPath);
        await supabase.storage.from("public-media").remove([pendingPath]);
      }
      const failureMessage = messageError(error, "Foto gagal diunggah atau disimpan.");
      if (uploadedFileNames.length) {
        form.reset();
        setNotice(
          `${uploadedFileNames.length} dari ${files.length} foto berhasil disimpan. Gagal pada ${failedFileName}: ${failureMessage} Pilih ulang hanya foto yang belum berhasil.`,
        );
        await load();
      } else {
        setNotice(`${failedFileName ? `${failedFileName}: ` : ""}${failureMessage}`);
      }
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
                step="1"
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
                step="1"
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
              <Textarea
                id="post_excerpt"
                name="excerpt"
                defaultValue={editingPost?.excerpt}
                required
              />
            </Field>
            <Field label="Isi berita" htmlFor="post_content">
              <Textarea
                id="post_content"
                name="content"
                defaultValue={editingPost?.content}
                rows={8}
                required
              />
            </Field>
            <Field label="Sampul berita" htmlFor="post_cover">
              <Input id="post_cover" name="cover" type="file" accept="image/*" />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="published"
                defaultChecked={editingPost?.published ?? true}
              />{" "}
              Publikasikan
            </label>
            <Button type="submit" disabled={busy === "post"}>
              {busy === "post"
                ? "Menyimpan..."
                : editingPost
                  ? "Simpan perubahan"
                  : "Tambah berita"}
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
              <Input
                id="album_description"
                name="description"
                defaultValue={editingAlbum?.description}
              />
            </Field>
            <Field label="Tanggal" htmlFor="album_date">
              <Input
                id="album_date"
                name="event_date"
                type="date"
                defaultValue={editingAlbum?.event_date}
                required
              />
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
              <div
                key={album.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-sm"
              >
                <button
                  type="button"
                  className="text-left"
                  onClick={() => setSelectedAlbumId(album.id)}
                >
                  <strong>{album.title}</strong>
                  <span className="ml-2 text-muted-foreground">{album.event_date}</span>
                </button>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditingAlbum(album)}>
                    Ubah
                  </Button>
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
                {photos
                  .filter((photo) => photo.album_id === selectedAlbumId)
                  .map((photo) => (
                    <div key={photo.id} className="overflow-hidden rounded-sm border">
                      <img
                        src={photo.url}
                        alt={photo.caption || "Foto dokumentasi"}
                        className="aspect-[4/3] w-full object-cover"
                      />
                      <div className="p-2">
                        <Button size="sm" variant="outline" onClick={() => void deletePhoto(photo)}>
                          Hapus foto
                        </Button>
                      </div>
                    </div>
                  ))}
                {photos.filter((photo) => photo.album_id === selectedAlbumId).length === 0 ? (
                  <p className="col-span-full text-sm text-muted-foreground">
                    Belum ada foto di album ini.
                  </p>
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
