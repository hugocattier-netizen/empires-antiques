# Empires Antiques

RTS tactile pour iPhone, en paysage, en français, sans clic droit :
6 civilisations (Romains, Grecs, Égyptiens, Perses, Carthaginois,
Gaulois), 2 à 6 joueurs, âges de pierre / des outils / du bronze / du fer.

Le jeu est servi par GitHub Pages depuis `index.html` à la racine.

## Commandes

Aucune dépendance à installer (Node ≥ 18 suffit, rien à `npm install`).

```bash
npm run build   # assemble dist/index.html et régénère index.html racine
npm test        # vérifie l'assemblage à l'octet près + marqueurs du jeu
npm run serve   # sert dist/ sur http://localhost:8000 pour tester
```

Sans Node, on peut aussi ouvrir directement `dist/index.html` (après un
build) ou `index.html` dans un navigateur. Sur iPhone, le plus simple
reste la version GitHub Pages (après fusion) ou le lien d'aperçu de la PR.

`dist/` est un produit de build : il n'est pas versionné. En revanche
`index.html` racine **est** régénéré par le build et versionné, car
GitHub Pages le sert tel quel. Ne jamais éditer `index.html` ni
`dist/index.html` à la main : éditer `src/`, puis `npm run build`.

## Structure

```
index.html                  produit du build, servi par GitHub Pages
package.json                scripts build / test / serve, zéro dépendance
tools/build.mjs             assemblage template + scripts -> dist/ + racine
tools/serve.mjs             serveur statique local pour dist/
tests/build.test.mjs        test d'identité octet pour octet + marqueurs
src/
  index.template.html       HTML + CSS, avec 3 placeholders de scripts
  sauvegardes/shim.js       shim localStorage (extrait verbatim)
  interface/plein-ecran.js  plein écran / repli immersif (extrait verbatim)
  moteur/bundle.js          bundle React minifié (extrait verbatim, inchangé)
  donnees/  ia/  audio/     dossiers réservés, voir leur README
dist/index.html             produit du build (non versionné)
```

## État honnête de la modularisation

Ce socle ne dé-minifie rien. Seuls les deux petits scripts qui entouraient
le bundle (shim sauvegardes, plein écran) et le HTML/CSS sont sortis du
fichier unique, **verbatim** : le build reproduit l'ancien `index.html`
à l'octet près (prouvé par sha256 dans `npm test`). Tout le jeu — moteur,
IA, données des civilisations, audio WebAudio, HUD React — vit encore
dans `src/moteur/bundle.js`, minifié. Chaque dossier `src/*/` contient un
README qui dit ce qui y est déjà, ce qui reste dans le bundle, et le plan
d'extraction envisagé, dans l'ordre. Aucune fausse modularisation :
un dossier vide avec un README vaut mieux qu'un découpage cosmétique du
code minifié qui casserait le jeu.

## Ordre des pull requests

1. PR 1 — documentation d'audit (PROJECT, GAME_DESIGN, ROADMAP, BUGS, AGENTS).
2. PR 2 — sécurisation du dépôt et aperçus de PR testables sur iPhone.
3. PR A (celle-ci) — socle build + structure modulaire, gameplay inchangé.

Ordre de fusion conseillé : 1, puis 2, puis A. Aucune ne doit être
fusionnée sans l'accord explicite de Hugo.
