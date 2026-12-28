# Empires Antiques — Game design

Document de référence, fidèle au jeu tel qu'il existe le 28 déc. 2026.
Il ne change aucune règle : il les décrit pour que les évolutions
restent cohérentes.

## Pitch

RTS tactile en français, pensé pour l'iPhone en paysage, sans clic
droit. Inspiration assumée : les RTS antiques type Age of Empires 1,
mais nom, textes et assets propres (« Âge des Légions » à l'écran,
« Empires Antiques » comme nom de projet). Ne jamais reprendre noms,
textes ou visuels d'Age of Empires, y compris dans la fiche store.

## Périmètre actuel

- 6 civilisations : Romains, Grecs, Égyptiens, Perses,
  Carthaginois, Gaulois — chacune avec une doctrine propre.
- 2 à 6 joueurs (humain + IA), équipes et diplomatie.
- IA jusqu'à « très difficile ».
- Cartes jusqu'à très grande (164), plusieurs types (plaines, côte
  méditerranéenne, archipel…).
- 4 âges : pierre, outils, bronze, fer.
- Bâtiments dont château et merveilles, héros, académie.
- Sauvegardes multiples, musiques enchaînées avec thèmes de bataille
  (audio généré par WebAudio, aucun fichier externe).
- Minimap agrandie, HUD tactile : unités à gauche, technologies à
  droite, dépôt de ressources par bouton « Déposer ».
- Objectif affiché : détruire les centres-villes adverses.

## Doctrines (terminées)

- **Grecs** : choix Athènes / Sparte à l'âge du bronze.
- **Égyptiens** : crues du fleuve (cycle crue/décrue, fermes).
- **Carthaginiens** : comptoirs.
- **Gaulois** : peuple des forêts.
- **Perses** : relais royaux.
- **Romains** : réseau logistique impérial — routes dorées actives
  reliées au forum, bâtiments reliés bonifiés, discipline, voies
  impériales à l'âge du fer. Un militaire ennemi sur une case de
  route coupe le tronçon au-delà (testé 9/9).

## Principes d'interface

- Paysage uniquement, plein écran, zones sûres iPhone respectées
  (heure, batterie, îlot dynamique ne recouvrent pas le jeu).
- Tout au tactile : sélection, ordres, files de production,
  technologies. Aucun geste ne suppose un clic droit ou un survol.
- Lisibilité avant tout : le HUD ne doit pas manger la carte.

## Équilibrage — points connus à arbitrer

Observations issues des tests du 28 déc. 2026, à confirmer comme
choix de design ou à corriger (voir `BUGS.md`) :

- L'IA avance d'âge gratuitement et instantanément à temps fixe,
  alors que le joueur paie et attend ; le descriptif « très
  difficile : aucun bonus de ressources » est à nuancer.
- Héros et merveilles : unicité et minuteurs ne sont pas garantis
  côté joueur (bugs prouvés, pas des choix).
- Plusieurs bonus de civilisation ne couvrent qu'une partie des
  unités annoncées (arcs, cavalerie, commerce) : vérifier si c'est
  voulu, doctrine par doctrine.
- Le « Fantassin furieux » gaulois annoncé n'existe pas sous ce nom ;
  l'élite d'infanterie s'appelle « Légionnaire » pour toutes les
  civilisations.

## Hors périmètre v1 (idées, pas des engagements)

Tutoriel de première partie, campagne/scénarios, replay, classement
local, multijoueur en ligne, achats intégrés. La v1 App Store vise
un jeu complet, stable, hors-ligne, sans compte et sans tracking.
