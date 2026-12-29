// Simulation à pas fixe, découplée de l'affichage.
//
// Principe : le rendu tourne à la cadence de l'écran (requestAnimationFrame),
// la simulation avance par ticks de durée fixe via un accumulateur.
// Même graine + mêmes ordres = même état, quel que soit le framerate.
// Anti-spirale : si l'image prend trop de retard (onglet en arrière-plan,
// gros lag), on plafonne le nombre de pas par image et on abandonne le
// temps excédentaire au lieu d'essayer de le rattraper indéfiniment.
//
// Le moteur de jeu est injecté : pas(etat, ordresDuTick, rng, tick).
// Il peut muter etat sur place, ou retourner un nouvel état.
// L'état doit rester sérialisable en JSON (pas de Map, de fonction,
// d'instance de classe) : c'est la condition des empreintes, des
// sauvegardes et du rejeu.

import { Rng } from "./rng.js";
import { FileOrdres, clonerValeurJson } from "./ordres.js";

// --- Sérialisation canonique + empreinte -------------------------------
// JSON dont les clés d'objet sont triées récursivement : deux états
// égaux produisent la même chaîne, quel que soit l'ordre d'insertion
// des clés. Les tableaux gardent leur ordre (il fait partie de l'état).
export function serialiserCanonique(valeur) {
  if (valeur === null) return "null";
  const t = typeof valeur;
  if (t === "number") {
    if (!Number.isFinite(valeur)) throw new TypeError(`état : nombre non fini (${valeur})`);
    return JSON.stringify(valeur === 0 ? 0 : valeur);
  }
  if (t === "string" || t === "boolean") return JSON.stringify(valeur);
  if (Array.isArray(valeur)) {
    return "[" + valeur.map(serialiserCanonique).join(",") + "]";
  }
  if (t === "object") {
    const proto = Object.getPrototypeOf(valeur);
    if (proto !== Object.prototype && proto !== null) {
      throw new TypeError("état : seul un objet JSON simple est accepté");
    }
    const cles = Object.keys(valeur).sort();
    return (
      "{" +
      cles.map((c) => JSON.stringify(c) + ":" + serialiserCanonique(valeur[c])).join(",") +
      "}"
    );
  }
  throw new TypeError(`état : type non sérialisable (${t})`);
}

// Empreinte FNV-1a 64 bits (BigInt) de la sérialisation canonique,
// en hexadécimal sur 16 caractères. Somme de contrôle de désync,
// pas un hachage cryptographique.
export function empreinteEtat(valeur) {
  const octets = new TextEncoder().encode(serialiserCanonique(valeur));
  let h = 0xcbf29ce484222325n;
  const premier = 0x100000001b3n;
  const masque = 0xffffffffffffffffn;
  for (const octet of octets) {
    h ^= BigInt(octet);
    h = (h * premier) & masque;
  }
  return h.toString(16).padStart(16, "0");
}

// Empreinte de référence d'une simulation : tick + état + position du
// RNG de simulation. Volontairement hors empreinte : l'accumulateur,
// l'alpha d'interpolation et le RNG d'affichage (ils dépendent de
// l'écran local, pas de la partie).
export function empreinteSimulation(tick, etat, etatRng) {
  return empreinteEtat({ tick, etat, rng: etatRng });
}

// --- Simulation ---------------------------------------------------------

export class Simulation {
  // options :
  //   pas            (requis) fonction moteur, voir en-tête
  //   etatInitial    état de départ (JSON), cloné
  //   graine         graine du RNG de simulation
  //   tickParSeconde cadence logique (défaut 10, typique RTS)
  //   maxPasParImage plafond anti-spirale (défaut 5)
  //   delaiOrdres    ticks entre émission d'un ordre sans tick explicite
  //                  et son application (défaut 2 : marge réseau future)
  //   typesAutorises transmis à la file d'ordres
  constructor({
    pas,
    etatInitial = {},
    graine = 1,
    tickParSeconde = 10,
    maxPasParImage = 5,
    delaiOrdres = 2,
    typesAutorises = null,
  } = {}) {
    if (typeof pas !== "function") throw new TypeError("Simulation : fonction pas requise");
    if (!Number.isFinite(tickParSeconde) || tickParSeconde <= 0) {
      throw new RangeError(`Simulation : tickParSeconde invalide (${tickParSeconde})`);
    }
    if (!Number.isInteger(maxPasParImage) || maxPasParImage < 1) {
      throw new RangeError(`Simulation : maxPasParImage invalide (${maxPasParImage})`);
    }
    if (!Number.isInteger(delaiOrdres) || delaiOrdres < 0) {
      throw new RangeError(`Simulation : delaiOrdres invalide (${delaiOrdres})`);
    }
    this.pas = pas;
    this.etat = clonerValeurJson(etatInitial, "etatInitial");
    this.graine = Math.trunc(graine) >>> 0;
    this.rng = new Rng(this.graine); // simulation uniquement
    this.rngAffichage = this.rng.forkAffichage(); // rendu uniquement
    this.tick = 0;
    this.tickParSeconde = tickParSeconde;
    this.dureeTickMs = 1000 / tickParSeconde;
    this.maxPasParImage = maxPasParImage;
    this.delaiOrdres = delaiOrdres;
    this.file = new FileOrdres({ typesAutorises });
    this.accumulateurMs = 0;
    this.tempsAbandonneMs = 0; // compteur anti-spirale, informatif
  }

  // Programme un ordre. Sans tick explicite, il s'applique à
  // tick + delaiOrdres : l'émetteur (humain ou IA) ne voit jamais
  // son ordre agir "tout de suite", ce qui prépare le lockstep réseau.
  programmerOrdre(brut) {
    const ordre = { ...brut };
    if (ordre.tick === undefined) ordre.tick = this.tick + this.delaiOrdres;
    return this.file.ajouter(ordre, this.tick);
  }

  // Un pas logique : consomme les ordres du tick courant, appelle le
  // moteur, puis avance le tick. Les ordres du tick T agissent donc
  // pendant la transition T -> T+1.
  executerTick() {
    const ordres = this.file.prendrePourTick(this.tick);
    const resultat = this.pas(this.etat, ordres, this.rng, this.tick);
    if (resultat !== undefined) this.etat = resultat;
    this.tick++;
    return ordres;
  }

  // Avance d'un nombre exact de ticks, sans horloge. Pour les tests,
  // le rejeu et un éventuel mode "rattrapage" contrôlé.
  avancerTicks(nombre) {
    if (!Number.isInteger(nombre) || nombre < 0) {
      throw new RangeError(`avancerTicks : nombre invalide (${nombre})`);
    }
    for (let i = 0; i < nombre; i++) this.executerTick();
    return this.tick;
  }

  // Point d'entrée du rendu : deltaMs écoulé depuis l'image précédente.
  // Retourne { pasExecutes, alpha, tick } ; alpha dans [0,1) sert à
  // interpoler l'affichage entre l'état précédent et l'état courant
  // (l'interpolation elle-même dépend du jeu, elle n'est pas fournie).
  avancer(deltaMs) {
    if (!Number.isFinite(deltaMs) || deltaMs < 0) {
      throw new RangeError(`avancer : deltaMs invalide (${deltaMs})`);
    }
    this.accumulateurMs += deltaMs;
    let pasExecutes = 0;
    while (this.accumulateurMs >= this.dureeTickMs && pasExecutes < this.maxPasParImage) {
      this.executerTick();
      this.accumulateurMs -= this.dureeTickMs;
      pasExecutes++;
    }
    if (this.accumulateurMs >= this.dureeTickMs) {
      // Anti-spirale : on jette le retard plutôt que d'enchaîner les pas.
      // En lockstep réseau, ce choix devra devenir une pause synchronisée
      // (voir README) ; en solo il évite le gel après un lag.
      this.tempsAbandonneMs += this.accumulateurMs;
      this.accumulateurMs = 0;
    }
    return {
      pasExecutes,
      alpha: this.accumulateurMs / this.dureeTickMs,
      tick: this.tick,
    };
  }

  empreinte() {
    return empreinteSimulation(this.tick, this.etat, this.rng.etat);
  }

  // Instantané complet sérialisable en JSON (sauvegarde / reprise).
  // La fonction pas n'est pas sérialisable : elle est réinjectée
  // à la désérialisation.
  serialiser() {
    return {
      version: 1,
      graine: this.graine,
      tick: this.tick,
      etat: clonerValeurJson(this.etat, "etat"),
      rng: this.rng.serialiser(),
      file: this.file.serialiser(),
      tickParSeconde: this.tickParSeconde,
      maxPasParImage: this.maxPasParImage,
      delaiOrdres: this.delaiOrdres,
      accumulateurMs: this.accumulateurMs,
    };
  }

  static deserialiser(donnees, { pas } = {}) {
    if (!donnees || typeof donnees !== "object") {
      throw new TypeError("Simulation.deserialiser : données absentes");
    }
    const sim = new Simulation({
      pas,
      etatInitial: donnees.etat ?? {},
      graine: donnees.graine ?? 1,
      tickParSeconde: donnees.tickParSeconde ?? 10,
      maxPasParImage: donnees.maxPasParImage ?? 5,
      delaiOrdres: donnees.delaiOrdres ?? 2,
    });
    sim.tick = donnees.tick ?? 0;
    sim.rng = Rng.deserialiser(donnees.rng);
    sim.rngAffichage = sim.rng.forkAffichage();
    sim.file = FileOrdres.deserialiser(donnees.file ?? {});
    sim.accumulateurMs = donnees.accumulateurMs ?? 0;
    return sim;
  }
}
