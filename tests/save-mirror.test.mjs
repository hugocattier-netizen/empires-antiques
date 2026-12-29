// Tests Node de la logique pure du miroir de sauvegardes.
// Lancer : node tests/save-mirror.test.mjs  (ou npm test)
import assert from 'node:assert/strict';
import {
  SAVE_KEY, decideRestore, hashString, makeEnvelope, parseEnvelope,
} from '../src/save-mirror.mjs';

let count = 0;
function check(name, fn) {
  fn();
  count++;
  console.log(`ok ${count} - ${name}`);
}

const rawA = JSON.stringify({ saves: [{ id: 'a', value: { slot: 1 } }] });
const rawB = JSON.stringify({ saves: [{ id: 'b', value: { slot: 2 } }] });

check('aller-retour enveloppe', () => {
  const env = makeEnvelope(rawA, '2026-12-29T00:00:00.000Z');
  const parsed = parseEnvelope(JSON.stringify(env));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.raw, rawA);
  assert.equal(parsed.envelope.key, SAVE_KEY);
});

check('objet records brut accepté (export web manuel)', () => {
  const parsed = parseEnvelope(rawA);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.legacy, true);
  assert.equal(parsed.raw, rawA);
});

check('JSON illisible rejeté sans lever', () => {
  assert.equal(parseEnvelope('{pas du json').ok, false);
  assert.equal(parseEnvelope('').ok, false);
  assert.equal(parseEnvelope('[1,2]').ok, false);
});

check('version future rejetée', () => {
  const env = { ...makeEnvelope(rawA), version: 99 };
  assert.equal(parseEnvelope(env).ok, false);
});

check('hash incohérent rejeté (fichier tronqué/corrompu)', () => {
  const env = makeEnvelope(rawA);
  env.data = rawB; // hash de rawA conservé
  assert.equal(parseEnvelope(env).ok, false);
});

check('premier lancement : rien à faire', () => {
  assert.equal(decideRestore({ localRaw: null, localMeta: null, native: null }), 'none');
});

check('local présent, pas de fichier : on miroite', () => {
  assert.equal(
    decideRestore({ localRaw: rawA, localMeta: null, native: null }),
    'mirror-local',
  );
});

check('stockage WebView purgé, fichier présent : restauration', () => {
  const native = parseEnvelope(makeEnvelope(rawA));
  assert.equal(
    decideRestore({ localRaw: null, localMeta: null, native }),
    'restore-reload',
  );
});

check('local et fichier identiques : rien à faire', () => {
  const native = parseEnvelope(makeEnvelope(rawA));
  assert.equal(
    decideRestore({
      localRaw: rawA,
      localMeta: { savedAt: native.savedAt, hash: hashString(rawA) },
      native,
    }),
    'none',
  );
});

check('local plus récent que le fichier : le local gagne', () => {
  const native = parseEnvelope(makeEnvelope(rawA, '2026-12-29T00:00:00.000Z'));
  assert.equal(
    decideRestore({
      localRaw: rawB,
      localMeta: { savedAt: '2026-12-29T01:00:00.000Z', hash: hashString(rawA) },
      native,
    }),
    'mirror-local',
  );
});

check('fichier plus récent et local inchangé depuis le miroir : restauration', () => {
  const native = parseEnvelope(makeEnvelope(rawB, '2026-12-29T02:00:00.000Z'));
  assert.equal(
    decideRestore({
      localRaw: rawA,
      localMeta: { savedAt: '2026-12-29T01:00:00.000Z', hash: hashString(rawA) },
      native,
    }),
    'restore-reload',
  );
});

check('horodatage inconnu et contenus différents : le local gagne (sécurité)', () => {
  const native = parseEnvelope(makeEnvelope(rawB, '2026-12-29T02:00:00.000Z'));
  assert.equal(
    decideRestore({ localRaw: rawA, localMeta: null, native }),
    'mirror-local',
  );
});

check('fichier illisible : le local est conservé et remiroité', () => {
  assert.equal(
    decideRestore({
      localRaw: rawA, localMeta: null,
      native: { ok: false, error: 'JSON illisible' },
    }),
    'mirror-local',
  );
});

console.log(`\n${count} tests OK`);
