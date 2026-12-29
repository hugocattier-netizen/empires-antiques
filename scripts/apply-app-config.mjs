// Applique app.config.json (source unique : nom provisoire, bundle ID
// définitif, version) aux fichiers natifs générés, et impose les réglages
// jeu : paysage verrouillé, plein écran, barre de statut masquée.
// Idempotent, sans Xcode : à lancer après chaque `cap add` et après tout
// changement de nom. Ne touche que ce dossier.
//
// Fichiers patchés s'ils existent :
//   capacitor.config.json, ios/App/App/Info.plist,
//   ios/App/App.xcodeproj/project.pbxproj,
//   android/app/src/main/res/values/strings.xml,
//   android/app/build.gradle, android/app/src/main/AndroidManifest.xml

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(join(root, 'app.config.json'), 'utf8'));
const { appName, appId, version, buildNumber, backgroundColor, targetedDeviceFamily } = config;
const changes = [];

function patch(relativePath, transform) {
  const path = join(root, relativePath);
  if (!existsSync(path)) {
    console.log(`- ${relativePath} : absent, ignoré`);
    return;
  }
  const before = readFileSync(path, 'utf8');
  const after = transform(before);
  if (after !== before) {
    writeFileSync(path, after);
    changes.push(relativePath);
    console.log(`~ ${relativePath} : mis à jour`);
  } else {
    console.log(`= ${relativePath} : déjà conforme`);
  }
}

// ------------------------------------------------------- capacitor.config ---
patch('capacitor.config.json', (text) => {
  const json = JSON.parse(text);
  json.appId = appId;
  json.appName = appName;
  json.backgroundColor = backgroundColor;
  return JSON.stringify(json, null, 2) + '\n';
});

// ------------------------------------------------------------- Info.plist ---
function plistSet(text, key, valueXml) {
  const pattern = new RegExp(`(<key>${key}</key>\\s*)(<[^>]+/>|<string>[^<]*</string>|<array>[\\s\\S]*?</array>)`);
  if (pattern.test(text)) return text.replace(pattern, `$1${valueXml}`);
  // Insère avant le </dict> final du plist.
  const insertAt = text.lastIndexOf('</dict>');
  return text.slice(0, insertAt) + `\t<key>${key}</key>\n\t${valueXml}\n` + text.slice(insertAt);
}
const landscape = [
  '<array>',
  '\t\t<string>UIInterfaceOrientationLandscapeLeft</string>',
  '\t\t<string>UIInterfaceOrientationLandscapeRight</string>',
  '\t</array>',
].join('\n');

patch('ios/App/App/Info.plist', (text) => {
  let out = text;
  out = plistSet(out, 'CFBundleDisplayName', `<string>${appName}</string>`);
  out = plistSet(out, 'CFBundleDevelopmentRegion', '<string>fr</string>');
  out = plistSet(out, 'UISupportedInterfaceOrientations', landscape);
  out = plistSet(out, 'UISupportedInterfaceOrientations~iphone', landscape);
  // Même verrouillage si la famille d'appareils repasse un jour à "1,2".
  out = plistSet(out, 'UISupportedInterfaceOrientations~ipad', landscape);
  // Plein écran jeu : pas de barre de statut, pas de redimensionnement
  // par multitâche (iPhone seul, voir TARGETED_DEVICE_FAMILY).
  out = plistSet(out, 'UIStatusBarHidden', '<true/>');
  out = plistSet(out, 'UIViewControllerBasedStatusBarAppearance', '<false/>');
  out = plistSet(out, 'UIRequiresFullScreen', '<true/>');
  // Aucun chiffrement propre (pas de réseau applicatif) : évite la
  // question export à chaque envoi TestFlight. À revoir si du réseau
  // applicatif chiffré sur mesure est ajouté un jour.
  out = plistSet(out, 'ITSAppUsesNonExemptEncryption', '<false/>');
  return out;
});

// ----------------------------------------------------------- project.pbxproj ---
patch('ios/App/App.xcodeproj/project.pbxproj', (text) => {
  let out = text;
  out = out.replace(/PRODUCT_BUNDLE_IDENTIFIER = [^;]+;/g, `PRODUCT_BUNDLE_IDENTIFIER = ${appId};`);
  out = out.replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${version};`);
  out = out.replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${buildNumber};`);
  out = out.replace(
    /TARGETED_DEVICE_FAMILY = "[^"]*";/g,
    `TARGETED_DEVICE_FAMILY = "${targetedDeviceFamily}";`,
  );
  return out;
});

// ---------------------------------------------------------------- Android ---
patch('android/app/src/main/res/values/strings.xml', (text) => {
  let out = text.replace(
    /(<string name="app_name">)[^<]*(<\/string>)/,
    `$1${appName}$2`,
  );
  out = out.replace(
    /(<string name="title_activity_main">)[^<]*(<\/string>)/,
    `$1${appName}$2`,
  );
  out = out.replace(
    /(<string name="package_name">)[^<]*(<\/string>)/,
    `$1${appId}$2`,
  );
  out = out.replace(
    /(<string name="custom_url_scheme">)[^<]*(<\/string>)/,
    `$1${appId}$2`,
  );
  return out;
});
patch('android/app/build.gradle', (text) => {
  let out = text.replace(/applicationId "[^"]*"/, `applicationId "${appId}"`);
  out = out.replace(/versionName "[^"]*"/, `versionName "${version}"`);
  out = out.replace(/versionCode \d+/, `versionCode ${buildNumber}`);
  return out;
});
patch('android/app/src/main/AndroidManifest.xml', (text) => {
  // Paysage verrouillé (les deux sens) sur l'activité principale.
  if (text.includes('android:screenOrientation=')) {
    return text.replace(
      /android:screenOrientation="[^"]*"/,
      'android:screenOrientation="sensorLandscape"',
    );
  }
  return text.replace(
    /(<activity[^>]*android:name="\.MainActivity")/,
    '$1\n            android:screenOrientation="sensorLandscape"',
  );
});

console.log(
  changes.length
    ? `\n${changes.length} fichier(s) mis à jour pour « ${appName} » (${appId}). ` +
      'Lancer ensuite : npx cap sync'
    : `\nAucun changement : « ${appName} » (${appId}) déjà appliqué partout.`,
);
