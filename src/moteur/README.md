# src/moteur — moteur du jeu

## Ce qui est ici aujourd'hui

- `bundle.js` : le bundle React minifié d'origine, extrait **verbatim**
  de l'ancien `index.html` (script n° 2, ~630 Ko). Il contient React,
  le moteur de simulation, le rendu canvas, le HUD, l'IA, les données
  des 6 civilisations, l'audio WebAudio et la logique de sauvegarde.
  Le build le réinjecte tel quel dans le template ; le résultat est
  identique à l'octet près à l'ancien fichier unique (sha256 prouvé
  par `npm test`).

## Ce qui est encore dans le bundle

Presque tout. Ce fichier n'est pas du code source : c'est un artefact
minifié, sans noms de variables significatifs. Le découper à la main
sans filet casserait le jeu de façon invisible.

## Plan d'extraction (dans l'ordre)

1. **Filet de sécurité d'abord** : harness de test versionné qui lance
   une partie simulée et compare des empreintes d'état avant/après
   chaque extraction. Sans lui, aucune extraction du bundle.
2. Données (`src/donnees/`) : tables repérables par leurs chaînes
   françaises, valeurs inchangées.
3. Audio (`src/audio/`) : petite surface d'appel, test iPhone requis.
4. État du jeu et simulation, fonction par fonction, en gardant les
   mêmes fréquences de boucle (fluidité 6 joueurs = point sensible).
5. IA (`src/ia/`), puis interface/HUD (`src/interface/`).

Chaque étape doit laisser le jeu jouable et les sauvegardes lisibles.
Tant qu'une étape n'est pas prouvée, le bundle reste la référence.
