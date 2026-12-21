/* =====================================================================
15. DIAGNOSTIK & AUTO-FIX BUG OTOMATIS
   ===================================================================== */
function detectBugs() {
  const issues = [];
  const allQ = getAllQuestions();
  const seenIds = new Set();
  const validIds = new Set();

  allQ.forEach((q) => {
    if (seenIds.has(q.id)) {
      issues.push({ type: "dup_q", severity: "high", msg: `ID soal duplikat terdeteksi: #${q.id}`, ref: q.id });
    }
    seenIds.add(q.id);
    validIds.add(q.id);

    if (!Array.isArray(q.o) || q.o.length !== 5) {
      issues.push({ type: "bad_opts", severity: "high", msg: `Soal #${q.id} (${q.c}) tidak memiliki tepat 5 opsi`, ref: q.id });
    }
    if (q.c === "TKP") {
      const sorted = Array.isArray(q.k) ? [...q.k].sort((a, b) => a - b).join(",") : "";
      if (sorted !== "1,2,3,4,5") {
        issues.push({ type: "bad_tkp", severity: "high", msg: `Skala TKP soal #${q.id} tidak valid (${sorted})`, ref: q.id });
      }
    } else if (typeof q.a !== "number" || q.a < 0 || q.a > 4) {
      issues.push({ type: "bad_key", severity: "high", msg: `Kunci jawaban soal #${q.id} di luar indeks A–E`, ref: q.id });
    }
  });

  if (isNaN(S.xp) || S.xp < 0) issues.push({ type: "neg_xp", severity: "med", msg: "Nilai XP negatif atau NaN" });
  if (isNaN(S.coin) || S.coin < 0) issues.push({ type: "neg_coin", severity: "med", msg: "Saldo koin negatif atau NaN" });
  if (isNaN(S.sk?.n) || S.sk.n < 0) issues.push({ type: "neg_streak", severity: "med", msg: "Streak harian tidak valid" });

  const badWr = (S.wr || []).filter((id) => !validIds.has(id));
  if (badWr.length) issues.push({ type: "orphan_wr", severity: "low", msg: `${badWr.length} ID soal remedial tidak ditemukan di bank soal` });

  const shopIds = new Set(SHOP_ITEMS.map((i) => i.id));
  const badEq = (S.eq || []).filter((id) => !shopIds.has(id));
  if (badEq.length) issues.push({ type: "orphan_eq", severity: "low", msg: `${badEq.length} item perlengkapan tidak dikenal di daftar eq` });

  const maxU = Number(S.cfg?.maxUsers || 10);
  const approved = (S.users || []).filter((u) => u.status === "approved");
  if (approved.length > maxU) {
    issues.push({ type: "over_quota", severity: "med", msg: `Jumlah user aktif (${approved.length}) melebihi batas (${maxU})` });
  }

  return issues;
}

function autoFixBugs() {
  const fixes = [];

  if (Array.isArray(S.customQ)) {
    const seen = new Set(QUESTIONS.map((q) => q.id));
    const clean = [];
    S.customQ.forEach((q) => {
      if (seen.has(q.id)) {
        q.id = Date.now() + Math.floor(Math.random() * 1000);
        fixes.push("Memperbaiki ID soal duplikat");
      }
      seen.add(q.id);
      if (!Array.isArray(q.o)) q.o = ["A", "B", "C", "D", "E"];
      while (q.o.length < 5) q.o.push("Opsi tambahan");
      if (q.o.length > 5) q.o = q.o.slice(0, 5);
      if (q.c === "TKP") {
        const s = Array.isArray(q.k) ? [...q.k].sort((a, b) => a - b).join(",") : "";
        if (s !== "1,2,3,4,5") { q.k = [1, 2, 3, 4, 5].sort(() => Math.random() - 0.5); fixes.push(`Normalisasi skala TKP soal #${q.id}`); }
      } else if (typeof q.a !== "number" || q.a < 0 || q.a > 4) {
        q.a = 0; fixes.push(`Reset kunci jawaban valid soal #${q.id}`);
      }
      clean.push(q);
    });
    S.customQ = clean;
  }

  if (isNaN(S.xp) || S.xp < 0) { S.xp = 0; fixes.push("Reset XP ke 0"); }
  if (isNaN(S.coin) || S.coin < 0) { S.coin = 80; fixes.push("Normalisasi koin ke 80"); }
  if (!S.sk || isNaN(S.sk.n) || S.sk.n < 0) { S.sk = { l: todayStr(), n: 1 }; fixes.push("Perbaiki streak harian"); }

  const validIds = new Set(getAllQuestions().map((q) => q.id));
  const beforeWr = (S.wr || []).length;
  S.wr = (S.wr || []).filter((id) => validIds.has(id));
  if (S.wr.length < beforeWr) fixes.push(`Hapus ${beforeWr - S.wr.length} referensi soal remedial rusak`);

  const shopIds = new Set(SHOP_ITEMS.map((i) => i.id));
  const beforeEq = (S.eq || []).length;
  S.eq = (S.eq || []).filter((id) => shopIds.has(id));
  if (S.eq.length < beforeEq) fixes.push(`Hapus ${beforeEq - S.eq.length} item perlengkapan tidak valid`);

  const approvedCnt = (S.users || []).filter((u) => u.status === "approved").length;
  if (approvedCnt > (S.cfg.maxUsers || 10)) {
    S.cfg.maxUsers = approvedCnt;
    fixes.push(`Sesuaikan batas user ke ${approvedCnt}`);
  }

  saveState();
  lastBugReport = { at: new Date().toLocaleTimeString("id-ID"), fixes, remaining: detectBugs() };
  toast(fixes.length ? `${fixes.length} perbaikan diterapkan!` : "Sistem bersih, tidak ada bug.");
  renderAdmin();
}

function simulateTestBug() {
  S.wr.push(999999);
  S.eq.push("ghost_item");
  saveState();
  lastBugReport = { at: new Date().toLocaleTimeString("id-ID"), fixes: [], remaining: detectBugs() };
  toast("2 bug simulasi ditambahkan untuk pengujian.");
  renderAdmin();
}

/* =====================================================================
16. DASHBOARD ADMIN LENGKAP (USER APPROVAL, BANK SOAL, CONFIG, BUGS)
   ===================================================================== */
function renderAdmin() {
  const users = S.users || [];
  const approvedCount = users.filter((u) => u.status === "approved").length;
  const pendingCount = users.filter((u) => u.status === "pending").length;
  const bugs = detectBugs();
  const allQ = getAllQuestions();
  const shownQ = adminQFilter === "ALL" ? allQ : allQ.filter((q) => q.c === adminQFilter);

  let body = "";
  if (adminTab === "users") {
    body = `
      <div class="card">
        <div class="row sb" style="margin-bottom:10px">
          <h2>Persetujuan Pendaftaran</h2>
          <span class="badge-ok">${approvedCount} / ${S.cfg.maxUsers} Aktif · ${pendingCount} Pending</span>
        </div>
        ${users.length ? users.map((u) => `
          <div class="lr">
            <div class="row sb" style="margin-bottom:6px">
              <div>
                <b>${u.name}</b>
                <span class="${u.status === "approved" ? "badge-ok" : u.status === "rejected" ? "badge-bad" : "badge-warn"}">${u.status}</span>
                <div class="mu">${u.email} · ${u.pos || "-"} (${u.ins || "-"}) · <b>${u.xp || 0} XP</b> · ${u.coin ?? 80} koin</div>
              </div>
            </div>
            <div class="row">
              <button class="btn sm" onclick="adminSetUser('${u.id}','approved')">Setujui</button>
              <button class="btn r sm" onclick="adminSetUser('${u.id}','rejected')">Tolak</button>
              <button class="btn s sm" onclick="adminResetUser('${u.id}')">Reset Skor</button>
              <button class="btn s sm" onclick="adminDelUser('${u.id}')">Hapus</button>
            </div>
          </div>`).join("") : '<p class="mu">Belum ada pendaftar.</p>'}
      </div>`;
  } else if (adminTab === "questions") {
    body = `
      <div class="card">
        <h2>Tambah Soal Baru</h2>
        <div class="g2">
          <select class="in" id="aq-cat"><option>TWK</option><option>TIU</option><option>TKP</option><option>SKB</option></select>
          <input class="in" id="aq-sub" placeholder="Subtopik (mis. UUD 1945)" />
        </div>
        <input class="in" id="aq-stem" placeholder="Pertanyaan soal..." />
        <div class="g2">
          <input class="in" id="aq-o0" placeholder="Opsi A" />
          <input class="in" id="aq-o1" placeholder="Opsi B" />
          <input class="in" id="aq-o2" placeholder="Opsi C" />
          <input class="in" id="aq-o3" placeholder="Opsi D" />
          <input class="in" id="aq-o4" placeholder="Opsi E" />
          <input class="in" id="aq-ans" type="number" min="0" max="4" value="0" placeholder="Indeks benar (0=A..4=E)" />
        </div>
        <input class="in" id="aq-exp" placeholder="Pembahasan lengkap..." />
        <div class="row">
          <button class="btn sm" onclick="adminAddQuestion()">Simpan Soal</button>
          <button class="btn s sm" onclick="exportQuestionsJson()">Export JSON</button>
        </div>
      </div>
      <div class="card">
        <div class="row sb" style="margin-bottom:8px">
          <h2>Bank Soal (${shownQ.length})</h2>
          <div class="row">
            ${["ALL", "TWK", "TIU", "TKP", "SKB"].map((c) => `<button class="chp ${adminQFilter === c ? "on" : ""}" style="padding:4px 10px" onclick="adminQFilter='${c}';renderAdmin()">${c}</button>`).join("")}
          </div>
        </div>
        ${shownQ.slice(-12).reverse().map((q) => `
          <div class="lr">
            <div class="row sb"><span class="tag">#${q.id} · ${q.c} · ${q.s}</span>${q.id >= 1000 ? `<button class="mu" style="color:var(--rd)" onclick="adminDelQuestion(${q.id})">Hapus</button>` : `<span class="mu">Bawaan</span>`}</div>
            <p style="font-size:13px;font-weight:700;margin-top:3px">${q.q}</p>
          </div>`).join("")}
      </div>`;
  } else if (adminTab === "config") {
    body = `
      <div class="card">
        <h2>Pengaturan Global Website</h2>
        <label class="mu">Pengumuman Beranda (tampil ke semua user)</label>
        <input class="in" id="cfg-ann" value="${S.cfg.announcement || ""}" placeholder="Contoh: Jadwal SKD CAT BKN dimulai 2 Feb 2027!" />
        <div class="g2">
          <div>
            <label class="mu">Batas Maksimal User Aktif</label>
            <input class="in" id="cfg-max" type="number" min="1" max="100" value="${S.cfg.maxUsers || 10}" />
          </div>
          <div>
            <label class="mu">Default Tanggal Ujian SKD</label>
            <input class="in" id="cfg-date" type="date" value="${S.cfg.defaultExam || ""}" />
          </div>
        </div>
        <button class="btn w" onclick="saveAdminConfig()">Simpan Pengaturan Website</button>
      </div>`;
  } else {
    body = `
      <div class="card">
        <div class="row sb" style="margin-bottom:8px">
          <h2>Diagnostik &amp; Auto-Fix Bug</h2>
          <span class="${bugs.length ? "badge-bad" : "badge-ok"}">${bugs.length} Bug Terdeteksi</span>
        </div>
        <p class="mu" style="margin-bottom:10px">Memindai duplikat ID soal, opsi/kunci rusak, nilai negatif/NaN, referensi yatim, dan kuota pengguna.</p>
        <div class="row" style="margin-bottom:12px">
          <button class="btn sm" onclick="lastBugReport={at:new Date().toLocaleTimeString('id-ID'),fixes:[],remaining:detectBugs()};renderAdmin()">Pindai Ulang</button>
          <button class="btn g sm" onclick="autoFixBugs()">Perbaiki Otomatis</button>
          <button class="btn s sm" onclick="simulateTestBug()">Uji Simulasi Bug</button>
        </div>
        ${bugs.length ? bugs.map((b) => `<div class="lr dn"><b>[${b.severity.toUpperCase()}]</b> ${b.msg}</div>`).join("") : `<div class="fb" style="background:var(--gs);color:var(--gd);font-weight:800">✔ Sistem sehat. Tidak ditemukan bug pada data lokal &amp; bank soal.</div>`}
        ${lastBugReport && lastBugReport.fixes.length ? `<div class="fb" style="margin-top:10px"><b>Riwayat Perbaikan (${lastBugReport.at}):</b><br/>${lastBugReport.fixes.map((f) => "• " + f).join("<br/>")}</div>` : ""}
      </div>`;
  }

  $("app").innerHTML = `
    <div class="card lead">
      <div class="row sb">
        <div>
          <h1>Dashboard Admin</h1>
          <p class="mu">Kontrol penuh pendaftar, bank soal, konfigurasi web &amp; auto-fix bug.</p>
        </div>
        <button class="btn s sm" onclick="S.isAdmin=0;S.logged=0;saveState();tab='login';render()">Keluar</button>
      </div>
    </div>
    <div class="g3" style="margin-bottom:12px">
      <div class="st"><b>${approvedCount}/${S.cfg.maxUsers}</b><span class="mu">User Aktif</span></div>
      <div class="st"><b>${allQ.length}</b><span class="mu">Total Soal</span></div>
      <div class="st"><b style="color:${bugs.length ? "var(--rd)" : "var(--gr)"}">${bugs.length}</b><span class="mu">Bug Aktif</span></div>
    </div>
    <div class="adm-tabs">
      ${[["users", `Pendaftar (${pendingCount})`], ["questions", "Bank Soal"], ["config", "Pengaturan Web"], ["bugs", `Deteksi Bug (${bugs.length})`]]
        .map(([k, l]) => `<button class="adm-tab ${adminTab === k ? "on" : ""}" onclick="adminTab='${k}';renderAdmin()">${l}</button>`).join("")}
    </div>
    ${body}`;
}

function adminSetUser(id, status) {
  const u = S.users.find((x) => x.id === id);
  if (!u) return;
  if (status === "approved") {
    const cur = S.users.filter((x) => x.status === "approved" && x.id !== id).length;
    if (cur >= (S.cfg.maxUsers || 10)) return toast("Batas maksimal user aktif tercapai!");
  }
  u.status = status;
  saveState();
   if (typeof isCloudReady === "function" && isCloudReady()) {
  sb.from("users").update({ status }).eq("email", u.email.toLowerCase());
}
  toast(`${u.name} → ${status}`);
  renderAdmin();
}

function adminResetUser(id) {
  const u = S.users.find((x) => x.id === id);
  if (!u) return;
  u.xp = 0; u.coin = 80; u.streak = 0; u._resetAt = Date.now();
  try { localStorage.removeItem(userStorageKey(u.email)); } catch (err) {}
  if (S.u && S.u.email && S.u.email.toLowerCase() === u.email.toLowerCase()) {
    applyUserProgress(u.email);
  }
  saveState();
  toast(`Skor ${u.name} direset.`);
  renderAdmin();
}

function adminDelUser(id) {
  if (!confirm("Hapus pendaftar ini?")) return;
  const u = S.users.find((x) => x.id === id);
  if (u && u.email) {
    try { localStorage.removeItem(userStorageKey(u.email)); } catch (err) {}
  }
  S.users = S.users.filter((x) => x.id !== id);
  saveState();
  renderAdmin();
}

function adminAddQuestion() {
  const c = $("aq-cat").value;
  const s = $("aq-sub").value.trim() || "Umum";
  const q = $("aq-stem").value.trim();
  const o = [0, 1, 2, 3, 4].map((i) => $("aq-o" + i).value.trim());
  const w = $("aq-exp").value.trim() || "Pembahasan ditambahkan Admin.";
  if (!q || o.some((x) => !x)) return toast("Lengkapi pertanyaan dan 5 opsi!");
  const obj = { id: Date.now(), c, s, q, o, w };
  if (c === "TKP") {
    obj.k = [1, 2, 3, 4, 5].sort(() => Math.random() - 0.5);
  } else {
    obj.a = Math.max(0, Math.min(4, Number($("aq-ans").value) || 0));
  }
  if (!S.customQ) S.customQ = [];
  S.customQ.push(obj);
  saveState();
   if (typeof pushQuestionToSupabase === "function") pushQuestionToSupabase(obj);
  toast("Soal baru ditambahkan ke bank soal!");
  renderAdmin();
}

function adminDelQuestion(id) {
  S.customQ = (S.customQ || []).filter((x) => x.id !== id);
  saveState();
  renderAdmin();
}

function exportQuestionsJson() {
  const blob = new Blob([JSON.stringify(getAllQuestions(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "siap-asn-bank-soal.json";
  a.click();
  toast("Bank soal diekspor ke JSON.");
}

function saveAdminConfig() {
  S.cfg.announcement = $("cfg-ann").value.trim();
  S.cfg.maxUsers = Math.max(1, Number($("cfg-max").value) || 10);
  S.cfg.defaultExam = $("cfg-date").value;
  saveState();
   if (typeof pushConfigToSupabase === "function") pushConfigToSupabase();
  toast("Pengaturan website disimpan.");
  renderAdmin();
}

if (!S.users || !S.users.length) {
  S.users = [
    { id: "u1", name: "Intan", email: "intan@gmail.com", pos: "Penelaah Teknis Kebijakan", ins: "Badan Gizi Nasional", status: "pending", xp: 0, coin: 80, streak: 0 },
    { id: "u2", name: "Fajar", email: "fajar@gmail.com", pos: "Analis Kebijakan", ins: "Kementerian Kehutanan", status: "approved", xp: 1410, coin: 260, streak: 5 }
  ];
  saveState();
}

render();
