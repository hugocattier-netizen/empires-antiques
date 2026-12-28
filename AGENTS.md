# Règles de travail — agents IA sur ce dépôt

Ce fichier s'adresse aux agents IA (Muse et autres) qui travaillent
sur Empires Antiques. Hugo décide ; l'agent prépare, teste et prouve.

## Contexte

- Jeu RTS tactile iPhone, paysage, en français, sans clic droit.
- Objectif : v1 App Store via TestFlight, build iOS cloud Codemagic.
  Hugo n'a qu'un iPhone, aucun Mac : ne jamais proposer une étape
  qui exige un Mac local sans son équivalent cloud.
- Lire `PROJECT.md`, `GAME_DESIGN.md`, `ROADMAP.md`, `BUGS.md`
  avant toute modification.

## Règles dures

1. **Ne jamais fusionner** une pull request sans l'accord explicite
   de Hugo. Ouvrir des PR, oui ; les merger, non.
2. **Ne pas modifier le gameplay** sans demande explicite : règles,
   équilibrage, doctrines et coûts sont des décisions de Hugo.
   Un bug prouvé se signale et se corrige sur accord, en distinguant
   bug et choix de design.
3. **Aucun secret dans le dépôt** : pas de clé `.p8`, certificat,
   mot de passe, jeton, ni dans le code, ni dans un commit, ni dans
   une PR. Les secrets vivent dans Codemagic / App Store Connect.
   Ne jamais demander un secret dans le chat.
4. **Ne pas casser les sauvegardes** : tout changement de format est
   versionné et migré ; l'ancien format doit rester lisible ou être
   converti proprement.
5. **Prouver, pas promettre** : annoncer ce qui a été testé, avec
   chiffres quand c'est mesurable, et les limites honnêtes. Un test
   en harness ou en émulateur ne prouve pas la fluidité sur
   l'iPhone de Hugo ; son retour d'usage prime.
6. **Droits** : aucun nom, texte, visuel ou son d'Age of Empires ou
   d'une autre marque, dans le jeu comme dans la fiche store.

## État du code — à connaître avant de toucher

- Aujourd'hui : un seul `index.html` minifié (~722 Ko), aucun
  module, aucun test dans le dépôt. Tout correctif y est un patch
  de chaîne exacte : vérifier l'unicité de la chaîne, la syntaxe,
  et re-tester après. Préférer, dès que Hugo l'arbitre, la
  dé-minification en modules avec tests versionnés.
- Le jeu est servi par GitHub Pages depuis `main` : tout commit sur
  `main` est immédiatement la version jouée par Hugo. Travailler
  sur branche + PR pour tout ce qui n'est pas un correctif urgent
  validé par lui.
- Sauvegardes : `localStorage` via un shim ; le quota silencieux
  est un bug grave connu (voir `BUGS.md`).

## Façon de travailler

- Français, tutoiement, messages courts et concrets ; résultats
  vérifiables plutôt que promesses.
- Avant une action irréversible ou payante (compte développeur,
  bundle ID, publication, suppression), demander et expliquer ce
  qui ne pourra pas être défait.
- Petits commits lisibles, messages en français décrivant l'effet
  pour le joueur, pas seulement la technique.
- Mettre à jour `BUGS.md` quand un bug est prouvé ou corrigé, et
  `ROADMAP.md` quand une étape est franchie.
