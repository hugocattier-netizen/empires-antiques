# src/interface — interface et HUD

## Ce qui est ici aujourd'hui

- `plein-ecran.js` : le script plein écran / repli immersif, extrait
  **verbatim** de l'ancien `index.html` (script n° 1). Il gère le plein
  écran natif quand le navigateur l'autorise, sinon le remplissage de la
  zone accordée et la réserve `--bottom-padding` pour la barre
  inférieure de l'hôte. Le build le réinjecte tel quel.

## Ce qui est encore dans le bundle

Tout le reste de l'interface vit dans `src/moteur/bundle.js` (minifié) :
HUD React, minimap, panneaux de sélection et de construction, menus,
écran d'accueil et de fin, rendu canvas 2D du terrain et des unités,
gestion tactile (sélection, ordres, pincement pour zoomer). Le CSS,
lui, est dans `src/index.template.html` (Tailwind compilé, verbatim).

## Plan d'extraction

1. Le HUD React ne s'extraira qu'avec le moteur : il lit l'état du jeu
   en continu. D'abord les données et l'état, ensuite les composants.
2. Le rendu canvas peut suivre, fonction par fonction, avec comparaison
   d'images avant/après.
3. Le plein écran, déjà extrait, ne doit pas être « amélioré » au
   passage : son comportement sur l'iPhone de Hugo fait foi.
