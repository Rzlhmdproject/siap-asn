/* =====================================================================
   INTEGRASI SUPABASE (SINKRONISASI CLOUD & GOOGLE OAUTH)
   ===================================================================== */
const SUPABASE_URL = "https://ufzocnqbgcsjtrhfkdqx.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_pENsY7yW6vsfchR6KVXWag_WPMVCvmg";

const sb = (window.supabase && SUPABASE_URL.startsWith("https://") && !SUPABASE_ANON_KEY.includes("GANTI_"))
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const isCloudReady = () => Boolean(sb);

// Tarik konfigurasi global, bank soal kustom, dan daftar user
async function syncFromSupabase() {
  if (!isCloudReady()) return false;
  try {
    const [cfgRes, qRes, uRes] = await Promise.all([
      sb.from("app_config").select("*").eq("id", 1).maybeSingle(),
      sb.from("questions").select("*").order("id", { ascending: true }),
      sb.from("users")
        .select("id,email,name,pass_hash,pos,ins,skin,status,xp,coin,streak,target,exam_date,created_at")
        .order("created_at", { ascending: false })
    ]);

    if (cfgRes.data) {
      S.cfg.maxUsers = cfgRes.data.max_users ?? S.cfg.maxUsers;
      S.cfg.announcement = cfgRes.data.announcement ?? "";
      S.cfg.defaultExam = cfgRes.data.default_exam ?? "";
    }

    if (Array.isArray(qRes.data) && qRes.data.length) {
      S.customQ = qRes.data.map((r) => ({
        id: r.id, c: r.c, s: r.s, q: r.q, o: r.o,
        ...(r.c === "TKP" ? { k: r.k } : { a: r.a }),
        w: r.w || ""
      }));
    }

    if (Array.isArray(uRes.data)) {
      S.users = uRes.data.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        pass: u.pass_hash || "",
        pos: u.pos || "",
        ins: u.ins || "",
        skin: u.skin || 0,
        status: u.status || "approved",
        xp: u.xp || 0,
        coin: u.coin ?? 80,
        streak: u.streak || 0
      }));
    }

    if (typeof saveState === "function") saveState();
    return true;
  } catch (err) {
    console.warn("Gagal sinkronisasi Supabase:", err);
    return false;
  }
}

// Simpan progres, pass_hash, dan status user aktif ke Supabase
async function pushUserToSupabase() {
  if (!isCloudReady() || !S.u || !S.u.email || S.isAdmin) return;
  try {
    const email = S.u.email.toLowerCase();
    const rec = (S.users || []).find((x) => x.email && x.email.toLowerCase() === email);
    const payload = {
      email,
      name: S.u.name,
      pos: S.u.pos || "",
      ins: S.u.ins || "",
      skin: S.u.skin || 0,
      xp: S.xp || 0,
      coin: S.coin ?? 80,
      streak: S.sk?.n || 0,
      target: S.u.target || 410,
      exam_date: S.u.exam || null,
      progress: typeof extractProgress === "function" ? extractProgress(S) : {}
    };
    if (rec?.pass) payload.pass_hash = rec.pass;
    payload.status = rec?.status || "approved";

    await sb.from("users").upsert(payload, { onConflict: "email" });
  } catch (err) {
    console.warn("Gagal push progres ke Supabase:", err);
  }
}

// Simpan pengaturan global dari Admin ke Supabase
async function pushConfigToSupabase() {
  if (!isCloudReady()) return;
  try {
    await sb.from("app_config").upsert({
      id: 1,
      max_users: S.cfg.maxUsers || 100,
      announcement: S.cfg.announcement || "",
      default_exam: S.cfg.defaultExam || null,
      updated_at: new Date().toISOString()
    });
  } catch (err) {
    console.warn("Gagal simpan config ke Supabase:", err);
  }
}

// Simpan soal baru dari Admin ke Supabase
async function pushQuestionToSupabase(qObj) {
  if (!isCloudReady()) return;
  try {
    await sb.from("questions").upsert({
      id: qObj.id, c: qObj.c, s: qObj.s, q: qObj.q, o: qObj.o,
      a: qObj.c === "TKP" ? null : qObj.a,
      k: qObj.c === "TKP" ? qObj.k : null,
      w: qObj.w || ""
    });
  } catch (err) {
    console.warn("Gagal simpan soal ke Supabase:", err);
  }
}

// Otomatis tarik data & cek sesi Google OAuth saat halaman dibuka
window.addEventListener("DOMContentLoaded", async () => {
  if (!isCloudReady()) return;
  if (!S.isAdmin) {
    const { data: { session } } = await sb.auth.getSession();
    if (session && session.user) {
      const email = session.user.email.toLowerCase();
      const gName = session.user.user_metadata?.full_name || email.split("@")[0];
      S.logged = 1;
      S.isAdmin = 0;
      let rec = (S.users || []).find((x) => x.email && x.email.toLowerCase() === email);
      if (!rec) {
        rec = { id: session.user.id, name: gName, email, pos: "", ins: "", status: "approved", xp: 0, coin: 80, streak: 0, skin: 0 };
        S.users.push(rec);
      }
      if (!S.u || S.u.email.toLowerCase() !== email) {
        S.u = { name: rec.name, email, pos: rec.pos || "", ins: rec.ins || "", exam: S.cfg.defaultExam || "", target: 410, skin: rec.skin || 0 };
      }
      if (typeof applyUserProgress === "function") applyUserProgress(email);
      tab = S.u.pos ? "home" : "onb";
    }
  }
  await syncFromSupabase();

  if (S.logged && !S.isAdmin && S.u && S.u.email) {
    const rec = (S.users || []).find((x) => x.email && x.email.toLowerCase() === S.u.email.toLowerCase());
    if (rec && rec.status === "approved" && tab === "pending") {
      tab = S.u.pos ? "home" : "onb";
    }
  }

  if (typeof render === "function") render();
});
