import test from 'node:test';
import assert from 'node:assert/strict';
import { createEntrepriseClient, RateLimitedError } from '../src/entreprises.js';

// Horloge virtuelle : les minuteries se déclenchent dans l'ordre, sans attente réelle,
// et des attentes parallèles se superposent comme avec de vrais setTimeout.
function fakeClock() {
  let t = 0;
  const timers = [];
  const flush = () => new Promise(resolve => setImmediate(resolve));
  return {
    now: () => t,
    sleep: ms => new Promise(resolve => timers.push({ at: t + ms, resolve })),
    async settle(promise) {
      let done = false;
      promise.then(() => { done = true; }, () => { done = true; });
      while (true) {
        await flush();
        if (done) return promise;
        timers.sort((a, b) => a.at - b.at);
        const next = timers.shift();
        if (!next) throw new Error('blocage : aucune minuterie en attente');
        t = Math.max(t, next.at);
        next.resolve();
      }
    }
  };
}

function response(status, body = { results: [] }, headers = {}) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: name => headers[name] ?? null },
    json: async () => body
  };
}

function sirenOf(url) {
  return url.split('q=')[1];
}

test('une seule requête par SIREN, même demandé plusieurs fois en même temps', async () => {
  const clock = fakeClock();
  const calls = [];
  const client = createEntrepriseClient({
    ...clock,
    fetchImpl: async url => {
      calls.push(sirenOf(url));
      return response(200, { results: [{ activite_principale: '47.11B' }] });
    }
  });
  const all = await clock.settle(Promise.all([
    client.lookup('111111111'),
    client.lookup('111111111'),
    client.lookup('222222222'),
    client.lookup('111111111')
  ]));
  assert.deepEqual(calls.sort(), ['111111111', '222222222']);
  assert.equal(all[0].activite_principale, '47.11B');
  await clock.settle(client.lookup('111111111'));
  assert.equal(calls.length, 2, 'le résultat est réutilisé ensuite');
});

test('les requêtes sont espacées et la concurrence plafonnée', async () => {
  const clock = fakeClock();
  const starts = [];
  let active = 0;
  let maxActive = 0;
  const client = createEntrepriseClient({
    ...clock,
    minIntervalMs: 250,
    concurrency: 2,
    fetchImpl: async () => {
      starts.push(clock.now());
      active++;
      maxActive = Math.max(maxActive, active);
      await clock.sleep(10);
      active--;
      return response(200);
    }
  });
  const sirens = Array.from({ length: 10 }, (_, i) => String(100000000 + i));
  await clock.settle(Promise.all(sirens.map(s => client.lookup(s))));
  assert.equal(starts.length, 10);
  assert.ok(maxActive <= 2, `concurrence ${maxActive}`);
  for (let i = 1; i < starts.length; i++) {
    assert.ok(starts[i] - starts[i - 1] >= 250 - 10, `écart ${starts[i] - starts[i - 1]} ms`);
  }
});

test('une 429 est réessayée au lieu de donner « aucun résultat »', async () => {
  const clock = fakeClock();
  let n = 0;
  const client = createEntrepriseClient({
    ...clock,
    fetchImpl: async () => {
      n++;
      if (n <= 2) return response(429, {}, { 'Retry-After': '2' });
      return response(200, { results: [{ activite_principale: '56.10A' }] });
    }
  });
  const result = await clock.settle(client.lookup('333333333'));
  assert.equal(n, 3);
  assert.equal(result.activite_principale, '56.10A');
  assert.ok(clock.now() >= 4000, 'Retry-After respecté');
});

test('après trop de 429 on lève RateLimitedError sans mémoriser l\'échec', async () => {
  const clock = fakeClock();
  let fail = true;
  const client = createEntrepriseClient({
    ...clock,
    maxRetries: 2,
    fetchImpl: async () => (fail ? response(429) : response(200, { results: [{ activite_principale: '10.71C' }] }))
  });
  await assert.rejects(clock.settle(client.lookup('444444444')), RateLimitedError);
  fail = false;
  const result = await clock.settle(client.lookup('444444444'));
  assert.equal(result.activite_principale, '10.71C');
});

test('un SIREN inconnu renvoie null', async () => {
  const clock = fakeClock();
  const client = createEntrepriseClient({ ...clock, fetchImpl: async () => response(200, { results: [] }) });
  assert.equal(await clock.settle(client.lookup('555555555')), null);
});

test('une demande prioritaire passe devant la file', async () => {
  const clock = fakeClock();
  const order = [];
  const client = createEntrepriseClient({
    ...clock,
    concurrency: 1,
    fetchImpl: async url => {
      order.push(sirenOf(url));
      return response(200);
    }
  });
  const background = ['600000001', '600000002', '600000003'].map(s => client.lookup(s));
  const urgent = client.lookup('600000003', { priority: true });
  const fresh = client.lookup('700000000', { priority: true });
  await clock.settle(Promise.all([...background, urgent, fresh]));
  assert.equal(order[0], '600000001', 'la première était déjà partie');
  assert.ok(order.indexOf('700000000') < order.indexOf('600000002'));
  assert.ok(order.indexOf('600000003') < order.indexOf('600000002'));
});
