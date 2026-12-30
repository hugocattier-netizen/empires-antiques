# Feuille de route — v1 App Store sans Mac (périmètre gelé)

Version mise à jour le 29 décembre 2026, à partir de `ROADMAP.md`,
`PROJECT.md`, `BUGS.md` et `GAME_DESIGN.md` (audit du 28 décembre 2026)
et d'une vérification des App Review Guidelines officielles d'Apple
consultées le 29 décembre 2026 (dernière révision signalée par Apple :
16 octobre 2026). Ce document remplace `ROADMAP.md` comme référence
de périmètre ; il ne modifie ni le gameplay ni le code.

Contrainte de départ inchangée : Hugo n'a qu'un iPhone, aucun Mac. Le
build iOS se fait dans le cloud avec Codemagic (machines macOS,
signature automatique via clé API App Store Connect, envoi
TestFlight). Aucun Mac n'est requis pour compiler, signer ni
distribuer ; il reste des étapes de compte que seul Hugo peut faire.

## 1. Gel du périmètre v1

La v1 est un jeu **solo contre IA, hors ligne, sans compte, sans
tracking, sans publicité, sans achat intégré**. Tout ce qui rouvre
l'un de ces sujets est reporté après la v1 (voir §5), même si c'est
techniquement facile : chaque réouverture impose de refaire la
déclaration de vie privée, les métadonnées et une partie de la revue.

### Dans la v1 (gelé)

- Le jeu existant tel que décrit dans `GAME_DESIGN.md` : 6
  civilisations et leurs doctrines terminées, 2 à 6 joueurs (1 humain
  + IA, équipes et diplomatie), IA jusqu'à « très difficile », cartes
  jusqu'à très grande (164), 4 âges, château, merveilles, héros,
  académie, minimap agrandie, HUD tactile paysage sans clic droit.
- Sauvegardes multiples **locales et durables** (stockage natif, voir
  P0-3), reprise propre après mise en arrière-plan (pause automatique).
- Audio généré par WebAudio, thèmes de bataille, réglages de volumes
  musique/effets déjà présents dans le code, pause/son/aide tactiles
  déjà présents.
- Hors-ligne total : aucun appel réseau au lancement ni en partie,
  polices embarquées dans le bundle (voir P0-2).
- Un écran « À propos / Crédits et licences » (à ajouter, P1-1)
  portant version, crédits, licences des polices et lien vers la
  politique de confidentialité.
- iPhone uniquement, paysage verrouillé, plein écran natif, zones
  sûres respectées.

### Hors v1 (gelé aussi)

Multijoueur en ligne, comptes (y compris Game Center), achats
intégrés, publicité, tracking/analytics, Android, iPad optimisé,
campagne/scénarios, tutoriel de première partie, replay, classement,
nouvelles civilisations, refonte d'équilibrage. Détail et conditions
de réouverture au §5.

Règle de gel : un ajout en cours de route n'entre en v1 que s'il
corrige un bloqueur de soumission (P0) ou un bug grave prouvé. Le
reste va dans la liste « après v1 », sans débat au cas par cas.

## 2. Ce qui est prêt

« Prêt » = présent dans le jeu actuel et vérifié à l'audit du
28 décembre, avec les limites honnêtes indiquées.

1. **Contenu de jeu complet** : 6 civilisations, doctrines terminées
   (réseau logistique romain testé 9/9), 2 à 6 joueurs contre IA,
   équipes/diplomatie, cartes jusqu'à 164, 4 âges, héros, merveilles,
   académie. C'est un jeu entier avec une valeur de divertissement
   durable, pas une démo — l'argument central face à la guideline 4.2.
2. **Interface tactile** : paysage, sans clic droit ni survol, zones
   sûres iPhone corrigées, minimap agrandie, HUD unités/technologies,
   pause, son et aide tactiles présents.
3. **Audio sans asset externe** : musique et effets générés par
   WebAudio (`AudioContext`), aucun fichier audio tiers, donc aucun
   droit musical à négocier. Réglages volumes musique/effets présents
   dans le code.
4. **Sauvegardes multiples fonctionnelles** en aller-retour
   (vérifié), mais sur `localStorage` seulement : le mécanisme est
   prêt, le support ne l'est pas (P0-3).
5. **Aucun tracking, aucune analytics, aucun compte, aucun appel
   réseau applicatif** hors polices Google Fonts (vérifié par
   recherche dans le fichier). C'est l'atout vie privée de la v1, à
   condition d'embarquer les polices (P0-2).
6. **Aucune mention « Age of Empires » dans le code** (vérifié) ;
   nom, textes et visuels propres. Le titre affiché dans le jeu est
   « ÂGE DES LÉGIONS », le titre de page « Empires Antiques — RTS
   tactile » : l'écart entre les deux est un point à trancher (P0-1).
7. **Performance améliorée et mesurée en harness** : 9,6 ms/image au
   zoom par défaut et 16,2 ms dézoomé à 6 joueurs après correctifs
   (−35 %). Limite : CPU seul, GPU/thermique/iPhone réel non mesurés
   (P0-5).
8. **Tests existants hors dépôt** : 41 PASS, 12 bugs prouvés
   documentés dans `BUGS.md`. Ils ne sont pas versionnés dans le
   dépôt : c'est un manque de socle (P1-5), pas un manque de jeu.

## 3. Ce qui manque, par ordre de priorité

### P0 — Bloqueurs : sans eux, pas de soumission crédible

**P0-1. Trancher le nom, une fois, partout.**
Aujourd'hui trois noms coexistent : projet « Empires Antiques »,
écran titre « ÂGE DES LÉGIONS », et sur l'App Store un jeu de
stratégie existant s'appelle déjà « Gilgalon: Empires Antiques »
(Lionmoon UG, stratégie en ligne avec achats intégrés — vérifié le
29 décembre 2026). Le nom exact « Empires Antiques » seul n'a pas été
trouvé dans la recherche web, mais seule la création de la fiche dans
App Store Connect prouve la disponibilité : un nom déjà réservé par
un autre compte, même non publié, bloque. La guideline 2.3.7 exige un
nom unique (30 caractères max ; les deux candidats tiennent :
« Empires Antiques » 16, « Âge des Légions » 15) et interdit de
garnir les métadonnées de marques ou noms d'apps populaires ; la
2.3.8 demande que nom, icône et captures soient cohérents pour éviter
la confusion. Garder « Empires Antiques » expose à une confusion
réelle avec « Gilgalon: Empires Antiques », même catégorie Stratégie.
Recommandation à valider par Hugo : tester d'abord « Âge des
Légions » (déjà le titre à l'écran, aucun homonyme exact trouvé),
avec un sous-titre descriptif du type « RTS antique hors ligne »
(≤ 30 caractères), et aligner titre de page, icône et fiche sur ce
seul nom. Décision Hugo, avant tout visuel : changer de nom après
publication est possible mais coûteux en découvrabilité, et le bundle
ID, lui, ne se change plus après le premier upload.

**P0-2. Embarquer les polices, supprimer Google Fonts.**
Le seul appel réseau du jeu est l'`@import` Google Fonts (Cinzel
500/700/900, Alegreya Sans 400/500/700/800). Dans l'app, il casse
trois promesses à la fois : hors-ligne (premier lancement sans réseau
= polices de substitution), vie privée (requête vers un tiers, adresse
IP transmise à Google, incompatible avec une déclaration « aucune
donnée collectée » propre) et autonomie du bundle (guidelines 2.5.2,
app autonome, et 4.2.3(ii), pas de téléchargement de ressources au
premier lancement sans l'annoncer). Les deux familles sont sous
**SIL Open Font License 1.1** (Cinzel : © 2020 The Cinzel Project
Authors ; Alegreya Sans : © 2013 The Alegreya Sans Project Authors),
qui autorise l'usage commercial et l'embarquement dans un produit
vendu, à condition de ne pas vendre les polices seules et de
conserver copyright et licence. Travail : télécharger les fichiers
officiels et leurs `OFL.txt`, embarquer les seules graisses utilisées
(sous-ensemble latin/latin-extendu suffit pour le français), archiver
les deux `OFL.txt` dans le dépôt et les reproduire dans l'écran
crédits (P1-1). Après cela : zéro requête réseau, testable en mode
avion.

**P0-3. Sauvegardes natives durables et honnêtes.**
Trois défauts prouvés (`BUGS.md`) : quota `localStorage` plein avalé
en silence (le jeu répond « ok », la sauvegarde est perdue), champs
perdus à la sauvegarde, chargement sans validation. S'ajoute le
risque plateforme : le stockage WebView peut être purgé par iOS, ce
qui effacerait les parties d'un joueur sans prévenir. Travail :
stockage natif Capacitor, format versionné avec migration de
l'ancien, validation au chargement (type inconnu, ids dupliqués),
message explicite en cas d'échec d'écriture, et test aller-retour
avec le réseau romain actif. C'est aussi un argument 4.2 : une
sauvegarde durable native est quelque chose que le site GitHub Pages
n'offre pas.

**P0-4. Corriger les bugs graves prouvés.**
Héros multiples côté joueur (unicité et délai de ré-invocation ne
valent que pour l'IA) et merveilles multiples avec minuteur de
victoire perdu. Ce sont des règles de victoire cassées, visibles par
un reviewer ou un joueur en une partie. La guideline 2.1(a) rejette
les binaires qui plantent ou présentent des problèmes techniques
évidents, et Apple indique que plus de 40 % des problèmes non résolus
relèvent de la 2.1. Les bugs moyens/faibles de `BUGS.md` (remboursement
de file recalculé, descriptions de tours obsolètes, double « Archer à
cheval », etc.) sont P2 sauf s'ils touchent la fiche store (une
description fausse dans l'aide = métadonnée inexacte au sens large).

**P0-5. Valider la performance sur l'iPhone de Hugo.**
Partie 6 joueurs dézoomée en fin de partie, 20–30 minutes, fluidité
et chauffe surveillées. C'est le test qui décide si LOD/cache terrain
est indispensable avant la v1. Enjeu revue : guideline 2.4.2 (ne pas
drainer la batterie ni générer de chaleur excessive) en plus du
confort de jeu. Un harness ne prouve rien ici ; seul l'appareil réel
tranche. Si le test échoue, les leviers connus (LOD selon zoom, cache
terrain, sprites pré-rendus) sont des chantiers de code source, pas
des patchs du bundle minifié — d'où P1-5.

**P0-6. Emballage Capacitor « app », pas coquille web.**
`package.json`, configuration Capacitor déclarative (le dossier
`ios/` généré par Codemagic à chaque build, faute de Mac), jeu
embarqué dans le bundle — jamais le site GitHub Pages chargé dans
l'app. Icône 1024, écrans de lancement, paysage verrouillé, plein
écran natif, zones sûres. Apports natifs minimaux mais réels face à
la 4.2 : hors-ligne total (P0-2), sauvegardes natives (P0-3), pause
automatique et reprise propre en arrière-plan, cycle de vie iOS
respecté. **Game Center est retiré du périmètre v1** : il contredit
le gel « aucun compte » et rouvre la vie privée pour un bénéfice
d'argumentation 4.2 que le contenu du jeu fournit déjà.

**P0-7. Vie privée : politique hébergée + lien dans l'app + déclaration.**
Même sans aucune collecte, la guideline 5.1.1(i) exige pour **toutes**
les apps un lien vers la politique de confidentialité dans App Store
Connect **et dans l'app, facilement accessible**, précisant quelles
données sont collectées (ici : aucune), comment, leurs usages, la
rétention/suppression et le contact. Apple exige aussi un lien de
support fonctionnel avec coordonnées à jour ; tous les liens de l'app
doivent fonctionner (guidelines 2.1 et 5.1). Travail : page simple
hébergée (politique + support peuvent partager le même hébergement),
lien dans l'écran crédits/à propos, questionnaire App Privacy rempli
« Data Not Collected » dans App Store Connect, en cohérence stricte
avec la politique. Vérifier au passage que les plugins Capacitor
embarqués n'ajoutent ni SDK de tracking ni manifeste de confidentialité
contradictoire : la déclaration couvre aussi le code tiers intégré.

**P0-8. Comptes, signature, build cloud (actions Hugo guidées).**
Compte Apple Developer Program (99 $/an selon la roadmap d'origine,
à confirmer au moment de l'inscription ; paiement récurrent, décision
Hugo), fiche App Store Connect (nom tranché en P0-1, bundle ID
définitif — non modifiable après le premier upload —, catégorie
Jeux/Stratégie), clé API App Store Connect rôle App Manager (`.p8`
téléchargée une fois, déposée uniquement dans les intégrations
sécurisées de Codemagic, jamais dans le dépôt ni par chat), compte
Codemagic connecté au dépôt, workflow iOS complet jusqu'à TestFlight.
En inscription individuelle, le nom de développeur affiché est le nom
légal de Hugo : à savoir avant de créer la fiche, ce n'est pas
modifiable ensuite.

### P1 — Avant TestFlight externe / soumission

- **P1-1. Écran « À propos / Crédits et licences »** : aucun crédit
  repéré dans le code actuel. Y mettre version, auteur, licences OFL
  des deux polices avec copyrights, mention audio généré, lien
  politique de confidentialité (P0-7) et lien support. C'est le seul
  endroit de l'app avec des liens externes, et ils sont exigés.
- **P1-2. Fiche store exacte (guideline 2.3)** : description en
  français décrivant ce qui est réellement dans la v1 (solo IA, hors
  ligne, 6 civilisations — ne pas promettre multijoueur ni campagne),
  captures paysage **du jeu en cours de partie** (2.3.3 : pas
  seulement l'écran titre), icône cohérente avec le nom choisi,
  mots-clés descriptifs sans marque tierce (pas d'« Age of Empires »,
  pas de nom d'app concurrente), classification d'âge répondue
  honnêtement (violence de stratégie antique ; métadonnées adaptées
  4+ même si l'app est classée plus haut, 2.3.8), conformité export
  (chiffrement) répondue dans App Store Connect, notes pour la revue
  expliquant : solo hors ligne, aucun compte, comment lancer une
  partie, où sont aide et crédits.
- **P1-3. TestFlight complet sur l'iPhone de Hugo** : menu, partie
  6 joueurs, sauvegarde/recharge, reprise après arrière-plan, audio,
  plein écran, mode avion de bout en bout. Testeurs internes d'abord ;
  externes seulement après relecture des règles du moment (guideline
  2.2 : une bêta TestFlight doit viser une distribution publique et
  respecter les guidelines).
- **P1-4. Aucun lien externe superflu** : pas de lien vers la version
  web GitHub Pages dans l'app ni dans la fiche (cela nourrit l'image
  « site reconditionné » de la 4.2 et brouille le hors-ligne), pas de
  lien d'achat ou de don externe, pas de réseaux sociaux. Seuls liens
  sortants : confidentialité et support, fonctionnels et à jour.
- **P1-5. Socle du dépôt** : fusionner la documentation d'audit après
  relecture, versionner rapport technique et tests (aujourd'hui hors
  dépôt), `.gitignore`, et trancher le sort du code minifié
  (dé-minification en modules = chantier principal, condition de
  presque tout correctif propre ; ou patchs ciblés en connaissance de
  cause). Sans tests versionnés, aucun correctif P0 n'est vérifiable.

### P2 — Polish v1, seulement si P0/P1 sont verts

Bugs moyens et faibles de `BUGS.md` (remboursement de file, PV d'âge
incohérents, descriptions de tours, homonymie « Archer à cheval »),
nuance du descriptif « très difficile : aucun bonus » (l'IA avance
d'âge gratuitement à temps fixe — soit corriger le texte, soit
assumer le choix de design ; un texte d'aide faux est un risque 2.3),
bonus de civilisation partiellement appliqués à arbitrer doctrine par
doctrine. Aucun de ces points ne doit retarder la soumission s'il
n'affecte ni la victoire, ni les sauvegardes, ni la fiche.

## 4. Étapes (ordre réaliste)

1. **Socle** (P1-5) et **décision nom** (P0-1) : tout le reste en dépend.
2. **Rendre le jeu app-ready sans changer le gameplay** : polices
   embarquées (P0-2), sauvegardes (P0-3), bugs graves (P0-4),
   écran crédits (P1-1), test performance réel (P0-5).
3. **Emballage Capacitor** (P0-6), configuration entièrement déclarative.
4. **Comptes et signature** (P0-8), quand le jeu est prêt à builder —
   pas avant, pour ne pas payer l'année de développeur pendant le
   chantier.
5. **TestFlight** (P1-3), corrections, rebuild jusqu'à stabilité.
6. **Fiche et revue** (P0-7, P1-2, P1-4) : politique hébergée,
   déclaration « aucune donnée collectée », captures réelles,
   soumission. Prévoir un aller-retour possible (4.2, métadonnées,
   vie privée) sans le vivre comme un échec : la réponse se prépare
   (notes de revue détaillées) plutôt qu'elle ne s'improvise.

Le vrai chantier n'est pas l'emballage : c'est la maintenabilité du
code et la tenue en fin de partie à 6 joueurs.

## 5. Reporté après la v1 (et ce que chaque réouverture coûte)

| Reporté | Pourquoi pas en v1 | Ce que ça rouvre |
|---|---|---|
| Multijoueur en ligne | Serveur, comptes, modération | Vie privée, 1.2 (contenu utilisateur), anti-triche, coûts |
| Comptes / Game Center | Contredit le gel « aucun compte » | 5.1.1(v) suppression de compte dans l'app, déclaration données |
| Achats intégrés | Aucun modèle économique décidé | 3.1, métadonnées d'achat, taxes/banque App Store Connect |
| Publicité / analytics | Contredit « aucun tracking » | ATT, déclaration données, SDK tiers et manifestes |
| Campagne / scénarios | Contenu à produire et équilibrer | Équilibrage, durée de test |
| Tutoriel de première partie | L'aide tactile existe déjà | UX à tester sur débutants |
| Replay, classement local | Confort, pas bloqueur | Format de sauvegarde étendu |
| iPad optimisé, Android | Périmètre iPhone paysage gelé | Layouts, captures, tests appareils |
| Nouvelles civilisations / doctrines | Les 6 actuelles sont terminées | Équilibrage complet |
| Dé-minification complète si non faite en P1-5 | Chantier long | Condition des évolutions ci-dessus |

## 6. Risques de refus Apple, classés

Vérifiés sur les guidelines officielles consultées le 29 décembre
2026. Classement = probabilité × impact pour **cette** app, pas en
général.

### R1 — 4.2 Minimum Functionality : le risque principal, mais défendable
Texte : l'app doit dépasser un « site web reconditionné », être utile,
unique ou « app-like », et offrir une valeur de divertissement
durable. Un simple emballage WebView du site GitHub Pages serait
refusé, et la page d'aide Apple cite explicitement « les sites web
servis dans une app iOS » parmi les causes de rejet 4.2. Défense, par
ordre de force : (a) un jeu complet et original, 6 civilisations,
parties longues contre IA — la valeur de divertissement durable est
le critère même du texte ; (b) tout embarqué, hors-ligne total, aucun
téléchargement au premier lancement (4.2.3(ii)) ; (c) sauvegardes
natives durables et reprise après arrière-plan, absentes du site ;
(d) aucun lien vers la version web. Reste un risque résiduel
d'appréciation du reviewer : le préparer dans les notes de revue
(décrire les doctrines, la durée d'une partie, le hors-ligne) plutôt
que d'ajouter des fonctions gadget. Ne pas ajouter Game Center ou un
compte « pour faire app » : cela dégrade R4 sans garantir R1.

### R2 — 4.1 Copycats + 5.2 Propriété intellectuelle : risque de perception
4.1(a) interdit de copier une app populaire avec des changements
mineurs de nom ou d'UI ; 4.1(c) interdit d'utiliser l'icône, la
marque ou le nom de produit d'un autre développeur ; 5.2.1 interdit
marques et œuvres protégées sans permission, y compris dans les
métadonnées. État réel : genre RTS antique assumé, mais nom, textes,
visuels et audio propres, aucune mention « Age of Empires » dans le
code (vérifié). Le risque n'est donc pas le contenu, c'est la
**présentation** : ne jamais écrire « Age of Empires », « AoE »,
« comme Age of… » dans le nom, le sous-titre, les mots-clés (2.3.7),
la description ou les captures ; ne pas imiter l'iconographie ou la
mise en page d'une fiche concurrente. S'y ajoute la collision de nom
avec « Gilgalon: Empires Antiques » (même catégorie) : traitée en
P0-1, c'est aujourd'hui le point 4.1/2.3 le plus concret.

### R3 — 2.3 Métadonnées exactes + 2.1 Complétude : le risque le plus fréquent
Apple indique que plus de 40 % des problèmes non résolus relèvent de
la 2.1 (crashs, contenu temporaire, informations incomplètes, liens
cassés). Pour cette app : captures montrant le jeu en partie (2.3.3),
description limitée au périmètre gelé (solo, hors ligne, pas de
multijoueur promis), nom unique et cohérent entre fiche, icône et
écran titre (2.3.7, 2.3.8), catégorie Stratégie (2.3.5), âge honnête
(2.3.6), aucun texte temporaire, liens support/confidentialité
fonctionnels. Les bugs graves P0-4 relèvent aussi de ce risque :
une règle de victoire visiblement cassée pendant la revue, c'est un
« problème technique évident » au sens de la 2.1(a).

### R4 — 5.1.1 Vie privée : risque faible si le gel tient, certain si on l'oublie
Aucune collecte, aucun compte, aucun tracking : la déclaration
« Data Not Collected » est vraie et simple, et la 5.1.1(v) (suppression
de compte) ne s'applique pas faute de compte. Mais la 5.1.1(i)
s'applique à toutes les apps : politique de confidentialité liée dans
App Store Connect **et dans l'app**, même pour dire « nous ne
collectons rien », avec rétention/suppression et contact ; plus le
questionnaire App Privacy, obligatoire pour soumettre, couvrant aussi
le code tiers intégré. Deux pièges concrets : l'`@import` Google
Fonts actuel (requête tierce incompatible avec le discours
hors-ligne/aucune collecte — P0-2) et un plugin Capacitor qui
embarquerait un SDK déclarant des données (P0-7). Si le gel tient, ce
risque tombe à quasi zéro ; c'est un argument de vente de la fiche,
pas seulement une conformité.

### R5 — Nom et disponibilité : risque de blocage administratif
Un nom déjà utilisé ou réservé dans App Store Connect empêche de
créer la fiche ; la recherche web ne prouve pas la disponibilité
(les noms réservés non publiés sont invisibles). D'où P0-1 en tout
début : créer la fiche tôt pour réserver le nom choisi, avant icône
et captures. Apple conseille un nom simple, mémorable, distinctif,
évitant les termes génériques et les noms trop proches d'apps
existantes — « Empires Antiques », générique et déjà présent dans
« Gilgalon: Empires Antiques », coche les deux cases à éviter.

### R6 — Licences des polices (OFL) : risque faible, traitement simple
Cinzel et Alegreya Sans sont sous SIL OFL 1.1 : embarquement et usage
commercial autorisés, vente des polices seules interdite, copyright
et licence à conserver. Le risque n'est pas l'interdiction, c'est
l'oubli de preuve : archiver les `OFL.txt` officiels des fichiers
exactement embarqués et les reproduire dans les crédits (P1-1). Au
sens de la 5.2, l'app ne doit contenir que du contenu créé ou
licencié : les polices licenciées OFL, l'audio généré, les visuels
propres — l'inventaire est court et propre.

### R7 — Hors-ligne et autonomie du bundle (2.5.2, 4.2.3) : risque technique
L'app doit être autonome dans son bundle et fonctionner seule, sans
télécharger de ressources au premier lancement sans l'annoncer. Après
P0-2 et P0-6, le test est binaire : mode avion, premier lancement,
partie complète, sauvegarde, relance. Tout échec à ce test est un
bloqueur interne avant d'être un risque Apple.

### R8 — Performance et chaleur (2.4.2) : risque d'usage plus que de revue
Batterie drainée ou chaleur excessive peuvent motiver un rejet, mais
le risque réel est d'abord l'expérience : fin de partie 6 joueurs
dézoomée sur l'iPhone de Hugo (P0-5). Mesures harness encourageantes,
preuve appareil manquante. À traiter comme un critère go/no-go
interne, pas comme une formalité.

### R9 — Liens externes : risque faible si on s'en tient au gel
Seuls liens sortants : confidentialité et support, exigés et
fonctionnels. Aucun lien d'achat externe, aucun renvoi vers la
version web, aucune promotion d'autre app. Dans ce périmètre, aucun
sujet 3.1 (achats) ne se pose, faute d'achat tout court.

### Hors sujet en v1 (grâce au gel)
1.2 contenu utilisateur (pas de chat ni de partage), 1.3 catégorie
Enfants (ne pas la choisir, ne pas écrire « pour enfants » dans les
métadonnées, 2.3.8), 3.1 achats, 4.8 connexion tierce, 5.3 jeux
d'argent. Chacun redevient un sujet si le périmètre correspondant est
rouvert (§5).

## 7. Critères go / no-go avant soumission

- [ ] Nom unique tranché, fiche créée, même nom partout (fiche,
      icône, écran titre, captures).
- [ ] Mode avion : premier lancement, partie complète, sauvegarde et
      recharge, sans aucune requête réseau.
- [ ] Sauvegardes natives : échec d'écriture signalé, ancien format
      migré, chargement validé.
- [ ] Héros et merveilles : unicité et minuteur prouvés par test.
- [ ] Partie 6 joueurs dézoomée 20–30 min sur l'iPhone de Hugo :
      fluidité et chauffe acceptées par lui.
- [ ] Écran crédits/licences présent, liens confidentialité et
      support fonctionnels dans l'app et dans App Store Connect.
- [ ] App Privacy « Data Not Collected » cohérente avec la politique
      hébergée et avec le code tiers réellement embarqué.
- [ ] Fiche exacte : captures de partie réelle, aucun mot-clé de
      marque tierce, âge honnête, notes de revue rédigées.
- [ ] Aucun secret dans le dépôt ; clé `.p8` uniquement dans Codemagic.

## Sources

Apple (consultées le 29 décembre 2026) :

- App Review Guidelines (4.2, 4.1, 5.2, 5.1.1, 2.3, 2.1, 2.4.2,
  2.5.2) : https://developer.apple.com/app-store/review/guidelines/
- App Review — éviter les problèmes fréquents (2.1 > 40 %, liens
  cassés, 4.2 sites reconditionnés, copycats) :
  https://developer.apple.com/app-store/review/
- Aide 4.1, éviter les rejets copycat/impersonation :
  https://developer.apple.com/help/app-review/guideline-reference/4-1-prevent-copycat-rejection
- Gérer la vie privée de l'app (URL de politique requise, déclaration
  des pratiques, code tiers inclus) :
  https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy
- Informations de version (URL de support avec coordonnées réelles,
  mots-clés sans noms d'autres apps) :
  https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/
- Créer sa page produit (nom distinctif, 30 caractères, éviter les
  noms génériques ou trop proches) :
  https://developer.apple.com/app-store/product-page/
- Préparer la distribution (bundle ID non modifiable après le premier
  upload) : https://developer.apple.com/documentation/xcode/preparing-your-app-for-distribution
- Révision des guidelines du 16 octobre 2026 :
  https://developer.apple.com/news/?id=92th7e5i

Polices et nom (consultés le 29 décembre 2026) :

- Google Fonts, FAQ (usage commercial et embarquement autorisés,
  conditions dans la licence, le plus souvent SIL OFL) :
  https://fonts.google.com/faq
- Cinzel, SIL OFL 1.1, © 2020 The Cinzel Project Authors (à confirmer
  par le `OFL.txt` du fichier embarqué) : https://fontwell.online/fonts/cinzel/
- Alegreya Sans, SIL OFL 1.1, © 2013 The Alegreya Sans Project
  Authors (idem) : https://www.fontarray.com/font/google-alegreya-sans
- « Gilgalon: Empires Antiques », jeu de stratégie déjà sur l'App
  Store : https://apps.apple.com/sn/app/gilgalon-empires-antiques/id6747208260?l=fr-FR

Documents internes : `ROADMAP.md`, `PROJECT.md`, `BUGS.md`,
`GAME_DESIGN.md` (audit du 28 décembre 2026) et inspection du jeu
`index.html` (titre, `@import` Google Fonts, absence de crédits,
aucune mention « Age of Empires »).
