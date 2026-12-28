/*
 * Tests du format de sauvegarde versionné (src/sauvegardes/format.js).
 * Zéro dépendance. Lancer depuis la racine du dépôt :
 *   node tests/sauvegarde.test.mjs
 * Code de sortie 0 si tout passe, 1 sinon.
 */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const {
  SAVE_FORMAT,
  SAVE_FORMAT_VERSION,
  createSave,
  serializeSave,
  parseSave,
  migrateSave,
  reassembleChunks,
  isSaveEnvelope,
  isLegacySave,
} = require('../src/sauvegardes/format.js');

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('PASS', name);
  } catch (err) {
    failed += 1;
    console.log('FAIL', name, '-', err.message);
  }
}

// Ancienne sauvegarde brute, telle que le bundle la sérialise (champ v: 3).
const legacyV3 = {
  v: 3,
  roads: [1, 2, 3, 999],
  roadRelays: [42],
  civ: 'romains',
  ents: [{ id: 1, type: 'legionnaire', x: 10.5, y: 20 }],
  champInconnuDuFutur: { imbrique: [true, null, 'à préserver'] },
};
const SAVED_AT = '2026-12-29T00:00:00.000Z';

test('constantes du format', () => {
  assert.equal(SAVE_FORMAT, 'empires-antiques-save');
  assert.equal(SAVE_FORMAT_VERSION, 1);
});

test('ancienne sauvegarde v3 (objet) chargée et migrée sans perte', () => {
  const result = parseSave(legacyV3, { savedAt: SAVED_AT });
  assert.equal(result.ok, true);
  assert.equal(result.migrated, true);
  assert.equal(result.sourceVersion, 3);
  assert.equal(result.envelope.format, 'empires-antiques-save');
  assert.equal(result.envelope.version, 1);
  assert.equal(result.envelope.savedAt, SAVED_AT);
  assert.deepEqual(result.payload, legacyV3);
  assert.deepEqual(migrateSave(legacyV3, { savedAt: SAVED_AT }), result.envelope);
});

test('ancienne sauvegarde v3 (chaîne JSON) chargée et migrée', () => {
  const result = parseSave(JSON.stringify(legacyV3), { savedAt: SAVED_AT });
  assert.equal(result.ok, true);
  assert.equal(result.migrated, true);
  assert.deepEqual(result.payload, legacyV3);
});

test('payload chunké (morceaux de 8000, ordre mélangé) réassemblé puis migré', () => {
  const big = { ...legacyV3, ents: 'x'.repeat(20000) };
  const text = JSON.stringify(big);
  const chunks = [];
  for (let i = 0; i < text.length; i += 8000) {
    chunks.push({ chunkSlot: 0, gen: 'test-gen', idx: chunks.length, part: text.slice(i, i + 8000) });
  }
  assert.ok(chunks.length > 1);
  const shuffled = [...chunks].reverse();
  assert.equal(reassembleChunks(shuffled), text);
  // Enregistrements complets du shim : { id, value: { idx, part } }
  const records = shuffled.map((c, i) => ({ id: 'local-' + i, value: c }));
  const result = parseSave(records, { savedAt: SAVED_AT });
  assert.equal(result.ok, true);
  assert.equal(result.migrated, true);
  assert.deepEqual(result.payload, big);
});

test('roundtrip enveloppe : create -> serialize -> parse identique', () => {
  const envelope = createSave(legacyV3, { savedAt: SAVED_AT });
  const text = serializeSave(legacyV3, { savedAt: SAVED_AT });
  assert.deepEqual(JSON.parse(text), envelope);
  const result = parseSave(text);
  assert.equal(result.ok, true);
  assert.equal(result.migrated, false);
  assert.equal(result.sourceVersion, 1);
  assert.deepEqual(result.envelope, envelope);
  assert.deepEqual(result.payload, legacyV3);
  // Réémettre une enveloppe ne la ré-enveloppe pas.
  assert.deepEqual(JSON.parse(serializeSave(envelope)), envelope);
});

test('champs inconnus préservés (payload et enveloppe)', () => {
  const envelope = {
    format: 'empires-antiques-save',
    version: 1,
    savedAt: SAVED_AT,
    metaInconnue: { appareil: 'iPhone', note: 'à garder' },
    payload: legacyV3,
  };
  const result = parseSave(JSON.stringify(envelope));
  assert.equal(result.ok, true);
  assert.deepEqual(result.envelope, envelope);
  assert.deepEqual(result.payload.champInconnuDuFutur, legacyV3.champInconnuDuFutur);
});

test('entrée jamais mutée', () => {
  const input = JSON.parse(JSON.stringify(legacyV3));
  const snapshot = JSON.stringify(input);
  const envelope = migrateSave(input, { savedAt: SAVED_AT });
  envelope.payload.roads.push(12345);
  assert.equal(JSON.stringify(input), snapshot);
});

test('sauvegardes corrompues rejetées proprement (ok:false, code explicite)', () => {
  const cases = [
    ['{json cassé', 'json_invalide'],
    ['', 'sauvegarde_vide'],
    [null, 'format_inconnu'],
    [42, 'format_inconnu'],
    [{ sansVersion: true }, 'format_inconnu'],
    [{ format: 'autre-jeu', version: 1, payload: {} }, 'format_inconnu'],
    [{ format: 'empires-antiques-save', version: 1 }, 'payload_invalide'],
    [{ format: 'empires-antiques-save', version: 1, payload: 'texte' }, 'payload_invalide'],
    [{ format: 'empires-antiques-save', version: 0, payload: {} }, 'version_invalide'],
    [{ format: 'empires-antiques-save', version: '1', payload: {} }, 'version_invalide'],
    [{ format: 'empires-antiques-save', version: 99, payload: {} }, 'version_trop_recente'],
    [[{ idx: 0, part: '{"v":3' }, { idx: 2, part: '}' }], 'chunks_incomplets'],
    [[{ idx: 0, part: 'a' }, { idx: 0, part: 'b' }], 'chunks_invalides'],
    [[], 'chunks_invalides'],
  ];
  for (const [input, code] of cases) {
    const result = parseSave(input);
    assert.equal(result.ok, false, JSON.stringify(input));
    assert.equal(result.error.code, code, JSON.stringify(input));
    assert.ok(result.error.message.length > 0);
    assert.throws(() => migrateSave(input), (err) => err.code === code);
  }
});

test('version future : rejet explicite, pas de dégradation', () => {
  const future = { format: 'empires-antiques-save', version: 2, savedAt: SAVED_AT, payload: legacyV3 };
  const result = parseSave(future);
  assert.equal(result.ok, false);
  assert.equal(result.error.code, 'version_trop_recente');
  assert.deepEqual(future.payload, legacyV3); // intacte
});

test('savedAt absent : avertissement doux, lecture acceptée', () => {
  const result = parseSave(
    { format: 'empires-antiques-save', version: 1, payload: legacyV3 },
    { savedAt: SAVED_AT },
  );
  assert.equal(result.ok, true);
  assert.equal(result.envelope.savedAt, SAVED_AT);
  assert.equal(result.warnings.length, 1);
});

test('createSave / serializeSave rejettent un payload non-objet', () => {
  for (const bad of [null, 'texte', 42, [1, 2]]) {
    assert.throws(() => createSave(bad), (err) => err.code === 'payload_invalide');
    assert.throws(() => serializeSave(bad), (err) => err.code === 'payload_invalide');
  }
});

test('helpers isSaveEnvelope / isLegacySave', () => {
  assert.equal(isSaveEnvelope(createSave(legacyV3)), true);
  assert.equal(isSaveEnvelope(legacyV3), false);
  assert.equal(isLegacySave(legacyV3), true);
  assert.equal(isLegacySave(createSave(legacyV3)), false);
  assert.equal(isLegacySave(null), false);
});

console.log(`\n${passed} PASS, ${failed} FAIL`);
process.exit(failed === 0 ? 0 : 1);
