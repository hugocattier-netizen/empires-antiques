# Vérification locale — 2026-12-29

Environnement : Linux x86_64, Node v24.22.1, npm 10.9.4, aucun Xcode,
aucun JDK/Android SDK, aucun compte Apple Developer. Tout ce qui suit a
été réellement exécuté dans ce dossier ; rien n'a été poussé sur GitHub.

## Preuves

| Étape | Commande | Résultat |
|---|---|---|
| Installation | `npm install` | OK, 108 paquets, 26 s. Résolus : `@capacitor/{core,ios,android,cli}` 8.7.2, `app` 8.1.3, `filesystem` 8.1.7, `share` 8.0.4, `splash-screen` 8.0.3, `status-bar` 8.0.6, `esbuild` 0.28.2, `sharp` 0.35.6 |
| Build web | `npm run build:web` | OK. Source `../github-pages/index.html`, 721 797 octets, sha256 `e87ad32b…cd06b8` ; pont natif bundlé 31 212 octets ; 1 `@import` Google Fonts retiré ; `www/index.html` 753 237 octets |
| Génération iOS | `npx cap add ios --packagemanager SPM` | OK sous Linux (`[success] ios platform added!`), 5 plugins détectés, tous avec `Package.swift`, aucun `Podfile` |
| Génération Android | `npx cap add android` | OK sous Linux, mêmes 5 plugins |
| Réglages natifs | `npm run app:apply` | 5 fichiers patchés au 1er passage ; 2e passage : « Aucun changement » (idempotent) |
| Icône/splash | `npm run assets` | 32 images régénérées depuis `assets/source/*.svg` (iOS, Android, `resources/`) ; icône relue visuellement |
| Synchronisation | `npx cap sync` puis `npm run sync` | OK, `Sync finished`, jeu copié dans `ios/App/App/public/` et `android/.../assets/public/` |
| Tests | `npm test` | 13/13 tests logique sauvegardes + 30/30 contrôles statiques (bundle ID, paysage seul, plein écran, plist valide parsé par python3, SPM sans Podfile, 5 plugins déclarés, icône 1024 sans alpha, splash 2732, Android paysage + applicationId) |
| Diagnostic | `npx cap doctor` | Android OK ; `[error] Xcode is not installed` (attendu ici) ; signale Capacitor 9.2.1 comme latest — choix 8 documenté dans le README |
| Fumée runtime | jeu assemblé chargé sous jsdom | Pont actif (`platform: web`), `EmpiresAntiquesNative` exposé, export JSON valide, import invalide refusé proprement, aucune erreur page |

Faits du jeu vérifiés dans le code existant (lecture seule, hors dossier) :
clé `localStorage` unique `empires-antiques-records-v1` écrite par le shim ;
`viewport-fit=cover` et `env(safe-area-inset-*)` déjà présents ;
`requestAnimationFrame` + dt borné à 0,05 s (pas de saut après
arrière-plan) ; `AudioContext` créé par le jeu, repris sur
`pointerdown`/`touchend`/`visibilitychange`.

## Fichiers iOS créés (29)

Générés par `npx cap add ios --packagemanager SPM`, puis patchés par
`npm run app:apply` (`Info.plist`, `project.pbxproj`) et
`npm run assets` (PNG), synchronisés par `npx cap sync`
(`public/`, `capacitor.config.json`, `config.xml`, `Package.swift`).
`public/`, `capacitor.config.json` et `config.xml` sont des produits de
sync, non versionnés (voir `.gitignore` racine et `ios/.gitignore`).

```
ios/.gitignore
ios/debug.xcconfig
ios/App/App.xcodeproj/project.pbxproj
ios/App/App.xcodeproj/project.xcworkspace/xcshareddata/IDEWorkspaceChecks.plist
ios/App/App/AppDelegate.swift
ios/App/App/SceneDelegate.swift
ios/App/App/Info.plist
ios/App/App/Assets.xcassets/Contents.json
ios/App/App/Assets.xcassets/AppIcon.appiconset/Contents.json
ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png
ios/App/App/Assets.xcassets/Splash.imageset/Contents.json
ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png
ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732-1.png
ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732-2.png
ios/App/App/Base.lproj/LaunchScreen.storyboard
ios/App/App/Base.lproj/Main.storyboard
ios/App/App/capacitor.config.json          (sync, non versionné)
ios/App/App/config.xml                     (sync, non versionné)
ios/App/App/public/index.html              (sync, non versionné)
ios/App/App/public/build-info.json         (sync, non versionné)
ios/App/App/public/cordova.js              (sync, non versionné)
ios/App/App/public/cordova_plugins.js      (sync, non versionné)
ios/App/CapApp-SPM/.gitignore
ios/App/CapApp-SPM/Package.swift
ios/App/CapApp-SPM/README.md
ios/App/CapApp-SPM/Sources/CapApp-SPM/CapApp-SPM.swift
ios/capacitor-cordova-ios-plugins/CordovaPluginsResources.podspec
ios/capacitor-cordova-ios-plugins/resources/.gitkeep
ios/capacitor-cordova-ios-plugins/sources/.gitkeep
```

Réglages iOS imposés et contrôlés : `PRODUCT_BUNDLE_IDENTIFIER =
com.hugoctt.game.rts.retronew` (×2), `MARKETING_VERSION = 0.1.0`,
`CURRENT_PROJECT_VERSION = 1`, `TARGETED_DEVICE_FAMILY = "1"`,
`IPHONEOS_DEPLOYMENT_TARGET = 15.0`, orientations paysage gauche/droite
seulement (base, `~iphone`, `~ipad`), `UIStatusBarHidden`,
`UIRequiresFullScreen`, `UIViewControllerBasedStatusBarAppearance =
false`, `ITSAppUsesNonExemptEncryption = false`, région `fr`.
`Package.swift` : plateforme iOS 15, `capacitor-swift-pm` exact 8.7.2
depuis GitHub, 5 plugins par chemins `node_modules/` locaux.

Android : 66 fichiers générés, `applicationId` aligné,
`sensorLandscape`, icônes/splash régénérés, `minSdk 24`,
`compile/targetSdk 36`. Aucun build Gradle tenté.

## Impossible à vérifier avant build cloud / iPhone réel

- Compilation Swift/Xcode (projet SPM, résolution des packages,
  warnings du template dont `UIRequiredDeviceCapabilities = armv7`).
- Signature et installation sur l'iPhone de Hugo (pas de compte
  développeur) ; un build cloud non signé prouvera la compilation, pas
  l'installation.
- Rendu réel : verrouillage paysage, encoche/zones sûres, splash,
  plein écran, fluidité 6 joueurs dézoomé, polices de repli sans
  Google Fonts.
- Audio iOS réel, arrière-plan prolongé et purge WebView
  (restauration + rechargement), sélecteur de fichier d'import et
  feuille de partage d'export dans la vraie WebView.
- Soumission App Store : manifeste de confidentialité de l'app
  (absent pour l'instant, ceux des plugins Capacitor sont livrés),
  icône/nom définitifs, captures.
- Android : compilation Gradle, rendu, bouton retour.
