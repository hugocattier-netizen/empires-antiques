# Tests fonctionnels — Empires Antiques

Tests simples et robustes, demandés pour vérifier l'essentiel sans navigateur :
création de partie pour chaque civilisation, avancement d'âge, doctrines,
chargement d'une ancienne sauvegarde.

## Lancer

Depuis la racine du dépôt, avec Node seul (zéro dépendance, aucun
`npm install`) :

```sh
node tests/fonctionnels.test.mjs
```

Sortie : une ligne `PASS`/`FAIL` par test, résumé final, code de sortie `0`
si tout passe et `1` sinon. Durée observée : environ 7 secondes (la
génération de cartes domine).

Résultat sur le code actuel : **23 PASS, 0 FAIL**.

## Méthode

Le dépôt ne contient que `index.html` : un bundle minifié (~700 Ko). Plutôt
que de committer une version « pretty » du jeu (~1,2 Mo) ou d'ajouter une
dépendance de formatage, `tools/extract-sections.mjs` découpe le bundle par
**ancres textuelles uniques** (les noms minifiés actuels : `var vn=72,`,
`function K4(n,l)`, `var $2=[`, `function W0…`, `class K2{`…) et évalue les
sections réelles dans un contexte `vm` isolé. Les tests exercent donc le code
publié, tel quel — aucune réimplémentation, aucune modification du jeu,
`index.html` inchangé.

Sections extraites : constantes et civilisations, doctrines des
6 civilisations (dont les routes romaines), âges/unités/bâtiments, techs et
conditions d'âge, génération de partie (`W0`), coûts et population,
sérialisation des sauvegardes (`FF`/`KF`).

## Couverture réelle

- **Tables** : 6 civilisations (champs complets), cohérence
  unités/bâtiments/techs (producteur et prérequis existants).
- **Création de partie, une par civilisation** (Romains, Grecs, Égyptiens,
  Perses, Carthaginois, Gaulois) : civilisation du joueur, civilisations
  uniques, âge de pierre, un centre-ville par joueur hors de l'eau,
  3 villageois + 1 éclaireur, ressources de départ (bonus perse
  +150 nourriture), doctrine de départ, identifiants d'entités uniques.
  Plus : partie à 6 joueurs réunissant les 6 civilisations, et génération
  déterministe à graine égale.
- **Avancement d'âge** : 4 noms, coûts croissants, durée 25 s, bâtiments
  requis à chaque âge (`tv`, un chantier ne compte pas), coût abordable puis
  débité exactement (`wl`/`Tl`), PV des murs renforcés au passage d'âge
  (`mQ`).
- **Doctrines, au moins une vérification par civilisation** : état initial
  des 6 (`K4`) ; Grecs — choix au bronze, coût 100 nourriture / 75 or,
  irréversibilité, activation ; Égyptiens — cycle des crues de 240 s, bonus
  fermes et ressemis ; Carthaginois — distance minimale des comptoirs et
  revenu croissant ; Gaulois — bonus près des forêts denses, bateaux exclus ;
  Perses — distance des relais et bonus commerce plafonné ; Romains —
  réseau routier actif, caserne reliée, bonus de production au bronze.
- **Sauvegardes** : aller-retour `FF`/`KF` (civilisations, âges, techs,
  ressources, identifiants, re-sauvegarde identique) et **chargement d'une
  ancienne sauvegarde v2** (voir fixture ci-dessous), puis re-sauvegarde au
  format courant v3.

## Fixture « ancienne sauvegarde »

`tests/fixtures/ancienne-sauvegarde-v2.json` est une fixture **synthétique**
au format v2, pas une vraie sauvegarde de joueur : partie générée avec
l'ancienne génération de forêt (`legacyForest`, comme le faisait le jeu avant
la v3), sérialisée, puis ramenée au format v2 en retirant les champs
postérieurs (`dim`, `doctrines`, `roads`, `roadSites`, `roadRelays`,
`roadHp`, `depositFrac`, `hist`, `ageEvents`, `stats`, `broken`, `truce`,
`heroReadyIn`, `autoReseed`, `heroDeaths`, `qseq`). Le test vérifie que les
branches de compatibilité de `KF` reconstruisent l'état : dimension de repli
72, doctrines par défaut, ressources/âges/temps préservés.

## Limites

- **Pas de navigateur, pas d'interface** : rendu, tactile, plein écran, boucle
  de jeu et IA ne sont pas couverts. Le bouton d'avancement d'âge et la fin
  de file vivent dans le composant React (non extractibles en fonctions
  pures) : seuls leurs ingrédients purs sont testés (conditions, coût,
  durée, PV). Idem pour le combat et la récolte, hors périmètre de cette
  suite volontairement simple.
- **Ancres fragiles par construction** : si `index.html` est régénéré avec
  d'autres noms minifiés, l'extraction échoue bruyamment avec un message
  explicite (ancre introuvable ou ambiguë) plutôt que de tester autre chose.
  Il faut alors mettre à jour les ancres dans `tools/extract-sections.mjs` :
  retrouver dans le nouveau bundle les équivalents de `vn` (dimension),
  `K4` (doctrine initiale), `$2` (ressources de départ), `nF`, `Z9`,
  `wl` (abordabilité), `J8`, `yl`, `$9`/`FF`/`KF` (sauvegardes) et `K2`
  (audio), puis ajuster les noms utilisés dans les tests si besoin.
- Les valeurs exactes assertées (coûts, bonus, distances) décrivent le
  comportement **actuel** : un rééquilibrage voulu fera échouer le test
  correspondant, à mettre à jour dans le même changement.

## Bugs connus, non corrigés, non assertés

Cette suite passe sur le code actuel ; elle ne contient volontairement
aucune assertion qui échoue. Les bugs ci-dessous, prouvés par un audit
antérieur, sont documentés ici mais **pas** corrigés par cette PR (aucun
changement de gameplay) et pas assertés tels quels :

1. Héros multiples côté joueur : unicité et délai de ré-invocation non
   contrôlés à la production (seulement pour l'IA).
2. Merveilles multiples possibles ; minuteur de victoire perdu si une
   deuxième merveille est déjà bâtie quand la première est détruite.
3. Shim de stockage : un dépassement de quota `localStorage` est avalé en
   silence, la sauvegarde semble réussir sans rien stocker.
4. Bonus romain « Infanterie +25 % PV » partiel (limité à deux types
   d'infanterie, dont un inaccessible à Rome).
5. Remboursement d'annulation de file recalculé au coût courant au lieu du
   coût payé (gain possible après certains bonus).
6. Champs perdus à la sauvegarde (bonus commerce perse en cours, recharge
   de capacité du héros, etc.).
7. Chargement sans validation : type d'entité inconnu ou identifiants
   dupliqués dans une sauvegarde corrompue peuvent casser la partie.
8. PV d'unité incohérents selon qu'on vieillit sur place ou qu'on forme
   l'unité à l'âge atteint.
9. Descriptions de tours (« 9 → 14 », « 14 → 20 ») inférieures aux valeurs
   réelles.
10. Deux unités différentes portent le même nom « Archer à cheval ».
11. Table de tailles de repli des anciennes sauvegardes incohérente avec
    les tailles réelles.
12. Mise à l'échelle d'un coût par 0 rend 1 par ressource au lieu de 0.

## Tester dans Safari

Aucun changement visible : cette PR n'ajoute que des fichiers de test et
d'outillage, `index.html` est inchangé. Ouvrir le jeu dans Safari comme
d'habitude et vérifier qu'il démarre et qu'une partie se lance suffit ; rien
de nouveau ne doit apparaître.
