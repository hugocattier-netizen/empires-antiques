// Tests fonctionnels d'Empires Antiques — Node seul, zéro dépendance.
//
// Lancer depuis la racine du dépôt :  node tests/fonctionnels.test.mjs
// Code de sortie 0 si tout passe, 1 sinon.
//
// Les tests exercent le code réel publié dans index.html, extrait par ancres
// textuelles et évalué en vm (voir tools/extract-sections.mjs et
// tests/README.md). Aucun changement de gameplay : si un test échoue, c'est
// soit une régression du jeu, soit des ancres à mettre à jour après
// régénération du bundle.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGame } from '../tools/extract-sections.mjs';

const G = loadGame();
const CIVS = ['romains', 'grecs', 'egyptiens', 'perses', 'carthaginois', 'gaulois'];
// Doctrine de départ attendue par civilisation (les Grecs choisissent au bronze).
const DOCTRINE_DEPART = {
  romains: 'routes',
  grecs: null,
  egyptiens: 'crues',
  perses: 'relais',
  carthaginois: 'comptoirs',
  gaulois: 'forets',
};

let pass = 0;
let fail = 0;
function test(nom, fn) {
  try {
    fn();
    pass++;
    console.log(`PASS ${nom}`);
  } catch (e) {
    fail++;
    console.log(`FAIL ${nom} :: ${e.message}`);
  }
}
// Égalité profonde insensible aux prototypes du contexte vm.
const eq = (a, b, msg) =>
  assert.deepStrictEqual(
    JSON.parse(JSON.stringify(a === undefined ? null : a)),
    JSON.parse(JSON.stringify(b === undefined ? null : b)),
    msg,
  );

// État minimal pour les fonctions pures (doctrines, âges) sans générer de carte.
function etat(civs, ages) {
  G.vn = 72;
  G.yn = 72;
  return {
    civs,
    age: ages || civs.map(() => 0),
    ents: [],
    res: civs.map(() => ({ food: 9999, wood: 9999, gold: 9999, stone: 9999 })),
    techs: civs.map(() => ({})),
    teams: civs.map(() => -1),
    time: 0,
    players: civs.length,
    roads: new Set(),
    roadSites: new Map(),
    water: Array.from({ length: 200 }, () => Array(200).fill(false)),
    doctrines: civs.map((c, i) => G.K4(c, (ages || [])[i] || 0)),
    heroDeaths: civs.map(() => 0),
    heroReadyAt: civs.map(() => 0),
  };
}

/* ---------- Tables de base ---------- */

test('tables : 6 civilisations, champs complets', () => {
  eq(G.Sr.map((c) => c.id), CIVS);
  for (const c of G.Sr)
    for (const k of ['name', 'icon', 'leader', 'roof', 'bonus', 'special', 'doctrine'])
      assert.ok(c[k], `${c.id}.${k} manquant`);
});

test('tables : unités, bâtiments et techs cohérents', () => {
  assert.ok(Object.keys(G.Xl).length >= 20, 'unités');
  assert.ok(Object.keys(G.Hn).length >= 15, 'bâtiments');
  assert.ok(Object.keys(G.vr).length >= 25, 'techs');
  for (const [id, u] of Object.entries(G.Xl)) {
    assert.ok(G.Hn[u.from], `${id} produit par ${u.from} inconnu`);
    assert.ok(u.hp > 0 && u.age >= 0 && u.age <= 3, id);
  }
  for (const [id, t] of Object.entries(G.vr)) {
    assert.ok(G.Hn[t.from], `${id} recherchée à ${t.from} inconnu`);
    if (t.req) assert.ok(G.vr[t.req], `${id} exige ${t.req} inconnue`);
  }
});

/* ---------- Création de partie : une par civilisation ---------- */

for (const civ of CIVS) {
  test(`création de partie : ${civ}`, () => {
    const g = G.W0('plaines', 1, { players: 2, civ, seed: 11, dim: 84 });
    assert.strictEqual(g.civs[0], civ);
    assert.strictEqual(new Set(g.civs).size, 2, 'civilisations uniques');
    eq(g.age, [0, 0]);
    // Un centre-ville par joueur, hors de l'eau.
    const tcs = g.ents.filter((e) => e.type === 'tc');
    assert.strictEqual(tcs.length, 2);
    for (const tc of tcs)
      assert.ok(!g.water[Math.floor(tc.y)][Math.floor(tc.x)], 'centre-ville dans l’eau');
    // Départ : 3 villageois + 1 éclaireur pour le joueur.
    const unites = g.ents.filter((e) => e.kind === 'unit' && e.team === 0);
    eq(unites.map((u) => u.type).sort(), ['scout', 'villager', 'villager', 'villager']);
    // Ressources de départ (bonus perse : +150 nourriture).
    assert.strictEqual(g.res[0].food, civ === 'perses' ? 450 : 300);
    eq(
      { wood: g.res[0].wood, gold: g.res[0].gold, stone: g.res[0].stone },
      { wood: 250, gold: 100, stone: 100 },
    );
    // Doctrine de départ.
    assert.strictEqual(g.doctrines[0].id, DOCTRINE_DEPART[civ]);
    assert.strictEqual(g.doctrines[0].status, civ === 'grecs' ? 'inactive' : 'active');
    // Identifiants d'entités uniques.
    assert.strictEqual(new Set(g.ents.map((e) => e.id)).size, g.ents.length);
  });
}

test('création de partie : 6 joueurs, les 6 civilisations', () => {
  const g = G.W0('plaines', 0, { players: 6, civ: 'perses', seed: 7, dim: 84 });
  eq([...g.civs].sort(), [...CIVS].sort());
  assert.strictEqual(g.ents.filter((e) => e.type === 'tc').length, 6);
  assert.strictEqual(g.res[0].food, 450); // perses
  assert.ok(g.res.slice(1).every((r) => r.food === 300));
});

test('création de partie : déterministe à graine égale', () => {
  const a = G.W0('cote', 0, { players: 2, civ: 'romains', seed: 42, dim: 84 });
  const b = G.W0('cote', 0, { players: 2, civ: 'romains', seed: 42, dim: 84 });
  eq(
    a.ents.map((e) => [e.type, e.x, e.y]),
    b.ents.map((e) => [e.type, e.x, e.y]),
  );
});

/* ---------- Avancement d'âge ----------
   Le bouton et la fin de file vivent dans le composant React (non extractible
   en fonction pure) ; on teste ici tout ce qui est pur : noms, coûts, durée,
   bâtiments requis (tv), abordabilité et débit (wl/Tl), PV des murs (mQ). */

test('âges : 4 noms, coûts croissants, durée 25 s', () => {
  eq(G.Gl, ['Âge de pierre', 'Âge des outils', 'Âge du bronze', 'Âge du fer']);
  eq(Object.keys(G.x6), ['1', '2', '3']);
  assert.strictEqual(G.gv, 25);
  const total = (c) => Object.values(c).reduce((a, b) => a + b, 0);
  assert.ok(total(G.x6[1]) < total(G.x6[2]) && total(G.x6[2]) < total(G.x6[3]));
  for (const c of Object.values(G.x6))
    for (const v of Object.values(c)) assert.ok(v > 0);
});

test('âges : bâtiments requis avant d’avancer (tv)', () => {
  const attendu = [
    ['tc', 'house', 'deposit', 'barracks'],
    ['tc', 'house', 'deposit', 'barracks', 'archery', 'stable', 'market', 'farm'],
    ['tc', 'house', 'deposit', 'barracks', 'archery', 'stable', 'market', 'temple', 'farm', 'workshop', 'academy'],
  ];
  for (let age = 0; age < 3; age++) {
    const g = etat(['romains'], [age]);
    eq(G.tv(g, 0), attendu[age], `âge ${age} sans bâtiment`);
    g.ents = attendu[age].map((t, i) => ({
      id: i, kind: 'building', type: t, team: 0, built: true, hp: 100,
    }));
    eq(G.tv(g, 0), [], `âge ${age} bâtiments construits`);
    g.ents[0].built = false; // un chantier ne compte pas
    eq(G.tv(g, 0), ['tc']);
  }
});

test('âges : coût abordable puis débité exactement (wl/Tl)', () => {
  const g = etat(['romains']);
  g.res[0] = { food: 399, wood: 0, gold: 0, stone: 0 };
  assert.ok(!G.wl(g, 0, G.x6[1]), '399 nourriture ne suffit pas pour 400');
  g.res[0].food = 400;
  assert.ok(G.wl(g, 0, G.x6[1]));
  G.Tl(g, 0, G.x6[1]);
  assert.strictEqual(g.res[0].food, 0);
});

test('âges : PV des murs renforcés au passage d’âge (mQ)', () => {
  const g = etat(['romains']);
  g.ents = [{ id: 1, kind: 'building', type: 'wall', team: 0, hp: 1000, maxHp: 1000 }];
  G.mQ(g, 0, 0, 1);
  assert.ok(g.ents[0].maxHp > 1000, `mur ${g.ents[0].maxHp} PV après l’âge des outils`);
  assert.strictEqual(g.ents[0].hp, g.ents[0].maxHp); // mur intact : reste intact
});

/* ---------- Doctrines : au moins une vérification par civilisation ---------- */

test('doctrines : état initial des 6 civilisations (K4)', () => {
  for (const civ of CIVS) assert.strictEqual(G.K4(civ, 0).id, DOCTRINE_DEPART[civ], civ);
  assert.strictEqual(G.K4('grecs', 1).status, 'inactive');
  assert.strictEqual(G.K4('grecs', 2).status, 'available'); // choix au bronze
});

test('doctrine Grecs : choix au bronze, coût, irréversibilité (CQ/gV)', () => {
  const g = etat(['grecs'], [1]);
  g.ents = [{ id: 1, kind: 'building', type: 'tc', team: 0, x: 0, y: 0, hp: 100, built: true }];
  assert.ok(!G.CQ(g, 0, 'athenes'), 'pas de choix avant le bronze');
  g.age[0] = 2;
  eq(G.gV(g, 0.1).available, [0]);
  const avant = { ...g.res[0] };
  assert.ok(G.CQ(g, 0, 'sparte'));
  eq([avant.food - g.res[0].food, avant.gold - g.res[0].gold], [100, 75]);
  assert.ok(!G.CQ(g, 0, 'athenes'), 'choix irréversible');
  eq(G.gV(g, 25).completed, [0]);
  assert.strictEqual(g.doctrines[0].status, 'active');
  assert.strictEqual(g.doctrines[0].id, 'sparte');
});

test('doctrine Égyptiens : cycle des crues et bonus fermes (jr/BQ/Q4)', () => {
  const g = etat(['egyptiens']);
  const phase = (t) => { g.time = t; return G.jr(g).phase; };
  eq([0, 149, 150, 209, 210, 239, 240].map(phase),
    ['basses', 'basses', 'crue', 'crue', 'decrue', 'decrue', 'basses']);
  g.time = 160; // crue
  assert.strictEqual(G.BQ(g, 0, { irrigated: true }), 1.6);
  assert.strictEqual(G.BQ(g, 0, { irrigated: false }), 1.25);
  eq(G.Q4(g, 0), { wood: 30 }); // ressemis à moitié prix
  g.time = 0; // eaux basses
  assert.strictEqual(G.BQ(g, 0, { irrigated: true }), 1);
  eq(G.Q4(g, 0), { wood: 60 });
});

test('doctrine Carthaginois : comptoirs, distance et revenu (z6/$8)', () => {
  const g = etat(['carthaginois'], [1]);
  g.ents = [{ kind: 'building', type: 'tc', team: 0, x: 10, y: 10, hp: 100, built: true }];
  assert.ok(G.z6(g, 0, 21, 10), 'à 11 cases : refusé (message d’erreur)');
  assert.strictEqual(G.z6(g, 0, 23, 10), null, 'à 13 cases : accepté');
  const comptoir = (x) => ({ kind: 'building', type: 'comptoir', team: 0, x, y: 10, hp: 100, built: true });
  assert.ok(G.$8(g, comptoir(30)) > G.$8(g, comptoir(23)), 'revenu croissant avec la distance');
  assert.strictEqual(G.$8(g, { ...comptoir(30), built: false }), 0, 'chantier : aucun revenu');
});

test('doctrine Gaulois : bonus près des forêts denses (Tf)', () => {
  const g = etat(['gaulois']);
  g.ents = [{ kind: 'resource', type: 'tree', dense: true, amount: 100, x: 10.5, y: 10.5 }];
  const soldat = (x) => ({ kind: 'unit', type: 'swordsman', team: 0, x, y: 10.5, hp: 10 });
  assert.ok(G.Tf(g, soldat(14.5)), 'à 4 cases : dans la forêt');
  assert.ok(!G.Tf(g, soldat(15.5)), 'à 5 cases : hors forêt');
  assert.ok(!G.Tf(g, { ...soldat(12.5), type: 'galley' }), 'bateaux exclus');
});

test('doctrine Perses : relais, distance et bonus commerce (t6/IV)', () => {
  const g = etat(['perses'], [1]);
  g.ents = [{ kind: 'building', type: 'relais', team: 0, x: 10, y: 10, hp: 1, built: true }];
  assert.ok(G.t6(g, 0, 13, 10), 'à 3 cases : refusé (message d’erreur)');
  assert.strictEqual(G.t6(g, 0, 20, 10), null, 'à 10 cases : accepté');
  eq([0, 1, 2, 3, 5].map((n) => G.IV({ relayVisited: Array.from({ length: n }, (_, i) => i) })),
    [0, 0.1, 0.2, 0.3, 0.3]);
});

test('doctrine Romains : réseau routier et bonus de production (d0/jV)', () => {
  const g = etat(['romains', 'grecs', 'perses'], [2, 0, 0]);
  g.teams = [0, 0, -1];
  for (let x = 13; x <= 30; x++) g.roads.add(11 * 72 + x);
  g.roadNetDirty = true;
  g.ents = [
    { id: 1, kind: 'building', type: 'tc', team: 0, x: 10, y: 10, hp: 100, built: true },
    { id: 2, kind: 'building', type: 'barracks', team: 0, x: 31, y: 10, hp: 100, built: true },
  ];
  G.d0(g);
  assert.strictEqual(g.roadActive.size, 18);
  assert.ok(g.roadLinked.has(2), 'caserne reliée au centre-ville');
  assert.strictEqual(G.jV(g, g.ents[1], 'swordsman'), 1.2, 'production +20 % au bronze');
  assert.strictEqual(G.jV(g, g.ents[0], 'villager'), 1.1, 'réseau ≥ 15 cases : villageois +10 %');
});

/* ---------- Sauvegardes ---------- */

test('sauvegarde : aller-retour sérialisation (FF/KF)', () => {
  const g = G.W0('cote', 0, { players: 2, civ: 'grecs', seed: 3, dim: 84, teams: [0, 0] });
  g.time = 500;
  g.age = [2, 3];
  g.techs = [{ bronze: true }, { fer: true }];
  g.res[0] = { food: 123.4, wood: 10, gold: 0, stone: 7 };
  const s = G.FF(g);
  assert.strictEqual(s.v, 3);
  const g2 = G.KF(JSON.parse(JSON.stringify(s)));
  eq(g2.civs, g.civs);
  eq(g2.age, [2, 3]);
  eq(g2.techs, [{ bronze: true }, { fer: true }]);
  eq(g2.res[0], { food: 123.4, wood: 10, gold: 0, stone: 7 });
  assert.strictEqual(new Set(g2.ents.map((e) => e.id)).size, g2.ents.length);
  assert.ok(g2.nextId > Math.max(...g2.ents.map((e) => e.id)));
  eq(G.FF(g2).ents, s.ents, 're-sauvegarde identique (entités)');
});

test('sauvegarde : chargement d’une ancienne sauvegarde v2 (fixture)', () => {
  // Fixture synthétique au format v2 : pas de dim, pas de doctrines, pas de
  // routes — les branches de compatibilité de KF doivent reconstruire l’état.
  // Voir tests/README.md pour sa provenance exacte.
  const chemin = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'ancienne-sauvegarde-v2.json');
  const ancienne = JSON.parse(readFileSync(chemin, 'utf8'));
  assert.strictEqual(ancienne.v, 2);
  assert.ok(!('dim' in ancienne) && !('doctrines' in ancienne));
  const g = G.KF(ancienne);
  eq(g.civs, ['romains', 'grecs']);
  eq(g.age, [1, 0]);
  eq(g.res[0], { food: 432.1, wood: 210, gold: 55, stone: 80 });
  assert.strictEqual(g.time, 321.4);
  assert.strictEqual(g.ents.filter((e) => e.type === 'tc').length, 2);
  // Doctrines reconstruites par défaut, carte à la dimension de repli (72).
  assert.strictEqual(g.doctrines[0].id, 'routes');
  assert.strictEqual(g.doctrines[1].status, 'inactive'); // Grecs avant le bronze
  assert.strictEqual(G.vn, 72);
  assert.strictEqual(new Set(g.ents.map((e) => e.id)).size, g.ents.length);
  assert.ok(g.nextId > Math.max(...g.ents.map((e) => e.id)));
  // Et la partie rechargée peut être re-sauvegardée au format courant.
  assert.strictEqual(G.FF(g).v, 3);
});

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
