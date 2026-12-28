# Sauvegardes — format versionné

## État actuel (avant cette PR)

- Le jeu est un fichier unique `index.html`. Les sauvegardes passent par un
  shim qui remplace le stockage Meta AI (`fetch("actions")`, protocole
  `records.*`) par `localStorage`, sous la clé
  `empires-antiques-records-v1`.
- L'état de partie sérialisé par le bundle porte son propre champ de version
  interne (`v`, actuellement `v: 3`). Il est découpé en morceaux (« chunks »)
  de 8 000 caractères, stockés en enregistrements `{ chunkSlot, gen, idx, part }`,
  plus un enregistrement d'emplacement `{ slot, name, chunked, chunks, gen }`.
- Limites connues, **non corrigées ici** (hors périmètre, aucun changement de
  gameplay) : quota `localStorage` avalé silencieusement par le shim,
  champs perdus à la sérialisation, relecture sans validation.

## Nouveau format (cette PR, non branché)

`src/sauvegardes/format.js` — module autonome, zéro dépendance, compatible
navigateur (`<script>` classique, globale `EmpiresAntiquesSauvegarde`) et
Node (`require`). Il définit une enveloppe versionnée autour de l'état de
partie existant, sans connaître ni transformer son contenu :

```json
{
  "format": "empires-antiques-save",
  "version": 1,
  "savedAt": "2026-12-29T00:00:00.000Z",
  "payload": { "v": 3, "...": "état de partie inchangé" }
}
```

API :

- `SAVE_FORMAT_VERSION` (= 1), `SAVE_FORMAT` (= `'empires-antiques-save'`)
- `createSave(payload, options?)` → enveloppe v1
- `serializeSave(payloadOuEnveloppe, options?)` → chaîne JSON enveloppe v1
- `parseSave(entrée, options?)` → `{ ok: true, envelope, payload, migrated, sourceVersion, warnings }`
  ou `{ ok: false, error: { code, message } }` — ne lève jamais pour une
  donnée invalide
- `migrateSave(entrée, options?)` → enveloppe v1, ou lève `SaveFormatError`
  (avec `code`) si la sauvegarde est illisible ou trop récente
- `reassembleChunks(morceaux)` → chaîne réassemblée, erreur explicite si un
  morceau manque ou est en double
- `isSaveEnvelope(valeur)`, `isLegacySave(valeur)`

## Compatibilité

Lecture acceptée, sans perte (champs inconnus du payload **et** de
l'enveloppe préservés, entrée jamais mutée) :

1. enveloppe v1 (objet ou chaîne JSON) ;
2. ancienne sauvegarde brute : objet avec champ `v` (ex. `v: 3`), ou sa
   chaîne JSON — migrée en enveloppe v1, `payload` strictement identique,
   `migrated: true` ;
3. payload découpé : tableau de morceaux `{ idx, part }` (ordre quelconque),
   enregistrements complets `{ value: { idx, part } }` du shim, ou tableau
   de chaînes — réassemblé puis lu comme ci-dessus.

Rejets explicites (jamais d'écrasement, jamais de lecture partielle
silencieuse) : JSON invalide, sauvegarde vide, format inconnu, payload
non-objet, version invalide, morceaux manquants/en double, et **version
future** (`version > 1` → `version_trop_recente` : on demande une mise à
jour du jeu plutôt que de dégrader la sauvegarde).

Compatibilité descendante : un ancien binaire du jeu ne sait pas lire
l'enveloppe. Tant que le branchement (ci-dessous) n'est pas fait et vérifié,
on n'écrit donc aucune enveloppe dans les emplacements existants. Après
branchement, la lecture restera double (enveloppe + brute) de façon
permanente ; seule l'écriture basculera, emplacement par emplacement, au
moment où le joueur sauvegarde.

## Non branché dans cette PR — plan de branchement

Volontairement, `index.html` n'est pas touché : aucun changement visible,
aucun risque pour les sauvegardes existantes. Le branchement se fera dans
une PR suivante, après le socle (extraction du shim / scripts), en prouvant
chaque étape :

1. Inclure `format.js` dans le bundle (ou l'inliner) sans changer le reste :
   vérifier que `index.html` généré ne diffère que de l'ajout du module.
2. Lecture : au chargement d'un emplacement, réassembler les morceaux puis
   `parseSave(...)`. Si `ok`, donner `payload` au code actuel (inchangé).
   Si échec, afficher l'erreur et **ne rien écraser** (comportement actuel
   à conserver en secours pendant la transition).
3. Écriture : sérialiser `serializeSave(état)` puis découper en morceaux de
   8 000 comme aujourd'hui (protocole `records.*` et clé `localStorage`
   inchangés). Vérifier le quota : ne confirmer la sauvegarde au joueur que
   si l'écriture a réellement réussi.
4. Tests avant fusion : ancienne sauvegarde v3 réelle chargée, nouvelle
   sauvegarde relue après redémarrage, emplacement corrompu rejeté sans
   perte des autres, puis test manuel Safari iPhone (menu, sauvegarde,
   rechargement) sur l'aperçu de PR.

## Tests

Zéro dépendance, lançables directement par Node (pas de `package.json`
requis) :

```sh
node tests/sauvegarde.test.mjs
```

Couverture : ancienne sauvegarde v3 (objet, chaîne JSON, morceaux de
8 000 mélangés) chargée/migrée sans perte, aller-retour enveloppe,
sauvegardes corrompues rejetées proprement avec codes d'erreur, version
future rejetée sans dégradation, champs inconnus préservés, entrée jamais
mutée.
