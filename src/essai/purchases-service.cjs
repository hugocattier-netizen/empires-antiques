/* ============================================================================
   Empires Antiques — PurchasesService (SIMULÉ)
   ----------------------------------------------------------------------------
   Aucune intégration réelle, aucune clé, aucun appel réseau.
   Cette interface est celle qu'implémentera plus tard le vrai service
   (StoreKit / Google Play Billing / RevenueCat…) :

     getProduct()  -> { id, type, priceString }   priceString fourni par le
                                                  store, null tant qu'il n'y
                                                  a pas d'intégration réelle.
     isPurchased() -> boolean
     purchase()    -> { ok, simulated?, reason? }
     restore()     -> { ok, simulated?, reason? }
     onChange(cb)  -> notifié quand l'état d'achat change

   Déblocage simulé : uniquement en aperçu web/debug, c'est-à-dire
     build !== "production"
     ET (hôte local : localhost / 127.0.0.1 / fichier local
         OU paramètre d'URL ?ea-debug=1)
   En build production, la simulation est impossible quels que soient
   l'hôte et les paramètres : purchase()/restore() répondent
   "store-non-integre" tant que le vrai store n'est pas branché.
   ============================================================================ */
(function (global) {
  'use strict';

  function config() { return global.EA_CONFIG; }

  function simulationAutorisee() {
    var cfg = config();
    if (!cfg || cfg.build === 'production') return false;
    try {
      var loc = global.location || {};
      var hote = String(loc.hostname || '');
      if (hote === '' || hote === 'localhost' || hote === '127.0.0.1' || hote === '::1') return true;
      var params = new URLSearchParams(String(loc.search || ''));
      return params.get('ea-debug') === '1';
    } catch (e) {
      return false;
    }
  }

  var auditeurs = [];
  function notifier() {
    var etat = service.isPurchased();
    auditeurs.slice().forEach(function (cb) { try { cb(etat); } catch (e) { /* ignore */ } });
  }

  function lireDrapeauSimule() {
    if (!simulationAutorisee()) return false;
    try { return global.localStorage.getItem(config().stockage.cleAchatSimule) === '1'; }
    catch (e) { return false; }
  }

  var service = {
    /* Le prix viendra du store. Ici : null, jamais de prix en dur. */
    getProduct: function () {
      return Promise.resolve({
        id: config().produit.id,
        type: config().produit.type,
        priceString: null
      });
    },

    isPurchased: function () {
      /* Plus tard : état du droit (entitlement) renvoyé par le store.
         Ici : uniquement le drapeau de simulation, et seulement quand la
         simulation est autorisée (jamais en production). */
      return lireDrapeauSimule();
    },

    purchase: function () {
      if (!simulationAutorisee()) {
        return Promise.resolve({ ok: false, reason: 'store-non-integre' });
      }
      try { global.localStorage.setItem(config().stockage.cleAchatSimule, '1'); } catch (e) { /* ignore */ }
      notifier();
      return Promise.resolve({ ok: true, simulated: true });
    },

    restore: function () {
      if (!simulationAutorisee()) {
        return Promise.resolve({ ok: false, reason: 'store-non-integre' });
      }
      if (lireDrapeauSimule()) {
        notifier();
        return Promise.resolve({ ok: true, simulated: true });
      }
      return Promise.resolve({ ok: false, reason: 'aucun-achat-a-restaurer' });
    },

    onChange: function (cb) {
      auditeurs.push(cb);
      return function () {
        var i = auditeurs.indexOf(cb);
        if (i >= 0) auditeurs.splice(i, 1);
      };
    },

    /* Pour l'écran de paiement : afficher ou non la mention « simulation ». */
    simulationAutorisee: simulationAutorisee,

    /* Debug/tests uniquement : réinitialise le déblocage simulé.
       Sans effet si la simulation n'est pas autorisée. */
    _reinitialiserSimulation: function () {
      if (!simulationAutorisee()) return false;
      try { global.localStorage.removeItem(config().stockage.cleAchatSimule); } catch (e) { /* ignore */ }
      notifier();
      return true;
    }
  };

  global.PurchasesService = service;
  if (typeof module !== 'undefined' && module.exports) module.exports = service;
})(typeof window !== 'undefined' ? window : globalThis);
