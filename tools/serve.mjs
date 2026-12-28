// Petit serveur statique zéro dépendance pour tester dist/ en local.
// Usage : npm run serve   (puis ouvrir http://localhost:8000)

import { readFileSync, existsSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const fichier = join(racine, "dist/index.html");
const port = Number(process.env.PORT || 8000);

if (!existsSync(fichier)) {
  console.error("dist/index.html introuvable : lance d'abord `npm run build`.");
  process.exit(1);
}

createServer((req, res) => {
  if (req.url === "/" || req.url === "/index.html") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(readFileSync(fichier));
  } else {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Introuvable");
  }
}).listen(port, () => {
  console.log(`Empires Antiques (dist/) sur http://localhost:${port}`);
});
