// Tout est inventé : commerces, dates, jugements et mandataires. Les numéros ne sont pas de vrais SIREN.
export const VILLE = "Ville-Modèle";

// Quinze parutions, du mardi au samedi.
export const JOURS = [2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20].map((j) => ({
  iso: `2027-03-${String(j).padStart(2, "0")}`,
  texte: `${["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"][(j - 1) % 7]} ${j} mars`,
}));

const R = (m) => `Jugement prononçant l’ouverture d’une procédure de redressement judiciaire, désignant mandataire judiciaire ${m}, 1 rue de l’Exemple. Les créances sont à déclarer dans les deux mois de la présente publication.`;
const L = (m) => `Jugement prononçant l’ouverture d’une procédure de liquidation judiciaire simplifiée, désignant liquidateur ${m}, 1 rue de l’Exemple. Les créances sont à déclarer dans les deux mois de la présente publication.`;
const S = (m) => `Jugement prononçant l’ouverture d’une procédure de sauvegarde, désignant mandataire judiciaire ${m}, 1 rue de l’Exemple.`;
const V = "Cession du fonds de commerce, acte sous seing privé. Entrée en jouissance immédiate. Oppositions reçues au siège du fonds.";

// nom, code NAF (null = inconnu), jour de parution, texte ; « v » pour une vente.
const LISTE = [
  ["Librairie Spécimen", "47.61Z", 1, R("SELARL Spécimen")],
  ["Épicerie Modèle", "47.11B", 6, L("SCP Gabarit")],
  ["Bistrot Fictif", "56.10A", 2, L("SELARL Maquette")],
  ["Jouets Factices", "47.65Z", 11, R("SELARL Maquette")],
  ["Bijoux Imaginaires", "47.77Z", 8, S("SCP Gabarit")],
  ["Fromages d’Essai", "47.29Z", 3, R("SCP Gabarit")],
  ["Presse Témoin", "47.62Z", 13, V, "v"],
  ["Mode Échantillon", "47.71Z", 5, L("SELARL Spécimen")],

  ["Primeur Prototype", "47.21Z", 4, L("SELARL Maquette")],
  ["Café Hypothèse", "56.30Z", 7, R("SCP Gabarit")],
  ["Boulangerie Exemple", "10.71C", 2, R("SELARL Spécimen")],
  ["Brocante Supposée", null, 5, L("SCP Gabarit")],
  ["Chaussures Modèle", "47.72A", 9, L("SELARL Spécimen")],
  ["Cave Fictive", "47.25Z", 12, R("SELARL Maquette")],
  ["Tissus Témoins", "47.51Z", 0],
  ["Parfums Factices", "47.75Z", 10, S("SELARL Spécimen")],

  ["Fleurs Fictives", "47.76Z", 1, L("SCP Gabarit")],
  ["Pâtisserie Essai", "10.71D", 14, R("SCP Gabarit")],
  ["Snack Prototype", "56.10C", 11, V, "v"],
  ["Sport Spécimen", "47.64Z", 4, "Jugement arrêtant le plan de cession totale au profit d’un repreneur."],
  ["Maison Gabarit", "47.59B", 0],
  ["Marée Imaginaire", "47.23Z", 3, V, "v"],
  ["Sacs Échantillons", "47.72B", 7, R("SELARL Maquette")],
  ["Bazar Hypothèse", null, 9, "Jugement prononçant la clôture pour insuffisance d’actif."],
];

export const BOUTIQUES = LISTE.map(([nom, naf, jour, texte, vente], i) => ({
  i, nom, naf, siren: String(i + 1).padStart(9, "0"),
  annonce: texte ? { i, jour, dateparution: JOURS[jour - 1].iso, familleavis: vente ? "vente" : "collective", ...(vente ? { acte: texte } : { jugement: texte }) } : null,
}));

// Index SIREN -> code NAF, comme public/data/naf.json dans l'outil.
export const INDEX_NAF = new Map(BOUTIQUES.map((b) => [b.siren, b.naf]));

export const PROCEDURES = {
  liquidation: ["Liquidation", "#c01c1c", "L"], redressement: ["Redressement", "#b34700", "R"], sauvegarde: ["Sauvegarde", "#1d55c9", "S"],
  autres: ["Autre jugement", "#1b6a3c", "A"], vente: ["Vente de fonds", "#6a3d96", "V"],
};

// Vrais comptages : annonces d'ouverture parues au BODACC, France entière, relevées le 25 décembre 2026
// auprès de l'API publique, avec la même règle de tri que l'outil (jugement LIKE "*ouverture*...*").
export const MOIS = ["déc. 2025", "janv. 2026", "févr. 2026", "mars 2026", "avril 2026", "mai 2026", "juin 2026", "juil. 2026", "août 2026", "sept. 2026", "oct. 2026", "nov. 2026"];
export const COMPTAGES = {
  liquidation: [5257, 4231, 4946, 4510, 5288, 4072, 4570, 4584, 1968, 4350, 5505, 4566],
  redressement: [2213, 1617, 1891, 1915, 1910, 1657, 1806, 1932, 794, 1546, 2368, 1784],
  sauvegarde: [176, 110, 118, 108, 128, 78, 112, 170, 86, 85, 156, 121],
};
