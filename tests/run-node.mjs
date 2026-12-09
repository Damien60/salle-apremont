#!/usr/bin/env node
// Exécute les tests unitaires avec Node (>= 18) :
//   node tests/run-node.mjs
import { cases } from "./cases.mjs";

let failed = 0;
for (const [name, fn] of cases) {
  try {
    await fn();
    console.log("  \u2713 " + name);
  } catch (e) {
    failed++;
    console.error("  \u2717 " + name);
    console.error("      " + (e && e.message ? e.message : e));
  }
}
if (failed) {
  console.error(`\n${failed}/${cases.length} test(s) EN \u00c9CHEC`);
  process.exitCode = 1;
} else {
  console.log(`\nOK — les ${cases.length} tests sont passés.`);
}
