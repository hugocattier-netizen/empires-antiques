# Préparation multijoueur — Empires Antiques

Socle déterministe autonome, conçu et testé **hors du dépôt du jeu** :
aucun fichier du bundle n'est touché, le solo est inchangé. Objectif :
préparer un futur 1v1 temps réel en lockstep (les joueurs s'échangent
des ordres, jamais l'état), sans aucun réseau pour l'instant.

## Choix de format : modules ES

Les quatre modules sont des modules ES standards (`import` / `export`),
sans dépendance :

- Navigateur : `<script type="module">` puis
  `import { Simulation } from "./src/multijoueur/simulation.js"`.
  Aucune étape de build n'est requise ; un bundler les absorbera aussi.
- Node : `package.json` déclare `"type": "module"`, ce qui permet aux
  tests d'importer les mêmes fichiers `.js`. Ce fichier ne sert qu'aux
  tests, le navigateur l'ignore.

L'alternative UMD a été écartée : elle complique le code pour un usage
(ancien navigateur sans modules) qui n'est pas celui du jeu.

## Modules

| Fichier | Rôle |
|---|---|
| `src/multijoueur/rng.js` | RNG à graine mulberry32, état sérialisable, `forkAffichage()` indépendant |
| `src/multijoueur/ordres.js` | Ordres `{type, joueur, tick, params, seq}`, validation, file par tick, journal |
| `src/multijoueur/simulation.js` | Pas fixe + accumulateur, anti-spirale, empreinte canonique, sérialisation |
| `src/multijoueur/rejeu.js` | Enregistrement `{graine, config, ordres}`, rejeu par moteur injecté, vérification d'empreinte |

## Contrat du moteur de jeu

Le socle ne connaît pas le jeu. Il attend une fonction injectée :

```js
pas(etat, ordresDuTick, rng, tick) // mute etat, ou retourne le nouvel état
```

et, pour le rejeu, un objet `{ creerEtatInitial(config, graine), pas }`
(ou la seule fonction `pas` si `config.etatInitial` est fourni).

Règles que le moteur doit respecter pour rester déterministe :

1. **Hasard** : uniquement le `rng` reçu en paramètre. Jamais
   `Math.random()` dans la simulation. L'affichage utilise
   `simulation.rngAffichage`, qui ne perturbe pas la séquence de jeu.
2. **Temps** : jamais `Date.now()` / `performance.now()` dans `pas`.
   Le temps logique est le `tick`.
3. **Entrées** : tout passe par des ordres. Humain et IA émettent des
   ordres par le même chemin (`simulation.programmerOrdre`) ; l'IA ne
   mute plus l'état directement. Un ordre sans tick explicite s'applique
   à `tick + delaiOrdres` (défaut 2), comme en lockstep réseau.
4. **État** : JSON simple uniquement (objets, tableaux, nombres finis,
   chaînes, booléens, `null`). Pas de `Map`, `Set`, `Date`, instance de
   classe ni fonction : l'empreinte et la sérialisation les rejettent.
5. **Ordre d'itération stable** : trier avec des critères de départage
   explicites (ex. identifiant d'unité) partout où un tri ou un choix de
   cible peut produire des ex æquo.

Sémantique des ticks : les ordres du tick T sont appliqués pendant la
transition T → T+1. L'empreinte couvre `{tick, etat, état du RNG}` ;
l'accumulateur d'affichage, l'alpha d'interpolation et le RNG
d'affichage en sont exclus.

## Tests

```sh
cd ~/workspace/rts/prepa-multijoueur
node --test "tests/*.test.mjs"   # ou : npm test
```

Zéro dépendance (`node:test` + `node:assert`). Le mini-moteur des tests
exerce hasard de simulation, ordres des deux joueurs et économie par
tick. Couverture : déterminisme à intervalles et en fin (avance par
ticks, images régulières, images irrégulières), rejeu conforme et
altération détectée, IA et humain même chemin, RNG d'affichage sans
effet, sérialisation aller-retour à mi-partie, validation des ordres,
anti-spirale, empreinte canonique.

## Limites d'intégration au bundle minifié

Ce socle est prêt, mais il ne peut pas être greffé tel quel sur le
bundle React minifié. Points durs, par ordre de difficulté :

1. **Pas d'accès à l'état ni aux points d'entrée.** Dans un bundle
   minifié, l'état du jeu vit dans des composants React, des refs et des
   fermetures renommées. Il n'existe ni fonction `pas` isolée à
   brancher, ni état JSON à empreinter. L'intégration exige le code
   source et un refactor : extraire la logique de jeu hors de React
   (état + `pas` purs), React ne gardant que l'affichage et la capture
   des intentions du joueur. C'est le chantier principal ; le socle
   ci-dessus est la cible de ce refactor, pas un patch.
2. **Chasse aux sources de non-déterminisme existantes.** Tout
   `Math.random()`, `Date.now()`, delta de `requestAnimationFrame`
   utilisé comme pas de jeu, et itération sur des structures à ordre
   d'insertion variable doit être remplacé ou cantonné à l'affichage.
   Invisible dans le minifié, faisable seulement sur les sources, et à
   vérifier par empreintes comparées sur une partie scriptée.
3. **Flottants entre navigateurs.** `+ - * /` IEEE 754 sont identiques
   partout, mais `Math.sin`, `Math.atan2`, `Math.pow` etc. ont une
   précision libre selon le moteur JS : deux navigateurs peuvent
   diverger d'un ulp, puis désynchroniser. À terme : éviter les
   transcendantes dans la simulation, ou passer en virgule fixe /
   entiers pour les positions et dégâts. Non tranché ici.
4. **L'IA doit devenir émettrice d'ordres.** Si elle mute l'état ou lit
   des informations hors état sérialisable, il faut la réécrire en
   fonction `(etat, rng) -> ordres`, cadencée par tick.
5. **Rendu et interpolation.** Le socle fournit `alpha` mais pas
   l'interpolation : il faudra conserver l'état précédent et
   interpoler positions/animations côté React, sans jamais écrire dans
   l'état de simulation depuis le rendu.
6. **Coût de l'empreinte.** Sérialiser canoniquement tout l'état coûte
   O(taille de l'état). À 10 ticks/s sur une grande carte, mieux vaut
   empreinter tous les N ticks (ex. 20) ou par sous-ensembles, et
   n'échanger les empreintes qu'à ces jalons pour détecter une désync.
7. **Anti-spirale ≠ comportement réseau.** En solo, abandonner le retard
   est correct. En lockstep 1v1, un joueur en retard doit mettre la
   partie en pause des deux côtés (on n'avance pas sans les ordres de
   l'autre) : la politique d'attente, le délai d'ordres adaptatif, la
   reconnexion et l'abandon restent à concevoir avec la couche réseau.
8. **Solo inchangé : vrai ici, à protéger là-bas.** Ce dossier ne touche
   rien. Mais le refactor du point 1 touchera les chemins solo :
   prévoir un drapeau d'activation et des tests de non-régression solo
   (partie scriptée, empreintes de référence) avant de basculer.
9. **Pas de sécurité.** L'empreinte FNV-1a est une somme de contrôle de
   désync, pas une protection anti-triche ; le lockstep suppose deux
   clients honnêtes. Hors périmètre tant qu'il n'y a pas de réseau.

## Ce qui reste à décider plus tard

- Cadence logique définitive (défaut ici : 10 ticks/s) et délai d'ordres.
- Virgule fixe ou flottants disciplinés (point 3).
- Protocole réseau (transport, pause sur ordre manquant, reconnexion).
- Versionnement des enregistrements quand les règles du jeu évoluent :
  un rejeu n'est valable que pour la version du moteur qui l'a produit.
