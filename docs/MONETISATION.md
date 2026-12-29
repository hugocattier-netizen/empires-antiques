# Empires Antiques — Monétisation

> Document de référence, rédigé le 29 décembre 2026.
> État actuel : **mode simulé uniquement**. Aucun compte Apple Developer, aucune
> clé (Apple, RevenueCat ou autre), aucun paiement réel dans cette session.
> Les règles Apple/Google citées doivent être relues au moment de la soumission :
> elles évoluent, notamment pour les liens de paiement externes selon le pays.

## 1. Modèle retenu

| Choix | Décision |
|---|---|
| Plateforme de lancement | **iOS d'abord** |
| Android | Plus tard (voir §10 : test fermé Google Play, 12 testeurs) |
| Téléchargement | **Gratuit** sur l'App Store |
| Essai | **Version limitée permanente**, jouable gratuitement, sans limite de temps |
| Achat | **Un seul achat intégré, non consommable**, qui débloque le jeu complet |
| Abonnement | **Non** |
| Publicité | **Non** |
| Compte joueur | **Non** (ni inscription, ni connexion, ni serveur de compte) |
| Paiement externe | **Non** : ni lien web, ni code de déblocage, ni clé de licence |

Vocabulaire à utiliser dans le jeu et sur la fiche App Store : « version
d'essai limitée », « débloquer le jeu complet », « achat unique ». Éviter
« essai gratuit » tout court et toute formulation qui laisserait croire à un
essai temporel suivi d'un renouvellement automatique : il n'y a ni période
d'essai ni abonnement.

Conséquence directe du « sans compte » : le droit d'accès est porté par le
compte Apple de l'acheteur (StoreKit), pas par un identifiant maison. La
restauration des achats est donc le mécanisme de récupération sur un nouvel
appareil ou après réinstallation, et un achat iOS ne débloquera pas Android
(ni l'inverse) tant qu'il n'y a pas de compte commun — à annoncer clairement
le jour où Android sortira.

## 2. Limites de l'essai et contenu complet

| Fonctionnalité | Essai gratuit | Jeu complet (`full_game`) |
|---|---|---|
| Civilisations | 3 | 6 (toutes) |
| Taille des cartes | Petites et moyennes | Toutes les tailles |
| Adversaires IA | 1 | Jusqu'à 5 |
| Difficultés IA | Facile, Normal | Toutes |
| Emplacements de sauvegarde | 1 | Plusieurs |

Points à trancher avant l'implémentation définitive (non décidés ici) :

- **Quelles sont les 3 civilisations de l'essai ?** À confirmer par Hugo.
- **Nombre exact d'emplacements** en version complète (« plusieurs » à chiffrer).
- **Prix** de l'achat unique (voir §4).
- **Partage familial** (Family Sharing) : activé ou non pour le produit.

Règles d'implémentation des limites :

1. L'essai doit être un vrai jeu jouable, pas une coquille : c'est à la fois
   l'argument de vente et une exigence de revue Apple (fonctionnalité minimale,
   guideline 4.2 ; complétude, guideline 2.1).
2. Les éléments verrouillés restent **visibles mais marqués comme verrouillés**
   (cadenas / mention « Jeu complet »), et leur sélection ouvre l'écran d'achat.
   Ne jamais laisser le joueur configurer une partie impossible puis le bloquer
   au lancement sans explication.
3. Une sauvegarde créée en essai reste lisible après déblocage. Si une partie
   complète est rechargée sans le droit (ex. remboursement), le jeu doit
   dégrader proprement (lecture possible ou message clair), jamais planter ni
   effacer la sauvegarde.
4. Aucune limite cachée non listée dans ce tableau : si une fonctionnalité est
   réservée au jeu complet, elle doit figurer ici et sur l'écran d'achat.

## 3. Identifiants

| Élément | Valeur |
|---|---|
| Bundle ID de l'app | `com.hugoctt.game.rts.retronew` |
| Product ID (achat intégré) | `com.hugoctt.game.rts.retronew.full_unlock` |
| Type de produit | Non consommable (*non-consumable*) |
| Droit interne (*entitlement*) | `full_game` |

- Le Product ID doit être **identique caractère pour caractère** dans App Store
  Connect et dans le code. Un Product ID créé ne peut pas être réutilisé pour
  un autre produit dans la même app, même après suppression : ne le créer
  qu'une fois le nom définitif validé — c'est le cas ici.
- Le code ne doit tester qu'une seule chose pour débloquer : **le droit
  `full_game` est-il actif ?** Jamais « l'utilisateur a appuyé sur le bouton
  Acheter », jamais un booléen local posé sans transaction vérifiée.
- En mode simulé (session actuelle), le droit `full_game` est accordé par un
  interrupteur local de test, explicitement étiqueté « Mode simulé — aucun
  paiement ». Ce chemin de code doit être **retiré ou désactivé de façon
  vérifiable** dans le build soumis à Apple : un mécanisme maison de
  déblocage, même caché, est un motif de refus (guideline 3.1.1).

## 4. Produit à créer dans App Store Connect

À faire une fois le compte Apple Developer actif (§6) :

1. *Monetization → In-App Purchases → +* → **Non-Consumable**.
2. *Reference Name* (interne, jamais vu des joueurs) : par ex. `Full Unlock`.
3. *Product ID* : `com.hugoctt.game.rts.retronew.full_unlock`.
4. *Price* : palier de prix à décider par Hugo. Apple convertit le palier en
   prix locaux par territoire ; le jeu n'affiche que le prix renvoyé par
   StoreKit (`displayPrice`), jamais un prix écrit en dur ni converti à la main.
5. *Localizations* : au minimum français.
   - Nom affiché (court) : par ex. « Jeu complet ».
   - Description (courte) : par ex. « Débloque les 6 civilisations et les
     cartes. » — vérifier les limites de caractères dans le formulaire.
6. *Review Screenshot* : capture de l'écran d'achat tel que le joueur le voit,
   avec prix et bouton de restauration visibles.
7. *Review Notes* : expliquer où se trouve l'écran d'achat dans le jeu, ce que
   l'essai contient, ce que l'achat débloque, et où est le bouton
   « Restaurer les achats ».
8. Décider du **Partage familial** pour ce produit (réglage du produit ; s'il
   est activé, jusqu'à 5 membres de la famille peuvent en profiter).
9. Le **premier** achat intégré d'une app part en revue **avec une nouvelle
   version de l'app** : il ne peut pas être soumis seul. Prévoir de cocher le
   produit dans la soumission de la version 1.0.

## 5. Écran d'achat : contenu obligatoire

L'écran de déblocage (et, en résumé, la fiche App Store) doit montrer, avant
tout paiement :

- ce qui est débloqué, en reprenant le tableau du §2 (6 civilisations, toutes
  les cartes, jusqu'à 5 IA, toutes les difficultés, plusieurs sauvegardes) ;
- la mention **« Achat unique — pas d'abonnement »** ;
- le **prix total localisé** renvoyé par StoreKit pour le territoire du joueur ;
- un bouton **« Restaurer les achats »**, visible sans avoir à acheter d'abord
  (le placer aussi dans les réglages du jeu) ;
- l'état « Jeu complet déjà débloqué » quand le droit `full_game` est actif,
  sans reproposer l'achat ;
- les liens **Conditions d'utilisation** et **Politique de confidentialité**
  (obligatoires dans l'app et dans les métadonnées App Store Connect) ;
- un message d'erreur clair et non bloquant si le produit ne se charge pas
  (pas de réseau, produit indisponible) : le jeu d'essai reste jouable.

Comportements à gérer dans le code (StoreKit 2 recommandé) :

- Au lancement, relire les droits actuels (`currentEntitlements`) : un joueur
  qui réinstalle ou change d'iPhone retrouve son jeu complet sans action.
- Écouter les mises à jour de transactions (`Transaction.updates`) : achats en
  attente (« Demander à acheter » / Ask to Buy), achats faits sur un autre
  appareil, remboursements et révocations.
- Ne débloquer qu'après **vérification** de la transaction, puis la terminer
  (`finish()`) ; une transaction non terminée est redélivrée au lancement
  suivant, le traitement doit donc être idempotent.
- Annulation par le joueur : ne rien débloquer, ne pas afficher d'erreur
  agressive, revenir simplement à l'écran d'achat.
- Remboursement/révocation : le droit `full_game` retombe, le jeu repasse en
  limites d'essai sans détruire les sauvegardes (voir §2, règle 3).
- Si les achats sont interdits sur l'appareil (contrôle parental), masquer ou
  expliquer l'écran d'achat plutôt que d'afficher un bouton mort.

## 6. Étapes restantes — compte, build sans Mac, App Store Connect

Situation de départ : Hugo a un iPhone, **pas de Mac, pas de compte Apple
Developer**. Rien de ce qui suit n'est fait à ce jour.

### 6.1 Compte Apple Developer

1. S'inscrire au **Apple Developer Program** en tant qu'**individu**
   (environ 99 USD/an, montant affiché en devise locale lors de l'inscription ;
   à revérifier au moment de payer). Inscription possible depuis l'app
   *Apple Developer* sur iPhone ou depuis le site, avec un compte Apple
   protégé par l'authentification à deux facteurs.
2. En individuel, c'est le **nom légal** qui apparaît comme vendeur sur la
   fiche App Store. Passer en organisation exigerait une entité légale
   enregistrée et un numéro D-U-N-S : hors périmètre pour l'instant.
3. Sans adhésion payante : pas d'App Store, pas de TestFlight, pas d'App Store
   Connect, pas d'achats intégrés réels ni en bac à sable. Le mode simulé est
   donc le seul mode possible jusque-là.

### 6.2 Build et signature sans Mac

Compiler et signer une app iOS exige macOS/Xcode quelque part. Options, à
choisir au moment venu (aucune n'est engagée ici) :

- **Service de build cloud** (type Codemagic, EAS Build si la pile technique
  s'y prête, ou CI avec runners macOS type GitHub Actions) : compile, signe
  avec les certificats du compte et envoie le build vers App Store Connect.
- **Mac loué dans le cloud** : accès distant à un vrai Mac avec Xcode.
- Xcode Cloud suppose une configuration initiale dans Xcode, donc un Mac :
  peu adapté en première étape sans Mac.

Dans tous les cas, les certificats et clés de signature restent des secrets :
ils se stockent dans le coffre du service de build/CI, jamais dans le dépôt
Git, jamais dans ce document.

### 6.3 App Store Connect

1. Créer l'enregistrement de l'app avec le Bundle ID
   `com.hugoctt.game.rts.retronew` et vérifier, dans *Certificates,
   Identifiers & Profiles*, que la capacité **In-App Purchase** est activée
   pour cet identifiant.
2. Signer le **Paid Apps Agreement** (section *Business → Agreements*) —
   seul le titulaire du compte peut le faire — puis renseigner **coordonnées
   bancaires et informations fiscales**. Tant que l'accord n'est pas actif,
   les produits ne sont pas vendables et les tests bac à sable peuvent échouer.
3. Pour la distribution dans l'UE, compléter les informations de **trader**
   (vendeur) demandées par App Store Connect (règlement DSA) : certaines
   coordonnées deviennent publiques sur la fiche ; décider en connaissance de
   cause des territoires de distribution.
4. Créer le produit du §4.
5. Remplir la fiche : description mentionnant l'essai limité et l'achat unique
   qui débloque le jeu complet, captures d'écran fidèles (ne pas montrer du
   contenu verrouillé comme s'il était gratuit), catégorie Jeux, classification
   d'âge, URL de support, URL de politique de confidentialité.
6. Remplir le questionnaire **App Privacy** (voir §8) et joindre la version
   1.0 + le produit d'achat intégré dans la même soumission.

## 7. Tests : bac à sable (Sandbox) et TestFlight

Prérequis communs : compte Developer actif, Paid Apps Agreement signé, produit
créé avec nom localisé et prix. Les achats de test ne coûtent rien et ne se
transfèrent pas en production.

### 7.1 Comptes Sandbox

1. Dans App Store Connect : *Users and Access → Sandbox* → créer un compte
   Sandbox avec une adresse e-mail **qui n'est pas déjà un compte Apple**
   (sinon erreurs de test). Ne jamais utiliser son compte Apple personnel
   comme compte Sandbox.
2. Sur l'iPhone, activer le **mode développeur** si nécessaire, puis se
   connecter au compte Sandbox via l'option de connexion Sandbox dans les
   Réglages (section Développeur), sans se déconnecter de son compte Apple
   principal au niveau de l'appareil.
3. Le texte `[Environment: Sandbox]` lors d'un achat confirme qu'on est bien
   dans l'environnement de test.

### 7.2 TestFlight

1. Envoyer un build via le service de build cloud (§6.2) ; il apparaît dans
   App Store Connect → TestFlight après traitement.
2. Test interne d'abord (Hugo sur son iPhone), puis test externe si besoin
   (le premier build externe passe une revue TestFlight).
3. Les achats intégrés dans TestFlight passent **automatiquement par le bac à
   sable** : gratuits, sans effet en production. Pour les réglages avancés du
   bac à sable (autre territoire, historique d'achat vierge, achats
   interrompus), connecter en plus un compte Sandbox comme au §7.1.

### 7.3 Matrice de tests d'achat à passer avant soumission

- [ ] Produit chargé, prix affiché = prix localisé du territoire de test.
- [ ] Achat réussi → `full_game` actif immédiatement, limites levées (§2).
- [ ] Annulation de la feuille d'achat → rien n'est débloqué, pas de crash.
- [ ] Relance du jeu → droit toujours actif sans action du joueur.
- [ ] Suppression + réinstallation → « Restaurer les achats » réactive le droit.
- [ ] Restauration sans achat préalable → message clair, pas d'erreur technique.
- [ ] Achat déjà possédé → état « déjà débloqué », pas de double facturation.
- [ ] Hors ligne au premier lancement → essai jouable, écran d'achat en erreur
      propre, récupération au retour du réseau.
- [ ] Remboursement/révocation simulé (bac à sable) → retour aux limites
      d'essai, sauvegardes intactes.
- [ ] « Demander à acheter » (Ask to Buy) si le Partage familial est activé.
- [ ] Mode simulé absent/désactivé dans le build TestFlight de pré-soumission.

Si le produit n'apparaît pas en bac à sable, vérifier dans l'ordre : Bundle ID
du build = celui d'App Store Connect, capacité In-App Purchase activée, prix
et localisation du produit renseignés, accord payant actif, Product ID du code
= Product ID d'App Store Connect (note technique Apple TN3186, voir Sources).

## 8. Confidentialité

### 8.1 Sans RevenueCat (StoreKit direct, scénario de base)

- Aucun compte, aucune publicité, aucun SDK d'analytics prévu : l'objectif est
  de pouvoir déclarer **« Données non collectées »** dans App Privacy.
- Cette déclaration ne vaut que si **aucun** SDK embarqué n'envoie de données
  hors de l'appareil. À revérifier sur le build réel (y compris les SDK du
  service de build, crash reporting éventuel, etc.) avant de cocher quoi que
  ce soit : la déclaration couvre l'app **et** ses SDK tiers.
- Une **politique de confidentialité** reste obligatoire (URL dans App Store
  Connect et lien dans l'app), même sans collecte : y écrire noir sur blanc
  qu'il n'y a ni compte, ni publicité, ni suivi, et que les paiements sont
  traités par Apple sans que les coordonnées bancaires parviennent au
  développeur.

### 8.2 Si RevenueCat est ajouté plus tard

RevenueCat n'est **pas** retenu à ce stade (aucune clé, aucun compte). Si le
choix change — par exemple pour gérer iOS + Android avec le même droit
`full_game` — prévoir :

1. **Mapping** : produit `com.hugoctt.game.rts.retronew.full_unlock` rattaché
   au droit (*entitlement*) `full_game` dans RevenueCat ; le code continue de
   ne tester que `full_game`.
2. **Clés** : la clé SDK publique iOS va dans l'app ; les clés serveur
   (clé API App Store Connect, clé d'achat intégré `.p8`, secret partagé
   éventuel) restent côté RevenueCat/serveur, jamais dans le code ni dans Git.
   Une clé `.p8` ne se télécharge qu'une fois : la ranger immédiatement dans
   un coffre.
3. **Notifications serveur** : configurer les App Store Server Notifications
   (URL Sandbox et Production, version 2) vers RevenueCat pour suivre
   remboursements et révocations.
4. **Déclarations App Privacy à ajouter** (d'après la documentation RevenueCat) :
   - **Purchases → Purchase History** : obligatoire avec RevenueCat.
     Finalités au minimum : **App Functionality** (validation des reçus,
     droits) et **Analytics** (tableaux de bord RevenueCat).
   - **Lié à l'identité ?** Non si seuls les identifiants anonymes générés par
     le SDK sont utilisés (recommandé ici, puisqu'il n'y a pas de compte
     joueur) ; Oui dès qu'un identifiant maison rattachable à une personne
     est fourni.
   - **Suivi (tracking) ?** Non par défaut : RevenueCat ne fait pas de suivi
     publicitaire inter-apps, sauf si des intégrations d'attribution sont
     activées — ne pas les activer.
   - **Identifiers → User ID** si un identifiant personnalisé est utilisé ;
     **Device ID** seulement si des intégrations utilisant l'IDFA sont
     activées (à éviter) ; **Contact Info** seulement si des attributs
     (e-mail, nom, téléphone) sont envoyés — ne pas en envoyer.
5. **Manifeste de confidentialité** (`PrivacyInfo.xcprivacy`) : le SDK
   RevenueCat embarque le sien ; vérifier qu'il est présent dans le build et
   cohérent avec les réponses App Privacy.
6. Mettre à jour la politique de confidentialité : mentionner RevenueCat comme
   sous-traitant recevant l'historique d'achat et un identifiant anonyme, la
   finalité (gestion du droit `full_game`), et l'absence de données de paiement.

Dans tous les cas, la responsabilité de l'exactitude des déclarations reste
celle du développeur, pas celle du fournisseur du SDK.

## 9. Risques de refus Apple liés à l'achat intégré

Guideline centrale : **3.1.1 (In-App Purchase)**. Débloquer du contenu ou des
fonctionnalités numériques dans l'app — explicitement y compris « débloquer
une version complète » — doit passer par l'achat intégré Apple.

| Risque | Ce qu'Apple refuse | Parade retenue ici |
|---|---|---|
| Paiement externe | Bouton/lien vers un paiement web, Stripe/PayPal, clé de licence, code de déblocage, QR code pour débloquer | Aucun lien de paiement, aucun code ; seul StoreKit débloque. Ne pas demander d'entitlement de paiement externe (règles variables selon les pays, complexité inutile ici) |
| Mode simulé livré | Un interrupteur de test qui débloque gratuitement dans le build soumis | Mode simulé étiqueté, retiré/désactivé avant TestFlight de pré-soumission, vérifié dans la matrice §7.3 |
| Pas de restauration | Achat non consommable impossible à récupérer après réinstallation/changement d'appareil | Bouton « Restaurer les achats » sur l'écran d'achat et dans les réglages + relecture automatique des droits au lancement |
| Prix en dur / non localisé | Prix écrit dans le code, conversion maison, prix différent de celui facturé | Afficher uniquement `displayPrice` de StoreKit, prix total, pour le territoire du joueur |
| Écran d'achat trompeur | Laisser croire à un abonnement, un essai temporel, ou cacher ce qui reste payant | « Achat unique — pas d'abonnement », tableau essai/complet affiché avant paiement |
| Métadonnées inexactes (2.3) | Fiche/captures montrant le contenu complet comme gratuit, achat intégré non mentionné | Description et captures fidèles, achat unique mentionné dans la fiche |
| App incomplète (2.1) | Le relecteur ne trouve pas l'achat, produit non soumis avec la version, crash sur le parcours d'achat | Produit joint à la soumission 1.0, notes de revue expliquant le parcours, matrice §7.3 passée |
| Fonctionnalité minimale (4.2) | Essai trop vide, simple vitrine du paywall | Essai réellement jouable (3 civilisations, cartes petites/moyennes, 1 IA) |
| Confidentialité (5.1.1) | Pas de politique de confidentialité, déclarations App Privacy fausses, SDK non déclarés | Politique hébergée + lien dans l'app, déclarations revérifiées sur le build réel (§8) |
| Propriété intellectuelle (5.2) | Assets, noms ou marques d'un jeu existant repris tels quels | Inspiration de genre uniquement ; aucun asset/nom/marque tiers dans le jeu ni dans la fiche |
| Compte imposé | Exiger un compte pour jouer ou pour restaurer | Aucun compte ; restauration via le compte Apple |
| Déblocage avant vérification | Droit accordé sur simple appui, transaction non vérifiée ou non terminée | Déblocage uniquement sur transaction vérifiée, traitement idempotent (§5) |

En cas de refus : répondre d'abord au message d'App Review dans App Store
Connect en expliquant précisément le parcours (où acheter, où restaurer), avant
toute procédure d'appel.

## 10. Android, plus tard

- Raison du report : pour un **compte personnel Google Play créé après le
  13 novembre 2023**, Google exige un **test fermé avec au moins 12 testeurs
  restés inscrits en continu pendant au moins 14 jours** avant de pouvoir
  demander l'accès à la production. À planifier comme un chantier à part
  (recruter les testeurs, tenir les 14 jours), pas comme une formalité.
- Le modèle sera le même : téléchargement gratuit, essai limité, produit
  unique non consommable côté Google Play Billing, droit `full_game`.
- Sans compte joueur, **les achats ne traversent pas les plateformes** :
  l'annoncer sur les deux fiches. Si un jour un compte commun permet de
  reconnaître un achat fait ailleurs, Apple exige que le même contenu soit
  aussi vendu en achat intégré dans l'app iOS (guideline 3.1.3(b),
  services multiplateformes) — ce qui resterait vrai ici.
- Les déclarations de confidentialité Google Play (Data safety) seront à
  refaire selon les SDK réellement embarqués dans le build Android.

## 11. Récapitulatif des décisions en attente

1. Prix de l'achat unique (palier App Store Connect).
2. Les 3 civilisations de l'essai.
3. Nombre exact d'emplacements de sauvegarde en version complète.
4. Partage familial activé ou non.
5. Territoires de distribution (et informations trader UE associées).
6. Service de build cloud sans Mac.
7. StoreKit direct (scénario de base) ou RevenueCat (seulement si un besoin
   multiplateforme le justifie, avec les déclarations du §8.2).

## Sources

Vérifiées le 29 décembre 2026. Les pages Apple font foi au moment de la
soumission ; les App Review Guidelines ont été mises à jour le 16 octobre 2026
d'après l'annonce Apple ci-dessous.

- Apple — In-App Purchase (présentation, restauration, TestFlight/bac à sable) :
  https://developer.apple.com/in-app-purchase/
- Apple — Mise à jour des App Review Guidelines (16 octobre 2026) :
  https://developer.apple.com/news?id=92th7e5i
- Apple — Human Interface Guidelines, Apple In-App Purchase (prix total,
  restauration) :
  https://developer.apple.com/design/human-interface-guidelines/apple-in-app-purchase
- Apple — Tester les achats intégrés avec le bac à sable :
  https://developer.apple.com/documentation/storekit/testing-in-app-purchases-with-sandbox
- Apple — Créer un compte Sandbox (App Store Connect Help) :
  https://developer.apple.com/help/app-store-connect/test-in-app-purchases/create-a-sandbox-apple-account
- Apple — Vue d'ensemble des tests en bac à sable :
  https://developer.apple.com/help/app-store-connect/test-in-app-purchases/overview-of-testing-in-sandbox
- Apple — TN3186, produits absents en bac à sable (dépannage) :
  https://developer.apple.com/documentation/technotes/tn3186-troubleshooting-in-app-purchases-availability-in-the-sandbox
- RevenueCat — Déclarations App Privacy pour RevenueCat :
  https://www.revenuecat.com/docs/platform-resources/apple-platform-resources/apple-app-privacy
- Google — Exigences de test pour les nouveaux comptes personnels Play
  (12 testeurs, 14 jours) :
  https://support.google.com/googleplay/android-developer/answer/14151465?hl=en
