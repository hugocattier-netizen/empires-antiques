# Civarion — RTS tactile

Stratégie en temps réel dans l'Antiquité, pensée pour le tactile (paysage) :
récoltez, bâtissez votre cité, traversez les périodes — Période primaire,
Période de l'extension, Période des découvertes, Apogée — et détruisez les
hôtels de ville adverses, quelque part dans le brouillard.

Un seul fichier `index.html` (bundle React minifié, sauvegardes locales,
plein écran). Six civilisations avec doctrines, diplomatie et équipes,
héros divin unique par partie, merveille à tenir 10 minutes, guérisseurs,
population maximale 150 par joueur, et mode Prestige : vous seul, sans
allié, contre 1 à 5 IA, avec score dominé par le temps et meilleur score
local par configuration.

Menu et paramètres en pleine page, fiches civilisations derrière le
bouton « ? », file de production au-dessus du bandeau bas, minimap
agrandie à coins arrondis avec bâtiments ennemis découverts en rouge
persistant dans le brouillard.

Portes de muraille aimantées sur vos segments (construits ou fondations,
orientation automatique, aperçu vert/rouge ; porte seule : orientation
choisie ou déduite des murs voisins), annulation de file remboursée
exactement au prix payé, et toucher simple sur un bâtiment terminé =
sélection, même villageois déjà sélectionné.

L'IA joue avec les mêmes règles que vous (coûts, construction par
villageois, files, population 150, changement de période payé) : la
difficulté ne change que la qualité et la rapidité de ses décisions.
En Facile, aucune attaque offensive avant 6 minutes. Vos militaires sans
ordre attaquent les soldats ennemis d'abord, puis les autres unités, les
tours et le château, puis les autres bâtiments.

Audit, constantes d'équilibrage, d'interface, d'IA et de correctifs, tableau des
technologies et formule Prestige : voir `docs/AUDIT-CIVARION.md`. Tests :
`tests/civarion.test.cjs` (Node + jsdom).

Aperçu jouable de la branche de travail (à jour à chaque lot, sauvegardes
de cette origine séparées de GitHub Pages) :
https://raw.githack.com/hugocattier-netizen/empires-antiques/feature/civarion-unites-comportements-ia/index.html
