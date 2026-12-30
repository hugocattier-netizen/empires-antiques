// Tests lots A, B, C et D Civarion — Node, sans navigateur réel.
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
                   "File de production de", "Informations sur la civilisation",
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

// --- Lot C : IA à règles égales et comportements d'unités ---
test("lot C constantes IA/combat regroupées", () => {
  assert.strictEqual(B.ai.sameRulesAsHuman, true);
  assert.strictEqual(B.ai.easyNoOffenseBeforeSec, 360);
  assert.strictEqual(B.ai.difficulty.facile.offenseEarliestSec, 360);
  assert.strictEqual(B.ai.difficulty.normal.offenseEarliestSec, 300);
  assert.ok(B.ai.difficulty.normal.defenseFactor > 1, "Normal défense performante");
  assert.ok(B.ai.difficulty.normal.counterShare < 1, "Normal légèrement adaptatif");
  assert.deepStrictEqual([...B.combat.neverAttackTypes], ["villager", "priest"]);
  assert.ok(B.combat.offensiveBuildings.includes("tower"));
});
test("lot C Facile : aucune offensive avant 6 min, sauf merveille", () => {
  const can = sandbox.__cvAiCanOffense;
  assert.strictEqual(can(0, 0.65, {}), false);
  assert.strictEqual(can(359, 0.65, {}), false);
  assert.strictEqual(can(360, 0.65, {}), true);
  assert.strictEqual(can(120, 0.65, { wonderCountdown: true }), true);
  assert.strictEqual(can(299, 1, {}), false, "Normal moins agressif au début");
  assert.strictEqual(can(300, 1, {}), true);
});
test("lot C cibles de population jusqu'à 150, sans blocage artificiel", () => {
  const t = sandbox.__cvAiTargets;
  assert.ok(t(0, 1, 2).villagers >= 14, "villageois dès le début");
  assert.ok(t(3, 1.4, 2).total >= 130, "Difficile fin de partie : " + t(3, 1.4, 2).total);
  assert.ok(t(3, 1.75, 2).total >= 145, "Très difficile proche de 150");
  for (const diff of [0.65, 1, 1.4, 1.75])
    for (let p = 0; p < 4; p++)
      assert.ok(t(p, diff, 6).total <= 150, "jamais au-delà du plafond");
  assert.ok(t(3, 1, 2).villagers > t(0, 1, 2).villagers, "population croissante");
  assert.ok(t(3, 1, 2).army > t(0, 1, 2).army, "armée croissante");
});
test("lot C marché : mêmes taux, réserve intacte, pas de boucle", () => {
  const plan = sandbox.__cvMarketPlan;
  const needs = B.ai.marketNeedsByPeriod[1];
  // Surplus de nourriture, or sous le besoin : vente de 100 au taux humain.
  let p = plan({ food: 1500, wood: 500, gold: 100, stone: 250 }, needs, 1, 1, 1);
  assert.strictEqual(p.action, "sell");
  assert.strictEqual(p.resource, "food");
  assert.strictEqual(p.amount, 100);
  assert.strictEqual(p.gold, 70, "100 -> 70 or au cours 1, comme l'humain");
  assert.ok(Math.abs(p.rateAfter - 0.94) < 1e-9, "cours baissé de 6 %");
  // Déficit de bois, or au-dessus de la réserve : achat au prix humain.
  p = plan({ food: 600, wood: 100, gold: 600, stone: 250 }, needs, 1, 1, 1);
  assert.strictEqual(p.action, "buy");
  assert.strictEqual(p.resource, "wood");
  assert.strictEqual(p.gold, -100, "100 de bois pour 100 or au cours 1");
  assert.ok(Math.abs(p.rateAfter - 1.05) < 1e-9, "cours haussé de 5 %");
  // Réserve de sécurité : jamais dépensée ni vendue.
  assert.strictEqual(plan({ food: 600, wood: 100, gold: 250, stone: 250 }, needs, 1, 1, 1), null,
    "or = réserve + prix - 50 : pas d'achat");
  assert.strictEqual(plan({ food: 300, wood: 500, gold: 100, stone: 250 }, needs, 1, 1, 1), null,
    "pas de surplus au-dessus du besoin : pas de vente");
  // Pas de boucle : vendre puis racheter au nouveau cours perd de l'or.
  const sell = plan({ food: 1500, wood: 500, gold: 100, stone: 250 }, needs, 1, 1, 1);
  const buyBackPrice = Math.round(100 / sell.rateAfter);
  assert.ok(buyBackPrice > sell.gold, "aller-retour non rentable");
});
test("lot C priorités d'auto-attaque 1 soldats, 2 unités, 3 tours, 4 bâtiments", () => {
  const pick = sandbox.__cvPickAutoTarget;
  const u = (type, dist) => ({ ent: { kind: "unit", type, hp: 50 }, dist });
  const b = (type, dist) => ({ ent: { kind: "building", type, hp: 500 }, dist });
  assert.strictEqual(pick([b("house", 1), b("tower", 2), u("villager", 3), u("archer", 5)], 6.2).type,
    "archer", "soldat d'abord même plus loin");
  assert.strictEqual(pick([b("house", 1), b("tower", 2), u("cart", 4)], 6.2).type,
    "cart", "autre unité avant tour");
  assert.strictEqual(pick([b("house", 1), b("castle", 3)], 6.2).type,
    "castle", "bâtiment offensif avant autre bâtiment");
  assert.strictEqual(pick([b("house", 1)], 6.2).type, "house");
  assert.strictEqual(pick([u("archer", 9)], 6.2), null, "hors rayon : pas de poursuite lointaine");
  assert.strictEqual(sandbox.__cvTargetPriority({ kind: "unit", type: "priest", hp: 10 }), 2);
});
test("lot C constructeurs IA : villageois envoyés sur le chantier", () => {
  const wall = { id: 99, kind: "building", type: "wall", team: 1, x: 20, y: 20, hp: 74, built: false };
  const game = { ents: [
    wall,
    { id: 1, kind: "unit", type: "villager", team: 1, x: 19, y: 20, hp: 40, state: "idle" },
    { id: 2, kind: "unit", type: "villager", team: 1, x: 10, y: 10, hp: 40, state: "gather" },
    { id: 3, kind: "unit", type: "villager", team: 1, x: 19, y: 19, hp: 40, state: "farm" },
    { id: 4, kind: "unit", type: "villager", team: 1, x: 19, y: 21, hp: 40, state: "build", targetId: 55 },
    { id: 5, kind: "unit", type: "swordsman", team: 1, x: 19, y: 20, hp: 90, state: "idle" },
  ] };
  const n = sandbox.__cvAiAssignBuilders(game, 1, wall, 2);
  assert.strictEqual(n, 2, "deux villageois envoyés");
  assert.strictEqual(game.ents[1].state, "build");
  assert.strictEqual(game.ents[1].targetId, 99);
  assert.strictEqual(game.ents[2].state, "build", "récolteur proche mobilisé ensuite");
  assert.strictEqual(game.ents[3].state, "farm", "fermier non détourné");
  assert.strictEqual(game.ents[4].targetId, 55, "déjà en construction : inchangé");
  assert.strictEqual(sandbox.__cvAiAssignBuilders(game, 1, wall, 2), 0, "quota déjà atteint");
});
test("lot C observation limitée de la composition ennemie", () => {
  const game = { ents: [
    { id: 1, kind: "unit", type: "scout", team: 1, x: 10, y: 10, hp: 50 },
    { id: 2, kind: "building", type: "tc", team: 1, x: 8, y: 8, hp: 1000 },
  ] };
  assert.strictEqual(sandbox.__cvAiObserved(game, 1, { kind: "unit", x: 15, y: 10, hp: 50 }), true);
  assert.strictEqual(sandbox.__cvAiObserved(game, 1, { kind: "unit", x: 60, y: 60, hp: 50 }), false,
    "armée ennemie lointaine non comptée");
});
test("lot C chaînes : aucune triche IA, aucune annonce d'offensive", () => {
  // Aucun bâtiment IA instantané : tous les Tr(...,1,...) sont en chantier.
  for (const w of ['Tr(y,1,w.x,w.y,!0)', 'Tr(y,1,In.x,In.y,!0)', 'Tr(y,1,_n,T,!0)',
                   'Tr(On,1,T.x,T.y,!0)', 'Tr("tower",1,T,on,!0)',
                   'Tr("deposit",1,On,Ln,!0)', 'Tr("house",1,h,y,!0)',
                   'Tr("port",1,S.x,S.y,!0)'])
    assert.strictEqual(html.split(w).length - 1, 0, w);
  for (const w of ["__cvAiAssignBuilders", "__cvAiCanOffense", "__cvMarketPlan",
                   "__cvPickAutoTarget", "periodEarliestSec",
                   "Aucune attaque offensive avant 6 minutes",
                   "IA à règles égales"])
    assert.ok(html.includes(w), w);
  // Plus d'annonce de vague/offensive.
  for (const w of ["marche sur votre cité", "approche de votre île", "vagues groupées"])
    assert.strictEqual(html.split(w).length - 1, 0, w);
  // Période IA payée en file, pas accordée gratuitement.
  assert.ok(html.includes('cvTc.queue.push({type:"age",t:gv,total:gv,paidCost:__cvExactCost(cvCost)})'), "file période IA payée, prix stocké");
  assert.strictEqual(html.split("Q.age[1]=q").length - 1, 0, "pas d'âge gratuit");
});

test("lot D constantes correctifs regroupées", () => {
  assert.strictEqual(B.bugs.gateSnapRadiusCells, 0.9);
  assert.strictEqual(B.bugs.gateReplaceBuiltWall, true);
  assert.strictEqual(B.bugs.gateReplaceWallFoundation, true);
  assert.strictEqual(B.bugs.gateOrientationAuto, true);
  assert.strictEqual(B.bugs.gateOrientationManual, true);
  assert.strictEqual(B.bugs.queueRefundFactor, 1);
  assert.strictEqual(B.bugs.queueRefundExactPaid, true);
  assert.strictEqual(B.bugs.tapSelectOwnFinishedBuilding, true);
});
test("lot D porte : aimantation segment construit ou fondation, pas à côté", () => {
  const snap = sandbox.__cvGateSnap;
  const wall = (x, y, built, team = 0) =>
    ({ id: x * 100 + y, kind: "building", type: "wall", team, x, y, hp: 100, built });
  const ents = [wall(10, 10, true), wall(11, 10, false), wall(20, 20, true, 1)];
  // Toucher décalé dans la case voisine, près du segment construit : aimanté.
  assert.strictEqual(snap(ents, 0, 11.2, 10.5).x, 11); // fondation la plus proche
  assert.strictEqual(snap([wall(10, 10, true)], 0, 11.2, 10.5).x, 10);
  assert.strictEqual(snap([wall(10, 10, true)], 0, 10.9, 11.2).x, 10); // diagonale décalée
  // Centre de la case voisine : porte seule, pas d'aimantation forcée.
  assert.strictEqual(snap([wall(10, 10, true)], 0, 11.5, 10.5), null);
  assert.strictEqual(snap([wall(10, 10, true)], 0, 10.5, 12.5), null);
  // Mur ennemi ou détruit : jamais aimanté.
  assert.strictEqual(snap(ents, 0, 20.5, 20.5), null);
  assert.strictEqual(snap([{ ...wall(10, 10, true), hp: 0 }], 0, 10.5, 10.5), null);
});
test("lot D porte : orientation auto dans l'axe du mur, 2 orientations + coin", () => {
  const orient = sandbox.__cvGateOrientation;
  const wall = (x, y, team = 0) =>
    ({ kind: "building", type: "wall", team, x, y, hp: 100, built: true });
  const ally = (t) => t === 0 || t === 2;
  // Mur le long de x : porte axe X ; mur le long de y : axe Y.
  assert.strictEqual(orient([wall(9, 10), wall(11, 10)], ally, 10, 10, null, true), "x");
  assert.strictEqual(orient([wall(10, 9), wall(10, 11)], ally, 10, 10, null, true), "y");
  // Bout de mur : un seul voisin suffit.
  assert.strictEqual(orient([wall(11, 10)], ally, 10, 10, null, true), "x");
  assert.strictEqual(orient([wall(10, 11)], ally, 10, 10, null, true), "y");
  // Coin : le prolongement à 2 cases départage.
  assert.strictEqual(orient([wall(11, 10), wall(12, 10), wall(10, 11)], ally, 10, 10, null, true), "x");
  assert.strictEqual(orient([wall(11, 10), wall(10, 11), wall(10, 12)], ally, 10, 10, null, true), "y");
  // Porte seule : choix du joueur, sinon déduction des murs voisins.
  assert.strictEqual(orient([], ally, 10, 10, "y", false), "y");
  assert.strictEqual(orient([wall(10, 9), wall(10, 11)], ally, 10, 10, null, false), "y");
  // Sur un segment aimanté, l'axe du mur prime sur le choix manuel.
  assert.strictEqual(orient([wall(9, 10), wall(11, 10)], ally, 10, 10, "y", true), "x");
  // Murs ennemis ignorés, murs alliés comptés.
  assert.strictEqual(orient([wall(10, 9, 1), wall(10, 11, 1)], ally, 10, 10, null, false), "x");
  assert.strictEqual(orient([wall(10, 9, 2), wall(10, 11, 2)], ally, 10, 10, null, false), "y");
});
test("lot D remboursement file : produire-annuler 20 fois, zéro ressource créée", () => {
  const refund = sandbox.__cvQueueRefund;
  // Exploit d'origine : techno mise en file avant Sparte (facteur 1),
  // annulée après choix de Sparte (facteur 1,1) : le recalcul créait +10 %.
  const res = { food: 1000, wood: 1000, gold: 1000, stone: 1000 };
  const start = { ...res };
  for (let i = 0; i < 20; i++) {
    const paid = { food: 137, gold: 61 }; // prix payé, arrondis compris
    for (const r in paid) res[r] -= paid[r];
    // Prix recalculé au moment de l'annulation : +10 %, période changée…
    const recomputed = { food: Math.round(137 * 1.1), gold: Math.round(61 * 1.1) };
    const back = refund(paid, recomputed);
    assert.deepStrictEqual({ ...back }, paid, "exactement le prix payé");
    for (const r in back) res[r] += back[r];
  }
  assert.deepStrictEqual(res, start, "aucune ressource créée en 20 cycles");
  // Population pleine (waitPop) : même remboursement exact.
  assert.deepStrictEqual({ ...refund({ food: 50 }, { food: 55 }) }, { food: 50 });
  // Jamais plus que payé, arrondis vers le bas, valeurs négatives ignorées.
  assert.deepStrictEqual({ ...refund({ food: 50.9, gold: -5 }, null) }, { food: 50 });
  // Ancienne sauvegarde sans prix stocké : repli sur le prix recalculé.
  assert.deepStrictEqual({ ...refund(undefined, { wood: 60 }) }, { wood: 60 });
  assert.deepStrictEqual({ ...refund(null, null) }, {});
});
test("lot D démolition chantier : part du prix payé, jamais plus", () => {
  const demo = sandbox.__cvDemolitionRefund;
  assert.deepStrictEqual({ ...demo({ stone: 90 }, { stone: 110 }, 0) }, { stone: 45 });
  assert.deepStrictEqual({ ...demo({ stone: 90 }, { stone: 110 }, 0.5) }, { stone: 22 });
  assert.deepStrictEqual({ ...demo({ wood: 4 }, { stone: 12 }, 0.9) }, {});
  assert.deepStrictEqual({ ...demo(undefined, { wood: 60 }, 0) }, { wood: 30 });
});
test("lot D sélection : bâtiment propre terminé prioritaire au toucher", () => {
  const tap = sandbox.__cvTapBuilding;
  const villager = { id: 1, kind: "unit", type: "villager", team: 0, hp: 30 };
  const tc = { id: 2, kind: "building", type: "tc", team: 0, hp: 500, maxHp: 1000, built: true };
  const farm = { id: 3, kind: "building", type: "farm", team: 0, hp: 100, built: true, amount: 0 };
  const chantier = { id: 4, kind: "building", type: "barracks", team: 0, hp: 50, built: false };
  const enemy = { id: 5, kind: "building", type: "tc", team: 1, hp: 500, built: true };
  // Villageois classé devant, hôtel de ville endommagé : sélection du bâtiment.
  assert.strictEqual(tap([villager, tc], 0).id, 2);
  assert.strictEqual(tap([villager, farm], 0).id, 3);
  // Chantier ou bâtiment ennemi : pas de sélection forcée (ordres conservés).
  assert.strictEqual(tap([villager, chantier], 0), null);
  assert.strictEqual(tap([enemy], 0), null);
  assert.strictEqual(tap([villager], 0), null);
  assert.strictEqual(tap([], 0), null);
});
test("lot D chaînes : aimantation, orientation, prix payé, sélection", () => {
  for (const w of ["__cvGateSnap", "__cvGateOrientation", "__cvQueueRefund",
                   "__cvDemolitionRefund", "__cvTapBuilding", "gateOrient",
                   "Orientation :", "aimanté", "exactement le prix payé",
                   "paidCost:__cvExactCost"])
    assert.ok(html.includes(w), w);
  // Plus d'ordre implicite au toucher : ni ressemis, ni réparation de
  // bâtiment terminé, ni recalcul du remboursement au prix du moment.
  assert.strictEqual(html.split("E8(S)").length - 1, 0, "ressemis implicite retiré");
  assert.strictEqual(html.split("(!S.built||S.hp<S.maxHp)").length - 1, 0,
    "réparation implicite retirée");
  assert.ok(html.includes("let G=__cvQueueRefund(q.paidCost,"), "annulation exacte");
  // Pathfinding porte : alliés seulement (navGateMap + Wl), inchangé.
  assert.ok(html.includes("o.type===\"gate\"&&o.built"), "porte construite en nav");
});


// --- Lot F : fiche au premier plan, couleurs, minimap basse ---
test("lot F overlay fiche dédié (cause .z-50 absente du CSS précompilé)", () => {
  assert.ok(html.includes(".cv-civ-overlay{position:absolute;inset:0;z-index:120"),
    "overlay dédié z-index 120");
  assert.ok(html.includes(".z-50{z-index:50}"), ".z-50 définie");
  assert.ok(html.includes('className:"cv-civ-overlay"'), "fiche rendue dans l'overlay");
  assert.ok(html.includes("C2-D"), "repère version");
  assert.ok(html.includes("cvSetCivInfo(null);let Q=u.names"),
    "fiche fermée au lancement");
});
test("lot F légende et lignes colorées", () => {
  for (const w of ["▲ Vert = Bonus", "▼ Rouge = Malus", "★ Jaune = Clé de la nation",
                   "cv-card-bonus", "cv-card-malus", "cv-card-cle",
                   "▼ Malus — Voie de Sparte"])
    assert.ok(html.includes(w), w);
});
test("lot F minimap ancrée pointe basse (mesures écrans)", () => {
  assert.strictEqual(B.ui.minimap.bottomGapPx, 8);
  for (const [w, h] of [[667,375],[740,360],[852,393],[932,430],[1024,768]]) {
    const sceneH = Math.round(Math.max(540, Math.min(720, 1280 * h / w)));
    const scale = Math.min(w / 1280, h / sceneH);
    const L = sandbox.__cvHudLayout(1280, sceneH, scale, 108, 108);
    assert.strictEqual(L.mmSouthGapPx, 8, w + "x" + h + " écart design");
    const phys = L.mmSouthGapPx * scale;
    assert.ok(phys >= 4 && phys <= 8, w + "x" + h + " écart physique " + phys);
    assert.ok(L.mmBottomPx < 0, "boîte carrée descendue, losange ancré");
    assert.ok(L.physicalButtonPx >= 44, "boutons >= 44 px physiques");
  }
});


// --- C2 lot A ---
test("C2-D format dixième, défense cataphracte, boucliers", () => {
  assert.strictEqual(sandbox.__cvFormat1(7.25), "7,3");
  assert.strictEqual(sandbox.__cvFormat1(7.2000001), "7,2");
  assert.strictEqual(sandbox.__cvDefensePercent("cataphract", {}, 1), 10.5);
  assert.ok(sandbox.__cvDefenseText("cataphract", {}, 1).includes("−10,5 %"));
  assert.strictEqual(sandbox.__cvDefensePercent("shieldman", {armure:true}, 1), 15);
  assert.strictEqual(sandbox.__cvShieldAllowed("swordsman", 0, "Fantassin"), false);
  assert.strictEqual(sandbox.__cvShieldAllowed("shieldman", 2, "Fantassin à grand bouclier"), true);
  assert.strictEqual(sandbox.__cvShieldAllowed("cavalry", 1, "Cavalier armé"), true);
  assert.strictEqual(sandbox.__cvShieldAllowed("cataphract", 3, "Cataphracte doré"), true);
  for (const w of ["__cvUnitIdentity","cataphractDefenseFactor: 0.895","C2-D"])
    assert.ok(html.includes(w), w);
  assert.ok(!html.includes('v.type==="hoplite")v={...v,type:"swordsman"}'), "hoplite distinct");
  assert.ok(html.includes('v.type==="swordsman"&&K>=1'), "pas de bouclier primaire fantassin");
});


test("C2-D groupe bâtiments, file courte, guérisseur cible", () => {
  const ents=[
    {id:1,kind:"building",type:"barracks",team:0,built:true,hp:10,queue:[1,2]},
    {id:2,kind:"building",type:"barracks",team:0,built:true,hp:10,queue:[]},
    {id:3,kind:"building",type:"archery",team:0,built:true,hp:10,queue:[]},
    {id:4,kind:"building",type:"barracks",team:1,built:true,hp:10,queue:[]}];
  assert.deepStrictEqual(sandbox.__cvAllSameBuildings(ents,ents[0]).map(e=>e.id),[1,2]);
  assert.strictEqual(sandbox.__cvShortestQueue(ents.slice(0,2)).id,2);
  const priest={id:9,x:0,y:0,team:0};
  const wounded=[
    {id:10,kind:"unit",team:0,x:1,y:0,hp:80,maxHp:100},
    {id:11,kind:"unit",team:0,x:5,y:0,hp:20,maxHp:100},
    {id:12,kind:"unit",team:1,x:1,y:0,hp:5,maxHp:100}];
  assert.strictEqual(sandbox.__cvPickHealTarget(wounded,priest,(a,b)=>a===b).id,11);
  for(const w of ["__cvMoveOrder","healRange: 4.2","File totale","× ${tl.length}","C2-D"])
    assert.ok(html.includes(w),w);
});


test("C2-D équilibrage borné et anti-héros", () => {
  for(const w of ["hp:980,dmg:8","hp:95,dmg:9","cost:{food:180,gold:90}","hp:210,dmg:13",
                   'r.type==="archerPlus"||r.type==="mountedArcher"',"C2-D"])
    assert.ok(html.includes(w),w);
});


test("C2-D oiseaux plafonnés et fin de partie sans HUD", () => {
  assert.strictEqual(B.c2.birds.maxBirds,7);
  for(const w of ["__cvBirds","cv-end-overlay","cv-end-hidden","C2-D"])
    assert.ok(html.includes(w),w);
  assert.ok(html.includes('.cv-end-hidden{visibility:hidden!important;pointer-events:none!important}'));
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

  await atest("jsdom lot F scénario bug : 6 fiches, légende, sélection inchangée", async () => {
    assert.ok(d.body.textContent.includes("C2-D"), "repère C2-D visible au menu");
    const helps = [...d.querySelectorAll("button")]
      .filter((b) => b.textContent.trim() === "?");
    assert.strictEqual(helps.length, 6, "6 boutons informations");
    const selAvant = [...d.querySelectorAll("button.cv-civ-choice")]
      .map((b) => b.className);
    for (let i = 0; i < helps.length; i++) {
      helps[i].click();
      await sleep(350);
      const dialog = d.querySelector(".cv-civ-overlay");
      assert.ok(dialog, "fiche " + i + " visible immédiatement (overlay)");
      assert.strictEqual(w.getComputedStyle(dialog).zIndex, "120",
        "fiche au premier plan, au-dessus du menu");
      for (const t of ["▲ Vert = Bonus", "▼ Rouge = Malus", "★ Jaune = Clé"])
        assert.ok(dialog.textContent.includes(t), "légende " + t);
      if (dialog.textContent.includes("Grecs")) {
        assert.ok(dialog.querySelector(".cv-card-malus"), "malus Sparte séparé");
        assert.ok(dialog.textContent.includes("plus chères"), "malus technologies");
        assert.ok(dialog.querySelector(".cv-card-bonus"), "bonus Sparte/Athènes");
      }
      // Fermetures alternées : ✕, Fermer, toucher hors fiche.
      if (i % 3 === 0) {
        [...dialog.querySelectorAll("button")]
          .find((b) => b.textContent.trim() === "✕").click();
      } else if (i % 3 === 1) {
        [...dialog.querySelectorAll("button")]
          .find((b) => b.textContent.trim() === "✕ Fermer").click();
      } else {
        dialog.click();
      }
      await sleep(300);
      assert.strictEqual(d.querySelector(".cv-civ-overlay"), null,
        "fiche " + i + " fermée");
    }
    assert.deepStrictEqual(
      [...d.querySelectorAll("button.cv-civ-choice")].map((b) => b.className),
      selAvant, "sélection inchangée après les 6 fiches");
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
    assert.strictEqual(d.querySelector(".cv-civ-overlay"), null,
      "lot F : aucune fiche au démarrage de la partie");
    assert.deepStrictEqual(errors, []);
  });
  await atest("jsdom lot C simulation IA en partie (14 s réelles)", async () => {
    // L'IA décide, produit et construit en chantier pendant que la partie
    // tourne : aucune erreur, HUD toujours présent. L'état fin (chantiers,
    // villageois constructeurs) est vérifié sur la sauvegarde ci-dessous.
    await sleep(14000);
    assert.ok(d.querySelector("footer"), "partie toujours en cours");
    assert.deepStrictEqual(errors, []);
  });
  await atest("jsdom lot B HUD -5%, minimap, inactifs, file, dégâts", async () => {
    const foot = d.querySelector("footer");
    assert.ok(foot, "bandeau bas en partie");
    assert.ok(["146px","152px","172px","188px"].includes(foot.style.height), "bandeau adaptatif lot E: "+foot.style.height);
    const mm = d.querySelector(".minimap-cv");
    assert.ok(mm, "minimap présente");
    assert.strictEqual(mm.width, 720);
    assert.strictEqual(mm.height, 720);
    assert.strictEqual(mm.style.width, "360px");
    assert.ok(mm.className.includes("bg-transparent"), "pas de rectangle noir");
    assert.strictEqual(mm.style.bottom, "-89px",
      "lot F : pointe basse du losange à 8 px design du bas (boîte descendue)");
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
  await atest("jsdom lot D porte : bouton orientation pendant la pose", async () => {
    const idle = [...d.querySelectorAll("button")]
      .find((b) => b.textContent.includes("Inactif"));
    idle.click();
    await sleep(700);
    const gate = [...d.querySelectorAll("button")]
      .find((b) => (b.getAttribute("aria-label") || "").startsWith("Porte"));
    assert.ok(gate, "bouton Porte du villageois");
    assert.ok((gate.getAttribute("aria-label") || "").includes("🪵45"),
      "coût porte en bois en période primaire");
    gate.click();
    await sleep(700);
    const orient = [...d.querySelectorAll("button")]
      .find((b) => b.textContent.includes("Orientation"));
    assert.ok(orient, "bouton orientation pendant la pose");
    assert.ok(orient.textContent.includes("auto"), "orientation auto par défaut");
    orient.click();
    await sleep(500);
    const orient2 = [...d.querySelectorAll("button")]
      .find((b) => b.textContent.includes("Orientation"));
    assert.ok(orient2.textContent.includes("axe X"), "orientation choisie axe X");
    const cancel = [...d.querySelectorAll("button")]
      .find((b) => b.textContent.trim() === "✕ Annuler");
    assert.ok(cancel, "annulation de la pose");
    cancel.click();
    await sleep(500);
    assert.strictEqual([...d.querySelectorAll("button")]
      .filter((b) => b.textContent.includes("Orientation")).length, 0,
      "pose annulée, bouton orientation retiré");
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
    // État IA après simulation : elle a bâti (chantier ou terminé, jamais
    // instantané à progression partielle) et ses villageois travaillent.
    const aiBuildings = data.ents.filter((e) => e[0] === 0 && e[3] === 1);
    const aiUnits = data.ents.filter((e) => e[0] === 1 && e[3] === 1);
    assert.ok(aiBuildings.length >= 2, "IA : hôtel de ville + au moins un bâtiment en cours/terminé");
    for (const b of aiBuildings)
      assert.ok(b[8] === 0 || b[9] >= 100,
        "bâtiment IA terminé seulement à progression 100 % (pas d'instantané)");
    assert.ok(aiUnits.length >= 3, "IA : villageois présents");
    assert.ok(aiUnits.some((u) => [6, 7, 11, 12].includes(u[8])),
      "IA : au moins un villageois en récolte/retour/construction");
    assert.ok(Array.isArray(data.ai) && data.ai[1].length === 6,
      "minuteurs IA sauvegardés avec marketT (lot C)");
    // Format d'avant le lot D : éléments de file sans prix payé (5 valeurs).
    for (const e of data.ents) if (e[0] === 0 && Array.isArray(e[11]))
      e[11] = e[11].map((q) => q.slice(0, 5));
    delete data.heroUsed;
    delete data.wonderDestroyedBuilt;
    delete data.prestige;
    // Format d'avant le lot C : minuteurs IA sans marketT (5 valeurs).
    if (Array.isArray(data.ai)) data.ai = data.ai.map((a) => a.slice(0, 5));
    if (Array.isArray(data.stats))
      data.stats = data.stats.map((s) => Array.isArray(s) ? s.slice(0, 11) : s);
    let text = JSON.stringify(data);
    // Même nombre de morceaux qu'à l'origine (espaces finaux ignorés par JSON).
    if (text.length <= (chunks.length - 1) * 8000)
      text += " ".repeat((chunks.length - 1) * 8000 + 1 - text.length);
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
