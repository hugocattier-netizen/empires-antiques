// Build web de la coque native : prend le jeu HTML unique existant,
// injecte le pont natif comme premier script, écrit www/index.html
// (webDir Capacitor). Le jeu lui-même n'est pas modifié : ni le shim
// sauvegardes, ni le plein écran web, ni le bundle minifié.
//
// Source du jeu, par ordre de priorité :
//   1. --source <chemin>  ou variable GAME_SOURCE_HTML
//   2. ../index.html                    (dossier intégré à la racine du dépôt)
//   3. ../github-pages/index.html       (arborescence locale actuelle)
//   4. ../pr-socle/dist/index.html      (socle PR, après son `npm run build`)
// Le candidat retenu doit contenir la clé de sauvegardes du jeu.
//
// Seule retouche du HTML : le @import Google Fonts est retiré (l'app doit
// démarrer hors ligne, sans requête réseau ; les polices de repli du CSS
// prennent le relais). Documenté dans le README comme compromis connu.

import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SAVE_MARKER = 'empires-antiques-records-v1';

function pickSource() {
  const argIndex = process.argv.indexOf('--source');
  const explicit = argIndex >= 0 ? process.argv[argIndex + 1] : process.env.GAME_SOURCE_HTML;
  const candidates = explicit
    ? [resolve(explicit)]
    : [
        join(root, 'src', 'jeu', 'index.html'),
        join(root, '..', 'github-pages', 'index.html'),
        join(root, '..', 'pr-socle', 'dist', 'index.html'),
      ];
  for (const candidate of candidates) {
    if (!existsSync(candidate)) continue;
    const html = readFileSync(candidate, 'utf8');
    if (!html.includes(SAVE_MARKER)) {
      throw new Error(`${candidate} ne contient pas ${SAVE_MARKER} : ce n'est pas le jeu attendu.`);
    }
    return { path: candidate, html };
  }
  throw new Error(
    'Jeu source introuvable. Cherché :\n  ' + candidates.join('\n  ') +
    '\nFournir --source <index.html> ou GAME_SOURCE_HTML=<index.html>.',
  );
}

const { path: sourcePath, html: sourceHtml } = pickSource();
const sourceSha = createHash('sha256').update(sourceHtml).digest('hex');

const bundle = await build({
  entryPoints: [join(root, 'src', 'native-bridge.js')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020', 'safari15'],
  minify: true,
  write: false,
  logLevel: 'warning',
});
let bridge = bundle.outputFiles[0].text;
if (bridge.includes('</script')) bridge = bridge.replaceAll('</script', '<\\/script');
const bridgeSha = createHash('sha256').update(bridge).digest('hex');

let html = sourceHtml;
const fontsImport = /@import url\(['"]https:\/\/fonts\.googleapis\.com[^)]*\);\s*/g;
const fontsRemoved = (html.match(fontsImport) || []).length;
html = html.replace(fontsImport, '/* polices distantes retirées pour l’app native hors ligne */\n');

if (!html.includes('viewport-fit=cover')) {
  html = html.replace(
    /(<meta name="viewport" content="[^"]*)"/,
    '$1, viewport-fit=cover"',
  );
}

const firstScript = html.indexOf('<script');
if (firstScript < 0) throw new Error('Aucun <script> dans le jeu source : injection impossible.');
const injection =
  `<script>/* Pont natif Capacitor (src/native-bridge.js) — ne pas éditer ici, ` +
  `régénéré par scripts/build-web.mjs. */\n${bridge}</script>\n` +
  `<style id="empires-native-shell">html,body{background:#1a120b;overscroll-behavior:none}` +
  `body{-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}</style>\n`;
html = html.slice(0, firstScript) + injection + html.slice(firstScript);

// Essai + paywall simulé : le build natif est un build de production,
// la simulation de déblocage y est donc impossible (voir docs/MONETISATION.md).
// L'aperçu web (index.html racine) reste en build "apercu" avec ?ea-debug=1.
const essai = ['config.cjs','purchases-service.cjs','surcouche.cjs']
  .map(f => '<script>\n' + readFileSync(join(root,'src','essai',f),'utf8') + '\n</script>').join('\n');
html = html.replace('</body>', '<script>window.__EA_BUILD__="production";</script>\n' + essai + '\n</body>');
mkdirSync(join(root, 'www'), { recursive: true });
writeFileSync(join(root, 'www', 'index.html'), html);
writeFileSync(
  join(root, 'www', 'build-info.json'),
  JSON.stringify({
    source: relative(root, sourcePath),
    sourceSha256: sourceSha,
    sourceBytes: Buffer.byteLength(sourceHtml),
    bridgeSha256: bridgeSha,
    bridgeBytes: Buffer.byteLength(bridge),
    fontsImportsRemoved: fontsRemoved,
    outputBytes: Buffer.byteLength(html),
  }, null, 2) + '\n',
);
console.log(`Jeu source : ${sourcePath}`);
console.log(`  sha256 ${sourceSha} (${Buffer.byteLength(sourceHtml)} octets)`);
console.log(`Pont natif : ${Buffer.byteLength(bridge)} octets, sha256 ${bridgeSha}`);
console.log(`@import Google Fonts retirés : ${fontsRemoved}`);
console.log(`www/index.html : ${Buffer.byteLength(html)} octets`);
