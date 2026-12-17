// ============================================================
// core.js — logique métier pure (aucun DOM, réseau, ni stockage).
// Module ES importable par le navigateur (app.js) et par Node
// (tests). Toute fonction est testable unitairement.
// ============================================================

export const SLOT_MINUTES = 30;
export const NAME_MIN = 2;
export const NAME_MAX = 30;

// ----------------------------------------------------------
// Dates (dates "locales", jamais de timestamps UTC)
// ----------------------------------------------------------
export function pad2(n) {
  return String(n).padStart(2, "0");
}

// Date -> "YYYY-MM-DD" (locale)
export function dateKey(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

// "YYYY-MM-DD" -> Date locale
export function parseDateKey(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || "");
  if (!m) return null;
  const y = +m[1], mo = +m[2], day = +m[3];
  if (mo < 1 || mo > 12 || day < 1 || day > 31) return null;
  // Empêche le "roulis" JavaScript : new Date(2026, 1, 30) -> 2 mars !
  const d = new Date(y, mo - 1, day);
  if (d.getMonth() !== mo - 1 || d.getDate() !== day) return null;
  return d;
}

export function isSameDay(a, b) {
  return dateKey(a) === dateKey(b);
}

// Lundi (date locale, 00:00) de la semaine contenant d
export function mondayOf(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const shift = (x.getDay() + 6) % 7; // 0 = lundi
  x.setDate(x.getDate() - shift);
  return x;
}

export function addDays(d, n) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
}

// 7 Dates consécutives, du lundi au dimanche
export function weekDays(monday) {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

// Bascule semaine -> vue jour : si le jour courant (today) est dans la
// semaine affichée, on va sur ce jour ; sinon on reste sur le lundi.
export function dayAnchorFromWeek(weekMonday, today) {
  const days = weekDays(weekMonday);
  const kToday = dateKey(today);
  if (kToday >= dateKey(days[0]) && kToday <= dateKey(days[6])) {
    return new Date(today.getFullYear(), today.getMonth(), today.getDate());
  }
  return new Date(weekMonday.getFullYear(), weekMonday.getMonth(), weekMonday.getDate());
}

// ----------------------------------------------------------
// Créneaux : 1 heure, départ à l'heure ou à :30
// Identifiant de créneau : "YYYY-MM-DDTHH:MM" (ex. "2026-12-08T08:30")
// ----------------------------------------------------------
export function makeSlotId(dateStr, hour, minute = 0) {
  return `${dateStr}T${pad2(hour)}:${pad2(minute)}`;
}

// id -> { date, hour, minute } ou null si invalide
export function parseSlotId(id) {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(id || "");
  if (!m) return null;
  if (!parseDateKey(m[1])) return null;
  const hour = +m[2];
  const minute = +m[3];
  if (hour > 23 || (minute !== 0 && minute !== 30)) return null;
  return { date: m[1], hour, minute };
}

// Id de Date locale du début du créneau
export function slotDate(id) {
  const p = parseSlotId(id);
  if (!p) return null;
  const d = parseDateKey(p.date);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), p.hour, p.minute);
}

// Créneaux du jour, de firstHour:00 à (lastEndHour-1):30 inclus
// Par défaut 08:00 .. 22:30 -> 30 créneaux
export function slotsForDay(dateStr, firstHour = 8, lastEndHour = 23) {
  const out = [];
  for (let h = firstHour; h < lastEndHour; h++) {
    out.push(makeSlotId(dateStr, h, 0));
    out.push(makeSlotId(dateStr, h, 30));
  }
  return out;
}

export function slotTimeLabel(id) {
  const p = parseSlotId(id);
  return p ? `${pad2(p.hour)}:${pad2(p.minute)}` : id;
}

// ----------------------------------------------------------
// Jours de la semaine (libellés français)
// ----------------------------------------------------------
export const DAY_SHORT = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
export const DAY_FULL = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

export function dayIndex(d) {
  return (d.getDay() + 6) % 7; // 0 = lundi
}

// "Lun 08/12"
export function dayLabel(d) {
  return `${DAY_SHORT[dayIndex(d)]} ${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`;
}

// "Lundi 08/12" — jour en entier + date (en-tête de la vue semaine)
export function dayHeadLabel(d) {
  return `${DAY_FULL[dayIndex(d)]} ${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`;
}

// "Semaine du 07/12 au 13/12/2026"
export function weekRangeLabel(monday) {
  const sunday = addDays(monday, 6);
  return `Semaine du ${pad2(monday.getDate())}/${pad2(monday.getMonth() + 1)} au ${pad2(sunday.getDate())}/${pad2(sunday.getMonth() + 1)}/${sunday.getFullYear()}`;
}

// "Mercredi 09/12/2026"
export function dayFullLabel(d) {
  return `${DAY_FULL[dayIndex(d)]} ${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

// ----------------------------------------------------------
// Prénoms
// ----------------------------------------------------------
// { ok: true, name } ou { ok: false, error }
export function validateName(raw) {
  const name = (raw || "").trim().replace(/\s+/g, " ");
  if (name.length < NAME_MIN || name.length > NAME_MAX) {
    return { ok: false, error: `Le prénom doit faire entre ${NAME_MIN} et ${NAME_MAX} caractères.` };
  }
  if (!/^[À-ÖØ-öø-ÿA-Za-z][À-ÖØ-öø-ÿA-Za-z' -]*$/.test(name)) {
    return { ok: false, error: "Prénom invalide : lettres, espaces, apostrophe et tiret uniquement." };
  }
  return { ok: true, name };
}

// ----------------------------------------------------------
// Couleurs des bulles de présence
// ----------------------------------------------------------
// Palette fixe de 256 couleurs : 16 teintes × 16 clartés (25 %..85 %).
// Générée (pas de table codée en dur) : toujours les mêmes 256 valeurs.
export const PALETTE_HUES = 16;
export const PALETTE_LIGHTNESS = 16;

// HSL -> "#rrggbb" (h en degrés, s et l en 0..1)
function hslToHex(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = ((((h % 360) + 360) % 360) / 60);
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0, g = 0, b = 0;
  if (hp < 1) { r = c; g = x; }
  else if (hp < 2) { r = x; g = c; }
  else if (hp < 3) { g = c; b = x; }
  else if (hp < 4) { g = x; b = c; }
  else if (hp < 5) { r = x; b = c; }
  else { r = c; b = x; }
  const m = l - c / 2;
  const to = (v) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
  return "#" + to(r) + to(g) + to(b);
}

// Les 256 couleurs de la palette (ordre : teinte puis clarté croissante).
export function buildPalette() {
  const out = [];
  for (let i = 0; i < PALETTE_HUES; i++) {
    const hue = i * (360 / PALETTE_HUES);
    for (let j = 0; j < PALETTE_LIGHTNESS; j++) {
      out.push(hslToHex(hue, 0.75, (25 + j * 4) / 100));
    }
  }
  return out;
}

// Couleur au hasard dans la palette ; rng injectable pour les tests.
export function randomPaletteColor(rng = Math.random) {
  const pal = buildPalette();
  return pal[Math.floor(rng() * pal.length)];
}

// "#rrggbb" (avec ou sans majuscules) valide ?
export function isValidColor(c) {
  return typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
}

// Luminance relative sRGB (0 = noir, 1 = blanc) d'un "#rrggbb".
export function relativeLuminance(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

// Ratio de contraste WCAG 2.x entre deux couleurs "#rrggbb" (1 à 21).
export function contrastRatio(hex1, hex2) {
  const a = relativeLuminance(hex1);
  const b = relativeLuminance(hex2);
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return (hi + 0.05) / (lo + 0.05);
}

// Couleur du TEXTE lisible sur le fond `hex` : blanc ou noir pur, choisi
// par meilleur ratio de contraste (règle du seuil (L+0.05)^2 = 0.0525,
// soit L = 0.1791). Avec ces deux extrêmes, un ratio >= 4.5:1 est
// atteignable pour TOUTE luminance de fond (contrôle WCAG AA texte
// courant) — d'où le choix noir/blanc purs plutôt que quasi-noir.
export function textColorFor(hex) {
  return relativeLuminance(hex) <= 0.1791 ? "#ffffff" : "#000000";
}

// Couleur déterministe dérivée de l'identifiant navigateur (SHA-256) :
// repli STABLE pour les présences héritées sans couleur (pas de
// migration écrite : le même navigateur retombera toujours sur la
// même teinte).
export function colorForBrowser(browserId) {
  const h = sha256Hex(String(browserId || ""));
  const hue = (parseInt(h.slice(0, 8), 16) % 3600) / 10; // 0..359.9
  const light = 40 + (parseInt(h.slice(8, 12), 16) % 3) * 12; // 40/52/64
  return hslToHex(hue, 0.7, light / 100);
}

// ----------------------------------------------------------
// État : { version: 1, presences: [ {id, slot, name, browserId,
//          createdAt, color?} ] }
// `color` ("#rrggbb") est optionnel à l'écriture des versions
// précédentes : normalizeState le complète alors par colorForBrowser.
// ----------------------------------------------------------
export function normalizeState(s) {
  if (!s || typeof s !== "object" || !Array.isArray(s.presences)) {
    return { version: 1, presences: [] };
  }
  const presences = s.presences
    .filter(
      (p) =>
        p &&
        typeof p === "object" &&
        typeof p.slot === "string" &&
        parseSlotId(p.slot) !== null &&
        typeof p.name === "string" &&
        p.name.length > 0 &&
        typeof p.browserId === "string" &&
        p.browserId.length > 0
    )
    .map((p) => ({
      ...p,
      color: isValidColor(p.color) ? p.color.toLowerCase() : colorForBrowser(p.browserId)
    }));
  return { version: 1, presences };
}

export function presenceId(slot, browserId) {
  return `${slot}|${browserId}`;
}

// Ajoute la présence d'un navigateur sur un créneau.
// `color` ("#rrggbb", optionnel) : fond de la bulle ; absent ou invalide,
// repli déterministe colorForBrowser(browserId).
// { ok, state, error? } — l'état d'entrée est toujours normalisé.
export function addPresence(state, { slot, name, browserId, createdAt, color }) {
  const st = normalizeState(state);
  const nameCheck = validateName(name);
  if (!nameCheck.ok) return { ok: false, error: nameCheck.error, state: st };
  if (!parseSlotId(slot)) return { ok: false, error: "Créneau invalide.", state: st };
  if (!browserId) return { ok: false, error: "Navigateur non identifié.", state: st };
  if (st.presences.some((p) => p.browserId === browserId && p.slot === slot)) {
    return { ok: false, error: "Vous êtes déjà présent sur ce créneau.", state: st };
  }
  const p = {
    id: presenceId(slot, browserId),
    slot,
    name: nameCheck.name,
    browserId,
    createdAt: createdAt || new Date().toISOString(),
    color: isValidColor(color) ? color.toLowerCase() : colorForBrowser(browserId)
  };
  const presences = [...st.presences, p].sort((a, b) => (a.slot < b.slot ? -1 : a.slot > b.slot ? 1 : 0));
  return { ok: true, state: { ...st, presences } };
}

// Supprime UNIQUEMENT la présence du navigateur donné sur le créneau.
// { ok, state } — ok = false si rien n'a été supprimé (ex. créneau
// réservé par d'autres, ou déjà retiré).
export function removePresence(state, browserId, slot) {
  const st = normalizeState(state);
  const before = st.presences.length;
  const presences = st.presences.filter((p) => !(p.browserId === browserId && p.slot === slot));
  return { ok: presences.length < before, state: { ...st, presences } };
}

export function hasPresence(state, browserId, slot) {
  return normalizeState(state).presences.some((p) => p.browserId === browserId && p.slot === slot);
}

// Présences d'un créneau, triées par prénom
export function listForSlot(state, slot) {
  return normalizeState(state)
    .presences.filter((p) => p.slot === slot)
    .sort((a, b) => a.name.localeCompare(b.name, "fr") || a.browserId.localeCompare(b.browserId));
}

// Sépare une liste en "visibles" (les `max` premiers) et "masqués"
export function visibleAndHidden(list, max = 5) {
  return { visible: list.slice(0, max), hidden: list.slice(max) };
}

// Nombre de créneaux réservés par un navigateur
export function countForBrowser(state, browserId) {
  return normalizeState(state).presences.filter((p) => p.browserId === browserId).length;
}

// ----------------------------------------------------------
// Identifiant de navigateur (persistance gérée par app.js)
// ----------------------------------------------------------
// Id pseudo-aléatoire stable par navigateur ; ne permet pas de
// remonter à une personne (seul le prénom affiché est connu).
export function makeBrowserId(rng = Math.random) {
  let s = "";
  while (s.length < 20) s += Math.floor(rng() * 36).toString(36);
  return "brw_" + s;
}

// ----------------------------------------------------------
// SHA-256 (FIPS 180-4), sortie hexadécimale, synchrones.
// Implémentation locale pour que la page fonctionne sans
// crypto.subtle (ex. page servie en http simple).
// ----------------------------------------------------------
const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
];

function rotr(x, n) {
  return (x >>> n) | (x << (32 - n));
}

export function sha256Hex(message) {
  const bytes = new TextEncoder().encode(message);
  const l = bytes.length;
  const bitLen = l * 8;
  const padLen = (64 - ((l + 9) % 64)) % 64;
  const total = l + 1 + padLen + 8;
  const data = new Uint8Array(total);
  data.set(bytes);
  data[l] = 0x80;
  const dv = new DataView(data.buffer);
  dv.setUint32(total - 8, Math.floor(bitLen / 0x100000000));
  dv.setUint32(total - 4, bitLen >>> 0);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
}
