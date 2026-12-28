# src/ia — intelligence artificielle

## Ce qui est ici aujourd'hui

Rien, à part ce README. Aucune IA n'a encore été extraite.

## Ce qui est encore dans le bundle

Toute l'IA vit dans `src/moteur/bundle.js` (minifié) : décisions des
joueurs IA par minuteurs, difficulté jusqu'à très difficile, gestion
économique et militaire, diplomatie, et le pathfinding A* 8 directions
qu'elle partage avec le moteur. Elle est entremêlée aux structures
d'état du jeu ; ce n'est pas un module séparable en l'état.

## Plan d'extraction

1. D'abord extraire les données (`src/donnees/`) et stabiliser l'état du
   jeu dans le moteur : l'IA lit et écrit cet état partout.
2. Isoler ensuite les fonctions de décision pures (choix de cible,
   composition d'armée) avec des tests sur états figés.
3. En dernier, les minuteurs et la boucle de décision, en gardant
   exactement les mêmes fréquences : la fluidité à 6 joueurs est un
   point sensible mesuré, pas à dégrader pendant un refactor.

Aucun changement de comportement IA n'est visé par l'extraction.
