# Civarion — audit, lots A (équilibrage), B (HUD/menu/minimap), C (IA/comportements), D (correctifs portes/file/sélection)

Base : `main` actuel uniquement (PR 1 à 8 ouvertes, non fusionnées, ignorées).
Jeu : un seul `index.html` — shim sauvegardes localStorage, script plein écran,
bundle React minifié (~630 Ko). Les lots A à D sont branchés par patchs d'ancres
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
- Rien du lot A n'est laissé non fait dans le code. Lots C et D : à venir
  sur la même branche (voir description de la PR).

## Lot B — HUD, menu, minimap (fait / partiel / non fait)

### Fait
- **Menu initial pleine page** : ni barre du haut ni bandeau horizontal bas
  du HUD pendant le menu initial ; menu et menu/paramètres (pause,
  enregistrement, chargement, diplomatie, aide) en pleine page sur fond
  opaque. Le HTML statique pré-rendu ne contient plus ni barre du haut ni
  bandeau bas, et ses cases civilisations sont déjà en forme courte.
- **Civilisations** : cases réduites au nom et à l'unité spéciale (bonus et
  doctrine retirés des cases). Bouton « ? » en haut à droite de chaque case,
  hors du bouton de sélection (toucher « ? » ne sélectionne pas) : fiche en
  grand avec bonus, doctrine complète (Athènes/Sparte pour les Grecs),
  unité/bâtiment uniques, héros divin (nom, capacité, prix, unicité) et
  merveille (nom, coût, 10 minutes). Fermeture par « ✕ » en haut à droite,
  bouton « ✕ Fermer » en bas, ou toucher hors de la fiche.
- **Bandeau bas -5 %** : 148 → 141 px (`ui.hudBottomHeightPx`, facteur
  0,95), rangées de boutons 40 → 38 px, tuiles 54 → 52 px (marché
  52 → 50 px), tailles de texte inchangées.
- **File de production** : déplacée au-dessus du nom du bâtiment et
  au-dessus du bandeau bas, visible dès la sélection sans défilement
  (l'ancienne file dans le panneau d'infos est masquée). Vignettes 48 px
  avec image de chaque unité (ou icône technologie/période), barre de
  progression et secondes restantes pour l'élément en cours, badge
  population en attente, annulation au toucher avec remboursement.
- **Infos dégâts** : unité sélectionnée = dégâts affichés (base × période ×
  technologies/héros) et portée si tir à distance ; guérisseur = soins
  automatiques, n'attaque pas. Tour de guet et château = dégâts + portée
  (technologies incluses ; château : cibles, bonus de garnison, huile
  bouillante si recherchée).
- **Icônes ressources cohérentes** : mêmes symboles en HUD haut, ligne des
  villageois affectés, coûts de construction, production, technologies
  (boutons et fiches) et marché — épi ambre (nourriture), arbre vert
  (bois), pièce dorée SVG (or, jamais argentée), blocs gris (pierre, jamais
  marron). En texte brut (messages, titres) : jetons 🟡 et 🪨 ; les anciens
  jetons pièce argentée et brique marron ont disparu du fichier (grep = 0).
- **Villageois inactifs** : toucher simple = suivant actuel (cycle) ;
  double toucher (≤ 350 ms) = tous les inactifs sélectionnés, nombre
  affiché dans le message et dans le panneau (« 3 unités »), badge du
  bouton inchangé.
- **Minimap** : 320×172 → 360×194 px (canvas 720×388), coins arrondis
  (18 px, découpe canvas), fond transparent (plus de rectangle noir),
  contour net en losange de la forme de la carte (liseré sombre + doré),
  dépasse au-dessus du bandeau bas, marge droite 24 px / basse 10 px dans
  la scène (zones sûres iPhone gérées par l'enveloppe `game-shell` dans
  les deux rotations, scène pivotée comprise). Bâtiments ennemis découverts
  en rouge, dernière position persistante dans le brouillard jusqu'à
  revérification sur place (mémoire `cvSeenEnemyBuildings`, fonction pure
  `__cvUpdateSeenEnemyBuildings`). Baies/nourriture en rose `#ff5da2`,
  distinct des ressources et des couleurs de joueurs ; animaux en brun.
  Merveille visible dès le chantier (lot A, conservé). Toucher-glisser =
  caméra avec capture du pointeur, sans conflit avec le bandeau.
- Lot A intégralement préservé (Civarion, périodes, hôtel de ville, héros,
  merveille, Prestige, population 150, constantes), anciennes sauvegardes
  chargeables (testé en réécrivant une sauvegarde au format d'origine),
  identifiants inchangés, ni publicité, ni monnaie, ni multijoueur.

### Partiel / limites honnêtes
- **Non testé sur iPhone/Safari réel** : zones sûres dans les deux
  rotations, taille tactile réelle du bandeau réduit et de la minimap,
  double toucher au doigt, fiche civilisation et file au-dessus du
  bandeau sont vérifiés en jsdom (DOM, styles, clics) et par constantes,
  pas sur appareil. Le lien d'aperçu de la PR sert à ce test.
- **Mémoire minimap non sauvegardée** : les bâtiments ennemis découverts
  sont mémorisés pendant la partie ; après chargement d'une sauvegarde,
  ils sont redécouverts à la première vision (format de sauvegarde
  inchangé, anciennes sauvegardes intactes).
- **Dégâts affichés** : période et technologies incluses, mais pas les
  bonus de position (forêt gauloise, discipline romaine, garnison du
  château affichée en texte) ni les contres d'unités.
- **Icônes en texte brut** : messages et infobulles utilisent les jetons
  🟡/🪨 (doré/gris) au lieu des SVG de l'interface, faute de rendu SVG
  possible dans une chaîne ; symboles et couleurs restent cohérents.

### Non fait
- Rien du lot B n'est laissé non fait dans le code. Lot C ci-dessous ;
  lot D : à venir sur la même branche.

## Lot C — IA et comportements d'unités (fait / partiel / non fait)

Règle d'or : l'IA joue avec exactement les mêmes règles que l'humain —
coûts (`Nl`/`I0`/`_0`, bonus de civilisation compris), temps de
construction par villageois (diviseur moteur 14, château 55, merveille
750), files de production (`d1`, population réservée/attente), plafond
150, ressources récoltées, changement de période payé (`x6`) et mis en
file à l'hôtel de ville (`gv` secondes, bâtiments requis `tv()`).
La difficulté ne règle que la qualité/rapidité des décisions : intervalle
de décision, erreurs/oublis, cibles de population, part et moment de la
contre-composition, réactivité défensive, agressivité.

### Audit des avantages cachés (avant lot C) — retirés ou justifiés un par un

1. **Bâtiments IA instantanés à PV pleins, sans villageois** (maison,
   caserne, ferme, comptoir, relais, tour, stockage, générique) —
   **retiré** : chantier (`built=false`, PV de fondation 15 %),
   villageois envoyés (`__cvAiAssignBuilders`), temps du moteur,
   chantier attaquable et finalisable par d'autres villageois.
2. **Bug muraille IA reconstruite instantanément sans villageois** —
   **corrigé** : segments en chantier payés au coût de la période,
   1 villageois par segment, 2 segments par décision, seulement une fois
   le cœur bâti (période ≥ 1, caserne terminée, pierre en réserve, pas
   d'autre chantier de mur). Porte idem.
3. **Port IA gratuit et instantané** — **retiré** : payé (`Nl`), chantier,
   villageois.
4. **Changement de période IA gratuit et instantané** à heure fixe selon
   la difficulté — **retiré** : décision au plus tôt selon la difficulté,
   puis même coût, même file, mêmes bâtiments requis que l'humain ;
   annonce à l'achèvement de la file.
5. **Contre-composition omnisciente** (toute l'armée ennemie comptée,
   où qu'elle soit) — **retirée** : seulement les unités observées à
   ≤ 12 cases d'une unité/bâtiment IA, à partir d'un moment et dans une
   proportion selon la difficulté (Normal : dès 360 s, part 0,65 —
   légèrement adaptatif, sans triche).
6. **Héros ennemi ciblé où qu'il soit** — **retiré** : observé à ≤ 16.
7. **Défenses adverses évaluées à distance** (tours/château près de la
   cible, château ennemi quelconque, galère ciblant tout bateau/port) —
   **retiré** : observées à ≤ 16.
8. **Récolte de la ressource la plus proche sur toute la carte** —
   **retirée** : rayon de récolte 30 autour du villageois ; avant-poste
   stockage seulement sur or/pierre à 13–42 cases, en chantier.
9. **Routes romaines IA vers or/arbre quelconques** — **retiré** : rayon
   de récolte ; la direction de l'hôtel de ville ennemi reste la position
   de départ symétrique, connue aussi de l'humain (**justifié**).
10. **Minuteur d'offensive accéléré par la progression** (première attaque
    plus tôt que le délai affiché) — **retiré** : secondes réelles,
    première offensive au plus tôt selon la difficulté, Facile ≥ 360 s.
11. **Annonces de vagues** (« marche sur votre cité », transport qui
    approche) — **supprimées** : les offensives ne sont plus annoncées.
12. **Blocage artificiel de population** (villageois ~13, armée ≤ 22/28,
    maisons ~7 soit plafond ~43) — **retiré** : cibles par période
    (villageois 20/36/54/72, armée 8/22/42/68 avant facteur de
    difficulté), maisons jusqu'à 29 ; Difficile/Très difficile peuvent
    approcher 150 si l'économie suit.
13. **Défense IA** : tous les militaires inactifs envoyés dès qu'un ennemi
    approchait l'hôtel de ville/villageois — **bornée** : menaces près de
    tout bâtiment/villageois/charrette propre **ou allié**, nombre de
    défenseurs = menaces × facteur de difficulté (Normal 1,5 : défense
    performante, moins d'agressivité surtout au début).
14. **Départ, production, technologies, héros, merveille** — déjà mêmes
    fonctions que l'humain (`c6`/`wl`/`Tl`/`d1`, files, population) et
    départ égal (perses +150 nourriture = bonus de civilisation pour
    tous) : **justifiés, conservés**.
15. **Choix grec, ressemis égyptien, forêt gauloise, retraites, capacité
    du héros** — décisions sur l'état propre ou le voisinage visible,
    difficulté = qualité : **justifiés, conservés**.
16. **Cible offensive = hôtel de ville ennemi / merveille / bâtiment allié
    attaqué** — positions de départ symétriques, merveille annoncée à
    tous dès le chantier (lot A), appel allié : **justifiés**.
17. **Placement comptoir/relais par balayage de carte** — **partiel** :
    distance bornée (≤ 34/32), mêmes coûts/temps/villageois, aucune
    information sur les unités/bâtiments ennemis ; mais le terrain
    d'emplacement est évalué sans exploration préalable simulée.
18. **Commerce charrettes/marchands vers marché/hôtel de ville/port
    étrangers connus** — destination de commerce, mêmes revenus :
    **justifié** comme les positions de départ.

### Fait

- **Facile** : aucune attaque offensive avant 6 minutes (offensive
  terrestre, galère, débarquement de transport), défense toujours
  permise ; seule exception : merveille ennemie en compte à rebours,
  presque toutes les troupes envoyées dessus immédiatement.
- **Normal** : légèrement adaptatif dans les limites ci-dessus, défense
  performante (facteur 1,5), première offensive au plus tôt à 300 s,
  intervalle 115 s qui se resserre.
- **Périodes** : l'IA décide, paie, attend la file ; elle passe les
  périodes si son économie et ses bâtiments le permettent.
- **Expansion** : nouveaux bâtiments, zones de récolte et avant-postes —
  stockage près des ressources lointaines, puis caserne/archerie/écurie/
  tour/maisons/fermes/marché ancrés sur l'avant-poste le plus éloigné
  (comptoirs carthaginois, relais perses, routes romaines, fermes
  égyptiennes dès la période primaire). Hôtel de ville fortifié
  (muraille + tours) mais murailles/tours après l'économie et la
  production dans l'ordre de construction : pas la priorité
  d'architecture du territoire.
- **Doctrine/civilisation priorisée** : unités uniques déjà doublées dans
  les choix de production, bâtiments uniques (comptoir/relais/routes),
  technologies de civilisation en tête de liste (romains fortifications,
  Athènes archers/savoir vs Sparte infanterie, égyptiens irrigation/or,
  perses cavalerie, carthaginois commerce, gaulois infanterie/forêt),
  placement comptoir loin de l'hôtel de ville, relais entre hôtel de
  ville et marché/centre.
- **Marché IA** : échange sur déséquilibre vs besoins par période, mêmes
  taux et frais que l'humain (vendre 100 → `round(70 × cours × facteurs
  civilisation/Athènes/route romaine)`, cours ×0,94 plancher 0,6 ;
  acheter 100 pour `round(100 / cours / diviseur)`, cours ×1,05 plafond
  1,5), réserve de sécurité jamais entamée, un lot par refroidissement
  selon la difficulté, aucun aller-retour rentable (vérifié par test).
- **Unités humaines (et IA, mêmes règles)** : auto-attaque dans le rayon
  d'agression existant, sans poursuite lointaine (laisse d'origine),
  priorités 1 soldats ennemis, 2 autres unités (villageois, charrettes…),
  3 tours/bâtiments offensifs (tour, château), 4 autres bâtiments ;
  militaire sans ordre tiré par une tour/un château/des archers : il
  attaque la source (projectiles identifiés par `srcId`), sauf soldat
  ennemi proche prioritaire ; ordre de déplacement jamais interrompu ;
  villageois et guérisseurs n'attaquent jamais.
- Lots A et B préservés, anciennes sauvegardes chargeables (minuteurs IA
  sans `marketT` relus avec défaut 0, testé), identifiants inchangés,
  ni publicité, ni monnaie, ni multijoueur.

### Partiel / limites honnêtes

- **Placement comptoir/relais** : voir audit n° 17 (terrain évalué sans
  exploration simulée ; distances bornées, aucun renseignement ennemi).
- **Connaissance des positions de départ** : voir audit n° 9/16/18.
- **Équilibrage ressenti non testé en partie complète** : simulations
  jsdom accélérées ci-dessous, pas de partie entière jouée, pas d'iPhone.
  En simulation Normal contre un humain inactif, l'IA détruit l'hôtel de
  ville vers 457 s de jeu ; à confirmer contre un joueur actif.
- **Population 150** : cibles et maisons le permettent, mais aucune
  simulation n'a encore atteint 150 (parties simulées arrêtées par la
  défaite de l'humain inactif) ; fluidité 6 joueurs × 150 toujours non
  mesurée sur appareil.

### Non fait

- Rien du lot C n'est laissé non fait dans le code, hors limites
  ci-dessus. Lot D : à venir sur la même branche.


## Lot D — correctifs portes, remboursement de file, sélection (fait / partiel / non fait)

### Audit des trois bugs (avant lot D)
- **Porte posée à côté / mauvais sens** : la pose exigeait le toucher exact
  sur la case d'un mur *construit* (`jQ`) ; un doigt décalé posait une porte
  seule dans la case voisine au prix plein, une fondation de mur était
  refusée, et l'orientation (`pQ`) ne comptait que les voisins orthogonaux
  immédiats (coin ou bout de mur : mauvais axe possible). Aperçu vert/rouge
  existant mais sur la case touchée, pas sur le segment visé.
- **Remboursement de file +10 %** : l'annulation (`m2`) recalculait le prix
  au moment de l'annulation au lieu du prix payé. Exemple : technologie mise
  en file avant le choix de Sparte (facteur 1), annulée après (facteur 1,1)
  = +10 % de ressources créées, répétable. Même famille : démolition d'un
  chantier remboursée au prix de la période courante (mur/porte/tour).
- **Sélection de l'hôtel de ville** : toucher un bâtiment propre terminé
  avec un villageois sélectionné déclenchait des ordres implicites —
  réparation si endommagé, récolte/ressemis sur une ferme — au lieu de
  sélectionner ; une unité classée devant le bâtiment pouvait aussi gagner
  le toucher, et le re-toucher cyclait vers une autre entité.

### Fait
- **Aimantation porte** : viser à moins de 0,9 case du centre d'un segment
  de muraille propre (construit **ou fondation**) aimante la porte dessus :
  segment remplacé proprement (constructeurs du segment repris sur la
  porte, progression de fondation reprise à moitié, sélection et
  pathfinding invalidés), prix réduit existant, orientation automatique
  dans l'axe du mur. Le centre d'une case voisine (1 case) n'aimante pas :
  une porte seule franchement à côté d'un mur reste possible.
- **Orientation** : déduite des murs/portes alliés voisins (orthogonaux
  poids 3, prolongement à 2 cases poids 1 pour les coins) — testée dans
  les 2 orientations, en bout de mur et en coin. Porte seule : bouton
  « ↔ Orientation : auto / axe X / axe Y » pendant la pose, choix du joueur
  ou déduction des murs voisins ; sur un segment aimanté, l'axe du mur
  prime toujours.
- **Aperçu avant validation** : même aimantation que la pose, vert si
  valide (aimantée ou terrain libre), rouge si impossible, texte avec prix,
  segment visé et axe ; visible pendant que le doigt vise, validation au
  relâcher (inchangé).
- **Alliés / ennemis / pathfinding** : inchangés et vérifiés dans le code —
  porte construite franchissable par le propriétaire et ses alliés
  (`navGateMap` + `Wl`), fermée aux ennemis ; porte en chantier bloquante
  pour tous ; remplacement de segment invalide le cache de navigation.
- **Remboursement de file exact** : le prix payé est stocké dans chaque
  élément de file à la mise en file (unités, technologies, changement de
  période, joueur et IA) et sauvegardé (6e valeur, anciennes sauvegardes
  sans elle relues avec repli recalculé). Annuler rembourse exactement ce
  prix, jamais plus, arrondis et population pleine (`waitPop`) compris.
  Test produire-annuler 20 fois avec prix recalculé +10 % : zéro ressource
  créée. Démolition d'un chantier : part du prix payé, arrondi vers le bas.
- **Sélection au toucher simple** : un bâtiment propre terminé sous le
  doigt est sélectionné, même si un villageois est déjà sélectionné et même
  si une unité est classée devant — hôtel de ville et tous bâtiments
  terminés, ferme et bâtiment endommagé compris. Exceptions conservées :
  modes explicites (pose de bâtiment, ordre en cours type
  Déplacer/Récolter/Attaquer, choix du dépôt, point de ralliement) et
  chantiers (toucher avec villageois = reprendre la construction,
  re-toucher = sélectionner). Réparation, récolte et ressemis passent par
  les boutons explicites du panneau.
- Lots A, B et C préservés, anciennes sauvegardes chargeables (files sans
  prix payé testées), identifiants inchangés, ni publicité, ni monnaie, ni
  multijoueur.

### Partiel / limites honnêtes
- **Non testé sur iPhone/Safari réel** : aimantation et aperçu au doigt,
  bouton Orientation, sélection de l'hôtel de ville en partie réelle —
  vérifiés en fonctions pures, par ancres et en jsdom (bouton Orientation),
  pas sur appareil. Le lien d'aperçu de la PR sert à ce test.
- **Rayon d'aimantation 0,9 case** : compromis — un toucher très décalé
  (centre de la case voisine) pose volontairement une porte seule ; un
  toucher près de la bordure aimante. À ajuster après essai sur téléphone.
- **Sélection prioritaire** : toucher le sprite d'un bâtiment propre
  terminé le sélectionne même si une ressource ou un ennemi est derrière ;
  l'ordre se donne en touchant hors du bâtiment ou via un mode explicite.
- **Ancienne sauvegarde, file en cours** : sans prix payé stocké, le
  remboursement retombe sur le prix recalculé (comportement d'origine pour
  ces seuls éléments) ; tout élément mis en file après le lot D est exact.
- Prix réduit de porte inchangé (60 % de réutilisation sur la ressource
  principale ; à l'Apogée, l'or du coût plein n'est pas facturé sur un mur,
  comme avant le lot D).

### Non fait
- Rien du lot D n'est laissé non fait dans le code, hors limites ci-dessus.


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
`populationCap:150`, `prestige` (voir formule), et `ui` (lot B) :
`menuFullPage`, `hudBottomHeightFactor:0.95`, `hudBottomHeightPx:141`,
`hudRowHeightPx:38`, `hudZoneTileMinPx:52`, `hudZoneTileMinMarketPx:50`,
`queueTilePx:48`, `queueAboveHudGapPx:8`, `idleDoubleTapMs:350`,
`civCardHelpButtonPx:36`,
`minimap {widthPx:360, heightPx:194, canvasWidth:720, canvasHeight:388,
cornerRadiusPx:18, rightPx:24, bottomPx:10, transparentCorners:true,
outlineColor:"#e0b64a", outlineWidth:4, enemyBuildingColor:"#e02318",
enemyBuildingMemory:true, berryColor:"#ff5da2", animalColor:"#a9713f"}`,
`resources {food/wood/gold/stone : jeton, couleur, libellé}`,
`civUnique {romains, grecs, egyptiens, perses, carthaginois, gaulois}`.
Fonctions pures lot B : `__cvIsDoubleTap`,
`__cvUpdateSeenEnemyBuildings`, `__cvDisplayedDamage`.
Lot C, regroupées dans `CIVARION_BALANCE.ai` et `.combat` :
`ai.sameRulesAsHuman`, `ai.easyNoOffenseBeforeSec:360`,
`ai.buildersPerSite:2`, `ai.wonderBuilders:5`,
`ai.maxSitesFinishedPerDecision:3`, `ai.gatherRadius:30`,
`ai.observedRadius:12`, `ai.expansionMinDist:13`,
`ai.expansionMaxDist:42`, `ai.defenseRadius:15`, `ai.marketLot:100`,
`ai.marketReserve{food:250,wood:200,gold:200,stone:150}`,
`ai.marketNeedsByPeriod[4]`, `ai.villagerTargetByPeriod[20,36,54,72]`,
`ai.armyTargetByPeriod[8,22,42,68]`,
`ai.periodEarliestSec{facile:[0,300,660,1020],normal:[0,210,480,780],difficile:[0,165,390,660],tresDifficile:[0,130,320,540]}`,
`ai.difficulty{facile,normal,difficile,tresDifficile}` chacun
`{decisionIntervalSec,skipChance,errorRate,villagerFactor,armyFactor,queueDepth,productionPerDecision,counterFromSec,counterShare,defenseFactor,offenseEarliestSec,offenseIntervalSec,minAttackForce,attackShare,marketCooldownSec}`
(Facile 3,6 s/0,35/0,35/0,55/0,5/1/1/600/0,35/1/360/150/3/0,5/45 ;
Normal 2,4/0,12/0,15/0,8/0,75/2/2/360/0,65/1,5/300/115/4/0,65/30 ;
Difficile 1,8/0,04/0,06/1/1/2/3/240/0,85/2/210/90/5/0,8/22 ;
Très difficile 1,4/0/0,02/1,15/1,15/3/4/150/1/2,5/150/70/6/0,9/16),
`combat{soldierTypes,civilianTypes,offensiveBuildings:[tower,castle],neverAttackTypes:[villager,priest],retaliatePriorityRadius:6.2}`.
Lot D, regroupées dans `CIVARION_BALANCE.bugs` :
`gateSnapRadiusCells:0.9`, `gateReplaceBuiltWall:true`,
`gateReplaceWallFoundation:true`, `gateFoundationProgressCarry:0.5`,
`gateOrientationAuto:true`, `gateOrientationManual:true`,
`gateAllyPass:true`, `queueRefundFactor:1`,
`queueRefundExactPaid:true`, `demolitionRefundFactor:0.5`,
`tapSelectOwnFinishedBuilding:true`.
Fonctions pures lot D : `__cvGateSnap`, `__cvGateOrientation`,
`__cvExactCost`, `__cvQueueRefund`, `__cvDemolitionRefund`,
`__cvTapBuilding`.
Fonctions pures lot C : `__cvAiDifficulty`, `__cvAiDifficultyKey`,
`__cvAiTargets`, `__cvAiCanOffense`, `__cvAiOffenseInterval`,
`__cvMarketPlan`, `__cvTargetPriority`, `__cvPickAutoTarget`,
`__cvAiAssignBuilders`, `__cvAiObserved`.
Les valeurs de table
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
- `tests/civarion.test.cjs` (Node + jsdom, dans ce dépôt) : 19 PASS —
  lot A (constantes, dégâts vs bâtiments, article période, 3 exemples
  Prestige + abandon + zéro mort, meilleur score local, grep chaînes
  affichées, ids internes, menu jsdom, activation Prestige, lancement) et
  lot B (constantes `ui`, double toucher, mémoire minimap ennemie en 4 cas,
  dégâts affichés, grep icônes/file/minimap/menu pleine page et HTML
  statique sans bandeau, jsdom menu pleine page + fiche civilisation « ? »
  sans sélection + fermeture, HUD 141 px, minimap 720×388 transparente,
  inactifs simple/double avec nombre, file visible/annulable avec image,
  dégâts du villageois, menu paramètres pleine page, **ancienne sauvegarde
  réécrite au format d'origine puis rechargée par l'interface**).
- Extraction des fonctions pures du bundle patché (méthode `tests2/`,
  hors dépôt) : 11 PASS — périodes, noms, PV bâtiments, coûts héros et
  merveille, ferme non requise, cap population 150 avec maisons, technos
  paniers/irrigation, champs de nouvelle partie 6 joueurs, **ancienne
  sauvegarde du format d'origine chargée** avec défauts dérivés, aller-retour
  nouvelle sauvegarde (héros/merveille/Prestige/bâtiments détruits).
- Lot C : `tests/civarion.test.cjs` **28 PASS, 0 FAIL** (19 lots A/B +
  9 lot C : constantes, Facile 6 min/merveille, cibles population 150,
  marché taux/réserve/non-boucle, priorités d'auto-attaque, constructeurs
  IA sur chantier de muraille, observation limitée, grep anti-triche —
  aucun bâtiment IA instantané, aucune annonce d'offensive, pas d'âge
  gratuit — simulation jsdom IA 14 s, état IA relu sur sauvegarde,
  ancienne sauvegarde sans `marketT` rechargée par l'interface).
  Rejouabilité : `patch.py → patch_gameplay.py → patch_hud.py →
  patch_ai.py` depuis `index.orig.html` : OK (ancres uniques).
  Simulations jsdom accélérées hors dépôt (rAF factice, dt plafonné par
  le jeu, partie lancée par l'interface, sauvegarde relue) : Facile à
  350 s de jeu — humain intact (hôtel de ville, 4 unités), IA en période
  de l'extension payée, chantiers en cours à progression saine ;
  Normal — IA période de l'extension, 7 maisons, 3 stockages,
  caserne/archerie/écurie, tours, muraille construite par villageois
  (11–33 segments selon la civilisation), fermes, marché, relais perses,
  33–40 unités par IA, humain inactif éliminé vers 457 s, aucune erreur.
- Lot D : `tests/civarion.test.cjs` **36 PASS, 0 FAIL** (28 lots A/B/C +
  8 lot D : constantes `bugs`, aimantation segment construit/fondation/
  pas à côté/ennemi, orientation 2 axes + bout de mur + coin + manuel +
  aimanté prioritaire, produire-annuler 20 fois zéro ressource créée
  (prix recalculé +10 %, population pleine, arrondis), démolition jamais
  plus que payé, sélection bâtiment terminé prioritaire (hôtel de ville
  endommagé, ferme, chantier/ennemi exclus), chaînes anti-régression,
  jsdom bouton Orientation auto → axe X → annulation, ancienne
  sauvegarde réécrite sans prix payé de file puis rechargée).
  Rejouabilité : `patch.py → patch_gameplay.py → patch_hud.py →
  patch_ai.py → patch_bugs.py` depuis `index.orig.html` : OK (ancres
  uniques). Syntaxe : `node --check` sur les 4 scripts extraits : OK.
- Non testés : iPhone/Safari réel (dont zones sûres minimap dans les deux
  rotations, double toucher au doigt, tailles tactiles du lot B), fluidité
  6 joueurs à 150 de population, partie complète jusqu'à victoire
  merveille ou fin Prestige sur appareil, équilibrage ressenti du lot C
  contre un joueur actif, aimantation/orientation de porte et sélection
  de bâtiment au doigt en partie réelle (lot D).

## Lot E — corrections après test téléphone

### 1. Bouton informations civilisation — fait
Cause racine : classes Tailwind du lot B absentes du CSS précompilé, bouton
sans taille ni position réelles. CSS dédié : 44×44 px à l'intérieur de la
case (marge 6 px), cercle contrasté, aria « Informations sur la
civilisation … (sans sélectionner) », case réservant 56 px à droite,
aucun chevauchement, 6 civilisations, deux rotations (jsdom 844×390 et
390×844 : fiche ouverte sans changer la sélection, reste de la case
sélectionne). Contrôle visuel iPhone réel restant.

### 2. Carte carrée, minimap carrée, HUD bas — fait, partiel assumé
Audit : carte déjà carrée en tuiles (84/108/132/164), minimap 360×194,
départs asymétriques, boutons 20–44 px physiques sur téléphone.
Après : libellés 84×84…164×164 surface inchangée, départs symétriques
exactes (plaines rotation 180°, côte miroir), ressources de départ en
nombre égal garanti, passages BFS vérifiés 4 tailles × 3 cartes,
ancienne sauvegarde non carrée conservée sans déformation (dimX/dimY).
Minimap carrée 360×360 design, losange centré 332×166, fond transparent
sans rectangle noir, labels N/E/S/O, clip-path losange, toucher-glisser
inverse exacte (aller-retour coins/centre 1e-9, carré et non-carré),
rouge persistant, rose nourriture, merveille chantier conservés.
HUD bas : zone réservée bas-droite, grille jamais sous la minimap,
bandeau adaptatif 2 rangées boutons ≥44 px physiques, villageois
pages 1-2 + Suite/Retour toujours visibles, constantes nommées.
Écrans paysage (bandeau design / bouton physique) : 667×375 → 188/44,3 ;
740×360 → 172/44,5 ; 852×393 → 152/44,6 ; 932×430 → 146/46,6 ;
1024×768 → 146/51,2. Avant : bandeau 141, rangées 31–44 et 20–28 px.
Partiel : boutons hors bandeau bas non retravaillés, zones bâtiment plus
de défilement, ressources fixes sans symétrie globale, archipel
asymétrique, labels N/E/S/O petits en physique, clip-path Safari à
valider au doigt.

### 3. Bâtiments souvenir — fait, partiel assumé
Ennemi/neutre rencontré visible hors champ sombre désaturé, instantané
figé (PV, avancement, ferme, orientation, période), sans barre PV,
construit hors de vue invisible jusqu'à observation, retour = réalité,
détruit hors de vue = souvenir jusqu'à revérification, unités jamais,
alliés directs, merveille inchangée, id négatif non sélectionnable ni
cible, minimap rouge persistant, sauvegarde champ `seen`
rétrocompatible, reconstruction ancienne sauvegarde depuis l'exploré,
tick brouillard 0,22 s (~0,25 ms/600 souvenirs).
Partiel : Safari iOS <18 ignore ctx.filter (assombri seulement),
reconstruction peut révéler un bâtiment construit hors de vue dans
l'exploré, projectiles visibles dans le brouillard inchangés.

### 4. Défense HUD — fait
Aucune armure plate ni défense mêlée/flèches séparée pour unités :
réductions multiplicatives réelles (armure ×0,85, armure archer ×0,85,
discipline romaine ×0,85). Affichée à côté dégâts/portée pour toute
unité seule (24 types, guérisseur compris) : 0 % / −15 % / −27,75 %.
Tour/château : mêlée −15 % · flèches −30 %. Phrase de formule dans
l'aide. Vulnérabilités selon attaquant exclues du % et documentées.
Sélection multiple sans ligne défense (existant).

### Tests lot E
Ancres exactes 60 + 14, syntaxe 4 scripts, fonctions pures, jsdom deux
rotations, simulations layout 5 écrans, minimap, cycle souvenir complet,
génération BFS. Suite dépôt relancée. Non testé : iPhone/Safari réel au
doigt, partie complète, défense tour/bonus actif en partie réelle,
fluidité 6 joueurs 150 pop.

## Lot F — corrections après test iPhone (PR9-F)

Repère visible « PR9-F » sous le titre du menu (anti-cache raccourci).

### 1. Fiche civilisation cachée derrière le menu — fait
Cause racine : la fiche utilisait la classe `z-50`, absente du CSS
Tailwind précompilé (même famille que le bug lot E) ; sans z-index,
le menu (z-30) et l'overlay pause (z-40, rendu après) la recouvraient,
et elle n'apparaissait qu'au lancement quand le menu se démontait.
Correctif : classe dédiée `.cv-civ-overlay` (position absolue plein
écran, z-index 120, fond assombri), `.z-50` définie au passage,
fermeture ✕ / Fermer / toucher hors fiche, sélection inchangée,
fiche fermée et réinitialisée au lancement et à la reprise.
Autres fenêtres vérifiées : menu z-30, pause/save/load z-40,
aide/diplomatie dans ces overlays, fin de partie z-30 — toutes
sous la fiche (120) et au-dessus du jeu.

### 2. Couleurs et dessins des fiches — fait
Légende en haut de chaque fiche : ▲ vert = Bonus, ▼ rouge = Malus,
★ jaune = Clé de la nation. Cartes teintées, titres et chiffres à la
couleur de la ligne (verts/rouges/jaunes foncés lisibles, pas de fluo),
libellé + dessin sur chaque ligne (pas la couleur seule). Doctrine,
unité/bâtiment unique, héros et merveille en Clé. Effet mixte séparé :
Grecs, bonus Athènes et bonus Sparte en vert, « technologies plus
chères » de Sparte en rouge.

### 3. Minimap trop haute — fait
Cause : ancrage sur la boîte carrée 360×360, losange centré
verticalement, pointe basse à ~74 % de la boîte : 56 à 86 px
physiques de vide sous le losange selon l'écran. Correctif : ancrage
sur la pointe basse visible, constante `bottomGapPx: 8` (design),
soit 4,2 à 6,4 px physiques du bord bas du HUD ; boîte descendue
(bottom −89 px design), taille inchangée, clip-path losange inchangé
(coins transparents non bloquants, toucher caméra exact inchangé).
Mesures (pointe basse / pointe haute depuis le bas, px physiques) :
667×375 : 55,7→4,2 / 142,2→91,1 ; 740×360 : 61,8→4,6 / 157,8→101,1 ;
852×393 : 71,2→5,3 / 181,7→116,4 ; 932×430 : 77,9→5,8 / 198,6→127,6 ;
1024×768 : 85,6→6,4 / 218,4→140,0. Boutons ≥44 px physiques inchangés.

### Tests lot F
Suite dépôt : 40 PASS, 0 FAIL (dont scénario jsdom : 6 fiches
ouvertes/fermées ✕/Fermer/hors fiche, z-index calculé 120, légende,
malus Sparte, sélection inchangée, aucune fiche au démarrage,
minimap bottom −89 px, ancienne sauvegarde rechargée).
Non testé : doigt réel iPhone raccourci plein écran et Android,
rendu visuel des couleurs et de la descente minimap sur appareil.


# C2 — Unités, comportements, IA (depuis main 42defac, PR9-F)

## Lot A — identité visuelle (repère C2-A) — fait, à valider au doigt
Audit : hoplite dessiné comme fantassin, shieldman/garde/archerPlus sans
silhouette propre, cavalerie/cataphracte sans bouclier, fantassin avec
bouclier ovale dès la Période primaire, défense affichée −27,75 %.
Correctifs branchés dans le canvas (`__cvUnitIdentity`, appelé après le
dessin de chaque unité) : fantassin épée + bouclier seulement période ≥1
(plume dès période 2), archer arc court + carquois simple, archer renforcé
arc long + grand carquois + plume dorée + bordure d'armure, hoplite longue
lance + bouclier rond équipe + crête, shieldman grand bouclier équipe,
garde bouclier sombre/or + lance verticale + plume, éclaireur lance légère
+ bandeau équipe (aucun bouclier, période primaire), cavalerie lourde
bouclier équipe + lance à pennon, cataphracte bouclier doré à centre équipe
+ caparaçon légèrement doré + plume, archers montés arc + carquois + selle
équipe, char arc + roue dorée, éléphants tour/bannière équipe (dorée pour
l'éléphant d'attaque), catapulte bras + roue équipe, baliste traverse,
guérisseur auréole + bandeau, villageois écharpe équipe, héros rayons
dorés, navires bande équipe sur voile/coque. Technologies bronze/forge/
armure : reflet d'arme/plume supplémentaires.
Boucliers : aucune unité de Période primaire n'en porte (fantassin corrigé,
description « petit bouclier » retirée, identifiant inchangé, aucun nom
d'unité primaire ne contient « bouclier », donc aucun renommage) ; unité
nommée bouclier, cavalerie lourde et cataphracte en portent un visible.
Cataphracte défense : avant 0,0 % ; après −10,5 % mêlée et flèches
(facteur 0,895 = 70 % des −15 % de l'armure du fantassin à grand bouclier),
constantes `c2.cataphractDefense*`, appliquée dans les dégâts subis et
l'affichage. Valeurs : `__cvFormat1` partout (défense, dégâts, portée,
vitesse ajoutée au HUD, tour, château, ratio Prestige) : un dixième,
virgule française, ex. 7,2 ; PV et coûts entiers inchangés.
Classes d'interface nouvelles : aucune (canvas + texte), donc aucun risque
de classe absente du CSS ; classes HUD existantes vérifiées présentes
(échappées) dans le CSS précompilé.


## Lot B — contrôles et comportements (repère C2-B) — fait, à valider au doigt
Double toucher bâtiment : caserne, archéerie, écurie, temple, port, marché,
atelier, château, tour, hôtel de ville — sélectionne tous les bâtiments
identiques construits du joueur sur la carte (jamais ennemis/alliés, jamais
un autre type), contour de sélection existant sur chacun, HUD « Caserne × 4 »
avec icône du bâtiment, résumé par type, file totale affichée. Production
et recherche en groupe : bâtiment à la file la plus courte
(`__cvShortestQueue`), recherche et changement de période lancés une seule
fois (contrôle global), ralliement appliqué à tout le groupe en conservant
la sélection. Tours : aucun ordre d'attaque manuel de tour n'existe dans le
jeu (audit), donc rien à appliquer en groupe — sans objet, pas inventé.
Un seul bâtiment du type : sélection normale.
Ordre de déplacement : drapeau `__cvMoveOrder` sur l'ordre explicite
(mode Déplacer et déplacement par défaut des non-militaires) ; aggro et
riposte déjà exclues en état move, garde explicite ajoutée ; arrivée =
reprise auto-attaque ; bloqué sans progrès >3 s = arrêt définitif et reprise
du comportement normal ; attaque-déplacement et cible précise inchangés.
Guérisseur : dégâts 0, jamais d'aggro/riposte (types exclus), cible au plus
bas pourcentage de PV dans `healSearchRadius: 10`, portée de soin
`healRange: 4,2`, distance gardée `healKeepDistance: 3,2`, recul si collé,
cible soignée/morte/loin = autre cible puis rapprochement du groupe allié
le plus proche, ordre de déplacement prioritaire sans soigner puis reprise,
lueur de soin entre guérisseur et soigné. Montant/rythme inchangés
(11 PV/s, ×1,42 avec Ferveur).


## Lot C — équilibrage et audit IA (repère C2-C)
Formule : coût pondéré or=1,25 ; IP brut = √(PV effectifs × DPS),
IP tactique = IP × (1+0,04×(portée−1) si distance) × √(vitesse/3) borné
[0,8 ; 1,25]. Plafonds IP tactique/100 coût retenus par période :
Primaire 38, Extension 36, Découvertes 34, Apogée 32 — une unité tardive
gagne en densité par population, pas en rentabilité brute illimitée.
Corrections bornées appliquées (≤15 %) : archerPlus et mountedArcher
ajoutés à la liste anti-héros ×1,55 (avant ×0,55, incohérence) ;
warElephant dégâts 7→8 (+14,3 %) ; mountedArcher PV 85→95 (+11,8 %) ;
elephantWar nourriture 160→180 (+12,5 % sur cette ressource) ;
galley dégâts 14→13 (−7,1 %). Héros, guérisseur, siège, uniques jugés
séparément, identité des civilisations préservée. Simulations Lanchester
coût égal ≈1000 et population égale 20 vs fantassin/archer/cavalier et
contre bâtiments : voir tableau ci-dessous (audit complet) ; limites :
collisions, kite, zone, soin, terrain non modélisés.

## 2. Liste complète des unités (24)

Périodes : 0 Primaire, 1 Extension, 2 Découvertes, 3 Apogée. DPS = dégâts effectifs (héros ×0,65, `warElephant` ×0,85 vs unités) ÷ rythme, **hors** facteur période et technos (ils s'appliquent ensuite, §1).

| id | Nom affiché (élite Apogée) | Rôle | Coût | PV | Dégâts brut→eff. | Rythme | DPS | Portée | Vitesse nom./eff. | Défense (base + technos/vulnérabilités) | Pop | Prod. | Période | Technos requises / liées | Bâtiment |
|---|---|---|---|---:|---|---:|---:|---:|---|---|---:|---:|---|---|---|
| `villager` | Villageois | Civil/éco | 50 nourr. | 30 | 3→3 | 1,05 s | 2,86 | 0,9 | 2,6 / 2,11 | 0 % | 1 | 9 s | Primaire (0) | aucune ; liées : `roue` vitesse +21 % | Hôtel de ville |
| `scout` | Éclaireur | Éclaireur | 60 nourr. | 75 | 5→5 | 1,05 s | 4,76 | 0,9 | 4,6 / 3,73 | 0 % | 1 | 10 s | Primaire (0) | aucune ; liées : `sang` PV +21 % (prod.), `fer` vitesse +15 % | Hôtel de ville + Écurie |
| `swordsman` | Fantassin (Légionnaire) | Infanterie | 60 nourr. + 20 or | 95 | 10→10 | 1,05 s | 9,52 | 0,95 | 2,9 / 2,35 | 0 % ; armure −15 % si `armure` | 1 | 11 s | Primaire (0) | aucune ; liées : `bronze` dégâts +18 %, `armure` −15 % subis, `forgeArmes` +12 % | Caserne |
| `archer` | Archer (Archer composite) | Archer pied | 40 nourr. + 30 bois | 60 | 8→8 | 1,5 s | 5,33 | 5,2 | 3 / 2,43 | 0 % ; −15 % si `armureArcher` | 1 | 11 s | Extension (1) | aucune ; liées : `arc` dégâts +18 %/portée +0,6, `armureArcher` −15 %, `forgeArmes` +12 % | Archerie |
| `cavalry` | Cavalier armé | Cavalerie mêlée | 70 nourr. + 70 or | 130 | 12→12 | 1,05 s | 11,43 | 0,95 | 4,4 / 3,56 | 0 % | 1 | 14 s | Extension (1) | aucune ; liées : `sang` PV +21 % (prod.), `fer` vitesse +15 %, `forgeArmes` +12 % | Écurie |
| `priest` | Guérisseur | Soutien | 110 or | 55 | 0→0 | — | 0 | 4,2 | 2,7 / 2,19 | 0 % | 1 | 14 s | Découvertes (2) | aucune ; liées : `ferveur` soins +42 % | Temple |
| `fishing` | Bateau de pêche | Civil naval | 75 bois | 90 | 0→0 | — | 0 | 0,9 | 3,4 / 2,75 | 0 % | 1 | 12 s | Extension (1) | aucune ; liées : `coque` PV +24 % (prod.), `filet/chalutier/pecheHauturiere` pêche | Port |
| `galley` | Galère de guerre (Trirème) | Naval combat | 110 bois + 50 or | 210 | 14→14 | 1,05 s | 13,33 | 5,6 | 3,8 / 3,08 | 0 % | 1 | 16 s | Extension (1) | aucune ; liées : `coque` PV +24 %, `galereLourde`+`trireme` PV/dégâts/portée, `forgeArmes` +12 % | Port |
| `transport` | Bateau de transport | Transport naval | 120 bois | 240 | 0→0 | — | 0 | 0,9 | 3,2 / 2,59 | 0 % | 1 | 15 s | Extension (1) | aucune ; liées : `coque` PV +24 %, `transportRenforce` PV +18 %/vitesse +9 % | Port |
| `merchant` | Bateau marchand | Commerce naval | 100 bois + 30 or | 170 | 0→0 | — | 0 | 0,9 | 3,9 / 3,16 | 0 % | 1 | 14 s | Extension (1) | aucune ; liées : `coque` PV +24 %, `voilesMarchandes` or/vitesse | Port |
| `cart` | Charrette marchande | Commerce terrestre | 80 bois + 20 or | 110 | 0→0 | — | 0 | 0,9 | 3,1 / 2,51 | 0 % | 1 | 12 s | Extension (1) | aucune ; liées : aucune directe (`fer` non : pas dans Af) | Marché |
| `catapult` | Catapulte | Siège zone | 160 bois + 60 or | 150 | 48→48 | 3,2 s | 15 | 8,2 | 1,55 / 1,26 | 0 % | 2 | 20 s | Découvertes (2) | aucune ; liées : `torsion` dégâts +21 %, `forgeArmes` +12 % | Atelier de siège |
| `ballista` | Baliste | Siège anti-unités | 120 bois + 40 or | 130 | 20→20 | 1,9 s | 10,53 | 7,2 | 1,9 / 1,54 | 0 % | 2 | 16 s | Découvertes (2) | aucune ; liées : `torsion` dégâts +21 %, `forgeArmes` +12 % | Atelier de siège |
| `hoplite` | Hoplite | Infanterie unique | 70 nourr. + 30 or | 135 | 12→12 | 1,05 s | 11,43 | 1,35 | 2,8 / 2,27 | 0 % ; armure −15 % si `armure` | 1 | 13 s | Extension (1) | Grecs uniquement ; liées : `bronze` +18 %, `armure` −15 %, `forgeArmes` +12 % | Caserne |
| `chariot` | Char de guerre | Cavalerie distance unique | 90 bois + 60 or | 150 | 11→11 | 1,05 s | 10,48 | 4,6 | 4,5 / 3,65 | 0 % | 1 | 15 s | Découvertes (2) | Égyptiens uniquement ; liées : `fer` vitesse +15 %, `forgeArmes` +12 % (pas `arc`) | Écurie |
| `horseArcher` | Archer à cheval | Cavalerie distance unique | 60 nourr. + 60 or | 105 | 9→9 | 1,05 s | 8,57 | 5 | 4,7 / 3,81 | 0 % | 1 | 14 s | Découvertes (2) | Perses uniquement ; liées : `fer` vitesse +15 %, `forgeArmes` +12 % (pas `arc`) | Écurie |
| `elephantWar` | Éléphant de guerre | Cavalerie lourde unique | 160 nourr. + 90 or | 420 | 20→20 | 1,05 s | 19,05 | 1,1 | 2,5 / 2,03 | 0 % | 2 | 22 s | Découvertes (2) | Carthaginois uniquement ; liées : `fer` vitesse +15 %, `forgeArmes` +12 % (pas `sang`) | Écurie |
| `hero` | Héros colossal — nom par civ. : Colosse de Mars / Héraclès colossal / Sphinx géant vivant / Gardien ailé colossal / Colosse de Baal / Cernunnos, dieu cornu | Héros | 1800 nourr. + 1500 or | 6800 | 135→87,75 | 1,05 s | 83,57 | 1,7 | 1,45 / 1,17 | ×0,55 subis (défaut) ; ×1,55 vs archer/horseArcher/chariot/siège/galley ; ×1,6 vs hero | 5 | 45 s | Apogée (3) | aucune ; liées : `forgeArmes` +12 % ; 1 par partie | Temple |
| `mountedArcher` | Archer à cheval | Cavalerie distance | 70 nourr. + 50 or | 85 | 9→9 | 1,05 s | 8,57 | 5 | 4,6 / 3,73 | 0 % ; ×1,35 subis vs archer/archerPlus/cavalry/cataphract | 1 | 14 s | Apogée (3) | aucune ; liées : `arc` dégâts +18 % (sans portée), `fer` vitesse +15 %, `forgeArmes` +12 % (pas `armureArcher`) | Archerie |
| `warElephant` | Éléphant d'attaque | Tank | 220 nourr. + 120 or | 980 | 7→5,95 | 1,05 s | 5,67 | 1,15 | 1,9 / 1,54 | 0 % ; ×1,5 subis vs archer/mountedArcher/horseArcher/hero | 3 | 24 s | Apogée (3) | aucune ; liées : `fer` vitesse +15 %, `forgeArmes` +12 % (pas `sang`) | Écurie |
| `garde` | Garde du château | Infanterie élite | 90 nourr. + 70 or | 190 | 17→17 | 1,05 s | 16,19 | 1 | 3 / 2,43 | 0 % ; armure −15 % si `armure` | 1 | 16 s | Apogée (3) | aucune ; liées : `bronze` +18 %, `armure` −15 %, `forgeArmes` +12 % | Château |
| `shieldman` | Fantassin à grand bouclier | Infanterie lourde | 80 nourr. + 50 or | 185 | 13→13 | 1,05 s | 12,38 | 0,95 | 2,55 / 2,07 | 0 % ; armure −15 % si `armure` | 1 | 15 s | Découvertes (2) | aucune ; liées : `bronze` +18 %, `armure` −15 %, `forgeArmes` +12 % | Caserne |
| `archerPlus` | Archer renforcé | Archer pied | 55 nourr. + 45 bois + 25 or | 82 | 12→12 | 1,05 s | 11,43 | 5,9 | 3 / 2,43 | 0 % ; −15 % si `armureArcher` | 1 | 14 s | Découvertes (2) | aucune ; liées : `arc` dégâts +18 %/portée +0,6, `armureArcher` −15 %, `forgeArmes` +12 % | Archerie |
| `cataphract` | Cataphracte doré | Cavalerie lourde | 150 nourr. + 170 or | 330 | 25→25 | 1,05 s | 23,81 | 1,05 | 3,35 / 2,71 | 0 % ; ×1,45 subis vs siège/hero | 2 | 22 s | Apogée (3) | aucune ; liées : `fer` vitesse +15 %, `forgeArmes` +12 % (pas `sang`) | Écurie |

Notes de lecture : `priest` (Guérisseur) portée 4,2 = portée de soin. Civils/commerce/transport : `fishing` pêche, `transport` embarque 5 unités terrestres, `merchant`/`cart` commerce (revenu croissant avec la distance). `scout` produit aussi à l'écurie malgré `from:"tc"`.

## 3. Indice de puissance documenté

- **Coût pondéré** : nourriture/bois/pierre = 1, or = 1,25. Justification : au marché, vendre 100 d'une ressource rapporte 70 or et acheter 100 coûte 100 or au cours initial ; l'or vaut donc entre 1,0 et ≈1,43, on prend le milieu. Le coût brut (somme simple) est donné pour contrôle ; les classements ci-dessous ne changent pas si l'or vaut 1,0 ou 1,43, sauf écarts < 5 %.
- **IP brut = √(PV × DPS effectif)**. C'est l'indice de Lanchester : à nombre égal, la force d'une masse croît comme le produit PV totaux × DPS totaux ; la racine ramène à une échelle « par unité ». Il récompense l'équilibre PV/dégâts et pénalise les extrêmes (tank sans dégâts, canon de verre).
- **IP tactique = IP brut × facteur portée × facteur vitesse**, avec portée : 1 en mêlée, `1 + 0,04×(portée−1)` à distance (archer 5,2 → ×1,17 ; catapulte 8,2 → ×1,29) ; vitesse : `√(vitesse/3)` borné [0,8 ; 1,25]. Facteurs volontairement bornés : ils servent à vérifier que portée/mobilité compensent un IP brut faible, pas à créer un second classement arbitraire.
- **Ratios** : IP pour 100 de coût pondéré (efficacité économique), IP tactique pour 100, IP par population (densité, plafond 150), IP par seconde de production (débit d'un bâtiment). Hors indice : zone, soin, commerce, transport, exploration, contre-multiplicateurs — traités séparément (§6–§7).

| id | Coût brut / pondéré | IP brut | IP tactique | IP /100 coût | IP tact. /100 coût | IP /pop | IP /s prod. |
|---|---:|---:|---:|---:|---:|---:|---:|
| `hoplite` | 100 / 107,5 | 39,3 | 37,9 | 36,5 | 35,3 | 39,3 | 3,02 |
| `swordsman` | 80 / 85 | 30,1 | 29,6 | 35,4 | 34,8 | 30,1 | 2,73 |
| `shieldman` | 130 / 142,5 | 47,9 | 44,1 | 33,6 | 31 | 47,9 | 3,19 |
| `elephantWar` | 250 / 272,5 | 89,4 | 81,6 | 32,8 | 30 | 44,7 | 4,07 |
| `scout` | 60 / 60 | 18,9 | 23,4 | 31,5 | 39 | 18,9 | 1,89 |
| `garde` | 160 / 177,5 | 55,5 | 55,5 | 31,2 | 31,2 | 55,5 | 3,47 |
| `galley` | 160 / 172,5 | 52,9 | 70,5 | 30,7 | 40,9 | 52,9 | 3,31 |
| `archer` | 70 / 70 | 17,9 | 20,9 | 25,6 | 29,8 | 17,9 | 1,63 |
| `cavalry` | 140 / 157,5 | 38,5 | 46,7 | 24,5 | 29,6 | 38,5 | 2,75 |
| `cataphract` | 320 / 362,5 | 88,6 | 93,7 | 24,5 | 25,8 | 44,3 | 4,03 |
| `chariot` | 150 / 165 | 39,6 | 55,5 | 24 | 33,7 | 39,6 | 2,64 |
| `archerPlus` | 125 / 131,2 | 30,6 | 36,6 | 23,3 | 27,9 | 30,6 | 2,19 |
| `horseArcher` | 120 / 135 | 30 | 43,5 | 22,2 | 32,2 | 30 | 2,14 |
| `ballista` | 160 / 170 | 37 | 36,9 | 21,8 | 21,7 | 18,5 | 2,31 |
| `hero` | 3300 / 3675 | 753,8 | 603,1 | 20,5 | 16,4 | 150,8 | 16,75 |
| `mountedArcher` | 120 / 132,5 | 27 | 38,8 | 20,4 | 29,3 | 27 | 1,93 |
| `catapult` | 220 / 235 | 47,4 | 48,9 | 20,2 | 20,8 | 23,7 | 2,37 |
| `warElephant` | 340 / 370 | 74,5 | 59,6 | 20,1 | 16,1 | 24,8 | 3,11 |
| `villager` | 50 / 50 | 9,3 | 8,6 | 18,5 | 17,2 | 9,3 | 1,03 |
| `priest`, `fishing`, `transport`, `merchant`, `cart` | — | 0 (pas de dégâts) | — | — | — | — | — |

Lecture : l'efficacité économique **décroît avec les périodes** (fantassin 35,4 → garde 31,3 ; archer 25,6 → archer renforcé 23,3 ; cavalier 24,5 → cataphracte 24,5 mais pop 2) pendant que la densité par population **croît** (30 → 39 → 48 → 55 pour l'infanterie). C'est une progression cohérente et lisible : on paie plus cher par point de puissance, on gagne de la puissance par place de population. Il ne faut donc pas exiger la parité coût égal entre périodes (§5 le confirme : presque tout perd contre le fantassin à coût égal, presque tout le bat à population égale).


### Avant / après des corrections
| Unité | Avant | Après | Écart |
|---|---|---|---:|
| warElephant | dégâts 7, DPS eff. 5,67, IP 74,5 | dégâts 8, DPS eff. 6,48, IP 79,7 | +14,3 % dégâts |
| mountedArcher | PV 85, IP 27,0 | PV 95, IP 28,5 | +11,8 % PV |
| elephantWar | coût 160 nourr.+90 or, IP/100 32,8 | 180 nourr.+90 or, IP/100 ≈30,6 | +12,5 % nourriture |
| galley | dégâts 14, IP tact./100 40,9 | dégâts 13, IP tact./100 ≈38,0 | −7,1 % dégâts |
| archerPlus/mountedArcher vs héros | ×0,55 subis par le héros | ×1,55 | alignement anti-héros |


### Audit IA — partiel chiffré, corrections graves
Constat code + constantes : cibles villageois [20,36,54,72], armée
[8,22,42,68] par période, récolte rayon 30, contre-composition seulement
observée rayon 12, expansion 13–42, défense rayon 15, marché lot 100 avec
réserve, périodes au plus tôt par difficulté, Facile sans offensive avant
360 s. Simulation jsdom du dépôt (14 s réelles, partie lancée) : l'IA bâtit
par chantier (jamais instantané), villageois en récolte/retour/construction,
minuteurs sauvegardés. Non fait honnêtement : simulations multi-graines /
multi-civilisations / miroir complètes jusqu'à fin de partie et mesures
temps de période, banque, valeur d'armée sur partie longue — à mesurer en
partie réelle ; ne pas déclarer l'IA validée sur ce point.
Correction grave appliquée : le guérisseur IA envoyé en offensive visait
la cible ennemie +2 cases (suicidaire, au contact) ; il rejoint désormais
la première unité de son armée et soigne depuis le groupe (lot B).
Reste imparfait : composition IA partiellement aléatoire (contre dilué),
escorte du siège non dédiée, retraite/regroupement limités, éclairage et
portes/murs à valider en partie longue. Aucune triche ajoutée, mêmes règles.


## Lot D — finition (repère C2-D) — fait, à valider au doigt
Oiseaux : groupes de 3 à 7, plafond 7, passage toutes les 18 à 42 s,
battement d'ailes, ombre légère au sol, purement décoratifs (canvas
écran, non sélectionnables, absents de la minimap, aucun effet ni son),
absents des menus, de la pause et de la fin de partie (`started && !over
&& !paused`). Constantes `c2.birds`.
Fin de partie : overlay dédié `.cv-end-overlay` z-index 130 et bandeau bas
`.cv-end-hidden` (visibility hidden + pointer-events none) dès `over` —
bandeau, minimap, boutons et file de production masqués et non touchables,
victoire, défaite et Prestige (même overlay), deux rotations. Classes
dédiées définies dans le CSS du jeu, vérifiées par test.
