# Empires Antiques — Projet

Audit du 28 décembre 2026. Aucun gameplay modifié par cet audit.

## Objectif

Version 1 App Store via TestFlight. Hugo n'a qu'un iPhone, aucun Mac :
le build iOS se fera dans le cloud avec Codemagic (voir `ROADMAP.md`).

## État du dépôt (vérifié le 28 déc. 2026)

- Dépôt : `hugocattier-netizen/empires-antiques`, public, branche par
  défaut `main`, non protégée.
- Branches : une seule, `main` (avant la branche de cet audit).
- Pull requests : aucune, ni ouverte ni fermée, avant celle-ci.
- Fichiers à la racine : `README.md` (vide, 0 octet) et `index.html`
  (721 797 octets).
- Aucun `package.json`, aucun Capacitor, aucun dossier `ios/`, aucun
  test, aucune CI, aucun `.gitignore` dans le dépôt.
- Le jeu est servi tel quel par GitHub Pages depuis `index.html`.

## Historique (4 commits, tous le 28 déc. 2026, heures UTC)

| Commit | Heure | Message | Contenu |
|---|---|---|---|
| `70a6532` | 22:08:14 | Initial commit | `README.md` vide |
| `9589a61` | 22:08:18 | Empires Antiques — RTS tactile | ajout d'`index.html` (3 028 lignes) |
| `f39ab84` | 22:22:59 | Zones sûres iPhone en paysage | +23/−9 lignes dans `index.html` |
| `dca9fe3` | 22:44:31 | Audit complet : performance, pathfinding, correctifs | 1 ligne modifiée dans `index.html` |

Ce qui a déjà été fait, avant l'arrivée dans ce dépôt : extraction du
jeu de son enveloppe Meta AI, remplacement du stockage Meta AI par
`localStorage` (sauvegardes), bouton plein écran, zones sûres iPhone
en paysage, puis 13 patchs de performance/pathfinding mesurés
(−35 % de temps d'image au zoom par défaut en harness, voir
`BUGS.md`). Le rapport détaillé et les tests vivent hors dépôt, dans
l'espace de travail local de Muse (`BILAN-AUDIT.md`, `tests2/`) :
ils ne sont pas versionnés ici, c'est un manque à combler.

En cours : rien dans le dépôt avant cet audit. Pas de branche de
travail, pas de PR, pas d'issue suivie ici.

## Structure actuelle

- **Fichier unique** : `index.html` contient tout — HTML, CSS, et un
  bundle React minifié d'environ 630 Ko. Rendu canvas 2D vectoriel,
  simulation à chaque frame, HUD React, pathfinding A* 8 directions,
  IA par minuteurs, sauvegardes `localStorage`.
- Conséquence : tout correctif est aujourd'hui un patch de chaîne dans
  du code minifié. C'est le principal frein technique du projet.
- Seule ressource externe : les polices Google Fonts (Cinzel,
  Alegreya Sans) chargées par `@import` — donc réseau requis au
  premier affichage, et dépendance à un tiers dans une future app.
- Audio : généré par WebAudio (`AudioContext`), aucun fichier audio
  externe dans le dépôt.
- Aucun tracking, aucune analytics, aucun appel réseau applicatif
  hors polices (vérifié par recherche dans le fichier).

## Secrets

Vérification du 28 déc. 2026 sur l'historique accessible (4 commits,
2 fichiers) et sur les copies locales des versions commitées :
aucune clé privée, aucun certificat, aucun jeton (motifs GitHub,
AWS, Google, OpenAI, Slack, en-têtes PEM) détecté. Les deux
occurrences du mot « password » sont du code React générique (types
de champs de formulaire). Limite honnête : recherche par motifs sur
les fichiers connus, pas un scan d'historique Git complet type
gitleaks ; le dépôt est jeune et petit, le risque résiduel est faible.
Règle pour la suite : les secrets Apple/Codemagic (clé `.p8`,
certificats) ne doivent jamais entrer dans ce dépôt — ils iront dans
les variables sécurisées de Codemagic (voir `AGENTS.md`).

## Risques principaux

Détaillés dans `BUGS.md` et `ROADMAP.md`. En résumé :

1. **Performance 6 joueurs** : mesurée en harness CPU seul (9,6 ms
   par image au zoom par défaut après correctifs, 16,2 ms dézoomé) ;
   GPU et thermique sur iPhone réel non mesurés. Fin de partie
   dézoomée = risque n°1 de fluidité et de chauffe.
2. **Sauvegardes** : `localStorage` seul, quota plein avalé en
   silence (bug prouvé), champs perdus à la sauvegarde, chargement
   sans validation. Dans une app Capacitor, le stockage WebView peut
   être purgé par iOS : il faudra un stockage natif.
3. **Droits** : aucune mention « Age of Empires » dans le code
   (vérifié), nom « Âge des Légions / Empires Antiques » propre.
   Reste à vérifier : disponibilité du nom sur l'App Store, licences
   des polices si embarquées, et ne jamais reprendre noms, textes ou
   assets d'Age of Empires dans la fiche store (guidelines Apple 4.1
   copycats et 5.2 propriété intellectuelle).
4. **Refus Apple 4.2** (fonctionnalité minimale) : un simple
   emballage WebView du site GitHub Pages serait refusé. L'app doit
   apporter plus que le site : hors-ligne complet, plein écran
   natif, sauvegardes natives, éventuellement Game Center.
5. **Vie privée** : aucun tracking aujourd'hui, c'est un atout ;
   il faudra quand même une politique de confidentialité hébergée et
   la déclaration « aucune donnée collectée » dans App Store Connect.

## Documents du projet

- `GAME_DESIGN.md` — ce qu'est le jeu, ses règles et doctrines.
- `ROADMAP.md` — chemin réaliste vers TestFlight puis l'App Store,
  sans Mac, via Codemagic.
- `BUGS.md` — bugs prouvés, risques, priorités.
- `AGENTS.md` — règles de travail pour les agents IA sur ce dépôt.
