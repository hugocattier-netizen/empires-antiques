// Build zéro dépendance d'Empires Antiques.
//
// Assemble dist/index.html (et régénère index.html à la racine, servi par
// GitHub Pages) à partir de src/index.template.html en y injectant, verbatim,
// les trois scripts extraits de l'ancien fichier unique :
//   1. src/sauvegardes/shim.js      (shim localStorage)
//   2. src/interface/plein-ecran.js (plein écran / repli immersif)
//   3. src/moteur/bundle.js         (bundle React minifié, inchangé)
//
// Aucune transformation n'est appliquée au contenu injecté : l'assemblage
// doit rester identique à l'octet près tant que les sources ne changent pas.
// Le test tests/build.test.mjs le prouve par sha256.

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");

const injections = [
  ["__EMPIRES_ANTIQUES_SHIM_SAUVEGARDES__", "src/sauvegardes/shim.js"],
  ["__EMPIRES_ANTIQUES_PLEIN_ECRAN__", "src/interface/plein-ecran.js"],
  ["__EMPIRES_ANTIQUES_BUNDLE_MOTEUR__", "src/moteur/bundle.js"],
];

export function assembler() {
  let html = readFileSync(join(racine, "src/index.template.html"), "utf8");
  for (const [placeholder, chemin] of injections) {
    const occurrences = html.split(placeholder).length - 1;
    if (occurrences !== 1) {
      throw new Error(
        `Placeholder ${placeholder} : ${occurrences} occurrence(s) dans ` +
          `src/index.template.html, 1 attendue. Build interrompu.`,
      );
    }
    const contenu = readFileSync(join(racine, chemin), "utf8");
    if (contenu.includes(placeholder)) {
      throw new Error(`${chemin} contient son propre placeholder. Build interrompu.`);
    }
    // Fonction de remplacement : évite l'interprétation des $& / $' du bundle.
    html = html.replace(placeholder, () => contenu);
  }
  return html;
}

export function sha256(texte) {
  return createHash("sha256").update(texte, "utf8").digest("hex");
}

function main() {
  const html = assembler();
  mkdirSync(join(racine, "dist"), { recursive: true });
  writeFileSync(join(racine, "dist/index.html"), html, "utf8");
  writeFileSync(join(racine, "index.html"), html, "utf8");
  const octets = Buffer.byteLength(html, "utf8");
  console.log(`dist/index.html et index.html régénérés : ${octets} octets`);
  console.log(`sha256 : ${sha256(html)}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
