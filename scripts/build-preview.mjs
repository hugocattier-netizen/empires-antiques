// Aperçu web essai simulé : src/jeu/index.html + surcouche, build "apercu".
// Usage : node scripts/build-preview.mjs [--prod]  -> index.html racine (ou apercu-prod.html)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const prod = process.argv.includes('--prod');
const jeu = readFileSync(join(root, 'src/jeu/index.html'), 'utf8');
const morceaux = [];
if (prod) morceaux.push('<script>window.__EA_BUILD__="production";</script>');
for (const f of ['config.cjs','purchases-service.cjs','surcouche.cjs'])
  morceaux.push('<script>\n' + readFileSync(join(root,'src/essai',f),'utf8') + '\n</script>');
const sortie = jeu.replace('</body>', morceaux.join('\n') + '\n</body>');
const nom = prod ? 'apercu-prod.html' : 'index.html';
writeFileSync(join(root, nom), sortie);
console.log(nom + ' écrit, build ' + (prod ? 'production' : 'apercu'));
