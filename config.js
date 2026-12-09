// ============================================================
// Configuration de la page "Présence Salle de sport Apremont"
// Seules les lignes marquées EDIT sont normalement à modifier.
// ============================================================
import { reconstituteJsonbin } from "./keys.js";

// EDIT : identifiants jsonbin.io (store JSON partagé, voir README.md
// § "Setup jsonbin.io" et § "Clés jsonbin — obfuscation & rotation").
// Bloc codé (XOR + fragments) régénéré par :
//   node tools/encode.mjs "BIN_ID" "ACCESS_KEY"
// Tant que le bloc est absent/illisible, la page fonctionne en
// MODE LOCAL (localStorage du navigateur : chaque visiteur ne voit
// que ses propres réservations — pratique pour tester, insuffisant
// pour un usage partagé).
// Généré par tools/encode.mjs — ne pas éditer à la main.
const JSONBIN_ENCODED = {
  pad: "442d6c51e788e88c",
  key: ["601f0d75d6b8cce90a6e59388ab9bef56a66003a","ZDVkMTgzY2UzNjc3M2MzMmE4Y2Q4NGY2MDkxNTE0MWE4MWJkZDhkZQ==","c3c334018c3aeb7bd3e155376fad4e597255c607"],
  bin: ["724f5d6981bf8cb9","N2Q0YzA5NjFkZWI4ZGViZA==","eb9dfb2806d0f462"]
};

export const CONFIG = {
  // EDIT : hash SHA-256 (hex) du code d'accès global.
  // Code par défaut : AGIL
  // Pour changer le code :
  //   node tools/hash.mjs "VotreNouveauCode"
  // puis coller le hash ci-dessous. Le code en clair n'est jamais
  // stocké dans la page (comparaison par hash SHA-256).
  accessCodeHash: "2bb030d54d6578920bdc2c52c6b33dd8abbdbcdd27a5f1955b61cc9619eea5d5",

  jsonbin: reconstituteJsonbin(JSONBIN_ENCODED),

  // Nombre de prénoms affichés directement dans un créneau
  // (au-delà : menu déroulant "+N").
  maxVisibleNames: 5,

  // Plage horaire affichée : créneaux de 30 min de 08:00 à 22:30
  // (dernier créneau de 1 h se terminant à 23:00).
  firstSlotHour: 8,
  lastSlotEndHour: 23
};
