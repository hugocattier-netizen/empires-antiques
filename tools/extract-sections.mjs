// Extraction des sections pures du jeu depuis le bundle minifié de index.html.
//
// Pourquoi : le dépôt ne contient que index.html (bundle minifié, ~700 Ko).
// Plutôt que de committer une version « pretty » de 1,2 Mo ou d'ajouter une
// dépendance de formatage, on découpe le bundle par ancres textuelles uniques
// (noms minifiés stables dans le bundle actuel : vn, K4, W0, FF, KF…) et on
// évalue les sections réelles dans un contexte vm isolé. Aucune
// réimplémentation : les tests exercent le code publié, tel quel.
//
// Fragilité assumée : si le bundle est régénéré avec d'autres noms minifiés,
// une ancre disparaîtra ou deviendra ambiguë et l'extraction échouera
// bruyamment (erreur explicite ci-dessous) plutôt que de tester autre chose.
// Il faudra alors mettre à jour les ancres — voir tests/README.md.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// [ancre de début, ancre de fin exclue] — chaque ancre doit apparaître
// exactement une fois dans index.html, et dans cet ordre.
const SECTIONS = [
  // Constantes : cartes, civilisations (Sr), doctrines (Mn, hf)…
  ['var vn=72,', 'function K4(n,l)'],
  // Doctrines des 6 civilisations (K4, Er, jr, BQ, CQ, gV, z6, Tf, t6,
  // routes romaines d0/pr/jV…)
  ['function K4(n,l)', 'var $2=['],
  // Ressources de départ, âges (Gl, x6, gv), unités (Xl), bâtiments (Hn)…
  ['var $2=[', 'function nF(n)'],
  // Techs (vr), conditions d'âge (tv/rF), commerce (hQ)…
  ['function nF(n)', 'var Z9='],
  // Diplomatie (Wl/Ol), génération de partie (W0, _addUnit/_addBuilding)
  ['var Z9=', 'function wl(n,l,v)'],
  // Coûts et population (wl/Tl, Nl/I0/_0, mQ : PV des bâtiments par âge)
  ['function wl(n,l,v)', 'function uF(n,l)'],
  // Capacité de transport (dQ) et positions autour d'une ressource (eQ)
  ['var J8={', 'function eQ(n,l,v)'],
  // Militaire ? (yl)
  ['function yl(n)', 'function bQ(n,l,v)'],
  // Sérialisation / désérialisation des sauvegardes (FF/KF)
  ['var $9=Object.keys(Xl)', 'class K2{'],
];

function anchorIndex(src, anchor) {
  const first = src.indexOf(anchor);
  if (first === -1) {
    throw new Error(
      `Ancre introuvable dans index.html : ${JSON.stringify(anchor)}. ` +
        'Le bundle a probablement été régénéré avec d’autres noms minifiés : ' +
        'mettre à jour les ancres dans tools/extract-sections.mjs (voir tests/README.md).',
    );
  }
  if (src.indexOf(anchor, first + 1) !== -1) {
    throw new Error(
      `Ancre ambiguë (plusieurs occurrences) dans index.html : ${JSON.stringify(anchor)}. ` +
        'Choisir une ancre plus longue dans tools/extract-sections.mjs.',
    );
  }
  return first;
}

// Charge le jeu publié et retourne le contexte vm contenant ses constantes
// et fonctions pures (Sr, Xl, Hn, vr, Gl, x6, K4, W0, tv, wl, Tl, FF, KF…).
export function loadGame(indexPath = join(ROOT, 'index.html')) {
  const src = readFileSync(indexPath, 'utf8');
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  // Vl = reset du pathfinding (UI), hors périmètre pur ; appelé par KF.
  sandbox.Vl = () => {};
  vm.createContext(sandbox);
  for (const [start, end] of SECTIONS) {
    const a = anchorIndex(src, start);
    const b = anchorIndex(src, end);
    if (b <= a) {
      throw new Error(`Ancres dans le désordre : ${JSON.stringify(start)} doit précéder ${JSON.stringify(end)}.`);
    }
    vm.runInContext(src.slice(a, b), sandbox, { filename: `index.html:${start}…${end}` });
  }
  return sandbox;
}
