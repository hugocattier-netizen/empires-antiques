// Logique pure du miroir de sauvegardes (testable sous Node, sans Capacitor).
//
// Le jeu (shim existant, inchangé) lit/écrit ses sauvegardes et chroniques
// en synchrone dans localStorage, sous une seule clé. La coque native ne
// touche ni à ce format ni à cette clé : elle recopie la chaîne brute dans
// un fichier du conteneur de l'app (Filesystem, Directory.Data), enveloppée
// avec un horodatage, pour survivre à une purge du stockage WebView.
//
// Règle de sécurité : en cas de doute, on n'écrase jamais la copie locale
// (potentiellement la plus récente, écrite par le jeu) par le fichier.

export const SAVE_KEY = 'empires-antiques-records-v1';
export const META_KEY = 'empires-antiques-native-mirror-meta-v1';
export const MIRROR_FORMAT = 'empires-antiques-native-mirror';
export const MIRROR_VERSION = 1;
export const MIRROR_PATH = 'sauvegardes/empires-antiques-records-v1.json';

// Hash non cryptographique, uniquement pour détecter un changement.
export function hashString(str) {
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export function makeEnvelope(raw, savedAt = new Date().toISOString()) {
  return {
    format: MIRROR_FORMAT,
    version: MIRROR_VERSION,
    key: SAVE_KEY,
    savedAt,
    hash: raw == null ? null : hashString(raw),
    // Chaîne localStorage brute, verbatim : le format interne du jeu
    // (collections records.*, morceaux de 8 000 caractères) est opaque ici.
    data: raw ?? null,
  };
}

// Accepte : une enveloppe miroir, ou l'objet records brut (export manuel
// depuis la version web), ou sa chaîne JSON. Ne lève jamais.
export function parseEnvelope(input) {
  let value = input;
  if (typeof input === 'string') {
    if (!input.trim()) return { ok: false, error: 'fichier vide' };
    try { value = JSON.parse(input); } catch { return { ok: false, error: 'JSON illisible' }; }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, error: 'format inconnu (objet attendu)' };
  }
  if (value.format === MIRROR_FORMAT) {
    if (value.version > MIRROR_VERSION) {
      return { ok: false, error: `version ${value.version} trop récente (max ${MIRROR_VERSION})` };
    }
    if (value.key !== SAVE_KEY) return { ok: false, error: `clé inattendue : ${value.key}` };
    if (value.data !== null && typeof value.data !== 'string') {
      return { ok: false, error: 'champ data invalide (chaîne attendue)' };
    }
    if (typeof value.data === 'string') {
      try { JSON.parse(value.data); } catch { return { ok: false, error: 'data : JSON interne illisible' }; }
      if (value.hash && value.hash !== hashString(value.data)) {
        return { ok: false, error: 'hash incohérent : fichier corrompu ou tronqué' };
      }
    }
    return { ok: true, envelope: value, raw: value.data ?? null, savedAt: value.savedAt ?? null };
  }
  // Objet records brut (celui que le shim stocke) : on l'enveloppe.
  const raw = JSON.stringify(value);
  return { ok: true, envelope: makeEnvelope(raw, null), raw, savedAt: null, legacy: true };
}

// Décide quoi faire au démarrage, une fois le fichier natif lu (async).
// localRaw : contenu localStorage actuel (ou null)
// localMeta : { savedAt, hash } du dernier miroir réussi, ou null
// native : résultat parseEnvelope du fichier, ou null si absent/illisible
// Retour : 'none' | 'mirror-local' (écrire le fichier) |
//          'restore-reload' (réécrire localStorage puis recharger la page,
//          car le jeu a déjà pu lire un état vide/périmé)
export function decideRestore({ localRaw, localMeta, native }) {
  const nativeRaw = native?.ok ? native.raw : null;
  if (nativeRaw == null) {
    return localRaw == null ? 'none' : 'mirror-local';
  }
  if (localRaw == null) return 'restore-reload';
  if (localRaw === nativeRaw) return 'none';
  const localAt = localMeta?.savedAt ? Date.parse(localMeta.savedAt) : NaN;
  const nativeAt = native.savedAt ? Date.parse(native.savedAt) : NaN;
  // Fichier strictement plus récent que le dernier miroir connu ET le
  // contenu local est exactement celui de ce dernier miroir : le local
  // est périmé (ex. restauration), on restaure le fichier.
  if (
    Number.isFinite(localAt) && Number.isFinite(nativeAt) && nativeAt > localAt &&
    localMeta?.hash === hashString(localRaw)
  ) {
    return 'restore-reload';
  }
  // Sinon le local gagne toujours : il a pu être écrit par le jeu après
  // le dernier miroir (ou l'horodatage est inconnu). On le remiroite.
  return 'mirror-local';
}
