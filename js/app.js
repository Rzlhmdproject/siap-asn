/* =====================================================================
3. STATE, ISOLASI PER USER & HASHING PASSWORD LOKAL
   ===================================================================== */
const DEFAULT_USER_PROGRESS = {
  xp: 0,
  coin: 80,
  own: [],
  eq: [],
  wr: [],
  h: {},
  pw: { ff: 2, tm: 2, dd: 1 },
  stg: {},
  hist: [],
  gm: 0,
  win: 0,
  bst: 0,
  cat: 0,
  days: [],
  sk: { l: "", n: 0 },
  dm: {},
  wm: {},
  opt: { snd: 1, timer: 1, rm: 0, th: "auto" }
};

const DEFAULT_STATE = {
  logged: 0,
  u: null,
  ...JSON.parse(JSON.stringify(DEFAULT_USER_PROGRESS)),
  isAdmin: 0,
  users: [],
  customQ: [],
  cfg: { maxUsers: 100, announcement: "", defaultExam: "", rewardXp: 30, rewardCoin: 20 }
};

const PROGRESS_KEYS = Object.keys(DEFAULT_USER_PROGRESS);
const userStorageKey = (email) => "sa7_user_" + encodeURIComponent(String(email || "").trim().toLowerCase());

function extractProgress(src) {
  const out = {};
  PROGRESS_KEYS.forEach((k) => {
    if (k === "opt") out.opt = { ...DEFAULT_USER_PROGRESS.opt, ...(src.opt || {}) };
    else if (k === "pw") out.pw = { ...DEFAULT_USER_PROGRESS.pw, ...(src.pw || {}) };
    else if (k === "sk") out.sk = { ...DEFAULT_USER_PROGRESS.sk, ...(src.sk || {}) };
    else out[k] = src[k] !== undefined ? JSON.parse(JSON.stringify(src[k])) : JSON.parse(JSON.stringify(DEFAULT_USER_PROGRESS[k]));
  });
  return out;
}

function applyUserProgress(email) {
  const key = userStorageKey(email);
  let loaded = null;
  try { loaded = JSON.parse(localStorage.getItem(key) || "null"); } catch (err) {}
  const prog = loaded ? extractProgress(loaded) : JSON.parse(JSON.stringify(DEFAULT_USER_PROGRESS));
  const rec = (S.users || []).find((x) => x.email && x.email.toLowerCase() === String(email).toLowerCase());
  if (rec && loaded && rec._resetAt && rec._resetAt !== loaded._resetAt) {
    prog.xp = 0; prog.coin = 80; prog.sk = { l: "", n: 0 }; prog._resetAt = rec._resetAt;
  } else if (rec && !loaded) {
    prog.xp = Number(rec.xp) || 0;
    prog.coin = rec.coin !== undefined ? Number(rec.coin) : 80;
    prog.sk = { l: "", n: Number(rec.streak) || 0 };
  }
  PROGRESS_KEYS.forEach((k) => { S[k] = prog[k]; });
  S._resetAt = prog._resetAt || null;
}

function syncActiveUserToDirectory() {
  if (!S.u || !S.u.email || S.isAdmin) return;
  const email = S.u.email.toLowerCase();
  if (!Array.isArray(S.users)) S.users = [];
  const rec = S.users.find((x) => x.email && x.email.toLowerCase() === email);
  if (rec) {
    rec.xp = S.xp;
    rec.coin = S.coin;
    rec.streak = S.sk?.n || 0;
    rec.name = S.u.name || rec.name;
    rec.pos = S.u.pos || rec.pos;
    rec.ins = S.u.ins || rec.ins;
    rec.skin = S.u.skin || 0;
    rec.gender = S.u.gender || "m";
  }
}

async function hashPassword(plain) {
  const text = "siapasn_salt_v5:" + String(plain || "");
  try {
    if (window.crypto && window.crypto.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return "sha256:" + [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch (err) {}
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return "fnv:" + (h >>> 0).toString(16);
}

async function verifyPassword(inputPass, storedHashOrPlain) {
  if (!storedHashOrPlain) return true;
  if (storedHashOrPlain.startsWith("sha256:") || storedHashOrPlain.startsWith("fnv:")) {
    return (await hashPassword(inputPass)) === storedHashOrPlain;
  }
  return storedHashOrPlain === inputPass;
}

let S = JSON.parse(JSON.stringify(DEFAULT_STATE));
try {
  const saved = JSON.parse(localStorage.getItem("sa7") || "{}");
  S = { ...S, ...saved, opt: { ...DEFAULT_STATE.opt, ...(saved.opt || {}) } };
} catch (err) {
  console.warn("Gagal membaca localStorage:", err);
}

let _syncTimer = null;
const saveState = () => {
  try {
    syncActiveUserToDirectory();
    if (S.u && S.u.email && !S.isAdmin) {
      const prog = extractProgress(S);
      if (S._resetAt) prog._resetAt = S._resetAt;
      localStorage.setItem(userStorageKey(S.u.email), JSON.stringify(prog));
    }
    localStorage.setItem("sa7", JSON.stringify(S));

    if (typeof pushUserToSupabase === "function" && S.u && S.u.email && !S.isAdmin) {
      clearTimeout(_syncTimer);
      _syncTimer = setTimeout(() => pushUserToSupabase(), 1500);
    }
  } catch (err) {}
};

const $ = (id) => document.getElementById(id);
const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const getLevel = () => Math.floor(S.xp / 300) + 1;
const getTier = () => TIERS[Math.min(TIERS.length - 1, Math.floor((getLevel() - 1) / 3))];
const todayStr = () => new Date().toDateString();
const weekKey = () => {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toDateString();
};

function resetTimersIfNeeded() {
  if (!S.dm || S.dm.d !== todayStr()) S.dm = { d: todayStr(), a: 0, s: 0, g: 0, c: [0, 0, 0] };
  if (!S.wm || S.wm.k !== weekKey()) S.wm = { k: weekKey(), xp: 0, cat: 0, c: [0, 0] };
  if (S.sk.l !== todayStr()) {
    const y = new Date();
    y.setDate(y.getDate() - 1);
    S.sk.n = S.sk.l === y.toDateString() ? S.sk.n + 1 : 1;
    S.sk.l = todayStr();
  }
  if (!S.days.includes(todayStr())) S.days.push(todayStr());
  S.days = S.days.slice(-14);
}

let tab = "home";
let G = null;
let C = null;
let topic = "ALL";
let track = "SKD";
let ligaMode = "w";
let editMode = false;
let catTimer = null;
let audioCtx = null;
let avatarUid = 0;

let adminTab = "users";
let adminQFilter = "ALL";
let lastBugReport = null;
let catMapTab = "ALL";
let revFilter = "WRONG";
let revCat = "ALL";
let lastCatReview = null;
let lastArenaReview = null;
const getAllQuestions = () => [...QUESTIONS, ...(S.customQ || [])];

function beep(freq, dur = 0.12, type = "sine") {
  if (!S.opt.snd) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = freq;
    o.connect(g);
    g.connect(audioCtx.destination);
    g.gain.value = 0.07;
    o.start();
    o.stop(audioCtx.currentTime + dur);
  } catch (err) {}
}

const jingle = (notes) => notes.forEach((f, i) => setTimeout(() => beep(f, 0.14), i * 110));

function toast(msg) {
  const el = $("tt");
  el.textContent = msg;
  el.classList.remove("hid");
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.add("hid"), 2300);
}

function confetti() {
  const em = ["🎉", "⭐", "✨", "🍃", "🪙"];
  for (let i = 0; i < 24; i++) {
    const s = document.createElement("span");
    s.className = "cf";
    s.textContent = em[i % em.length];
    s.style.left = Math.random() * 96 + "%";
    s.style.animationDelay = Math.random() * 0.5 + "s";
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 2400);
  }
}

function addXP(amount) {
  const before = getLevel();
  S.xp += amount;
  S.wm.xp = (S.wm.xp || 0) + amount;
  if (getLevel() > before) {
    confetti();
    jingle([523, 659, 784, 1047]);
    toast("Naik ke Level " + getLevel() + " · " + getTier());
  }
}

/* =====================================================================
4. MASKOT RUBI (SERAGAM KORPRI MODERN) & LATAR ISTANA GARUDA IKN
   ===================================================================== */
function injectSceneStyles() {
  if ($("sa-scene-css")) return;
  const st = document.createElement("style");
  st.id = "sa-scene-css";
  st.textContent = `
    @keyframes cloudDrift {
      0% { transform: translateX(0px); }
      50% { transform: translateX(14px); }
      100% { transform: translateX(0px); }
    }
    @keyframes sunGlow {
      0%, 100% { opacity: 0.28; transform: scale(1); }
      50% { opacity: 0.45; transform: scale(1.08); }
    }
    @keyframes rubiWave {
      0%, 100% { transform: rotate(0deg); }
      25% { transform: rotate(-16deg); }
      50% { transform: rotate(8deg); }
      75% { transform: rotate(-12deg); }
    }
    .ikn-cloud-1 { animation: cloudDrift 14s ease-in-out infinite; }
    .ikn-cloud-2 { animation: cloudDrift 18s ease-in-out infinite reverse; }
    .ikn-sun-halo { transform-origin: 332px 54px; animation: sunGlow 5s ease-in-out infinite; }
    .rubi-arm-wave { transform-origin: 44px 102px; animation: rubiWave 3.2s ease-in-out infinite; }
    body.rm .ikn-cloud-1, body.rm .ikn-cloud-2, body.rm .ikn-sun-halo, body.rm .rubi-arm-wave { animation: none !important; }
  `;
  document.head.appendChild(st);
}
injectSceneStyles();

function renderFoxSvg(skinIdx = 0, eq = [], mood = "idle", gender = null) {
  const p = SKINS[skinIdx] || SKINS[0];
  const gid = "fg" + (++avatarUid);
  const has = (x) => eq.includes(x);
  const g = gender || S.u?.gender || "m";
  const isFem = g === "f" || g === "h";

  const brows = {
    idle: isFem
      ? `<path d="M46 52Q54 47 62 52M78 52Q86 47 94 52"/>`
      : `<path d="M46 53Q54 48 62 53M78 53Q86 48 94 53"/>`,
    happy: `<path d="M45 51Q54 44 63 51M77 51Q86 44 95 51"/>`,
    sad: `<path d="M46 50L62 56M94 50L78 56"/>`
  }[mood] || "";

  const mouth = {
    idle: `<path d="M62 84Q70 90 78 84" fill="none"/>`,
    happy: `<path d="M59 83Q70 99 81 83Z" fill="#7f1d1d"/><path d="M64 90Q70 94 76 90" fill="#fca5a5"/>`,
    sad: `<path d="M62 90Q70 83 78 90" fill="none"/>`
  }[mood] || "";

  return `
    <svg viewBox="0 0 140 154" style="filter:drop-shadow(0 8px 14px rgba(15,23,42,.26))">
      <defs>
        <linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${p.body}"/>
          <stop offset="1" stop-color="${p.dark}" stop-opacity=".92"/>
        </linearGradient>
        <pattern id="${gid}_korpri" width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill="#1d4ed8"/>
          <path d="M6 1L11 6L6 11L1 6Z" fill="none" stroke="#bfdbfe" stroke-width="1" opacity=".85"/>
          <circle cx="6" cy="6" r="1.4" fill="#eff6ff"/>
          <path d="M0 0L2 2M12 0L10 2M0 12L2 10M12 12L10 10" stroke="#93c5fd" stroke-width=".9"/>
        </pattern>
      </defs>

      <ellipse cx="70" cy="145" rx="34" ry="5" fill="rgba(15,23,42,.24)"/>

      ${has("aura") ? `<g fill="#fbbf24"><path d="M14 36l3.5 9 9 3.5-9 3.5-3.5 9-3.5-9-9-3.5 9-3.5z"/><path d="M124 22l2.5 6.5 6.5 2.5-6.5 2.5-2.5 6.5-2.5-6.5-6.5-2.5 6.5-2.5z"/><circle cx="116" cy="58" r="2.5"/></g>` : ""}

      <g class="bd">
        ${has("cape") ? `<path d="M44 98Q70 156 96 98L110 144Q70 158 30 144Z" fill="#1e40af" stroke="#0f172a" stroke-width="2.2"/>` : ""}

        <!-- Ekor Rubi -->
        <g class="tl">
          <path d="M96 116Q144 114 134 62Q114 68 103 100Z" fill="url(#${gid})" stroke="${p.dark}" stroke-width="2.4" stroke-linejoin="round"/>
          <path d="M132 64Q141 74 135 89Q123 92 119 84Q128 80 132 64Z" fill="#ffffff"/>
        </g>

        <!-- Sepatu & Celana -->
        <rect x="47" y="128" width="16" height="10" rx="3" fill="#0f172a"/>
        <rect x="77" y="128" width="16" height="10" rx="3" fill="#0f172a"/>
        <ellipse cx="55" cy="139" rx="12" ry="5.5" fill="#1e293b" stroke="#0f172a" stroke-width="1.5"/>
        <ellipse cx="85" cy="139" rx="12" ry="5.5" fill="#1e293b" stroke="#0f172a" stroke-width="1.5"/>

        <!-- Kemeja Batik Korpri -->
        <path d="M43 96 Q70 105 97 96 L101 127 Q99 133 90 134 L50 134 Q41 133 39 127 Z" fill="url(#${gid}_korpri)" stroke="#0f172a" stroke-width="2.3" stroke-linejoin="round"/>
        <path d="M55 96 L70 108 L85 96 L70 101 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width=".9"/>
        <line x1="70" y1="106" x2="70" y2="133" stroke="#0f172a" stroke-width="1.2" opacity=".45"/>

        <!-- Lengan Kiri (Melambai Halus) -->
        <g class="rubi-arm-wave">
          <path d="M44 99 L27 89 Q24 98 33 105 L46 109 Z" fill="url(#${gid}_korpri)" stroke="#0f172a" stroke-width="2" stroke-linejoin="round"/>
          <circle cx="28" cy="91" r="6" fill="${p.belly}" stroke="${p.dark}" stroke-width="1.7"/>
        </g>

        <!-- Lengan Kanan -->
        <path d="M96 99 L109 116 Q106 124 97 121 L90 109 Z" fill="url(#${gid}_korpri)" stroke="#0f172a" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="104" cy="119" r="5.5" fill="${p.belly}" stroke="${p.dark}" stroke-width="1.7"/>

        <!-- Pin Korpri Emas & ID Card -->
        <circle cx="83" cy="110" r="3.4" fill="#fbbf24" stroke="#92400e" stroke-width="1.1"/>
        <circle cx="83" cy="110" r="1.2" fill="#1e3a5f"/>
        <rect x="49" y="114" width="12" height="9" rx="1.8" fill="#f8fafc" stroke="#334155" stroke-width=".9"/>
        <rect x="51" y="116" width="4" height="4" rx=".8" fill="#2563eb"/>
        <rect x="56.5" y="116.5" width="3" height="1.2" fill="#94a3b8"/>
        <rect x="56.5" y="119" width="2.4" height="1" fill="#94a3b8"/>

        <!-- Kepala Rubi -->
        <g class="hd">
          <g class="er">
            <path d="M36 58L23 13L62 37Z" fill="url(#${gid})" stroke="${p.dark}" stroke-width="2.5" stroke-linejoin="round"/>
            <path d="M39 48L32 25L53 38Z" fill="#fda4af"/>
          </g>
          <g class="er" style="animation-delay:2s">
            <path d="M104 58L117 13L78 37Z" fill="url(#${gid})" stroke="${p.dark}" stroke-width="2.5" stroke-linejoin="round"/>
            <path d="M101 48L108 25L87 38Z" fill="#fda4af"/>
          </g>

          ${g === "h" ? `<path d="M31 74Q30 34 70 32Q110 34 109 74Q112 104 70 107Q28 104 31 74Z" fill="#0f172a" stroke="#1e293b" stroke-width="2"/>` : ""}

          <ellipse cx="70" cy="67" rx="${g === "h" ? 34 : 38}" ry="${g === "h" ? 29.5 : 31.5}" fill="url(#${gid})" stroke="${p.dark}" stroke-width="2.5"/>
          <path d="${g === "h" ? "M36 72Q52 61 70 76Q88 61 104 72Q97 96 70 96Q43 96 36 72Z" : "M32 71Q50 59 70 76Q90 59 108 71Q101 98.5 70 98.5Q39 98.5 32 71Z"}" fill="${p.belly}"/>

          ${g === "h" ? `<path d="M40 91Q70 108 100 91Q88 109 70 109Q52 109 40 91Z" fill="#1e293b" stroke="#0f172a" stroke-width="1.4"/>` : ""}
          ${g === "m" ? `<path d="M62 36Q67 27 74 34Q79 29 82 37Q72 39 62 36Z" fill="url(#${gid})" stroke="${p.dark}" stroke-width="1.8" stroke-linejoin="round"/>` : ""}
          ${g === "f" ? `
            <g transform="translate(94,40) rotate(22)" fill="#f43f5e" stroke="#9f1239" stroke-width="1.1" stroke-linejoin="round">
              <polygon points="0,0 -9,-6 -9,6"/>
              <polygon points="0,0 9,-6 9,6"/>
              <circle cx="0" cy="0" r="2.8" fill="#fb7185"/>
            </g>` : ""}

          <ellipse cx="45" cy="80" rx="6.5" ry="4" fill="#fb7185" opacity="${isFem ? ".62" : ".44"}"/>
          <ellipse cx="95" cy="80" rx="6.5" ry="4" fill="#fb7185" opacity="${isFem ? ".62" : ".44"}"/>

          <g class="bk2">
            <ellipse cx="53.5" cy="67" rx="9" ry="10.8" fill="#ffffff" stroke="${p.dark}" stroke-width="1.6"/>
            <ellipse cx="86.5" cy="67" rx="9" ry="10.8" fill="#ffffff" stroke="${p.dark}" stroke-width="1.6"/>
            ${isFem ? `<path d="M45 61L40 57M47 58L44 53M95 61L100 57M93 58L96 53" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>` : ""}
            <g class="pu">
              <circle cx="54.5" cy="68" r="6" fill="#0f172a"/>
              <circle cx="87.5" cy="68" r="6" fill="#0f172a"/>
              <circle cx="56.8" cy="65" r="2.2" fill="#ffffff"/>
              <circle cx="89.8" cy="65" r="2.2" fill="#ffffff"/>
              <circle cx="52.4" cy="70.8" r="1.1" fill="#e0f2fe"/>
              <circle cx="85.4" cy="70.8" r="1.1" fill="#e0f2fe"/>
            </g>
          </g>

          <g stroke="${p.dark}" stroke-width="${isFem ? "2.1" : "2.6"}" stroke-linecap="round" fill="none">${brows}</g>
          <path d="M64.5 77q5.5 5 11 0q-5.5 6.5-11 0z" fill="#1e293b"/>
          <g stroke="#1e293b" stroke-width="2.5" stroke-linecap="round">${mouth}</g>

          ${has("glasses") ? `<g stroke="#0f172a" stroke-width="2.5" fill="rgba(224,242,254,.25)"><circle cx="53.5" cy="67" r="12.5"/><circle cx="86.5" cy="67" r="12.5"/><path d="M66 67h8"/></g>` : ""}
          ${has("hat") ? `<ellipse cx="70" cy="39" rx="38" ry="9" fill="#8b5a34" stroke="#5e3a1e" stroke-width="2.4"/><path d="M44 38Q48 11 70 14Q92 11 96 38Z" fill="#a46c3f" stroke="#5e3a1e" stroke-width="2.4"/><path d="M45 33Q70 41 95 33" stroke="#2f8a4c" stroke-width="5" fill="none"/>` : ""}
        </g>
      </g>
    </svg>`;
}

function citySceneSvg() {
  return `
    <svg viewBox="0 0 400 280" preserveAspectRatio="xMidYMax slice" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none">
      <defs>
        <linearGradient id="iknSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#0284c7"/>
          <stop offset="0.48" stop-color="#7dd3fc"/>
          <stop offset="1" stop-color="#fef9c3"/>
        </linearGradient>
        <linearGradient id="iknGlass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#e0f2fe"/>
          <stop offset="1" stop-color="#38bdf8"/>
        </linearGradient>
        <linearGradient id="iknPath" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#f1f5f9"/>
          <stop offset="1" stop-color="#cbd5e1"/>
        </linearGradient>
      </defs>

      <!-- Langit -->
      <rect width="400" height="280" fill="url(#iknSky)"/>

      <!-- Matahari & Halo Animasi -->
      <circle class="ikn-sun-halo" cx="332" cy="54" r="42" fill="#fef08a" opacity=".32"/>
      <circle cx="332" cy="54" r="22" fill="#fde047"/>

      <!-- Awan Bergerak -->
      <g class="ikn-cloud-1" fill="#ffffff" opacity=".88">
        <ellipse cx="68" cy="48" rx="34" ry="10"/>
        <ellipse cx="96" cy="40" rx="22" ry="9"/>
        <ellipse cx="44" cy="46" rx="18" ry="7"/>
      </g>
      <g class="ikn-cloud-2" fill="#ffffff" opacity=".76">
        <ellipse cx="264" cy="72" rx="28" ry="8"/>
        <ellipse cx="286" cy="66" rx="18" ry="7"/>
      </g>

      <!-- Siluet Kota Hijau Jauh -->
      <g fill="#64748b" opacity=".28">
        <rect x="6" y="136" width="38" height="104" rx="3"/>
        <rect x="356" y="128" width="40" height="112" rx="3"/>
      </g>

      <!-- Gedung Kaca Samping Kiri & Kanan -->
      <g>
        <rect x="18" y="124" width="46" height="112" rx="3" fill="url(#iknGlass)" stroke="#0284c7" stroke-width="1"/>
        <path d="M24 134h34M24 146h34M24 158h34M24 170h34M24 182h34M24 194h34" stroke="#ffffff" stroke-width="1.2" opacity=".75"/>
        <rect x="334" y="116" width="48" height="120" rx="3" fill="url(#iknGlass)" stroke="#0284c7" stroke-width="1"/>
        <path d="M340 128h36M340 140h36M340 152h36M340 164h36M340 176h36M340 188h36" stroke="#ffffff" stroke-width="1.2" opacity=".75"/>
      </g>

      <!-- Istana Garuda (Pusat Ikonik) -->
      <g transform="translate(0, 8)">
        <!-- Sayap Kiri -->
        <path d="M198 150 Q146 112 96 106 Q116 146 130 190 L198 190 Z" fill="#1e3a5f" stroke="#0f172a" stroke-width="1.4"/>
        <path d="M188 154 Q146 122 108 118" fill="none" stroke="#93c5fd" stroke-width="1.4" opacity=".65"/>
        <path d="M186 164 Q148 134 114 130" fill="none" stroke="#93c5fd" stroke-width="1.2" opacity=".55"/>
        <path d="M184 174 Q152 148 122 144" fill="none" stroke="#93c5fd" stroke-width="1.2" opacity=".5"/>
        <!-- Sayap Kanan -->
        <path d="M202 150 Q254 112 304 106 Q284 146 270 190 L202 190 Z" fill="#1e3a5f" stroke="#0f172a" stroke-width="1.4"/>
        <path d="M212 154 Q254 122 292 118" fill="none" stroke="#93c5fd" stroke-width="1.4" opacity=".65"/>
        <path d="M214 164 Q252 134 286 130" fill="none" stroke="#93c5fd" stroke-width="1.2" opacity=".55"/>
        <path d="M216 174 Q248 148 278 144" fill="none" stroke="#93c5fd" stroke-width="1.2" opacity=".5"/>
        <!-- Badan Tengah Istana -->
        <rect x="148" y="156" width="104" height="44" rx="2" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.2"/>
        <g fill="#334155" opacity=".7">
          <rect x="158" y="164" width="6" height="36" rx="1"/>
          <rect x="172" y="164" width="6" height="36" rx="1"/>
          <rect x="186" y="164" width="6" height="36" rx="1"/>
          <rect x="208" y="164" width="6" height="36" rx="1"/>
          <rect x="222" y="164" width="6" height="36" rx="1"/>
          <rect x="236" y="164" width="6" height="36" rx="1"/>
        </g>
        <path d="M196 156 L200 128 L204 156 Z" fill="#334155"/>
      </g>

      <!-- Perbukitan & Taman Hijau -->
      <path d="M0 202 Q90 184 200 200 T400 192 V280 H0 Z" fill="#22c55e"/>
      <path d="M0 218 Q120 206 200 218 T400 210 V280 H0 Z" fill="#16a34a"/>

      <!-- Jalan Setapak Menuju Tengah -->
      <polygon points="178,204 222,204 274,280 126,280" fill="url(#iknPath)"/>
      <line x1="200" y1="204" x2="200" y2="280" stroke="#ffffff" stroke-width="2" stroke-dasharray="10 8" opacity=".75"/>

      <!-- Pepohonan Rindang Kiri & Kanan -->
      <g>
        <circle cx="38" cy="216" r="22" fill="#15803d"/>
        <circle cx="24" cy="224" r="16" fill="#166534"/>
        <circle cx="72" cy="226" r="18" fill="#15803d"/>
        <circle cx="362" cy="214" r="24" fill="#15803d"/>
        <circle cx="330" cy="226" r="17" fill="#166534"/>
        <circle cx="384" cy="224" r="15" fill="#166534"/>
      </g>

      <!-- Semak Depan Halus -->
      <path d="M0 258 Q40 242 82 256 T130 280 H0 Z" fill="#14532d" opacity=".88"/>
      <path d="M400 256 Q356 240 318 258 T270 280 H400 Z" fill="#14532d" opacity=".88"/>
    </svg>`;
}

function avatarHtml(size, mood = "idle", skinOverride = null, eqOverride = null, genderOverride = null) {
  const skin = skinOverride !== null ? skinOverride : (S.u?.skin || 0);
  const eq = eqOverride !== null ? eqOverride : S.eq;
  const g = genderOverride !== null ? genderOverride : (S.u?.gender || "m");
  return `<div class="av" style="width:${size}px;height:${size * 1.07}px" onclick="tapMascot(this)">${renderFoxSvg(skin, eq, mood, g)}<div class="bub"></div></div>`;
}

function tapMascot(el) {
  const b = el.querySelector(".bub");
  if (!b) return;
  b.textContent = pick(TIPS);
  b.classList.add("on");
  const cls = pick(["j", "sp"]);
  el.classList.remove("j", "sp");
  void el.offsetWidth;
  el.classList.add(cls);
  beep(700 + Math.random() * 300, 0.09, "triangle");
  clearTimeout(el._t);
  el._t = setTimeout(() => {
    b.classList.remove("on");
    el.classList.remove("j", "sp");
  }, 1800);
}

let _ptrFrame = 0;
if (window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
  document.addEventListener("pointermove", (ev) => {
    if (_ptrFrame) return;
    _ptrFrame = 1;
    requestAnimationFrame(() => {
      _ptrFrame = 0;
      document.querySelectorAll(".av svg").forEach((svg) => {
        const r = svg.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return;
        const dx = ev.clientX - (r.left + r.width / 2);
        const dy = ev.clientY - (r.top + r.height * 0.45);
        const d = Math.hypot(dx, dy) || 1;
        const m = Math.min(3.2, d / 40);
        svg.style.setProperty("--ex", (dx / d) * m + "px");
        svg.style.setProperty("--ey", (dy / d) * m + "px");
      });
    });
  });
}

/* =====================================================================
5. SHELL, NAVIGASI & MODAL
   ===================================================================== */
function applyTheme() {
  const mode = S.opt.th;
  const root = document.documentElement;
  if (mode === "auto") root.removeAttribute("data-theme");
  else root.dataset.theme = mode;
  document.body.classList.toggle("rm", !!S.opt.rm);
}

function updateShell() {
  const showNav = S.logged && !S.isAdmin && S.u && !G && !C && !["login", "onb", "set", "pending", "admin"].includes(tab);
  $("top").classList.toggle("hid", !(S.logged && !S.isAdmin && S.u) || !!G || !!C || ["login", "pending", "admin"].includes(tab));
  $("nav").classList.toggle("hid", !showNav);

  if (S.u) {
    $("tn").textContent = S.u.name;
    $("tl").textContent = `Lv ${getLevel()} · ${getTier()}`;
    $("tx").style.width = `${(S.xp % 300) / 3}%`;
    $("tf").innerHTML = `${ic("flame", 15, true)} ${S.sk.n}`;
    $("tc").innerHTML = `${ic("coin", 15)} ${S.coin}`;
    $("tav").innerHTML = renderFoxSvg(S.u.skin || 0, S.eq, "idle", S.u.gender || "m");
  }

  $("nav").innerHTML = [
    ["home", "home", "Beranda"],
    ["misi", "map", "Misi"],
    ["arena", "play", "Arena"],
    ["liga", "trophy", "Liga"],
    ["prof", "user", "Profil"]
  ]
    .map(([k, ico, label]) => `<button class="${tab === k ? "on" : ""}" onclick="go('${k}')">${ic(ico, 24)}${label}</button>`)
    .join("");
}

function go(nextTab) {
  if (G && G.tm) clearInterval(G.tm);
  clearInterval(catTimer);
  tab = nextTab;
  G = null;
  C = null;
  editMode = false;
  closeModal();
  render();
  window.scrollTo(0, 0);
}

function render() {
  applyTheme();
  resetTimersIfNeeded();
  saveState();

  if (!S.logged && tab !== "login") tab = "login";
  if (S.isAdmin && tab !== "admin") tab = "admin";
  if (S.logged && !S.isAdmin && !S.u && tab !== "onb") tab = "onb";
  if (S.logged && !S.isAdmin && S.u && !["onb", "pending", "login"].includes(tab)) {
    const rec = (S.users || []).find((x) => x.email && x.email.toLowerCase() === S.u.email.toLowerCase());
    if (rec && rec.status !== "approved") tab = "pending";
  }
  updateShell();

  const screens = {
    login: renderLogin,
    onb: renderOnboarding,
    pending: renderPending,
    admin: renderAdmin,
    home: renderHome,
    misi: renderMisi,
    arena: renderArena,
    liga: renderLiga,
    prof: renderProfile,
    set: renderSettings
  };
  (screens[tab] || renderHome)();
}

function closeModal() {
  const m = $("md");
  if (m) m.remove();
}

function openModal(html) {
  closeModal();
  document.body.insertAdjacentHTML(
    "beforeend",
    `<div id="md" onclick="if(event.target===this)closeModal()"><div class="card pop">${html}</div></div>`
  );
}

document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") { closeModal(); return; }
  if (ev.target && ["INPUT", "TEXTAREA", "SELECT"].includes(ev.target.tagName)) return;
  if (C) {
    const idx = ["A", "B", "C", "D", "E"].indexOf(ev.key.toUpperCase());
    if (idx >= 0 && C.qs[C.i].o[idx]) { C.a[C.i] = idx; drawCat(); }
    else if (ev.key === "ArrowRight" && C.i < C.qs.length - 1) { C.i++; drawCat(); }
    else if (ev.key === "ArrowLeft" && C.i > 0) { C.i--; drawCat(); }
    else if (ev.key.toUpperCase() === "R") { C.d[C.i] = !C.d[C.i]; drawCat(); }
  } else if (G && !G.done) {
    const n = Number(ev.key);
    if (n >= 1 && n <= 5 && !G.hid.includes(n - 1) && G.qs[G.i].o[n - 1]) answerArena(n - 1);
  } else if (G && G.done && (ev.key === "Enter" || ev.key === " ")) {
    ev.preventDefault();
    if (G.i >= G.qs.length - 1) finishArena();
    else { G.i++; nextArenaQuestion(); }
  }
});

/* =====================================================================
6. LOGIN, PENDAFTARAN & ONBOARDING (PILIH GENDER + SUPABASE OAUTH)
   ===================================================================== */
let authMode = "in";
let authErr = "";
let showPw = false;
let regSkin = 0;
let regGender = "m";

function togglePwVis(inputId, btn) {
  const el = $(inputId);
  if (!el) return;
  showPw = !showPw;
  el.type = showPw ? "text" : "password";
  btn.textContent = showPw ? "Tutup" : "Lihat";
}

function setAuthMode(mode) {
  authMode = mode;
  authErr = "";
  renderLogin();
}

function renderLogin() {
  const googleIcon = `<svg width="18" height="18" viewBox="0 0 24 24"><path fill="#2f8a4c" d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5a4.7 4.7 0 0 1-2 3.1v2.6h3.3c1.9-1.8 3-4.4 3-7.5z"/><path fill="#2f8a4c" fill-opacity=".85" d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.6c-.9.6-2.1 1-3.4 1-2.6 0-4.9-1.8-5.7-4.2H2.9v2.7A10 10 0 0 0 12 22z"/><path fill="#2f8a4c" fill-opacity=".7" d="M6.3 13.8a6 6 0 0 1 0-3.6V7.5H2.9a10 10 0 0 0 0 9l3.4-2.7z"/><path fill="#2f8a4c" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 2.9 7.5l3.4 2.7C7.1 7.8 9.4 6 12 6z"/></svg>`;

  const formIn = `
    <form onsubmit="event.preventDefault();doEmailLogin()">
      <div class="f-gap">
        <label class="fld-lbl" for="le">Email</label>
        <input class="in" id="le" type="email" autocomplete="email" placeholder="nama@email.com" style="margin-bottom:0" />
      </div>
      <div class="f-gap">
        <div class="row sb" style="margin-bottom:4px">
          <label class="fld-lbl" for="lp" style="margin:0">Kata sandi</label>
          <button type="button" class="mu" style="font-size:11px;color:var(--gr)" onclick="openForgotModal()">Lupa sandi?</button>
        </div>
        <div class="pw-wrap">
          <input class="in" id="lp" type="${showPw ? "text" : "password"}" autocomplete="current-password" placeholder="Minimal 6 karakter" />
          <button type="button" class="pw-eye" onclick="togglePwVis('lp',this)">${showPw ? "Tutup" : "Lihat"}</button>
        </div>
      </div>
      <button type="submit" class="btn w" style="margin-top:4px">Masuk</button>
    </form>
    <div class="divider">atau</div>
    <button type="button" class="btn s w" onclick="doGoogleDemo()">${googleIcon} Masuk dengan Google</button>`;

  const formUp = `
    <form onsubmit="event.preventDefault();doRegister()">
      <div class="row" style="justify-content:center;margin-bottom:8px" id="reg-av">${avatarHtml(88, "happy", regSkin, [], regGender)}</div>
      <div class="row" style="justify-content:center;margin-bottom:8px">
        ${[["m", "Cowok"], ["f", "Cewek"], ["h", "Berhijab"]].map(([k, l]) =>
          `<button type="button" class="chp reg-gd ${regGender === k ? "on" : ""}" style="padding:4px 10px;font-size:11.5px" onclick="regGender='${k}';$('reg-av').innerHTML=avatarHtml(88,'happy',regSkin,[],'${k}');document.querySelectorAll('.reg-gd').forEach(b=>b.classList.toggle('on',b.textContent==='${l}'))">${l}</button>`
        ).join("")}
      </div>
      <div class="row" style="justify-content:center;margin-bottom:10px">
        ${SKINS.map((k, i) => `<button type="button" class="chp reg-sk ${regSkin === i ? "on" : ""}" style="padding:4px 10px;font-size:11.5px" onclick="regSkin=${i};$('reg-av').innerHTML=avatarHtml(88,'happy',${i},[],regGender);document.querySelectorAll('.reg-sk').forEach((b,j)=>b.classList.toggle('on',j===${i}))">${k.name}</button>`).join("")}
      </div>
      <div class="f-gap">
        <label class="fld-lbl" for="rn">Nama panggilan</label>
        <input class="in" id="rn" maxlength="24" placeholder="Contoh: Rizal" style="margin-bottom:0" />
      </div>
      <div class="g2 f-gap">
        <div>
          <label class="fld-lbl" for="rp">Jabatan CPNS</label>
          <input class="in" id="rp" placeholder="Analis SDMA" style="margin-bottom:0" />
        </div>
        <div>
          <label class="fld-lbl" for="ri">Instansi / K/L</label>
          <input class="in" id="ri" placeholder="Badan Gizi Nasional" style="margin-bottom:0" />
        </div>
      </div>
      <div class="f-gap">
        <label class="fld-lbl" for="re">Email</label>
        <input class="in" id="re" type="email" autocomplete="email" placeholder="nama@email.com" style="margin-bottom:0" />
      </div>
      <div class="g2 f-gap">
        <div>
          <label class="fld-lbl" for="rp1">Kata sandi</label>
          <input class="in" id="rp1" type="password" placeholder="Min. 6 karakter" style="margin-bottom:0" />
        </div>
        <div>
          <label class="fld-lbl" for="rp2">Ulangi sandi</label>
          <input class="in" id="rp2" type="password" placeholder="Sama persis" style="margin-bottom:0" />
        </div>
      </div>
      <button type="submit" class="btn w" style="margin-top:4px">Daftar &amp; Mulai Belajar →</button>
    </form>`;

  $("app").innerHTML = `
    <div class="auth-shell">
      <div class="scene" style="height:295px">
        ${citySceneSvg()}
        <div style="position:absolute;left:0;right:0;top:16px;text-align:center;z-index:2">
          <div style="font-size:11.5px;font-weight:900;color:#0f172a;letter-spacing:.16em;text-shadow:0 1px 6px rgba(255,255,255,.95)">LATIHAN CAT SKD &amp; SKB</div>
          <h1 style="font-size:36px;color:#0c4a6e;margin-top:2px;text-shadow:0 2px 10px rgba(255,255,255,.95)">Siap ASN</h1>
        </div>
        <div style="position:absolute;left:50%;bottom:8px;transform:translateX(-50%);z-index:2">${avatarHtml(136, "happy", regSkin, [], regGender)}</div>
      </div>

      <div class="card" style="margin-top:14px">
        <div class="auth-tabs">
          <button type="button" class="auth-tab ${authMode === "in" ? "on" : ""}" onclick="setAuthMode('in')">Masuk</button>
          <button type="button" class="auth-tab ${authMode === "up" ? "on" : ""}" onclick="setAuthMode('up')">Daftar Baru</button>
        </div>
        ${authErr ? `<div class="err-box">${authErr}</div>` : ""}
        ${authMode === "in" ? formIn : formUp}
      </div>
    </div>`;
}

function openForgotModal() {
  openModal(`
    <h2>Lupa Kata Sandi?</h2>
    <p class="mu" style="margin-bottom:12px">Silakan hubungi Admin Siap ASN untuk mereset kata sandi akunmu.</p>
    <button class="btn w" onclick="closeModal()">Mengerti</button>`);
}

async function doGoogleDemo() {
  if (typeof isCloudReady === "function" && isCloudReady()) {
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin }
    });
    if (error) {
      authErr = "Gagal login Google: " + error.message;
      renderLogin();
    }
    return;
  }
  toast("Koneksi server belum siap.");
}

async function doEmailLogin() {
  const email = $("le").value.trim().toLowerCase();
  const pass = $("lp").value;
  if (!/.+@.+\..+/.test(email)) { authErr = "Format email belum benar."; return renderLogin(); }
  if (pass.length < 6) { authErr = "Kata sandi minimal 6 karakter."; return renderLogin(); }

  if (email === "admin@siapasn.id" && pass === "admin123") {
    authErr = "";
    S.logged = 1;
    S.isAdmin = 1;
    tab = "admin";
    toast("Masuk sebagai Admin");
    render();
    return;
  }

  const rec = (S.users || []).find((x) => x.email.toLowerCase() === email);
  if (!rec) {
    authErr = "Email belum terdaftar. Silakan pindah ke tab Daftar Baru.";
    return renderLogin();
  }
  const okPass = await verifyPassword(pass, rec.pass);
  if (!okPass) {
    authErr = "Kata sandi tidak sesuai.";
    return renderLogin();
  }
  if (rec.pass && !rec.pass.startsWith("sha256:") && !rec.pass.startsWith("fnv:")) {
    rec.pass = await hashPassword(pass);
  }

  authErr = "";
  S.isAdmin = 0;
  S.logged = 1;
  S.u = {
    name: rec.name,
    email: rec.email,
    pos: rec.pos || "",
    ins: rec.ins || "",
    exam: (S.u && S.u.email === rec.email ? S.u.exam : S.cfg.defaultExam) || "",
    target: (S.u && S.u.email === rec.email ? S.u.target : 410) || 410,
    skin: rec.skin || 0,
    gender: rec.gender || "m"
  };
  applyUserProgress(rec.email);
  tab = rec.status === "rejected" ? "pending" : "home";
  toast(`Selamat datang kembali, ${rec.name}!`);
  render();
}

async function doRegister() {
  const name = $("rn").value.trim();
  const pos = $("rp").value.trim();
  const ins = $("ri").value.trim();
  const email = $("re").value.trim().toLowerCase();
  const p1 = $("rp1").value;
  const p2 = $("rp2").value;

  if (name.length < 2) { authErr = "Nama panggilan minimal 2 karakter."; return renderLogin(); }
  if (!pos || !ins) { authErr = "Jabatan CPNS dan Instansi/Kementerian wajib diisi."; return renderLogin(); }
  if (!/.+@.+\..+/.test(email)) { authErr = "Format email belum benar."; return renderLogin(); }
  if (email === "admin@siapasn.id") { authErr = "Email ini tidak dapat digunakan."; return renderLogin(); }
  if (p1.length < 6) { authErr = "Kata sandi minimal 6 karakter."; return renderLogin(); }
  if (p1 !== p2) { authErr = "Konfirmasi kata sandi tidak cocok."; return renderLogin(); }
  if ((S.users || []).some((x) => x.email.toLowerCase() === email)) {
    authErr = "Email sudah terdaftar. Silakan masuk di tab Masuk.";
    return renderLogin();
  }

  authErr = "";
  if (!S.users) S.users = [];
  const hashed = await hashPassword(p1);
  const newUser = {
    id: "u" + Date.now(),
    name,
    email,
    pass: hashed,
    pos,
    ins,
    skin: regSkin,
    gender: regGender,
    status: "approved",
    xp: 0,
    coin: 80,
    streak: 0
  };
  S.users.unshift(newUser);
  S.logged = 1;
  S.isAdmin = 0;
  S.u = { name, email, pos, ins, exam: S.cfg.defaultExam || "", target: 410, skin: regSkin, gender: regGender };
  applyUserProgress(email);
  tab = "home";
  jingle([523, 659, 784]);
  toast("Akun berhasil dibuat! Selamat belajar.");
  render();
}

function targetBreakdown(t) {
  const r = t / 550;
  const tw = Math.max(PG.TWK, Math.round(150 * r));
  const ti = Math.max(PG.TIU, Math.round(175 * r));
  const tk = Math.max(PG.TKP, t - tw - ti > 0 ? Math.min(225, t - tw - ti) : PG.TKP);
  return `Rencana skor: TWK <b>${tw}</b> (${Math.ceil(tw / 5)}/30 benar), TIU <b>${ti}</b> (${Math.ceil(ti / 5)}/35 benar), TKP <b>${tk}</b> (rata-rata ${(tk / 45).toFixed(1)}/soal).`;
}

function renderOnboarding() {
  const u = S.u || {
    name: "",
    pos: "",
    ins: "",
    target: 410,
    exam: "",
    skin: 0,
    gender: "m"
  };
  window._selectedSkin = u.skin || 0;
  window._selectedGender = u.gender || "m";

  $("app").innerHTML = `
    <div class="card">
      <h1>${editMode ? "Ubah Profil" : "Lengkapi Profil Peserta"}</h1>
      <p class="mu">Data ini menyesuaikan target skor dan materi SKB-mu.</p>
      <div style="margin:10px auto;display:flex;justify-content:center" id="obav">${avatarHtml(128, "happy", window._selectedSkin, S.eq, window._selectedGender)}</div>
      <div class="row" style="justify-content:center;margin-bottom:8px">
        ${[["m", "Cowok"], ["f", "Cewek"], ["h", "Berhijab"]].map(([k, l]) =>
          `<button type="button" class="chp gd-btn ${window._selectedGender === k ? "on" : ""}" onclick="selectGender('${k}')">${l}</button>`
        ).join("")}
      </div>
      <div class="row" style="justify-content:center;margin-bottom:12px">
        ${SKINS.map((k, i) => `<button type="button" class="chp skin-btn ${window._selectedSkin === i ? "on" : ""}" onclick="selectSkin(${i})">${k.name}</button>`).join("")}
      </div>
      <input class="in" id="on" placeholder="Nama panggilan" value="${u.name}" />
      <input class="in" id="op" placeholder="Jabatan yang dilamar" value="${u.pos}" />
      <input class="in" id="oi" placeholder="Instansi / Kementerian" value="${u.ins}" />
      <label class="mu">Tanggal ujian SKD (opsional)</label>
      <input class="in" id="oe" type="date" value="${u.exam}" />
      <div class="row sb"><b>Target skor SKD</b><b id="otv" style="color:var(--gr)">${u.target}</b></div>
      <input type="range" id="ot" min="311" max="550" value="${u.target}" style="width:100%;margin:6px 0" oninput="$('otv').textContent=this.value;$('otd').innerHTML=targetBreakdown(+this.value)" />
      <div class="fb" id="otd">${targetBreakdown(u.target)}</div>
      <div class="row" style="margin-top:12px">
        ${editMode ? `<button class="btn s" onclick="go('set')">Batal</button>` : ""}
        <button class="btn" style="flex:1" onclick="saveOnboarding()">${editMode ? "Simpan Perubahan" : "Mulai Petualangan →"}</button>
      </div>
    </div>`;
}

function selectGender(g) {
  window._selectedGender = g;
  $("obav").innerHTML = avatarHtml(128, "happy", window._selectedSkin, S.eq, g);
  document.querySelectorAll(".gd-btn").forEach((b) => b.classList.toggle("on", b.textContent === ({ m: "Cowok", f: "Cewek", h: "Berhijab" }[g])));
}

function selectSkin(idx) {
  window._selectedSkin = idx;
  $("obav").innerHTML = avatarHtml(128, "happy", idx, S.eq, window._selectedGender);
  document.querySelectorAll(".skin-btn").forEach((b, i) => b.classList.toggle("on", i === idx));
}

function saveOnboarding() {
  const name = $("on").value.trim();
  if (!name) return toast("Isi nama panggilan dulu");
  const email = (S.u && S.u.email) || `${name.toLowerCase().replace(/[^a-z0-9]/g, "")}@gmail.com`;
  const pos = $("op").value.trim();
  const ins = $("oi").value.trim();
  S.u = {
    name,
    email,
    pos,
    ins,
    exam: $("oe").value || S.cfg.defaultExam || "",
    target: +$("ot").value,
    skin: window._selectedSkin || 0,
    gender: window._selectedGender || "m"
  };
  if (!S.users) S.users = [];
  const exist = S.users.find((x) => x.email && x.email.toLowerCase() === email.toLowerCase());
  if (!exist) {
    S.users.unshift({
      id: "u" + Date.now(),
      name,
      email,
      pos,
      ins,
      skin: S.u.skin,
      gender: S.u.gender,
      status: "approved",
      xp: 0,
      coin: 80,
      streak: 0
    });
  } else {
    exist.name = name; exist.pos = pos; exist.ins = ins; exist.skin = S.u.skin; exist.gender = S.u.gender;
    exist.status = exist.status === "rejected" ? "rejected" : "approved";
  }
  tab = "home";
  editMode = false;
  toast("Profil diperbarui!");
  jingle([523, 659, 784]);
  render();
}

/* =====================================================================
7. BERANDA
   ===================================================================== */
const getBestSkd = () => {
  const h = S.hist.filter((x) => x.k === "SKD");
  return h.length ? h.reduce((a, b) => (b.tot > a.tot ? b : a)) : null;
};

function progressRing(pct, color, text, sub) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return `
    <svg viewBox="0 0 130 130" width="130" height="130">
      <circle cx="65" cy="65" r="${r}" fill="none" stroke="var(--s2)" stroke-width="13"/>
      <circle cx="65" cy="65" r="${r}" fill="none" stroke="${color}" stroke-width="13" stroke-linecap="round"
              stroke-dasharray="${c * Math.min(1, pct)} ${c}" transform="rotate(-90 65 65)" style="transition:stroke-dasharray .8s"/>
      <text x="65" y="64" text-anchor="middle" font-size="26" font-weight="900" fill="var(--tx)">${text}</text>
      <text x="65" y="82" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--mu)">${sub}</text>
    </svg>`;
}

function daysLeftText() {
  if (!S.u.exam) return "";
  const d = Math.ceil((new Date(S.u.exam) - new Date(todayStr())) / 864e5);
  return d >= 0 ? `${d} hari menuju ujian` : "Tanggal ujian sudah lewat";
}

const DAILY_MISSIONS = [
  { t: "Jawab 10 soal", g: 10, v: () => S.dm.a, r: [30, 20] },
  { t: "Raih streak 5 di Arena", g: 1, v: () => S.dm.s, r: [40, 25] },
  { t: "Selesaikan 1 sesi latihan", g: 1, v: () => S.dm.g, r: [30, 20] }
];

const WEEKLY_MISSIONS = [
  { t: "Kumpulkan 500 XP minggu ini", g: 500, v: () => S.wm.xp, r: [150, 80] },
  { t: "Selesaikan 1 simulasi CAT", g: 1, v: () => S.wm.cat, r: [120, 60] }
];

function renderMissionCard(list, key, label) {
  return `
    <div class="card">
      <h2>${label}</h2>
      ${list.map((m, i) => {
        const v = Math.min(m.g, m.v());
        const ok = v >= m.g;
        const claimed = S[key].c[i];
        return `
          <div style="margin-bottom:11px">
            <div class="row sb nw">
              <b style="font-size:13.5px">${m.t}</b>
              ${claimed
                ? `<span class="chip">Diklaim</span>`
                : ok
                  ? `<button class="btn g sm" onclick="claimMission('${key}',${i})">+${m.r[0]} XP · +${m.r[1]}</button>`
                  : `<span class="mu">${v}/${m.g}</span>`}
            </div>
            <div class="bar" style="margin-top:5px"><i style="width:${(v / m.g) * 100}%;background:var(--go)"></i></div>
          </div>`;
      }).join("")}
    </div>`;
}

function claimMission(key, i) {
  const m = (key === "dm" ? DAILY_MISSIONS : WEEKLY_MISSIONS)[i];
  if (S[key].c[i] || m.v() < m.g) return;
  S[key].c[i] = 1;
  addXP(m.r[0]);
  S.coin += m.r[1];
  saveState();
  confetti();
  jingle([659, 880]);
  render();
}

function renderHome() {
  const b = getBestSkd();
  const u = S.u;
  const tot = b ? b.tot : 0;
  const weakest = Object.entries(S.h).map(([k, v]) => ({ k, a: v[0] / v[1] })).sort((x, y) => x.a - y.a)[0];
  const week = [...Array(7)].map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { l: ["M", "S", "S", "R", "K", "J", "S"][d.getDay()], active: S.days.includes(d.toDateString()) };
  });

  $("app").innerHTML = `
    ${S.cfg && S.cfg.announcement ? `<div class="ann-banner">📢 ${S.cfg.announcement}</div>` : ""}
    <div class="card lead">
      <div class="row nw" style="align-items:flex-end">
        <div style="flex:none;margin-top:12px">${avatarHtml(104, tot >= 311 ? "happy" : "idle")}</div>
        <div>
          <h1>Halo, ${u.name}!</h1>
          <p class="mu">${u.pos || "Calon ASN"}${u.ins ? " · " + u.ins : ""}</p>
          <p class="mu">${daysLeftText()}</p>
          <button class="btn g sm" style="margin-top:9px" onclick="go('misi')">Lanjutkan Misi →</button>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="row sb">
        <h2>Target Skor SKD</h2>
        <button class="chp" style="padding:4px 10px" onclick="openEditTarget()">Ubah</button>
      </div>
      <div class="row nw">
        <div style="flex:none">${progressRing(tot / u.target, tot >= u.target ? "var(--gr)" : "var(--go)", tot || "—", "dari " + u.target)}</div>
        <div style="flex:1;min-width:0">
          ${["TWK", "TIU", "TKP"].map((k) => {
            const v = b ? b[k.toLowerCase()] : 0;
            return `
              <div style="margin-bottom:9px">
                <div class="row sb" style="font-size:12px;font-weight:900"><span>${k} ${v}</span><span class="mu">PG ${PG[k]}</span></div>
                <div class="bar"><i style="width:${(v / MAX_SCORE[k]) * 100}%;background:${v >= PG[k] ? CAT_COLOR[k] : "var(--rd)"}"></i><u style="left:${(PG[k] / MAX_SCORE[k]) * 100}%"></u></div>
              </div>`;
          }).join("")}
        </div>
      </div>
      <div class="fb">
        ${b
          ? (b.pass ? `Semua ambang batas terpenuhi. Sekarang kejar target ${u.target}.` : "Belum lolos PG di semua subtes. Ingat: ketiganya harus terpenuhi bersamaan.")
          : "Belum ada simulasi CAT. Kerjakan satu di tab Arena untuk melihat posisimu."}
        <br/><span class="mu">${targetBreakdown(u.target)}</span>
      </div>
    </div>

    <div class="card">
      <h2>Konsistensi Mingguan</h2>
      <div class="row sb">
        ${week.map((d) => `
          <div style="text-align:center">
            <div style="width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:${d.active ? "var(--go)" : "var(--s2)"};color:${d.active ? "#3a2502" : "var(--mu)"}">
              ${d.active ? ic("flame", 18, true) : ""}
            </div>
            <span class="mu">${d.l}</span>
          </div>`).join("")}
      </div>
    </div>

    ${renderMissionCard(DAILY_MISSIONS, "dm", "Misi Harian")}

    ${weakest && weakest.a < 0.8 ? `
      <div class="card">
        <h2>Fokus Belajar</h2>
        <p class="mu" style="margin-bottom:8px">Akurasi terendahmu: <b>${weakest.k}</b> (${Math.round(weakest.a * 100)}%).</p>
        <button class="btn s w" onclick="topic='WR';go('arena')">Latih soal yang pernah salah (${S.wr.length})</button>
      </div>` : ""}`;
}

function openEditTarget() {
  openModal(`
    <h2>Ubah Target SKD</h2>
    <input type="range" id="et" min="311" max="550" value="${S.u.target}" style="width:100%" oninput="$('etv').textContent=this.value;$('etd').innerHTML=targetBreakdown(+this.value)" />
    <div class="row sb"><b>Target</b><b id="etv">${S.u.target}</b></div>
    <div class="fb" id="etd">${targetBreakdown(S.u.target)}</div>
    <div class="row" style="margin-top:12px">
      <button class="btn s" onclick="closeModal()">Batal</button>
      <button class="btn" onclick="S.u.target=+$('et').value;closeModal();render()">Simpan</button>
    </div>`);
}

/* =====================================================================
8. PETA MISI (SKD & SKB)
   ===================================================================== */
const STAGES = {
  SKD: [
    { id: "s1", t: "Gerbang TWK", d: "Pilar negara, UUD 1945, integritas, merit. Lulus stage: akurasi ≥ 60%.", cat: "TWK" },
    { id: "s2", t: "Lembah TIU", d: "Deret angka, silogisme, aritmetika, verbal.", cat: "TIU" },
    { id: "s3", t: "Pos TKP", d: "Pelayanan publik, kerja tim, anti gratifikasi.", cat: "TKP" },
    { id: "s4", t: "Boss CAT SKD", d: "Simulasi 110 soal (30 TWK, 35 TIU, 45 TKP) berskala 550. Lulus bila semua ambang batas terpenuhi.", boss: "SKD" }
  ],
  SKB: [
    { id: "b1", t: "Regulasi & Teknis", d: "Materi SKB dinamis menyesuaikan jabatan yang kamu daftarkan + regulasi dasar ASN.", cat: "SKB" },
    { id: "b2", t: "Boss CAT SKB", d: "Simulasi CAT SKB berskala 500 (estimasi latihan). Lulus bila skor ≥ 60%.", boss: "SKB" }
  ]
};

function renderMisi() {
  const list = STAGES[track];
  const doneFlags = list.map((s) => (S.stg[s.id] || 0) > 0);
  const activeIdx = doneFlags.indexOf(false);
  const doneCount = doneFlags.filter(Boolean).length;
  const pct = Math.round((doneCount / list.length) * 100);
  const mapHeight = list.length * 124 + 50;

  const pts = list.map((s, i) => ({
    s,
    i,
    x: i % 2 === 0 ? 112 : 288,
    y: 66 + i * 120
  }));

  let fullPath = "";
  if (pts.length > 1) {
    fullPath = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const midY = (a.y + b.y) / 2;
      fullPath += ` C ${a.x} ${midY}, ${b.x} ${midY}, ${b.x} ${b.y}`;
    }
  }

  const greenSegs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    if (!doneFlags[i]) break;
    const a = pts[i], b = pts[i + 1];
    const midY = (a.y + b.y) / 2;
    greenSegs.push(`<path d="M ${a.x} ${a.y} C ${a.x} ${midY}, ${b.x} ${midY}, ${b.x} ${b.y}" fill="none" stroke="#2f8a4c" stroke-width="10" stroke-linecap="round"/>`);
  }

  $("app").innerHTML = `
    <div class="row sb" style="margin-bottom:6px">
      <div>
        <h1>Road Map Misi</h1>
        <p class="mu">${track === "SKD" ? "Taklukkan 3 subtes menuju Boss CAT SKD." : "Pahami regulasi & teknis jabatan menuju Boss CAT SKB."}</p>
      </div>
      <div class="row">
        ${["SKD", "SKB"].map((k) => `<button class="chp ${track === k ? "on" : ""}" onclick="track='${k}';renderMisi()">${k}</button>`).join("")}
      </div>
    </div>

    <div class="card" style="padding:12px 15px;margin-bottom:12px">
      <div class="row sb" style="font-size:12.5px;font-weight:900;margin-bottom:6px">
        <span>Progres Rute ${track}</span>
        <span style="color:var(--gr)">${doneCount} / ${list.length} Stage (${pct}%)</span>
      </div>
      <div class="bar"><i style="width:${pct}%"></i></div>
    </div>

    <div class="roadmap-wrap">
      <div class="roadmap-stage" style="height:${mapHeight}px">
        <svg class="rm-svg" viewBox="0 0 400 ${mapHeight}">
          <circle cx="48" cy="140" r="14" fill="rgba(47,138,76,0.16)"/>
          <circle cx="352" cy="110" r="18" fill="rgba(47,138,76,0.14)"/>
          <circle cx="348" cy="265" r="13" fill="rgba(47,138,76,0.16)"/>
          <circle cx="52" cy="310" r="16" fill="rgba(47,138,76,0.14)"/>
          ${fullPath ? `
            <path d="${fullPath}" fill="none" stroke="rgba(27,42,33,0.14)" stroke-width="26" stroke-linecap="round"/>
            <path d="${fullPath}" fill="none" stroke="#e4decb" stroke-width="20" stroke-linecap="round"/>
            <path d="${fullPath}" fill="none" stroke="#fffdf7" stroke-width="3" stroke-dasharray="9 10" stroke-linecap="round"/>
          ` : ""}
          ${greenSegs.join("")}
        </svg>

        ${pts.map(({ s, i, x, y }) => {
          const st = doneFlags[i] ? "done" : i === activeIdx ? "act" : "lk";
          const stars = S.stg[s.id] || 0;
          const badgeBg = st === "done" ? "#1c5d33" : st === "act" ? "#2f8a4c" : "#94a3b8";
          const badgeTxt = st === "done" ? "✓" : st === "act" ? (i + 1) : "•";
          return `
            <div class="rm-node" style="left:${(x / 400) * 100}%;top:${y}px">
              <button class="rm-disc ${st}" onclick="openStage('${s.id}')" aria-label="${s.t}">
                ${st === "done" ? ic("check", 30) : st === "lk" ? ic("lock", 25) : ic(s.boss ? "trophy" : "star", 30, true)}
                <span class="rm-badge" style="background:${badgeBg};color:#fff">${badgeTxt}</span>
              </button>
              <div class="rm-pill">${s.t}</div>
              ${st === "done" ? `<div class="rm-stars">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</div>` : st === "act" ? `<div class="mu" style="font-size:10.5px;color:var(--gt)">Stage aktif</div>` : ""}
            </div>`;
        }).join("")}
      </div>
      <div class="rm-legend">
        <span style="color:var(--gr)">● Selesai</span>
        <span style="color:var(--gt)">● Aktif</span>
        <span>● Terkunci</span>
      </div>
    </div>

    ${renderMissionCard(WEEKLY_MISSIONS, "wm", "Misi Mingguan")}`;
}

function openStage(id) {
  const list = STAGES[track];
  const idx = list.findIndex((s) => s.id === id);
  const s = list[idx];
  if (idx > 0 && !(S.stg[list[idx - 1].id] > 0)) return toast("Selesaikan " + list[idx - 1].t + " dulu");
  openModal(`
    <h2>${s.t}</h2>
    <p class="mu" style="margin-bottom:12px">${s.d}</p>
    <div class="row">
      <button class="btn s" onclick="closeModal()">Tutup</button>
      <button class="btn" onclick="closeModal();${s.boss ? `startCat('${s.boss}','${s.id}')` : `startArena('${s.cat}','${s.id}')`}">Mulai →</button>
    </div>`);
}

/* =====================================================================
9. ARENA KUIS (FILTER DINAMIS target_pos + EVALUASI ACCORDION)
   ===================================================================== */
function getArenaPool(tp = topic) {
  const allQ = getAllQuestions();
  if (tp === "ALL") return allQ.filter((q) => q.c !== "SKB");
  if (tp === "WR") return allQ.filter((q) => S.wr.includes(q.id));
  if (tp === "SKB") {
    const userPos = String(S.u?.pos || "").trim().toLowerCase();
    const skbAll = allQ.filter((q) => q.c === "SKB");
    if (!userPos) return skbAll;
    const matched = skbAll.filter((q) => {
      const t = String(q.target_pos || "UMUM").trim().toLowerCase();
      return t !== "umum" && (userPos.includes(t) || t.includes(userPos));
    });
    const umum = skbAll.filter((q) => String(q.target_pos || "UMUM").toLowerCase() === "umum");
    return matched.length ? [...matched, ...umum] : skbAll;
  }
  return allQ.filter((q) => q.c === tp);
}

function renderArena() {
  const count = getArenaPool().length;
  $("app").innerHTML = `
    <h1 style="margin-bottom:10px">Arena Latihan</h1>
    <div class="card">
      <h2>Kuis Arena Cepat</h2>
      <p class="mu" style="margin-bottom:10px">Latihan fokus dengan batas waktu dan pembahasan langsung setiap soal.</p>
      <div class="row" style="margin-bottom:12px">
        ${[["ALL", "Campuran"], ["TWK", "TWK"], ["TIU", "TIU"], ["TKP", "TKP"], ["SKB", "SKB"], ["WR", `Remedial (${S.wr.length})`]]
          .map(([k, l]) => `<button class="chp ${topic === k ? "on" : ""}" onclick="topic='${k}';renderArena()">${l}</button>`)
          .join("")}
      </div>
      <button class="btn w" ${count ? "" : "disabled"} onclick="startArena(topic)">Mulai (${Math.min(8, count)} soal)</button>
    </div>
    <div class="card">
      <h2>Simulasi CAT SKD</h2>
      <p class="mu" style="margin-bottom:10px">Format BKN: 110 soal (30 TWK, 35 TIU, 45 TKP), 100 menit, skala resmi 550.</p>
      <button class="btn g w" onclick="startCat('SKD')">Mulai Simulasi SKD</button>
    </div>
    <div class="card">
      <h2>Simulasi CAT SKB</h2>
      <p class="mu" style="margin-bottom:10px">Otomatis memprioritaskan materi sesuai jabatan <b>${S.u?.pos || "Umum ASN"}</b>, 90 menit, skala estimasi 500.</p>
      <button class="btn s w" onclick="startCat('SKB')">Mulai Simulasi SKB</button>
    </div>`;
}

function startArena(tp, stg = null) {
  const pool = getArenaPool(tp);
  if (!pool.length) return toast("Belum ada soal untuk topik ini");
  G = {
    tp,
    stg,
    qs: shuffle(pool).slice(0, stg ? 6 : 8),
    i: 0,
    pts: 0,
    st: 0,
    bst: 0,
    ok: 0,
    fr: 0,
    rv: [],
    bots: [],
    dd: 0,
    hid: [],
    done: 0,
    t: 20,
    tm: null
  };
  updateShell();
  nextArenaQuestion();
}

function nextArenaQuestion() {
  G.done = 0;
  G.t = 20;
  G.hid = [];
  G.dd = 0;
  drawArenaQuestion();
  clearInterval(G.tm);
  if (!S.opt.timer) return;
  G.tm = setInterval(() => {
    G.t -= 0.1;
    const bar = $("tb");
    if (bar) bar.style.width = `${Math.max(0, Math.min(100, (G.t / 20) * 100))}%`;
    const txt = $("tx2");
    if (txt) txt.textContent = `${Math.max(0, Math.ceil(G.t))}s`;
    if (G.t <= 0) answerArena(-1);
  }, 100);
}

const arenaRank = () => [{ n: "Kamu", p: G.pts, me: 1 }, ...G.bots].sort((a, b) => b.p - a.p);
const streakMul = () => [1, 1, 1.2, 1.5, 1.5, 2][Math.min(G.st, 5)];
const getScore5 = (q, i) => (i < 0 || i === undefined ? 0 : q.k ? q.k[i] : i === q.a ? 5 : 0);

function recordAnswer(q, sc) {
  const h = S.h[q.s] || [0, 0];
  h[1]++;
  if (sc === 5) h[0]++;
  S.h[q.s] = h;
  if (sc < 5) {
    if (!S.wr.includes(q.id)) S.wr.push(q.id);
  } else {
    S.wr = S.wr.filter((x) => x !== q.id);
  }
}

function drawArenaQuestion() {
  const q = G.qs[G.i];
  $("app").innerHTML = `
    <div class="row sb">
      <button class="chp" onclick="if(confirm('Keluar dari latihan?')){clearInterval(G.tm);go('arena')}">${ic("x", 14)}</button>
      <b>Soal ${G.i + 1}/${G.qs.length}</b>
      <span class="chip">⭐ ${G.pts}</span>
      ${G.st >= 2 ? `<span class="chip f"><span class="fl">${ic("flame", 15, true)}</span> ${G.st} · x${streakMul()}</span>` : ""}
      ${S.opt.timer ? `<span class="chip" id="tx2">20s</span>` : ""}
    </div>
    ${G.bots.length ? `<div class="race" style="margin-top:8px">${arenaRank().map((r, i) => `<span class="${r.me ? "me" : ""}">#${i + 1} ${r.n} ${r.p}</span>`).join("")}</div>` : ""}
    ${S.opt.timer ? `<div class="tbar"><i id="tb" style="width:100%"></i></div>` : ""}
    <div class="card">
      <span class="tag">${q.c} · ${q.s}</span>
      <p style="font-size:16.5px;font-weight:800;margin:6px 0 2px">${q.q}</p>
    </div>
    <div id="ops"></div>
    <div id="fb"></div>
    <div class="row nw" id="pws">
      ${[["ff", "50:50"], ["tm", "+10 dtk"], ["dd", "Poin x2"]]
        .map(([k, l]) => {
          const disabled = S.pw[k] < 1 || (k === "tm" && !S.opt.timer);
          return `<button class="pw" id="pw${k}" ${disabled ? "disabled" : ""} onclick="usePowerUp('${k}')">${l} (${S.pw[k]})</button>`;
        })
        .join("")}
    </div>`;
  drawArenaOptions();
}

function drawArenaOptions() {
  const q = G.qs[G.i];
  $("ops").innerHTML = q.o
    .map((o, i) => `<button class="op ${G.hid.includes(i) ? "x" : ""}" style="background:${OPTION_COLORS[i]}" onclick="answerArena(${i})"><b>${OPTION_SHAPES[i]}</b>${o}</button>`)
    .join("");
}

function usePowerUp(k) {
  if (G.done || S.pw[k] < 1) return;
  if (k === "tm" && !S.opt.timer) return toast("Timer sedang dimatikan");
  const q = G.qs[G.i];
  if (k === "ff") {
    if (G.hid.length) return;
    G.hid = q.o
      .map((_, i) => i)
      .filter((i) => getScore5(q, i) < 5)
      .sort((a, b) => getScore5(q, a) - getScore5(q, b))
      .slice(0, 2);
    drawArenaOptions();
  }
  if (k === "tm") G.t += 10;
  if (k === "dd") {
    if (G.dd) return;
    G.dd = 1;
    toast("Poin x2 aktif untuk soal ini");
  }
  S.pw[k]--;
  saveState();
  const btn = $("pw" + k);
  btn.textContent = btn.textContent.replace(/\(\d+\)/, `(${S.pw[k]})`);
  if (S.pw[k] < 1) btn.disabled = true;
  beep(660);
}

function answerArena(i) {
  if (G.done) return;
  clearInterval(G.tm);
  G.done = 1;

  const q = G.qs[G.i];
  const sc = getScore5(q, i);
  const speed = S.opt.timer ? Math.max(0, Math.min(1, G.t / 20)) : 0.5;
  const pts = i < 0 ? 0 : Math.round((sc / 5) * (100 + speed * 100) * streakMul() * (G.dd ? 2 : 1));
  const good = sc >= 4;

  G.pts += pts;
  G.st = good ? G.st + 1 : 0;
  G.bst = Math.max(G.bst, G.st);
  if (good) G.ok++;
  G.fr += sc / 5;

  recordAnswer(q, sc);
  S.dm.a++;
  if (G.st >= 5) S.dm.s = 1;
  S.bst = Math.max(S.bst, G.st);
  G.rv.push({ q, i, sc, pts });
  saveState();

  [...$("ops").children].forEach((b, j) => {
    b.onclick = null;
    b.classList.add(getScore5(q, j) === 5 ? "ok" : "no");
  });
  document.querySelectorAll(".pw").forEach((b) => (b.disabled = true));

  sc === 5 ? jingle([660, 880]) : sc >= 3 ? beep(520, 0.2) : beep(180, 0.25, "sawtooth");

  const isLast = G.i >= G.qs.length - 1;
  const mood = sc === 5 ? "happy" : sc >= 3 ? "idle" : "sad";
  const keyIdx = q.k ? q.k.indexOf(5) : q.a;
  $("fb").innerHTML = `
    <div class="card pop">
      <div class="row nw">
        ${avatarHtml(64, mood)}
        <div>
          <b style="font-size:15.5px">${i < 0 ? "Waktu habis!" : sc === 5 ? "Tepat!" : sc >= 3 ? "Hampir tepat" : "Belum tepat"} ${pts ? "+" + pts : ""}</b>
          ${q.k && i >= 0 ? `<div class="mu">Skor opsimu ${q.k[i]}/5</div>` : ""}
        </div>
      </div>
      <div style="margin-top:8px;padding:10px 12px;border-radius:10px;background:var(--s2);border-left:4px solid ${sc === 5 ? "var(--gr)" : "var(--go)"}">
        <div style="font-size:11.5px;font-weight:900;color:var(--gr);margin-bottom:3px">💡 KUNCI &amp; INTI MATERI</div>
        <div style="font-size:12.5px;font-weight:800;margin-bottom:4px">Jawaban tepat: ${q.o[keyIdx]}</div>
        <div style="font-size:13px;line-height:1.5">${q.w}</div>
      </div>
      <button class="btn w" style="margin-top:10px" onclick="${isLast ? "finishArena()" : "G.i++;nextArenaQuestion()"}">
        ${isLast ? "Lihat Hasil" : "Soal berikutnya →"}
      </button>
    </div>`;
  $("fb").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function buildReviewItemHtml(x, idx, defaultOpen = false) {
  const q = x.q;
  const ansIdx = x.i;
  const sc = x.sc;
  const keyIdx = q.k ? q.k.indexOf(5) : q.a;
  const isPerfect = sc === 5;
  const badgeColor = isPerfect ? "var(--gr)" : sc >= 3 ? "#d97706" : "var(--rd)";
  const badgeLabel = isPerfect ? "Benar (5)" : sc > 0 && q.k ? `Skor ${sc}/5` : ansIdx === undefined || ansIdx < 0 ? "Kosong (0)" : "Salah (0)";

  return `
    <details ${defaultOpen ? "open" : ""} style="border:1px solid var(--bd);border-radius:12px;padding:10px 12px;margin-bottom:8px;background:var(--s1)">
      <summary style="cursor:pointer;list-style:none;outline:none">
        <div class="row sb nw" style="gap:8px;align-items:flex-start">
          <div style="min-width:0;flex:1">
            <div style="font-size:11px;font-weight:900;color:var(--mu);margin-bottom:2px">#${idx + 1} · ${q.c}${q.s ? " · " + q.s : ""}</div>
            <div style="font-size:13.5px;font-weight:800;line-height:1.35">${q.q}</div>
          </div>
          <span style="flex:none;font-size:11px;font-weight:900;padding:3px 8px;border-radius:999px;color:#fff;background:${badgeColor}">${badgeLabel}</span>
        </div>
      </summary>
      <div style="margin-top:10px;padding-top:10px;border-top:1px dashed var(--bd)">
        <div class="g2" style="gap:8px;margin-bottom:8px">
          <div style="padding:8px 10px;border-radius:8px;background:var(--s2);font-size:12px">
            <div class="mu" style="font-size:10.5px;font-weight:800;margin-bottom:2px">JAWABANMU</div>
            <b style="color:${isPerfect ? "var(--gr)" : "var(--rd)"}">${ansIdx === undefined || ansIdx < 0 ? "Tidak dijawab" : q.o[ansIdx]}</b>
          </div>
          <div style="padding:8px 10px;border-radius:8px;background:rgba(47,138,76,.12);font-size:12px">
            <div style="font-size:10.5px;font-weight:900;color:var(--gr);margin-bottom:2px">KUNCI BENAR</div>
            <b style="color:var(--gr)">${q.o[keyIdx]}</b>
          </div>
        </div>
        <div style="padding:9px 11px;border-radius:8px;background:var(--s2);border-left:4px solid var(--gr);font-size:12.5px;line-height:1.5">
          <b style="color:var(--gr)">💡 Inti Materi:</b> ${q.w}
        </div>
      </div>
    </details>`;
}

function renderArenaReviewList() {
  const el = $("arena-rev-list");
  if (!el || !lastArenaReview) return;
  const items = lastArenaReview
    .map((x, idx) => ({ x, idx }))
    .filter(({ x }) => {
      if (revFilter === "WRONG") return x.sc < 5;
      if (revFilter === "OK") return x.sc === 5;
      return true;
    });
  if (!items.length) {
    el.innerHTML = `<div class="mu" style="text-align:center;padding:14px 0">Tidak ada soal pada filter ini.</div>`;
    return;
  }
  el.innerHTML = items.map(({ x, idx }, k) => buildReviewItemHtml(x, idx, k === 0)).join("");
}

function finishArena() {
  const g = G;
  const acc = g.fr / g.qs.length;
  const xp = Math.round(g.pts / 5) + 20;
  const coins = Math.round(g.pts / 40) + (acc >= 0.8 ? 30 : 0);

  addXP(xp);
  S.coin += coins;
  S.gm++;
  S.dm.g++;
  if (acc >= 0.8) S.win++;

  let stars = 0;
  if (g.stg) {
    stars = acc >= 1 ? 3 : acc >= 0.8 ? 2 : acc >= 0.6 ? 1 : 0;
    if (stars > (S.stg[g.stg] || 0)) S.stg[g.stg] = stars;
  }

  lastArenaReview = g.rv;
  const wrongCnt = g.rv.filter((x) => x.sc < 5).length;
  revFilter = wrongCnt > 0 ? "WRONG" : "ALL";

  saveState();
  G = null;
  if (acc >= 0.8 || stars === 3) confetti();
  updateShell();

  const replayArgs = g.stg ? `'${g.tp}','${g.stg}'` : `'${g.tp}'`;
  $("app").innerHTML = `
    <div class="card pop" style="text-align:center">
      <div style="display:flex;justify-content:center">${avatarHtml(100, acc >= 0.6 ? "happy" : "idle")}</div>
      <h1>${g.stg ? (stars ? "Stage Selesai!" : "Stage Belum Lulus") : "Latihan Selesai!"}</h1>
      ${g.stg ? `<div style="font-size:30px;color:var(--go)">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</div><p class="mu">${stars ? "" : "Butuh akurasi minimal 60%. Coba lagi!"}</p>` : ""}
      <p class="mu">Poin ${g.pts} · Tepat ${g.ok}/${g.qs.length} · Akurasi ${Math.round(acc * 100)}% · Streak terbaik ${g.bst}</p>
      <b>+${xp} XP · +${coins} koin</b>
    </div>
    <div class="card">
      <div class="row sb" style="margin-bottom:8px">
        <h2 style="margin:0">Pembahasan Ringkas</h2>
        <span class="mu" style="font-size:11.5px">Ketuk soal untuk buka/tutup</span>
      </div>
      <div class="row" style="gap:6px;margin-bottom:10px">
        ${[
          ["WRONG", `Perlu Dipelajari (${wrongCnt})`],
          ["OK", `Benar (${g.rv.length - wrongCnt})`],
          ["ALL", `Semua (${g.rv.length})`]
        ].map(([k, l]) => `<button class="chp ar-rf ${revFilter === k ? "on" : ""}" onclick="revFilter='${k}';document.querySelectorAll('.ar-rf').forEach(b=>b.classList.toggle('on',b.textContent==='${l}'));renderArenaReviewList()">${l}</button>`).join("")}
      </div>
      <div id="arena-rev-list"></div>
    </div>
    <div class="row">
      <button class="btn" onclick="startArena(${replayArgs})">Latihan lagi</button>
      <button class="btn s" onclick="go('${g.stg ? "misi" : "home"}')">${g.stg ? "Peta Misi" : "Beranda"}</button>
    </div>`;
  renderArenaReviewList();
  window.scrollTo(0, 0);
}

/* =====================================================================
10. SIMULASI CAT SKD & SKB (MODAL DAFTAR SOAL + EVALUASI ANTI-JENUH)
   ===================================================================== */
const formatTime = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

function startCat(kind, stg = null) {
  const byCat = (c, target) => {
    const pool = shuffle(getAllQuestions().filter((q) => q.c === c));
    return pool.slice(0, Math.min(target, pool.length));
  };
  const qs = kind === "SKD"
    ? [...byCat("TWK", 30), ...byCat("TIU", 35), ...byCat("TKP", 45)]
    : (() => {
        const userPos = String(S.u?.pos || "").trim().toLowerCase();
        const skbAll = getAllQuestions().filter((q) => q.c === "SKB");
        const matched = userPos
          ? skbAll.filter((q) => {
              const t = String(q.target_pos || "UMUM").trim().toLowerCase();
              return t !== "umum" && (userPos.includes(t) || t.includes(userPos));
            })
          : [];
        const umum = skbAll.filter((q) => String(q.target_pos || "UMUM").toLowerCase() === "umum");
        const combined = [...shuffle(matched), ...shuffle(umum)];
        return combined.slice(0, Math.min(100, combined.length));
      })();
  C = {
    k: kind,
    stg,
    qs,
    i: 0,
    a: {},
    d: {},
    rem: kind === "SKD" ? 6000 : 5400
  };
  updateShell();
  clearInterval(catTimer);
  catTimer = setInterval(() => {
    C.rem--;
    const el = $("ct");
    if (el) el.textContent = formatTime(C.rem);
    if (C.rem <= 0) finishCat();
  }, 1000);
  drawCat();
}

function drawCat() {
  const q = C.qs[C.i];
  const answered = Object.keys(C.a).length;
  const doubtful = Object.values(C.d).filter(Boolean).length;

  $("app").innerHTML = `
    <div class="card" style="padding:10px 14px;margin-bottom:10px">
      <div class="row sb nw">
        <div>
          <b style="font-size:14.5px">CAT ${C.k} · ${C.i + 1}/${C.qs.length}</b>
          <div class="mu" style="font-size:11px">Terjawab ${answered}/${C.qs.length}${doubtful ? ` · Ragu ${doubtful}` : ""}</div>
        </div>
        <span class="chip" id="ct">${formatTime(C.rem)}</span>
        <div class="row nw" style="gap:6px">
          <button class="btn s sm" onclick="openCatMap()">Daftar Soal</button>
          <button class="btn r sm" onclick="if(confirm('Akhiri ujian sekarang?'))finishCat()">Selesai</button>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="row sb" style="margin-bottom:8px">
        <span class="tag">${q.c}${q.s ? " · " + q.s : ""}</span>
        ${C.d[C.i] ? `<span class="badge-warn">Ragu-ragu</span>` : ""}
      </div>
      <p style="font-size:16px;font-weight:800;line-height:1.5;margin:4px 0 14px">${q.q}</p>
      ${q.o.map((o, i) => `
        <button class="op neu ${C.a[C.i] === i ? "sel" : ""}" onclick="C.a[${C.i}]=${i};drawCat()">
          <b>${String.fromCharCode(65 + i)}</b>${o}
        </button>`).join("")}
      <div class="row sb" style="margin-top:12px">
        <button class="btn s sm" ${C.i === 0 ? "disabled" : ""} onclick="if(C.i>0){C.i--;drawCat()}">← Sebelumnya</button>
        <button class="btn g sm" onclick="C.d[C.i]=!C.d[C.i];drawCat()">${C.d[C.i] ? "Batal ragu" : "Ragu-ragu"}</button>
        <button class="btn sm" ${C.i >= C.qs.length - 1 ? "disabled" : ""} onclick="if(C.i<C.qs.length-1){C.i++;drawCat()}">Berikutnya →</button>
      </div>
    </div>

    <p class="mu" style="text-align:center;font-size:11.5px">Tips: Gunakan keyboard <b>A–E</b> memilih, <b>←/→</b> ganti soal, <b>R</b> tandai ragu.</p>`;
}

function openCatMap() {
  catMapTab = C.k === "SKD" ? (C.qs[C.i]?.c || "ALL") : "ALL";
  openModal(`
    <div class="row sb" style="margin-bottom:10px">
      <h2 style="margin:0">Daftar Soal (${Object.keys(C.a).length}/${C.qs.length})</h2>
      <button class="chp" onclick="closeModal()">Tutup</button>
    </div>
    ${C.k === "SKD" ? `
      <div class="row" style="margin-bottom:10px;gap:6px">
        ${["ALL", "TWK", "TIU", "TKP"].map((t) => {
          const label = t === "ALL" ? "Semua" : t;
          return `<button class="chp cmap-tab ${catMapTab === t ? "on" : ""}" onclick="catMapTab='${t}';document.querySelectorAll('.cmap-tab').forEach(b=>b.classList.toggle('on',b.textContent==='${label}'));renderCatMapGrid()">${label}</button>`;
        }).join("")}
      </div>` : ""}
    <div class="ng" id="cmap-grid" style="max-height:52vh;overflow-y:auto;padding-right:4px"></div>
    <div class="row sb mu" style="margin-top:10px;font-size:11px">
      <span>● Hijau: Terjawab</span>
      <span>● Kuning: Ragu</span>
      <span>● Kosong</span>
    </div>`);
  renderCatMapGrid();
}

function renderCatMapGrid() {
  const el = $("cmap-grid");
  if (!el || !C) return;
  el.innerHTML = C.qs
    .map((q, n) => {
      if (catMapTab !== "ALL" && q.c !== catMapTab) return "";
      const cls = `${C.d[n] ? "db" : C.a[n] !== undefined ? "an" : ""} ${n === C.i ? "cu" : ""}`;
      return `<button class="${cls}" onclick="C.i=${n};closeModal();drawCat()">${n + 1}</button>`;
    })
    .join("");
}

function countUp(id, target) {
  let n = 0;
  const el = $(id);
  const step = Math.max(1, Math.round(target / 40));
  const iv = setInterval(() => {
    n = Math.min(target, n + step);
    if (el) el.textContent = n;
    if (n >= target) clearInterval(iv);
  }, 25);
}

function renderCatReviewList() {
  const el = $("cat-rev-list");
  if (!el || !lastCatReview) return;
  const items = lastCatReview
    .map((x, idx) => ({ x, idx }))
    .filter(({ x }) => {
      if (revCat !== "ALL" && x.q.c !== revCat) return false;
      if (revFilter === "WRONG") return x.sc < 5;
      if (revFilter === "OK") return x.sc === 5;
      return true;
    });
  if (!items.length) {
    el.innerHTML = `<div class="mu" style="text-align:center;padding:14px 0">Tidak ada soal pada filter ini.</div>`;
    return;
  }
  el.innerHTML = items.map(({ x, idx }, k) => buildReviewItemHtml(x, idx, k === 0)).join("");
}

function finishCat() {
  if (!C) return;
  clearInterval(catTimer);
  const c = C;
  C = null;

  const raw = { TWK: 0, TIU: 0, TKP: 0, SKB: 0 };
  const cnt = { TWK: 0, TIU: 0, TKP: 0, SKB: 0 };
  const revItems = [];
  c.qs.forEach((q, n) => {
    const a = c.a[n];
    const sc = getScore5(q, a);
    raw[q.c] += sc;
    cnt[q.c]++;
    recordAnswer(q, sc);
    revItems.push({ q, i: a, sc });
  });

  lastCatReview = revItems;
  const wrongCnt = revItems.filter((x) => x.sc < 5).length;
  revFilter = wrongCnt > 0 ? "WRONG" : "ALL";
  revCat = "ALL";

  const scores = {};
  let pass = false;
  let tot = 0;
  if (c.k === "SKD") {
    ["TWK", "TIU", "TKP"].forEach((k) => { scores[k] = cnt[k] ? Math.round((raw[k] / (cnt[k] * 5)) * MAX_SCORE[k]) : 0; });
    tot = scores.TWK + scores.TIU + scores.TKP;
    pass = ["TWK", "TIU", "TKP"].every((k) => scores[k] >= PG[k]);
    S.hist.push({ k: "SKD", d: todayStr(), twk: scores.TWK, tiu: scores.TIU, tkp: scores.TKP, tot, pass });
  } else {
    tot = cnt.SKB ? Math.round((raw.SKB / (cnt.SKB * 5)) * 500) : 0;
    pass = tot >= 300;
    S.hist.push({ k: "SKB", d: todayStr(), tot, pass });
  }

  S.hist = S.hist.slice(-20);
  const xp = 60 + (pass ? 80 : 0);
  addXP(xp);
  S.coin += 40;
  S.cat++;
  S.wm.cat++;
  if (c.stg && pass) S.stg[c.stg] = 3;
  saveState();
  updateShell();

  if (pass) confetti();
  pass ? jingle([523, 659, 784, 1047]) : beep(220, 0.3, "sawtooth");

  const rows = c.k === "SKD"
    ? ["TWK", "TIU", "TKP"].map((k) => {
        const p = scores[k];
        const minCorrect = Math.ceil(PG[k] / 5);
        return `
          <div style="margin-bottom:13px">
            <div class="row sb" style="font-weight:900;font-size:13.5px">
              <span>${k} ${p}/${MAX_SCORE[k]}</span>
              <span style="color:${p >= PG[k] ? "var(--gr)" : "var(--rd)"}">${p >= PG[k] ? "Lolos" : "Kurang " + (PG[k] - p)} (PG ${PG[k]})</span>
            </div>
            <div class="bar"><i style="width:${(p / MAX_SCORE[k]) * 100}%;background:${p >= PG[k] ? CAT_COLOR[k] : "var(--rd)"}"></i><u style="left:${(PG[k] / MAX_SCORE[k]) * 100}%"></u></div>
            <div class="mu">${k !== "TKP" ? `Setara ${Math.round(p / 5)}/${TOTAL_Q[k]} benar · minimal ${minCorrect}` : `Rata-rata ${(p / 45).toFixed(2)}/soal · minimal ${(PG.TKP / 45).toFixed(2)}`}</div>
          </div>`;
      }).join("")
    : `<div class="bar"><i style="width:${tot / 5}%"></i><u style="left:60%"></u></div><p class="mu">Skala estimasi 500, batas latihan 300.</p>`;

  $("app").innerHTML = `
    <div class="card pop" style="text-align:center">
      <div style="display:flex;justify-content:center">${avatarHtml(100, pass ? "happy" : "idle")}</div>
      <h1>${pass ? (c.k === "SKD" ? "Memenuhi Ambang Batas" : "Lulus Latihan SKB") : (c.k === "SKD" ? "Belum Memenuhi Ambang Batas" : "Belum Lulus")}</h1>
      <div style="font-size:46px;font-weight:900;color:var(--gr)" id="bigs">0</div>
      <p class="mu">dari ${c.k === "SKD" ? 550 : 500} · +${xp} XP · +40 koin</p>
    </div>
    <div class="card"><h2>Rincian ${c.k === "SKD" ? "vs Ambang Batas (KepmenPANRB 674/2026)" : ""}</h2>${rows}</div>
    <div class="card">
      <div class="row sb" style="margin-bottom:8px">
        <h2 style="margin:0">Pembahasan Ringkas</h2>
        <span class="mu" style="font-size:11.5px">Ketuk soal untuk buka/tutup</span>
      </div>
      <div class="row" style="gap:6px;margin-bottom:8px">
        ${[
          ["WRONG", `Perlu Dipelajari (${wrongCnt})`],
          ["OK", `Benar (${revItems.length - wrongCnt})`],
          ["ALL", `Semua (${revItems.length})`]
        ].map(([k, l]) => `<button class="chp cat-rf ${revFilter === k ? "on" : ""}" onclick="revFilter='${k}';document.querySelectorAll('.cat-rf').forEach(b=>b.classList.toggle('on',b.textContent==='${l}'));renderCatReviewList()">${l}</button>`).join("")}
      </div>
      ${c.k === "SKD" ? `
        <div class="row" style="gap:6px;margin-bottom:10px">
          ${["ALL", "TWK", "TIU", "TKP"].map((t) => {
            const label = t === "ALL" ? "Semua Subtes" : t;
            return `<button class="chp cat-cf ${revCat === t ? "on" : ""}" onclick="revCat='${t}';document.querySelectorAll('.cat-cf').forEach(b=>b.classList.toggle('on',b.textContent==='${label}'));renderCatReviewList()">${label}</button>`;
          }).join("")}
        </div>` : ""}
      <div id="cat-rev-list"></div>
    </div>
    <button class="btn w" onclick="go('${c.stg ? "misi" : "home"}')">Kembali</button>`;
  countUp("bigs", tot);
  renderCatReviewList();
  window.scrollTo(0, 0);
}

/* =====================================================================
11. LIGA (100% REAL USER TERDAFTAR — TANPA BOT)
   ===================================================================== */
function renderLiga() {
  const isWeek = ligaMode === "w";
  const approvedUsers = (S.users || []).filter((u) => u.status === "approved");

  let list = approvedUsers.map((u) => {
    const isMe = S.u && u.email.toLowerCase() === S.u.email.toLowerCase();
    return {
      n: u.name + (isMe ? " (Kamu)" : ""),
      sk: u.skin || 0,
      gd: isMe ? (S.u?.gender || "m") : (u.gender || "m"),
      t: isMe ? S.xp : (u.xp || 0),
      w: isMe ? (S.wm?.xp || 0) : (u.xp || 0),
      me: isMe ? 1 : 0,
      eq: isMe ? S.eq : []
    };
  });

  if (S.u && !list.some((x) => x.me)) {
    list.push({
      n: S.u.name + " (Kamu)",
      sk: S.u.skin || 0,
      gd: S.u.gender || "m",
      t: S.xp,
      w: S.wm?.xp || 0,
      me: 1,
      eq: S.eq
    });
  }

  list.sort((a, b) => (isWeek ? b.w - a.w : b.t - a.t));
  const val = (x) => (isWeek ? x.w : x.t);
  const myRank = Math.max(0, list.findIndex((x) => x.me));
  const lg = S.xp >= 6000 ? "Berlian" : S.xp >= 3000 ? "Emas" : S.xp >= 1000 ? "Perak" : "Perunggu";
  const podColors = ["#f6b93b", "#b8c4d1", "#d89668"];
  const daysReset = Math.ceil((new Date(weekKey()).getTime() + 7 * 864e5 - Date.now()) / 864e5);
  window._leagueList = list;

  $("app").innerHTML = `
    <div class="card">
      <div class="row sb">
        <div><h1>Liga ${lg}</h1><p class="mu">Peringkatmu #${myRank + 1} dari ${list.length} peserta · reset Senin (${daysReset} hari lagi)</p></div>
        <div class="row">
          <button class="chp ${isWeek ? "on" : ""}" onclick="ligaMode='w';renderLiga()">Mingguan</button>
          <button class="chp ${!isWeek ? "on" : ""}" onclick="ligaMode='t';renderLiga()">Total</button>
        </div>
      </div>
      ${list.length >= 1 ? `
      <div class="pod">
        ${[1, 0, 2].filter((i) => list[i]).map((i) => `
          <div>
            <div style="display:flex;justify-content:center">
              <div class="av" style="width:${i ? 54 : 66}px;height:${(i ? 54 : 66) * 1.07}px" onclick="openLeagueProfile(${i})">${renderFoxSvg(list[i].sk, list[i].eq, i === 0 ? "happy" : "idle", list[i].gd)}</div>
            </div>
            ${list[i].n.replace(" (Kamu)", "")}
            <div class="bk" style="height:${[76, 56, 42][i]}px;background:${podColors[i]}">${i + 1}</div>
          </div>`).join("")}
      </div>` : `<p class="mu" style="text-align:center;padding:18px 0">Belum ada peserta terdaftar.</p>`}
      ${list.map((u, i) => `
        <div class="lr ${u.me ? "me" : ""} ${isWeek && i < 3 ? "up" : ""}" onclick="openLeagueProfile(${i})">
          <div class="row sb nw"><b>#${i + 1} ${u.n}</b><b>${val(u).toLocaleString("id-ID")} XP</b></div>
          <div class="bar" style="margin:6px 0 3px;height:8px"><i style="width:${(val(u) / (val(list[0]) || 1)) * 100}%;background:${u.me ? "var(--gr)" : "var(--go)"}"></i></div>
          <span class="mu">${i ? `+${(val(list[i - 1]) - val(u)).toLocaleString("id-ID")} XP untuk menyalip ${list[i - 1].n.replace(" (Kamu)", "")}` : "Posisi puncak"}</span>
        </div>`).join("")}
    </div>`;
}

function openLeagueProfile(i) {
  const u = window._leagueList[i];
  openModal(`
    <div style="display:flex;justify-content:center"><div class="av" style="width:110px;height:118px">${renderFoxSvg(u.sk, u.eq, "happy", u.gd)}</div></div>
    <h2 style="text-align:center">${u.n}</h2>
    <p class="mu" style="text-align:center;margin-bottom:10px">Total ${u.t.toLocaleString("id-ID")} XP · minggu ini ${u.w} XP</p>
    <button class="btn s w" onclick="closeModal()">Tutup</button>`);
}

/* =====================================================================
12. PROFIL, LENCANA, LEMARI & TOKO (LATAR ISTANA GARUDA IKN)
   ===================================================================== */
const BADGES = [
  ["Pemula", "Selesaikan 1 latihan", () => S.gm, 1],
  ["Akurasi Tinggi", "Raih akurasi ≥ 80%", () => S.win, 1],
  ["Streak Api", "Streak 5 beruntun", () => S.bst, 5],
  ["Konsisten", "Selesaikan 10 latihan", () => S.gm, 10],
  ["Peserta CAT", "Selesaikan 3 simulasi", () => S.cat, 3],
  ["Lolos PG", "Penuhi PG di CAT SKD", () => S.hist.filter((h) => h.k === "SKD" && h.pass).length, 1],
  ["Disiplin 7", "Streak harian 7 hari", () => S.sk.n, 7]
];

function renderProfile() {
  const u = S.u;
  const hist = S.hist.filter((x) => x.k === "SKD").slice(-6);
  const tq = Object.values(S.h).reduce((a, v) => [a[0] + v[0], a[1] + v[1]], [0, 0]);
  const chart = hist.length
    ? `<svg viewBox="0 0 300 120" width="100%">
        <line x1="0" x2="300" y1="${110 - (311 / 550) * 100}" y2="${110 - (311 / 550) * 100}" stroke="var(--rd)" stroke-dasharray="4 4"/>
        <line x1="0" x2="300" y1="${110 - (u.target / 550) * 100}" y2="${110 - (u.target / 550) * 100}" stroke="var(--gr)" stroke-dasharray="4 4"/>
        ${hist.map((x, i) => {
          const bh = (x.tot / 550) * 100;
          return `<rect x="${i * 50 + 10}" y="${110 - bh}" width="30" height="${bh}" rx="6" fill="${x.pass ? "var(--gr)" : "var(--go)"}"/><text x="${i * 50 + 25}" y="${106 - bh}" text-anchor="middle" font-size="10" font-weight="900" fill="var(--tx)">${x.tot}</text>`;
        }).join("")}
      </svg><p class="mu">Garis merah = 311 · garis hijau = targetmu (${u.target})</p>`
    : `<p class="mu">Belum ada riwayat simulasi SKD.</p>`;

  $("app").innerHTML = `
    ${S.cfg && S.cfg.announcement ? `<div class="ann-banner">📢 ${S.cfg.announcement}</div>` : ""}
    <div class="scene" style="margin-bottom:12px;padding:12px 14px 16px">
      ${citySceneSvg()}
      <div style="position:relative;z-index:1">
        <div class="row sb nw"><span></span><button class="btn s sm" onclick="go('set')">${ic("gear", 16)} Pengaturan</button></div>
        <div style="display:flex;justify-content:center;margin-top:4px">${avatarHtml(138, "happy")}</div>
        <h1 style="text-align:center;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.45)">${u.name}</h1>
        <p class="mu" style="text-align:center;color:#f8fafc;text-shadow:0 1px 4px rgba(0,0,0,.45)">${getTier()} · Level ${getLevel()}${u.pos ? " · " + u.pos : ""}</p>
        <div class="bar" style="margin:10px 0 2px;background:rgba(255,255,255,.32)"><i style="width:${(S.xp % 300) / 3}%;background:var(--go)"></i></div>
        <p class="mu" style="text-align:center;color:#f8fafc">${S.xp % 300}/300 XP ke level berikutnya</p>
      </div>
    </div>

    <div class="g3" style="margin-bottom:12px">
      ${[[S.gm, "Latihan"], [S.win, "Skor 80%+"], [tq[1] ? Math.round((tq[0] / tq[1]) * 100) + "%" : "—", "Akurasi"], [S.sk.n, "Streak hari"], [S.bst, "Streak jawab"], [S.cat, "Simulasi"]]
        .map(([a, b]) => `<div class="st"><b>${a}</b><span class="mu">${b}</span></div>`).join("")}
    </div>

    <div class="card"><h2>Riwayat Simulasi SKD</h2>${chart}</div>

    <div class="card">
      <h2>Lencana</h2>
      ${BADGES.map(([n, d, fn, g]) => {
        const v = Math.min(g, fn());
        const ok = v >= g;
        return `<div style="margin-bottom:10px;opacity:${ok ? 1 : 0.8}"><div class="row sb"><b style="font-size:13.5px">${ok ? "✔ " : ""}${n}</b><span class="mu">${d} · ${v}/${g}</span></div><div class="bar" style="height:8px;margin-top:4px"><i style="width:${(v / g) * 100}%;background:${ok ? "var(--gr)" : "var(--go)"}"></i></div></div>`;
      }).join("")}
    </div>

    <div class="card">
      <h2>Lemari &amp; Toko</h2>
      <p class="mu" style="margin-bottom:8px">Saldo: ${S.coin} koin</p>
      <div class="g2">
        ${SHOP_ITEMS.map((it) => {
          const ow = S.own.includes(it.id);
          const eq = S.eq.includes(it.id);
          return `<div class="st" style="padding:12px"><b style="font-size:14px">${it.name}</b><span class="mu">${ow ? (eq ? "Dipakai" : "Dimiliki") : it.price + " koin"}</span><button class="btn ${ow ? "s" : "g"} sm w" style="margin-top:6px" onclick="buyItem('${it.id}',${it.price})">${ow ? (eq ? "Lepas" : "Pakai") : "Beli"}</button></div>`;
        }).join("")}
      </div>
      <h2 style="margin-top:14px">Power-up</h2>
      <div class="g3">
        ${[["ff", "50:50", 40], ["tm", "+10 dtk", 30], ["dd", "Poin x2", 60]].map(([k, n, p]) =>
          `<div class="st"><b style="font-size:13px">${n}</b><span class="mu">punya ${S.pw[k]}</span><button class="btn g sm w" style="margin-top:6px" onclick="buyPowerUp('${k}',${p})">${p}</button></div>`
        ).join("")}
      </div>
    </div>`;
}

function buyItem(id, price) {
  if (S.own.includes(id)) {
    S.eq = S.eq.includes(id) ? S.eq.filter((x) => x !== id) : [...S.eq, id];
  } else {
    if (S.coin < price) return toast("Koin belum cukup");
    S.coin -= price;
    S.own.push(id);
    S.eq.push(id);
    confetti();
    jingle([784, 988]);
  }
  render();
}

function buyPowerUp(k, price) {
  if (S.coin < price) return toast("Koin belum cukup");
  S.coin -= price;
  S.pw[k]++;
  beep(780);
  render();
}

/* =====================================================================
13. PENGATURAN & LOGOUT
   ===================================================================== */
async function doLogout() {
  try {
    if (typeof isCloudReady === "function" && isCloudReady()) {
      await sb.auth.signOut();
    }
  } catch (err) {
    console.warn("Gagal signOut Supabase:", err);
  }
  S.logged = 0;
  S.isAdmin = 0;
  saveState();
  tab = "login";
  render();
}

function renderSwitch(k, label, desc) {
  return `
    <div class="row sb nw" style="padding:10px 0;border-bottom:1px solid var(--bd)">
      <div><b>${label}</b><div class="mu">${desc}</div></div>
      <button class="sw ${S.opt[k] ? "on" : ""}" onclick="S.opt.${k}=S.opt.${k}?0:1;render()"><i></i></button>
    </div>`;
}

function renderSettings() {
  $("app").innerHTML = `
    <div class="row sb" style="margin-bottom:10px">
      <h1>Pengaturan</h1>
      <button class="btn s sm" onclick="go('prof')">Kembali</button>
    </div>
    <div class="card">
      ${renderSwitch("snd", "Efek suara", "Nada saat menjawab dan naik level")}
      ${renderSwitch("timer", "Timer Arena (20 detik)", "Matikan untuk mode santai tanpa bonus kecepatan")}
      ${renderSwitch("rm", "Kurangi animasi", "Maskot dan efek lebih tenang")}
      <div style="padding-top:10px">
        <b>Tema</b>
        <div class="row" style="margin-top:6px">
          ${[["auto", "Otomatis"], ["light", "Terang"], ["dark", "Gelap"]].map(([k, l]) =>
            `<button class="chp ${S.opt.th === k ? "on" : ""}" onclick="S.opt.th='${k}';render()">${l}</button>`
          ).join("")}
        </div>
      </div>
    </div>
    <div class="card">
      <h2>Akun &amp; Data</h2>
      <div class="row">
        <button class="btn s" onclick="editMode=true;tab='onb';render()">Ubah profil</button>
        <button class="btn s" onclick="doLogout()">Keluar</button>
        <button class="btn r" onclick="resetActiveUserProgress()">Reset progres</button>
      </div>
    </div>
    <div class="card">
      <h2>Tentang Sistem Poin</h2>
      <p class="mu" style="line-height:1.55">
        SKD CPNS 2026 (CAT BKN): 110 soal, 100 menit. TWK (30 soal) dan TIU (35 soal) bernilai 5 per jawaban benar, 0 jika salah/kosong.
        TKP (45 soal) bernilai 1–5 menurut pilihan, kosong 0. Nilai maksimal TWK 150, TIU 175, TKP 225, total 550.
        Ambang batas formasi umum (KepmenPANRB 674/2026): TWK 65, TIU 80, TKP 166, dan ketiganya harus terpenuhi bersamaan.
      </p>
    </div>`;
}

function resetActiveUserProgress() {
  if (!confirm("Hapus progres akun ini dan mulai dari awal? (Akun lain tidak akan terpengaruh)")) return;
  const email = S.u?.email;
  const prog = JSON.parse(JSON.stringify(DEFAULT_USER_PROGRESS));
  PROGRESS_KEYS.forEach((k) => { S[k] = prog[k]; });
  if (email) {
    try { localStorage.removeItem(userStorageKey(email)); } catch (err) {}
  }
  saveState();
  toast("Progres akun ini telah direset.");
  tab = "home";
  render();
}

/* =====================================================================
14. LAYAR STATUS AKUN (JIKA DITOLAK ADMIN)
   ===================================================================== */
function renderPending() {
  const rec = (S.users || []).find((x) => x.email && x.email.toLowerCase() === (S.u?.email || "").toLowerCase()) || { status: "pending" };
  const isRejected = rec.status === "rejected";
  $("app").innerHTML = `
    <div class="card pop" style="max-width:440px;margin:28px auto;text-align:center">
      <div style="display:flex;justify-content:center">${avatarHtml(120, isRejected ? "sad" : "idle")}</div>
      <span class="${isRejected ? "badge-bad" : "badge-warn"}">${isRejected ? "Ditolak" : "Menunggu Persetujuan"}</span>
      <h1 style="margin:10px 0 6px">${isRejected ? "Akses Akun Ditolak" : "Akun Menunggu Admin"}</h1>
      <p class="mu" style="margin-bottom:14px">
        ${isRejected
          ? "Akses akun ini sedang dinonaktifkan Admin. Silakan hubungi Admin bila ada kekeliruan."
          : `Data <b>${S.u?.name || ""}</b> (${S.u?.pos || "-"} · ${S.u?.ins || "-"}) sedang diperiksa Admin.`}
      </p>
      <div class="row" style="justify-content:center">
        <button class="btn s sm" onclick="checkApprovalStatus()">Cek Status</button>
        <button class="btn sm" onclick="doLogout()">Keluar</button>
      </div>
    </div>`;
}

function checkApprovalStatus() {
  const rec = (S.users || []).find((x) => x.email && x.email.toLowerCase() === (S.u?.email || "").toLowerCase());
  if (rec && rec.status === "approved") {
    toast("Akunmu sudah aktif!");
    tab = "home";
    confetti();
    render();
  } else {
    toast("Status saat ini: " + (rec ? rec.status : "pending"));
  }
}
