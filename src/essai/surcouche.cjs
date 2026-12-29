/* ============================================================================
   Empires Antiques — Surcouche essai + écran de paiement (injectable)
   ----------------------------------------------------------------------------
   À injecter juste avant </body>, après config.cjs et purchases-service.cjs
   (voir build.js). Ne modifie pas le code du jeu : elle observe le menu
   français existant, badge le contenu verrouillé (jamais caché), intercepte
   les clics sur ce contenu et ouvre l'écran de paiement.

   Règles d'ouverture de l'écran de paiement :
     - clic sur un contenu verrouillé (civilisation, taille de carte,
       difficulté, nombre de joueurs, préréglage d'équipes, emplacement de
       sauvegarde, chargement d'une sauvegarde au contenu verrouillé) ;
     - fin d'une partie d'essai (écran victoire/défaite), après un court
       délai pour laisser voir le résultat.
   Jamais au premier lancement, jamais en pleine partie.

   Sauvegardes : une sauvegarde au contenu verrouillé n'est jamais supprimée
   ni écrasée sans achat — charger/supprimer affiche l'écran de paiement.
   Une sauvegarde d'essai reste chargeable après déblocage (on ne touche
   jamais aux données du jeu).
   ============================================================================ */
(function (global) {
  'use strict';

  var config = global.EA_CONFIG;
  var service = global.PurchasesService;
  if (!config || !service) {
    if (global.console) console.error('[essai] config.cjs et purchases-service.cjs doivent être chargés avant surcouche.cjs');
    return;
  }

  var doc = global.document;
  var partieCommencee = false;
  var paywallFinDePartieAffiche = false;
  var defautEssaiApplique = false;
  var paywall = null;
  var scanTimer = 0;

  function achete() { return service.isPurchased(); }
  function limites() { return config.essai; }

  /* ---------- Lecture des sauvegardes du jeu (lecture seule) ---------- */

  function lireSauvegardes() {
    var resultat = {};
    try {
      var brut = global.localStorage.getItem(config.stockage.cleSauvegardes);
      if (!brut) return resultat;
      var db = JSON.parse(brut);
      var coll = (db && db.sauvegardes) || [];
      var morceaux = {};
      coll.forEach(function (rec) {
        var v = rec && rec.value;
        if (!v) return;
        if (typeof v.chunkSlot === 'number') {
          var cle = v.chunkSlot + '|' + v.gen;
          (morceaux[cle] = morceaux[cle] || []).push(v);
        }
      });
      coll.forEach(function (rec) {
        var v = rec && rec.value;
        if (!v || typeof v.slot !== 'number') return;
        var payload = null;
        var parts = (morceaux[v.slot + '|' + v.gen] || []).slice()
          .sort(function (a, b) { return a.idx - b.idx; });
        if (parts.length) {
          try { payload = JSON.parse(parts.map(function (p) { return p.part; }).join('')); }
          catch (e) { payload = null; }
        }
        resultat[v.slot] = { meta: v, payload: payload };
      });
    } catch (e) { /* stockage illisible : on ne bloque rien sur cette base */ }
    return resultat;
  }

  /* Une sauvegarde exige-t-elle la version complète (contenu hors essai) ? */
  function sauvegardeVerrouillee(slot) {
    var save = lireSauvegardes()[slot];
    if (!save) return false;
    var p = save.payload;
    if (!p) {
      /* Payload illisible : repli sur le résumé (civilisation, joueurs). */
      var s = save.meta.summary || {};
      var civId = Object.keys(config.libelles.civilisations).filter(function (id) {
        return config.libelles.civilisations[id] === s.civ;
      })[0];
      if (civId && limites().civilisations.indexOf(civId) < 0) return true;
      if (typeof s.players === 'number' && s.players > limites().joueursMax) return true;
      return false;
    }
    var civJoueur = p.civs && p.civs[0];
    if (civJoueur && limites().civilisations.indexOf(civJoueur) < 0) return true;
    if (typeof p.players === 'number' && p.players > limites().joueursMax) return true;
    var taille = config.libelles.taillesCarteParIndex[p.size];
    if (taille && limites().taillesCarte.indexOf(taille) < 0) return true;
    var difficulte = config.libelles.difficultesParValeur[String(p.diff)];
    if (difficulte && limites().difficultes.indexOf(difficulte) < 0) return true;
    return false;
  }

  /* ---------- Classification des boutons du menu ---------- */

  function texteBouton(btn) {
    return String(btn.textContent || '')
      .split(config.badgeVerrouille).join('')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function emplacementDuBouton(btn) {
    var noeud = btn;
    for (var i = 0; i < 4 && noeud; i++) {
      noeud = noeud.parentElement;
      if (!noeud) break;
      var t = String(noeud.textContent || '').replace(/\s+/g, ' ').trim();
      var m = t.match(/^(?:⚡\s*)?SAUVEGARDE RAPIDE/);
      if (m && t.length < 400) return 0;
      m = t.match(/^EMPLACEMENT\s+(\d+)/);
      if (m && t.length < 400) return parseInt(m[1], 10);
    }
    return null;
  }

  function selectionVerrouillee() {
    var boutons = doc.querySelectorAll('button.sel');
    for (var i = 0; i < boutons.length; i++) {
      var info = classerBouton(boutons[i], true);
      if (info && info.verrouille) return info;
    }
    return null;
  }

  /* Retourne null si le bouton ne concerne pas l'essai, sinon
     { type, libelle, verrouille, emplacement? }. */
  function classerBouton(btn, sansDemarrage) {
    if (!btn || (paywall && paywall.contains(btn))) return null;
    var texte = texteBouton(btn);
    var essai = limites();

    /* Emplacements de sauvegarde (enregistrer / écraser / charger / supprimer) */
    if (/Enregistrer ici|Écraser|Charger/.test(texte) || texte === '🗑️' || texte === '🗑') {
      var slot = emplacementDuBouton(btn);
      if (slot !== null) {
        var slotVerrouille = essai.emplacementsSauvegarde.indexOf(slot) < 0;
        var contenuVerrouille = sauvegardeVerrouillee(slot);
        var action = /Charger/.test(texte) ? 'charger'
          : (texte.indexOf('🗑') === 0 ? 'supprimer' : 'enregistrer');
        return {
          type: 'emplacement',
          action: action,
          emplacement: slot,
          libelle: slot === 0 ? 'La sauvegarde rapide' : 'L’emplacement ' + slot,
          /* Charger/supprimer une sauvegarde au contenu verrouillé affiche
             le paiement et ne supprime jamais la sauvegarde. */
          verrouille: slotVerrouille || ((action === 'charger' || action === 'supprimer') && contenuVerrouille)
        };
      }
    }
    if (/Sauvegarde rapide/.test(texte) && !/Enregistrer/.test(texte)) {
      return {
        type: 'emplacement', action: 'enregistrer', emplacement: 0,
        libelle: 'La sauvegarde rapide',
        verrouille: essai.emplacementsSauvegarde.indexOf(0) < 0
      };
    }

    /* Civilisations : le bouton commence par l'icône puis le nom. */
    var sansIcone = texte.replace(/^[^A-Za-zÀ-ÿ]+/, '');
    var civIds = Object.keys(config.libelles.civilisations);
    for (var i = 0; i < civIds.length; i++) {
      var nom = config.libelles.civilisations[civIds[i]];
      if (sansIcone.indexOf(nom) === 0 && texte.length > nom.length + 8) {
        return {
          type: 'civilisation', libelle: 'Les ' + nom,
          verrouille: essai.civilisations.indexOf(civIds[i]) < 0
        };
      }
    }

    /* Tailles de carte : « Grande · 132 » */
    var mTaille = texte.match(/^(Petite|Moyenne|Grande|Très grande)\s*·\s*\d+$/);
    if (mTaille) {
      return {
        type: 'taille', libelle: 'Les cartes « ' + mTaille[1] + ' »',
        verrouille: essai.taillesCarte.indexOf(mTaille[1]) < 0
      };
    }

    /* Difficultés */
    if (config.complet.difficultes.indexOf(texte) >= 0) {
      return {
        type: 'difficulte', libelle: 'La difficulté « ' + texte + ' »',
        verrouille: essai.difficultes.indexOf(texte) < 0
      };
    }

    /* Nombre de joueurs : boutons « 2 » … « 6 » */
    if (/^[2-6]$/.test(texte)) {
      var joueurs = parseInt(texte, 10);
      return {
        type: 'joueurs', libelle: 'Les parties à ' + joueurs + ' joueurs (' + (joueurs - 1) + ' IA)',
        verrouille: joueurs > essai.joueursMax
      };
    }

    /* Préréglages d'équipes qui supposent plus de 2 joueurs */
    if (/2 contre 2/.test(texte) || /Vous \+ 1 allié/.test(texte)) {
      return {
        type: 'equipes', libelle: 'Les parties en équipes à plus de 2 joueurs',
        verrouille: essai.joueursMax < 3
      };
    }

    /* Démarrage : filet de sécurité si la sélection courante est verrouillée
       (ex. réglages par défaut du jeu à 4 joueurs). */
    if (!sansDemarrage && /NOUVELLE PARTIE/.test(texte)) {
      var sel = selectionVerrouillee();
      return {
        type: 'demarrage',
        libelle: sel ? sel.libelle : 'Cette partie',
        verrouille: !!sel
      };
    }

    return null;
  }

  /* ---------- Badges sur le contenu verrouillé ---------- */

  function poserBadge(btn) {
    if (btn.querySelector('.ea-badge')) return;
    var badge = doc.createElement('span');
    badge.className = 'ea-badge';
    badge.textContent = config.badgeVerrouille;
    btn.appendChild(badge);
  }

  function retirerBadges() {
    var badges = doc.querySelectorAll('.ea-badge');
    for (var i = 0; i < badges.length; i++) badges[i].remove();
  }

  function rafraichirBadges() {
    if (achete()) { retirerBadges(); return; }
    var boutons = doc.querySelectorAll('button');
    for (var i = 0; i < boutons.length; i++) {
      var info = classerBouton(boutons[i]);
      if (info && info.verrouille && info.type !== 'demarrage') {
        poserBadge(boutons[i]);
        /* Le jeu désactive certains boutons (ex. préréglages d'équipes à
           2 joueurs) : un bouton désactivé ne reçoit aucun clic, donc pas
           d'écran de paiement. On le réactive ; le clic est intercepté
           ci-dessous et n'atteint jamais le jeu. */
        if (boutons[i].disabled) boutons[i].disabled = false;
      }
      else {
        var badge = boutons[i].querySelector('.ea-badge');
        if (badge) badge.remove();
      }
    }
  }

  /* Le jeu démarre par défaut à 4 joueurs : en essai, on règle le menu sur
     2 joueurs (visible à l'écran) pour que « Nouvelle partie » fonctionne
     sans passer par l'écran de paiement. Une seule fois, au premier menu. */
  function appliquerDefautEssai() {
    if (defautEssaiApplique || achete() || partieCommencee) return;
    var boutons = doc.querySelectorAll('button');
    var btn2 = null, btnSelectionne = null;
    for (var i = 0; i < boutons.length; i++) {
      var t = texteBouton(boutons[i]);
      if (t === '2') btn2 = boutons[i];
      if (/^[2-6]$/.test(t) && boutons[i].classList.contains('sel')) btnSelectionne = boutons[i];
    }
    if (!btn2 || !btnSelectionne) return; /* menu pas encore rendu */
    if (texteBouton(btnSelectionne) === '2') { defautEssaiApplique = true; return; }
    /* Réessayé à chaque scan jusqu'à confirmation visuelle : un clic parti
       avant que React écoute serait perdu. Sans risque en essai, l'utilisateur
       ne peut de toute façon pas sélectionner plus de 2 joueurs. */
    btn2.click();
  }

  /* ---------- Écran de paiement ---------- */

  var CSS = [
    '.ea-badge{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;',
    'background:#5e1710;color:#f2c14e;border:1px solid #d4a437;font-size:10.5px;',
    'font-weight:800;letter-spacing:.02em;vertical-align:middle;white-space:nowrap}',
    '#ea-paywall{position:fixed;inset:0;z-index:99999;display:none;align-items:center;',
    'justify-content:center;background:rgba(16,10,4,.72);padding:14px;box-sizing:border-box}',
    '#ea-paywall.ea-ouvert{display:flex}',
    '.ea-carte{background:linear-gradient(180deg,#f7ead0,#ecd9ae);color:#33230e;',
    'border:2px solid #b08d57;border-radius:16px;max-width:520px;width:100%;',
    'max-height:94%;overflow:auto;padding:20px 22px;box-sizing:border-box;',
    'box-shadow:0 18px 50px rgba(0,0,0,.55);font-family:"Alegreya Sans",system-ui,sans-serif}',
    '.ea-carte h2{font-family:Cinzel,Georgia,serif;font-size:22px;margin:0 0 6px;color:#4a2f0d}',
    '.ea-raison{font-size:15px;font-weight:700;margin:0 0 10px}',
    '.ea-carte ul{margin:8px 0 12px;padding-left:20px;font-size:14.5px;line-height:1.45}',
    '.ea-prix{font-size:16px;font-weight:800;margin:10px 0 2px}',
    '.ea-unique{font-size:14px;margin:0 0 12px;color:#5a3d16}',
    '.ea-btn{display:block;width:100%;min-height:50px;border-radius:12px;border:1px solid #8a6a35;',
    'font-size:16px;font-weight:800;cursor:pointer;margin-top:9px;padding:10px}',
    '.ea-btn-principal{background:linear-gradient(180deg,#a83a30,#7c241c);color:#ffe9b0}',
    '.ea-btn-secondaire{background:#fff7e2;color:#4a2f0d}',
    '.ea-btn-discret{background:transparent;border-color:transparent;color:#5a3d16;text-decoration:underline}',
    '.ea-message{font-size:14px;font-weight:700;margin:10px 0 0;min-height:18px}',
    '.ea-simulation{font-size:12.5px;color:#7a5a24;margin:12px 0 0;text-align:center}'
  ].join('');

  function construirePaywall() {
    var style = doc.createElement('style');
    style.textContent = CSS;
    doc.head.appendChild(style);

    paywall = doc.createElement('div');
    paywall.id = 'ea-paywall';
    paywall.setAttribute('role', 'dialog');
    paywall.setAttribute('aria-modal', 'true');
    paywall.setAttribute('aria-label', 'Empires Antiques — version complète');
    paywall.innerHTML =
      '<div class="ea-carte">' +
      '<h2>Empires Antiques — Version complète</h2>' +
      '<p class="ea-raison"></p>' +
      '<p style="margin:0;font-size:14.5px">L’achat débloque :</p>' +
      '<ul>' + config.debloque.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
      '<p class="ea-prix"></p>' +
      '<p class="ea-unique">Paiement unique — pas d’abonnement. Vos sauvegardes d’essai restent chargeables.</p>' +
      '<button type="button" class="ea-btn ea-btn-principal ea-acheter">Débloquer la version complète</button>' +
      '<button type="button" class="ea-btn ea-btn-secondaire ea-restaurer">Restaurer mon achat</button>' +
      '<button type="button" class="ea-btn ea-btn-discret ea-plus-tard">Plus tard</button>' +
      '<p class="ea-message" role="status"></p>' +
      '<p class="ea-simulation" hidden>Aperçu : déblocage simulé, aucun paiement réel.</p>' +
      '</div>';
    doc.body.appendChild(paywall);

    paywall.querySelector('.ea-plus-tard').addEventListener('click', fermerPaywall);
    paywall.addEventListener('click', function (e) { if (e.target === paywall) fermerPaywall(); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && paywallOuvert()) fermerPaywall();
    });

    paywall.querySelector('.ea-acheter').addEventListener('click', function () {
      service.purchase().then(function (res) {
        if (res.ok) { fermerPaywall(); rafraichirBadges(); }
        else afficherMessage(messageEchec(res.reason, 'achat'));
      });
    });
    paywall.querySelector('.ea-restaurer').addEventListener('click', function () {
      service.restore().then(function (res) {
        if (res.ok) { fermerPaywall(); rafraichirBadges(); }
        else afficherMessage(messageEchec(res.reason, 'restauration'));
      });
    });
  }

  function messageEchec(reason, action) {
    if (reason === 'aucun-achat-a-restaurer') return 'Aucun achat à restaurer pour le moment.';
    if (action === 'restauration') return 'La restauration sera disponible avec la version store du jeu.';
    return 'L’achat sera disponible avec la version store du jeu.';
  }

  function afficherMessage(texte) {
    if (paywall) paywall.querySelector('.ea-message').textContent = texte;
  }

  function paywallOuvert() {
    return !!(paywall && paywall.classList.contains('ea-ouvert'));
  }

  function ouvrirPaywall(raison) {
    if (achete()) return;
    if (!paywall) construirePaywall();
    paywall.querySelector('.ea-raison').textContent = raison || '';
    afficherMessage('');
    paywall.querySelector('.ea-simulation').hidden = !service.simulationAutorisee();
    /* Prix fourni par le store, jamais en dur. */
    var prixEl = paywall.querySelector('.ea-prix');
    prixEl.textContent = 'Le prix sera affiché par le store au moment de l’achat.';
    service.getProduct().then(function (produit) {
      if (produit && produit.priceString) prixEl.textContent = produit.priceString;
    });
    appliquerOrientation();
    paywall.classList.add('ea-ouvert');
  }

  function fermerPaywall() {
    if (paywall) paywall.classList.remove('ea-ouvert');
  }

  function raisonPour(info) {
    if (info.type === 'emplacement' && info.action === 'charger') {
      return 'Cette sauvegarde contient du contenu de la version complète. Elle est conservée telle quelle : débloquez la version complète pour la charger.';
    }
    if (info.type === 'emplacement' && info.action === 'supprimer') {
      return 'Cette sauvegarde contient du contenu de la version complète : elle n’a pas été supprimée.';
    }
    return info.libelle + ' : contenu de la version complète.';
  }

  /* ---------- Interception des clics ---------- */

  doc.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('button') : null;
    if (!btn || (paywall && paywall.contains(btn))) return;
    var info = classerBouton(btn);
    if (!info) return;
    if (!achete() && info.verrouille) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      ouvrirPaywall(raisonPour(info));
      return;
    }
    if (info.type === 'demarrage' || (info.type === 'emplacement' && info.action === 'charger')) {
      partieCommencee = true;
      paywallFinDePartieAffiche = false;
    }
  }, true);

  /* ---------- Fin de partie d'essai ---------- */

  function verifierFinDePartie() {
    if (!partieCommencee || paywallFinDePartieAffiche || achete()) return;
    var titres = doc.querySelectorAll('h2');
    for (var i = 0; i < titres.length; i++) {
      if (/VICTOIRE|DÉFAITE/.test(titres[i].textContent || '')) {
        paywallFinDePartieAffiche = true;
        global.setTimeout(function () {
          ouvrirPaywall('Belle partie ! La version complète débloque les 6 civilisations, les grandes cartes, jusqu’à 5 IA et toutes les difficultés.');
        }, config.delaiPaywallFinDePartieMs);
        return;
      }
    }
  }

  /* ---------- Orientation paysage (jeu tourné de 90° en portrait) ---------- */

  function appliquerOrientation() {
    if (!config.orientation.tournerEnPortrait) return;
    var racine = doc.getElementById('root');
    var portrait = global.innerHeight > global.innerWidth;
    [racine, paywall].forEach(function (el) {
      if (!el) return;
      if (portrait) {
        el.style.position = 'fixed';
        el.style.top = '0';
        el.style.left = '0';
        el.style.width = global.innerHeight + 'px';
        el.style.height = global.innerWidth + 'px';
        el.style.transformOrigin = '0 0';
        el.style.transform = 'translateX(' + global.innerWidth + 'px) rotate(90deg)';
      } else {
        el.style.position = '';
        el.style.top = '';
        el.style.left = '';
        el.style.width = '';
        el.style.height = '';
        el.style.transformOrigin = '';
        el.style.transform = '';
      }
    });
  }
  global.addEventListener('resize', appliquerOrientation);
  global.addEventListener('orientationchange', appliquerOrientation);

  /* ---------- Observation du menu (React rend en différé) ---------- */

  function scanner() {
    appliquerDefautEssai();
    rafraichirBadges();
    verifierFinDePartie();
  }
  function scannerBientot() {
    global.clearTimeout(scanTimer);
    scanTimer = global.setTimeout(scanner, 120);
  }

  function demarrer() {
    appliquerOrientation();
    scanner();
    var observateur = new MutationObserver(function (mutations) {
      var utile = mutations.some(function (m) {
        return !(paywall && paywall.contains(m.target)) &&
          !(m.target.classList && m.target.classList.contains('ea-badge'));
      });
      if (utile) scannerBientot();
    });
    observateur.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    service.onChange(function () { rafraichirBadges(); });
    /* Filet de sécurité pendant le rendu initial de React. */
    var scans = 0;
    var intervalle = global.setInterval(function () {
      scanner();
      if (++scans >= 20) global.clearInterval(intervalle);
    }, 500);
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', demarrer);
  else demarrer();

  /* API publique (debug/tests). */
  global.EmpiresAntiquesEssai = {
    config: config,
    service: service,
    ouvrirPaywall: ouvrirPaywall,
    fermerPaywall: fermerPaywall,
    paywallOuvert: paywallOuvert,
    rafraichir: scanner,
    classerBouton: classerBouton,
    sauvegardeVerrouillee: sauvegardeVerrouillee,
    etat: function () {
      return {
        achete: achete(),
        partieCommencee: partieCommencee,
        simulationAutorisee: service.simulationAutorisee()
      };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
