// Codes NAF proposés dans le filtre de la recherche, regroupés pour Alexandre et Evgeniya.
// Les groupes « preselected » sont cochés par défaut : commerces de vente en boutique.
export const NAF_GROUPS = [
  {
    id: 'alimentation-generale', label: 'Alimentation générale', preselected: true,
    codes: [
      ['47.11B', 'Commerce d’alimentation générale (épicerie)'],
      ['47.11C', 'Supérettes'],
      ['47.11A', 'Produits surgelés'],
      ['47.11D', 'Supermarchés'],
      ['47.11E', 'Magasins multi-commerces']
    ]
  },
  {
    id: 'alimentation-specialisee', label: 'Alimentation spécialisée', preselected: true,
    codes: [
      ['47.29Z', 'Autres commerces alimentaires spécialisés (bio, vrac, épicerie fine…)'],
      ['47.21Z', 'Fruits et légumes'],
      ['47.22Z', 'Boucherie, viandes'],
      ['47.23Z', 'Poissonnerie'],
      ['47.24Z', 'Pain, pâtisserie, confiserie'],
      ['47.25Z', 'Boissons, cave'],
      ['47.81Z', 'Alimentaire sur marchés']
    ]
  },
  {
    id: 'artisans-bouche', label: 'Artisans avec boutique', preselected: true,
    codes: [
      ['10.71C', 'Boulangerie, boulangerie-pâtisserie'],
      ['10.71D', 'Pâtisserie'],
      ['10.13B', 'Charcuterie']
    ]
  },
  {
    id: 'boutiques', label: 'Boutiques non alimentaires', preselected: true,
    codes: [
      ['47.19B', 'Commerce non spécialisé (bazar, concept store)'],
      ['47.71Z', 'Habillement'],
      ['47.72A', 'Chaussures'],
      ['47.72B', 'Maroquinerie'],
      ['47.75Z', 'Parfumerie, beauté'],
      ['47.76Z', 'Fleurs, plantes, animalerie'],
      ['47.77Z', 'Horlogerie, bijouterie'],
      ['47.78C', 'Autres commerces spécialisés'],
      ['47.79Z', 'Biens d’occasion'],
      ['47.51Z', 'Textiles'],
      ['47.59B', 'Équipements du foyer'],
      ['47.61Z', 'Librairie'],
      ['47.62Z', 'Presse, papeterie'],
      ['47.64Z', 'Articles de sport'],
      ['47.65Z', 'Jeux et jouets']
    ]
  },
  {
    id: 'restauration', label: 'Cafés et restauration', preselected: false,
    codes: [
      ['56.10A', 'Restauration traditionnelle'],
      ['56.10C', 'Restauration rapide'],
      ['56.10B', 'Cafétérias, libres-services'],
      ['56.30Z', 'Débits de boissons (cafés, bars)']
    ]
  }
];

export function defaultSelection() {
  return new Set(NAF_GROUPS.filter(g => g.preselected).flatMap(g => g.codes.map(([code]) => code)));
}

export const ALL_CODES = new Set(NAF_GROUPS.flatMap(g => g.codes.map(([code]) => code)));

// Une entreprise est retenue si son code est coché ; sans code connu (null),
// seulement si l'option « inclure les entreprises sans code » est cochée.
export function matchesNaf(code, selection, includeUnknown = false) {
  if (code === null) return includeUnknown;
  if (code === undefined) return false;
  return selection.has(code);
}

// Sépare les lignes examinées : retenues, et SIREN dont le code reste à vérifier.
export function filterRows(rows, index, selection, includeUnknown = false) {
  const kept = [];
  const pending = new Set();
  for (const row of rows) {
    const code = row.siren ? index.get(row.siren) : null;
    if (code === undefined) { pending.add(row.siren); continue; }
    if (matchesNaf(code, selection, includeUnknown)) kept.push(row);
  }
  return { kept, pending: [...pending] };
}

// « 480 872 548 » ou « 480872548 » -> « 480872548 » ; null si ce n'est pas un SIREN.
export function sirenFromRegistre(registre) {
  for (const value of Array.isArray(registre) ? registre : [registre]) {
    const digits = String(value ?? '').replace(/\s/g, '');
    if (/^\d{9}$/.test(digits)) return digits;
  }
  return null;
}
