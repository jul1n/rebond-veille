# Données de Rebond

L'interface et public/data/opportunities.json sont servis par GitHub Pages.
Le radar BODACC interroge directement l'API DILA ; il ne copie pas tout le BODACC.
La clé Pappers et les préférences restent dans le stockage local du navigateur.
Ne jamais publier une clé personnelle dans le JSON ou Git.

## Actualiser les annonces

Avec Node.js 22 ou plus récent, depuis le dépôt :

    node scripts/sync-opportunities.mjs
    node --test scripts/sync-opportunities.test.mjs

Vérifier public/data/opportunities.json, puis committer et pousser ce fichier.
Le déploiement GitHub Pages existant se déclenche sur main.
Le workflow « Relevé quotidien des annonces » (.github/workflows/sync-opportunities.yml)
lance cette collecte chaque jour vers 6 h 20 (heure de Paris), publie le JSON s'il a
changé, puis redéploie le site. Il peut aussi être lancé à la main depuis l'onglet Actions.
Il n'échoue que si Geolocaux échoue ; l'échec de Bpifrance est seulement noté dans le JSON.

Geolocaux : seules les locations commerciales dans Neuilly sont retenues ;
les annonces voisines et expirées sont exclues.
Bpifrance : recherche bio dans le 92, selon les plafonds du formulaire source.
Un zéro n'est accepté que si le compteur de résultats le confirme.
Un changement de structure ou une erreur HTTP conserve les anciennes annonces,
signale l'erreur dans le JSON et retourne un code de sortie non nul.
Le 6 décembre 2026, Bpifrance répond 403 au script :
le zéro initial a été vérifié dans le navigateur public. Ce n'est pas une
synchronisation automatisée Bpifrance fonctionnelle.

## Flux RSS

scripts/build-feed.mjs écrit public/data/annonces.xml : annonces relevées et ouvertures de
procédures collectives à Neuilly parues au BODACC depuis 180 jours. Une annonce est nouvelle
à la date first_seen, posée la première fois que le relevé la voit. Le flux est refait chaque jour
par le workflow. Pour recevoir un courriel, donner son adresse à un service « RSS vers courriel ».

## VPS

Aucun VPS n'est requis pour servir ce site et ses relevés JSON publics.
Un VPS peut exécuter ce script et pousser le JSON, mais GitHub Actions peut
aussi le faire : c'est GitHub Actions qui le fait aujourd'hui.
Un serveur devient utile pour protéger une clé Pappers partagée, centraliser
les favoris entre appareils et conserver des données privées.
Aucun contenu ni service du VPS existant n'a été inspecté ou modifié.

## Index des codes NAF

Le BODACC ne donne pas le code NAF des entreprises. Le filtre « Activités » de la
recherche s'appuie sur public/data/naf.json (SIREN -> code NAF, ou null si introuvable),
construit par scripts/sync-naf.mjs à partir de l'API Recherche d'entreprises :

    node scripts/sync-naf.mjs
    node --test scripts/naf.test.mjs

Périmètre précalculé : ouvertures de procédures collectives à Neuilly-sur-Seine
(toutes dates) et dans les Hauts-de-Seine (12 derniers mois). Le script est
incrémental, borné à 25 minutes (NAF_MAX_MINUTES), et tourne dans le workflow
quotidien. Hors de ce périmètre, la page vérifie les codes en direct (4 requêtes
par seconde au plus) et la liste se complète au fur et à mesure.
