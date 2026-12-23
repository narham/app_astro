import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Newspaper,
  Plus,
  QrCode,
  Settings2,
  Trophy,
  Users,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { uploadPrivate, uploadPublic, signedUrl, checkFile } from "@/lib/files";
import { rupiah, slugify, bulan, tanggal } from "@/lib/format";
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
    }>
  >([]);
  const [albums, setAlbums] = useState<
    Array<{ id: string; title: string; description: string; event_date: string }>
  >([]);
  const [busy, setBusy] = useState("");
  const [selectedAlbumId, setSelectedAlbumId] = useState("");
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
    if (!result.error) await load();
  }

  async function savePost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("post");
    setNotice("");
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title") ?? "").trim();
    const coverFile = data.get("cover") as File | null;
    let coverUrl: string | null = null;
    if (coverFile && coverFile.size > 0) {
      const fileError = checkFile(coverFile, false);
      if (fileError) {
        setNotice(fileError);
        setBusy("");
        return;
      }
      const uploaded = await uploadPublic("posts", coverFile);
      coverUrl = uploaded.url;
    }
    const result = await supabase.from("posts").insert({
      title,
      slug: slugify(title),
      excerpt: String(data.get("excerpt") ?? ""),
      content: String(data.get("content") ?? ""),
      cover_url: coverUrl,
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
    const coverFile = data.get("cover") as File | null;
    let coverUrl: string | null = null;
    if (coverFile && coverFile.size > 0) {
      const fileError = checkFile(coverFile, false);
      if (fileError) {
        setNotice(fileError);
        setBusy("");
        return;
      }
      coverUrl = (await uploadPublic("albums", coverFile)).url;
    }
    const result = await supabase.from("gallery_albums").insert({
      title: String(data.get("title") ?? ""),
      description: String(data.get("description") ?? ""),
      event_date: String(data.get("event_date") ?? ""),
      cover_url: coverUrl,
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

  async function savePhotos(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    for (const file of files) {
      const fileError = checkFile(file, false);
      if (fileError) {
        setNotice(fileError);
        setBusy("");
        return;
      }
      const uploaded = await uploadPublic(`gallery/${selectedAlbumId}`, file);
      await supabase
        .from("gallery_photos")
        .insert({ album_id: selectedAlbumId, url: uploaded.url, path: uploaded.path, caption: "" });
    }
    setNotice(`${files.length} foto berhasil ditambahkan ke album.`);
    setBusy("");
    event.currentTarget.reset();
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
            <Field label="Sampul berita" htmlFor="post_cover">
              <Input id="post_cover" name="cover" type="file" accept="image/*" />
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
            <Field label="Sampul album" htmlFor="album_cover">
              <Input id="album_cover" name="cover" type="file" accept="image/*" />
            </Field>
            <Button type="submit" disabled={busy === "album"}>
              Tambah
            </Button>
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
  const [notice, setNotice] = useState("");

  async function load() {
    const [groupResult, playerResult, profileResult, relationResult, roleResult] =
      await Promise.all([
        supabase.from("age_groups").select("id,name,description").order("sort_order"),
        supabase
          .from("players")
          .select(
            "id,full_name,birth_date,birth_place,gender,position,jersey_number,photo_path,public_photo_path,age_group_id,address,school,status,joined_at",
          )
          .order("full_name"),
        supabase.from("profiles").select("id,full_name,email,phone").eq("status", "active"),
        supabase.from("parent_players").select("id,parent_id,player_id"),
        supabase.from("user_roles").select("user_id,role"),
      ]);
    const playerRows = playerResult.data ?? [];
    setGroups(groupResult.data ?? []);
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
      age_group_id: String(data.get("age_group_id") || "") || null,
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
    await supabase.from("parent_players").delete().eq("id", id);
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

      <Card>
        <CardHeader>
          <CardTitle>Tautan orang tua-pemain</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              id="parent"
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
              onClick={() => {
                const parentId = (document.getElementById("parent") as HTMLSelectElement).value;
                const playerId = (document.getElementById("child") as HTMLSelectElement).value;
                void assignParent(parentId, playerId);
              }}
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
    Array<{
      id: string;
      session_date: string;
      start_time: string;
      end_time: string;
      age_group_id: string;
    }>
  >([]);
  const [groups, setGroups] = useState<Array<{ id: string; name: string }>>([]);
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
      const [sessionResult, playerResult, groupResult] = await Promise.all([
        supabase
          .from("training_sessions")
          .select("id,session_date,start_time,end_time,age_group_id")
          .order("session_date", { ascending: false }),
        supabase
          .from("players")
          .select("id,full_name,age_group_id")
          .eq("status", "aktif")
          .order("full_name"),
        supabase.from("age_groups").select("id,name").order("sort_order"),
      ]);
      setSessions(sessionResult.data ?? []);
      setPlayers(playerResult.data ?? []);
      setGroups(groupResult.data ?? []);
    })();
  }, []);

  useEffect(() => {
    if (!sessionId) return;
    void supabase
      .from("attendance")
      .select("player_id,status,note")
      .eq("session_id", sessionId)
      .then((result) => {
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
            {sessions.map((session) => {
              const groupName =
                groups.find((group) => group.id === session.age_group_id)?.name ?? "Kelompok";
              return (
                <option key={session.id} value={session.id}>
                  {session.session_date} · {groupName} · {session.start_time.slice(0, 5)}-
                  {session.end_time.slice(0, 5)}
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
        (typeof window !== "undefined" ? `${window.location.origin}/api/payments/callback` : ""),
      webhook_url:
        config.webhook_url.trim() ||
        (typeof window !== "undefined" ? `${window.location.origin}/api/payments/webhook` : ""),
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
      "Konfigurasi dasar siap. Uji bayar dan webhook tetap membutuhkan koneksi penyedia serta Server Key di Lovable Secrets.",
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
                  placeholder="https://domain-ssb/api/payments/callback"
                />
              </Field>
              <Field label="URL webhook penyedia" htmlFor="webhook_url">
                <Input
                  id="webhook_url"
                  value={config.webhook_url}
                  onChange={(event) => updateConfig("webhook_url", event.target.value)}
                  placeholder="https://domain-ssb/api/payments/webhook"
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
              dimasukkan ke modul ini. Simpan di Lovable Secrets dan hubungkan Edge Function
              pembayaran terpisah.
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
                <div className="flex flex-wrap gap-2">
                  {invoice.proof_path ? (
                    <Button
                      size="sm"
                      variant="outline"
                      type="button"
                      onClick={async () => {
                        const proofPath = invoice.proof_path;
                        if (!proofPath) return;
                        const url = await signedUrl(proofPath);
                        if (url) window.open(url, "_blank", "noopener,noreferrer");
                      }}
                    >
                      Lihat bukti
                    </Button>
                  ) : null}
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
    const relation = await supabase
      .from("parent_players")
      .select("player_id")
      .eq("parent_id", parentId);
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
