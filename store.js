// ============================================================
// store.js — persistance de l'état { version, presences }.
// Deux backends :
//   - JsonBinStore : store JSON partagé via l'API jsonbin.io
//     (https://jsonbin.io) — chaque navigateur lit/écrit le même
//     document JSON hébergé ("bin"). C'est le mode pour l'usage
//     partagé (plusieurs personnes voient les mêmes réservations).
//   - LocalStore   : localStorage du navigateur — mode démo /
//     hors-ligne, chaque navigateur ne voit que ses données.
// Les deux exposent les mêmes méthodes async : load() / save().
// ============================================================

import { normalizeState } from "./core.js";

const JSONBIN_ENDPOINT = "https://api.jsonbin.io/v3";

export class JsonBinStore {
  /**
   * @param {object} opts
   * @param {string} opts.binId      identifiant du bin jsonbin.io
   * @param {string} opts.masterKey  access-key du bin ($2a$10$...) — envoyée
   *   dans l'en-tête X-Access-Key (l'ancienne master key du compte n'est
   *   PLUS acceptée par cet en-tête)
   * @param {string} [opts.endpoint]
   * @param {Function} [opts.fetchImpl]  injectable pour les tests
   * @param {number} [opts.timeoutMs]
   */
  constructor({
    binId,
    masterKey,
    endpoint = JSONBIN_ENDPOINT,
    // NB : fetch est un attribut WebIDL de Window — il ne doit pas être
    // « détaché » (const f = window.fetch) : dans Firefox l'appel d'une
    // fonction détachée échoue (« 'fetch' called on an object that does
    // not implement interface Window »). On l'appelle donc toujours via
    // globalThis, avec son `this` intact.
    fetchImpl = (url, init) => globalThis.fetch(url, init),
    timeoutMs = 15000
  } = {}) {
    this.kind = "jsonbin";
    this.binId = binId;
    this.masterKey = masterKey;
    this.endpoint = endpoint;
    this.fetchImpl = fetchImpl;
    this.timeoutMs = timeoutMs;
  }

  async _request(url, init = {}) {
    const headers = Object.assign({}, init.headers);
    // Les access-keys s'authentifient via X-Access-Key (la master key du
    // compte ne passe QUE par X-Master-Key, et les deux en-têtes ne sont
    // pas cumulables : le serveur valide X-Master-Key et rejetterait une
    // access-key). Le projet n'utilise que des access-keys.
    if (this.masterKey) headers["X-Access-Key"] = this.masterKey;
    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);
      try {
        return await this.fetchImpl(url, Object.assign({}, init, { headers, signal: ctrl.signal }));
      } catch (e) {
        lastErr = e;
      } finally {
        clearTimeout(timer);
      }
    }
    const why = lastErr && lastErr.name === "AbortError" ? "délai dépassé" : (lastErr && lastErr.message) || "erreur réseau";
    throw new Error("Serveur de données injoignable (" + why + ").");
  }

  // GET /v3/b/<binId>/latest -> { record: <contenu du bin> }
  async load() {
    const res = await this._request(`${this.endpoint}/b/${this.binId}/latest`);
    if (!res.ok) throw new Error("Lecture du serveur impossible (HTTP " + res.status + ").");
    const payload = await res.json();
    return normalizeState(payload && payload.record);
  }

  // PUT /v3/b/<binId> : remplace le contenu du bin (nouvelle version).
  async save(state) {
    const res = await this._request(
      `${this.endpoint}/b/${this.binId}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state)
      }
    );
    if (!res.ok) throw new Error("Enregistrement impossible (HTTP " + res.status + ").");
    return state;
  }
}

export class LocalStore {
  constructor(storage) {
    this.kind = "local";
    this.storage = storage;
    this.key = "salle-apremont:data";
  }

  load() {
    try {
      const raw = this.storage.getItem(this.key);
      return normalizeState(raw ? JSON.parse(raw) : null);
    } catch {
      return { version: 1, presences: [] };
    }
  }

  save(state) {
    this.storage.setItem(this.key, JSON.stringify(state));
    return Promise.resolve(state);
  }
}

// Storage en mémoire : secours si localStorage est indisponible
// (navigation privée stricte, Node, ...)
function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k)
  };
}

// Fabrique : jsonbin si configuré, sinon localStorage (mode démo).
export function createStore(cfg) {
  const jb = cfg && cfg.jsonbin;
  if (jb && jb.binId && jb.masterKey) return new JsonBinStore(jb);
  return new LocalStore(globalThis.localStorage || memoryStorage());
}
