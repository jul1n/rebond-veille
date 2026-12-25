// Règles reprises du code de Rebond : src/main.js (buildWhereClause, getProcedureTag,
// extractAdministrator) et src/naf.js (groupes de codes, filterRows). Seul le texte est raccourci.

export const NAF_GROUPS = [
  { id: "alimentation-generale", label: "Alimentation générale", preselected: true, codes: { "47.11B": "Alimentation générale", "47.11C": "Supérettes", "47.11A": "Produits surgelés", "47.11D": "Supermarchés", "47.11E": "Magasins multi-commerces" } },
  { id: "alimentation-specialisee", label: "Alimentation spécialisée", preselected: true, codes: { "47.29Z": "Autres commerces alimentaires spécialisés", "47.21Z": "Fruits et légumes", "47.22Z": "Boucherie, viandes", "47.23Z": "Poissonnerie", "47.24Z": "Pain, pâtisserie, confiserie", "47.25Z": "Boissons, cave", "47.81Z": "Alimentaire sur marchés" } },
  { id: "artisans-bouche", label: "Artisans avec boutique", preselected: true, codes: { "10.71C": "Boulangerie, boulangerie-pâtisserie", "10.71D": "Pâtisserie", "10.13B": "Charcuterie" } },
  { id: "boutiques", label: "Boutiques non alimentaires", preselected: true, codes: { "47.19B": "Commerce non spécialisé", "47.71Z": "Habillement", "47.72A": "Chaussures", "47.72B": "Maroquinerie", "47.75Z": "Parfumerie, beauté", "47.76Z": "Fleurs, plantes, animalerie", "47.77Z": "Horlogerie, bijouterie", "47.78C": "Autres commerces spécialisés", "47.79Z": "Biens d’occasion", "47.51Z": "Textiles", "47.59B": "Équipements du foyer", "47.61Z": "Librairie", "47.62Z": "Presse, papeterie", "47.64Z": "Articles de sport", "47.65Z": "Jeux et jouets" } },
  { id: "restauration", label: "Cafés et restauration", preselected: false, codes: { "56.10A": "Restauration traditionnelle", "56.10C": "Restauration rapide", "56.10B": "Cafétérias, libres-services", "56.30Z": "Débits de boissons" } },
];
export const libelleNaf = (code) => NAF_GROUPS.map((g) => g.codes[code]).find(Boolean);

const matchesNaf = (code, selection, includeUnknown) => code === null ? includeUnknown : code !== undefined && selection.has(code);

export function filterRows(rows, index, selection, includeUnknown = false) {
  const kept = [], pending = new Set();
  for (const row of rows) {
    const code = row.siren ? index.get(row.siren) : null;
    if (code === undefined) { pending.add(row.siren); continue; }
    if (matchesNaf(code, selection, includeUnknown)) kept.push(row);
  }
  return { kept, pending: [...pending] };
}

const CLAUSES = {
  liquidation: 'jugement LIKE "*ouverture*liquidation*"',
  redressement: 'jugement LIKE "*ouverture*redressement*"',
  sauvegarde: 'jugement LIKE "*ouverture*sauvegarde*"',
  autres: 'NOT (jugement LIKE "*ouverture*liquidation*" OR jugement LIKE "*ouverture*redressement*" OR jugement LIKE "*ouverture*sauvegarde*")',
};

// La question envoyée au BODACC, mot pour mot comme l'écrit l'outil.
export function buildWhereClause({ family, city, dateEnd, procedures }) {
  const c = [];
  if (family !== "all_families") c.push(`familleavis = "${family}"`);
  if (city) c.push(`ville = ${JSON.stringify(city)}`);
  if (dateEnd) c.push(`dateparution <= "${dateEnd}"`);
  if (procedures.length) c.push("(" + procedures.map((p) => CLAUSES[p]).join(" OR ") + ")");
  else if (family !== "vente") c.push('(jugement LIKE "*ouverture*" OR familleavis != "collective")');
  return c.join(" AND ");
}

// La même question, posée ici aux annonces d'exemple au lieu du serveur.
export function repond(a, { family, dateEnd, procedures }) {
  const comme = (mot) => new RegExp(`ouverture.*${mot}`, "is").test(a.jugement || "");
  const choix = { liquidation: () => comme("liquidation"), redressement: () => comme("redressement"), sauvegarde: () => comme("sauvegarde"),
    autres: () => !["liquidation", "redressement", "sauvegarde"].some(comme) };
  if (family !== "all_families" && a.familleavis !== family) return false;
  if (a.dateparution > dateEnd) return false;
  if (procedures.length) return procedures.some((p) => choix[p]());
  return a.familleavis !== "collective" || comme("");
}

export function procedureDe(texte, famille) {
  const t = (texte || "").toLowerCase();
  if (t.includes("liquidation")) return "liquidation";
  if (t.includes("redressement")) return "redressement";
  if (t.includes("sauvegarde")) return "sauvegarde";
  return famille === "vente" ? "vente" : "autres";
}

export function extractAdministrator(text) {
  if (!text) return "—";
  const clean = text.replace(/\s+/g, " ");
  const entity = /\b(selas|selarl|scp|selafa|selaf|aarpi|maître|me|m[eè]s)\b\s+([A-ZÀ-ÿ][A-ZÀ-ÿa-z0-9-]{1,}(?:\s+(?:[A-ZÀ-ÿ][A-ZÀ-ÿa-z0-9-]{1,}|et|de|du|d'))*)/i;
  const role = /\b(liquidateur\s+judiciaire|liquidateur|mandataire\s+judiciaire|administrateur\s+judiciaire|représentant\s+des\s+créanciers)\b\s+([A-ZÀ-ÿ][A-ZÀ-ÿa-z0-9-]{2,}(?:\s+(?:[A-ZÀ-ÿ][A-ZÀ-ÿa-z0-9-]{1,}|et|de|du|d'))*)/i;
  const refus = ["la présente", "pour le", "conformément", "en toutes", "ses dispositions", "le jugement", "rendu", "cour", "appel", "cessation", "paiements", "société", "entreprise", "déclarations", "créances"];
  const couper = (n) => n.replace(/\s+(?:en|la|personne|représenté|par|associé|mandataire|judiciaire|et|de|à|pour|dans|le|les|un|une)\b.*/i, "").replace(/[-,\s]+$/, "");
  const bon = (n, mots) => n.length > 2 && !mots.some((m) => n.toLowerCase().includes(m));
  let m = clean.match(entity);
  if (m) {
    const nom = couper(m[2].trim());
    if (bon(nom, refus)) return `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${nom}`;
  }
  m = clean.match(role);
  if (m) {
    const nom = couper(m[2].trim().replace(/^judiciaire /i, "").trim());
    if (bon(nom, [...refus, "greffe", "tribunal"])) return nom;
  }
  return "—";
}

export function sirenFromRegistre(registre) {
  for (const value of Array.isArray(registre) ? registre : [registre]) {
    const digits = String(value ?? "").replace(/\s/g, "");
    if (/^\d{9}$/.test(digits)) return digits;
  }
  return null;
}
