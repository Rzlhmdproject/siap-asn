/* =====================================================================
   SUPABASE SYNC — SIAP ASN (Cloud Database, Auth & Dynamic Position Filter)
   ===================================================================== */
const SUPABASE_URL = "https://ufzocnqbgcsjtrhfkdqx.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_pENsY7yW6vsfchR6KVXWag_WPMVCvmg";

const sb =
  window.supabase &&
  SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_URL.includes("GANTI_DENGAN") &&
  SUPABASE_ANON_KEY &&
  !SUPABASE_ANON_KEY.includes("ISI_DENGAN")
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

const isCloudReady = () => !!sb;

/* ---------------------------------------------------------------------
0. LOGIN GOOGLE OAUTH (REDIRECT OTOMATIS KE DOMAIN SAAT INI)
   --------------------------------------------------------------------- */
async function signInWithGoogle() {
  if (!isCloudReady()) {
    alert("Koneksi Supabase belum siap. Pastikan SUPABASE_ANON_KEY sudah diisi.");
    return;
  }
  try {
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin
      }
    });
    if (error) console.warn("Supabase Google OAuth gagal:", error.message);
  } catch (err) {
    console.warn("Supabase Google OAuth error:", err);
  }
}

/* ---------------------------------------------------------------------
1. SINKRONISASI DATA USER AKTIF → SUPABASE
   --------------------------------------------------------------------- */
async function pushUserToSupabase() {
  if (!isCloudReady() || !S.u || !S.u.email || S.isAdmin) return;
  try {
    const email = S.u.email.toLowerCase();
    const rec = (S.users || []).find(
      (x) => x.email && x.email.toLowerCase() === email
    );

    const payload = {
      email,
      name: S.u.name || "",
      pos: S.u.pos || "",
      ins: S.u.ins || "",
      exam: S.u.exam || "",
      target: Number(S.u.target) || 410,
      skin: Number(S.u.skin) || 0,
      gender: S.u.gender || "m",
      xp: Number(S.xp) || 0,
      coin: Number(S.coin) || 80,
      streak: Number(S.sk?.n) || 0,
      status: rec?.status || "approved",
      progress: extractProgress(S),
      updated_at: new Date().toISOString()
    };

    const { error } = await sb
      .from("users")
      .upsert(payload, { onConflict: "email" });

    if (error) console.warn("Supabase pushUser gagal:", error.message);
  } catch (err) {
    console.warn("Supabase pushUser error:", err);
  }
}

/* ---------------------------------------------------------------------
2. TARIK DATA USER, BANK SOAL (DENGAN target_pos) & PENGATURAN
   --------------------------------------------------------------------- */
async function pullFromSupabase() {
  if (!isCloudReady()) return;
  try {
    const [uRes, qRes, cRes] = await Promise.all([
      sb.from("users").select("*").order("xp", { ascending: false }),
      sb.from("questions").select("*"),
      sb.from("config").select("*").eq("id", 1).maybeSingle()
    ]);

    // 2a. Daftar User Real (Liga & Admin)
    if (uRes.error) {
      console.warn("Supabase load users gagal:", uRes.error.message);
    } else if (Array.isArray(uRes.data)) {
      S.users = uRes.data.map((r) => ({
        id: r.id || "u_" + r.email,
        name: r.name || "",
        email: (r.email || "").toLowerCase(),
        pass: r.pass || "",
        pos: r.pos || "",
        ins: r.ins || "",
        skin: Number(r.skin) || 0,
        gender: r.gender || "m",
        status: r.status || "approved",
        xp: Number(r.xp) || 0,
        coin: r.coin !== undefined ? Number(r.coin) : 80,
        streak: Number(r.streak) || 0
      }));

      // Sinkronkan progres user yang sedang login jika ada di cloud
      if (S.u && S.u.email && !S.isAdmin) {
        const me = uRes.data.find(
          (r) => (r.email || "").toLowerCase() === S.u.email.toLowerCase()
        );
        if (me) {
          S.u.name = me.name || S.u.name;
          S.u.pos = me.pos || S.u.pos;
          S.u.ins = me.ins || S.u.ins;
          S.u.skin = me.skin !== undefined ? Number(me.skin) : S.u.skin;
          S.u.gender = me.gender || S.u.gender || "m";
          if (me.progress && typeof me.progress === "object") {
            const prog = extractProgress(me.progress);
            if ((Number(me.xp) || 0) >= (S.xp || 0)) {
              PROGRESS_KEYS.forEach((k) => {
                S[k] = prog[k];
              });
            }
          }
        }
      }
    }

    // 2b. Bank Soal (mendukung filter target_pos dinamis untuk SKB)
    if (qRes.error) {
      console.warn("Supabase load questions gagal:", qRes.error.message);
    } else if (Array.isArray(qRes.data) && qRes.data.length) {
      S.customQ = qRes.data.map((r) => ({
        id: r.id,
        c: r.c,
        s: r.s || "",
        q: r.q || "",
        o: Array.isArray(r.o) ? r.o : [],
        target_pos: r.target_pos || "UMUM",
        ...(r.c === "TKP" ? { k: r.k } : { a: Number(r.a) }),
        w: r.w || ""
      }));
    }

    // 2c. Pengaturan Global Admin (aman meski tabel config belum ada / kosong)
    if (cRes.error) {
      if (cRes.status !== 404 && cRes.status !== 401) {
        console.warn("Supabase load config gagal:", cRes.error.message);
      }
    } else if (cRes.data) {
      S.cfg = {
        ...S.cfg,
        maxUsers: Number(cRes.data.max_users) || S.cfg.maxUsers,
        announcement: cRes.data.announcement || "",
        defaultExam: cRes.data.default_exam || "",
        rewardXp: Number(cRes.data.reward_xp) || S.cfg.rewardXp,
        rewardCoin: Number(cRes.data.reward_coin) || S.cfg.rewardCoin
      };
    }

    saveState();
    if (typeof render === "function") render();
  } catch (err) {
    console.warn("Supabase pullFromSupabase error:", err);
  }
}

/* ---------------------------------------------------------------------
3. SIMPAN / HAPUS SOAL KE SUPABASE (ADMIN PANEL)
   --------------------------------------------------------------------- */
async function pushQuestionToSupabase(qObj) {
  if (!isCloudReady() || !qObj) return;
  try {
    const payload = {
      id: qObj.id || "q_" + Date.now(),
      c: qObj.c,
      s: qObj.s || "",
      q: qObj.q || "",
      o: qObj.o || [],
      target_pos: qObj.target_pos || "UMUM",
      a: qObj.c === "TKP" ? null : Number(qObj.a),
      k: qObj.c === "TKP" ? qObj.k : null,
      w: qObj.w || ""
    };

    const { error } = await sb
      .from("questions")
      .upsert(payload, { onConflict: "id" });

    if (error) console.warn("Supabase pushQuestion gagal:", error.message);
  } catch (err) {
    console.warn("Supabase pushQuestion error:", err);
  }
}

async function deleteQuestionFromSupabase(qId) {
  if (!isCloudReady() || !qId) return;
  try {
    const { error } = await sb.from("questions").delete().eq("id", qId);
    if (error) console.warn("Supabase deleteQuestion gagal:", error.message);
  } catch (err) {
    console.warn("Supabase deleteQuestion error:", err);
  }
}

/* ---------------------------------------------------------------------
4. UPDATE STATUS USER & PENGATURAN ADMIN
   --------------------------------------------------------------------- */
async function updateUserStatusInSupabase(email, status) {
  if (!isCloudReady() || !email) return;
  try {
    const { error } = await sb
      .from("users")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("email", email.toLowerCase());
    if (error) console.warn("Supabase updateUserStatus gagal:", error.message);
  } catch (err) {
    console.warn("Supabase updateUserStatus error:", err);
  }
}

async function pushConfigToSupabase(cfg) {
  if (!isCloudReady() || !cfg) return;
  try {
    const { error } = await sb.from("config").upsert(
      {
        id: 1,
        max_users: Number(cfg.maxUsers) || 100,
        announcement: cfg.announcement || "",
        default_exam: cfg.defaultExam || "",
        reward_xp: Number(cfg.rewardXp) || 30,
        reward_coin: Number(cfg.rewardCoin) || 20,
        updated_at: new Date().toISOString()
      },
      { onConflict: "id" }
    );
    if (error) console.warn("Supabase pushConfig gagal:", error.message);
  } catch (err) {
    console.warn("Supabase pushConfig error:", err);
  }
}

/* ---------------------------------------------------------------------
5. INISIALISASI SESI GOOGLE OAUTH & REALTIME LOAD
   --------------------------------------------------------------------- */
async function initSupabaseSession() {
  if (!isCloudReady()) return;

  try {
    const { data } = await sb.auth.getSession();
    const sessionUser = data?.session?.user;

    if (sessionUser && sessionUser.email) {
      const email = sessionUser.email.toLowerCase();
      const metaName =
        sessionUser.user_metadata?.full_name ||
        sessionUser.user_metadata?.name ||
        email.split("@")[0];

      S.logged = 1;
      S.isAdmin = 0;

      if (!S.u || S.u.email.toLowerCase() !== email) {
        const rec = (S.users || []).find(
          (x) => x.email && x.email.toLowerCase() === email
        );
        S.u = {
          name: rec?.name || metaName,
          email,
          pos: rec?.pos || "",
          ins: rec?.ins || "",
          exam: S.cfg?.defaultExam || "",
          target: 410,
          skin: rec?.skin || 0,
          gender: rec?.gender || "m"
        };
        applyUserProgress(email);
        tab = rec && rec.pos ? "home" : "onb";
      }

      // Bersihkan #access_token dari URL setelah sesi berhasil dibaca
      if (window.location.hash && window.location.hash.includes("access_token")) {
        window.history.replaceState(null, "", window.location.pathname);
      }
    }

    await pullFromSupabase();
  } catch (err) {
    console.warn("Supabase initSupabaseSession error:", err);
  }
}

if (isCloudReady()) {
  window.addEventListener("load", () => {
    initSupabaseSession();
  });
}
