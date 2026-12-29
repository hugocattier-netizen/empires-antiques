# Audit préparation multijoueur — Empires Antiques

Audit statique du bundle publié (`index.html`, noms identiques dans la version
déminifiée). Aucun réseau, aucun serveur, aucun compte dans cette étape.
Solo inchangé : cette PR n'ajoute que le socle `src/multijoueur/`, ses tests
et cette documentation ; `index.html` n'est pas modifié.

## Réponses aux cinq questions

### 1. Où le tactile modifie-t-il directement la simulation ?
Partout, sans couche de commande. Les handlers canvas (`onPointerDown/Move/Up`)
interprètent le tap puis écrivent immédiatement dans l'état et les entités,
entre deux frames : ordre carte central (état, cible, destination, formation,
point de ralliement), construction (pose, paiement, villageois en chantier),
murs, routes, production, avancement d'âge, technologies, marché, tribut,
rupture d'alliance, halte, cloche, démolition, embarquement, pause.
L'hypothèse « joueur = équipe 0 » est pervasive (109 occurrences dans le
composant principal) : un ordre distant pour une autre équipe ne peut pas
être rejoué tel quel.
Restent locaux, à ne jamais transmettre : sélection, caméra, zoom, mode de
commande, placement en cours, brouillard affiché, musique.

### 2. Où le hasard global est-il utilisé dans la simulation ?
119 `Math.random` dans le jeu : **26 en simulation** (17 dans l'IA : choix
d'actions, doctrine, mélanges, placement, vagues ; 6 animaux ; 2 exploration
éclaireur ; 1 routes romaines), 87 visuels (particules, secousses), 5 audio,
1 méta. La génération de carte utilise déjà un RNG à graine déterministe
(prouvé par test), mais son état n'est ni dans l'état de partie ni sauvegardé,
et chaque apparition d'unité le consomme pour un paramètre visuel.
Remplacer globalement `Math.random` par un RNG à graine désynchroniserait :
le nombre de particules dépend du framerate, des effets réduits et de la
caméra. Il faut patcher les 26 sites de simulation, pas le global.

### 3. La simulation dépend-elle des FPS ou du temps réel ?
Oui. Boucle unique : dt variable plafonné à 0,05 s, aucun accumulateur, aucun
tick fixe. Déplacement, dégâts, récolte et cooldowns intègrent ce dt ; le
budget de pathfinding est remis à chaque frame (deux fois plus de calculs de
chemin par seconde à 120 Hz qu'à 60 Hz) ; les timers internes (IA, brouillard,
doctrines, réseau routier) perdent leur dépassement. Point favorable : l'IA
n'a aucun timer mural, elle avance au dt de simulation.

### 4. Les identifiants sont-ils stables et uniques ?
Oui en partie saine : compteur unique monotone, jamais réutilisé, références
par id partout, compteur sauvegardé et restauré au-delà du maximum existant.
Limites : pas de validation des doublons au chargement ; l'ordre des entités
change au rechargement (ressources régénérées d'abord), alors que l'itération
de simulation et les tris à égalité en dépendent — un rechargement n'est pas
neutre pour la suite.

### 5. L'IA donne-t-elle ses ordres par le même chemin que le joueur ?
Non. L'IA mute directement l'état, ne passe jamais par la fonction d'ordre du
joueur, et bénéficie de règles différentes (bâtiments posés déjà construits,
âge gratuit à temps fixe). Elle est codée pour l'équipe 1 et généralisée aux
autres équipes par échange physique des équipes dans tout l'état, procédé
fragile. Helpers partagés : paiement, file de production, pose de bâtiment,
dégâts, doctrine.

## État et sérialisation
Objet mutable unique, entités à champs dynamiques, ensembles et cartes,
fonctions attachées, globaux hors état : une seule partie par page, pas
d'instance isolable telle quelle. La sauvegarde existante est compacte et
perd de l'information (arrondis, cooldowns, chemins, projectiles, particules,
état RNG) : resynchronisation grossière possible, snapshot autoritatif non.

## Ce que cette PR livre
Socle autonome et testé, cible du branchement : RNG à graine propre à la
partie avec fork d'affichage séparé ; couche d'ordres
`{type, joueur, tick, params}` à tri canonique, humain et IA par le même
chemin ; simulation à pas fixe découplée de l'affichage ; état sérialisable
et empreinte de contrôle ; enregistrement de rejeu
`{graine, config, ordres}` reproduisant la même empreinte finale.
14 tests, 14 réussis : déterminisme à intervalles et en fin, rejeu conforme,
altération détectée, hasard d'affichage sans effet, sérialisation reprise à
mi-partie, validation des ordres. Détail : `docs/SOCLE-MULTIJOUEUR.md`,
lancer `node --test "tests/*.test.mjs"`.

## Ce qui empêche encore le déterminisme parfait, et l'effort estimé
1. **Branchement au bundle** : l'état vit dans un composant React minifié,
   sans fonction de pas isolée. Patchs chirurgicaux par ancres uniques
   possibles (boucle pour le tick fixe, 26 sites RNG, fonctions d'ordre),
   mais chaque patch est fragile à la régénération du bundle.
   Effort : tick fixe seul, petit ; RNG simulation, moyen ; ordres paramétrés
   par équipe, le gros morceau.
2. **Paramétrage d'équipe des ordres** : lever l'hypothèse équipe 0 dans la
   zone ordres. Effort : élevé sans sources, moyen avec.
3. **IA émettrice d'ordres** : la faire produire des ordres cadencés par tick
   au lieu de muter, et pouvoir la désactiver par slot humain. Effort : moyen
   une fois tick et RNG fixés ; elle devient alors déterministe sans réécriture
   complète.
4. **Flottants inter-moteurs** : les opérations de base sont sûres, les
   fonctions transcendantes (sin, cos, atan2, hypot) ne sont pas garanties
   bit à bit entre moteurs JS. À prouver par test inter-appareils ; sinon
   virgule fixe sur les chemins concernés. Effort : incertain, test d'abord.
5. **Ordre des entités et tris** : tie-breaks par id partout, ordre stable au
   chargement. Effort : petit à moyen.
6. **Empreinte pleine précision** triée par id, tous les N ticks. Effort : petit.

## Avis : lockstep déterministe ou serveur autoritaire, pour ce code précis
**Lockstep déterministe, à terme.** Arguments : génération déjà à graine,
IA sans timer mural, ordre d'exécution fixe, identifiants monotones ; le
1 contre 1 n'échange que des ordres, donc aucun serveur de simulation à
héberger ni à payer, cohérent avec aucun compte et coût zéro ; le rejeu et
l'empreinte servent aussi au solo (débogage, vérification).
Le serveur autoritaire éviterait tick fixe et RNG, mais exigerait un snapshot
fidèle que la sauvegarde actuelle n'est pas, une vue par joueur (brouillard,
sélection soudés à l'équipe 0), et une infrastructure permanente pour un
jeu solo d'abord. Son seul avantage décisif serait l'anti-triche, hors sujet
pour du 1 contre 1 amical.
Condition honnête : le lockstep suppose le branchement ci-dessus terminé et
prouvé par empreintes identiques sur deux appareils réels. Tant que le code
reste un bundle minifié sans sources, ce branchement est le risque principal ;
la dé-minification en modules reste le préalable qui rend tout le reste
raisonnable.
