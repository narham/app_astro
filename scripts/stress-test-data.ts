import { supabaseAdmin } from "../src/integrations/supabase/client.server";

const ageGroupNames = ["U-8", "U-10", "U-12", "U-14", "U-16"];
const playersPerGroup = 100;
const parentCount = ageGroupNames.length * playersPerGroup;
const coachCount = 20;
const applicationCount = 100;
const batchSize = 5;
const passwordAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";

type TestUser = { id: string; email: string; role: "orang_tua" | "pelatih" };

function argumentValue(name: string): string | undefined {
  return process.argv.find((argument) => argument.startsWith(`${name}=`))?.slice(name.length + 1);
}

function newRunId(): string {
  const timestamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  return `${timestamp}-${crypto.randomUUID().slice(0, 8)}`;
}

function makePassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (byte) => passwordAlphabet[byte % passwordAlphabet.length]).join("");
}

function playerName(runId: string, index: number): string {
  return `[STRESS ${runId}] Pemain ${String(index + 1).padStart(4, "0")}`;
}

function birthDateForGroup(groupName: string, index: number): string {
  const yearRanges: Record<string, [number, number]> = {
    "U-8": [2018, 2020],
    "U-10": [2016, 2017],
    "U-12": [2014, 2015],
    "U-14": [2012, 2013],
    "U-16": [2010, 2011],
  };
  const [firstYear, lastYear] = yearRanges[groupName] ?? [2015, 2016];
  const year = firstYear + (index % (lastYear - firstYear + 1));
  const month = String((index % 12) + 1).padStart(2, "0");
  const day = String((index % 27) + 1).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function forEachBatch<T, Result>(
  items: T[],
  size: number,
  operation: (item: T) => Promise<Result>,
): Promise<Result[]> {
  const results: Result[] = [];
  for (let offset = 0; offset < items.length; offset += size) {
    const batch = items.slice(offset, offset + size);
    const settled = await Promise.allSettled(batch.map(operation));
    const failure = settled.find((result) => result.status === "rejected");
    if (failure?.status === "rejected") throw failure.reason;
    for (const result of settled) {
      if (result.status === "fulfilled") results.push(result.value);
    }
    console.log(`Memproses ${Math.min(offset + size, items.length)}/${items.length}`);
  }
  return results;
}

function assertTarget(): string {
  const url = process.env["SUPABASE_URL"];
  const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? process.env["SUPABASE_SECRET_KEY"];
  const expectedRef = process.env["STRESS_TEST_PROJECT_REF"];
  const confirmedRef = argumentValue("--confirm-project-ref");

  if (!url || !serviceKey) {
    throw new Error("SUPABASE_URL dan service role/secret key wajib tersedia di environment.");
  }
  if (!expectedRef || confirmedRef !== expectedRef) {
    throw new Error(
      "Set STRESS_TEST_PROJECT_REF dan ulangi dengan --confirm-project-ref=<ref-yang-sama>.",
    );
  }

  const hostname = new URL(url).hostname;
  if (hostname.endsWith(".supabase.co") && hostname.split(".")[0] !== expectedRef) {
    throw new Error("Project ref pada SUPABASE_URL tidak cocok dengan ref yang dikonfirmasi.");
  }
  console.log(`Target project ref dikonfirmasi: ${expectedRef} (${hostname})`);
  return expectedRef;
}

function assertRunId(runId: string): void {
  if (!/^[a-zA-Z0-9-]{1,48}$/.test(runId)) {
    throw new Error(
      "Run ID hanya boleh berisi huruf, angka, dan tanda hubung (maksimal 48 karakter).",
    );
  }
}

async function cleanupRun(runId: string): Promise<void> {
  assertRunId(runId);
  console.log(`Membersihkan data run ${runId}...`);

  const [{ data: parents, error: parentError }, { data: coaches, error: coachError }] =
    await Promise.all([
      supabaseAdmin
        .from("profiles")
        .select("id")
        .like("email", `stress-parent-${runId}-%@example.test`),
      supabaseAdmin
        .from("profiles")
        .select("id")
        .like("email", `stress-coach-${runId}-%@example.test`),
    ]);
  const accountReadFailures = [
    ["akun orang tua", parentError],
    ["akun pelatih", coachError],
  ].flatMap(([label, error]) =>
    error ? [`${label}: ${error.message || error.code || "permintaan gagal"}`] : [],
  );
  if (accountReadFailures.length) {
    throw new Error(`Gagal mencari akun dummy untuk cleanup: ${accountReadFailures.join("; ")}`);
  }

  const { error: playerError } = await supabaseAdmin
    .from("players")
    .delete()
    .like("full_name", `[STRESS ${runId}]%`);
  if (playerError) throw new Error("Gagal menghapus pemain dummy.");

  const { error: applicationError } = await supabaseAdmin
    .from("ppdb_applications")
    .delete()
    .like("reg_code", `PPDB-STRESS-${runId}-%`);
  if (applicationError) throw new Error("Gagal menghapus pendaftar PPDB dummy.");

  const userIds = [...(parents ?? []), ...(coaches ?? [])].map((profile) => profile.id);
  let failedDeletes = 0;
  for (let offset = 0; offset < userIds.length; offset += batchSize) {
    const batch = userIds.slice(offset, offset + batchSize);
    const results = await Promise.allSettled(
      batch.map((userId) => supabaseAdmin.auth.admin.deleteUser(userId)),
    );
    failedDeletes += results.filter(
      (result) =>
        result.status === "rejected" || (result.status === "fulfilled" && result.value.error),
    ).length;
  }
  if (failedDeletes > 0) {
    throw new Error(`Cleanup menyisakan ${failedDeletes} akun yang gagal dihapus.`);
  }
  console.log(
    `Cleanup selesai: ${userIds.length} akun, pemain bertanda run, dan pendaftar PPDB bertanda run.`,
  );
}

async function createTestUsers(
  runId: string,
  password: string,
): Promise<{ parents: TestUser[]; coaches: TestUser[] }> {
  const users = [
    ...Array.from({ length: parentCount }, (_, index) => ({
      role: "orang_tua" as const,
      index,
      email: `stress-parent-${runId}-${String(index + 1).padStart(4, "0")}@example.test`,
      fullName: `Orang Tua Stress ${String(index + 1).padStart(4, "0")}`,
    })),
    ...Array.from({ length: coachCount }, (_, index) => ({
      role: "pelatih" as const,
      index,
      email: `stress-coach-${runId}-${String(index + 1).padStart(3, "0")}@example.test`,
      fullName: `Pelatih Stress ${String(index + 1).padStart(3, "0")}`,
    })),
  ];

  const createdUsers = await forEachBatch(users, batchSize, async (user) => {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: user.email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: user.fullName,
        phone: `0812${String(user.index + 1).padStart(8, "0")}`,
      },
    });
    if (error || !data.user) throw new Error(`Gagal membuat akun dummy ${user.email}.`);
    return { id: data.user.id, email: user.email, role: user.role };
  });

  const parentUsers = createdUsers.filter((user) => user.role === "orang_tua");
  const coachUsers = createdUsers.filter((user) => user.role === "pelatih");
  const userIds = createdUsers.map((user) => user.id);
  const { data: activatedProfiles, error: profileError } = await supabaseAdmin
    .from("profiles")
    .update({ status: "active" })
    .in("id", userIds)
    .select("id");
  if (profileError || activatedProfiles?.length !== userIds.length) {
    throw new Error("Profil akun dummy gagal diaktifkan seluruhnya.");
  }

  const { error: roleError } = await supabaseAdmin
    .from("user_roles")
    .insert(createdUsers.map((user) => ({ user_id: user.id, role: user.role })));
  if (roleError) throw new Error("Gagal memberi peran pada akun dummy.");
  return { parents: parentUsers, coaches: coachUsers };
}

async function seedRun(runId: string): Promise<void> {
  assertRunId(runId);
  const password = makePassword();
  const { data: groups, error: groupError } = await supabaseAdmin
    .from("age_groups")
    .select("id,name,sort_order")
    .order("sort_order");
  if (groupError) throw new Error("Gagal membaca kelompok umur.");

  const groupsByName = new Map((groups ?? []).map((group) => [group.name, group]));
  const missingGroups = ageGroupNames.filter((name) => !groupsByName.has(name));
  if (missingGroups.length) {
    throw new Error(`Kelompok umur wajib tidak ditemukan: ${missingGroups.join(", ")}.`);
  }

  const [existingPlayers, existingApplications, existingParents, existingCoaches] =
    await Promise.all([
      supabaseAdmin
        .from("players")
        .select("id", { count: "exact", head: true })
        .like("full_name", `[STRESS ${runId}]%`),
      supabaseAdmin
        .from("ppdb_applications")
        .select("id", { count: "exact", head: true })
        .like("reg_code", `PPDB-STRESS-${runId}-%`),
      supabaseAdmin
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .like("email", `stress-parent-${runId}-%@example.test`),
      supabaseAdmin
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .like("email", `stress-coach-${runId}-%@example.test`),
    ]);
  const existingRunData = [existingPlayers, existingApplications, existingParents, existingCoaches];
  if (existingRunData.some((result) => result.error || (result.count ?? 0) > 0)) {
    throw new Error("Run ID sudah pernah dipakai atau pemeriksaan duplikasi gagal.");
  }

  const playerRows = ageGroupNames.flatMap((groupName) => {
    const group = groupsByName.get(groupName)!;
    return Array.from({ length: playersPerGroup }, (_, index) => {
      const globalIndex = ageGroupNames.indexOf(groupName) * playersPerGroup + index;
      return {
        full_name: playerName(runId, globalIndex),
        birth_date: birthDateForGroup(groupName, index),
        birth_place: "Makassar",
        gender: (globalIndex % 2 === 0 ? "L" : "P") as "L" | "P",
        position: ["Kiper", "Bek", "Gelandang", "Penyerang"][globalIndex % 4] ?? "Gelandang",
        jersey_number: (index % 99) + 1,
        age_group_id: group.id,
        address: `Alamat uji ${String(globalIndex + 1).padStart(4, "0")}, Makassar`,
        school: `Sekolah Uji ${String((globalIndex % 20) + 1).padStart(2, "0")}`,
        status: globalIndex % 20 === 0 ? ("nonaktif" as const) : ("aktif" as const),
        joined_at: "2026-01-01",
      };
    });
  });

  try {
    const insertedPlayers: Array<{ id: string; full_name: string }> = [];
    for (let offset = 0; offset < playerRows.length; offset += 100) {
      const { data, error } = await supabaseAdmin
        .from("players")
        .insert(playerRows.slice(offset, offset + 100))
        .select("id,full_name");
      if (error || !data) throw new Error("Gagal memasukkan data pemain dummy.");
      insertedPlayers.push(...data);
      console.log(`Pemain: ${insertedPlayers.length}/${playerRows.length}`);
    }

    const { parents, coaches } = await createTestUsers(runId, password);
    const playerIdsByName = new Map(insertedPlayers.map((player) => [player.full_name, player.id]));
    const parentLinks = parents.map((parent, index) => {
      const playerId = playerIdsByName.get(playerName(runId, index));
      if (!playerId) throw new Error(`Pemain untuk akun ${parent.email} tidak ditemukan.`);
      return { parent_id: parent.id, player_id: playerId };
    });

    for (let offset = 0; offset < parentLinks.length; offset += 100) {
      const { error } = await supabaseAdmin
        .from("parent_players")
        .insert(parentLinks.slice(offset, offset + 100));
      if (error) throw new Error("Gagal menautkan akun orang tua dengan pemain.");
    }

    const coachGroups = coaches.map((coach, index) => ({
      coach_id: coach.id,
      age_group_id: groupsByName.get(ageGroupNames[Math.floor(index / 4)] ?? "")!.id,
    }));
    const { error: coachGroupError } = await supabaseAdmin.from("coach_groups").insert(coachGroups);
    if (coachGroupError) throw new Error("Gagal menugaskan kelompok kepada pelatih dummy.");

    const applicationRows = Array.from({ length: applicationCount }, (_, index) => {
      const transfer = index % 2 === 0;
      const paymentStatus = transfer
        ? (["menunggu_verifikasi", "lunas", "belum"] as const)[index % 3]
        : index % 4 === 0
          ? "lunas"
          : "belum";
      return {
        reg_code: `PPDB-STRESS-${runId}-${String(index + 1).padStart(4, "0")}`,
        child_name: `[STRESS ${runId}] Pendaftar ${String(index + 1).padStart(4, "0")}`,
        birth_date: birthDateForGroup(ageGroupNames[index % ageGroupNames.length] ?? "U-12", index),
        birth_place: "Makassar",
        gender: (index % 2 === 0 ? "L" : "P") as "L" | "P",
        position: ["Kiper", "Bek", "Gelandang", "Penyerang"][index % 4] ?? "Gelandang",
        school: `Sekolah Pendaftar ${(index % 20) + 1}`,
        address: `Alamat pendaftar ${index + 1}, Makassar`,
        parent_name: `Orang Tua Pendaftar ${String(index + 1).padStart(4, "0")}`,
        parent_email: `stress-ppdb-${runId}-${String(index + 1).padStart(4, "0")}@example.test`,
        parent_phone: `0813${String(index + 1).padStart(8, "0")}`,
        payment_method: (transfer ? "transfer" : "langsung") as "transfer" | "langsung",
        payment_status: paymentStatus,
        status: "baru" as const,
      };
    });
    const { error: applicationError } = await supabaseAdmin
      .from("ppdb_applications")
      .insert(applicationRows);
    if (applicationError) throw new Error("Gagal memasukkan pendaftar PPDB dummy.");

    console.log(`Run ID: ${runId}`);
    console.log(`Pemain: ${insertedPlayers.length} (100 per kelompok usia)`);
    console.log(`Akun orang tua: ${parents.length}; akun pelatih: ${coaches.length}`);
    console.log(`Pendaftar PPDB: ${applicationRows.length}`);
    console.log(`Kata sandi bersama akun dummy: ${password}`);
    console.log(
      `Bersihkan setelah pengujian: bun run stress:cleanup -- --run-id=${runId} --confirm-project-ref=${process.env["STRESS_TEST_PROJECT_REF"]}`,
    );
  } catch (error) {
    console.error("Seed gagal; mencoba membersihkan data parsial.");
    try {
      await cleanupRun(runId);
    } catch (cleanupError) {
      console.error(
        cleanupError instanceof Error ? cleanupError.message : "Cleanup otomatis gagal.",
      );
    }
    throw error;
  }
}

async function verifyRun(runId: string): Promise<void> {
  assertRunId(runId);
  const [playersResult, parentsResult, coachesResult, applicationsResult, groupsResult] =
    await Promise.all([
      supabaseAdmin
        .from("players")
        .select("id,age_group_id")
        .like("full_name", `[STRESS ${runId}]%`),
      supabaseAdmin
        .from("profiles")
        .select("id")
        .like("email", `stress-parent-${runId}-%@example.test`),
      supabaseAdmin
        .from("profiles")
        .select("id")
        .like("email", `stress-coach-${runId}-%@example.test`),
      supabaseAdmin
        .from("ppdb_applications")
        .select("id", { count: "exact", head: true })
        .like("reg_code", `PPDB-STRESS-${runId}-%`),
      supabaseAdmin.from("age_groups").select("id,name"),
    ]);
  const readFailures = [
    ["pemain", playersResult.error],
    ["akun orang tua", parentsResult.error],
    ["akun pelatih", coachesResult.error],
    ["pendaftar PPDB", applicationsResult.error],
    ["kelompok umur", groupsResult.error],
  ].flatMap(([label, error]) =>
    error ? [`${label}: ${error.message || error.code || "permintaan gagal"}`] : [],
  );
  if (readFailures.length) {
    throw new Error(`Gagal membaca data untuk verifikasi run: ${readFailures.join("; ")}`);
  }

  const players = playersResult.data ?? [];
  const parentIds = (parentsResult.data ?? []).map((profile) => profile.id);
  const coachIds = (coachesResult.data ?? []).map((profile) => profile.id);
  const allUserIds = [...parentIds, ...coachIds];
  const [rolesResult, linksResult, coachGroupsResult] = await Promise.all([
    supabaseAdmin.from("user_roles").select("user_id,role").in("user_id", allUserIds),
    supabaseAdmin
      .from("parent_players")
      .select("id", { count: "exact", head: true })
      .in("parent_id", parentIds),
    supabaseAdmin
      .from("coach_groups")
      .select("id", { count: "exact", head: true })
      .in("coach_id", coachIds),
  ]);
  if (rolesResult.error || linksResult.error || coachGroupsResult.error) {
    throw new Error("Gagal memverifikasi role atau tautan akun.");
  }

  const groupsById = new Map((groupsResult.data ?? []).map((group) => [group.id, group.name]));
  const playersByGroup = new Map<string, number>();
  for (const player of players) {
    const groupName = groupsById.get(player.age_group_id ?? "") ?? "Tanpa kelompok";
    playersByGroup.set(groupName, (playersByGroup.get(groupName) ?? 0) + 1);
  }

  console.log(`Pemain: ${players.length}`);
  for (const groupName of ageGroupNames) {
    console.log(`${groupName}: ${playersByGroup.get(groupName) ?? 0}`);
  }
  console.log(`Akun orang tua: ${parentIds.length}`);
  console.log(`Tautan orang tua-pemain: ${linksResult.count ?? 0}`);
  console.log(`Akun pelatih: ${coachIds.length}`);
  console.log(`Role terpasang: ${rolesResult.data?.length ?? 0}`);
  console.log(`Penugasan kelompok pelatih: ${coachGroupsResult.count ?? 0}`);
  console.log(`Pendaftar PPDB: ${applicationsResult.count ?? 0}`);

  const invalidGroups = ageGroupNames.filter(
    (name) => playersByGroup.get(name) !== playersPerGroup,
  );
  if (
    players.length !== parentCount ||
    parentIds.length !== parentCount ||
    coachIds.length !== coachCount ||
    (rolesResult.data?.length ?? 0) !== parentCount + coachCount ||
    (linksResult.count ?? 0) !== parentCount ||
    (coachGroupsResult.count ?? 0) !== coachCount ||
    (applicationsResult.count ?? 0) !== applicationCount ||
    invalidGroups.length > 0
  ) {
    throw new Error("Verifikasi gagal: satu atau lebih jumlah data tidak sesuai target.");
  }
  console.log("Verifikasi lulus: seluruh jumlah dan relasi sesuai target.");
}

async function main(): Promise<void> {
  const command = process.argv[2];
  const suppliedRunId = argumentValue("--run-id");
  const runId = suppliedRunId ?? newRunId();
  assertTarget();

  if (command === "seed") {
    if (!process.argv.includes("--apply")) {
      console.log(
        `Dry run: akan membuat 500 pemain, 500 akun orang tua, 20 akun pelatih, dan 100 pendaftar PPDB. Run ID: ${runId}`,
      );
      console.log("Tambahkan --apply untuk menulis data ke project yang dikonfirmasi.");
      return;
    }
    await seedRun(runId);
    return;
  }

  if (command === "cleanup") {
    if (!suppliedRunId) {
      throw new Error("Cleanup membutuhkan --run-id=<run-id-yang-ingin-dihapus>.");
    }
    await cleanupRun(runId);
    return;
  }

  if (command === "verify") {
    if (!suppliedRunId) {
      throw new Error("Verifikasi membutuhkan --run-id=<run-id-yang-diperiksa>.");
    }
    await verifyRun(runId);
    return;
  }

  throw new Error("Gunakan perintah seed, verify, atau cleanup.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Operasi stress test gagal.");
  process.exitCode = 1;
});
