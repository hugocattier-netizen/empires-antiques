// Vérifications statiques du scaffold, lançables sous Linux (aucun Xcode).
// Échoue (exit 1) si un réglage imposé a dérivé : bundle ID, paysage,
// plein écran, SPM sans CocoaPods, pont injecté, icône 1024 sans alpha.
// Ce que ce script NE prouve pas : compilation Swift, signature, rendu
// réel sur iPhone — voir README, section « Non vérifiable avant build cloud ».

import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = JSON.parse(readFileSync(join(root, 'app.config.json'), 'utf8'));
let failures = 0;
let checks = 0;

function check(name, condition, detail = '') {
  checks++;
  if (condition) {
    console.log(`ok ${checks} - ${name}`);
  } else {
    failures++;
    console.error(`ÉCHEC ${checks} - ${name}${detail ? ' : ' + detail : ''}`);
  }
}
function read(relative) {
  const path = join(root, relative);
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
}

// ------------------------------------------------------------ configuration ---
const capConfig = JSON.parse(read('capacitor.config.json'));
check('capacitor.config.json : bundle ID définitif', capConfig.appId === app.appId, capConfig.appId);
check('capacitor.config.json : nom provisoire', capConfig.appName === app.appName);
check('capacitor.config.json : webDir www', capConfig.webDir === 'www');

const pkg = JSON.parse(read('package.json'));
const capVersions = Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })
  .filter(([name]) => name.startsWith('@capacitor/'));
check(
  'tous les paquets @capacitor/* en majeure 8',
  capVersions.every(([, v]) => v.startsWith('^8.')),
  JSON.stringify(capVersions),
);

// -------------------------------------------------------------------- web ---
const www = read('www/index.html');
check('www/index.html présent (npm run build:web)', www !== null);
if (www) {
  const bridgeAt = www.indexOf('Pont natif Capacitor');
  const shimAt = www.indexOf('empires-antiques-records-v1');
  check('pont natif injecté avant le shim sauvegardes', bridgeAt >= 0 && bridgeAt < shimAt);
  check('aucun @import Google Fonts (hors ligne)', !www.includes('fonts.googleapis.com'));
  check('viewport-fit=cover (zones sûres)', www.includes('viewport-fit=cover'));
  check('clé de sauvegardes du jeu présente', shimAt >= 0);
}

// -------------------------------------------------------------------- iOS ---
const plist = read('ios/App/App/Info.plist');
check('projet iOS généré (ios/App/App/Info.plist)', plist !== null);
if (plist) {
  check('Info.plist : nom affiché', plist.includes(`<string>${app.appName}</string>`));
  const orientations = plist.match(/UIInterfaceOrientation\w+/g) || [];
  check(
    'Info.plist : paysage uniquement (aucun portrait)',
    orientations.length > 0 && orientations.every((o) => o.includes('Landscape')),
    orientations.join(', '),
  );
  check('Info.plist : barre de statut masquée', /UIStatusBarHidden<\/key>\s*<true\/>/.test(plist));
  check('Info.plist : plein écran requis', /UIRequiresFullScreen<\/key>\s*<true\/>/.test(plist));
  // Parse réel du plist si python3 est là (plutil sous macOS sinon).
  let parsed = 'non testé';
  try {
    execFileSync('python3', ['-c',
      'import plistlib,sys; plistlib.load(open(sys.argv[1],"rb"))',
      join(root, 'ios/App/App/Info.plist')], { stdio: 'pipe' });
    parsed = 'ok';
  } catch (err) {
    if (err.code !== 'ENOENT') parsed = 'invalide';
  }
  check('Info.plist : XML/plist valide', parsed !== 'invalide', parsed);
}
const pbxproj = read('ios/App/App.xcodeproj/project.pbxproj');
if (pbxproj) {
  const bundleIds = [...pbxproj.matchAll(/PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g)].map((m) => m[1]);
  check(
    'project.pbxproj : bundle ID partout',
    bundleIds.length > 0 && bundleIds.every((id) => id === app.appId),
    bundleIds.join(', '),
  );
  check(
    'project.pbxproj : iPhone seul (TARGETED_DEVICE_FAMILY)',
    pbxproj.includes(`TARGETED_DEVICE_FAMILY = "${app.targetedDeviceFamily}";`),
  );
}
check('SPM : ios/App/CapApp-SPM/Package.swift présent',
  existsSync(join(root, 'ios/App/CapApp-SPM/Package.swift')));
check('SPM : aucun Podfile (pas de CocoaPods)',
  !existsSync(join(root, 'ios/App/Podfile')));
const packageSwift = read('ios/App/CapApp-SPM/Package.swift') || '';
for (const plugin of ['CapacitorApp', 'CapacitorFilesystem', 'CapacitorShare',
                      'CapacitorSplashScreen', 'CapacitorStatusBar']) {
  check(`SPM : plugin ${plugin} déclaré`, packageSwift.includes(plugin));
}
check('iOS : jeu synchronisé dans ios/App/App/public/index.html',
  existsSync(join(root, 'ios/App/App/public/index.html')));

// ----------------------------------------------------------------- assets ---
const iconMeta = await sharp(join(root, 'resources/icon.png')).metadata();
check('resources/icon.png : 1024x1024', iconMeta.width === 1024 && iconMeta.height === 1024,
  `${iconMeta.width}x${iconMeta.height}`);
check('resources/icon.png : sans canal alpha (App Store)', iconMeta.hasAlpha === false);
const splashMeta = await sharp(join(root, 'resources/splash.png')).metadata();
check('resources/splash.png : 2732x2732',
  splashMeta.width === 2732 && splashMeta.height === 2732,
  `${splashMeta.width}x${splashMeta.height}`);

// ---------------------------------------------------------------- Android ---
const manifest = read('android/app/src/main/AndroidManifest.xml');
if (manifest) {
  check('Android : paysage verrouillé (sensorLandscape)',
    manifest.includes('android:screenOrientation="sensorLandscape"'));
  const gradle = read('android/app/build.gradle') || '';
  check('Android : applicationId = bundle ID', gradle.includes(`applicationId "${app.appId}"`));
} else {
  console.log('- Android absent (optionnel) : contrôles Android sautés');
}

console.log(`\n${checks - failures}/${checks} contrôles OK`);
if (failures) process.exit(1);
