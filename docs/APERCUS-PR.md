# Tester chaque pull request sur iPhone avant fusion

Objectif : ouvrir le jeu d'une pull request dans Safari sur iPhone,
en paysage, avant de fusionner — sans exposer le code si le dépôt
devient privé, gratuitement, et sans Mac.

## Comparaison des options gratuites

| Option | Aperçu par PR | Dépôt privé | Confidentialité de l'aperçu | Coût | Mise en place sans Mac |
|---|---|---|---|---|---|
| **Cloudflare Pages + Access** | Oui, URL unique par PR, commentée sur la PR | Oui, gratuit | Aperçus verrouillables sur ton compte Cloudflare (politique d'accès intégrée, gratuite) ; le domaine `*.pages.dev` de production n'est pas couvert par ce réglage, à protéger par une application Access si besoin | 0 € (500 builds/mois, bande passante illimitée) | Compte Cloudflare gratuit, connexion GitHub dans le navigateur, aucun secret dans le dépôt |
| Netlify Deploy Previews | Oui, URL par PR | Oui | Mot de passe seulement sur plan Pro ; sur le plan gratuit, l'URL d'aperçu est publique pour qui la connaît | 0 € (300 crédits/mois, aperçus non comptés) | Compte Netlify, connexion GitHub |
| Vercel Preview | Oui, URL par branche | Oui | Vercel Authentication inclus sur Hobby (connexion requise) ; mot de passe partagé en supplément payant ; Hobby réservé à l'usage personnel non commercial | 0 € en Hobby, mais cadre non commercial gênant pour un futur jeu store | Compte Vercel, connexion GitHub |
| GitHub Pages par branche/dossier | Non, un seul site par dépôt | Site public même si dépôt privé ; publication privée réservée à GitHub Enterprise Cloud | Aucune : tout est public | 0 € si dépôt public | Déjà en place pour `main`, mais pas d'aperçu par PR |
| Artefact GitHub Actions (workflow `apercu-pr.yml`) | Fichier téléchargeable, pas d'URL | Oui, accès limité aux comptes autorisés sur le dépôt | Bonne : rien ne sort de GitHub | 0 € | Aucune : déjà dans cette PR. Sur iPhone, il faut télécharger et décompresser, peu pratique dans Safari |

## Recommandation

**Cloudflare Pages, avec la politique d'accès sur les aperçus activée.**

- Chaque PR reçoit une URL d'aperçu unique, commentée automatiquement
  sur la PR : un tap dans Safari sur iPhone suffit pour tester en paysage.
- Fonctionne avec un dépôt privé, gratuitement.
- Les aperçus peuvent être restreints à ton compte Cloudflare :
  le code n'est pas exposé publiquement.
- Aucun secret à mettre dans le dépôt : la connexion se fait par
  l'application GitHub de Cloudflare, limitée à ce seul dépôt.
- Le workflow Actions de cette PR reste le repli sans compte tiers.

Limites honnêtes : il faut créer un compte Cloudflare gratuit ;
l'adresse de production `*.pages.dev` reste publique tant qu'une
application Cloudflare Access ne la protège pas (le réglage intégré
ne couvre que les aperçus) ; les sauvegardes faites dans un aperçu
restent dans Safari, séparées du jeu installé.

## Mise en place Cloudflare Pages (une fois, depuis Safari)

1. Crée un compte gratuit sur `dash.cloudflare.com`.
2. Menu **Workers & Pages** → **Create** → onglet **Pages** →
   **Connect to Git**.
3. Autorise l'application GitHub Cloudflare, en limitant l'accès au
   seul dépôt `empires-antiques` (pas « tous les dépôts »).
4. Sélectionne le dépôt, puis **Begin setup**.
5. Réglages de build : framework **None**, commande de build **vide**,
   dossier de sortie **`/`** (le jeu est `index.html` à la racine).
6. **Save and Deploy** : le premier déploiement donne une adresse
   `*.pages.dev`.
7. Dans le projet : **Settings** → **General** → active
   **Enable access policy** pour restreindre les aperçus à ton
   compte Cloudflare.
8. Ouvre une pull request de test : Cloudflare commente la PR avec
   l'URL d'aperçu. Ouvre-la dans Safari, tourne l'iPhone en paysage.

À partir de là, chaque PR et chaque nouveau commit sur une PR
produisent un aperçu à jour, sans rien à faire.

## Protéger la branche `main` (fusion uniquement par PR)

### Ce que permet ton plan

Le dépôt est actuellement **public** : sur le plan gratuit GitHub,
les règles de protection de branche et les rulesets sont disponibles
pour les dépôts publics. En revanche, si le dépôt devient **privé**
sur le plan gratuit, la protection de branche n'est plus appliquée :
il faut GitHub Pro (ou garder le dépôt public) pour l'imposer.
Source : documentation GitHub, « Protected branches are available in
public repositories with GitHub Free… and in public and private
repositories with GitHub Pro, GitHub Team… ».

Contournement si le dépôt passe en privé sans Pro : discipline
d'équipe (toujours passer par une PR, ne jamais pousser sur `main`),
plus le workflow d'aperçu et les modèles de PR de ce dépôt. C'est
une convention, pas un verrou technique.

### Guide clic par clic, depuis Safari sur iPhone

L'app GitHub mobile ne permet pas de régler la protection de
branche : passe par Safari.

1. Ouvre Safari et va sur `github.com/hugocattier-netizen/empires-antiques`.
2. Connecte-toi si nécessaire, puis touche **Settings** (en haut du
   dépôt ; sur petit écran, fais défiler la rangée d'onglets).
3. Dans le menu de gauche, touche **Branches**.
4. Section **Branch protection rules** → **Add rule**
   (ou **Add branch protection rule**).
5. **Branch name pattern** : tape `main`.
6. Coche **Require a pull request before merging**.
7. Laisse **Require approvals** décoché ou à 0 : tu es seul, tu ne
   peux pas approuver tes propres PR.
8. Coche **Do not allow bypassing the above settings** si proposé,
   pour que la règle s'applique aussi à toi.
9. Laisse décochés, pour l'instant : status checks obligatoires,
   commits signés, historique linéaire.
10. Touche **Create** (ou **Save changes**) en bas de la page.
11. Vérification : essaie de modifier un fichier directement sur
    `main` depuis l'interface web — GitHub doit proposer de créer
    une branche et une PR à la place.

Variante moderne équivalente : **Settings** → **Rules** →
**Rulesets** → **New ruleset** → **New branch ruleset**, cible
`main`, règle **Require a pull request before merging**, statut
**Active**, puis **Create**.

### Avant de rendre le dépôt privé

- GitHub Pages gratuit exige un dépôt public : passer en privé
  coupe le site actuel `hugocattier-netizen.github.io/empires-antiques`
  (sauf plan payant). Cloudflare Pages prend alors le relais.
- La protection de `main` cesse d'être appliquée sur le plan
  gratuit : décider avant, pas après.

## Workflow artefact : à créer une fois à la main

L'application Muse connectée à GitHub n'a pas la permission
« workflows » : elle ne peut pas créer de fichier sous
`.github/workflows/`. Le workflow de repli se crée donc une fois,
à la main, depuis Safari :

1. Sur la branche de la PR (ou sur `main` après fusion), touche
   **Add file** → **Create new file**.
2. Nom du fichier : `.github/workflows/apercu-pr.yml`
   (les `/` créent les dossiers).
3. Colle le contenu ci-dessous, puis **Commit changes** sur une
   branche dédiée et ouvre une PR.

```yaml
name: Aperçu de la pull request
on:
  pull_request:
    paths:
      - "index.html"
      - ".github/workflows/apercu-pr.yml"
permissions:
  contents: read
jobs:
  apercu:
    name: Artefact HTML de la PR
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Préparer le dossier d'aperçu
        run: |
          mkdir -p apercu
          cp index.html apercu/index.html
      - uses: actions/upload-artifact@v4
        with:
          name: apercu-pr-${{ github.event.pull_request.number }}
          path: apercu/
          retention-days: 14
          if-no-files-found: error
```

Alternative : accorder la permission « Workflows: Read and write »
à l'application Muse dans les réglages GitHub de l'installation,
puis demander la création du fichier en PR.
