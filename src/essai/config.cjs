/* ============================================================================
   Empires Antiques — Configuration UNIQUE de l'essai et de la version complète
   ----------------------------------------------------------------------------
   C'est le SEUL fichier à modifier pour changer les limites de l'essai.
   La surcouche (surcouche.cjs) et le service d'achat (purchases-service.cjs)
   lisent tout ici : aucune limite, aucun libellé, aucun prix n'est codé
   ailleurs.

   Build : "apercu" par défaut (déblocage simulé possible en local/debug).
   Le build de production injecte window.__EA_BUILD__ = "production" AVANT ce
   fichier (voir build.js --prod) : le déblocage simulé devient alors
   impossible, quels que soient l'hôte et les paramètres d'URL.

   Prix : volontairement absent. Il sera fourni plus tard par le store
   (App Store / Google Play) via PurchasesService.getProduct().priceString.
   Ne jamais écrire de prix en dur ici ni dans la surcouche.
   ============================================================================ */
(function (global) {
  'use strict';

  var config = {
    /* "apercu" | "production" — injecté par le build, jamais par l'utilisateur. */
    build: global.__EA_BUILD__ || 'apercu',

    produit: {
      /* Identifiant du produit store (à aligner sur App Store Connect /
         Google Play Console le jour de l'intégration réelle). */
      id: 'empires-antiques-version-complete',
      /* Paiement unique, pas d'abonnement. */
      type: 'paiement-unique'
    },

    /* ---- Limites de l'ESSAI (version gratuite) ---- */
    essai: {
      /* 3 civilisations, doctrines complètes incluses. */
      civilisations: ['romains', 'grecs', 'egyptiens'],
      /* Cartes petites et moyennes uniquement. */
      taillesCarte: ['Petite', 'Moyenne'],
      /* Facile et Normal uniquement. */
      difficultes: ['Facile', 'Normal'],
      /* 2 joueurs au total = vous + 1 IA. */
      joueursMax: 2,
      /* 1 seul emplacement de sauvegarde : l'emplacement 1.
         (La sauvegarde rapide = emplacement 0, verrouillée en essai.
          Pour autoriser la rapide à la place, mettre [0] ici.) */
      emplacementsSauvegarde: [1]
    },

    /* ---- Version COMPLÈTE (après achat unique) ---- */
    complet: {
      civilisations: ['romains', 'grecs', 'egyptiens', 'perses', 'carthaginois', 'gaulois'],
      taillesCarte: ['Petite', 'Moyenne', 'Grande', 'Très grande'],
      difficultes: ['Facile', 'Normal', 'Difficile', 'Très difficile'],
      /* Jusqu'à 6 joueurs = vous + 5 IA. */
      joueursMax: 6,
      /* Sauvegarde rapide (0) + emplacements 1 à 6. */
      emplacementsSauvegarde: [0, 1, 2, 3, 4, 5, 6]
    },

    /* Libellés tels qu'ils apparaissent dans le menu du jeu.
       Attention : le jeu affiche « Carthaginois » (pas « Carthaginiens »). */
    libelles: {
      civilisations: {
        romains: 'Romains',
        grecs: 'Grecs',
        egyptiens: 'Égyptiens',
        perses: 'Perses',
        carthaginois: 'Carthaginois',
        gaulois: 'Gaulois'
      },
      /* Valeurs de difficulté stockées dans les sauvegardes du jeu. */
      difficultesParValeur: { '0.65': 'Facile', '1': 'Normal', '1.4': 'Difficile', '1.75': 'Très difficile' },
      /* Index de taille de carte stocké dans les sauvegardes du jeu. */
      taillesCarteParIndex: ['Petite', 'Moyenne', 'Grande', 'Très grande']
    },

    /* Liste affichée sur l'écran de paiement : ce que l'achat débloque. */
    debloque: [
      'Les 6 civilisations et leurs doctrines : Romains, Grecs, Égyptiens, Perses, Carthaginois et Gaulois',
      'Toutes les tailles de carte, y compris Grande et Très grande',
      'Jusqu’à 5 adversaires IA (parties à 6 joueurs, équipes comprises)',
      'Les difficultés Difficile et Très difficile',
      'La sauvegarde rapide et les 6 emplacements de sauvegarde'
    ],

    /* Badge affiché sur tout contenu verrouillé (jamais caché). */
    badgeVerrouille: '🔒 Version complète',

    /* Orientation : en portrait, le jeu est tourné de 90° pour rester en
       paysage (comme le tutoriel PR6). Mettre false pour désactiver. */
    orientation: { tournerEnPortrait: true },

    stockage: {
      /* Drapeau local du déblocage SIMULÉ (aperçu/debug uniquement). */
      cleAchatSimule: 'empires-antiques-achat-simule-v1',
      /* Clé localStorage des sauvegardes du jeu (shim existant). */
      cleSauvegardes: 'empires-antiques-records-v1'
    },

    /* Délai avant l'écran de paiement en fin de partie d'essai (ms),
       pour laisser voir l'écran de victoire/défaite d'abord. */
    delaiPaywallFinDePartieMs: 1200
  };

  global.EA_CONFIG = config;
  if (typeof module !== 'undefined' && module.exports) module.exports = config;
})(typeof window !== 'undefined' ? window : globalThis);
