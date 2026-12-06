# Données de Rebond

L'interface et public/data/opportunities.json sont servis par GitHub Pages.
Le radar BODACC interroge directement l'API DILA ; il ne copie pas tout le BODACC.
La clé Pappers, la watchlist et les préférences restent dans le stockage local du navigateur.
Ne jamais publier une clé personnelle dans le JSON ou Git.

## Actualiser les annonces

Avec Node.js 22 ou plus récent, depuis le dépôt :

    node scripts/sync-opportunities.mjs
    node --test scripts/sync-opportunities.test.mjs

Vérifier public/data/opportunities.json, puis committer et pousser ce fichier.
Le déploiement GitHub Pages existant se déclenche sur main.
La collecte n'est pas planifiée automatiquement.

Geolocaux : seules les locations commerciales dans Neuilly sont retenues ;
les annonces voisines et expirées sont exclues.
Bpifrance : recherche bio dans le 92, selon les plafonds du formulaire source.
Un zéro n'est accepté que si le compteur de résultats le confirme.
Un changement de structure ou une erreur HTTP conserve les anciennes annonces,
signale l'erreur dans le JSON et retourne un code de sortie non nul.
Le 6 décembre 2026, Bpifrance répond 403 au script :
le zéro initial a été vérifié dans le navigateur public. Ce n'est pas une
synchronisation automatisée Bpifrance fonctionnelle.

## VPS

Aucun VPS n'est requis pour servir ce site et ses relevés JSON publics.
Un VPS peut exécuter ce script et pousser le JSON, mais GitHub Actions peut
aussi le faire. Aucun de ces lancements récurrents n'est encore configuré.
Un serveur devient utile pour protéger une clé Pappers partagée, centraliser
les favoris entre appareils et conserver des données privées.
Aucun contenu ni service du VPS existant n'a été inspecté ou modifié.
