// ============================================================
// app.js — interface de la page "Présence Salle de sport Apremont".
// Dépend de : core.js (logique), store.js (persistance), config.js.
// ============================================================

import { CONFIG } from "./config.js";
import {
  mondayOf, addDays, weekDays, dayAnchorFromWeek, dateKey, slotsForDay,
  slotTimeLabel, slotDate, listForSlot, hasPresence, addPresence,
  removePresence, visibleAndHidden, validateName, makeBrowserId,
  sha256Hex, dayLabel, weekRangeLabel, dayFullLabel,
  dayIndex, dayHeadLabel,
  buildPalette, randomPaletteColor, textColorFor, isValidColor
} from "./core.js";
import { createStore } from "./store.js";

// ----------------------------------------------------------
// Constantes / helpers DOM
// ----------------------------------------------------------
const LS = {
  browserId: "salle-apremont:browserId",
  name: "salle-apremont:name",
  view: "salle-apremont:view",
  color: "salle-apremont:color" // couleur de bulle, stable par navigateur
};
const UNLOCK_KEY = "salle-apremont:unlocked"; // sessionStorage (par session)

const $ = (sel) => document.querySelector(sel);

function el(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined) n.textContent = text;
  return n;
}

// ----------------------------------------------------------
// État applicatif
// ----------------------------------------------------------
const store = createStore(CONFIG);

function getBrowserId() {
  let id = null;
  try { id = localStorage.getItem(LS.browserId); } catch { /* stockage indisponible */ }
  if (!id) {
    id = makeBrowserId();
    try { localStorage.setItem(LS.browserId, id); } catch { /* usage en mémoire */ }
  }
  return id;
}

const app = {
  browserId: getBrowserId(),
  name: "",
  color: "",
  view: "week",
  anchor: null,
  data: { presences: [] },
  busy: false
};

try { app.name = localStorage.getItem(LS.name) || ""; } catch { /* ignore */ }
// Couleur de bulle : celle du navigateur si valide ; sinon une couleur
// au hasard dans la palette de 256, persistée pour les prochaines sessions
// (même navigateur => même couleur).
try { app.color = localStorage.getItem(LS.color) || ""; } catch { app.color = ""; }
if (!isValidColor(app.color)) {
  app.color = randomPaletteColor();
  try { localStorage.setItem(LS.color, app.color); } catch { /* ignore */ }
}
try {
  const v = localStorage.getItem(LS.view);
  if (v === "week" || v === "day") app.view = v;
  else if (window.matchMedia("(max-width: 860px)").matches) app.view = "day";
} catch { /* ignore */ }

function startAnchor(d) {
  return app.view === "week" ? mondayOf(d) : new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
app.anchor = startAnchor(new Date());

// ----------------------------------------------------------
// Toast (messages éphémères)
// ----------------------------------------------------------
let toastTimer = null;
function toast(msg, kind = "info") {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "show " + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ""; }, 4000);
}

// ----------------------------------------------------------
// Chargement / sauvegarde
// ----------------------------------------------------------
async function refreshData() {
  try {
    app.data = await store.load();
  } catch (e) {
    toast(e.message + " Affichage des dernières données connues.", "error");
  }
}

async function persistData() {
  if (app.busy) return;
  app.busy = true;
  try {
    await store.save(app.data);
  } catch (e) {
    toast("Échec de l'enregistrement : " + e.message + " — réessayez (bouton ⟳ recharge les données).", "error");
  } finally {
    app.busy = false;
  }
}

// ----------------------------------------------------------
// Réservation : clic sur un créneau
// ----------------------------------------------------------

// Une même personne = une seule couleur : quand la couleur courante du
// navigateur change (choix explicite ou couleur par défaut au hasard),
// les présences déjà enregistrées de CE navigateur sont repeintes en
// mémoire. Renvoie true si quelque chose a changé (persistance à la
// charge de l'appelant — pas d'écriture ici, pour éviter les courses
// avec le save de toggleSlot).
function recolorMyPresences() {
  let changed = false;
  for (const p of app.data.presences) {
    if (p.browserId === app.browserId && p.color !== app.color) {
      p.color = app.color;
      changed = true;
    }
  }
  return changed;
}

async function toggleSlot(slot) {
  if (!app.name) {
    const ok = await askName();
    if (!ok) return;
  }
  if (app.busy) return;
  if (hasPresence(app.data, app.browserId, slot)) {
    const res = removePresence(app.data, app.browserId, slot);
    app.data = res.state;
    renderGrid();
    toast("Présence retirée sur le créneau " + slotTimeLabel(slot) + ".");
    await persistData();
  } else {
    const res = addPresence(app.data, { slot, name: app.name, browserId: app.browserId, color: app.color });
    if (!res.ok) { toast(res.error, "warn"); return; }
    app.data = res.state;
    recolorMyPresences(); // mêmes bulles de la même couleur partout
    renderGrid();
    toast("Présence enregistrée sur le créneau " + slotTimeLabel(slot) + " (" + app.name + ").");
    await persistData();
  }
}

// ----------------------------------------------------------
// Rendu
// ----------------------------------------------------------
function currentDays() {
  return app.view === "week" ? weekDays(app.anchor) : [app.anchor];
}

function renderRangeLabel() {
  const d = currentDays()[0];
  $("#rangeLabel").textContent = app.view === "week" ? weekRangeLabel(app.anchor) : dayFullLabel(d);
  $("#viewWeek").classList.toggle("active", app.view === "week");
  $("#viewDay").classList.toggle("active", app.view === "day");
  const wrap = $("#gridWrap");
  wrap.classList.toggle("week", app.view === "week");
  wrap.classList.toggle("day", app.view === "day");
}

function renderMe() {
  const label = $("#meLabel");
  if (app.name) {
    // Comptage sur la PÉRIODE AFFICHÉE (même périmètre que la ligne de
    // stats) : compter tout le calendrier induit en erreur en naviguant
    // entre les semaines (des créneaux hors écran comptés comme présents).
    const slots = currentSlotSet();
    const n = app.data.presences.filter(
      (p) => p.browserId === app.browserId && slots.has(p.slot)
    ).length;
    label.innerHTML = "";
    label.title = "Vos présences sur la période affichée";
    label.append("Vous : ");
    const b = el("b", null, app.name);
    label.append(b);
    label.append(` · ${n} créneau${n > 1 ? "x" : ""}`);
    $("#renameBtn").hidden = false;
  } else {
    label.textContent = "Non identifié";
    label.title = "";
    $("#renameBtn").hidden = true;
  }
}

// Identifiants des créneaux de la période affichée (compteur « Vous » et
// stats partagent le même périmètre que la grille).
function currentSlotSet() {
  const keys = new Set(currentDays().map((d) => dateKey(d)));
  return new Set(
    [...keys].flatMap((k) => slotsForDay(k, CONFIG.firstSlotHour, CONFIG.lastSlotEndHour))
  );
}

function buildCell(day, slot) {
  const td = el("td", "cell");
  td.dataset.slot = slot;
  td.dataset.date = dateKey(day);

  // Surlignage du créneau en cours
  const now = new Date();
  const start = slotDate(slot);
  if (start && dayIndex(day) === dayIndex(now) &&
      now >= start && now.getTime() < start.getTime() + 60 * 60 * 1000) {
    td.classList.add("now");
  }

  // colonne du jour courant : teinte discrète (décor)
  if (isToday(day, now)) td.classList.add("col-today");

  const presences = listForSlot(app.data, slot);
  if (presences.length) td.classList.add("occupied");
  if (hasPresence(app.data, app.browserId, slot)) td.classList.add("mine");
  else td.classList.add("empty");

  const { visible, hidden } = visibleAndHidden(presences, CONFIG.maxVisibleNames);
  for (const p of visible) {
    const own = p.browserId === app.browserId;
    const chip = el("button", "chip" + (own ? " chip-own" : ""), p.name);
    // Fond = couleur de la personne ; texte noir ou blanc selon le
    // contraste (textColorFor garantit >= 4.5:1 pour toute couleur).
    chip.style.backgroundColor = p.color;
    chip.style.color = textColorFor(p.color);
    chip.title = own
      ? "Votre présence — cliquer pour la retirer"
      : "Présence : " + p.name;
    chip.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (own) toggleSlot(slot);
      else toast(p.name + " est déjà présent sur ce créneau. Cliquez ailleurs dans la case pour vous ajouter.", "info");
    });
    td.appendChild(chip);
  }
  if (hidden.length) {
    const det = document.createElement("details");
    det.className = "more";
    const sum = el("summary", null, "+" + hidden.length);
    det.appendChild(sum);
    for (const p of hidden) {
      const row = el("div", "chip-static");
      const dot = el("span", "dot");
      dot.style.backgroundColor = p.color;
      row.appendChild(dot);
      row.appendChild(document.createTextNode(p.name));
      det.appendChild(row);
    }
    td.appendChild(det);
  }

  td.addEventListener("click", () => toggleSlot(slot));
  return td;
}

function renderGrid() {
  const table = $("#grid");
  table.innerHTML = "";
  const days = currentDays();
  const daySlots = days.map((d) => slotsForDay(dateKey(d), CONFIG.firstSlotHour, CONFIG.lastSlotEndHour));
  const today = new Date();

  // En-tête — thead/tbody réels : les règles `#grid thead th` (fond,
  // centrage des jours, en-tête collante) ne s'appliquent qu'à un thead
  // élément (un tr orphelin est replacé dans un tbody implicite).
  const thead = document.createElement("thead");
  const head = document.createElement("tr");
  const thTime = el("th", "time-col", "Heures");
  thTime.setAttribute("scope", "col");
  head.appendChild(thTime);
  days.forEach((d, i) => {
    const th = el("th", "day-col" + (isToday(d, today) ? " today-col" : ""),
      app.view === "week" ? dayHeadLabel(d) : dayFullLabel(d));
    th.setAttribute("scope", "col");
    head.appendChild(th);
  });
  thead.appendChild(head);
  table.appendChild(thead);

  // Lignes de créneaux
  const tbody = document.createElement("tbody");
  for (let i = 0; i < daySlots[0].length; i++) {
    const tr = document.createElement("tr");
    const th = el("th", "time-col", slotTimeLabel(daySlots[0][i]));
    th.setAttribute("scope", "row");
    tr.appendChild(th);
    days.forEach((day, j) => tr.appendChild(buildCell(day, daySlots[j][i])));
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);

  renderMe();
  renderStats();
}

function isToday(d, today) {
  return d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
}

function renderStats() {
  const slots = currentSlotSet();
  const inView = app.data.presences.filter((p) => slots.has(p.slot));
  const distinct = new Set(inView.map((p) => p.browserId)).size;
  $("#stats").textContent = `${inView.length} présence${inView.length > 1 ? "s" : ""} · ${distinct} personne${distinct > 1 ? "s" : ""} sur la période affichée`;
}

function render() {
  renderRangeLabel();
  renderGrid();
}

// ----------------------------------------------------------
// Navigation
// ----------------------------------------------------------
function shift(n) {
  app.anchor = app.view === "week" ? addDays(app.anchor, 7 * n) : addDays(app.anchor, n);
  render();
}

function setView(v) {
  if (app.view === v) return;
  app.view = v;
  try { localStorage.setItem(LS.view, v); } catch { /* ignore */ }
  // semaine -> jour : si on est sur la semaine en cours, arrive sur aujourd'hui
  app.anchor = v === "day"
    ? dayAnchorFromWeek(app.anchor, new Date())
    : startAnchor(app.anchor);
  render();
}

function setToday() {
  app.anchor = startAnchor(new Date());
  render();
}

// ----------------------------------------------------------
// Modale prénom (avec choix de la couleur des bulles)
// ----------------------------------------------------------

// Palette rendue une seule fois (256 boutons) ; la sélection courante
// est marquée par la classe "sel" + aria-checked.
let paletteBuilt = false;
let recolorPending = false; // repeinture en mémoire en attente de save
function buildPaletteUI() {
  if (paletteBuilt) return;
  paletteBuilt = true;
  const wrap = $("#palette");
  for (const c of buildPalette()) {
    const b = el("button", "swatch");
    b.type = "button";
    b.dataset.color = c;
    b.style.backgroundColor = c;
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", "false");
    b.setAttribute("aria-label", "Couleur " + c);
    b.title = c;
    wrap.appendChild(b);
  }
  // Délégation : un seul écouteur pour les 256 boutons.
  wrap.addEventListener("click", (ev) => {
    const b = ev.target.closest("button.swatch");
    if (b) setColor(b.dataset.color);
  });
}

function paintPaletteSelection() {
  for (const b of $("#palette").children) {
    const sel = b.dataset.color === app.color;
    b.classList.toggle("sel", sel);
    b.setAttribute("aria-checked", sel ? "true" : "false");
  }
}

function paintColorPreview() {
  const prev = $("#colorPreview");
  prev.style.backgroundColor = app.color;
  prev.style.color = textColorFor(app.color);
  prev.textContent = app.name || "Prénom";
}

// Change la couleur de bulle : état + persistance (même navigateur =>
// même couleur aux prochaines sessions) + reflets visuels.
function setColor(c) {
  if (!isValidColor(c)) return;
  app.color = c.toLowerCase();
  try { localStorage.setItem(LS.color, app.color); } catch { /* ignore */ }
  paintPaletteSelection();
  paintColorPreview();
}

function askName() {
  return new Promise((resolve) => {
    const modal = $("#nameModal");
    const input = $("#nameInput");
    const err = $("#nameError");
    buildPaletteUI();
    paintPaletteSelection();
    paintColorPreview();
    $("#colorRandom").onclick = () => setColor(randomPaletteColor());
    $("#nameForm").onsubmit = (e) => {
      e.preventDefault();
      const res = validateName(input.value);
      if (!res.ok) {
        err.textContent = res.error;
        err.hidden = false;
        return;
      }
      app.name = res.name;
      try { localStorage.setItem(LS.name, res.name); } catch { /* ignore */ }
      paintColorPreview(); // aperçu avec le prénom saisi
      // Repeindre d'éventuelles présences existantes de ce navigateur
      // (la persistance est faite par l'appelant via recolorPending).
      if (recolorMyPresences()) recolorPending = true;
      modal.hidden = true;
      renderMe();
      resolve(true);
    };
    modal.hidden = false;
    err.hidden = true;
    input.value = app.name;
    input.focus();
    $("#nameCancel").onclick = () => { modal.hidden = true; resolve(false); };
  });
}

// ----------------------------------------------------------
// Code d'accès (portail)
// ----------------------------------------------------------
function isUnlocked() {
  try { return sessionStorage.getItem(UNLOCK_KEY) === "1"; } catch { return false; }
}

// Affiche le portail et active la soumission du code.
function armGate() {
  const gate = $("#gate");
  gate.hidden = false;
  $("#gateError").hidden = true;
  $("#gateCode").value = "";
  $("#gateCode").focus();
  $("#gateForm").onsubmit = (e) => {
    e.preventDefault();
    const h = sha256Hex($("#gateCode").value);
    if (h.length === CONFIG.accessCodeHash.length && h === CONFIG.accessCodeHash) {
      try { sessionStorage.setItem(UNLOCK_KEY, "1"); } catch { /* ignore */ }
      gate.hidden = true;
      $("#main").hidden = false;
      // re-synchronise (d'autres présences ont pu changer depuis)
      refreshData().then(render);
    } else {
      $("#gateError").hidden = false;
      $("#gateCode").value = "";
      $("#gateCode").focus();
    }
  };
}

function lockPage() {
  try { sessionStorage.removeItem(UNLOCK_KEY); } catch { /* ignore */ }
  $("#main").hidden = true;
  armGate();
}

// ----------------------------------------------------------
// Initialisation
// ----------------------------------------------------------
async function boot() {
  if (store.kind === "local") {
    const badge = $("#storeBadge");
    badge.hidden = false;
    badge.textContent = "Mode local (non partagé)";
    badge.title = "jsonbin.io non configuré : vos réservations ne sont visibles que dans ce navigateur. Voir README.md § Setup jsonbin.io.";
  }

  $("#viewWeek").onclick = () => setView("week");
  $("#viewDay").onclick = () => setView("day");
  $("#prev").onclick = () => shift(-1);
  $("#next").onclick = () => shift(1);
  $("#todayBtn").onclick = setToday;
  $("#refresh").onclick = async () => {
    await refreshData();
    render();
  };
  $("#lockBtn").onclick = lockPage;
  $("#renameBtn").onclick = async () => {
    if (await askName()) {
      renderGrid();
      // Sauve seulement si des bulles ont été repeintes (pas d'écriture
      // inutile vers jsonbin : chaque save compte dans le quota).
      if (recolorPending) { recolorPending = false; await persistData(); }
    }
  };

  if (isUnlocked()) {
    $("#main").hidden = false;
  } else {
    armGate(); // la page reste verrouillée jusqu'au code valide
    return;
  }

  await refreshData();
  render();
}

window.addEventListener("DOMContentLoaded", boot);
