# Empires Antiques — tutoriel tactile : tester en 3 minutes (Safari iPhone)

Fichier à tester : `index.html` de ce dossier (`perimetre-v1/`). C'est une copie
locale du jeu `github-pages/index.html` + une surcouche tutoriel/aide injectée
juste avant `</body>` (marqueurs `EA-TUTORIEL-V1:DEBUT` / `EA-TUTORIEL-V1:FIN`).
Aucun gameplay ni aucune règle n'ont été modifiés, aucun asset externe ajouté,
aucun push GitHub.

## Le test en 3 minutes

1. **Ouvrir** le fichier dans Safari, iPhone en **paysage**. Sur l'écran
   d'accueil, vérifier le bouton discret **« 🎓 Tutoriel »** en haut à gauche,
   sous la barre supérieure (il ne masque ni ressources, ni menu, ni minimap).
   La proposition de tutoriel ne doit **pas** recouvrir le menu principal.
   **Contrôle orientation** : tenir ensuite l'iPhone en **portrait** — le jeu
   se tourne en paysage, et le bouton, la carte tutoriel et l'aide tactile
   doivent suivre la même rotation (texte lisible dans le sens du jeu,
   zones sûres respectées), en plein écran comme hors plein écran.
2. **Lancer une nouvelle partie.** Dans la seconde qui suit, une carte basse
   « Première partie ? — Apprendre en 5 étapes » apparaît, sans bloquer la
   partie. Toucher **« Commencer → »**.
3. **Étape 1 · Sélectionner** : toucher un villageois, vérifier que le panneau
   du bas affiche ses actions. **Suivant →**
4. **Étape 2 · Donner un ordre** : toucher le sol, vérifier le drapeau de
   destination. Tester **← Retour** puis **Suivant →**.
5. **Étape 3 · Récolter puis déposer** : toucher un arbre/une ressource avec le
   villageois sélectionné ; une fois chargé, repérer le bouton **« Déposer »**
   à gauche (ou 🎯 pour choisir le bâtiment). **Suivant →**
6. **Étape 4 · Construire une maison** : villageois sélectionné → **Maison 🏠**
   dans le panneau du bas → toucher un emplacement libre. **Suivant →**
7. **Étape 5 · Avancer d'âge** : toucher le forum/centre-ville 🏛️, repérer le
   bouton de l'âge suivant (1er toucher = fiche, re-toucher = lancer ; le
   message du jeu liste les bâtiments manquants si l'avancement est refusé).
   Toucher **« Terminer ✓ »**.
8. **Aide tactile** : rouvrir via **🎓 Tutoriel**, toucher **« 📜 Aide
   tactile »**, faire défiler (gestes caméra/zoom/minimap, pause, son,
   sauvegarde), fermer via **« ✕ Fermer »**.
9. **Persistance** : recharger la page et relancer une partie : la proposition
   automatique ne doit plus apparaître (`localStorage`, clé
   `empires-antiques-tutoriel-v1-vu`), mais le bouton **🎓 Tutoriel** rouvre le
   tutoriel à tout moment. **« Passer » / « Plus tard »** ferment aussi la carte
   et marquent le tutoriel comme vu.
10. **Plein écran** (si disponible) : activer le plein écran du jeu, vérifier
    que le bouton 🎓 Tutoriel reste visible et utilisable.

Critère visé : un nouveau joueur comprend sélection, ordre, récolte,
construction et avancement d'âge en moins de 3 minutes, en essayant chaque
geste pendant que la carte reste affichée (carte basse, non bloquante).

## Ce qui a été implémenté

- Bouton **« 🎓 Tutoriel »** fixe, zones sûres `env(safe-area-inset-*)`,
  cible tactile ≥ 44 px, placé sous la barre supérieure à gauche pour ne pas
  masquer le HUD essentiel (ressources, menu, panneau du bas, minimap).
- **Première visite** : proposition non bloquante différée jusqu'au lancement
  d'une partie (détection de la disparition du bouton « NOUVELLE PARTIE »),
  avec Commencer / Plus tard / Aide tactile.
- **5 étapes guidées** non bloquantes, carte basse au-dessus du panneau du jeu
  et à gauche de la minimap : Suivant / Retour / Passer, barre de progression
  et « Étape n sur 5 ». Instructions tactiles exactes du jeu : toucher pour
  sélectionner, toucher la destination pour l'ordre, ressource pour récolter
  puis **« Déposer »**, villageois → construire une **maison**, forum/
  centre-ville → **avancer d'âge** (fiche puis re-toucher, ressources +
  bâtiments de l'âge actuel requis, port facultatif, message listant les
  manquants — vérifié dans le code du jeu).
- **Écran d'aide tactile complet** accessible depuis le tutoriel : sélection,
  ordres, double toucher, glisser un doigt (caméra / mode Sélection), pincer
  (zoom), deux doigts (caméra), minimap, récolte/dépôt, construction (menu
  villageois 2 pages), avancement d'âge, pause ⏸️, son 🔊, sauvegarde
  (Menu → Sauvegarde rapide / Enregistrer 6 emplacements / Charger),
  réinitialisation des contrôles, portrait/paysage.
- `localStorage` « tutoriel vu » (tolérant aux erreurs, ex. stockage refusé).
- Accessibilité : `aria-label`, `aria-live` sur le texte d'étape,
  `role="progressbar"`, aide en `role="dialog"`/`aria-modal` avec fermeture
  Échap et retour du focus, contours de focus visibles,
  `prefers-reduced-motion`, tous les boutons ≥ 44 px.
- CSS/JS autonomes dans l'injection, aucun asset externe (pas d'URL, pas de
  `src=`, pas d'image). La surcouche suit l'élément plein écran natif pour ne
  pas disparaître quand le jeu passe en plein écran.

## Résultats des tests (locaux, 2026-12-29)

- **Non-régression texte** : retirer l'injection du nouveau fichier redonne
  l'original **octet pour octet** (`strip == original : True`).
  Original : 721 797 octets, SHA-256
  `e87ad32bbd031a58a348d70032b9be2661562112d1e566c7c50f316212cd06b8`.
  Injection : 15 500 octets. Nouveau fichier : 737 297 octets, SHA-256
  `2cf5a5989173611123eed6a223858d456553d463578402f00eab608be97cf928`.
- **Unicité** : marqueurs DÉBUT/FIN présents exactement 1 fois chacun,
  injection située avant `</body>`, les 21 identifiants `ea-tuto-*` sont
  uniques.
- **Syntaxe JS** : les 4 scripts extraits du fichier (sauvegardes, plein
  écran, bundle du jeu, script tutoriel) passent `node --check`.
- **Démarrage jsdom** (node_modules de `~/workspace/rts`, stubs canvas/audio
  repris des harness existants, viewport 844×390) : **22 PASS, 0 FAIL**.
  Couvert : démarrage sans erreur JS, bouton unique, carte cachée sur
  l'accueil, proposition après lancement simulé, aide ouverte/fermée depuis
  le tutoriel et complète, parcours des 5 étapes dans l'ordre, Retour,
  progression aria 5/5, Terminer, `localStorage` vu = 1, réouverture manuelle,
  Passer, seconde visite sans proposition automatique mais bouton fonctionnel,
  aucune erreur JS pendant tout le parcours.

## Limites connues

- **Pas de test sur iPhone réel ni dans Safari** : jsdom ne fait ni mise en
  page ni rendu tactile. La position de la carte (au-dessus du panneau du bas,
  à gauche de la minimap) est calculée à partir des dimensions du HUD du jeu
  mis à l'échelle (scène 1280×683) et de `dvh`/`safe-area`, mais reste à
  confirmer visuellement sur l'appareil, notamment en plein écran et avec
  l'encoche/îlot dynamique.
- La détection « partie lancée » repose sur le libellé du bouton d'accueil
  « NOUVELLE PARTIE » : si ce libellé change dans le jeu, la proposition
  automatique ne s'affichera plus (le bouton 🎓 Tutoriel continuera de
  fonctionner). Vérification toutes les 800 ms, arrêt après ~48 min ou dès que
  le tutoriel est vu.
- En plein écran natif, la surcouche est déplacée dans l'élément plein écran
  du jeu (hors de l'arbre React d'origine) : comportement standard, mais à
  valider sur l'appareil ; le repli immersif n'est pas concerné.
- Le tutoriel est **guidé mais non vérifiant** : il ne détecte pas si le
  geste demandé a été réussi, le joueur avance avec Suivant. C'est le choix
  « non bloquant » ; une validation par l'état du jeu demanderait un accès à
  l'état interne (gameplay), hors périmètre.
- `localStorage` est propre au navigateur/à l'origine : ouvrir le fichier via
  une autre adresse ou un autre navigateur réaffichera la proposition.
