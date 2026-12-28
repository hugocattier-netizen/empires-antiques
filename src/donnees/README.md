# src/donnees — données du jeu

## Ce qui est ici aujourd'hui

Rien, à part ce README. Aucune donnée n'a encore été extraite.

## Ce qui est encore dans le bundle

Toutes les données vivent dans `src/moteur/bundle.js` (minifié) :
définitions des 6 civilisations et de leurs doctrines, coûts et
statistiques des unités et bâtiments, technologies par âge (pierre,
outils, bronze, fer), héros, merveilles, paramètres d'équilibrage.
Les noms de variables y sont minifiés ; seules les chaînes de caractères
françaises (« Romains », « Âge du bronze »…) restent lisibles et servent
de points d'ancrage pour retrouver les tables.

## Plan d'extraction

1. Repérer les tables par leurs chaînes françaises, les extraire en
   constantes nommées (une par civilisation, puis unités/bâtiments/techs).
2. Extraire sans changer une seule valeur ; le test de build doit
   continuer à passer, et un test de données vérifiera les totaux
   (nombre de civilisations, d'âges, de technologies).
3. L'équilibrage reste une décision de Hugo : cette extraction ne doit
   modifier aucun coût ni bonus, seulement déplacer le code.

Prérequis : avoir d'abord un moyen de tester le jeu hors navigateur
(harness) pour prouver que le déplacement ne change rien au gameplay.
