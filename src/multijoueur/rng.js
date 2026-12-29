// RNG à graine déterministe (mulberry32), sans dépendance.
// Choix de format : modules ES, utilisables tels quels dans le navigateur
// (<script type="module">) et sous Node. Voir README.md.
//
// Règle d'or du multijoueur déterministe : la simulation ne doit tirer son
// hasard que d'un Rng dédié, partagé à graine égale entre les joueurs.
// L'affichage (particules, tremblements d'écran...) utilise un fork séparé
// qui ne consomme jamais la séquence de simulation.

const INCREMENT = 0x6d2b79f5;

// Petit hachage de texte (FNV-1a 32 bits) pour dériver des graines nommées.
function hacherTexte(texte) {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export class Rng {
  // graine : entier 32 bits (signé ou non, il est normalisé en uint32).
  constructor(graine = 1) {
    if (!Number.isFinite(graine)) {
      throw new TypeError(`Rng : graine non numérique (${graine})`);
    }
    this.graineInitiale = Math.trunc(graine) >>> 0;
    this.etat = this.graineInitiale;
    this.tirages = 0; // compteur informatif, utile au débogage de désync
  }

  // Nombre flottant dans [0, 1). Cœur mulberry32 : uniquement des
  // opérations entières 32 bits (Math.imul, >>>), identiques sur tous
  // les moteurs JavaScript, contrairement à Math.sin et consorts.
  suivant() {
    this.etat = (this.etat + INCREMENT) >>> 0;
    let t = this.etat;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    this.tirages++;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Entier dans [0, maxExclu).
  entier(maxExclu) {
    if (!Number.isInteger(maxExclu) || maxExclu <= 0) {
      throw new RangeError(`Rng.entier : borne invalide (${maxExclu})`);
    }
    return Math.floor(this.suivant() * maxExclu);
  }

  // Entier dans [min, max] inclus.
  entierEntre(min, max) {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
      throw new RangeError(`Rng.entierEntre : bornes invalides (${min}, ${max})`);
    }
    return min + this.entier(max - min + 1);
  }

  // Élément au hasard d'un tableau non vide.
  choix(tableau) {
    if (!Array.isArray(tableau) || tableau.length === 0) {
      throw new RangeError("Rng.choix : tableau vide ou absent");
    }
    return tableau[this.entier(tableau.length)];
  }

  // Vrai avec la probabilité p (0..1).
  chance(p) {
    return this.suivant() < p;
  }

  // Fork d'affichage : nouveau Rng indépendant, dérivé de la graine
  // initiale (pas de l'état courant). L'appeler ou consommer le fork
  // ne modifie ni l'état ni la séquence de ce Rng. Deux appels donnent
  // deux forks identiques : c'est voulu, l'affichage reste reproductible.
  forkAffichage() {
    return new Rng((this.graineInitiale ^ 0x9e3779b9) >>> 0);
  }

  // Fork nommé générique, même garantie d'indépendance.
  // Ex. : rng.deriver("meteo"), rng.deriver("affichage").
  deriver(nom) {
    return new Rng((this.graineInitiale ^ hacherTexte(String(nom))) >>> 0);
  }

  // État sérialisable en JSON : graine + position exacte dans la séquence.
  serialiser() {
    return {
      graineInitiale: this.graineInitiale,
      etat: this.etat,
      tirages: this.tirages,
    };
  }

  static deserialiser(donnees) {
    if (!donnees || typeof donnees !== "object") {
      throw new TypeError("Rng.deserialiser : données absentes");
    }
    const rng = new Rng(donnees.graineInitiale ?? 1);
    rng.etat = Math.trunc(donnees.etat ?? rng.graineInitiale) >>> 0;
    rng.tirages = Number.isInteger(donnees.tirages) ? donnees.tirages : 0;
    return rng;
  }
}

export function creerRng(graine) {
  return new Rng(graine);
}

// Rng d'affichage autonome, à partir de la même graine de partie.
export function creerRngAffichage(graine) {
  return new Rng(graine).forkAffichage();
}
