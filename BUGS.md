# Bugs et risques connus

État au 28 décembre 2026, issu des tests hors dépôt (41 PASS,
12 bugs prouvés, réseau romain 9/9, sauvegarde aller-retour OK).
« Prouvé » = reproduit par un test, pas une impression.
Aucun de ces points n'est corrigé par l'audit documentaire.

## Graves — à corriger avant TestFlight public

1. **Héros multiples côté joueur** : l'unicité du héros et le délai
   de ré-invocation ne valent que pour l'IA ; le joueur peut en
   produire plusieurs.
2. **Merveilles multiples / minuteur perdu** : on peut poser
   plusieurs merveilles ; le minuteur de victoire n'est posé qu'à
   l'achèvement de la première, une seconde merveille peut rester
   sans minuteur après destruction de la première.
3. **Quota de sauvegarde silencieux** : quand `localStorage` est
   plein, l'écriture échoue mais le jeu répond « ok » : sauvegarde
   perdue sans aucun message. À corriger en priorité, c'est de la
   perte de données silencieuse.

## Moyens

4. Remboursement de file recalculé au prix courant : exploit
   possible à +10 % (mettre en file avant un bonus, annuler après).
5. Champs perdus à la sauvegarde (recharge de capacité du héros
   remise à zéro, bonus de relais perse, etc.).
6. Chargement de sauvegarde sans validation : type inconnu ou ids
   dupliqués peuvent planter la partie plus tard.
7. Bonus d'infanterie romaine +25 % PV partiellement appliqué
   (corrigé pour shieldman/garde par les patchs du 28 déc. ; à
   re-vérifier dans les tests versionnés).

## Faibles / imprécisions

8. PV d'âge incohérents entre vieillissement et formation.
9. Descriptions de tours obsolètes par rapport aux valeurs réelles.
10. Deux unités différentes portent le même nom « Archer à cheval ».
11. Repli de taille de carte legacy incohérent avec les tailles
    réelles (84/108/132/164).
12. Remboursement de démolition à ~100 % qui rend 1 ressource au
    lieu de 0.

## Positionnement et déplacements — défauts restants classés

- Apparition d'unités sans contrôle d'obstacle ; traversée de murs
  possible en évasion.
- Emplacement de récolte parfois impraticable.
- Choix du dépôt en distance euclidienne, sans repli si inaccessible.
- Formation naïve : croisements d'unités, pas d'assignation de places.
- Fantôme de placement de bâtiment sans garde-fou d'accès ni
  brouillard de guerre.
- Les deux défauts P0 (plafond de pathfinding, budget contourné)
  ont été corrigés le 28 déc. : détours longs sur grande carte et
  ordres de groupe ne bloquent plus une image.

## Performance — mesures et limites

Mesuré en harness CPU seul, 6 joueurs, carte 164, très difficile :
14,7 → 9,6 ms par image au zoom par défaut après correctifs
(−35 %, appels de dessin −48 %), 18,8 → 16,2 ms dézoomé, minimap
allégée de 55 %. Non mesuré : rasterisation GPU, thermique, iPhone
réel. Le risque restant est la fin de partie dézoomée à 6 joueurs.
Leviers connus si besoin : niveau de détail selon le zoom, cache
terrain, sprites pré-rendus — chantiers de code source, pas des
patchs du bundle minifié.

## Risques store (pas des bugs, mais à traiter)

- Guideline Apple 4.2 : ne pas livrer un simple emballage du site.
- Guideline 5.2 / 4.1 : aucune marque, texte ou asset d'Age of
  Empires, y compris dans la fiche store ; vérifier le nom.
- Polices chargées depuis Google Fonts : à embarquer, licence à
  vérifier.
- Vie privée : politique hébergée + déclaration App Store Connect,
  même sans tracking.
- Sauvegardes WebView purgeables par iOS : stockage natif à prévoir.
