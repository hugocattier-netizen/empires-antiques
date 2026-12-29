# Empires Antiques — coque native Capacitor (iOS d'abord)

Scaffold Capacitor complet pour emballer le jeu HTML unique
(`index.html`, minifié) en application iOS, sans Mac et sans aucun réglage
Xcode à faire à la main : tout ce qui doit être réglé (bundle ID, nom,
paysage, plein écran, icône, splash) est imposé par des scripts Node
idempotents, lançables sous Linux comme sur un runner cloud macOS.

- **Bundle ID définitif** : `com.hugoctt.game.rts.retronew`
- **Nom provisoire** : « Empires Antiques » — une seule ligne à changer
  (voir [Renommer l'app](#renommer-lapp))
- **Paysage verrouillé** (gauche + droite), **plein écran**, barre de
  statut masquée, **iPhone seul** (`TARGETED_DEVICE_FAMILY = "1"`)
- **Swift Package Manager**, pas de CocoaPods (aucun `Podfile`)
- **Android** : structure générée et synchronisée, pas de build régulier
- Le jeu lui-même n'est **pas modifié** : le pont natif est injecté avant
  ses scripts, le shim sauvegardes et le bundle restent verbatim.

## Choix de version : Capacitor 8 (pas 9)

Épinglé en `^8.7.2` (plugins officiels en `^8.x`), délibérément :

| | Capacitor 8 (retenu) | Capacitor 9 (latest au 2026-12-29 : 9.2.1) |
|---|---|---|
| Node | ≥ 22 | ≥ 24 |
| Xcode (build cloud) | ≥ 26 | ≥ 27 |
| iOS minimum | 15.0 | 16.0 |
| iOS SPM par défaut | oui | oui |

La 8 maximise les chances qu'un runner macOS cloud ait le bon Xcode, et
couvre un iPhone de plus. La montée en 9 sera un chantier séparé
(`npx cap migrate`), pas un effet de bord.

Plugins, le minimum utile : `@capacitor/app` (cycle de vie),
`@capacitor/filesystem` (sauvegardes persistantes), `@capacitor/share`
(export), `@capacitor/splash-screen`, `@capacitor/status-bar`.
Pas de `@capacitor/preferences` : les sauvegardes sont volumineuses
(morceaux de 8 000 caractères), un fichier est le bon support.
Pas de plugin d'orientation : `Info.plist` verrouille le paysage.

## Commandes exactes

Prérequis : Node ≥ 22. Rien d'autre sous Linux.

```bash
cd capacitor-ios
npm ci                  # ou npm install la première fois
npm run build:web       # jeu HTML + pont natif -> www/index.html
npm run app:apply       # nom/bundle ID/paysage/plein écran -> fichiers natifs
npm run assets          # icône/splash depuis assets/source/*.svg
npx cap sync ios        # copie www/ dans ios/ + régénère Package.swift
npm test                # tests sauvegardes + contrôles statiques du scaffold
```

Raccourcis : `npm run sync:ios`, `npm run sync:android`, `npm run sync`
(build web + apply + sync des deux plateformes).

Régénérer les projets natifs de zéro (prouvé sous Linux, voir
`VERIFICATION.md`) :

```bash
rm -rf ios android
npm run build:web
npx cap add ios --packagemanager SPM
npx cap add android
npm run app:apply
npm run assets
npx cap sync
npm test
```

### Source du jeu

`scripts/build-web.mjs` cherche le jeu, par ordre : `--source <chemin>`
ou `GAME_SOURCE_HTML`, puis `../index.html` (dossier intégré à la racine
du dépôt), `../github-pages/index.html`, `../pr-socle/dist/index.html`.
Le candidat doit contenir la clé `empires-antiques-records-v1`, sinon le
build échoue bruyamment. `www/build-info.json` trace la source et son
sha256.

Seule retouche du HTML : le `@import` Google Fonts est retiré, pour que
l'app démarre hors ligne sans requête réseau. Compromis connu : les
polices Cinzel/Alegreya Sans retombent sur les polices de repli du CSS
tant qu'elles ne sont pas embarquées localement (chantier séparé).

### Build cloud (à brancher, hors de ce dossier)

Le build iOS exige macOS + Xcode ≥ 26 ; il ne peut pas tourner ici.
Sur un runner macOS, la séquence prévue est :

```bash
npm ci
npm run sync:ios
xcodebuild -project ios/App/App.xcodeproj -scheme App \
  -configuration Release -destination 'generic/platform=iOS' \
  CODE_SIGNING_ALLOWED=NO build
```

Points qui comptent pour le CI :

- Projet **SPM** : ouvrir/builder `ios/App/App.xcodeproj`, il n'y a ni
  `.xcworkspace` ni `pod install`.
- `npm ci` **avant** `xcodebuild` est obligatoire : `CapApp-SPM/Package.swift`
  référence les plugins par chemins locaux dans `node_modules/`, et
  Xcode doit en plus récupérer `capacitor-swift-pm` 8.7.2 sur GitHub
  (réseau requis à la résolution des packages).
- Sans compte Apple Developer, `CODE_SIGNING_ALLOWED=NO` produit un
  binaire **non signé** : il prouve la compilation, il ne s'installe pas
  tel quel sur l'iPhone de Hugo. Signature/distribution = chantier
  séparé (compte développeur, TestFlight, ou re-signature locale).

## Renommer l'app

Le nom est provisoire, le bundle ID est définitif. Source unique :
`app.config.json`.

```bash
# 1. modifier "appName" (et "version"/"buildNumber" si besoin)
#    dans app.config.json — ne pas toucher "appId"
npm run app:apply   # propage vers capacitor.config.json, Info.plist,
                    # project.pbxproj, strings.xml, build.gradle, manifest
npx cap sync
npm test            # vérifie qu'aucun réglage n'a dérivé
```

Ne jamais éditer `Info.plist`/`project.pbxproj` à la main pour ces
valeurs : le script les réécraserait au prochain passage.

## Icône et splash provisoires

Sources originales versionnées : `assets/source/icon.svg` et
`assets/source/splash.svg` (dessin géométrique, aucun asset tiers, pas
de texte puisque le nom est provisoire). Pour changer d'icône : remplacer
le SVG, puis :

```bash
npm run assets
```

Le script (sharp) régénère `resources/icon.png` (1024×1024, sans alpha),
`resources/splash.png` (2732×2732), les PNG de
`ios/.../AppIcon.appiconset` et `Splash.imageset` à leurs dimensions
actuelles (le `Contents.json` du template fait foi), et les mipmaps /
splash Android. 32 images au total à ce jour.

## Comportement natif (src/native-bridge.js)

Injecté comme **premier script** de `www/index.html`, avant le shim
sauvegardes et le bundle. En navigateur classique, tout est no-op sauf
l'export/import de sauvegardes.

- **Plein écran / zones sûres** : barre de statut masquée
  (`UIStatusBarHidden` + plugin), `contentInset: never`,
  `viewport-fit=cover` déjà dans le jeu ; le pont mesure
  `env(safe-area-inset-*)` et l'expose en variables CSS
  `--safe-area-inset-*` (le CSS du jeu les lit en repli) et annule
  `--bottom-padding` (réservé à l'hôte web). Splash masqué quand la
  restauration des sauvegardes est tranchée, filet de sécurité à 4 s
  (`capacitor.config.json`) puis 6 s (pont).
- **Arrière-plan / reprise** : sur `appStateChange`/`pause`/
  `visibilitychange`/`pagehide`, flush des sauvegardes + suspension des
  `AudioContext` ; à la reprise, l'audio ne repart que s'il jouait. La
  simulation n'a pas besoin d'être pausée par le pont : en arrière-plan
  `requestAnimationFrame` s'arrête et le dt du bundle est borné à
  0,05 s (vérifié dans le code), donc aucun saut à la reprise.
- **Audio au premier toucher** : les `AudioContext` créés par le jeu sont
  suivis (constructeur enveloppé) et repris dès le premier
  `pointerdown`/`touchend`, en plus du bouton « ACTIVER LE SON » du jeu.
- **Bouton retour Android** : écouté pour ne pas quitter la partie par
  accident (flush seulement).

### Sauvegardes natives persistantes

Le jeu écrit en synchrone dans `localStorage`, clé
`empires-antiques-records-v1` (sauvegardes + chroniques, format inchangé).
Le pont :

1. intercepte `localStorage.setItem/removeItem` sur cette clé et miroite
   la chaîne brute, débouncée (300 ms), écritures sérialisées, vers
   `Directory.Data/sauvegardes/empires-antiques-records-v1.json`,
   enveloppée `{format, version, savedAt, hash, data}` — même si
   `setItem` échoue par quota (bug silencieux connu du shim), la valeur
   tentée est miroirée : le fichier n'a pas le quota de `localStorage` ;
2. flush sur arrière-plan/`pagehide`, plus un contrôle périodique (5 s) ;
3. au démarrage, lit le fichier : si `localStorage` a été purgé par
   iOS, il restaure et recharge la page une fois (garde anti-boucle) ;
   en cas de divergence, le local gagne toujours sauf si le fichier est
   strictement plus récent et le local inchangé depuis le dernier miroir
   (logique pure testée dans `src/save-mirror.mjs`, 13 tests) ;
4. n'écrase jamais une sauvegarde par une copie douteuse : fichier
   illisible, version future ou hash incohérent = refus explicite.

Limite assumée : la restauration après purge se fait par rechargement,
car le jeu lit `localStorage` en synchrone dès son premier script et le
fichier natif se lit en asynchrone. En pratique, le menu peut s'afficher
une fraction de seconde avant le rechargement, uniquement dans ce cas
rare (purge du stockage WebView).

### Migration web ↔ app

Safari (GitHub Pages) et l'app (`capacitor://localhost`) n'ont **pas**
le même `localStorage` : aucune migration automatique n'est possible.
Procédure manuelle, sans outil externe :

1. Version web : ouvrir le jeu avec `#sauvegardes` à la fin de l'URL
   (ou triple toucher rapide dans le coin supérieur gauche, dans l'app
   comme sur le web) → **Exporter les sauvegardes** → fichier JSON
   téléchargé (web) ou partagé (app, feuille de partage iOS).
2. Autre version : même panneau → **Importer un fichier…** → choisir le
   JSON → confirmation → remplacement complet + rechargement. Dans
   l'app, l'ancien contenu est d'abord copié en
   `.../empires-antiques-records-v1.json.avant-import`.
3. API équivalente pour un futur bouton de menu :
   `window.EmpiresAntiquesNative.{exportSaves, downloadOrShareExport,
   importSaves, flushSaves, openToolsPanel, state}`.

Le panneau triple-toucher est provisoire : à remplacer par un vrai
bouton dans le menu du jeu quand celui-ci sera branché.

## Structure

```
capacitor-ios/
  app.config.json          source unique nom/bundle ID/version
  capacitor.config.json    config Capacitor (régénérée par app:apply)
  package.json             scripts + dépendances épinglées ^8
  src/
    native-bridge.js       pont natif injecté dans le jeu
    save-mirror.mjs        logique pure du miroir (testée sous Node)
  scripts/
    build-web.mjs          jeu HTML + pont -> www/
    apply-app-config.mjs   app.config.json -> fichiers natifs
    generate-assets.mjs    SVG sources -> icône/splash PNG
    verify.mjs             contrôles statiques (npm test)
  tests/save-mirror.test.mjs
  assets/source/           icon.svg, splash.svg (originaux)
  resources/               icon.png 1024, splash.png 2732 (générés)
  www/                     build web (généré, non versionné)
  ios/                     projet Xcode SPM (généré par cap add, patché)
  android/                 projet Android (généré, structure seulement)
  VERIFICATION.md          preuves locales + liste des fichiers iOS
```

À versionner dans le dépôt : tout sauf `node_modules/`, `www/`,
`ios/App/App/public/`, `android/.../assets/public/` et produits de build
(voir `.gitignore`). Intégration prévue : ce dossier à la racine du dépôt
`empires-antiques`, le build lira alors `../index.html`.

## Non vérifiable avant build cloud / iPhone réel

Prouvé localement (détail dans `VERIFICATION.md`) : `npm install`,
`build:web`, `cap add ios --packagemanager SPM`, `cap add android`,
`cap sync`, `app:apply` idempotent, `assets`, 13 tests + 30 contrôles,
démarrage du jeu assemblé sous jsdom (pont actif, export/import).

Impossible à prouver ici (Linux, pas de Mac, pas de compte développeur) :

- compilation Swift/Xcode du projet SPM, résolution de
  `capacitor-swift-pm` et des plugins, warnings du template
  (`UIRequiredDeviceCapabilities = armv7` hérité du template, à
  confirmer/nettoyer au premier build) ;
- signature, installation sur l'iPhone de Hugo, TestFlight/App Store,
  manifeste de confidentialité final (`PrivacyInfo.xcprivacy` : les
  plugins Capacitor livrent les leurs, l'app n'en a pas encore — à
  trancher avant soumission, pas avant un build de test) ;
- rendu réel : paysage verrouillé, encoche/zones sûres, splash,
  plein écran sans barre de statut, fluidité 6 joueurs dézoomé ;
- audio iOS réel (déverrouillage au premier toucher, suspension/
  reprise, interrupteur silencieux), comportement en arrière-plan
  prolongé (purge WebView, restauration + rechargement) ;
- import de fichier via le sélecteur iOS et export via la feuille de
  partage, dans la vraie WebView ;
- Android : aucun build Gradle lancé (pas de JDK/SDK ici), structure
  seulement.


## Essai gratuit et déblocage unique (mode simulé)

Voir `docs/MONETISATION.md`. Limites centralisées dans `src/essai/config.cjs`,
couche `src/essai/purchases-service.cjs` simulée (aucune clé, aucune intégration
StoreKit/RevenueCat). Le build natif injecte `__EA_BUILD__="production"` :
la simulation y est impossible. L'aperçu web racine (`index.html`) est en build
aperçu ; sur un hébergeur distant, ajouter `?ea-debug=1` pour autoriser la simulation.

### Tester l'aperçu dans Safari sur iPhone

1. Ouvrir le lien d'aperçu de la pull request, en paysage, avec `?ea-debug=1` à la fin.
2. Vérifier qu'aucun écran de paiement ne s'ouvre au premier lancement.
3. Toucher une civilisation verrouillée (badge « Version complète ») : l'écran de paiement s'ouvre.
4. Fermer avec « Plus tard », lancer une partie d'essai (2 joueurs, carte petite/moyenne).
5. Sauvegarder dans l'emplacement d'essai, quitter, recharger la sauvegarde.
6. Rouvrir l'écran de paiement et toucher le déblocage simulé.
7. Vérifier l'accès aux 6 civilisations, grandes cartes, 5 IA, toutes difficultés et emplacements.
8. Recharger la sauvegarde d'essai : elle doit rester chargeable.
