// Index SIREN -> code NAF des entreprises en procédure collective du périmètre de la page.
// Le BODACC ne donne pas le code NAF : on le demande à l'API Recherche d'entreprises,
// une fois par entreprise, et on le garde dans public/data/naf.json pour que le filtre
// NAF de la page soit immédiat. Le script est incrémental : il ne redemande que les
// SIREN absents de l'index, et s'arrête proprement au bout de MAX_MINUTES.
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createEntrepriseClient, RateLimitedError } from '../src/entreprises.js';
import { sirenFromRegistre } from '../src/naf.js';

export { sirenFromRegistre };

const BODACC_URL = 'https://bodacc-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/annonces-commerciales/records';
const output = new URL('../public/data/naf.json', import.meta.url);
const MAX_MINUTES = Number(process.env.NAF_MAX_MINUTES || 25);

export function scopes(today = new Date()) {
  const yearAgo = new Date(today);
  yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  const since = yearAgo.toISOString().slice(0, 10);
  const opening = 'familleavis="collective" AND jugement LIKE "*ouverture*"';
  return [
    { id: 'neuilly', label: 'Neuilly-sur-Seine, toutes dates', where: `${opening} AND numerodepartement="92" AND ville="Neuilly-sur-Seine"` },
    { id: '92-12-mois', label: 'Hauts-de-Seine, 12 derniers mois', where: `${opening} AND numerodepartement="92" AND dateparution >= "${since}"` }
  ];
}

async function bodaccSirens(where, fetchImpl = fetch) {
  const sirens = new Set();
  for (let offset = 0; offset < 10000; offset += 100) {
    const url = new URL(BODACC_URL);
    url.searchParams.set('where', where);
    url.searchParams.set('select', 'registre');
    url.searchParams.set('order_by', 'dateparution desc');
    url.searchParams.set('limit', '100');
    url.searchParams.set('offset', String(offset));
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`BODACC HTTP ${res.status}`);
    const data = await res.json();
    for (const row of data.results ?? []) {
      const siren = sirenFromRegistre(row.registre);
      if (siren) sirens.add(siren);
    }
    if (offset + 100 >= data.total_count) break;
  }
  return sirens;
}

export async function syncNaf({ client = createEntrepriseClient(), fetchImpl = fetch, now = () => Date.now() } = {}) {
  let previous = { codes: {} };
  try { previous = JSON.parse(await readFile(output, 'utf8')); } catch {}
  const codes = { ...previous.codes };

  const wanted = new Set();
  for (const scope of scopes()) {
    for (const siren of await bodaccSirens(scope.where, fetchImpl)) wanted.add(siren);
  }
  const missing = [...wanted].filter(siren => !(siren in codes));
  console.log(`${wanted.size} entreprises dans le périmètre, ${missing.length} codes NAF à chercher.`);

  const deadline = now() + MAX_MINUTES * 60000;
  let found = 0, unknown = 0, skipped = 0;
  for (const siren of missing) {
    if (now() > deadline) { skipped = missing.length - found - unknown; break; }
    try {
      const entreprise = await client.lookup(siren);
      codes[siren] = entreprise?.activite_principale ?? null;
      if (codes[siren]) found++; else unknown++;
    } catch (error) {
      if (!(error instanceof RateLimitedError)) console.error(`${siren}: ${error.message}`);
      skipped++;
    }
  }
  const sorted = Object.fromEntries(Object.entries(codes).sort(([a], [b]) => a.localeCompare(b)));
  const data = {
    schema_version: 1,
    generated_at: new Date().toISOString(),
    scopes: scopes().map(({ id, label }) => ({ id, label })),
    codes: sorted
  };
  await mkdir(new URL('../public/data/', import.meta.url), { recursive: true });
  const temp = fileURLToPath(output) + '.tmp';
  await writeFile(temp, JSON.stringify(data) + '\n');
  await rename(temp, output);
  console.log(`Codes trouvés : ${found} · sans code : ${unknown} · reportés : ${skipped} · index : ${Object.keys(sorted).length}`);
  return { found, unknown, skipped, total: Object.keys(sorted).length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await syncNaf();
