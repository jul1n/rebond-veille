import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bodaccItems, buildFeed, opportunityItems, xml } from './build-feed.mjs';
import { keepFirstSeen } from './sync-opportunities.mjs';

const annonce = { source: 'geolocaux', source_id: '1', source_url: 'https://www.geolocaux.com/a?b=1&c=2', titre: 'Boutique <A> & "B"', ville: 'Neuilly-sur-Seine', surface_m2: 40, loyer_mensuel_eur: 2000, first_seen: '2026-12-20T06:00:00.000Z' };

test('flux : texte échappé, identifiant stable, plus récent en premier', () => {
  const feed = buildFeed([...opportunityItems({ sources: [{ annonces: [annonce] }] }), ...bodaccItems([{ id: 'A1', dateparution: '2026-12-21', commercant: 'SARL X', jugement: '{"nature":"Jugement d\'ouverture de liquidation judiciaire"}' }])]);
  assert.ok(feed.includes('Boutique &lt;A&gt; &amp; &quot;B&quot;'));
  assert.ok(feed.includes('a?b=1&amp;c=2'));
  assert.ok(feed.includes('<guid isPermaLink="false">geolocaux:1</guid>'));
  assert.ok(feed.indexOf('bodacc:A1') < feed.indexOf('geolocaux:1'));
});
test('BODACC : jugement illisible toléré, ligne sans date ignorée', () => {
  assert.equal(bodaccItems([{ id: 'A', dateparution: '2026-01-01', jugement: '???' }, { id: 'B' }]).length, 1);
});
test('date de première vue : conservée pour une annonce connue, neuve pour les autres', () => {
  const rows = keepFirstSeen([{ source_id: '1' }, { source_id: '2' }], { last_success: '2026-12-01', annonces: [{ source_id: '1', first_seen: '2026-11-01' }] }, '2026-12-22');
  assert.deepEqual(rows.map(r => r.first_seen), ['2026-11-01', '2026-12-22']);
  assert.equal(keepFirstSeen([{ source_id: '1' }], { last_success: '2026-12-01', annonces: [{ source_id: '1' }] }, '2026-12-22')[0].first_seen, '2026-12-01');
});
test('caractères de contrôle retirés', () => assert.equal(xml('a\u0001b'), 'ab'));
