// Tests lots A et B Civarion — Node, sans navigateur réel.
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

// --- Lot B : constantes et fonctions pures ---
test("constantes lot B HUD/menu/minimap", () => {
  assert.strictEqual(B.ui.menuFullPage, true);
  assert.strictEqual(B.ui.hudBottomHeightFactor, 0.95);
  assert.strictEqual(B.ui.hudBottomHeightPx, 141); // 148 x 0,95
  assert.ok(B.ui.minimap.widthPx > 320 && B.ui.minimap.heightPx > 172);
  assert.strictEqual(B.ui.minimap.transparentCorners, true);
  assert.strictEqual(B.ui.minimap.enemyBuildingColor, "#e02318");
  assert.strictEqual(B.ui.minimap.berryColor, "#ff5da2");
  assert.strictEqual(B.ui.resources.gold.token, "🟡");
  assert.strictEqual(B.ui.resources.stone.token, "🪨");
  assert.strictEqual(Object.keys(B.ui.civUnique).length, 6);
});
test("lot B double toucher villageois inactifs", () => {
  assert.strictEqual(sandbox.__cvIsDoubleTap(1000, 1200), true);
  assert.strictEqual(sandbox.__cvIsDoubleTap(1000, 1400), false);
  assert.strictEqual(sandbox.__cvIsDoubleTap(0, 1000), false);
});
test("lot B minimap : bâtiment ennemi découvert persistant", () => {
  const b = { id: 7, x: 10, y: 10, w: 3, h: 3, type: "tc", team: 1 };
  let seen = sandbox.__cvUpdateSeenEnemyBuildings({}, [b], () => true);
  assert.ok(seen[7], "découvert quand visible");
  seen = sandbox.__cvUpdateSeenEnemyBuildings(seen, [b], () => false);
  assert.ok(seen[7], "persistant dans le brouillard");
  seen = sandbox.__cvUpdateSeenEnemyBuildings(seen, [], () => false);
  assert.ok(seen[7], "détruit non revérifié : toujours affiché");
  seen = sandbox.__cvUpdateSeenEnemyBuildings(seen, [], () => true);
  assert.ok(!seen[7], "revérifié sur place et absent : effacé");
});
test("lot B dégâts affichés", () => {
  assert.strictEqual(sandbox.__cvDisplayedDamage(10, 0, []), 10);
  assert.strictEqual(sandbox.__cvDisplayedDamage(135, 3, [0.65]), 127.2);
  assert.strictEqual(sandbox.__cvDisplayedDamage(8, 2, [1.18]), 12.3);
});
test("lot B chaînes : icônes, file, minimap, menu pleine page", () => {
  for (const w of ["cvResIcon", "cvResText", "cvCivInfo", "cvSeenEnemyBuildings",
                   "File de production de", "Détails de la civilisation",
                   "villageois inactifs sélectionnés", "clearRect",
                   "!(d||bn)&&A(\"footer\"", "!(d||bn)&&A(\"header\""])
    assert.ok(html.includes(w), w);
  // Or jamais argenté, pierre jamais marron : anciens jetons absents.
  assert.strictEqual(html.split("\\uD83E\\uDE99").length - 1, 0, "coin argenté");
  assert.strictEqual(html.split("\\uD83E\\uDDF1").length - 1, 0, "brique marron");
  assert.strictEqual(html.split("h-[148px]").length - 1, 0, "ancien bandeau");
  // HTML statique pré-rendu sans bandeau bas ni barre du haut.
  const statik = html.slice(html.indexOf('<div id="root">'),
                            html.indexOf("/* Civarion — constantes"));
  assert.ok(!statik.includes("<footer"), "statique sans footer");
  assert.ok(!statik.includes("<header"), "statique sans header");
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
  await atest("jsdom lot B menu pleine page + fiche civilisation", async () => {
    assert.strictEqual(d.querySelector("footer"), null, "pas de bandeau bas au menu");
    assert.strictEqual(d.querySelector("header"), null, "pas de barre du haut au menu");
    assert.strictEqual(d.querySelector(".minimap-cv"), null, "pas de minimap au menu");
    const helps = [...d.querySelectorAll("button")]
      .filter((b) => b.textContent.trim() === "?");
    assert.strictEqual(helps.length, 6, "un ? par civilisation");
    const romains = [...d.querySelectorAll("button")]
      .find((b) => b.textContent.includes("Romains") && b.className.includes("menu-btn"));
    assert.ok(romains.textContent.includes("Légionnaire renforcé"), "carte courte");
    assert.ok(!romains.textContent.includes("réseau routier"), "doctrine hors carte");
    const helpGrecs = helps.find((b) =>
      (b.getAttribute("aria-label") || "").includes("Grecs"));
    helpGrecs.click();
    await sleep(500);
    const dialog = d.querySelector('[role="dialog"][aria-label^="Civilisation"]');
    assert.ok(dialog, "fiche civilisation ouverte");
    for (const w of ["Bonus", "Doctrine", "Hoplite à longue lance",
                     "Héraclès colossal", "Temple de marbre géant"])
      assert.ok(dialog.textContent.includes(w), w);
    const grecs = [...d.querySelectorAll("button")]
      .find((b) => b.textContent.includes("Grecs") && b.className.includes("menu-btn"));
    assert.ok(!grecs.className.includes("sel"), "? ne sélectionne pas");
    const close = [...dialog.querySelectorAll("button")]
      .find((b) => b.textContent.trim() === "✕ Fermer");
    assert.ok(close, "fermeture claire");
    close.click();
    await sleep(400);
    assert.strictEqual(
      d.querySelector('[role="dialog"][aria-label^="Civilisation"]'), null,
      "fiche fermée");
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
  await atest("jsdom lot B HUD -5%, minimap, inactifs, file, dégâts", async () => {
    const foot = d.querySelector("footer");
    assert.ok(foot, "bandeau bas en partie");
    assert.strictEqual(foot.style.height, "141px", "bandeau 148 -> 141 px");
    const mm = d.querySelector(".minimap-cv");
    assert.ok(mm, "minimap présente");
    assert.strictEqual(mm.width, 720);
    assert.strictEqual(mm.height, 388);
    assert.strictEqual(mm.style.width, "360px");
    assert.ok(mm.className.includes("bg-transparent"), "pas de rectangle noir");
    const idle = [...d.querySelectorAll("button")]
      .find((b) => b.textContent.includes("Inactif"));
    assert.ok(idle, "bouton inactifs");
    idle.click();
    await sleep(700);
    assert.ok(foot.textContent.includes("Dégâts : 3"), "dégâts du villageois");
    idle.click();
    await sleep(80);
    idle.click();
    await sleep(700);
    assert.ok(/3 unités/.test(foot.textContent), "double toucher : 3 inactifs");
    assert.ok(d.body.textContent.includes("3 villageois inactifs sélectionnés"),
      "nombre affiché");
    const tc = [...d.querySelectorAll("button")]
      .find((b) => b.getAttribute("aria-label") === "Centrer sur l'hôtel de ville");
    tc.click();
    await sleep(700);
    assert.ok(foot.textContent.includes("Hôtel de ville"), "hôtel de ville sélectionné");
    const vil = [...d.querySelectorAll("button")]
      .find((b) => b.textContent.includes("Villageois") &&
                   b.className.includes("big-tile"));
    assert.ok(vil, "production villageois");
    vil.click();
    await sleep(900);
    const cancel = [...d.querySelectorAll("button")]
      .find((b) => (b.getAttribute("aria-label") || "").includes("dans la file"));
    assert.ok(cancel, "file visible dès la sélection, annulable au toucher");
    assert.ok(cancel.querySelector("svg"), "image de l'unité en file");
    cancel.click();
    await sleep(700);
    assert.strictEqual([...d.querySelectorAll("button")]
      .filter((b) => (b.getAttribute("aria-label") || "").includes("dans la file"))
      .length, 0, "file annulée");
    assert.deepStrictEqual(errors, []);
  });
  await atest("jsdom lot B menu paramètres pleine page + ancienne sauvegarde", async () => {
    const menu = [...d.querySelectorAll("button")]
      .find((b) => b.textContent.includes("☰ Menu"));
    menu.click();
    await sleep(700);
    assert.strictEqual(d.querySelector("footer"), null, "paramètres sans bandeau bas");
    assert.strictEqual(d.querySelector("header"), null, "paramètres sans barre du haut");
    const save = [...d.querySelectorAll("button")]
      .find((b) => b.textContent.includes("Sauvegarde rapide"));
    assert.ok(save, "sauvegarde rapide");
    save.click();
    await sleep(2000);
    // Réécrire la sauvegarde au format d'origine (avant lots A/B) : retirer
    // les champs ajoutés, puis la recharger par l'interface.
    const key = "empires-antiques-records-v1";
    const db = JSON.parse(w.localStorage.getItem(key));
    const chunks = db.sauvegardes
      .filter((r) => r.value.chunkSlot === 0)
      .sort((a, b) => a.value.idx - b.value.idx);
    assert.ok(chunks.length >= 1, "morceaux de sauvegarde");
    const data = JSON.parse(chunks.map((r) => r.value.part).join(""));
    delete data.heroUsed;
    delete data.wonderDestroyedBuilt;
    delete data.prestige;
    if (Array.isArray(data.stats))
      data.stats = data.stats.map((s) => Array.isArray(s) ? s.slice(0, 11) : s);
    const text = JSON.stringify(data);
    const parts = [];
    for (let i = 0; i < text.length; i += 8000) parts.push(text.slice(i, i + 8000));
    assert.strictEqual(parts.length, chunks.length, "même nombre de morceaux");
    chunks.forEach((r, i) => { r.value.part = parts[i]; });
    w.localStorage.setItem(key, JSON.stringify(db));
    const load = [...d.querySelectorAll("button")]
      .find((b) => b.textContent.includes("Charger…"));
    assert.ok(load, "bouton charger");
    load.click();
    await sleep(1000);
    const slot = [...d.querySelectorAll("button")]
      .find((b) => b.textContent.trim() === "📂 Charger");
    assert.ok(slot, "emplacement de sauvegarde listé");
    slot.click();
    await sleep(2500);
    assert.ok(d.querySelector("footer"), "ancienne sauvegarde chargée, partie reprise");
    assert.deepStrictEqual(errors, []);
  });
  console.log(`\n${pass} PASS, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("HARNESS FAIL", e); process.exit(1); });
