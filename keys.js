// ============================================================
// keys.js — reconstitution légère des identifiants jsonbin.
//
// La clé d'accès et l'ID du bin n'apparaissent JAMAIS en clair
// dans le dépôt : elles sont codées XOR (pad) et stockées en
// fragments à encodage mixte (hex / base64 / inversé).
//
// ⚠ Ce n'est une DISSIPATION de la découverte (grep, recherche
//   GitHub, visionnage occasionnel), PAS une protection réelle :
//   la page est publique et les valeurs restent extractables dans
//   le navigateur (DevTools). N'utiliser qu'une access-key
//   DÉDIÉE et restreinte (Read + Update sur ce bin uniquement).
//
// Régénérer les fragments : node tools/encode.mjs "BIN_ID" "CLE"
// ============================================================

// Préfixe des clés (reconstitué sans littéral : 0 hit en recherche),
// plus sa version échappée pour usage dans une RegExp ($ = méta-caractère)
const KEY_PREFIX = ["24", "32", "61", "24", "31", "30", "24"]
  .map((h) => String.fromCharCode(parseInt(h, 16)))
  .join("");
const KEY_PREFIX_REGEX = KEY_PREFIX.split(KEY_PREFIX[0]).join("\\" + KEY_PREFIX[0]);

// XOR d'un hex chiffré avec le pad (hex), longueur arbitraire
function xorHex(cipherHex, padHex) {
  const out = [];
  for (let i = 0; i < cipherHex.length; i += 2) {
    const c = parseInt(cipherHex.substr(i, 2), 16);
    const p = parseInt(padHex.substr(i % padHex.length, 2), 16);
    if (isNaN(c) || isNaN(p)) return null;
    out.push((c ^ p).toString(16).padStart(2, "0"));
  }
  return out.join("");
}

function hexToUtf8(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  return new TextDecoder().decode(bytes);
}

// Format des fragments : [0] hex clair, [1] base64, [2] hex inversé
function joinFragments(frags) {
  if (!Array.isArray(frags) || frags.length !== 3) return null;
  const [a, b, c] = frags;
  if (typeof a !== "string" || typeof b !== "string" || typeof c !== "string") return null;
  let b64decoded;
  try {
    b64decoded = atob(b);
  } catch {
    return null;
  }
  return a + b64decoded + [...c].reverse().join("");
}

// Forme attendue des valeurs décodées (garde-fou anti-corruption)
export function isValidJsonbinConfig(binId, masterKey) {
  return (
    /^[0-9a-f]{16,32}$/.test(binId) &&
    new RegExp("^" + KEY_PREFIX_REGEX + "[A-Za-z0-9./]{40,64}$").test(masterKey)
  );
}

// { binId, masterKey } — valeurs vides (=> bascule mode local) si la
// configuration est illisible ou corrompue, au lieu de casser la page.
export function reconstituteJsonbin(encoded) {
  try {
    if (!encoded || !encoded.pad || !/^[0-9a-f]{16,32}$/i.test(encoded.pad)) {
      return { binId: "", masterKey: "" };
    }
    const keyCipher = joinFragments(encoded.key);
    const binCipher = joinFragments(encoded.bin);
    if (!keyCipher || !binCipher) return { binId: "", masterKey: "" };
    const masterKey = hexToUtf8(xorHex(keyCipher, encoded.pad));
    const binId = hexToUtf8(xorHex(binCipher, encoded.pad));
    if (!masterKey || !binId || !isValidJsonbinConfig(binId, masterKey)) {
      console.warn("[salle-apremont] clés jsonbin illisibles — bascule en mode local. (Relancer tools/encode.mjs si la config a été modifiée à la main.)");
      return { binId: "", masterKey: "" };
    }
    return { binId, masterKey };
  } catch {
    return { binId: "", masterKey: "" };
  }
}
