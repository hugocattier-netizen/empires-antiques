// Couche d'ordres : l'unique voie d'entrée dans la simulation.
//
// Un ordre est un objet JSON plat : { type, joueur, tick, params, seq? }
// - type   : chaîne libre ("deplacer", "attaquer", "recruter"...)
// - joueur : entier >= 0. Le joueur humain et l'IA passent par le même
//            chemin ; rien ne distingue un ordre IA d'un ordre humain.
// - tick   : tick de simulation auquel l'ordre s'applique (jamais le passé)
// - params : objet JSON sérialisable (ni fonction, ni NaN, ni cycle)
// - seq    : numéro de séquence émis par le joueur émetteur. En réseau,
//            il rend l'ordre d'application indépendant de l'ordre
//            d'arrivée des paquets. S'il est absent, la file en attribue
//            un localement (cas solo / IA locale).
//
// Tri canonique d'application : (tick, joueur, seq). Deux machines qui
// ont reçu les mêmes ordres les appliquent donc dans le même ordre.

function estObjetSimple(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

// Vérifie qu'une valeur est fidèlement sérialisable en JSON, et la clone.
// Rejette : fonctions, undefined, symboles, BigInt, NaN, Infinity, cycles,
// instances de classe (Date, Map...) dont JSON perdrait le sens.
export function clonerValeurJson(valeur, chemin = "params", vus = new Set()) {
  if (valeur === null) return null;
  const t = typeof valeur;
  if (t === "string" || t === "boolean") return valeur;
  if (t === "number") {
    if (!Number.isFinite(valeur)) {
      throw new TypeError(`${chemin} : nombre non fini interdit (${valeur})`);
    }
    return valeur === 0 ? 0 : valeur; // normalise -0
  }
  if (Array.isArray(valeur) || estObjetSimple(valeur)) {
    if (vus.has(valeur)) throw new TypeError(`${chemin} : référence circulaire interdite`);
    const proto = Object.getPrototypeOf(valeur);
    if (!Array.isArray(valeur) && proto !== Object.prototype && proto !== null) {
      throw new TypeError(`${chemin} : seul un objet JSON simple est accepté`);
    }
    vus.add(valeur);
    let copie;
    if (Array.isArray(valeur)) {
      copie = valeur.map((v, i) => clonerValeurJson(v, `${chemin}[${i}]`, vus));
    } else {
      copie = {};
      for (const cle of Object.keys(valeur)) {
        copie[cle] = clonerValeurJson(valeur[cle], `${chemin}.${cle}`, vus);
      }
    }
    vus.delete(valeur);
    return copie;
  }
  throw new TypeError(`${chemin} : type non sérialisable (${t})`);
}

// Valide et normalise un ordre brut. Retourne une copie propre, ou lève.
export function validerOrdre(brut, { typesAutorises = null } = {}) {
  if (!estObjetSimple(brut)) throw new TypeError("ordre : objet attendu");
  const { type, joueur, tick } = brut;
  if (typeof type !== "string" || type.length === 0) {
    throw new TypeError(`ordre.type : chaîne non vide attendue (${type})`);
  }
  if (typesAutorises && !typesAutorises.includes(type)) {
    throw new TypeError(`ordre.type : type inconnu "${type}"`);
  }
  if (!Number.isInteger(joueur) || joueur < 0) {
    throw new TypeError(`ordre.joueur : entier >= 0 attendu (${joueur})`);
  }
  if (!Number.isInteger(tick) || tick < 0) {
    throw new TypeError(`ordre.tick : entier >= 0 attendu (${tick})`);
  }
  const params = brut.params === undefined ? {} : brut.params;
  if (!estObjetSimple(params)) throw new TypeError("ordre.params : objet attendu");
  const ordre = { type, joueur, tick, params: clonerValeurJson(params) };
  if (brut.seq !== undefined) {
    if (!Number.isInteger(brut.seq) || brut.seq < 0) {
      throw new TypeError(`ordre.seq : entier >= 0 attendu (${brut.seq})`);
    }
    ordre.seq = brut.seq;
  }
  return ordre;
}

export function creerOrdre(type, joueur, tick, params = {}, seq = undefined) {
  const brut = { type, joueur, tick, params };
  if (seq !== undefined) brut.seq = seq;
  return validerOrdre(brut);
}

// Comparateur canonique : tick, puis joueur, puis seq.
export function comparerOrdres(a, b) {
  return a.tick - b.tick || a.joueur - b.joueur || (a.seq ?? 0) - (b.seq ?? 0);
}

export class FileOrdres {
  // options : { typesAutorises?: string[] } pour restreindre les types.
  constructor({ typesAutorises = null } = {}) {
    this.typesAutorises = typesAutorises;
    this.enAttente = []; // ordres futurs pas encore appliqués
    this.journal = []; // tous les ordres acceptés, dans l'ordre d'acceptation
    this.prochainSeq = 0; // séquence locale quand l'émetteur n'en fournit pas
    this.clesVues = new Set(); // "joueur:tick:seq" anti-doublon (retransmissions)
  }

  // Ajoute un ordre. tickCourant : si fourni, un ordre visant un tick
  // déjà passé est rejeté (en lockstep, il arriverait trop tard).
  // Retourne l'ordre normalisé tel qu'enregistré.
  ajouter(brut, tickCourant = null) {
    const ordre = validerOrdre(brut, { typesAutorises: this.typesAutorises });
    if (tickCourant !== null && ordre.tick < tickCourant) {
      throw new RangeError(
        `ordre trop tard : tick ${ordre.tick} < tick courant ${tickCourant} (type "${ordre.type}", joueur ${ordre.joueur})`
      );
    }
    if (ordre.seq === undefined) ordre.seq = this.prochainSeq;
    // La séquence locale avance toujours au-delà de tout seq vu, pour ne
    // jamais réémettre un numéro déjà utilisé par un ordre reçu.
    this.prochainSeq = Math.max(this.prochainSeq, ordre.seq + 1);
    const cle = `${ordre.joueur}:${ordre.tick}:${ordre.seq}`;
    if (this.clesVues.has(cle)) {
      throw new Error(`ordre en double rejeté : ${cle} (type "${ordre.type}")`);
    }
    this.clesVues.add(cle);
    this.enAttente.push(ordre);
    this.journal.push(ordre);
    return ordre;
  }

  // Ordres du tick, triés canoniquement, sans les retirer.
  apercuPourTick(tick) {
    return this.enAttente.filter((o) => o.tick === tick).sort(comparerOrdres);
  }

  // Ordres du tick, triés canoniquement, et retirés de la file.
  // C'est ce que la simulation consomme à chaque pas.
  prendrePourTick(tick) {
    const pris = this.apercuPourTick(tick);
    if (pris.length > 0) {
      const aRetirer = new Set(pris);
      this.enAttente = this.enAttente.filter((o) => !aRetirer.has(o));
    }
    return pris;
  }

  get nombreEnAttente() {
    return this.enAttente.length;
  }

  // Journal trié canoniquement : la matière première d'un rejeu.
  journalTrie() {
    return [...this.journal].sort(comparerOrdres).map((o) => validerOrdre(o));
  }

  serialiser() {
    return {
      typesAutorises: this.typesAutorises,
      enAttente: this.enAttente.map((o) => validerOrdre(o)),
      journal: this.journal.map((o) => validerOrdre(o)),
      prochainSeq: this.prochainSeq,
    };
  }

  static deserialiser(donnees) {
    if (!donnees || typeof donnees !== "object") {
      throw new TypeError("FileOrdres.deserialiser : données absentes");
    }
    const file = new FileOrdres({ typesAutorises: donnees.typesAutorises ?? null });
    file.enAttente = (donnees.enAttente ?? []).map((o) =>
      validerOrdre(o, { typesAutorises: file.typesAutorises })
    );
    file.journal = (donnees.journal ?? []).map((o) =>
      validerOrdre(o, { typesAutorises: file.typesAutorises })
    );
    file.prochainSeq = Number.isInteger(donnees.prochainSeq) ? donnees.prochainSeq : 0;
    file.clesVues = new Set(file.journal.map((o) => `${o.joueur}:${o.tick}:${o.seq}`));
    return file;
  }
}
