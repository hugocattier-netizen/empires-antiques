# src/sauvegardes — sauvegardes

## Ce qui est ici aujourd'hui

- `shim.js` : le shim de stockage, extrait **verbatim** de l'ancien
  `index.html` (script n° 0). Il remplace le stockage Meta AI
  (fetch « actions ») par `localStorage`, pour que les sauvegardes
  vivent dans le navigateur. Le build le réinjecte tel quel, en premier
  script, avant le plein écran et le bundle.

## Ce qui est encore dans le bundle

Le format des sauvegardes lui-même — sérialisation de l'état, emplacements
multiples, chargement, reprise du réseau logistique romain — vit dans
`src/moteur/bundle.js` (minifié). Le shim ne fait que le transport.

## Règles et plan d'extraction

- **Ne jamais casser les sauvegardes existantes** : tout changement de
  format est versionné et migré, l'ancien format reste lisible.
- Le quota `localStorage` silencieux est un bug connu (voir BUGS.md de
  la PR 1) : le corriger est un chantier séparé, avec accord de Hugo,
  pas un effet de bord de ce socle.
- Extraction future : sortir la sérialisation du bundle avec des tests
  aller-retour (sauvegarder, recharger, comparer l'état), y compris
  avec réseau romain actif.
