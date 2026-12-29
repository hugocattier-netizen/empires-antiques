// Tests du socle multijoueur. Zéro dépendance : node:test + node:assert.
// Lancer depuis ~/workspace/rts/prepa-multijoueur :  node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";

import { Rng, creerRngAffichage } from "../src/multijoueur/rng.js";
import { FileOrdres, creerOrdre, validerOrdre } from "../src/multijoueur/ordres.js";
import { Simulation, empreinteEtat, serialiserCanonique } from "../src/multijoueur/simulation.js";
import {
  enregistrerDepuisSimulation,
  rejouer,
  verifierRejeu,
  exporterRejeuJson,
  importerRejeuJson,
} from "../src/multijoueur/rejeu.js";

// --- Mini-moteur de démonstration --------------------------------------
// Volontairement petit, mais il exerce les vrais pièges : hasard de
// simulation (dégâts, recrutement, bonus d'économie), ordres des deux
// joueurs, état qui évolue à chaque tick.
const moteur = {
  creerEtatInitial(config = {}) {
    const nombreJoueurs = config.joueurs ?? 2;
    return {
      joueurs: Array.from({ length: nombreJoueurs }, (_, j) => ({
        or: 100,
        unites: [
          { x: j * 10, y: 0, pv: 20 },
          { x: j * 10 + 1, y: 2, pv: 20 },
        ],
      })),
    };
  },
  pas(etat, ordres, rng) {
    for (const ordre of ordres) {
      const joueur = etat.joueurs[ordre.joueur];
      const p = ordre.params;
      if (ordre.type === "deplacer") {
        const unite = joueur.unites[p.unite];
        unite.x += p.dx;
        unite.y += p.dy;
      } else if (ordre.type === "recruter") {
        if (joueur.or >= 50) {
          joueur.or -= 50;
          joueur.unites.push({ x: rng.entier(10), y: rng.entier(10), pv: 10 + rng.entier(5) });
        }
      } else if (ordre.type === "attaquer") {
        const cible = etat.joueurs[p.cibleJoueur].unites[p.cibleUnite];
        cible.pv -= 1 + rng.entier(4);
      }
    }
    for (const joueur of etat.joueurs) {
      joueur.or += 2;
      if (rng.chance(0.05)) joueur.or += 5;
    }
  },
};

const GRAINE = 123456789;
const CONFIG = { joueurs: 2 };

// Scénario d'ordres identique pour toutes les exécutions.
// Joueur 0 = humain, joueur 1 = IA : même fonction, même file.
function programmerScenario(sim) {
  const ordres = [
    creerOrdre("deplacer", 0, 0, { unite: 0, dx: 0.5, dy: 1 }),
    creerOrdre("deplacer", 1, 0, { unite: 0, dx: -0.5, dy: 1 }),
    creerOrdre("recruter", 0, 5, {}),
    creerOrdre("recruter", 1, 7, {}),
    creerOrdre("attaquer", 0, 10, { cibleJoueur: 1, cibleUnite: 0 }),
    creerOrdre("attaquer", 1, 10, { cibleJoueur: 0, cibleUnite: 1 }),
    creerOrdre("deplacer", 0, 15, { unite: 1, dx: 2, dy: -1 }),
    creerOrdre("recruter", 1, 20, {}),
    creerOrdre("attaquer", 1, 25, { cibleJoueur: 0, cibleUnite: 0 }),
    creerOrdre("deplacer", 1, 30, { unite: 1, dx: -2, dy: 0.25 }),
  ];
  for (const ordre of ordres) sim.programmerOrdre(ordre);
}

function creerSim(graine = GRAINE) {
  const sim = new Simulation({
    pas: moteur.pas,
    etatInitial: moteur.creerEtatInitial(CONFIG),
    graine,
    tickParSeconde: 10,
  });
  programmerScenario(sim);
  return sim;
}

// --- RNG ----------------------------------------------------------------

test("RNG : même graine = même séquence, état sérialisable en cours de route", () => {
  const a = new Rng(42);
  const b = new Rng(42);
  const seqA = Array.from({ length: 100 }, () => a.suivant());
  const seqB = Array.from({ length: 100 }, () => b.suivant());
  assert.deepEqual(seqA, seqB);
  assert.ok(seqA.every((v) => v >= 0 && v < 1));

  const restaure = Rng.deserialiser(JSON.parse(JSON.stringify(a.serialiser())));
  assert.equal(restaure.suivant(), a.suivant());
  assert.equal(restaure.etat, a.etat);

  const autre = new Rng(43);
  assert.notDeepEqual(
    Array.from({ length: 10 }, () => autre.suivant()),
    seqA.slice(0, 10)
  );
});

test("RNG : fork d'affichage indépendant de la séquence de simulation", () => {
  const sim = new Rng(7);
  const affichage = sim.forkAffichage();
  const reference = new Rng(7);
  const attendu = Array.from({ length: 50 }, () => reference.suivant());
  // On consomme massivement l'affichage entre les tirages de simulation.
  const obtenu = [];
  for (let i = 0; i < 50; i++) {
    for (let k = 0; k < 20; k++) affichage.suivant();
    obtenu.push(sim.suivant());
  }
  assert.deepEqual(obtenu, attendu);
  // Même graine de partie -> même RNG d'affichage, distinct de la simulation.
  assert.equal(creerRngAffichage(7).suivant(), new Rng(7).forkAffichage().suivant());
  assert.notEqual(creerRngAffichage(7).suivant(), new Rng(7).suivant());
});

// --- Ordres -------------------------------------------------------------

test("ordres : validation, doublons, passé, params non sérialisables rejetés", () => {
  const file = new FileOrdres({ typesAutorises: ["deplacer"] });
  file.ajouter(creerOrdre("deplacer", 0, 3, { unite: 0 }, 0), 0);
  assert.throws(
    () => file.ajouter(creerOrdre("deplacer", 0, 3, { unite: 1 }, 0), 0),
    /en double/
  );
  assert.throws(() => file.ajouter(creerOrdre("deplacer", 0, 1, {}), 2), /trop tard/);
  assert.throws(() => file.ajouter(creerOrdre("attaquer", 0, 3, {}), 0), /type inconnu/);
  assert.throws(() => validerOrdre({ type: "deplacer", joueur: -1, tick: 0 }), /joueur/);
  assert.throws(
    () => validerOrdre({ type: "deplacer", joueur: 0, tick: 0, params: { x: NaN } }),
    /non fini/
  );
  assert.throws(
    () => validerOrdre({ type: "deplacer", joueur: 0, tick: 0, params: { f: () => 1 } }),
    /non sérialisable/
  );
  const circulaire = {};
  circulaire.soi = circulaire;
  assert.throws(
    () => validerOrdre({ type: "deplacer", joueur: 0, tick: 0, params: circulaire }),
    /circulaire/
  );
});

test("ordres : tri canonique indépendant de l'ordre d'arrivée", () => {
  const file = new FileOrdres();
  // Arrivée dans le désordre, comme des paquets réseau.
  file.ajouter(creerOrdre("deplacer", 1, 5, { unite: 0 }, 0));
  file.ajouter(creerOrdre("deplacer", 0, 5, { unite: 1 }, 1));
  file.ajouter(creerOrdre("deplacer", 0, 5, { unite: 0 }, 0));
  const pris = file.prendrePourTick(5);
  assert.deepEqual(
    pris.map((o) => [o.joueur, o.seq]),
    [
      [0, 0],
      [0, 1],
      [1, 0],
    ]
  );
  assert.equal(file.nombreEnAttente, 0);
  assert.equal(file.journal.length, 3);
});

test("ordres IA et joueur : même chemin, même délai, effets des deux côtés", () => {
  const sim = new Simulation({
    pas: moteur.pas,
    etatInitial: moteur.creerEtatInitial(CONFIG),
    graine: GRAINE,
    delaiOrdres: 2,
  });
  const humain = sim.programmerOrdre({ type: "deplacer", joueur: 0, params: { unite: 0, dx: 3, dy: 0 } });
  const ia = sim.programmerOrdre({ type: "deplacer", joueur: 1, params: { unite: 0, dx: -3, dy: 0 } });
  assert.equal(humain.tick, 2);
  assert.equal(ia.tick, 2);
  assert.equal(sim.file.journal.length, 2);
  sim.avancerTicks(3);
  assert.equal(sim.etat.joueurs[0].unites[0].x, 3);
  assert.equal(sim.etat.joueurs[1].unites[0].x, 7);
});

// --- Simulation ---------------------------------------------------------

test("déterminisme : même graine + mêmes ordres, empreintes identiques à intervalles et en fin", () => {
  const a = creerSim();
  const b = creerSim();
  const c = creerSim();
  const empreintesA = [a.empreinte()];
  assert.equal(b.empreinte(), empreintesA[0]);
  assert.equal(c.empreinte(), empreintesA[0]);

  for (let palier = 0; palier < 4; palier++) {
    a.avancerTicks(10); // avance directe par ticks
    for (let i = 0; i < 10; i++) b.avancer(100); // images de 100 ms
    for (let i = 0; i < 10; i++) {
      c.avancer(37); // images irrégulières, même total
      c.avancer(63);
    }
    assert.equal(a.tick, b.tick);
    assert.equal(a.tick, c.tick);
    empreintesA.push(a.empreinte());
    assert.equal(b.empreinte(), a.empreinte(), `palier ${palier} (images 100 ms)`);
    assert.equal(c.empreinte(), a.empreinte(), `palier ${palier} (images irrégulières)`);
    assert.deepEqual(b.etat, a.etat);
  }
  // L'état évolue bien : les empreintes des paliers sont toutes distinctes.
  assert.equal(new Set(empreintesA).size, empreintesA.length);
  assert.match(a.empreinte(), /^[0-9a-f]{16}$/);
});

test("RNG d'affichage consommé pendant la partie : simulation inchangée", () => {
  const reference = creerSim();
  const avecAffichage = creerSim();
  for (let palier = 0; palier < 4; palier++) {
    reference.avancerTicks(10);
    for (let i = 0; i < 1000; i++) avecAffichage.rngAffichage.suivant();
    const fork = avecAffichage.rng.forkAffichage();
    for (let i = 0; i < 100; i++) fork.entier(1000);
    avecAffichage.avancerTicks(10);
    assert.equal(avecAffichage.empreinte(), reference.empreinte());
  }
});

test("graine différente ou ordre différent : empreinte différente", () => {
  const reference = creerSim();
  reference.avancerTicks(40);
  const autreGraine = creerSim(GRAINE + 1);
  autreGraine.avancerTicks(40);
  assert.notEqual(autreGraine.empreinte(), reference.empreinte());
});

test("pas fixe : accumulateur, alpha, anti-spirale", () => {
  const sim = new Simulation({
    pas: moteur.pas,
    etatInitial: moteur.creerEtatInitial(CONFIG),
    graine: 1,
    tickParSeconde: 10, // tick = 100 ms
    maxPasParImage: 5,
  });
  let r = sim.avancer(150);
  assert.equal(r.pasExecutes, 1);
  assert.ok(Math.abs(r.alpha - 0.5) < 1e-9);
  r = sim.avancer(10000); // gros lag : plafond, pas de rattrapage infini
  assert.equal(r.pasExecutes, 5);
  assert.equal(sim.tick, 6);
  assert.ok(sim.tempsAbandonneMs > 9000);
  assert.equal(r.alpha, 0);
  r = sim.avancer(100); // repart proprement après l'abandon
  assert.equal(r.pasExecutes, 1);
  assert.throws(() => sim.avancer(-1), /deltaMs/);
});

test("empreinte : insensible à l'ordre des clés, sensible aux valeurs", () => {
  assert.equal(
    serialiserCanonique({ b: 1, a: { d: [1, 2], c: "x" } }),
    serialiserCanonique({ a: { c: "x", d: [1, 2] }, b: 1 })
  );
  assert.equal(empreinteEtat({ a: 1, b: 2 }), empreinteEtat({ b: 2, a: 1 }));
  assert.notEqual(empreinteEtat({ a: 1 }), empreinteEtat({ a: 2 }));
  assert.notEqual(empreinteEtat({ a: [1, 2] }), empreinteEtat({ a: [2, 1] }));
  assert.equal(empreinteEtat({ a: -0 }), empreinteEtat({ a: 0 }));
  assert.throws(() => empreinteEtat({ a: Infinity }), /non fini/);
});

// --- Sérialisation ------------------------------------------------------

test("sérialisation aller-retour : reprise à mi-partie, même empreinte finale", () => {
  const reference = creerSim();
  reference.avancerTicks(20);

  const texte = JSON.stringify(reference.serialiser());
  const reprise = Simulation.deserialiser(JSON.parse(texte), { pas: moteur.pas });
  assert.equal(reprise.tick, 20);
  assert.equal(reprise.empreinte(), reference.empreinte());
  assert.equal(reprise.file.journal.length, reference.file.journal.length);
  assert.equal(reprise.file.nombreEnAttente, reference.file.nombreEnAttente);

  reference.avancerTicks(20);
  reprise.avancerTicks(20);
  assert.equal(reprise.empreinte(), reference.empreinte());
  assert.deepEqual(reprise.etat, reference.etat);
});

// --- Rejeu --------------------------------------------------------------

test("rejeu : même empreinte finale que la partie d'origine", () => {
  const sim = creerSim();
  sim.avancerTicks(40);
  const enregistrement = enregistrerDepuisSimulation(sim, CONFIG);
  assert.equal(enregistrement.tickFinal, 40);
  assert.equal(enregistrement.ordres.length, 10);

  const resultat = rejouer(enregistrement, moteur);
  assert.equal(resultat.conforme, true);
  assert.equal(resultat.empreinte, sim.empreinte());
  assert.equal(resultat.ordresAppliques, 10);
  assert.deepEqual(resultat.etat, sim.etat);
  assert.equal(verifierRejeu(enregistrement, moteur), true);

  // Aller-retour JSON de l'enregistrement.
  const relu = importerRejeuJson(exporterRejeuJson(enregistrement));
  assert.equal(rejouer(relu, moteur).conforme, true);
});

test("rejeu : enregistrement altéré détecté par l'empreinte", () => {
  const sim = creerSim();
  sim.avancerTicks(40);
  const enregistrement = enregistrerDepuisSimulation(sim, CONFIG);

  const ordreAltere = structuredClone(enregistrement);
  ordreAltere.ordres[0].params.dx = 99;
  assert.equal(rejouer(ordreAltere, moteur).conforme, false);
  assert.equal(verifierRejeu(ordreAltere, moteur), false);

  const graineAltere = structuredClone(enregistrement);
  graineAltere.graine += 1;
  assert.equal(rejouer(graineAltere, moteur).conforme, false);

  const sansReference = structuredClone(enregistrement);
  sansReference.empreinteFinale = null;
  assert.equal(rejouer(sansReference, moteur).conforme, null);
  assert.throws(() => verifierRejeu(sansReference, moteur), /sans empreinteFinale/);
});

test("rejeu : moteur-fonction avec config.etatInitial accepté", () => {
  const sim = creerSim();
  sim.avancerTicks(40);
  const enregistrement = enregistrerDepuisSimulation(sim, {
    etatInitial: moteur.creerEtatInitial(CONFIG),
  });
  assert.equal(rejouer(enregistrement, moteur.pas).conforme, true);
});
