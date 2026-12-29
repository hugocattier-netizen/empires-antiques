# Civarion — audit et lot A (équilibrage, HUD, IA)

Base : `main` actuel uniquement (PR 1 à 8 ouvertes, non fusionnées, ignorées).
Jeu : un seul `index.html` — shim sauvegardes localStorage, script plein écran,
bundle React minifié (~630 Ko). Le lot A est branché par patchs d'ancres
uniques vérifiées sur le bundle minifié (échec explicite si ancre absente),
plus un objet de constantes injecté `CIVARION_BALANCE` (script avant le
bundle, avec fonctions pures `__cv*`). Identifiants internes inchangés
(`tc`, `priest`, `hero`, `wonder`, `farm`, champ `age`, clé de stockage
`empires-antiques-records-v1`) : les anciennes sauvegardes restent chargeables.

## Audit (état avant lot A)

- **Nom affiché** : titre HTML « Empires Antiques », menu « ÂGE DES LÉGIONS —
  ROME ANTIQUE », HUD « 🦅 LÉGIONS », plus un HTML statique pré-rendu reprenant
  menu et HUD. Aucun autre nom affiché dans le bundle.
- **Périodes** : tableau `Gl` = Âge de pierre / des outils / du bronze / du
  fer, utilisé partout (HUD, menu, boutons, fin de partie) ; ~70 occurrences
  « âge/Âge » dans des chaînes affichées (descriptions, doctrines, aide,
  messages), plus des mentions « au bronze / au fer » et des gabarits
  `l'${Gl[x].toLowerCase()}`. Le champ interne reste `age` (0 à 3).
- **Hôtel de ville** : bâtiment interne `tc`, nom affiché « Centre-ville »,
  mais « forum » partout dans les textes (doctrines, messages, aide, bouton
  de construction « Forum » codé en dur).
- **Héros** : unité `hero` au temple (Apogée), coût 600 nourriture / 500 or
  via `v9()` avec +50 % par mort et réinvocation après 45 + 30×morts
  secondes ; aucun plafond (bug connu : héros multiples). Dégâts 135,
  zone ×0,55, capacité 260/190, piétinement des murs 26/s.
- **Merveille** : bâtiment `wonder`, coût 400/600/800/600, PV 6500,
  construction diviseur 75 (par villageois), compte à rebours 300 s (`xV`)
  démarré à l'achèvement seulement si aucun autre compte en cours — donc
  merveilles multiples possibles, minuteur perdu si une autre s'achève.
  Annonces : achèvement et destruction seulement. Minimap : cercle doré
  seulement pour la merveille du compte à rebours, achevée, et bâtiments
  ennemis cachés par le brouillard. HUD : aucun compte à rebours permanent
  (texte sur la carte seulement).
- **Ferme / changement de période** : ferme `farm` dès la période 1 pour
  toutes les civilisations. Changement de période : `tv()` exige chaque
  bâtiment disponible construit (hors liste d'exclusion `lF` : merveille,
  port, tour, mur, porte, château, comptoir, relais) — la ferme était donc
  requise dès la période 1, pour le joueur comme pour l'IA.
- **Technologies génériques** : 32 technos dans `vr`. Effets dispersés :
  vitesse (`_F`), récolte/ferme, capacité (`V4`, `H1`, `dQ`), PV à la
  création, dégâts/portée en combat, dégâts subis (`Jr`), soin, commerce
  (`hQ`), PV murs/tours (`u9`). Textes dans `vr[].desc`.
- **PV bâtiments / dégâts** : PV dans `Hn` (mur/porte/tour multipliés par le
  niveau de période via `u9`). Dégâts centralisés dans `Jr` (multiplicateurs
  siège ×1,6, héros ×1,9 contre bâtiments, contres d'unités) ; projectiles
  et mêlée passent tous par `Jr` avec l'attaquant.
- **Guérisseur** : unité interne `priest`, affichée « Prêtre ». Aucune
  conversion dans le code (ni action, ni bouton, ni IA). En revanche le
  prêtre attaquait le héros adverse (projectile 16 dégâts, auto-ciblage à
  9 cases, IA l'envoyait contre le héros). Soin automatique déjà présent :
  au repos, allié blessé à moins de 8 cases, état `heal`, 11 PV/s
  (×1,7 avec Ferveur).
- **Population** : `m0()` — plafond `min(population des bâtiments, 60)`
  (hôtel de ville +8, maison +5, château +10), file avec attente
  `waitPop` et reprise automatique. IA : maisons réactives quand la
  population est pleine (construction instantanée), cible d'armée limitée.
- **Menu / score** : menu initial (carte, taille, difficulté `Bf` 4 niveaux,
  joueurs 2 à 6, civilisation, équipes, ressources, période de départ,
  aide). Fin de partie : score général par joueur (population, éliminations,
  créations, ressources, période, bâtiments debout, héros, merveille),
  statistiques `stats` (créées/perdues/éliminations/bâtiments perdus…),
  chroniques victoires/défaites. Aucun mode solo classé, aucun meilleur
  score local. Bâtiments détruits par un joueur : non comptés (seuls les
  bâtiments perdus l'étaient).

## Lot A — fait / partiel / non fait

### Fait
- **Nom Civarion partout** : titre HTML, menu, HUD, HTML statique, aide,
  documents du dépôt créés/modifiés. Dépôt, identifiants et sauvegardes
  inchangés.
- **Périodes exactes** : Période primaire, Période de l'extension, Période
  des découvertes, Apogée (`Gl = CIVARION_BALANCE.periods`), articles
  corrigés (« la période… », « l'apogée »), « changer de période »,
  mentions bronze/fer de période converties. Grep final sur `index.html` :
  0 occurrence de âge/Âge/ÂGE/forum/Forum/prêtre/Prêtre/centre-ville/
  LÉGIONS/Empires Antiques. Exceptions internes documentées : champ `age`,
  classes CSS `age-hud`/`age-top-*`, fonction `__empiresEnterFullscreen`,
  clé de stockage — aucun affichage.
- **Hôtel de ville partout** (forum et centre-ville affichés), id `tc`
  inchangé, grammaire « à l'hôtel de ville » corrigée.
- **Héros divin** : 1 par civilisation et par partie (`heroUsed`, marqué dès
  la mise en file, joueur et IA), mort = aucun second (message explicite),
  prix ×3 (1800 nourriture / 1500 or, table et `v9`), dégâts −35 %
  (attaque et zone via facteur d'attaque, capacité 260/190, piétinement
  des murs), UI temple « Déjà invoqué » / « Héros mort » bouton désactivé,
  annulation de file avant invocation = remboursement et héros de nouveau
  disponible. IA : même règle (`__cvHeroUsed`).
- **Merveille** : unique par civilisation, 1 active par joueur (chantier ou
  achevée), coût ×3 (1200/1800/2400/1800), construction ×10 (diviseur
  75 → 750), annonces chantier (joueur et IA), achèvement et destruction à
  tous avec joueur et peuple (`names` = leader + peuple, nom de la
  merveille), compte à rebours victoire 10 min (`xV = 600`) affiché en
  permanence dans la barre supérieure (joueur + mm:ss) et sur la carte,
  achevée détruite → une 2e possible une seule, 2e détruite → terminé,
  chantier détruit → ne compte pas, relançable, icône minimap dès le
  chantier pour tous (hors brouillard) : losange + 🔨 en chantier,
  cercle + 🌟 achevée, couleur du joueur.
- **Ferme** : Égyptiens dès la période primaire (menu joueur et IA) ;
  ferme jamais requise pour changer de période, aucune civilisation
  (`farm` ajoutée aux exclusions `lF`, vérifié par test sur `tv()`).
- **Technologies génériques ×0,6** : effets et textes, tableau ci-dessous.
  Exceptions inchangées : doctrines, bonus de civilisation, technologies de
  bâtiments uniques (académie : Tour de garde, Tour fortifiée, Remparts ;
  château : Murailles du château, Balistes de château, Huile bouillante),
  héros, merveille.
- **Bâtiments** : PV +30 % tous (table `Hn`, donc valeurs affichées dans
  les infos bâtiment via `maxHp` ; murailles/portes/tours/hôtel de ville/
  merveille inclus), flèches −30 % contre bâtiments, épées/mêlée −15 %,
  siège non réduit, constantes dans `CIVARION_BALANCE`, point central `Jr`.
- **Guérisseur** : renommé partout, conversion absente du code d'origine
  (vérifié) et aucune ajoutée, attaque anti-héros retirée (auto-ciblage,
  projectile, envoi par l'IA ; un ordre d'attaque le remet au repos puis
  soin automatique), soigne les alliés blessés automatiquement sans ordre
  (existant, conservé), n'attaque pas (`dmg: 0`).
- **Mode Prestige** : menu initial, humain seul sans allié (équipes forcées
  à « sans équipe » au lancement), choix du nombre d'adversaires (joueurs
  2 à 6) et de la difficulté existants, détail du score en fin de partie,
  temps dominant, ratio éliminations/morts d'unités, bâtiments à part
  (nouveau compteur `bDestroyed`), zéro mort sûr (diviseur borné à 1),
  multiplicateurs difficulté/adversaires, victoire ×1, défaite ×0,15,
  abandon = 0 (message), formule et constantes dans l'aide et ci-dessous,
  meilleur score local par configuration (adversaires × difficulté,
  `localStorage` clé `civarion-prestige-best-v1`) affiché dans le menu
  Prestige. Rejouer conserve le mode ; la configuration Prestige est
  sauvegardée avec la partie.
- **Population 150/joueur** humain et IA (`m0` plafond 150), maisons +5
  inchangées, files avec attente inchangées. Vérifié par extraction :
  40 maisons → cap 150.
- **Anciennes sauvegardes** : champs ajoutés en optionnel (`heroUsed`,
  `wonderDestroyedBuilt`, `prestige`, `stats[].bDestroyed`) ; chargement
  d'une sauvegarde du format d'origine testé, défauts dérivés (héros déjà
  mort/invoqué → utilisé ; merveille achevée sans compte à rebours →
  1 achevée détruite comptée).

### Partiel / limites honnêtes
- **Fluidité 150 de population × 6 joueurs** : plafond et files vérifiés,
  démarrage 6 joueurs en jsdom sans erreur, mais aucune mesure réelle
  900 unités sur iPhone — non testé sur appareil. L'IA construit des
  maisons en réaction à la population pleine mais ses cibles d'armée
  restent celles d'origine : elle n'atteindra pas forcément 150.
- **Ancienne sauvegarde, merveille** : une merveille achevée déjà détruite
  avant le lot A est comptée 1 (dérivé des statistiques) ; si deux
  merveilles avaient été détruites avant, ce n'est pas reconstituable.
- **Paniers / capacités entières** : +3 ×0,6 = +1,8 arrondi à +2 (idem
  transport +3 → +2, chalutier +10 → +6 exact).
- **Irrigation gauloise** : 480 → 440 (bonus générique +90 appliqué,
  l'écart de doctrine gaulois +100 conservé).
- Le compte à rebours merveille permanent est dans la barre supérieure ;
  sur très petit écran il partage la ligne avec les ressources (pas de
  test visuel iPhone).

### Non fait
- Rien du lot A n'est laissé non fait dans le code. Lots B, C, D : à venir
  sur la même branche (voir description de la PR).

## Constantes `CIVARION_BALANCE`

Injectées avant le bundle, lisibles dans `index.html` et listées ici :
`periods`, `townHallName`, `healerName`,
`hero {maxPerGame:1, costFactor:3, damageFactor:0.65}`,
`wonder {maxActivePerPlayer:1, maxBuiltDestroyed:2, costFactor:3,
buildTimeFactor:10, countdownSec:600}`,
`farm {egyptianFromPeriod:0, requiredForPeriodChange:false}`,
`genericTechBonusFactor:0.6`, `buildingHpFactor:1.3`,
`arrowVsBuildingFactor:0.7`, `meleeVsBuildingFactor:0.85`,
`siegeVsBuildingFactor:1`, listes `arrowTypes`/`meleeTypes`/`siegeTypes`,
`populationCap:150`, et `prestige` (voir formule). Les valeurs de table
(PV bâtiments, coûts héros/merveille, effets technos) sont les valeurs
après application de ces constantes, patchées dans le bundle.

## Technologies génériques — avant / après (bonus ×0,6)

| Technologie | Avant | Après |
|---|---|---|
| La roue | villageois +35 % vitesse | +21 % |
| Outils en silex | récolte +40 % | +24 % |
| Travail du bois | bois +50 % | +30 % |
| Extraction de l'or | or +50 % | +30 % |
| Irrigation | fermes 400 nourriture | 340 (gaulois 480 → 440), ressemis auto inchangé |
| Artisanat | récoltes +30 % | +18 % |
| Paniers renforcés | transport +3 (13) | +2 (12) |
| Grands paniers | +3 (16) | +2 (14) |
| Travail du bronze | fantassins attaque +30 % | +18 % |
| Armure d'écailles | fantassins −25 % subis | −15 % |
| Arc composite | archers dégâts +30 %, portée +1 | +18 %, +0,6 |
| Armure d'archer | archers −25 % subis | −15 % |
| Sang noble | cavaliers/éclaireurs PV +35 % | +21 % |
| Fer à cheval | cavaliers/éclaireurs +25 % vitesse | +15 % |
| Ferveur | soins +70 % | +42 % |
| Pêche au filet | pêche +60 % | +36 % |
| Coque renforcée | bateaux PV +40 % | +24 % |
| Fortifications | murs/portes PV +60 % | +36 % |
| Torsion renforcée | siège dégâts +35 % | +21 % |
| Forge : armes d'acier | troupes dégâts +20 % | +12 % (tours incluses) |
| Chalutier antique | capacité 15→25, pêche +40 % | 15→21, +24 % |
| Pêche hauturière | capacité 25→35, baleines +60 % | 21→27, +36 % |
| Galère lourde | PV +35 %, dégâts +25 %, portée +0,7 | +21 %, +15 %, +0,42 |
| Trirème de guerre | PV +35 %, dégâts +25 %, portée +0,7 | +21 %, +15 %, +0,42 |
| Transport renforcé | capacité 5→8, vitesse +15 %, PV +30 % | 5→7, +9 %, +18 % |
| Voiles marchandes | or +30 %, vitesse +15 % | +18 %, +9 % |
| Tour de garde / Tour fortifiée / Remparts | exception bâtiment unique | inchangées |
| Murailles du château / Balistes / Huile bouillante | exception bâtiment unique | inchangées |

## Mode Prestige — formule et exemples

```
pointsTemps     = victoire ? max(1500, 12000 − 8×secondes)
                           : min(6000, 5×secondes)
ratio           = éliminations / max(1, morts d'unités)
pointsRatio     = arrondi(2500 × ratio/(ratio+1))
pointsBâtiments = 150×bâtiments détruits − 40×bâtiments perdus
total = max(0, arrondi((pointsTemps+pointsRatio+pointsBâtiments)
        × difficulté × adversaires × résultat))
difficulté : Facile 0,7 · Normal 1 · Difficile 1,4 · Très difficile 1,9
adversaires: 1→1 · 2→1,25 · 3→1,55 · 4→1,9 · 5→2,3
résultat   : victoire 1 · défaite 0,15 · abandon 0
```

1. **Victoire 20 min, 3 IA, Difficile**, 80 éliminations / 40 morts,
   12 bâtiments détruits / 3 perdus : temps 2400 + ratio 1667 +
   bâtiments 1680 = 5747 ×1,4 ×1,55 = **12 471**.
2. **Victoire 10 min, 1 IA, Normal, zéro mort**, 25/0, 4/0 :
   temps 7200 + ratio 2404 + bâtiments 600 = 10 204 ×1 ×1 = **10 204**.
3. **Défaite 25 min, 5 IA, Très difficile**, 60/90, 5/14 :
   temps 6000 + ratio 1000 + bâtiments 190 = 7190 ×1,9 ×2,3 ×0,15 =
   **4 713**. Abandon dans les mêmes conditions : **0**.

## Tests réels

- Syntaxe : `node --check` sur les 4 scripts extraits de `index.html` — OK.
- `tests/civarion.test.cjs` (Node + jsdom, dans ce dépôt) : 11 PASS —
  constantes, dégâts vs bâtiments, article période, 3 exemples Prestige +
  abandon + zéro mort, meilleur score local, grep chaînes affichées, ids
  internes, menu jsdom (Civarion, Prestige, périodes, aucun ancien
  vocabulaire), activation Prestige et lancement de partie sans erreur JS.
- Extraction des fonctions pures du bundle patché (méthode `tests2/`,
  hors dépôt) : 11 PASS — périodes, noms, PV bâtiments, coûts héros et
  merveille, ferme non requise, cap population 150 avec maisons, technos
  paniers/irrigation, champs de nouvelle partie 6 joueurs, **ancienne
  sauvegarde du format d'origine chargée** avec défauts dérivés, aller-retour
  nouvelle sauvegarde (héros/merveille/Prestige/bâtiments détruits).
- Non testés : iPhone/Safari réel, fluidité 6 joueurs à 150 de population,
  partie complète jusqu'à victoire merveille ou fin Prestige sur appareil,
  équilibrage ressenti des nouvelles valeurs.
