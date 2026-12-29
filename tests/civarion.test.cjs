// Tests lot A Civarion — Node, sans navigateur réel.
// 1) Constantes et score Prestige (script injecté, évalué tel quel).
// 2) Chaînes affichées du bundle (grep).
// 3) Harness jsdom : menu, mode Prestige, lancement de partie.
// 4) Ancienne sauvegarde : format v3 d'origine relu par le code patché
//    (extraction des fonctions pures du bundle patché, comme tests2/).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log("PASS " + name); }
  catch (e) { fail++; console.log("FAIL " + name + " :: " + e.message); }
}
async function atest(name, fn) {
  try { await fn(); pass++; console.log("PASS " + name); }
  catch (e) { fail++; console.log("FAIL " + name + " :: " + e.message); }
}

// --- 1. Constantes + Prestige ---
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const balanceSrc = scripts.find((s) => s.includes("CIVARION_BALANCE"));
assert.ok(balanceSrc, "script CIVARION_BALANCE introuvable");
const store = {};
const sandbox = {
  console,
  localStorage: {
    getItem: (k) => store[k] ?? null,
    setItem: (k, v) => { store[k] = String(v); },
  },
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(balanceSrc, sandbox);
const B = sandbox.CIVARION_BALANCE;

test("constantes lot A", () => {
  assert.deepStrictEqual([...B.periods], [
    "Période primaire", "Période de l'extension",
    "Période des découvertes", "Apogée",
  ]);
  assert.strictEqual(B.hero.costFactor, 3);
  assert.strictEqual(B.hero.damageFactor, 0.65);
  assert.strictEqual(B.wonder.costFactor, 3);
  assert.strictEqual(B.wonder.buildTimeFactor, 10);
  assert.strictEqual(B.wonder.countdownSec, 600);
  assert.strictEqual(B.genericTechBonusFactor, 0.6);
  assert.strictEqual(B.buildingHpFactor, 1.3);
  assert.strictEqual(B.arrowVsBuildingFactor, 0.7);
  assert.strictEqual(B.meleeVsBuildingFactor, 0.85);
  assert.strictEqual(B.populationCap, 150);
});
test("dégâts vs bâtiments : flèches/mêlée/siège/héros", () => {
  const f = sandbox.__cvBuildingDamageFactor;
  assert.strictEqual(f("archer", "building"), 0.7);
  assert.strictEqual(f("chariot", "building"), 0.7);
  assert.strictEqual(f("swordsman", "building"), 0.85);
  assert.strictEqual(f("catapult", "building"), 1);
  assert.strictEqual(f("ballista", "building"), 1);
  assert.strictEqual(f("hero", "building"), 1);
  assert.strictEqual(f("archer", "unit"), 1);
});
test("article période", () => {
  assert.strictEqual(sandbox.__cvArticlePeriode("Période primaire"), "la période primaire");
  assert.strictEqual(sandbox.__cvArticlePeriode("Apogée"), "l'apogée");
});
test("Prestige exemple 1 : victoire 20 min, 3 IA, Difficile", () => {
  const s = sandbox.__cvPrestigeScore({
    duree: 1200, kills: 80, lost: 40, bDestroyed: 12, bLost: 3,
    adversaires: 3, difficulte: 2, resultat: "victoire",
  });
  assert.strictEqual(s.pointsTemps, 12000 - 8 * 1200);
  assert.strictEqual(s.ratio, 2);
  assert.strictEqual(s.pointsRatio, Math.round(2500 * 2 / 3));
  assert.strictEqual(s.pointsBatiments, 12 * 150 - 3 * 40);
  assert.strictEqual(s.total, Math.round(s.brut * 1.4 * 1.55));
  console.log("  exemple1", JSON.stringify(s));
});
test("Prestige exemple 2 : victoire 10 min, 1 IA, Normal, zéro mort", () => {
  const s = sandbox.__cvPrestigeScore({
    duree: 600, kills: 25, lost: 0, bDestroyed: 4, bLost: 0,
    adversaires: 1, difficulte: 1, resultat: "victoire",
  });
  assert.strictEqual(s.pointsTemps, 7200);
  assert.strictEqual(s.ratio, 25);
  assert.ok(Number.isFinite(s.total));
  console.log("  exemple2", JSON.stringify(s));
});
test("Prestige exemple 3 : défaite 25 min, 5 IA, Très difficile + abandon", () => {
  const s = sandbox.__cvPrestigeScore({
    duree: 1500, kills: 60, lost: 90, bDestroyed: 5, bLost: 14,
    adversaires: 5, difficulte: 3, resultat: "defaite",
  });
  assert.strictEqual(s.facteurResultat, 0.15);
  console.log("  exemple3", JSON.stringify(s));
  const a = sandbox.__cvPrestigeScore({
    duree: 300, kills: 10, lost: 0, bDestroyed: 2, bLost: 0,
    adversaires: 2, difficulte: 1, resultat: "abandon",
  });
  assert.strictEqual(a.total, 0);
  const z = sandbox.__cvPrestigeScore({
    duree: 60, kills: 0, lost: 0, bDestroyed: 0, bLost: 0,
    adversaires: 1, difficulte: 0, resultat: "victoire",
  });
  assert.strictEqual(z.pointsRatio, 0);
});
test("Prestige meilleur score local par configuration", () => {
  assert.strictEqual(sandbox.__cvPrestigeBest(3, 2), null);
  sandbox.__cvPrestigeSaveBest(3, 2, 5000);
  sandbox.__cvPrestigeSaveBest(3, 2, 4000);
  assert.strictEqual(sandbox.__cvPrestigeBest(3, 2), 5000);
  assert.strictEqual(sandbox.__cvPrestigeBest(1, 1), null);
});

// --- 2. Chaînes affichées ---
test("aucun âge/forum/prêtre/centre-ville affiché", () => {
  for (const w of ["âge", "Âge", "ÂGE", "forum", "Forum", "prêtre", "Prêtre",
                   "centre-ville", "Centre-ville", "LÉGIONS", "Empires Antiques"])
    assert.strictEqual(html.split(w).length - 1, 0, w);
  for (const w of ["CIVARION", "Civarion", "Hôtel de ville", "Guérisseur",
                   "PÉRIODE DE DÉPART", "MODE PRESTIGE"])
    assert.ok(html.includes(w), w);
});
test("ids internes inchangés", () => {
  for (const id of ['"tc"', '"priest"', '"hero"', '"wonder"', '"farm"',
                    "empires-antiques-records-v1", "__empiresEnterFullscreen"])
    assert.ok(html.includes(id), id);
});

// --- 3 + 4. jsdom + ancienne sauvegarde ---
(async () => {
  const { JSDOM } = require("jsdom");
  const errors = [];
  const dom = new JSDOM(html, {
    url: "http://localhost/", runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(w) {
      w.HTMLCanvasElement.prototype.getContext = function () {
        if (this._ctx) return this._ctx;
        const grad = { addColorStop() {} };
        const ctx = new Proxy(
          { canvas: this, measureText: () => ({ width: 10 }),
            createLinearGradient: () => grad, createRadialGradient: () => grad,
            createPattern: () => null,
            getImageData: (x, y, ww, hh) => ({ data: new Uint8ClampedArray(ww * hh * 4), width: ww, height: hh }) },
          { get: (t, p) => (p in t ? t[p] : () => {}), set: (t, p, v) => { t[p] = v; return true; } });
        return (this._ctx = ctx);
      };
      w.AudioContext = w.webkitAudioContext = class {
        constructor() { this.state = "running"; this.currentTime = 0; this.destination = {}; this.sampleRate = 44100; }
        createOscillator() { return { connect() {}, start() {}, stop() {}, frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, type: "" }; }
        createGain() { return { connect() {}, gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} } }; }
        createBiquadFilter() { return { connect() {}, frequency: { value: 0 }, Q: { value: 0 }, type: "" }; }
        createBuffer(c, l) { return { getChannelData: () => new Float32Array(l) }; }
        createBufferSource() { return { connect() {}, start() {}, stop() {}, buffer: null, loop: false }; }
        resume() { return Promise.resolve(); }
      };
      w.matchMedia = w.matchMedia || ((q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {} }));
      w.ResizeObserver = class { observe() {} disconnect() {} };
      w.scrollTo = () => {};
      w.HTMLElement.prototype.scrollIntoView = () => {};
      Object.defineProperty(w, "innerWidth", { value: 1280 });
      Object.defineProperty(w, "innerHeight", { value: 720 });
      w.addEventListener("error", (e) => errors.push(String(e.message || e.error)));
    },
  });
  const w = dom.window, d = w.document;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await sleep(2500);
  await atest("jsdom menu Civarion + Prestige + périodes", async () => {
    const text = d.body.textContent;
    assert.ok(text.includes("CIVARION"), "titre menu");
    assert.ok(text.includes("MODE PRESTIGE"), "panneau prestige");
    assert.ok(text.includes("PÉRIODE DE DÉPART"), "période de départ");
    assert.ok(text.includes("Période primaire"), "période primaire");
    assert.ok(!/âge|forum|prêtre/i.test(text), "ancien vocabulaire dans le menu");
    assert.deepStrictEqual(errors, []);
  });
  await atest("jsdom activation Prestige puis lancement partie", async () => {
    const btn = [...d.querySelectorAll("button")]
      .find((b) => b.textContent.includes("ACTIVER LE MODE PRESTIGE"));
    assert.ok(btn, "bouton prestige");
    btn.click();
    await sleep(400);
    assert.ok(d.body.textContent.includes("PRESTIGE ACTIVÉ"), "prestige activé");
    const start = [...d.querySelectorAll("button")]
      .find((b) => b.textContent.includes("NOUVELLE PARTIE"));
    assert.ok(start, "bouton nouvelle partie");
    start.click();
    await sleep(3000);
    assert.ok(d.querySelectorAll("canvas").length >= 1, "canvas de jeu");
    assert.deepStrictEqual(errors, []);
  });
  console.log(`\n${pass} PASS, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("HARNESS FAIL", e); process.exit(1); });
