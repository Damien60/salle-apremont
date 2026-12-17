// ============================================================
// tests/cases.mjs — cas de test unitaires partagés.
// Exécutables par :
//   - Node   : node tests/run-node.mjs
//   - Navigateur : ouvrir tests/index.html (serveur http requis)
// Aucun framework : liste de [nom, fonction].
// ============================================================

import {
  pad2, dateKey, parseDateKey, mondayOf, addDays, weekDays, dayAnchorFromWeek, isSameDay,
  makeSlotId, parseSlotId, slotDate, slotsForDay, slotTimeLabel,
  dayLabel, dayHeadLabel, weekRangeLabel, dayFullLabel, dayIndex,
  validateName, normalizeState, presenceId, addPresence, removePresence,
  hasPresence, listForSlot, visibleAndHidden, countForBrowser, makeBrowserId,
  sha256Hex,
  buildPalette, randomPaletteColor, isValidColor, relativeLuminance,
  contrastRatio, textColorFor, colorForBrowser
} from "../core.js";
import { JsonBinStore, LocalStore, createStore } from "../store.js";
import { reconstituteJsonbin, isValidJsonbinConfig } from "../keys.js";

// ---------- micro-harness ----------
function eq(actual, expected, msg) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error((msg ? msg + " — " : "") + `attendu ${b}, obtenu ${a}`);
}
function ok(cond, msg) {
  if (!cond) throw new Error(msg || "condition attendue vraie");
}

const B1 = "brw_alpha111111111111111";
const B2 = "brw_beta2222222222222222";
const B3 = "brw_gamma333333333333333";
const S1 = "2026-12-08T08:00";
const S2 = "2026-12-08T08:30";

// ---------------- fixture clés jsonbin (valeurs FICTIVES, pad fixe) ----------------
const FAKE_BIN = "65f2a1b0c3d4e5f60718293a";
const FAKE_KEY = "$2a" + "$10$" + "FakeKeyForUnitTestsOnly" + "x".repeat(30);
const FAKE_FIXTURE = {
  pad: "0123456789abcdef",
  key: [
    "25112443b89be9a96048202cecd28b8073762b0e",
    "ZmRmZmE4OWM3NTUwMGEwOWU1ZDJiNTk3Nzk1YjNkMWZmMWQzYjU5Nw==",
    "f1d3b597795b3d1ff1d3b597795b3d1ff1d3b597"
  ],
  bin: ["37162355e89aafdf", "NjIxMDIxNTNlYzllYWJkOQ==", "e8ef29bbf5474113"]
};

export const cases = [
  // ---------------- dates ----------------
  ["dateKey / parseDateKey : aller-retour", () => {
    const d = new Date(2026, 11, 8);
    eq(dateKey(d), "2026-12-08");
    eq(parseDateKey("2026-12-08"), d);
  }],
  ["parseDateKey : valeurs invalides", () => {
    eq(parseDateKey("2026-13-08"), null, "mois 13");
    eq(parseDateKey("2026-02-30"), null, "jour 30 en février");
    eq(parseDateKey("pas une date"), null);
    eq(parseDateKey(""), null);
  }],
  ["mondayOf : un mercredi donne le lundi de la semaine", () => {
    eq(dateKey(mondayOf(new Date(2026, 11, 9))), "2026-12-07");
  }],
  ["mondayOf : un lundi reste inchangé", () => {
    eq(dateKey(mondayOf(new Date(2026, 11, 7))), "2026-12-07");
  }],
  ["mondayOf : un dimanche renvoie le lundi précédent", () => {
    eq(dateKey(mondayOf(new Date(2026, 11, 13))), "2026-12-07");
  }],
  ["weekDays : 7 jours consécutifs du lundi au dimanche", () => {
    const days = weekDays(mondayOf(new Date(2026, 11, 9)));
    eq(days.map(dateKey), [
      "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10",
      "2026-12-11", "2026-12-12", "2026-12-13"
    ]);
  }],
  ["addDays : franchit le mois et l'année", () => {
    eq(dateKey(addDays(new Date(2026, 11, 30), 3)), "2027-01-02");
  }],
  ["dayAnchorFromWeek : jour dans la semaine -> ce jour", () => {
    const monday = mondayOf(new Date(2026, 11, 9)); // lundi 07/12
    eq(dateKey(dayAnchorFromWeek(monday, new Date(2026, 11, 9, 10, 30))), "2026-12-09");
  }],
  ["dayAnchorFromWeek : bornes lundi et dimanche incluses", () => {
    const monday = mondayOf(new Date(2026, 11, 9));
    eq(dateKey(dayAnchorFromWeek(monday, new Date(2026, 11, 7))), "2026-12-07", "lundi inclus");
    eq(dateKey(dayAnchorFromWeek(monday, new Date(2026, 11, 13))), "2026-12-13", "dimanche inclus");
  }],
  ["dayAnchorFromWeek : jour hors de la semaine -> le lundi", () => {
    const monday = mondayOf(new Date(2026, 11, 9)); // semaine du 07/12
    eq(dateKey(dayAnchorFromWeek(monday, new Date(2026, 11, 6))), "2026-12-07", "dimanche précédent");
    eq(dateKey(dayAnchorFromWeek(monday, new Date(2027, 0, 5))), "2026-12-07", "semaine suivante");
  }],
  ["libellés : dayIndex / dayLabel / jour complet / semaine", () => {
    const wed = new Date(2026, 11, 9);
    eq(dayIndex(wed), 2);
    eq(dayLabel(wed), "Mer 09/12");
    eq(dayHeadLabel(wed), "Mercredi 09/12");
    eq(dayFullLabel(wed), "Mercredi 09/12/2026");
    eq(weekRangeLabel(mondayOf(wed)), "Semaine du 07/12 au 13/12/2026");
  }],

  // ---------------- créneaux ----------------
  ["makeSlotId / parseSlotId : aller-retour", () => {
    eq(makeSlotId("2026-12-08", 8, 30), "2026-12-08T08:30");
    eq(parseSlotId("2026-12-08T08:30"), { date: "2026-12-08", hour: 8, minute: 30 });
    eq(parseSlotId("2026-12-08T22:30"), { date: "2026-12-08", hour: 22, minute: 30 });
  }],
  ["parseSlotId : minutes interdites et heures invalides", () => {
    eq(parseSlotId("2026-12-08T08:15"), null, "minute 15");
    eq(parseSlotId("2026-12-08T08:45"), null, "minute 45");
    eq(parseSlotId("2026-12-08T24:00"), null, "heure 24");
    eq(parseSlotId("2026-12-08 08:00"), null, "T manquant");
    eq(parseSlotId("2026-02-30T08:00"), null, "date inexistante");
    eq(parseSlotId(null), null);
  }],
  ["slotsForDay : 30 créneaux de 08:00 à 22:30", () => {
    const slots = slotsForDay("2026-12-08", 8, 23);
    eq(slots.length, 30);
    eq(slots[0], "2026-12-08T08:00");
    eq(slots[1], "2026-12-08T08:30");
    eq(slots[28], "2026-12-08T22:00");
    eq(slots[29], "2026-12-08T22:30");
    ok(slots.every((s) => parseSlotId(s)), "tous les créneaux sont valides");
  }],
  ["slotsForDay : plage personnalisée", () => {
    const slots = slotsForDay("2026-12-08", 8, 9);
    eq(slots, ["2026-12-08T08:00", "2026-12-08T08:30"]);
  }],
  ["slotTimeLabel / slotDate", () => {
    eq(slotTimeLabel("2026-12-08T08:30"), "08:30");
    const d = slotDate("2026-12-08T08:30");
    eq([d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()], [2026, 12, 8, 8, 30]);
    eq(slotDate("invalide"), null);
  }],

  // ---------------- prénoms ----------------
  ["validateName : prénoms valides (accents, tiret, espace)", () => {
    eq(validateName("Paul"), { ok: true, name: "Paul" });
    eq(validateName("  Léa  "), { ok: true, name: "Léa" });
    eq(validateName("Jean-Luc"), { ok: true, name: "Jean-Luc" });
    eq(validateName("Marie-Anne"), { ok: true, name: "Marie-Anne" });
  }],
  ["validateName : prénoms invalides", () => {
    ok(!validateName("").ok, "vide");
    ok(!validateName("P").ok, "1 caractère");
    ok(!validateName("x".repeat(31)).ok, "31 caractères");
    ok(!validateName("Paul123").ok, "chiffres");
    ok(!validateName("1Paul").ok, "commence par un chiffre");
    ok(!validateName("Pa ul!").ok, "exclamation");
  }],

  // ---------------- état : normalisation ----------------
  ["normalizeState : intrus nuls / malformés", () => {
    eq(normalizeState(null), { version: 1, presences: [] });
    eq(normalizeState({}), { version: 1, presences: [] });
    eq(normalizeState({ presences: "x" }), { version: 1, presences: [] });
  }],
  ["normalizeState : filtre les présences invalides", () => {
    const st = normalizeState({
      presences: [
        { id: "ok", slot: S1, name: "Paul", browserId: B1, createdAt: "2026-12-08T07:00:00Z" },
        { id: "bad-slot", slot: "xxx", name: "Bob", browserId: B2 },
        { id: "no-name", slot: S1, browserId: B2 },
        { id: "no-browser", slot: S1, name: "Bob" },
        null
      ]
    });
    eq(st.presences.length, 1);
    eq(st.presences[0].name, "Paul");
  }],

  // ---------------- état : ajout / suppression ----------------
  ["addPresence : ajout valide, état trié", () => {
    const res = addPresence({ presences: [] }, { slot: S2, name: "Léa", browserId: B1, createdAt: "2026-12-08T07:00:00Z" });
    ok(res.ok);
    eq(res.state.presences.length, 1);
    eq(res.state.presences[0], {
      id: presenceId(S2, B1), slot: S2, name: "Léa", browserId: B1, createdAt: "2026-12-08T07:00:00Z",
      color: colorForBrowser(B1)
    });
    const res2 = addPresence(res.state, { slot: S1, name: "Paul", browserId: B2, createdAt: "2026-12-08T07:00:01Z" });
    ok(res2.ok);
    eq(res2.state.presences.map((p) => p.slot), [S1, S2], "tri par créneau");
  }],
  ["addPresence : doublon même navigateur + même créneau refusé", () => {
    const r1 = addPresence({ presences: [] }, { slot: S1, name: "Paul", browserId: B1 });
    const r2 = addPresence(r1.state, { slot: S1, name: "Paul", browserId: B1 });
    ok(!r2.ok);
    eq(r2.state.presences.length, 1);
    ok(/déjà/i.test(r2.error), "message d'erreur explicite");
  }],
  ["addPresence : un même créneau peut accueillir plusieurs personnes", () => {
    const r1 = addPresence({ presences: [] }, { slot: S1, name: "Paul", browserId: B1 });
    const r2 = addPresence(r1.state, { slot: S1, name: "Léa", browserId: B2 });
    const r3 = addPresence(r2.state, { slot: S1, name: "Marc", browserId: B3 });
    ok(r2.ok && r3.ok);
    eq(r3.state.presences.length, 3);
    eq(new Set(r3.state.presences.map((p) => p.browserId)).size, 3);
  }],
  ["addPresence : mêmes navigations sur créneaux différents autorisées", () => {
    const r1 = addPresence({ presences: [] }, { slot: S1, name: "Paul", browserId: B1 });
    const r2 = addPresence(r1.state, { slot: S2, name: "Paul", browserId: B1 });
    ok(r2.ok);
    eq(r2.state.presences.length, 2);
  }],
  ["addPresence : prénom et créneau invalides refusés", () => {
    ok(!addPresence({ presences: [] }, { slot: S1, name: "P", browserId: B1 }).ok, "prénom trop court");
    ok(!addPresence({ presences: [] }, { slot: "xx", name: "Paul", browserId: B1 }).ok, "créneau invalide");
    ok(!addPresence({ presences: [] }, { slot: S1, name: "Paul", browserId: "" }).ok, "navigateur manquant");
  }],
  ["removePresence : ne supprime QUE la présence du navigateur donné", () => {
    let st = { presences: [] };
    st = addPresence(st, { slot: S1, name: "Paul", browserId: B1 }).state;
    st = addPresence(st, { slot: S1, name: "Léa", browserId: B2 }).state;
    const res = removePresence(st, B1, S1);
    ok(res.ok);
    eq(res.state.presences.length, 1);
    eq(res.state.presences[0].browserId, B2, "la présence de Léa est conservée");
  }],
  ["removePresence : rien à supprimer -> ok: false", () => {
    const st = addPresence({ presences: [] }, { slot: S1, name: "Paul", browserId: B1 }).state;
    const res = removePresence(st, B2, S1);
    ok(!res.ok);
    eq(res.state.presences.length, 1, "l'état n'est pas modifié");
    const res2 = removePresence(res.state, B1, S1);
    ok(res2.ok);
    eq(res2.state.presences.length, 0);
  }],
  ["hasPresence / countForBrowser", () => {
    let st = { presences: [] };
    st = addPresence(st, { slot: S1, name: "Paul", browserId: B1 }).state;
    st = addPresence(st, { slot: S2, name: "Paul", browserId: B1 }).state;
    ok(hasPresence(st, B1, S1));
    ok(hasPresence(st, B1, S2));
    ok(!hasPresence(st, B2, S1));
    eq(countForBrowser(st, B1), 2);
    eq(countForBrowser(st, B2), 0);
  }],
  ["listForSlot : uniquement le créneau, tri par prénom (fr)", () => {
    let st = { presences: [] };
    st = addPresence(st, { slot: S1, name: "Marc", browserId: B3 }).state;
    st = addPresence(st, { slot: S1, name: "Léa", browserId: B2 }).state;
    st = addPresence(st, { slot: S1, name: "Alain", browserId: B1 }).state;
    st = addPresence(st, { slot: S2, name: "Zoe", browserId: B1 }).state;
    eq(listForSlot(st, S1).map((p) => p.name), ["Alain", "Léa", "Marc"]);
    eq(listForSlot(st, S2).map((p) => p.name), ["Zoe"]);
  }],
  ["visibleAndHidden : 5 visibles puis le reste dans le menu", () => {
    const names = ["Alain", "Bernard", "Chloé", "David", "Élodie", "Fatou", "Georges", "Hélène"];
    const { visible, hidden } = visibleAndHidden(names.map((n) => ({ name: n })), 5);
    eq(visible.length, 5);
    eq(hidden.length, 3);
    eq(hidden.map((p) => p.name), ["Fatou", "Georges", "Hélène"]);
  }],

  // ---------------- identifiant navigateur ----------------
  ["makeBrowserId : format et unicité", () => {
    const id1 = makeBrowserId();
    const id2 = makeBrowserId();
    ok(/^brw_[0-9a-z]{20}$/.test(id1), "format brw_ + 20 caractères base36");
    ok(id1 !== id2, "deux ids distincts");
    // rng injeté : déterministe
    const id3 = makeBrowserId(() => 0.5);
    ok(/^brw_[0-9a-z]{20}$/.test(id3), "id avec rng injeté");
  }],

  // ---------------- SHA-256 (vecteurs connus) ----------------
  ["sha256Hex : vecteurs officiels et cas limites", () => {
    eq(sha256Hex(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", "vide");
    eq(sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "abc");
    eq(sha256Hex("AGIL"), "2bb030d54d6578920bdc2c52c6b33dd8abbdbcdd27a5f1955b61cc9619eea5d5", "code par défaut");
    eq(sha256Hex("a".repeat(56)), "b35439a4ac6f0948b6d6f9e3c6af0f5f590ce20f1bde7090ef7970686ec6738a", "56 octets (padding min)");
    eq(sha256Hex("a".repeat(112)), "f54353008a2553262ecdc4a34749563ba0950e8b0fc8652780b0a614b99683c1", "112 octets (2 blocs de padding)");
    eq(sha256Hex("Léa"), "8a7166f2d8906e13f137906d8f646d552bddb5a669e8b0e7d54596a77868ebdf", "utf-8 (é)");
    eq(sha256Hex("x".repeat(1000)), "44f8354494a5ba03ba1792a8d3e9c534c47a9181980fde7a3f44b06ef2ae7c7f", "multi-blocs (1000 octets)");
  }],

  // ---------------- clés jsonbin (obfuscation) ----------------
  ["keys jsonbin : aller-retour encode/décoder (fixture)", () => {
    eq(reconstituteJsonbin(FAKE_FIXTURE), { binId: FAKE_BIN, masterKey: FAKE_KEY });
  }],
  ["keys jsonbin : pad corrompu -> valeurs vides (mode local)", () => {
    const bad = { ...FAKE_FIXTURE, pad: "ffffffffffffffff" };
    eq(reconstituteJsonbin(bad), { binId: "", masterKey: "" });
  }],
  ["keys jsonbin : fragments manquants/illisibles -> valeurs vides", () => {
    eq(reconstituteJsonbin({}), { binId: "", masterKey: "" });
    eq(reconstituteJsonbin(null), { binId: "", masterKey: "" });
    eq(reconstituteJsonbin({ pad: FAKE_FIXTURE.pad, key: FAKE_FIXTURE.key }), { binId: "", masterKey: "" });
    eq(reconstituteJsonbin({ ...FAKE_FIXTURE, key: [FAKE_FIXTURE.key[0], "!!!pas-du-base64!!!", FAKE_FIXTURE.key[2]] }),
      { binId: "", masterKey: "" });
  }],
  ["keys jsonbin : isValidJsonbinConfig", () => {
    ok(isValidJsonbinConfig(FAKE_BIN, FAKE_KEY), "valeurs valides acceptées");
    ok(!isValidJsonbinConfig(FAKE_BIN, "pas une cle"), "clé invalide rejetée");
    ok(!isValidJsonbinConfig("NOPE", FAKE_KEY), "bin id invalide rejeté");
  }],

  // ---------------- store : LocalStore ----------------
  ["LocalStore : aller-retour save/load", async () => {
    const mem = new Map();
    const storage = {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, String(v))
    };
    const store = new LocalStore(storage);
    let st = await store.load();
    eq(st, { version: 1, presences: [] }, "état initial vide");
    const withData = addPresence(st, { slot: S1, name: "Paul", browserId: B1 }).state;
    await store.save(withData);
    const reloaded = await store.load();
    eq(reloaded, withData, "état identique après rechargement");
  }],
  ["LocalStore : JSON corrompu -> état vide (pas de crash)", async () => {
    const mem = new Map();
    const storage = {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, String(v))
    };
    mem.set("salle-apremont:data", "{ceci n'est pas du JSON");
    const store = new LocalStore(storage);
    eq(await store.load(), { version: 1, presences: [] });
  }],

  // ---------------- store : JsonBinStore (fetch simulé) ----------------
  ["JsonBinStore.load : URL, header et normalisation du record", async () => {
    const calls = [];
    const fetchImpl = async (url, init) => {
      calls.push({ url, init });
      return {
        ok: true,
        json: async () => ({ record: { version: 1, presences: [
          { id: "ok", slot: S1, name: "Paul", browserId: B1 },
          { id: "bad", slot: "zz" }
        ] } })
      };
    };
    const store = new JsonBinStore({ binId: "BIN123", masterKey: "KEY$X", fetchImpl });
    const st = await store.load();
    eq(calls.length, 1);
    eq(calls[0].url, "https://api.jsonbin.io/v3/b/BIN123/latest");
    eq(calls[0].init.method, undefined, "GET par défaut");
    eq(calls[0].init.headers["X-Access-Key"], "KEY$X");
    eq(calls[0].init.headers["X-Master-Key"], undefined, "plus d'usage de X-Master-Key");
    eq(st.presences.length, 1, "présence invalide filtrée");
    eq(st.presences[0].name, "Paul");
  }],
  ["JsonBinStore.save : PUT, corps JSON et header", async () => {
    const calls = [];
    const fetchImpl = async (url, init) => {
      calls.push({ url, init });
      return { ok: true, json: async () => ({}) };
    };
    const store = new JsonBinStore({ binId: "BIN123", masterKey: "KEY$X", fetchImpl });
    const state = { version: 1, presences: [{ id: "i", slot: S1, name: "Paul", browserId: B1 }] };
    const out = await store.save(state);
    eq(calls[0].url, "https://api.jsonbin.io/v3/b/BIN123");
    eq(calls[0].init.method, "PUT");
    eq(calls[0].init.headers["Content-Type"], "application/json");
    eq(JSON.parse(calls[0].init.body), state, "corps = état envoyé");
    eq(out, state);
  }],
  ["JsonBinStore.save : HTTP 401 -> erreur lisible", async () => {
    const fetchImpl = async () => ({ ok: false, status: 401 });
    const store = new JsonBinStore({ binId: "BIN123", masterKey: "MAUVAISE", fetchImpl });
    let err = null;
    try { await store.save({ version: 1, presences: [] }); } catch (e) { err = e; }
    ok(err, "une erreur est levée");
    ok(/401/.test(err.message), "le statut HTTP est dans le message");
  }],
  ["JsonBinStore : réseau down puis OK -> retry transparent", async () => {
    let n = 0;
    const fetchImpl = async () => {
      n++;
      if (n === 1) throw new Error("fetch failed");
      return { ok: true, json: async () => ({ record: null }) };
    };
    const store = new JsonBinStore({ binId: "B", masterKey: "K", fetchImpl, timeoutMs: 100 });
    const st = await store.load();
    eq(n, 2, "la 2e tentative est utilisée");
    eq(st.presences, []);
  }],
  ["JsonBinStore : fetch par défaut appelé avec this = globalThis (bug Firefox)", async () => {
    const realFetch = globalThis.fetch;
    let callThis = "unset";
    globalThis.fetch = function () {
      callThis = this;
      return { ok: true, json: async () => ({ record: null }) };
    };
    try {
      // pas de fetchImpl injecté : le wrapper par défaut doit appeler
      // globalThis.fetch avec son `this` lié (exigence WebIDL de Firefox)
      const store = new JsonBinStore({ binId: "B", masterKey: "K" });
      await store.load();
      ok(callThis === globalThis, "fetch appelé avec this = globalThis");
    } finally {
      globalThis.fetch = realFetch;
    }
  }],
  ["createStore : jsonbin si configuré, sinon local", () => {
    const withBin = createStore({ jsonbin: { binId: "B", masterKey: "K" } });
    eq(withBin.kind, "jsonbin");
    const without = createStore({ jsonbin: { binId: "", masterKey: "" } });
    eq(without.kind, "local");
    const none = createStore({});
    eq(none.kind, "local");
  }],

  // ---------------- cohérence du parcours complet ----------------
  ["parcours : 8 personnes sur un créneau -> 5 visibles + menu + suppression ciblée", () => {
    let st = { presences: [] };
    const names = ["Alain", "Bernard", "Chloé", "David", "Élodie", "Fatou", "Georges", "Hélène"];
    names.forEach((n, i) => {
      const res = addPresence(st, { slot: S1, name: n, browserId: "brw_user" + i });
      ok(res.ok, "ajout de " + n);
      st = res.state;
    });
    const { visible, hidden } = visibleAndHidden(listForSlot(st, S1), 5);
    eq(visible.length, 5);
    eq(hidden.length, 3);
    // Hélène se retire : les autres restent
    const res = removePresence(st, "brw_user7", S1);
    ok(res.ok);
    eq(res.state.presences.length, 7);
    ok(!listForSlot(res.state, S1).some((p) => p.name === "Hélène"));
    ok(listForSlot(res.state, S1).some((p) => p.name === "Alain"), "Alain toujours là");
  }],

  // ---------------- isSameDay ----------------
  ["isSameDay", () => {
    ok(isSameDay(new Date(2026, 11, 8, 8, 30), new Date(2026, 11, 8, 22)));
    ok(!isSameDay(new Date(2026, 11, 8), new Date(2026, 11, 9)));
  }],

  // ---------------- couleurs des bulles ----------------
  ["buildPalette : 256 couleurs valides et distinctes", () => {
    const pal = buildPalette();
    eq(pal.length, 256);
    ok(pal.every(isValidColor), "toutes au format #rrggbb");
    eq(new Set(pal).size, 256, "aucun doublon");
  }],
  ["randomPaletteColor : déterministe avec un rng injecté, toujours dans la palette", () => {
    // rng pseudo-aléatoire déterministe (LCG)
    const mkRng = (seed) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const pal = buildPalette();
    const c1 = randomPaletteColor(mkRng(42));
    const c2 = randomPaletteColor(mkRng(42));
    eq(c1, c2, "même graine -> même couleur");
    ok(pal.includes(c1), "la couleur appartient à la palette");
    ok(pal.includes(randomPaletteColor(mkRng(7))), "autre graine -> autre couleur valide");
  }],
  ["isValidColor", () => {
    ok(isValidColor("#aabbcc"));
    ok(isValidColor("#AABBCC"));
    ok(!isValidColor("#fff"), "raccourci refusé");
    ok(!isValidColor("#aabbccdd"), "alpha refusé");
    ok(!isValidColor("red"));
    ok(!isValidColor(""));
    ok(!isValidColor(null));
    ok(!isValidColor(undefined));
  }],
  ["relativeLuminance : noir 0, blanc 1", () => {
    const near = (a, b) => Math.abs(a - b) < 1e-9;
    ok(near(relativeLuminance("#000000"), 0));
    ok(near(relativeLuminance("#ffffff"), 1));
    ok(near(relativeLuminance("#zzz"), 0), "entrée invalide -> 0");
  }],
  ["contrastRatio : noir/blanc = 21, identité = 1", () => {
    const near = (a, b) => Math.abs(a - b) < 0.01;
    ok(near(contrastRatio("#000000", "#ffffff"), 21));
    ok(near(contrastRatio("#ffffff", "#000000"), 21), "symétrique");
    ok(near(contrastRatio("#123456", "#123456"), 1));
  }],
  ["textColorFor : noir/blanc choisis pour un contraste >= 4.5:1 sur TOUTE la palette", () => {
    eq(textColorFor("#000000"), "#ffffff", "fond sombre -> texte blanc");
    eq(textColorFor("#ffffff"), "#000000", "fond clair -> texte noir");
    let worst = 21;
    for (const c of buildPalette()) {
      const ratio = contrastRatio(c, textColorFor(c));
      if (ratio < worst) worst = ratio;
      ok(ratio >= 4.5, "contraste " + ratio.toFixed(2) + " pour " + c);
    }
    ok(worst >= 4.5, "pire ratio palette = " + worst.toFixed(2));
  }],
  ["colorForBrowser : déterministe et valide (repli stable pour l'historique)", () => {
    const c1 = colorForBrowser("navigateur-x");
    const c2 = colorForBrowser("navigateur-x");
    eq(c1, c2, "même navigateur -> même couleur");
    ok(isValidColor(c1));
    ok(isValidColor(colorForBrowser("")), "chaîne vide gérée (couleur valide)");
  }],
  ["normalizeState : complète les couleurs manquantes / invalides", () => {
    const st = normalizeState({
      presences: [
        { id: "a", slot: S1, name: "Paul", browserId: B1 },                          // sans couleur
        { id: "b", slot: S1, name: "Léa", browserId: B2, color: "#FF8800" },         // majuscules
        { id: "c", slot: S1, name: "Marc", browserId: B3, color: "rouge" }           // invalide
      ]
    });
    eq(st.presences[0].color, colorForBrowser(B1), "manquante -> repli déterministe");
    eq(st.presences[1].color, "#ff8800", "valide conservée, mise en minuscules");
    eq(st.presences[2].color, colorForBrowser(B3), "invalide -> repli déterministe");
    eq(normalizeState(st).presences.map((p) => p.color), st.presences.map((p) => p.color),
      "normalisation idempotente (pas de re-peinture)");
  }],
  ["addPresence : couleur fournie conservée, sinon repli", () => {
    const r1 = addPresence({ presences: [] }, { slot: S1, name: "Paul", browserId: B1, color: "#00ff00" });
    eq(r1.state.presences[0].color, "#00ff00");
    const r2 = addPresence({ presences: [] }, { slot: S1, name: "Léa", browserId: B2, color: "pasUneCouleur" });
    eq(r2.state.presences[0].color, colorForBrowser(B2), "invalide -> repli");
    const r3 = addPresence({ presences: [] }, { slot: S1, name: "Marc", browserId: B3 });
    eq(r3.state.presences[0].color, colorForBrowser(B3), "absente -> repli");
  }]
];
