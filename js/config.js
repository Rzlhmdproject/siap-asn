/* =====================================================================
1. IKON SVG & KONSTANTA BKN
   ===================================================================== */
const ICONS = {
  home: "M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14",
  play: "M7 4l13 8-13 8z",
  trophy: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 20h8",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  gear: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  flame: "M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z",
  coin: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 12h6",
  lock: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3",
  star: "M12 2l3 7 7 .6-5.3 4.7 1.7 7.2L12 17.8 5.6 21.5l1.7-7.2L2 9.6 9 9z",
  check: "M4 12l5 5L20 6",
  x: "M6 6l12 12M18 6L6 18"
};

const ic = (name, size = 22, filled = false) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${filled ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[name]}"/></svg>`;

const OPTION_COLORS = ["#e0474c", "#3b6fd4", "#e89b1c", "#22a06b", "#8b5cf6"];
const OPTION_SHAPES = ["▲", "◆", "●", "■", "★"];
const PG = { TWK: 65, TIU: 80, TKP: 166 };
const MAX_SCORE = { TWK: 150, TIU: 175, TKP: 225 };
const TOTAL_Q = { TWK: 30, TIU: 35, TKP: 45 };
const CAT_COLOR = { TWK: "#2f8a4c", TIU: "#e89b1c", TKP: "#3b6fd4" };

const SKINS = [
  { name: "Jingga", body: "#f08a3c", dark: "#a8501a", belly: "#fff0da" },
  { name: "Salju", body: "#d9e4ec", dark: "#7d93a8", belly: "#ffffff" },
  { name: "Hutan", body: "#86ad60", dark: "#46692f", belly: "#eef6dc" },
  { name: "Senja", body: "#d4678c", dark: "#8b3558", belly: "#ffe8ef" }
];

const SHOP_ITEMS = [
  { id: "hat", name: "Topi Petualang", price: 100 },
  { id: "glasses", name: "Kacamata Cerdas", price: 120 },
  { id: "cape", name: "Jubah Pejuang", price: 180 },
  { id: "aura", name: "Aura Bintang", price: 250 }
];

const TIERS = ["Calon Rekrut", "Peserta Setia", "Pejuang Merit", "Analis Muda", "Petarung CAT", "Garuda ASN"];

const TIPS = [
  "Satu soal lagi, yuk!",
  "TKP: pilih yang solutif dan sesuai aturan.",
  "Jangan terpaku di satu soal, atur waktumu.",
  "Streak jangan sampai putus!",
  "TIU: cek selisih dulu, baru rasio.",
  "Passing grade itu syarat minimal, kejar target!"
];
