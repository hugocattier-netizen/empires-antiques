# src/audio — audio

## Ce qui est ici aujourd'hui

Rien, à part ce README. Aucun code audio n'a encore été extrait, et il
n'y a aucun fichier audio dans le dépôt.

## Ce qui est encore dans le bundle

Tout l'audio vit dans `src/moteur/bundle.js` (minifié) : sons et musiques
générés par WebAudio (`AudioContext`), enchaînement des musiques, effets
d'interface et de combat. Aucune ressource externe n'est chargée.

## Plan d'extraction

1. Repérer les fonctions `AudioContext` et les extraire en un module
   `audio.js` avec la même API d'appel que le bundle utilise.
2. Vérifier sur iPhone réel : le déverrouillage audio iOS (geste
   utilisateur) est fragile et ne se prouve pas en harness.
3. Ne rien changer aux timbres ni aux volumes pendant l'extraction.

C'est un bon candidat d'extraction précoce : surface d'appel petite,
état presque nul — à condition de tester sur l'appareil de Hugo.
