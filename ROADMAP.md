# Feuille de route — v1 App Store sans Mac

Contrainte de départ : Hugo n'a qu'un iPhone, aucun Mac. Le build iOS
se fait donc dans le cloud avec Codemagic, qui fournit des machines
macOS, gère la signature automatique via une clé API App Store
Connect, et envoie le build sur TestFlight. Aucun Mac n'est requis
pour compiler, signer ni distribuer ; il reste des étapes de compte
que seul Hugo peut faire (voir « Décisions » dans le rapport d'audit).

## Étape 0 — Socle du dépôt (avant tout build)

1. Fusionner la documentation d'audit (cette PR) après relecture.
2. Versionner dans le dépôt le rapport d'audit technique et les tests
   existants (aujourd'hui hors dépôt) : sans eux, aucun correctif
   n'est vérifiable.
3. Ajouter un `.gitignore` (secrets, `node_modules`, artefacts).
4. Décider du sort du code minifié : soit dé-minification en modules
   (chantier principal, condition de presque tout le reste), soit
   poursuite en patchs ciblés en connaissance de cause.

## Étape 1 — Rendre le jeu « app-ready » (sans changer le gameplay)

1. Embarquer les polices dans le bundle au lieu de Google Fonts :
   hors-ligne complet, pas de dépendance tierce, pas de requête
   réseau au lancement. Vérifier la licence des polices choisies.
2. Sauvegardes : corriger le quota silencieux, versionner le format,
   valider au chargement (voir `BUGS.md`). Prévoir le passage à un
   stockage natif Capacitor, le `localStorage` WebView pouvant être
   purgé par iOS.
3. Corriger les bugs graves prouvés (héros/merveilles multiples).
4. Performance : valider sur l'iPhone de Hugo une partie 6 joueurs
   dézoomée en fin de partie, 20–30 minutes, en surveillant fluidité
   et chauffe. C'est le test qui décide si le LOD/cache terrain est
   indispensable avant la v1.

## Étape 2 — Emballage Capacitor

1. Ajouter `package.json`, Capacitor et sa configuration
   (`capacitor.config`), avec le jeu comme contenu web embarqué —
   pas de chargement du site GitHub Pages dans l'app (refus Apple
   4.2 et dépendance réseau).
2. Icône 1024, écrans de lancement, orientation paysage verrouillée,
   plein écran natif, zones sûres.
3. Apports natifs minimaux mais réels face à la guideline 4.2 :
   hors-ligne total, sauvegardes natives durables, reprise propre
   après mise en arrière-plan ; Game Center seulement si Hugo le
   souhaite (cela ajoute compte et vie privée à déclarer).
4. Le dossier `ios/` peut être généré par Codemagic à chaque build
   à partir de la configuration, plutôt que maintenu à la main sans
   Mac ; la configuration doit donc être entièrement déclarative.

## Étape 3 — Comptes et signature (actions Hugo, guidées)

1. Compte Apple Developer Program : 99 $/an, au nom de Hugo.
   C'est un paiement récurrent, à décider en connaissance de cause.
2. Créer l'app dans App Store Connect : nom, bundle ID définitif
   (à choisir une fois, il ne se change plus après publication),
   catégorie Jeux / Stratégie.
3. Créer une clé API App Store Connect (rôle App Manager), la
   télécharger une seule fois (`.p8`), et la déposer uniquement dans
   les intégrations sécurisées de Codemagic. Jamais dans ce dépôt,
   jamais par chat.
4. Compte Codemagic connecté au dépôt GitHub, workflow iOS :
   installation, génération/synchronisation Capacitor, signature
   automatique, archive, envoi TestFlight.

## Étape 4 — TestFlight

1. Premier build cloud, installation sur l'iPhone de Hugo via
   TestFlight, test complet : menu, partie 6 joueurs, sauvegarde et
   recharge, reprise après arrière-plan, audio, plein écran.
2. Testeurs internes d'abord ; testeurs externes seulement après
   relecture des règles Apple du moment.
3. Corriger, rebuild, jusqu'à une version stable.

## Étape 5 — Fiche App Store et revue

1. Politique de confidentialité hébergée (page simple), déclaration
   « aucune donnée collectée » si l'app reste sans tracking ni
   compte, lien aussi dans l'app.
2. Captures paysage réelles, description en français, mots-clés sans
   marque tierce (pas d'« Age of Empires »), classification d'âge,
   conformité export (chiffrement) à répondre dans App Store Connect.
3. Vérifier la disponibilité du nom choisi sur l'App Store avant de
   figer les visuels.
4. Soumission à la revue Apple ; prévoir un aller-retour possible
   (4.2, métadonnées, vie privée) sans le vivre comme un échec.

## Ce qui n'est pas dans la v1

Multijoueur en ligne, comptes, achats intégrés, publicité, Android.
Chacun rouvrirait des sujets vie privée, modération et conformité.

## Ordre réaliste

Socle et correctifs d'abord, emballage ensuite, comptes quand le jeu
est prêt à builder. Le vrai chantier n'est pas l'emballage : c'est
la maintenabilité du code et la tenue en fin de partie à 6 joueurs.
