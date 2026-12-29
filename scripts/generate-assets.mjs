// Génère icône et splash (provisoires) depuis les sources originales
// versionnées assets/source/icon.svg et assets/source/splash.svg.
//
// Sorties :
//   resources/icon.png (1024) et resources/splash.png (2732)
//     -> format attendu par @capacitor/assets si on l'adopte un jour
//   ios/.../AppIcon.appiconset/*.png et Splash.imageset/*.png
//     -> chaque PNG existant du template est réécrit à ses dimensions
//        actuelles (le Contents.json du template fait foi, on n'y touche pas)
//   android/.../mipmap-*/ic_launcher*.png (même principe)
// Aucun canal alpha sur l'icône iOS (refus App Store sinon) : fond opaque.

import sharp from 'sharp';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const iconSvg = readFileSync(join(root, 'assets', 'source', 'icon.svg'));
const splashSvg = readFileSync(join(root, 'assets', 'source', 'splash.svg'));
const BACKGROUND = '#1a120b';
const written = [];

async function render(svg, width, height, outPath, { flatten = true } = {}) {
  mkdirSync(dirname(outPath), { recursive: true });
  let pipeline = sharp(svg, { density: 300 }).resize(width, height, { fit: 'cover' });
  if (flatten) pipeline = pipeline.flatten({ background: BACKGROUND });
  await pipeline.png().toFile(outPath);
  written.push(`${outPath.replace(root + '/', '')} (${width}x${height})`);
}

// Réécrit chaque PNG d'un dossier d'assets natif à ses dimensions actuelles.
async function refillPngs(dir, svg, label) {
  if (!existsSync(dir)) {
    console.log(`- ${label} : ${dir.replace(root + '/', '')} absent, ignoré`);
    return;
  }
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.png')).sort()) {
    const path = join(dir, name);
    const meta = await sharp(path).metadata();
    await render(svg, meta.width, meta.height, path);
  }
}

await render(iconSvg, 1024, 1024, join(root, 'resources', 'icon.png'));
await render(splashSvg, 2732, 2732, join(root, 'resources', 'splash.png'));

const iosAssets = join(root, 'ios', 'App', 'App', 'Assets.xcassets');
await refillPngs(join(iosAssets, 'AppIcon.appiconset'), iconSvg, 'icône iOS');
await refillPngs(join(iosAssets, 'Splash.imageset'), splashSvg, 'splash iOS');

const androidRes = join(root, 'android', 'app', 'src', 'main', 'res');
if (existsSync(androidRes)) {
  for (const dir of readdirSync(androidRes).filter((d) => d.startsWith('mipmap-')).sort()) {
    const full = join(androidRes, dir);
    for (const name of readdirSync(full).filter((n) => n.endsWith('.png')).sort()) {
      const path = join(full, name);
      const meta = await sharp(path).metadata();
      // ic_launcher_foreground : fond transparent (icône adaptative).
      const flatten = !name.includes('foreground');
      await render(iconSvg, meta.width, meta.height, path, { flatten });
    }
  }
  for (const dir of readdirSync(androidRes).filter((d) => d.startsWith('drawable')).sort()) {
    const splashPath = join(androidRes, dir, 'splash.png');
    if (!existsSync(splashPath)) continue;
    const meta = await sharp(splashPath).metadata();
    await render(splashSvg, meta.width, meta.height, splashPath);
  }
} else {
  console.log('- Android : dossier absent, ignoré');
}

console.log(`\n${written.length} image(s) régénérée(s) :`);
for (const line of written) console.log('  ' + line);
