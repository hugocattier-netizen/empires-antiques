// Test zéro dépendance du socle de build. Usage : npm test
//
// Vérifie :
//   1. l'assemblage (template + 3 scripts) est identique à l'octet près
//      à index.html racine et à dist/index.html (sha256) ;
//   2. aucun placeholder ne subsiste dans le résultat ;
//   3. l'ordre des scripts est conservé (shim, plein écran, bundle) ;
//   4. les marqueurs du jeu sont présents : 6 civilisations et 4 âges.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { assembler, sha256 } from "../tools/build.mjs";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");

// Régénère dist/index.html + index.html racine, comme `npm run build`.
execFileSync(process.execPath, [join(racine, "tools/build.mjs")], {
  stdio: "inherit",
});

const assemble = assembler();
const racineHtml = readFileSync(join(racine, "index.html"), "utf8");
const distHtml = readFileSync(join(racine, "dist/index.html"), "utf8");

assert.equal(assemble, racineHtml, "assemblage != index.html racine");
assert.equal(assemble, distHtml, "assemblage != dist/index.html");
assert.equal(sha256(assemble), sha256(racineHtml));
assert.equal(sha256(assemble), sha256(distHtml));
console.log(
  `OK assemblage identique à l'octet près (${Buffer.byteLength(assemble, "utf8")} octets, sha256 ${sha256(assemble)})`,
);

for (const placeholder of [
  "__EMPIRES_ANTIQUES_SHIM_SAUVEGARDES__",
  "__EMPIRES_ANTIQUES_PLEIN_ECRAN__",
  "__EMPIRES_ANTIQUES_BUNDLE_MOTEUR__",
]) {
  assert.ok(!assemble.includes(placeholder), `placeholder restant : ${placeholder}`);
}
console.log("OK aucun placeholder restant");

const posShim = assemble.indexOf("Sauvegardes locales");
const posPleinEcran = assemble.indexOf("Plein écran natif quand");
const posBundle = assemble.indexOf("createRoot(document.getElementById(\"root\"))");
assert.ok(posShim !== -1 && posPleinEcran !== -1 && posBundle !== -1, "marqueur de script introuvable");
assert.ok(posShim < posPleinEcran && posPleinEcran < posBundle, "ordre des scripts modifié");
console.log("OK ordre des scripts : shim sauvegardes, plein écran, bundle");

for (const civilisation of [
  "Romains",
  "Grecs",
  "Égyptiens",
  "Perses",
  "Carthaginois",
  "Gaulois",
]) {
  assert.ok(assemble.includes(civilisation), `civilisation absente : ${civilisation}`);
}
console.log("OK 6 civilisations présentes");

for (const age of ["Âge de pierre", "Âge des outils", "Âge du bronze", "Âge du fer"]) {
  assert.ok(assemble.includes(age), `âge absent : ${age}`);
}
console.log("OK 4 âges présents");

console.log("Tous les tests du socle passent.");
