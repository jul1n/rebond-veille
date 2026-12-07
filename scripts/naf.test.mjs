import test from 'node:test';
import assert from 'node:assert/strict';
import { NAF_GROUPS, ALL_CODES, defaultSelection, matchesNaf, filterRows, sirenFromRegistre } from '../src/naf.js';
import { scopes } from './sync-naf.mjs';

test('la présélection couvre épiceries et boutiques, pas la restauration', () => {
  const selection = defaultSelection();
  for (const code of ['47.11B', '47.29Z', '47.21Z', '10.71C', '47.71Z']) assert.ok(selection.has(code), code);
  for (const code of ['56.10A', '56.30Z']) assert.ok(!selection.has(code), code);
  assert.ok([...selection].every(code => ALL_CODES.has(code)));
});

test('les codes NAF sont uniques et au format INSEE', () => {
  const codes = NAF_GROUPS.flatMap(g => g.codes.map(([code]) => code));
  assert.equal(new Set(codes).size, codes.length);
  for (const code of codes) assert.match(code, /^\d{2}\.\d{2}[A-Z]$/);
});

test('matchesNaf : coché, non coché, introuvable, pas encore vérifié', () => {
  const selection = new Set(['47.11B']);
  assert.equal(matchesNaf('47.11B', selection), true);
  assert.equal(matchesNaf('56.10A', selection), false);
  assert.equal(matchesNaf(null, selection), false);
  assert.equal(matchesNaf(null, selection, true), true);
  assert.equal(matchesNaf(undefined, selection, true), false);
});

test('filterRows garde l\'ordre et liste les SIREN à vérifier une seule fois', () => {
  const index = new Map([['111111111', '47.11B'], ['222222222', '56.10A'], ['333333333', null]]);
  const rows = [
    { id: 'a', siren: '111111111' },
    { id: 'b', siren: '222222222' },
    { id: 'c', siren: '444444444' },
    { id: 'd', siren: '333333333' },
    { id: 'e', siren: '444444444' },
    { id: 'f', siren: '111111111' }
  ];
  const { kept, pending } = filterRows(rows, index, new Set(['47.11B']));
  assert.deepEqual(kept.map(r => r.id), ['a', 'f']);
  assert.deepEqual(pending, ['444444444']);
  const withUnknown = filterRows(rows, index, new Set(['47.11B']), true);
  assert.deepEqual(withUnknown.kept.map(r => r.id), ['a', 'd', 'f']);
});

test('sirenFromRegistre accepte les deux formes du BODACC', () => {
  assert.equal(sirenFromRegistre(['480 872 548', '480872548']), '480872548');
  assert.equal(sirenFromRegistre('480872548'), '480872548');
  assert.equal(sirenFromRegistre(['RCS Nanterre']), null);
  assert.equal(sirenFromRegistre(undefined), null);
});

test('le périmètre précalculé couvre Neuilly et les Hauts-de-Seine sur 12 mois', () => {
  const [neuilly, dept] = scopes(new Date('2026-12-07T00:00:00Z'));
  assert.match(neuilly.where, /ville="Neuilly-sur-Seine"/);
  assert.match(neuilly.where, /jugement LIKE "\*ouverture\*"/);
  assert.match(dept.where, /numerodepartement="92"/);
  assert.match(dept.where, /dateparution >= "2025-12-07"/);
});
