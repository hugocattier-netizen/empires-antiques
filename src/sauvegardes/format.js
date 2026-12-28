/*
 * Empires Antiques — format de sauvegarde versionné.
 *
 * Module autonome, zéro dépendance, compatible navigateur et Node
 * (UMD : <script> classique, CommonJS `require`, ou bundler).
 *
 * Enveloppe actuelle (version 1) :
 *   { format: 'empires-antiques-save', version: 1, savedAt: '<ISO 8601>', payload: { ... } }
 *
 * `payload` est l'état de partie tel que le jeu le sérialise aujourd'hui
 * (objet portant son propre champ `v`, par exemple `v: 3`). Ce module ne
 * connaît pas le contenu du payload et ne le transforme pas : il l'enveloppe,
 * le valide en douceur et le restitue sans perte, champs inconnus compris.
 *
 * Compatibilité :
 * - Lecture : enveloppe v1, ancienne sauvegarde brute (objet avec `v`,
 *   ou chaîne JSON de cet objet), et payload découpé en morceaux
 *   (« chunks » de 8 000 caractères du protocole actuel) réassemblé.
 * - Écriture : toujours l'enveloppe v1.
 * - Une enveloppe d'une version future (> 1) est rejetée explicitement :
 *   on ne la dégrade pas et on n'écrase jamais une sauvegarde illisible.
 * - Aucune fonction ne modifie son entrée.
 *
 * Ce module n'est pas encore branché dans index.html : voir
 * docs/SAUVEGARDES.md pour le plan de branchement.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module !== null && typeof module.exports === 'object') {
    module.exports = api;
  } else {
    root.EmpiresAntiquesSauvegarde = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SAVE_FORMAT = 'empires-antiques-save';
  var SAVE_FORMAT_VERSION = 1;

  function SaveFormatError(code, message) {
    var err = new Error(message);
    err.name = 'SaveFormatError';
    err.code = code;
    return err;
  }

  function isPlainObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  // Copie profonde des données JSON-compatibles, champs inconnus compris.
  // Évite de muter l'entrée de l'appelant (jamais d'écrasement silencieux).
  function deepClone(value) {
    if (Array.isArray(value)) {
      return value.map(deepClone);
    }
    if (isPlainObject(value)) {
      var copy = {};
      Object.keys(value).forEach(function (key) {
        copy[key] = deepClone(value[key]);
      });
      return copy;
    }
    return value;
  }

  function nowIso(options) {
    if (options && typeof options.savedAt === 'string' && options.savedAt) {
      return options.savedAt;
    }
    var now = options && options.now ? new Date(options.now) : new Date();
    return now.toISOString();
  }

  function assertPayload(payload) {
    if (!isPlainObject(payload)) {
      throw SaveFormatError(
        'payload_invalide',
        'Le payload de sauvegarde doit être un objet (état de partie sérialisé).'
      );
    }
  }

  /*
   * Crée une enveloppe v1 autour d'un payload (état de partie).
   * options.savedAt / options.now : horodatage explicite (tests, migration).
   * Lève SaveFormatError si le payload n'est pas un objet.
   */
  function createSave(payload, options) {
    assertPayload(payload);
    return {
      format: SAVE_FORMAT,
      version: SAVE_FORMAT_VERSION,
      savedAt: nowIso(options),
      payload: deepClone(payload)
    };
  }

  /*
   * Sérialise un payload, ou une enveloppe déjà créée, en chaîne JSON
   * au format enveloppe v1. Une enveloppe fournie est validée puis
   * réémise sans perte (champs inconnus de l'enveloppe préservés).
   */
  function serializeSave(payloadOrEnvelope, options) {
    if (isSaveEnvelope(payloadOrEnvelope)) {
      var parsed = parseSave(payloadOrEnvelope, options);
      if (!parsed.ok) {
        throw SaveFormatError(parsed.error.code, parsed.error.message);
      }
      return JSON.stringify(parsed.envelope);
    }
    return JSON.stringify(createSave(payloadOrEnvelope, options));
  }

  function isSaveEnvelope(value) {
    return isPlainObject(value) && value.format === SAVE_FORMAT;
  }

  function isLegacySave(value) {
    return (
      isPlainObject(value) &&
      !isSaveEnvelope(value) &&
      typeof value.v === 'number' &&
      isFinite(value.v)
    );
  }

  /*
   * Réassemble un payload découpé en morceaux, tel que le protocole actuel
   * le stocke (enregistrements { idx, part }, morceaux de 8 000 caractères).
   * Accepte aussi un simple tableau de chaînes (ordre = ordre du tableau)
   * ou les enregistrements complets { value: { idx, part } } du shim.
   * Lève SaveFormatError si un morceau manque, est en double ou mal formé :
   * jamais de réassemblage partiel silencieux.
   */
  function reassembleChunks(chunks) {
    if (!Array.isArray(chunks) || chunks.length === 0) {
      throw SaveFormatError('chunks_invalides', 'Aucun morceau de sauvegarde à réassembler.');
    }
    var parts = [];
    chunks.forEach(function (chunk, position) {
      var record = isPlainObject(chunk) && isPlainObject(chunk.value) ? chunk.value : chunk;
      var idx;
      var part;
      if (typeof record === 'string') {
        idx = position;
        part = record;
      } else if (isPlainObject(record)) {
        idx = record.idx;
        part = record.part;
      }
      // Plafond large (10 000 morceaux de 8 000 = 80 Mo) contre les idx aberrants.
      if (typeof part !== 'string' || !Number.isInteger(idx) || idx < 0 || idx > 10000) {
        throw SaveFormatError(
          'chunks_invalides',
          'Morceau de sauvegarde mal formé à la position ' + position + '.'
        );
      }
      if (parts[idx] !== undefined) {
        throw SaveFormatError('chunks_invalides', 'Morceau de sauvegarde en double : idx ' + idx + '.');
      }
      parts[idx] = part;
    });
    for (var i = 0; i < parts.length; i += 1) {
      if (parts[i] === undefined) {
        throw SaveFormatError('chunks_incomplets', 'Morceau de sauvegarde manquant : idx ' + i + '.');
      }
    }
    return parts.join('');
  }

  function failure(code, message) {
    return { ok: false, error: { code: code, message: message } };
  }

  function success(envelope, migrated, sourceVersion, warnings) {
    return {
      ok: true,
      envelope: envelope,
      payload: envelope.payload,
      migrated: migrated,
      sourceVersion: sourceVersion,
      warnings: warnings
    };
  }

  /*
   * Lit une sauvegarde, quelle que soit sa forme historique :
   *   - chaîne JSON d'une enveloppe v1 ou d'une ancienne sauvegarde brute ;
   *   - objet enveloppe v1 ;
   *   - objet ancienne sauvegarde brute (avec champ `v`, ex. v: 3) ;
   *   - tableau de morceaux { idx, part } / chaînes à réassembler.
   *
   * Ne lève jamais pour une donnée invalide : retourne
   *   { ok: true, envelope, payload, migrated, sourceVersion, warnings }
   * ou
   *   { ok: false, error: { code, message } }
   * L'appelant décide quoi faire d'un échec ; rien n'est écrasé ici.
   * `migrated` vaut true si l'entrée n'était pas déjà une enveloppe v1.
   * `sourceVersion` : version d'enveloppe lue, ou `v` du payload legacy.
   */
  function parseSave(input, options) {
    var value = input;

    if (Array.isArray(value)) {
      try {
        value = reassembleChunks(value);
      } catch (err) {
        return failure(err.code || 'chunks_invalides', err.message);
      }
    }

    if (typeof value === 'string') {
      var text = value.trim();
      if (!text) {
        return failure('sauvegarde_vide', 'Sauvegarde vide.');
      }
      try {
        value = JSON.parse(text);
      } catch (err) {
        return failure('json_invalide', 'Sauvegarde illisible : JSON invalide (' + err.message + ').');
      }
    }

    if (!isPlainObject(value)) {
      return failure('format_inconnu', 'Sauvegarde illisible : objet attendu.');
    }

    if (isSaveEnvelope(value)) {
      return parseEnvelope(value, options);
    }

    if (typeof value.format === 'string') {
      return failure('format_inconnu', 'Format de sauvegarde inconnu : ' + value.format + '.');
    }

    if (isLegacySave(value)) {
      var envelope = createSave(value, options);
      return success(envelope, true, value.v, []);
    }

    return failure(
      'format_inconnu',
      'Sauvegarde illisible : ni enveloppe ' + SAVE_FORMAT + ', ni ancienne sauvegarde avec champ v.'
    );
  }

  function parseEnvelope(value, options) {
    if (!Number.isInteger(value.version) || value.version < 1) {
      return failure('version_invalide', 'Version de sauvegarde invalide : ' + String(value.version) + '.');
    }
    if (value.version > SAVE_FORMAT_VERSION) {
      return failure(
        'version_trop_recente',
        'Sauvegarde en version ' + value.version + ', plus récente que la version ' +
          SAVE_FORMAT_VERSION + ' prise en charge : mise à jour du jeu nécessaire, ' +
          'la sauvegarde n’a pas été modifiée.'
      );
    }
    if (!isPlainObject(value.payload)) {
      return failure('payload_invalide', 'Enveloppe de sauvegarde sans payload objet.');
    }
    var warnings = [];
    var envelope = deepClone(value);
    if (typeof envelope.savedAt !== 'string' || !envelope.savedAt) {
      envelope.savedAt = nowIso(options);
      warnings.push('savedAt absent ou invalide : horodatage de lecture utilisé.');
    }
    return success(envelope, false, value.version, warnings);
  }

  /*
   * Migre n'importe quelle sauvegarde lisible (voir parseSave) vers une
   * enveloppe v1, sans perte. Lève SaveFormatError (avec `code`) si la
   * sauvegarde est illisible ou trop récente : à l'appelant de conserver
   * l'original tel quel dans ce cas.
   */
  function migrateSave(input, options) {
    var parsed = parseSave(input, options);
    if (!parsed.ok) {
      throw SaveFormatError(parsed.error.code, parsed.error.message);
    }
    return parsed.envelope;
  }

  return {
    SAVE_FORMAT: SAVE_FORMAT,
    SAVE_FORMAT_VERSION: SAVE_FORMAT_VERSION,
    SaveFormatError: SaveFormatError,
    createSave: createSave,
    serializeSave: serializeSave,
    parseSave: parseSave,
    migrateSave: migrateSave,
    reassembleChunks: reassembleChunks,
    isSaveEnvelope: isSaveEnvelope,
    isLegacySave: isLegacySave
  };
});
