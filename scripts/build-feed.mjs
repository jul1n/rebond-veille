// Flux RSS des nouvelles annonces : public/data/annonces.xml.
// Deux origines : les relevés de public/data/opportunities.json (locaux et commerces à reprendre) et les
// ouvertures de procédures collectives publiées au BODACC pour Neuilly-sur-Seine.
// Un lecteur RSS, ou un service « RSS vers courriel », prévient à chaque nouvelle entrée.
import { readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const SITE = 'https://pouralex.houss.in/';
const BODACC_URL = 'https://bodacc-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/annonces-commerciales/records';
const input = new URL('../public/data/opportunities.json', import.meta.url);
const output = new URL('../public/data/annonces.xml', import.meta.url);

export const xml = value => String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  .replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const euros = n => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);

export function opportunityItems(data) {
  return data.sources.flatMap(source => (source.annonces ?? []).map(a => ({
    id: `${a.source}:${a.source_id}`,
    title: a.titre,
    link: a.source_url,
    date: a.first_seen ?? source.last_success ?? data.generated_at,
    text: [a.ville, a.surface_m2 != null && `${a.surface_m2} m²`,
      a.loyer_mensuel_eur != null && `loyer annoncé ${euros(a.loyer_mensuel_eur)} par mois`,
      a.prix_cession_eur != null && `prix de cession annoncé ${euros(a.prix_cession_eur)}`,
      a.agence].filter(Boolean).join(' · ') + '. À confirmer sur la fiche source.'
  })));
}

export function bodaccItems(rows) {
  return rows.filter(row => row.id && row.dateparution).map(row => {
    let nature = '';
    try { nature = JSON.parse(row.jugement).nature ?? ''; } catch {}
    return {
      id: `bodacc:${row.id}`,
      title: `${row.commercant || 'Entreprise'} — ${nature || 'procédure collective'}`,
      link: row.url_complete || 'https://www.bodacc.fr/',
      date: `${row.dateparution}T06:00:00Z`,
      text: `Annonce parue au BODACC, ${row.ville || 'Neuilly-sur-Seine'}.`
    };
  });
}

export function buildFeed(items) {
  const sorted = [...items].sort((a, b) => Date.parse(b.date) - Date.parse(a.date) || a.id.localeCompare(b.id)).slice(0, 100);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Rebond · nouvelles annonces à Neuilly-sur-Seine</title>
    <link>${SITE}</link>
    <atom:link href="${SITE}data/annonces.xml" rel="self" type="application/rss+xml"/>
    <description>Locaux commerciaux, commerces à reprendre et procédures collectives, relevés chaque jour.</description>
    <language>fr</language>
    <ttl>720</ttl>
${sorted.map(i => `    <item>
      <title>${xml(i.title)}</title>
      <link>${xml(i.link)}</link>
      <guid isPermaLink="false">${xml(i.id)}</guid>
      <pubDate>${new Date(i.date).toUTCString()}</pubDate>
      <description>${xml(i.text)}</description>
    </item>`).join('\n')}
  </channel>
</rss>
`;
}

async function bodacc(fetchImpl = fetch) {
  const since = new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10);
  const url = new URL(BODACC_URL);
  url.searchParams.set('where', `familleavis="collective" AND jugement LIKE "*ouverture*" AND numerodepartement="92" AND ville="Neuilly-sur-Seine" AND dateparution >= "${since}"`);
  url.searchParams.set('select', 'id,dateparution,commercant,ville,jugement,url_complete');
  url.searchParams.set('order_by', 'dateparution desc');
  url.searchParams.set('limit', '60');
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw Error('BODACC HTTP ' + res.status);
  return (await res.json()).results ?? [];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const data = JSON.parse(await readFile(input, 'utf8'));
  // Sans le BODACC, l'ancien flux est conservé : le vider ferait réapparaître ses annonces comme nouvelles.
  const items = [...opportunityItems(data), ...bodaccItems(await bodacc())];
  const temp = fileURLToPath(output) + '.tmp';
  await writeFile(temp, buildFeed(items));
  await rename(temp, output);
  console.log(`${items.length} annonces dans le flux.`);
}
