#!/usr/bin/env node
/* Tests automatiques essai + paywall (jsdom, jeu réel injecté).
   Lancer depuis ~/workspace/rts/essai-simule :  node tests/run-tests.js
   Reconstruit d'abord apercu.html et apercu-prod.html via build.js. */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { JSDOM } = require('jsdom');

const ici = path.join(__dirname, '..');
execFileSync(process.execPath, [path.join(ici, 'scripts', 'build-preview.mjs')], { stdio: 'inherit' });
execFileSync(process.execPath, [path.join(ici, 'scripts', 'build-preview.mjs'), '--prod'], { stdio: 'inherit' });
const HTML_APERCU = fs.readFileSync(path.join(ici, 'index.html'), 'utf8');
const HTML_PROD = fs.readFileSync(path.join(ici, 'apercu-prod.html'), 'utf8');

const sleep = ms => new Promise(r => setTimeout(r, ms));
let reussis = 0, echoues = 0;
function verifie(nom, condition, detail) {
  if (condition) { reussis++; console.log('  ✓ ' + nom); }
  else { echoues++; console.log('  ✗ ' + nom + (detail ? ' — ' + detail : '')); }
}

function chargerJeu(html, options) {
  options = options || {};
  const erreurs = [];
  const dom = new JSDOM(html, {
    url: options.url || 'http://localhost/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(w) {
      if (options.stockage) {
        for (const [k, v] of Object.entries(options.stockage)) w.localStorage.setItem(k, v);
      }
      w.HTMLCanvasElement.prototype.getContext = function () {
        if (this._ctx) return this._ctx;
        const grad = { addColorStop() {} };
        const ctx = new Proxy({
          canvas: this, measureText: () => ({ width: 10 }),
          createLinearGradient: () => grad, createRadialGradient: () => grad,
          createPattern: () => null,
          getImageData: (x, y, ww, hh) => ({ data: new Uint8ClampedArray(ww * hh * 4), width: ww, height: hh })
        }, { get: (t, p) => p in t ? t[p] : (() => {}), set: (t, p, v) => { t[p] = v; return true; } });
        return this._ctx = ctx;
      };
      const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} });
      w.AudioContext = w.webkitAudioContext = class {
        constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; this.sampleRate = 44100; }
        createOscillator() { return { connect() {}, start() {}, stop() {}, frequency: param(), detune: param(), type: '' }; }
        createGain() { return { connect() {}, gain: param() }; }
        createBiquadFilter() { return { connect() {}, frequency: param(), Q: param(), type: '' }; }
        createBuffer(c, l) { return { getChannelData: () => new Float32Array(l) }; }
        createBufferSource() { return { connect() {}, start() {}, stop() {}, buffer: null, loop: false, playbackRate: param() }; }
        createDynamicsCompressor() { return { connect() {}, threshold: param(), ratio: param() }; }
        resume() { return Promise.resolve(); }
      };
      w.matchMedia = w.matchMedia || (q => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {} }));
      w.ResizeObserver = class { observe() {} disconnect() {} };
      w.scrollTo = () => {};
      w.HTMLElement.prototype.scrollIntoView = () => {};
      Object.defineProperty(w, 'innerWidth', { value: options.portrait ? 390 : 1280, configurable: true });
      Object.defineProperty(w, 'innerHeight', { value: options.portrait ? 844 : 720, configurable: true });
      w.addEventListener('error', e => erreurs.push(String(e.message || e.error)));
    }
  });
  return { dom, w: dom.window, d: dom.window.document, erreurs };
}

const boutons = d => [...d.querySelectorAll('button')];
const trouver = (d, re) => boutons(d).find(b => re.test(b.textContent));
const texteNet = b => b.textContent.split('🔒 Version complète').join('').replace(/\s+/g, ' ').trim();
const exact = (d, t) => boutons(d).find(b => texteNet(b) === t);
async function attendreMenu(d, attendreDefautEssai) {
  for (let i = 0; i < 60; i++) {
    const pret = trouver(d, /NOUVELLE PARTIE/) && exact(d, '2') &&
      (!attendreDefautEssai || exact(d, '2').classList.contains('sel'));
    if (pret) { await sleep(400); return true; }
    await sleep(250);
  }
  return false;
}
async function fermerPaywall(w, d) {
  const b = d.querySelector('#ea-paywall .ea-plus-tard');
  if (b) b.click();
  await sleep(150);
}

/* Transforme une vraie sauvegarde d'essai en sauvegarde au contenu verrouillé
   (civilisation Perses, 4 joueurs, grande carte, Difficile), même emplacement. */
function rendreVerrouillee(stockageBrut) {
  const db = JSON.parse(stockageBrut);
  const coll = db.sauvegardes;
  const meta = coll.find(r => r.value && r.value.slot === 1);
  const chunks = coll.filter(r => r.value && r.value.chunkSlot === 1)
    .sort((a, b) => a.value.idx - b.value.idx);
  const payload = JSON.parse(chunks.map(c => c.value.part).join(''));
  payload.civs[0] = 'perses';
  payload.players = 4;
  payload.size = 2;       /* Grande */
  payload.diff = 1.4;     /* Difficile */
  meta.value.summary.civ = 'Perses';
  meta.value.summary.players = 4;
  meta.value.name = 'Perses · sauvegarde verrouillée de test';
  const texte = JSON.stringify(payload);
  const morceaux = [];
  for (let i = 0; i < texte.length; i += 8000) morceaux.push(texte.slice(i, i + 8000));
  db.sauvegardes = coll.filter(r => !(r.value && r.value.chunkSlot === 1));
  morceaux.forEach((part, idx) => db.sauvegardes.push({
    id: 'test-chunk-' + idx,
    value: { chunkSlot: 1, gen: meta.value.gen, idx, part }
  }));
  meta.value.chunks = morceaux.length;
  return JSON.stringify(db);
}

(async () => {
  /* ---------- 1. Config : limites centralisées, aucun prix en dur ---------- */
  console.log('\n[1] Configuration');
  const config = require(path.join(ici, 'src/essai/config.cjs'));
  verifie('essai : 3 civilisations', config.essai.civilisations.length === 3);
  verifie('essai : Petite/Moyenne', JSON.stringify(config.essai.taillesCarte) === '["Petite","Moyenne"]');
  verifie('essai : Facile/Normal', JSON.stringify(config.essai.difficultes) === '["Facile","Normal"]');
  verifie('essai : 1 IA (2 joueurs max)', config.essai.joueursMax === 2);
  verifie('essai : 1 emplacement', config.essai.emplacementsSauvegarde.length === 1);
  verifie('complet : 6 civilisations, 6 joueurs max, 7 emplacements',
    config.complet.civilisations.length === 6 && config.complet.joueursMax === 6 &&
    config.complet.emplacementsSauvegarde.length === 7);
  const sources = ['config.cjs', 'purchases-service.cjs', 'surcouche.cjs']
    .map(f => fs.readFileSync(path.join(ici, 'src/essai', f), 'utf8')).join('\n');
  verifie('aucun prix en dur (€ / $ / priceString littéral)',
    !/\d+[.,]?\d*\s*€/.test(sources) && !/priceString\s*[:=]\s*['"]/.test(sources));

  /* ---------- 2. Premier lancement : pas de paywall, badges, défaut 2 joueurs ---------- */
  console.log('\n[2] Premier lancement (essai, aperçu local)');
  let jeu = chargerJeu(HTML_APERCU);
  let { w, d } = jeu;
  verifie('menu rendu', await attendreMenu(d, true));
  verifie('écran de paiement fermé au premier lancement', !w.EmpiresAntiquesEssai.paywallOuvert());
  verifie('défaut réglé sur 2 joueurs (1 IA)', exact(d, '2').classList.contains('sel'));
  const badgeSur = re => { const b = trouver(d, re); return !!(b && b.querySelector('.ea-badge')); };
  for (const nom of ['Perses', 'Carthaginois', 'Gaulois', 'Grande · 132', 'Très grande · 164', 'Difficile', 'Très difficile', '2 contre 2']) {
    verifie('badge verrouillé visible : ' + nom, badgeSur(new RegExp(nom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))));
  }
  for (const t of ['3', '4', '5', '6']) {
    verifie('badge verrouillé visible : ' + t + ' joueurs', !!exact(d, t).querySelector('.ea-badge'));
  }
  for (const nom of ['Romains', 'Grecs', 'Égyptiens', 'Petite · 84', 'Moyenne · 108', 'Facile', 'Normal']) {
    verifie('pas de badge (essai) : ' + nom, !badgeSur(new RegExp(nom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))));
  }
  verifie('pas de badge : 2 joueurs', !exact(d, '2').querySelector('.ea-badge'));

  /* ---------- 3. Chaque contenu verrouillé ouvre le paiement ---------- */
  console.log('\n[3] Clic sur chaque contenu verrouillé');
  const verrouilles = [
    ['Perses', () => trouver(d, /Perses/)],
    ['Carthaginois', () => trouver(d, /Carthaginois/)],
    ['Gaulois', () => trouver(d, /Gaulois/)],
    ['Grande', () => exact(d, 'Grande · 132')],
    ['Très grande', () => exact(d, 'Très grande · 164')],
    ['Difficile', () => exact(d, 'Difficile')],
    ['Très difficile', () => exact(d, 'Très difficile')],
    ['3 joueurs', () => exact(d, '3')],
    ['6 joueurs', () => exact(d, '6')],
    ['2 contre 2', () => trouver(d, /2 contre 2/)]
  ];
  for (const [nom, cible] of verrouilles) {
    const btn = cible();
    btn.click();
    await sleep(200);
    verifie(nom + ' -> écran de paiement ouvert', w.EmpiresAntiquesEssai.paywallOuvert());
    verifie(nom + ' -> sélection inchangée', !btn.classList.contains('sel'));
    await fermerPaywall(w, d);
  }
  /* Contenu du paywall (rouvert via Perses) */
  trouver(d, /Perses/).click();
  await sleep(250);
  const textePaywall = d.querySelector('#ea-paywall').textContent.replace(/\s+/g, ' ');
  verifie('paywall : paiement unique, pas d’abonnement', /Paiement unique — pas d’abonnement/.test(textePaywall));
  verifie('paywall : prix fourni par le store (aucun montant)', /prix sera affiché par le store/i.test(textePaywall) && !/\d+\s*€/.test(textePaywall));
  verifie('paywall : liste du débloqué', /6 civilisations/.test(textePaywall) && /5 adversaires IA/.test(textePaywall));
  verifie('paywall : bouton Restaurer mon achat', !!trouver(d, /Restaurer mon achat/));
  verifie('paywall : mention simulation en aperçu', /déblocage simulé/.test(textePaywall));
  await fermerPaywall(w, d);

  /* ---------- 4. Partie d'essai jouable + sauvegarde emplacement 1 ---------- */
  console.log('\n[4] Partie d’essai jouable et sauvegarde');
  trouver(d, /Grecs/).click(); await sleep(200);
  verifie('Grecs sélectionnable en essai', trouver(d, /Grecs/).classList.contains('sel'));
  exact(d, 'Petite · 84').click();
  exact(d, 'Facile').click();
  await sleep(200);
  verifie('Petite + Facile sans paywall', !w.EmpiresAntiquesEssai.paywallOuvert());
  trouver(d, /NOUVELLE PARTIE/).click();
  await sleep(2500);
  verifie('partie démarrée (canvas + menu)', d.querySelectorAll('canvas').length > 0 && !!trouver(d, /☰ Menu/));
  verifie('pas de paywall en pleine partie', !w.EmpiresAntiquesEssai.paywallOuvert());
  trouver(d, /☰ Menu/).click(); await sleep(700);
  verifie('sauvegarde rapide badgée en essai', badgeSur(/Sauvegarde rapide/));
  trouver(d, /Enregistrer…/).click(); await sleep(900);
  const enregistrer = boutons(d).filter(b => /Enregistrer ici/.test(b.textContent));
  verifie('7 emplacements affichés (rapide + 1..6)', enregistrer.length === 7, 'trouvés: ' + enregistrer.length);
  verifie('emplacement 1 sans badge', !enregistrer[1].querySelector('.ea-badge'));
  verifie('emplacements rapide/2..6 badgés',
    [0, 2, 3, 4, 5, 6].every(i => !!enregistrer[i].querySelector('.ea-badge')));
  enregistrer[2].click(); await sleep(300);
  verifie('enregistrer sur emplacement 2 -> paywall', w.EmpiresAntiquesEssai.paywallOuvert());
  await fermerPaywall(w, d);
  enregistrer[1].click(); await sleep(2500);
  const stockageEssai = w.localStorage.getItem('empires-antiques-records-v1');
  const dbEssai = stockageEssai ? JSON.parse(stockageEssai) : null;
  const metaSlot1 = dbEssai && dbEssai.sauvegardes.find(r => r.value && r.value.slot === 1);
  verifie('sauvegarde d’essai créée dans l’emplacement 1', !!metaSlot1,
    metaSlot1 ? metaSlot1.value.name : 'absente');
  jeu.dom.window.close();

  /* ---------- 5. Sauvegarde d'essai chargeable, puis après déblocage simulé ---------- */
  console.log('\n[5] Rechargement essai puis déblocage simulé');
  jeu = chargerJeu(HTML_APERCU, { stockage: { 'empires-antiques-records-v1': stockageEssai } });
  ({ w, d } = jeu);
  verifie('menu rendu (rechargement)', await attendreMenu(d, true));
  trouver(d, /CHARGER UNE PARTIE/).click(); await sleep(1200);
  const chargerBtns = boutons(d).filter(b => texteNet(b) === '📂 Charger' || /^📂 Charger$/.test(texteNet(b)));
  verifie('bouton Charger de l’emplacement 1 présent', chargerBtns.length >= 1,
    boutons(d).map(b => texteNet(b)).join(' | ').slice(0, 300));
  chargerBtns[0].click(); await sleep(2500);
  verifie('sauvegarde d’essai chargée (partie en cours)', !!trouver(d, /☰ Menu/) && d.querySelectorAll('canvas').length > 0);
  jeu.dom.window.close();

  jeu = chargerJeu(HTML_APERCU, { stockage: { 'empires-antiques-records-v1': stockageEssai } });
  ({ w, d } = jeu);
  await attendreMenu(d);
  trouver(d, /Perses/).click(); await sleep(300);
  d.querySelector('#ea-paywall .ea-acheter').click(); await sleep(600);
  verifie('déblocage simulé : paywall fermé', !w.EmpiresAntiquesEssai.paywallOuvert());
  verifie('déblocage simulé : état acheté', w.EmpiresAntiquesEssai.etat().achete === true);
  verifie('déblocage simulé : plus aucun badge', d.querySelectorAll('.ea-badge').length === 0);
  trouver(d, /Perses/).click(); await sleep(200);
  verifie('Perses sélectionnable après déblocage', trouver(d, /Perses/).classList.contains('sel'));
  exact(d, 'Très grande · 164').click();
  exact(d, 'Très difficile').click();
  exact(d, '6').click();
  await sleep(300);
  verifie('Très grande + Très difficile + 6 joueurs sélectionnables',
    exact(d, 'Très grande · 164').classList.contains('sel') &&
    exact(d, 'Très difficile').classList.contains('sel') &&
    exact(d, '6').classList.contains('sel') &&
    !w.EmpiresAntiquesEssai.paywallOuvert());
  trouver(d, /CHARGER UNE PARTIE/).click(); await sleep(1200);
  const chargerApres = boutons(d).filter(b => /^📂 Charger$/.test(texteNet(b)));
  chargerApres[0].click(); await sleep(2500);
  verifie('sauvegarde d’essai chargeable après déblocage', !!trouver(d, /☰ Menu/));
  const stockageApresAchat = {
    'empires-antiques-records-v1': w.localStorage.getItem('empires-antiques-records-v1'),
    'empires-antiques-achat-simule-v1': w.localStorage.getItem('empires-antiques-achat-simule-v1')
  };
  jeu.dom.window.close();

  /* Restauration : nouvel appareil simulé avec le drapeau d'achat présent */
  jeu = chargerJeu(HTML_APERCU, { stockage: stockageApresAchat });
  ({ w, d } = jeu);
  await attendreMenu(d);
  verifie('achat restauré au lancement (drapeau présent) : aucun badge',
    w.EmpiresAntiquesEssai.etat().achete && d.querySelectorAll('.ea-badge').length === 0);
  jeu.dom.window.close();

  /* ---------- 6. Sauvegarde au contenu verrouillé : jamais supprimée ---------- */
  console.log('\n[6] Sauvegarde au contenu verrouillé sans achat');
  const stockageVerrouille = rendreVerrouillee(stockageEssai);
  jeu = chargerJeu(HTML_APERCU, { stockage: { 'empires-antiques-records-v1': stockageVerrouille } });
  ({ w, d } = jeu);
  await attendreMenu(d);
  verifie('sauvegarde détectée comme verrouillée', w.EmpiresAntiquesEssai.sauvegardeVerrouillee(1) === true);
  trouver(d, /CHARGER UNE PARTIE/).click(); await sleep(1200);
  const chargerVerrouille = boutons(d).filter(b => /^📂 Charger$/.test(texteNet(b)))[0];
  verifie('bouton Charger badgé (contenu verrouillé)', !!chargerVerrouille.querySelector('.ea-badge'));
  chargerVerrouille.click(); await sleep(300);
  verifie('charger une sauvegarde verrouillée -> paywall', w.EmpiresAntiquesEssai.paywallOuvert());
  await fermerPaywall(w, d);
  const poubelle = boutons(d).find(b => texteNet(b).indexOf('🗑') === 0);
  if (poubelle) {
    poubelle.click(); await sleep(300);
    verifie('supprimer une sauvegarde verrouillée -> paywall', w.EmpiresAntiquesEssai.paywallOuvert());
    await fermerPaywall(w, d);
  } else {
    verifie('bouton supprimer présent sur la ligne', false, 'introuvable');
  }
  const apres = JSON.parse(w.localStorage.getItem('empires-antiques-records-v1'));
  verifie('sauvegarde verrouillée toujours présente (jamais supprimée)',
    apres.sauvegardes.some(r => r.value && r.value.slot === 1));
  /* Après déblocage simulé, elle devient chargeable */
  chargerVerrouille.click(); await sleep(300);
  d.querySelector('#ea-paywall .ea-acheter').click(); await sleep(600);
  const chargerDebloque = boutons(d).filter(b => /^📂 Charger$/.test(texteNet(b)))[0];
  chargerDebloque.click(); await sleep(3000);
  verifie('sauvegarde verrouillée chargeable après déblocage', !!trouver(d, /☰ Menu/));
  jeu.dom.window.close();

  /* ---------- 7. Fin de partie d'essai ---------- */
  console.log('\n[7] Fin de partie d’essai');
  jeu = chargerJeu(HTML_APERCU);
  ({ w, d } = jeu);
  await attendreMenu(d, true);
  trouver(d, /NOUVELLE PARTIE/).click(); await sleep(2500);
  verifie('pas de paywall pendant la partie', !w.EmpiresAntiquesEssai.paywallOuvert());
  /* Simule l'écran de fin réel du jeu (« VICTOIRE ! » en h2, vérifié dans le source). */
  const h2 = d.createElement('h2');
  h2.textContent = 'VICTOIRE !';
  d.getElementById('root').appendChild(h2);
  await sleep(2200);
  verifie('paywall ouvert en fin de partie d’essai', w.EmpiresAntiquesEssai.paywallOuvert());
  await fermerPaywall(w, d);
  verifie('paywall refermable (Plus tard)', !w.EmpiresAntiquesEssai.paywallOuvert());
  jeu.dom.window.close();

  /* ---------- 8. Protection production / hôte distant ---------- */
  console.log('\n[8] Déblocage simulé impossible en production');
  jeu = chargerJeu(HTML_PROD, { url: 'http://localhost/?ea-debug=1' });
  ({ w, d } = jeu);
  await attendreMenu(d);
  verifie('build production : simulation refusée (localhost + paramètre)',
    w.EmpiresAntiquesEssai.etat().simulationAutorisee === false);
  trouver(d, /Perses/).click(); await sleep(300);
  verifie('production : pas de mention simulation',
    d.querySelector('#ea-paywall .ea-simulation').hidden === true);
  d.querySelector('#ea-paywall .ea-acheter').click(); await sleep(500);
  verifie('production : achat simulé sans effet', !w.EmpiresAntiquesEssai.etat().achete &&
    d.querySelectorAll('.ea-badge').length > 0);
  d.querySelector('#ea-paywall .ea-restaurer').click(); await sleep(500);
  verifie('production : restauration simulée sans effet', !w.EmpiresAntiquesEssai.etat().achete);
  jeu.dom.window.close();

  jeu = chargerJeu(HTML_APERCU, { url: 'https://exemple.invalid/jeu' });
  ({ w, d } = jeu);
  await attendreMenu(d);
  verifie('aperçu sur hôte distant sans paramètre : simulation refusée',
    w.EmpiresAntiquesEssai.etat().simulationAutorisee === false);
  jeu.dom.window.close();

  jeu = chargerJeu(HTML_APERCU, { url: 'https://exemple.invalid/jeu?ea-debug=1' });
  ({ w, d } = jeu);
  await attendreMenu(d);
  verifie('aperçu web avec ?ea-debug=1 : simulation autorisée (debug)',
    w.EmpiresAntiquesEssai.etat().simulationAutorisee === true);
  jeu.dom.window.close();

  /* ---------- 9. Orientation paysage ---------- */
  console.log('\n[9] Orientation');
  jeu = chargerJeu(HTML_APERCU, { portrait: true });
  ({ w, d } = jeu);
  await attendreMenu(d);
  verifie('portrait : jeu tourné de 90°',
    /rotate\(90deg\)/.test(d.getElementById('root').style.transform || ''));
  jeu.dom.window.close();
  jeu = chargerJeu(HTML_APERCU);
  ({ w, d } = jeu);
  await attendreMenu(d);
  verifie('paysage : aucune rotation', !(d.getElementById('root').style.transform || ''));
  jeu.dom.window.close();

  console.log('\nRésultat : ' + reussis + ' réussis, ' + echoues + ' échoués');
  process.exit(echoues ? 1 : 0);
})().catch(e => { console.error('ERREUR TESTS', e); process.exit(1); });
