// Enregistrement et rejeu d'une partie.
//
// Un enregistrement tient en peu de chose : { version, graine, config,
// ordres, tickFinal, empreinteFinale }. Pas d'état par tick : on
// resimule depuis le départ. C'est aussi le format d'échange du futur
// lockstep : les joueurs ne s'enverront que des ordres, jamais l'état.
//
// Moteur injecté, forme canonique :
//   {
//     creerEtatInitial(config, graine) -> etat JSON,
//     pas(etat, ordresDuTick, rng, tick) -> etat? (ou mutation sur place)
//   }
// Forme courte acceptée : une simple fonction pas, si l'état initial
// est fourni dans config.etatInitial.

import { Rng } from "./rng.js";
import { FileOrdres, clonerValeurJson, validerOrdre, comparerOrdres } from "./ordres.js";
import { empreinteSimulation } from "./simulation.js";

export const VERSION_REJEU = 1;

// Construit un enregistrement validé et cloné.
// ordres : tableau d'ordres, ou une FileOrdres (son journal est utilisé).
// tickFinal : tick atteint en fin de partie (nombre de pas exécutés).
// empreinteFinale : empreinte de référence, pour vérification au rejeu.
export function creerEnregistrement({
  graine = 1,
  config = {},
  ordres = [],
  tickFinal = null,
  empreinteFinale = null,
} = {}) {
  const liste = ordres instanceof FileOrdres ? ordres.journalTrie() : ordres;
  if (!Array.isArray(liste)) throw new TypeError("enregistrement.ordres : tableau attendu");
  const ordresValides = liste.map((o) => validerOrdre(o)).sort(comparerOrdres);
  if (tickFinal !== null && (!Number.isInteger(tickFinal) || tickFinal < 0)) {
    throw new RangeError(`enregistrement.tickFinal : entier >= 0 attendu (${tickFinal})`);
  }
  if (empreinteFinale !== null && typeof empreinteFinale !== "string") {
    throw new TypeError("enregistrement.empreinteFinale : chaîne attendue");
  }
  return {
    version: VERSION_REJEU,
    graine: Math.trunc(graine) >>> 0,
    config: clonerValeurJson(config, "config"),
    ordres: ordresValides,
    tickFinal,
    empreinteFinale,
  };
}

// Enregistrement direct depuis une Simulation en cours ou terminée.
export function enregistrerDepuisSimulation(simulation, config = {}) {
  return creerEnregistrement({
    graine: simulation.graine,
    config,
    ordres: simulation.file,
    tickFinal: simulation.tick,
    empreinteFinale: simulation.empreinte(),
  });
}

function normaliserMoteur(moteur, config) {
  if (typeof moteur === "function") {
    if (!config || config.etatInitial === undefined) {
      throw new TypeError(
        "rejouer : moteur-fonction exige config.etatInitial, sinon fournir { creerEtatInitial, pas }"
      );
    }
    return {
      creerEtatInitial: (cfg) => clonerValeurJson(cfg.etatInitial, "config.etatInitial"),
      pas: moteur,
    };
  }
  if (
    moteur &&
    typeof moteur.creerEtatInitial === "function" &&
    typeof moteur.pas === "function"
  ) {
    return moteur;
  }
  throw new TypeError("rejouer : moteur attendu { creerEtatInitial, pas } ou fonction pas");
}

// Resimule l'enregistrement avec le moteur injecté, sans horloge ni
// affichage. Retourne { etat, tick, empreinte, empreinteAttendue,
// conforme, ordresAppliques } ; conforme vaut null si l'enregistrement
// ne porte pas d'empreinte de référence.
export function rejouer(enregistrementBrut, moteurInjecte) {
  const enregistrement = creerEnregistrement(enregistrementBrut ?? {});
  if (
    enregistrementBrut &&
    enregistrementBrut.version !== undefined &&
    enregistrementBrut.version !== VERSION_REJEU
  ) {
    throw new Error(`rejouer : version d'enregistrement non gérée (${enregistrementBrut.version})`);
  }
  const moteur = normaliserMoteur(moteurInjecte, enregistrement.config);

  // Tick final : celui enregistré, sinon juste après le dernier ordre.
  const dernierTickOrdre = enregistrement.ordres.reduce((m, o) => Math.max(m, o.tick), -1);
  const tickFinal = enregistrement.tickFinal ?? dernierTickOrdre + 1;
  const ordreTardif = enregistrement.ordres.find((o) => o.tick >= tickFinal);
  if (ordreTardif && enregistrement.tickFinal !== null) {
    throw new RangeError(
      `rejouer : ordre au tick ${ordreTardif.tick} au-delà du tick final ${tickFinal}`
    );
  }

  const file = new FileOrdres();
  for (const ordre of enregistrement.ordres) file.ajouter(ordre);

  const rng = new Rng(enregistrement.graine);
  let etat = moteur.creerEtatInitial(
    clonerValeurJson(enregistrement.config, "config"),
    enregistrement.graine
  );
  let ordresAppliques = 0;
  for (let tick = 0; tick < tickFinal; tick++) {
    const ordres = file.prendrePourTick(tick);
    ordresAppliques += ordres.length;
    const resultat = moteur.pas(etat, ordres, rng, tick);
    if (resultat !== undefined) etat = resultat;
  }

  const empreinte = empreinteSimulation(tickFinal, etat, rng.etat);
  return {
    etat,
    tick: tickFinal,
    empreinte,
    empreinteAttendue: enregistrement.empreinteFinale,
    conforme:
      enregistrement.empreinteFinale === null
        ? null
        : empreinte === enregistrement.empreinteFinale,
    ordresAppliques,
  };
}

// Rejeu + verdict booléen. Lève si l'enregistrement n'a pas
// d'empreinte de référence (rien à vérifier).
export function verifierRejeu(enregistrement, moteurInjecte) {
  const resultat = rejouer(enregistrement, moteurInjecte);
  if (resultat.conforme === null) {
    throw new Error("verifierRejeu : enregistrement sans empreinteFinale");
  }
  return resultat.conforme;
}

export function exporterRejeuJson(enregistrement) {
  return JSON.stringify(creerEnregistrement(enregistrement));
}

export function importerRejeuJson(texte) {
  let donnees;
  try {
    donnees = JSON.parse(texte);
  } catch {
    throw new TypeError("importerRejeuJson : JSON invalide");
  }
  if (donnees.version !== undefined && donnees.version !== VERSION_REJEU) {
    throw new Error(`importerRejeuJson : version non gérée (${donnees.version})`);
  }
  return creerEnregistrement(donnees);
}
