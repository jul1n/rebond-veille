// File d'attente partagée vers l'API Recherche d'entreprises.
// L'API limite chaque adresse IP à environ 7 requêtes par seconde : au-delà
// elle répond 429. On regroupe donc les appels (un seul par SIREN), on les
// espace, et on réessaie après une 429 au lieu de conclure « pas de donnée ».

const API_URL = 'https://recherche-entreprises.api.gouv.fr/search?q=';

export class RateLimitedError extends Error {
  constructor(siren) {
    super(`API Recherche d'entreprises saturée pour ${siren}`);
    this.name = 'RateLimitedError';
  }
}

export function createEntrepriseClient({
  fetchImpl = (...args) => fetch(...args),
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
  now = () => Date.now(),
  minIntervalMs = 250,
  concurrency = 2,
  maxRetries = 4,
  baseBackoffMs = 1000
} = {}) {
  const results = new Map();   // siren -> premier résultat, ou null si inconnu
  const inFlight = new Map();  // siren -> Promise
  const queue = [];            // { siren, resolve, reject }
  let active = 0;
  let nextSlot = 0;

  async function waitForSlot() {
    const wait = nextSlot - now();
    nextSlot = Math.max(nextSlot, now()) + minIntervalMs;
    if (wait > 0) await sleep(wait);
  }

  async function request(siren) {
    for (let attempt = 0; ; attempt++) {
      await waitForSlot();
      const res = await fetchImpl(API_URL + siren);
      if (res.status === 429 || res.status >= 500) {
        if (attempt >= maxRetries) throw new RateLimitedError(siren);
        const retryAfter = Number(res.headers?.get?.('Retry-After'));
        const delay = retryAfter > 0 ? retryAfter * 1000 : baseBackoffMs * 2 ** attempt;
        // Toute la file ralentit, pas seulement cette requête.
        nextSlot = Math.max(nextSlot, now() + delay);
        continue;
      }
      if (!res.ok) return null;
      const json = await res.json();
      return json.results && json.results.length > 0 ? json.results[0] : null;
    }
  }

  function pump() {
    while (active < concurrency && queue.length > 0) {
      const job = queue.shift();
      active++;
      request(job.siren)
        .then(job.resolve, job.reject)
        .finally(() => {
          active--;
          pump();
        });
    }
  }

  // Renvoie le premier résultat de l'API pour ce SIREN (null s'il n'existe pas).
  // priority : passe devant la file (fiche ouverte par l'utilisateur).
  function lookup(siren, { priority = false } = {}) {
    if (results.has(siren)) return Promise.resolve(results.get(siren));
    if (inFlight.has(siren)) {
      if (priority) {
        const i = queue.findIndex(job => job.siren === siren);
        if (i > 0) queue.unshift(...queue.splice(i, 1));
      }
      return inFlight.get(siren);
    }
    const promise = new Promise((resolve, reject) => {
      const job = { siren, resolve, reject };
      if (priority) queue.unshift(job); else queue.push(job);
      pump();
    })
      .then(result => {
        results.set(siren, result);
        return result;
      })
      .finally(() => inFlight.delete(siren));
    inFlight.set(siren, promise);
    return promise;
  }

  return { lookup };
}

export const entreprises = createEntrepriseClient();
