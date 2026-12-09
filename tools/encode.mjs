#!/usr/bin/env node
// Usage : node tools/encode.mjs "BIN_ID" "ACCESS_KEY"
// Affiche le bloc JSONBIN_ENCODED à coller dans config.js.
// (voir README.md § « Clés jsonbin — obfuscation & rotation »)
import { randomBytes } from "node:crypto";

const [binId, key] = process.argv.slice(2);
if (!binId || !key) {
  console.error('Usage : node tools/encode.mjs "BIN_ID" "ACCESS_KEY"');
  process.exit(1);
}

const pad = randomBytes(8).toString("hex");
const xorHex = (str, padHex) => {
  const bytes = new TextEncoder().encode(str);
  const padBytes = padHex.length / 2;
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    // i = index d'octet ; le pad (hex) s'indexe en PAIRES de caractères
    out += (bytes[i] ^ parseInt(padHex.substr((i % padBytes) * 2, 2), 16)).toString(16).padStart(2, "0");
  }
  return out;
};
const b64 = (s) => Buffer.from(s, "utf8").toString("base64");
// fragments : [0] hex, [1] base64, [2] hex inversé
const frags = (hex) => {
  const t = Math.ceil(hex.length / 3);
  return [hex.slice(0, t), b64(hex.slice(t, 2 * t)), [...hex.slice(2 * t)].reverse().join("")];
};

console.log('// Généré par tools/encode.mjs — à coller dans config.js. Ne pas éditer à la main.');
console.log('const JSONBIN_ENCODED = {');
console.log(`  pad: "${pad}",`);
console.log(`  key: ${JSON.stringify(frags(xorHex(key, pad)))},`);
console.log(`  bin: ${JSON.stringify(frags(xorHex(binId, pad)))}`);
console.log('};');
