// Pont natif Capacitor — injecté par scripts/build-web.mjs comme PREMIER
// script du jeu, avant le shim sauvegardes et le bundle minifié (inchangés).
//
// Rôles, sans toucher au gameplay :
//  1. Plein écran natif : barre de statut masquée, splash masqué quand le
//     jeu est prêt (filet de sécurité 4 s dans capacitor.config.json +
//     minuteur ici), zones sûres exposées en variables CSS.
//  2. Sauvegardes persistantes : miroir du localStorage du jeu vers un
//     fichier du conteneur de l'app (voir src/save-mirror.mjs), restauration
//     + rechargement si le stockage WebView a été purgé, export/import JSON
//     pour migrer depuis la version web (origines différentes : aucune
//     migration automatique Safari -> app n'est possible, voir README).
//  3. Arrière-plan / reprise : flush des sauvegardes, suspension audio,
//     reprise audio seulement si elle jouait. La boucle du jeu est déjà
//     protégée : requestAnimationFrame s'arrête en arrière-plan et le dt
//     est borné à 0,05 s dans le bundle (vérifié), donc pas de saut de
//     simulation à la reprise.
//  4. Audio au premier toucher : reprise des AudioContext créés par le jeu
//     dès le premier geste (le jeu a aussi son bouton « ACTIVER LE SON »).
//
// En navigateur classique (version web), tout est no-op sauf l'export/import
// de sauvegardes, utile justement pour la migration vers l'app.

import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar } from '@capacitor/status-bar';
import {
  META_KEY, MIRROR_PATH, SAVE_KEY, decideRestore, hashString, makeEnvelope, parseEnvelope,
} from './save-mirror.mjs';

const isNative = Capacitor.isNativePlatform();
const state = {
  platform: Capacitor.getPlatform(),
  isNative,
  lastMirrorAt: null,
  lastMirrorError: null,
  restoredOnBoot: false,
  audioContexts: 0,
};
const log = (...args) => console.info('[pont-natif]', ...args);

// ---------------------------------------------------------------- audio ---
const audioContexts = new Set();
const wasRunning = new WeakSet();
let userGestured = false;

function trackAudioContext(ctx) {
  if (!ctx || audioContexts.has(ctx)) return ctx;
  audioContexts.add(ctx);
  state.audioContexts = audioContexts.size;
  if (userGestured && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
for (const name of ['AudioContext', 'webkitAudioContext']) {
  const Original = window[name];
  if (typeof Original !== 'function' || Original.__empiresWrapped) continue;
  function WrappedAudioContext(...args) {
    return trackAudioContext(new Original(...args));
  }
  WrappedAudioContext.prototype = Original.prototype;
  WrappedAudioContext.__empiresWrapped = true;
  try { window[name] = WrappedAudioContext; } catch { /* lecture seule : tant pis */ }
}

function unlockAudio() {
  userGestured = true;
  for (const ctx of audioContexts) {
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {});
  }
}
window.addEventListener('pointerdown', unlockAudio, { capture: true, passive: true });
window.addEventListener('touchend', unlockAudio, { capture: true, passive: true });

async function suspendAudio() {
  for (const ctx of audioContexts) {
    if (ctx.state === 'running') {
      wasRunning.add(ctx);
      try { await ctx.suspend(); } catch { /* déjà suspendu/interrompu */ }
    }
  }
}
async function resumeAudio() {
  for (const ctx of audioContexts) {
    if (wasRunning.has(ctx) && ctx.state !== 'running') {
      wasRunning.delete(ctx);
      try { await ctx.resume(); } catch { /* iOS peut exiger un geste */ }
    }
  }
}

// ------------------------------------------------------------ sauvegardes ---
function readLocal() {
  try { return window.localStorage.getItem(SAVE_KEY); } catch { return null; }
}
function readMeta() {
  try { return JSON.parse(window.localStorage.getItem(META_KEY) || 'null'); } catch { return null; }
}
function writeMeta(envelope) {
  try {
    window.localStorage.setItem(META_KEY, JSON.stringify({
      savedAt: envelope.savedAt, hash: envelope.hash,
    }));
  } catch { /* quota : le fichier natif reste la référence */ }
}

let mirrorTimer = 0;
let mirrorChain = Promise.resolve();
let pendingRaw; // undefined = rien en attente ; null = suppression

async function writeMirrorNow(raw) {
  if (!isNative) return { ok: false, error: 'web : pas de fichier natif' };
  const envelope = makeEnvelope(raw);
  await Filesystem.writeFile({
    path: MIRROR_PATH,
    directory: Directory.Data,
    encoding: Encoding.UTF8,
    recursive: true,
    data: JSON.stringify(envelope),
  });
  writeMeta(envelope);
  state.lastMirrorAt = envelope.savedAt;
  state.lastMirrorError = null;
  return { ok: true, savedAt: envelope.savedAt };
}

function scheduleMirror(raw) {
  if (!isNative) return;
  pendingRaw = raw;
  window.clearTimeout(mirrorTimer);
  mirrorTimer = window.setTimeout(() => { flushSaves().catch(() => {}); }, 300);
}

// Sérialise les écritures : jamais deux writeFile en parallèle sur le même
// fichier, et un flush pendant une écriture attend puis réécrit si besoin.
function flushSaves() {
  window.clearTimeout(mirrorTimer);
  mirrorChain = mirrorChain.then(async () => {
    if (pendingRaw === undefined) {
      const raw = readLocal();
      const meta = readMeta();
      if (raw != null && meta?.hash === hashString(raw)) return { ok: true, skipped: true };
      pendingRaw = raw;
    }
    const raw = pendingRaw;
    pendingRaw = undefined;
    try {
      return await writeMirrorNow(raw);
    } catch (err) {
      state.lastMirrorError = String(err?.message || err);
      log('miroir sauvegardes échoué :', state.lastMirrorError);
      return { ok: false, error: state.lastMirrorError };
    }
  });
  return mirrorChain;
}

// Intercepte les écritures du shim du jeu (localStorage.setItem) pour
// miroiter sans modifier le jeu. Même si setItem échoue (quota silencieux
// connu du shim), on miroite la valeur tentée : le fichier natif n'a pas
// le quota de localStorage.
const originalSetItem = Storage.prototype.setItem;
const originalRemoveItem = Storage.prototype.removeItem;
Storage.prototype.setItem = function (key, value) {
  try {
    return originalSetItem.call(this, key, value);
  } finally {
    if (key === SAVE_KEY) scheduleMirror(String(value));
  }
};
Storage.prototype.removeItem = function (key) {
  try {
    return originalRemoveItem.call(this, key);
  } finally {
    if (key === SAVE_KEY) scheduleMirror(null);
  }
};
// Filet : vérification périodique au cas où une écriture échapperait à
// l'interception (autre contexte, écriture directe...).
window.setInterval(() => {
  if (!isNative || document.hidden) return;
  const raw = readLocal();
  const meta = readMeta();
  if ((raw == null) !== (meta?.hash == null) || (raw != null && meta?.hash !== hashString(raw))) {
    scheduleMirror(raw);
  }
}, 5000);

async function bootRestore() {
  if (!isNative) return;
  let native = null;
  try {
    const { data } = await Filesystem.readFile({
      path: MIRROR_PATH, directory: Directory.Data, encoding: Encoding.UTF8,
    });
    native = parseEnvelope(typeof data === 'string' ? data : await data.text());
    if (!native.ok) log('fichier de sauvegardes illisible, local conservé :', native.error);
  } catch {
    native = null; // premier lancement : pas encore de fichier
  }
  const action = decideRestore({ localRaw: readLocal(), localMeta: readMeta(), native });
  log('démarrage sauvegardes :', action);
  if (action === 'restore-reload') {
    const guard = 'empires-antiques-restore-reload';
    if (window.sessionStorage.getItem(guard)) {
      log('restauration déjà tentée cette session, pas de boucle de rechargement');
      return;
    }
    window.sessionStorage.setItem(guard, '1');
    try {
      if (native.raw == null) window.localStorage.removeItem(SAVE_KEY);
      else originalSetItem.call(window.localStorage, SAVE_KEY, native.raw);
      writeMeta(makeEnvelope(native.raw, native.savedAt || new Date().toISOString()));
      state.restoredOnBoot = true;
      window.location.reload();
    } catch (err) {
      log('restauration impossible (quota ?) :', String(err?.message || err));
    }
  } else if (action === 'mirror-local') {
    scheduleMirror(readLocal());
  }
}

// -------------------------------------------------------- export / import ---
function exportSaves() {
  const raw = readLocal();
  if (raw == null) return { ok: false, error: 'aucune sauvegarde locale à exporter' };
  return { ok: true, json: JSON.stringify(makeEnvelope(raw), null, 2) };
}

async function downloadOrShareExport() {
  const exported = exportSaves();
  if (!exported.ok) return exported;
  const filename = 'empires-antiques-sauvegardes.json';
  if (isNative) {
    await Filesystem.writeFile({
      path: filename, directory: Directory.Documents,
      encoding: Encoding.UTF8, data: exported.json,
    });
    const { uri } = await Filesystem.getUri({ path: filename, directory: Directory.Documents });
    await Share.share({ title: 'Sauvegardes Empires Antiques', url: uri });
    return { ok: true, via: 'share', uri };
  }
  const url = URL.createObjectURL(new Blob([exported.json], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  return { ok: true, via: 'download' };
}

// Import = remplacement complet, après validation. L'ancien contenu est
// d'abord sauvegardé dans un fichier .avant-import (natif) pour pouvoir
// revenir en arrière. Recharge la page pour que le jeu relise tout.
async function importSaves(jsonText) {
  const parsed = parseEnvelope(jsonText);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  if (parsed.raw == null) return { ok: false, error: 'le fichier ne contient aucune sauvegarde' };
  if (isNative) {
    const current = readLocal();
    if (current != null) {
      try {
        await Filesystem.writeFile({
          path: `${MIRROR_PATH}.avant-import`, directory: Directory.Data,
          encoding: Encoding.UTF8, recursive: true,
          data: JSON.stringify(makeEnvelope(current)),
        });
      } catch { /* on continue : l'import demandé prime */ }
    }
  }
  try {
    originalSetItem.call(window.localStorage, SAVE_KEY, parsed.raw);
  } catch (err) {
    return { ok: false, error: `écriture locale impossible : ${err?.message || err}` };
  }
  pendingRaw = parsed.raw;
  await flushSaves();
  window.location.reload();
  return { ok: true };
}

// Panneau provisoire de migration/diagnostic : triple toucher rapide dans
// le coin supérieur gauche, ou #sauvegardes dans l'URL (version web).
// À remplacer par un vrai bouton dans le menu du jeu quand il sera branché.
function openToolsPanel() {
  if (document.getElementById('empires-native-tools')) return;
  const panel = document.createElement('div');
  panel.id = 'empires-native-tools';
  panel.style.cssText = [
    'position:fixed', 'inset:0', 'z-index:2147483647', 'display:flex',
    'align-items:center', 'justify-content:center', 'background:rgba(10,6,3,.82)',
    'font-family:system-ui,sans-serif', 'color:#f3e5c3', 'padding:24px',
    'box-sizing:border-box',
  ].join(';');
  const meta = readMeta();
  panel.innerHTML = `
    <div style="max-width:460px;width:100%;background:#241708;border:2px solid #b98a2f;
      border-radius:16px;padding:20px;box-sizing:border-box">
      <h2 style="margin:0 0 8px;font-size:20px">Sauvegardes</h2>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.45">
        Plateforme : ${state.platform}${isNative ? ' (app native)' : ' (web)'}<br>
        Dernier miroir natif : ${state.lastMirrorAt || meta?.savedAt || '—'}<br>
        ${state.lastMirrorError ? `Dernière erreur : ${state.lastMirrorError}<br>` : ''}
        Exporter produit un fichier JSON à importer dans l'autre version
        (web → app ou app → web). Importer remplace toutes les sauvegardes
        et recharge le jeu.</p>
      <div style="display:flex;flex-direction:column;gap:10px">
        <button id="ent-export" style="min-height:48px;font-size:16px;border-radius:10px;
          border:1px solid #b98a2f;background:#3d2a10;color:#f3e5c3">Exporter les sauvegardes</button>
        <label style="min-height:48px;font-size:16px;border-radius:10px;display:flex;
          align-items:center;justify-content:center;border:1px solid #b98a2f;
          background:#3d2a10;color:#f3e5c3;cursor:pointer">Importer un fichier…
          <input id="ent-import" type="file" accept="application/json,.json" hidden></label>
        <button id="ent-close" style="min-height:48px;font-size:16px;border-radius:10px;
          border:1px solid #6b4a1e;background:transparent;color:#f3e5c3">Fermer</button>
        <p id="ent-msg" style="margin:0;font-size:14px;min-height:20px"></p>
      </div>
    </div>`;
  document.body.appendChild(panel);
  const msg = panel.querySelector('#ent-msg');
  panel.querySelector('#ent-close').addEventListener('click', () => panel.remove());
  panel.querySelector('#ent-export').addEventListener('click', async () => {
    try {
      const r = await downloadOrShareExport();
      msg.textContent = r.ok ? 'Export prêt.' : `Export impossible : ${r.error}`;
    } catch (err) {
      msg.textContent = `Export impossible : ${err?.message || err}`;
    }
  });
  panel.querySelector('#ent-import').addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!window.confirm('Importer remplace toutes les sauvegardes actuelles. Continuer ?')) return;
    const r = await importSaves(await file.text());
    if (!r.ok) msg.textContent = `Import refusé : ${r.error}`;
  });
}
let cornerTaps = [];
window.addEventListener('pointerdown', (event) => {
  if (event.clientX > 64 || event.clientY > 64) { cornerTaps = []; return; }
  const now = Date.now();
  cornerTaps = [...cornerTaps.filter((t) => now - t < 700), now];
  if (cornerTaps.length >= 3) { cornerTaps = []; openToolsPanel(); }
}, { capture: true, passive: true });
if (window.location.hash === '#sauvegardes') {
  window.addEventListener('DOMContentLoaded', openToolsPanel, { once: true });
}

// ------------------------------------------------------------- cycle de vie ---
let backgrounded = false;
async function onBackground(source) {
  if (backgrounded) return;
  backgrounded = true;
  log('arrière-plan :', source);
  window.dispatchEvent(new CustomEvent('empires:native-pause', { detail: { source } }));
  await Promise.allSettled([flushSaves(), suspendAudio()]);
}
async function onForeground(source) {
  if (!backgrounded) return;
  backgrounded = false;
  log('reprise :', source);
  window.dispatchEvent(new CustomEvent('empires:native-resume', { detail: { source } }));
  await resumeAudio();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) onBackground('visibilitychange');
  else onForeground('visibilitychange');
});
window.addEventListener('pagehide', () => { onBackground('pagehide'); });
window.addEventListener('pageshow', () => { onForeground('pageshow'); });

// --------------------------------------------------------------- zones sûres ---
// Le CSS du jeu utilise déjà env(safe-area-inset-*) avec viewport-fit=cover.
// On expose aussi les valeurs mesurées en variables --safe-area-inset-*
// (le template du jeu les lit en repli) et on annule --bottom-padding,
// qui ne sert qu'à l'hôte web/Muse, pas à l'app native.
function syncSafeAreas() {
  const probe = document.createElement('div');
  probe.style.cssText = [
    'position:fixed', 'visibility:hidden', 'pointer-events:none',
    'padding-top:env(safe-area-inset-top,0px)',
    'padding-right:env(safe-area-inset-right,0px)',
    'padding-bottom:env(safe-area-inset-bottom,0px)',
    'padding-left:env(safe-area-inset-left,0px)',
  ].join(';');
  document.documentElement.appendChild(probe);
  const cs = window.getComputedStyle(probe);
  const root = document.documentElement.style;
  root.setProperty('--safe-area-inset-top', cs.paddingTop);
  root.setProperty('--safe-area-inset-right', cs.paddingRight);
  root.setProperty('--safe-area-inset-bottom', cs.paddingBottom);
  root.setProperty('--safe-area-inset-left', cs.paddingLeft);
  if (isNative) root.setProperty('--bottom-padding', '0px');
  probe.remove();
}
window.addEventListener('resize', syncSafeAreas);
window.addEventListener('orientationchange', syncSafeAreas);

// ------------------------------------------------------------------- boot ---
async function boot() {
  syncSafeAreas();
  if (isNative) {
    try { await StatusBar.hide(); } catch { /* Android/web : sans objet */ }
    App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) onForeground('appStateChange');
      else onBackground('appStateChange');
    }).catch(() => {});
    App.addListener('pause', () => onBackground('app-pause')).catch(() => {});
    App.addListener('resume', () => onForeground('app-resume')).catch(() => {});
    // Bouton retour Android : ne pas quitter la partie par accident.
    // (Sans écouteur, Capacitor quitterait l'app.) On ne fait que flusher.
    App.addListener('backButton', () => { flushSaves().catch(() => {}); }).catch(() => {});
  }
  await bootRestore();
  if (isNative) {
    // Splash masqué une fois la restauration tranchée ; le minuteur de
    // capacitor.config.json (4 s) reste le filet si ce code ne tourne pas.
    try { await SplashScreen.hide({ fadeOutDuration: 250 }); } catch { /* déjà masqué */ }
  }
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { boot().catch(() => {}); }, { once: true });
} else {
  boot().catch(() => {});
}
window.setTimeout(() => {
  if (isNative) SplashScreen.hide().catch(() => {});
}, 6000);

window.EmpiresAntiquesNative = {
  state, exportSaves, downloadOrShareExport, importSaves, flushSaves, openToolsPanel,
};
log('pont prêt :', state.platform, isNative ? 'natif' : 'web');
