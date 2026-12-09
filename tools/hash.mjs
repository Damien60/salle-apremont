#!/usr/bin/env node
// Usage : node tools/hash.mjs "VotreNouveauCode"
// Affiche le hash SHA-256 (hex) à coller dans config.js (accessCodeHash).
import { createHash } from "node:crypto";

const code = process.argv[2];
if (!code) {
  console.error('Usage : node tools/hash.mjs "VotreNouveauCode"');
  process.exit(1);
}
console.log(createHash("sha256").update(code, "utf8").digest("hex"));
