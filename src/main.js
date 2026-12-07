// Import Styles
import './style.css';
import './opportunities.js';
import { entreprises } from './entreprises.js';
import { NAF_GROUPS, ALL_CODES, defaultSelection, filterRows, sirenFromRegistre } from './naf.js';

// Migration des anciennes clés « bailance_* » (avant le renommage en Rebond) :
// copie une fois chaque valeur vers « rebond_* », puis supprime l'ancienne clé.
['watchlist', 'theme', 'pappers_key', 'siren_ape_cache'].forEach((suffix) => {
  const oldKey = `bailance_${suffix}`;
  const newKey = `rebond_${suffix}`;
  const oldValue = localStorage.getItem(oldKey);
  if (oldValue !== null) {
    if (localStorage.getItem(newKey) === null) localStorage.setItem(newKey, oldValue);
    localStorage.removeItem(oldKey);
  }
});

// Global Application State
const state = {
  activeProcedures: [],          // 'all', 'liquidation', 'redressement', 'sauvegarde', 'autres'
  searchQuery: '',
  regionCode: '',
  departmentCode: '92',
  city: 'Neuilly-sur-Seine',
  family: 'collective',      // 'collective', 'dpc', 'modification', 'creation', 'radiation', 'vente', 'all_families'
  dateStart: '',
  dateEnd: '',
  limit: 25,                 // 25 annonces par page au minimum
  nafSelection: loadNafSelection(),
  nafIncludeUnknown: localStorage.getItem('rebond_naf_unknown') === '1',
  offset: 0,
  sortField: 'dateparution',
  sortOrder: 'desc',
  records: [],
  totalCount: 0,
  loading: false,
  theme: localStorage.getItem('rebond_theme') || 'light', // default to light mode
  selectedRecord: null,
  pappersApiKey: localStorage.getItem('rebond_pappers_key') || '',
  codesNaf: {},
  sirenApeCache: loadSirenApeCache()
};

// Avant la file d'attente, une réponse 429 de l'API était enregistrée comme « Non spécifié ».
// On purge une fois ces entrées pour que les SIREN concernés soient de nouveau interrogés.
function loadNafSelection() {
  try {
    const saved = JSON.parse(localStorage.getItem('rebond_naf_selection'));
    if (Array.isArray(saved)) return new Set(saved.filter(code => ALL_CODES.has(code)));
  } catch {}
  return defaultSelection();
}

function saveNafSelection() {
  localStorage.setItem('rebond_naf_selection', JSON.stringify([...state.nafSelection]));
  localStorage.setItem('rebond_naf_unknown', state.nafIncludeUnknown ? '1' : '0');
}

// Index SIREN -> code NAF : précalculé chaque jour (data/naf.json), complété en direct.
const nafIndex = new Map();
const liveNafCodes = JSON.parse(localStorage.getItem('rebond_naf_codes') || '{}');
let liveNafSaveTimer = null;

async function loadNafIndex() {
  for (const [siren, code] of Object.entries(liveNafCodes)) nafIndex.set(siren, code);
  try {
    const res = await fetch(import.meta.env.BASE_URL + 'data/naf.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    for (const [siren, code] of Object.entries(data.codes || {})) nafIndex.set(siren, code);
  } catch (err) {
    console.warn('Index NAF indisponible, vérification en direct :', err.message);
  }
}

function rememberNaf(siren, code) {
  nafIndex.set(siren, code);
  liveNafCodes[siren] = code;
  clearTimeout(liveNafSaveTimer);
  liveNafSaveTimer = setTimeout(() => localStorage.setItem('rebond_naf_codes', JSON.stringify(liveNafCodes)), 1000);
}

function apeLabelFor(code) {
  if (!code) return 'Non spécifié';
  const label = state.codesNaf[code] || state.codesNaf[code.replace('.', '')] || code;
  return `${code} - ${label}`;
}

function loadSirenApeCache() {
  const cache = JSON.parse(localStorage.getItem('rebond_siren_ape_cache') || '{}');
  if (localStorage.getItem('rebond_siren_ape_cache_version') !== '2') {
    for (const siren of Object.keys(cache)) {
      if (cache[siren] === 'Non spécifié') delete cache[siren];
    }
    localStorage.setItem('rebond_siren_ape_cache', JSON.stringify(cache));
    localStorage.setItem('rebond_siren_ape_cache_version', '2');
  }
  return cache;
}

// Leaflet Map instance

// Approximate Coordinates of French Departments for Map Visualisation
const DEPT_COORDS = {
  '01': [46.1, 5.2], '02': [49.5, 3.5], '03': [46.3, 3.3], '04': [44.1, 6.2], '05': [44.6, 6.3],
  '06': [43.9, 7.1], '07': [44.7, 4.5], '08': [49.6, 4.6], '09': [42.9, 1.5], '10': [48.3, 4.1],
  '11': [43.1, 2.4], '12': [44.3, 2.7], '13': [43.5, 5.3], '14': [49.1, -0.4], '15': [45.0, 2.7],
  '16': [45.7, 0.2], '17': [45.8, -0.6], '18': [47.1, 2.4], '19': [45.3, 1.7], '21': [47.3, 4.8],
  '22': [48.4, -2.8], '23': [46.1, 2.0], '24': [45.1, 0.7], '25': [47.1, 6.2], '26': [44.7, 5.1],
  '27': [49.1, 1.0], '28': [48.4, 1.4], '29': [48.3, -4.1], '2A': [41.9, 8.9], '2B': [42.5, 9.3],
  '30': [43.9, 4.2], '31': [43.4, 1.3], '32': [43.6, 0.5], '33': [44.8, -0.5], '34': [43.6, 3.2],
  '35': [48.1, -1.6], '36': [46.8, 1.6], '37': [47.3, 0.7], '38': [45.3, 5.4], '39': [46.7, 5.6],
  '40': [43.9, -0.8], '41': [47.6, 1.3], '42': [45.7, 4.1], '43': [45.1, 3.8], '44': [47.3, -1.7],
  '45': [47.9, 2.2], '46': [44.6, 1.6], '47': [44.3, 0.4], '48': [44.5, 3.4], '49': [47.4, -0.5],
  '50': [49.1, -1.3], '51': [48.9, 4.2], '52': [48.1, 5.2], '53': [48.1, -0.6], '54': [48.7, 6.1],
  '55': [49.0, 5.3], '56': [47.8, -2.7], '57': [49.0, 6.5], '58': [47.1, 3.5], '59': [50.4, 3.2],
  '60': [49.4, 2.4], '61': [48.6, 0.1], '62': [50.5, 2.3], '63': [45.7, 3.2], '64': [43.2, -0.9],
  '65': [43.0, 0.1], '66': [42.6, 2.5], '67': [48.6, 7.6], '68': [47.8, 7.3], '69': [45.8, 4.6],
  '70': [47.6, 6.0], '71': [46.6, 4.6], '72': [48.0, 0.2], '73': [45.5, 6.4], '74': [46.0, 6.3],
  '75': [48.85, 2.34], '76': [49.6, 1.0], '77': [48.6, 2.9], '78': [48.8, 1.8], '79': [46.5, -0.3],
  '80': [49.9, 2.2], '81': [43.8, 2.2], '82': [44.0, 1.3], '83': [43.5, 6.2], '84': [44.0, 5.1],
  '85': [46.6, -1.4], '86': [46.6, 0.5], '87': [45.9, 1.2], '88': [48.2, 6.3], '89': [47.8, 3.6],
  '90': [47.6, 6.9], '91': [48.5, 2.2], '92': [48.83, 2.21], '93': [48.91, 2.44], '94': [48.78, 2.47],
  '95': [49.0, 2.1], '971': [16.2, -61.5], '972': [14.6, -61.0], '973': [4.0, -53.0], '974': [-21.1, 55.5]
};

// Load NAF/APE definitions on boot
async function loadCodesNaf() {
  try {
    const res = await fetch('https://raw.githubusercontent.com/SocialGouv/codes-naf/master/index.json');
    if (res.ok) {
      const data = await res.json();
      data.forEach(item => {
        state.codesNaf[item.id] = item.label;
      });
    }
  } catch (err) {
    console.error('Erreur chargement codes NAF:', err);
  }
}

// Asynchronously resolve APE label for a given SIREN
async function fetchApeLabel(siren) {
  const cleanSiren = siren.replace(/\s/g, '');
  if (!cleanSiren || cleanSiren.length !== 9) return '---';
  
  if (nafIndex.has(cleanSiren)) return apeLabelFor(nafIndex.get(cleanSiren));
  if (state.sirenApeCache[cleanSiren]) {
    return state.sirenApeCache[cleanSiren];
  }

  let entreprise;
  try {
    entreprise = await entreprises.lookup(cleanSiren);
  } catch (e) {
    // API saturée ou injoignable : on n'enregistre rien, le prochain rendu réessaiera.
    console.warn(`APE indisponible pour le SIREN ${cleanSiren}:`, e.message);
    return 'Non disponible';
  }

  const apeCode = entreprise?.activite_principale;
  rememberNaf(cleanSiren, apeCode ?? null);
  let fullLabel = 'Non spécifié';
  if (apeCode) {
    const label = state.codesNaf[apeCode] || state.codesNaf[apeCode.replace('.', '')] || apeCode;
    fullLabel = `${apeCode} - ${label}`;
  }
  state.sirenApeCache[cleanSiren] = fullLabel;
  localStorage.setItem('rebond_siren_ape_cache', JSON.stringify(state.sirenApeCache));
  return fullLabel;
}

// Trigger background resolution of all APE placeholders currently on the page.
// Un SIREN apparaît plusieurs fois (versions mobile et bureau) : une seule requête par SIREN.
function resolveApePlaceholders() {
  const bySiren = new Map();
  document.querySelectorAll('.ape-placeholder').forEach(el => {
    const siren = el.getAttribute('data-siren');
    if (!siren || siren === '---') {
      el.textContent = '---';
      return;
    }
    if (!bySiren.has(siren)) bySiren.set(siren, []);
    bySiren.get(siren).push(el);
  });
  bySiren.forEach(async (elements, siren) => {
    const label = await fetchApeLabel(siren);
    elements.forEach(el => {
      el.textContent = label;
      el.title = label; // tooltip
    });
  });
}

// API Configuration
const PUBLIC_API_URL = 'https://bodacc-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/annonces-commerciales/records';

// Helper to fetch data directly from Public API
async function fetchWithFallback(queryParams) {
  const queryStr = Object.keys(queryParams)
    .map(key => `${key}=${encodeURIComponent(queryParams[key])}`)
    .join('&');

  const res = await fetch(`${PUBLIC_API_URL}?${queryStr}`);
  if (!res.ok) throw new Error("Erreur de récupération API");
  const data = await res.json();
  return { data, source: 'public_api' };
}

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
  // Apply initial theme
  applyTheme();

  // Initialize Lucide Icons
  if (window.lucide) {
    window.lucide.createIcons();
  }

  // Setup Event Listeners
  setupNavigation();
  setupFilterHandlers();
  setupActionHandlers();
  setupSettingsModal();

  // Load initial settings
  document.getElementById('api-limit').value = state.limit;

  // Load stats & data
  setupNafFilter();
  Promise.all([loadCodesNaf(), loadNafIndex()]).then(() => {
    renderNafGroups();
    fetchFreshness();
    fetchRecords();
  });
});

// Theme toggle logic
function applyTheme() {
  if (state.theme === 'dark') {
    document.body.classList.add('dark-mode');
    const themeBtn = document.getElementById('btn-theme-toggle');
    if (themeBtn) {
      themeBtn.innerHTML = '<i data-lucide="sun"></i><span>Mode Clair</span>';
      if (window.lucide) window.lucide.createIcons();
    }
  } else {
    document.body.classList.remove('dark-mode');
    const themeBtn = document.getElementById('btn-theme-toggle');
    if (themeBtn) {
      themeBtn.innerHTML = '<i data-lucide="moon"></i><span>Mode Sombre</span>';
      if (window.lucide) window.lucide.createIcons();
    }
  }
}

// Theme toggle button
function setupNavigation() {
  // Theme Toggle Button
  document.getElementById('btn-theme-toggle').addEventListener('click', (e) => {
    e.preventDefault();
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('rebond_theme', state.theme);
    applyTheme();
  });
}

function syncProcedureButtons() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    const filter = btn.getAttribute('data-filter');
    const active = filter === 'all' ? state.activeProcedures.length === 0 : state.activeProcedures.includes(filter);
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

// Setup table and filter inputs handlers
function setupFilterHandlers() {
  // Tabs (Liquidation, Redressement, etc.)
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const filter = btn.getAttribute('data-filter');
      if (filter === 'all') state.activeProcedures = [];
      else if (state.activeProcedures.includes(filter)) {
        state.activeProcedures = state.activeProcedures.filter(value => value !== filter);
      } else state.activeProcedures.push(filter);
      syncProcedureButtons();
      state.offset = 0;
      fetchRecords();
    });
  });

  syncProcedureButtons();
  const departmentSelect = document.getElementById('department-select');
  [...Object.keys(DEPT_COORDS), '976'].sort().forEach(code => {
    departmentSelect.add(new Option('Département ' + code, code));
  });
  departmentSelect.value = state.departmentCode;
  document.getElementById('city-input').value = state.city;
  departmentSelect.addEventListener('change', e => {
    state.departmentCode = e.target.value;
    state.offset = 0;
    fetchRecords();
  });
  let cityTimeout;
  document.getElementById('city-input').addEventListener('input', e => {
    clearTimeout(cityTimeout);
    state.city = e.target.value.trim();
    state.offset = 0;
    cityTimeout = setTimeout(() => fetchRecords(), 400);
  });

  // Search input with debounce
  let searchTimeout;
  const searchInput = document.getElementById('search-input');
  searchInput.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    state.searchQuery = e.target.value.trim();
    searchTimeout = setTimeout(() => {
      state.offset = 0;
      fetchRecords();
    }, 400);
  });

  // Select dropdowns
  document.getElementById('region-select').addEventListener('change', (e) => {
    state.regionCode = e.target.value;
    state.offset = 0;
    fetchRecords();
  });

  document.getElementById('family-select').addEventListener('change', (e) => {
    state.family = e.target.value;
    state.offset = 0;
    fetchRecords();
  });

  // Date filters
  document.getElementById('date-start').addEventListener('change', (e) => {
    state.dateStart = e.target.value;
    state.offset = 0;
    fetchRecords();
  });

  document.getElementById('date-end').addEventListener('change', (e) => {
    state.dateEnd = e.target.value;
    state.offset = 0;
    fetchRecords();
  });

  // Reset Button
  document.getElementById('btn-reset').addEventListener('click', () => {
    clearTimeout(searchTimeout);
    clearTimeout(cityTimeout);
    document.getElementById('department-select').value = '92';
    document.getElementById('city-input').value = 'Neuilly-sur-Seine';
    document.getElementById('search-input').value = '';
    document.getElementById('region-select').value = '';
    document.getElementById('family-select').value = 'collective';
    document.getElementById('date-start').value = '';
    document.getElementById('date-end').value = '';

    state.searchQuery = '';
    state.regionCode = '';
    state.family = 'collective';
    state.dateStart = '';
    state.dateEnd = '';
    state.activeProcedures = [];
    state.departmentCode = '92';
    state.city = 'Neuilly-sur-Seine';
    state.offset = 0;
    state.nafSelection = defaultSelection();
    state.nafIncludeUnknown = false;
    saveNafSelection();
    renderNafGroups();

    syncProcedureButtons();

    fetchRecords();
  });

  // Table sorting
  const sortableHeaders = document.querySelectorAll('.annonces-table th.sortable');
  sortableHeaders.forEach(header => {
    header.addEventListener('click', () => {
      const field = header.getAttribute('data-sort');
      if (state.sortField === field) {
        state.sortOrder = state.sortOrder === 'asc' ? 'desc' : 'asc';
      } else {
        state.sortField = field;
        state.sortOrder = 'desc';
      }

      // Update UI sort icons
      sortableHeaders.forEach(h => {
        const icon = h.querySelector('.sort-icon');
        if (icon) icon.classList.remove('active');
      });

      const activeIcon = header.querySelector('.sort-icon');
      if (activeIcon) {
        activeIcon.classList.add('active');
        activeIcon.setAttribute('data-lucide', state.sortOrder === 'asc' ? 'arrow-up-narrow-wide' : 'arrow-down-narrow-wide');
        if (window.lucide) window.lucide.createIcons();
      }

      state.offset = 0;
      fetchRecords();
    });
  });
}

// Action button handlers (close drawer, pagination, etc.)
function setupActionHandlers() {
  // Drawer close
  const closeBtn = document.getElementById('btn-close-drawer');
  const overlay = document.getElementById('detail-drawer-overlay');
  
  const closeDrawer = () => {
    document.getElementById('detail-drawer').classList.remove('active');
    overlay.classList.remove('active');
  };

  closeBtn.addEventListener('click', closeDrawer);
  overlay.addEventListener('click', closeDrawer);

  // Pagination buttons
  document.getElementById('btn-prev').addEventListener('click', () => {
    if (state.offset > 0) {
      state.offset = Math.max(0, state.offset - state.limit);
      fetchRecords();
    }
  });

  document.getElementById('btn-next').addEventListener('click', () => {
    if (state.offset + state.limit < state.totalCount) {
      state.offset += state.limit;
      fetchRecords();
    }
  });
}

// Settings modal trigger & actions
function setupSettingsModal() {
  const settingsBtn = document.getElementById('btn-settings');
  const modalOverlay = document.getElementById('settings-modal-overlay');
  const closeModalBtn = document.getElementById('btn-close-modal');
  const saveBtn = document.getElementById('btn-save-settings');

  settingsBtn.addEventListener('click', (e) => {
    e.preventDefault();
    // Load current values
    document.getElementById('api-limit').value = state.limit;
    document.getElementById('api-pappers-key').value = state.pappersApiKey || '';
    modalOverlay.classList.add('active');
  });

  const closeModal = () => {
    modalOverlay.classList.remove('active');
  };

  closeModalBtn.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  saveBtn.addEventListener('click', () => {
    const limit = parseInt(document.getElementById('api-limit').value, 10);
    const pappersKey = document.getElementById('api-pappers-key').value.trim();
    
    state.limit = limit;
    state.pappersApiKey = pappersKey;
    
    localStorage.setItem('rebond_pappers_key', pappersKey);
    
    closeModal();
    showNotification("Paramètres enregistrés.");
    
    // Refresh
    state.offset = 0;
    fetchRecords();
  });


}

// Build ODSQL query condition clauses
function buildWhereClause() {
  const clauses = [];

  // 1. Filter by Announcement Family
  if (state.family !== 'all_families') {
    clauses.push(`familleavis = "${state.family}"`);
  }

  // 2. Region / Department Filter
  if (state.regionCode) {
    clauses.push(`region_code = "${state.regionCode}"`);
  }

  if (state.departmentCode) {
    clauses.push(`numerodepartement = "${state.departmentCode}"`);
  }
  if (state.city) {
    clauses.push(`ville = ${JSON.stringify(state.city)}`);
  }

  // 3. Date Filters
  if (state.dateStart) {
    clauses.push(`dateparution >= "${state.dateStart}"`);
  }
  if (state.dateEnd) {
    clauses.push(`dateparution <= "${state.dateEnd}"`);
  }

  // 4. Search text (Smart multi-fields match)
  if (state.searchQuery) {
    const q = state.searchQuery.replace(/"/g, '\\"');
    clauses.push(`(commercant LIKE "*${q}*" OR registre LIKE "*${q}*" OR ville LIKE "*${q}*" OR cp LIKE "*${q}*")`);
  }

  // Match any selected procedure, combined with the other filters.
  const procedures = {
    liquidation: 'jugement LIKE "*ouverture*liquidation*"',
    redressement: 'jugement LIKE "*ouverture*redressement*"',
    sauvegarde: 'jugement LIKE "*ouverture*sauvegarde*"',
    autres: 'NOT (jugement LIKE "*ouverture*liquidation*" OR jugement LIKE "*ouverture*redressement*" OR jugement LIKE "*ouverture*sauvegarde*")'
  };
  if (state.activeProcedures.length) {
    clauses.push('(' + state.activeProcedures.map(value => procedures[value]).join(' OR ') + ')');
  } else if (state.family === 'collective' || state.family === 'all_families') {
    clauses.push('(jugement LIKE "*ouverture*" OR familleavis != "collective")');
  }

  return clauses.length > 0 ? clauses.join(' AND ') : '';
}

// Fraîcheur du BODACC : date de la parution la plus récente, toutes annonces confondues.
async function fetchFreshness() {
  const badge = document.getElementById('fresh-bodacc');
  const line = document.getElementById('search-freshness');
  try {
    const { data } = await fetchWithFallback({ order_by: 'dateparution desc', limit: 1, select: 'dateparution' });
    const latest = data.results?.[0]?.dateparution;
    if (!latest) throw new Error('Aucune parution');
    const ageDays = Math.floor((Date.now() - Date.parse(latest)) / 86400000);
    const label = formatDate(latest);
    // Le BODACC paraît du mardi au samedi : 4 jours sans parution restent normaux.
    const fresh = ageDays <= 4;
    if (badge) {
      badge.textContent = fresh ? `À jour · ${label}` : `Dernière parution : ${label}`;
      badge.classList.add(fresh ? 'is-fresh' : 'is-stale');
    }
    if (line) {
      line.textContent = `Dernière parution BODACC : ${label}` +
        (fresh ? ' · source à jour.' : ` · aucune parution depuis ${ageDays} jours, vérifier sur bodacc.fr.`);
    }
  } catch (err) {
    console.error('Fraîcheur BODACC indisponible:', err);
    if (badge) { badge.textContent = 'Indisponible'; badge.classList.add('is-error'); }
    if (line) line.textContent = 'Impossible de joindre le BODACC pour le moment : la recherche peut échouer.';
  }
}

// Main fetch function for announcements list
async function fetchRecords() {
  if (state.loading) return;
  state.loading = true;
  renderSkeleton();

  try {
    const where = buildWhereClause();
    const order = `${state.sortField} ${state.sortOrder}`;

    if (state.nafSelection.size > 0) {
      const scanned = await scanBodacc(where, order);
      await renderNafPage(scanned);
      return;
    }
    state.nafPending = 0;
    updateNafStatus(null);

    const params = {
      limit: state.limit,
      offset: state.offset,
      order_by: order
    };
    if (where) {
      params.where = where;
    }

    const { data, source } = await fetchWithFallback(params);

    state.records = data.results || [];
    state.totalCount = data.total_count || 0;

    // Show source badge on metadata tag if using local parquet file
    const infoTagText = document.querySelector('.info-tag span');
    if (source === 'local_parquet') {
      infoTagText.innerHTML = `<strong>Base de données locale active (Parquet)</strong> : Chargement instantané de 100% de vos données.`;
    } else {
      infoTagText.textContent = "Annonces légales officielles (BODACC, interrogé en direct). Une procédure collective est une piste à approcher, pas une offre de vente ni un local disponible.";
    }

    renderTable();
    updatePaginationControls();

  } catch (err) {
    console.error("Fetch records error:", err);
    renderErrorState();
  } finally {
    state.loading = false;
  }
}

// --- Filtre NAF ---
// Le BODACC ne connaît pas le code NAF : on examine les annonces de la recherche
// (identifiant et SIREN seulement), on garde celles dont le code est coché, puis
// on ne charge le détail que des annonces de la page affichée.
const MAX_SCAN = 2000;
let scan = null;
let nafRenderToken = 0;
let nafRefreshTimer = null;

async function scanBodacc(where, order) {
  const key = where + '|' + order;
  if (scan && scan.key === key) return scan;
  const base = { select: 'id,registre', order_by: order, limit: 100 };
  if (where) base.where = where;
  const first = await fetchWithFallback({ ...base, offset: 0 });
  const total = first.data.total_count || 0;
  const pages = [first.data.results || []];
  const offsets = [];
  for (let o = 100; o < Math.min(total, MAX_SCAN); o += 100) offsets.push(o);
  for (let i = 0; i < offsets.length; i += 4) {
    const chunk = await Promise.all(offsets.slice(i, i + 4).map(offset => fetchWithFallback({ ...base, offset })));
    chunk.forEach(c => pages.push(c.data.results || []));
  }
  const rows = pages.flat().map(r => ({ id: r.id, siren: sirenFromRegistre(r.registre) }));
  scan = { key, rows, total };
  return scan;
}

async function renderNafPage(scanned) {
  const token = ++nafRenderToken;
  const { kept, pending } = filterRows(scanned.rows, nafIndex, state.nafSelection, state.nafIncludeUnknown);
  state.totalCount = kept.length;
  if (state.offset >= kept.length) state.offset = Math.max(0, Math.floor((kept.length - 1) / state.limit) * state.limit);
  const ids = kept.slice(state.offset, state.offset + state.limit).map(r => r.id);
  let records = [];
  if (ids.length) {
    const { data } = await fetchWithFallback({ where: `id in (${ids.map(id => JSON.stringify(id)).join(', ')})`, limit: ids.length });
    const byId = new Map((data.results || []).map(r => [r.id, r]));
    records = ids.map(id => byId.get(id)).filter(Boolean);
  }
  if (token !== nafRenderToken) return;
  state.records = records;
  state.nafPending = pending.length;
  renderTable();
  updatePaginationControls();
  updateNafStatus(scanned, kept.length, pending.length);
  resolvePendingNaf(pending, scanned.key);
}

const queuedNaf = new Set();
function resolvePendingNaf(sirens, key) {
  for (const siren of sirens) {
    if (!siren || queuedNaf.has(siren)) continue;
    queuedNaf.add(siren);
    entreprises.lookup(siren)
      .then(e => rememberNaf(siren, e?.activite_principale ?? null))
      .catch(() => {})
      .finally(() => {
        queuedNaf.delete(siren);
        scheduleNafRefresh(key);
      });
  }
}

function scheduleNafRefresh(key) {
  clearTimeout(nafRefreshTimer);
  nafRefreshTimer = setTimeout(() => {
    if (scan && scan.key === key && !state.loading && state.nafSelection.size > 0) {
      renderNafPage(scan).catch(err => console.error('Mise à jour du filtre NAF :', err));
    }
  }, queuedNaf.size ? 3000 : 300);
}

function updateNafStatus(scanned, keptCount = 0, pendingCount = 0) {
  const status = document.getElementById('naf-status');
  const summary = document.getElementById('naf-summary');
  const n = state.nafSelection.size;
  if (summary) summary.textContent = n ? `${n} code${n > 1 ? 's' : ''} coché${n > 1 ? 's' : ''}` : 'toutes activités';
  if (!status) return;
  if (!scanned) {
    status.textContent = 'Filtre NAF désactivé : toutes les activités sont affichées.';
    return;
  }
  let text = `${keptCount.toLocaleString('fr-FR')} entreprise${keptCount > 1 ? 's' : ''} aux activités cochées, parmi ${scanned.rows.length.toLocaleString('fr-FR')} annonces examinées`;
  if (scanned.total > scanned.rows.length) {
    text += ` (les ${MAX_SCAN.toLocaleString('fr-FR')} plus récentes sur ${scanned.total.toLocaleString('fr-FR')} : réduisez les dates pour remonter plus loin)`;
  }
  text += '.';
  if (pendingCount) text += ` ${pendingCount} code${pendingCount > 1 ? 's' : ''} NAF en cours de vérification : la liste se complète.`;
  status.textContent = text;
}

function renderNafGroups() {
  const container = document.getElementById('naf-groups');
  if (!container) return;
  container.replaceChildren();
  for (const group of NAF_GROUPS) {
    const fieldset = document.createElement('fieldset');
    fieldset.className = 'naf-group';
    const legend = document.createElement('legend');
    const groupBox = document.createElement('input');
    groupBox.type = 'checkbox';
    groupBox.dataset.group = group.id;
    const codes = group.codes.map(([code]) => code);
    const checked = codes.filter(code => state.nafSelection.has(code)).length;
    groupBox.checked = checked === codes.length;
    groupBox.indeterminate = checked > 0 && checked < codes.length;
    const legendLabel = document.createElement('label');
    legendLabel.append(groupBox, ' ' + group.label);
    legend.append(legendLabel);
    fieldset.append(legend);
    for (const [code, label] of group.codes) {
      const item = document.createElement('label');
      item.className = 'naf-code';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.value = code;
      box.checked = state.nafSelection.has(code);
      const codeEl = document.createElement('code');
      codeEl.textContent = code;
      item.title = state.codesNaf[code] || label;
      item.append(box, codeEl, ' ' + label);
      fieldset.append(item);
    }
    container.append(fieldset);
  }
  const unknown = document.getElementById('naf-unknown');
  if (unknown) unknown.checked = state.nafIncludeUnknown;
  updateNafStatus(scan && state.nafSelection.size ? scan : null);
}

function setupNafFilter() {
  const container = document.getElementById('naf-groups');
  if (!container) return;
  let timer;
  const apply = () => {
    saveNafSelection();
    renderNafGroups();
    clearTimeout(timer);
    timer = setTimeout(() => { state.offset = 0; fetchRecords(); }, 300);
  };
  container.addEventListener('change', event => {
    const box = event.target;
    if (box.dataset.group) {
      const group = NAF_GROUPS.find(g => g.id === box.dataset.group);
      for (const [code] of group.codes) box.checked ? state.nafSelection.add(code) : state.nafSelection.delete(code);
    } else if (box.value) {
      box.checked ? state.nafSelection.add(box.value) : state.nafSelection.delete(box.value);
    }
    apply();
  });
  document.getElementById('naf-unknown').addEventListener('change', e => {
    state.nafIncludeUnknown = e.target.checked;
    apply();
  });
  document.querySelectorAll('[data-naf-preset]').forEach(btn => btn.addEventListener('click', () => {
    const preset = btn.dataset.nafPreset;
    state.nafSelection = preset === 'default' ? defaultSelection() : preset === 'all' ? new Set(ALL_CODES) : new Set();
    apply();
  }));
}

// Render data table rows
function renderTable() {
  const tbody = document.getElementById('table-body');
  tbody.innerHTML = '';

  // Update active filters counter
  document.getElementById('active-filters-count').textContent = state.totalCount.toLocaleString();
  document.getElementById('pagination-total').textContent = state.totalCount.toLocaleString();

  if (state.records.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" class="text-center" style="padding: 40px; text-align: center; color: var(--text-muted);">
          <div style="display: flex; flex-direction: column; align-items: center; gap: 8px;">
            <i data-lucide="inbox" style="width: 32px; height: 32px; color: var(--text-dimmed);"></i>
            <span>${state.nafPending ? 'Vérification des codes NAF en cours : les résultats apparaissent au fur et à mesure…' : 'Aucune annonce ne correspond à vos critères de recherche.'}</span>
          </div>
        </td>
      </tr>
    `;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  state.records.forEach(record => {
    const tr = document.createElement('tr');
    tr.addEventListener('click', () => openDetailDrawer(record));

    // Date formatting
    const dateFormatted = formatDate(record.dateparution);

    // Parse business details
    const parsedPersonnes = safeParseJSON(record.listepersonnes);
    const formeJuridique = parsedPersonnes?.personne?.formeJuridique || record.formeJuridique || 'Entreprise';
    const formAbbreviation = getLegalFormAbbreviation(formeJuridique);
    const name = record.commercant || parsedPersonnes?.personne?.denomination || 'Dénomination inconnue';
    
    // Siren formatting
    let siren = '---';
    if (record.registre && record.registre[0]) {
      siren = formatSiren(record.registre[0]);
    } else if (parsedPersonnes?.personne?.numeroImmatriculation?.numeroIdentification) {
      siren = formatSiren(parsedPersonnes.personne.numeroImmatriculation.numeroIdentification);
    }

    // Procedure tag & label
    const procTag = getProcedureTag(record);

    // City and Dept
    const departement = record.departement_nom_officiel ? `${record.numerodepartement} - ${record.departement_nom_officiel}` : `Dép. ${record.numerodepartement || '---'}`;

    // Extract Administrator Name
    const textToSearch = `${record.jugement || ''} ${record.modificationsgenerales || ''}`;
    const adminName = extractAdministrator(textToSearch);

    // Get Employee Count class or mock realistically
    const effectif = getEffectif(record, parsedPersonnes);

    tr.innerHTML = `
      <td>${dateFormatted}</td>
      <td>
        <div class="company-cell">
          <div class="company-name">
            <span class="dot-indicator dot-active"></span>
            <span>${name}</span>
          </div>
          <div class="company-details-row">
            ${record.ville || 'Ville inconnue'}
            <span class="mobile-only-detail" style="display: none; font-size: 11px; margin-top: 4px; color: var(--text-muted); font-weight: 500;">
              ${formAbbreviation} | Dép. ${record.numerodepartement} | Eff: ${effectif}
            </span>
            <span class="mobile-only-detail ape-placeholder" data-siren="${siren}" style="display: none; font-size: 11px; margin-top: 2px; color: var(--text-dimmed); font-weight: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 250px;">Chargement APE...</span>
          </div>
        </div>
      </td>
      <td class="col-forme"><span class="badge-form">${formAbbreviation}</span></td>
      <td class="col-ape"><span class="siren-number ape-placeholder" data-siren="${siren}" style="font-size: 12px; font-weight: 500; display: inline-block; max-width: 170px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">Chargement APE...</span></td>
      <td>${procTag}</td>
      <td class="col-dept">${departement}</td>
      <td class="col-effectif" style="font-weight: 500; text-align: center;">${effectif}</td>
      <td class="col-admin" style="font-size: 13px; color: var(--accent); font-weight: 500;">${adminName}</td>
      <td class="text-right">
        <button class="btn btn-secondary" style="padding: 6px; min-width: auto; border-radius: 6px;" title="Détails" onclick="event.stopPropagation(); window.openRecordDetail('${record.id}')">
          <i data-lucide="eye" style="width: 14px; height: 14px;"></i>
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  // Global helper for opening record from action button
  window.openRecordDetail = (id) => {
    const rec = state.records.find(r => r.id === id);
    if (rec) openDetailDrawer(rec);
  };

  resolveApePlaceholders();

  if (window.lucide) {
    window.lucide.createIcons();
  }
}

// Skeletons during async load
function renderSkeleton() {
  const tbody = document.getElementById('table-body');
  tbody.innerHTML = '';
  for (let i = 0; i < 5; i++) {
    tbody.innerHTML += `
      <tr class="skeleton-row" style="opacity: 0.5; pointer-events: none;">
        <td style="width: 130px;"><div style="height: 14px; background: rgba(0,0,0,0.06); border-radius: 4px; width: 80%;"></div></td>
        <td>
          <div style="height: 16px; background: rgba(0,0,0,0.06); border-radius: 4px; width: 60%; margin-bottom: 6px;"></div>
          <div style="height: 12px; background: rgba(0,0,0,0.04); border-radius: 4px; width: 40%;"></div>
        </td>
        <td><div style="height: 18px; background: rgba(0,0,0,0.04); border-radius: 4px; width: 40px;"></div></td>
        <td><div style="height: 14px; background: rgba(0,0,0,0.06); border-radius: 4px; width: 75px;"></div></td>
        <td><div style="height: 24px; background: rgba(0,0,0,0.04); border-radius: 20px; width: 110px;"></div></td>
        <td><div style="height: 14px; background: rgba(0,0,0,0.04); border-radius: 4px; width: 90px;"></div></td>
        <td><div style="height: 14px; background: rgba(0,0,0,0.04); border-radius: 4px; width: 30px;"></div></td>
        <td><div style="height: 14px; background: rgba(0,0,0,0.04); border-radius: 4px; width: 120px;"></div></td>
        <td class="text-right"><div style="height: 24px; background: rgba(0,0,0,0.06); border-radius: 6px; width: 24px; display: inline-block;"></div></td>
      </tr>
    `;
  }
}

// Error state rendering
function renderErrorState() {
  const tbody = document.getElementById('table-body');
  tbody.innerHTML = `
    <tr>
      <td colspan="9" style="padding: 40px; text-align: center; color: var(--color-liquidation);">
        <div style="display: flex; flex-direction: column; align-items: center; gap: 8px;">
          <i data-lucide="cloud-off" style="width: 32px; height: 32px;"></i>
          <span>Une erreur est survenue lors de la connexion à l'API du BODACC.</span>
          <button class="btn btn-secondary" style="margin-top: 10px;" onclick="window.location.reload()">Recharger la page</button>
        </div>
      </td>
    </tr>
  `;
  if (window.lucide) window.lucide.createIcons();
}

// Open and detail builder for side panel
function openDetailDrawer(record) {
  state.selectedRecord = record;

  const drawer = document.getElementById('detail-drawer');
  const overlay = document.getElementById('detail-drawer-overlay');
  
  // Basic attributes
  const parsedPersonnes = safeParseJSON(record.listepersonnes);
  const name = record.commercant || parsedPersonnes?.personne?.denomination || 'Dénomination inconnue';
  const typeAvis = record.typeavis_lib || record.typeavis || 'Avis';

  document.getElementById('drawer-company-name').textContent = name;
  document.getElementById('drawer-pretitle').textContent = `${typeAvis} — ${formatDate(record.dateparution)}`;

  // Set External Link URL
  const extBtn = document.getElementById('btn-external-link');
  if (record.url_complete) {
    extBtn.href = record.url_complete;
    extBtn.style.display = 'inline-flex';
  } else {
    extBtn.style.display = 'none';
  }

  // Build drawer widgets
  const contentArea = document.getElementById('drawer-content');
  contentArea.innerHTML = '';

  // 1. Synthèse de l'annonce
  const synthesisSection = document.createElement('div');
  synthesisSection.className = 'drawer-section';
  synthesisSection.innerHTML = `
    <div class="drawer-section-title">Synthèse administrative</div>
    <div class="detail-row"><span class="detail-label">RCS / Tribunal</span><span class="detail-value">${record.tribunal || 'Non indiqué'}</span></div>
    <div class="detail-row"><span class="detail-label">SIREN</span><span class="detail-value siren-number">${record.registre ? formatSiren(record.registre[0]) : 'Non identifié'}</span></div>
    <div class="detail-row"><span class="detail-label">Forme Juridique</span><span class="detail-value">${parsedPersonnes?.personne?.formeJuridique || record.formeJuridique || 'Non renseigné'}</span></div>
    <div class="detail-row"><span class="detail-label">Code Postal / Ville</span><span class="detail-value">${record.cp || ''} ${record.ville || 'Non indiqué'}</span></div>
    <div class="detail-row"><span class="detail-label">Adresse du Siège</span><span class="detail-value">${formatAdresse(parsedPersonnes?.personne?.adresseSiegeSocial)}</span></div>
    <div class="detail-row"><span class="detail-label">Effectif estimé</span><span class="detail-value">${getEffectif(record, parsedPersonnes)}</span></div>
  `;
  contentArea.appendChild(synthesisSection);

  // 2. Jugement / Acte
  const decisionSection = document.createElement('div');
  decisionSection.className = 'drawer-section';
  let decisionContent = '';

  if (record.jugement) {
    const parsedJugement = safeParseJSON(record.jugement);
    const textJugement = typeof parsedJugement === 'object' ? (parsedJugement?.nature || parsedJugement?.complementJugement || record.jugement) : record.jugement;
    decisionContent = `
      <div class="drawer-section-title">Informations du Jugement</div>
      <div class="detail-value-block">${textJugement}</div>
    `;
  } else if (record.acte) {
    const parsedActe = safeParseJSON(record.acte);
    decisionContent = `
      <div class="drawer-section-title">Informations sur l'Acte</div>
      <div class="detail-value-block">${parsedActe?.descriptif || record.acte}</div>
    `;
  } else if (record.depot) {
    const parsedDepot = safeParseJSON(record.depot);
    decisionContent = `
      <div class="drawer-section-title">Détails du dépôt</div>
      <div class="detail-row"><span class="detail-label">Type de dépôt</span><span class="detail-value">${parsedDepot?.typeDepot || 'Comptes annuels'}</span></div>
      <div class="detail-row"><span class="detail-label">Date Clôture</span><span class="detail-value">${parsedDepot?.dateCloture || 'N/C'}</span></div>
      <div class="detail-value-block" style="margin-top: 8px;">${parsedDepot?.descriptif || ''}</div>
    `;
  } else {
    decisionContent = `
      <div class="drawer-section-title">Détail Parution</div>
      <div class="detail-value-block">${record.modificationsgenerales || 'Pas de descriptif structuré pour cette parution.'}</div>
    `;
  }
  decisionSection.innerHTML = decisionContent;
  contentArea.appendChild(decisionSection);

  // 3. Acteurs nommés (Mandataires, Liquidateurs, Administrateurs)
  if (record.jugement || record.modificationsgenerales) {
    const actorsSection = document.createElement('div');
    actorsSection.className = 'drawer-section';
    const textToSearch = `${record.jugement || ''} ${record.modificationsgenerales || ''}`;
    const adminJudiciaire = extractAdministrator(textToSearch);

    actorsSection.innerHTML = `
      <div class="drawer-section-title">Mandataires & Intervenants</div>
      <div class="detail-row"><span class="detail-label">Administrateur/Liquidateur</span><span class="detail-value" style="font-weight:600; color:var(--accent);">${adminJudiciaire}</span></div>
      <div class="detail-row"><span class="detail-label">Tribunal compétent</span><span class="detail-value">${record.tribunal || 'N/C'}</span></div>
    `;
    contentArea.appendChild(actorsSection);
  }

  // 4. Enriched Data Section (INSEE / RNE / Pappers / Predictive Financials)
  const enrichedSection = document.createElement('div');
  enrichedSection.className = 'drawer-section';
  enrichedSection.id = 'drawer-enriched-section';
  enrichedSection.innerHTML = `
    <div class="drawer-section-title" style="display: flex; align-items: center; gap: 6px;">
      <span>Fiche d'identité & Financier (RNE / INSEE)</span>
      <div class="spinner-small" style="width: 12px; height: 12px; border: 2px solid var(--border-color); border-top-color: var(--primary); border-radius: 50%; animation: spin 0.8s linear infinite;"></div>
    </div>
    <div style="font-size: 12px; color: var(--text-muted); padding: 8px 0;">Connexion aux registres nationaux et calcul des ratios en cours...</div>
  `;
  contentArea.appendChild(enrichedSection);


  // Show drawer
  drawer.classList.add('active');
  overlay.classList.add('active');

  if (window.lucide) window.lucide.createIcons();

  // Trigger async loading of enriched data
  const sirenRaw = record.registre ? record.registre[0] : (parsedPersonnes?.personne?.numeroImmatriculation?.numeroIdentification || '');
  const siren = sirenRaw.replace(/\s/g, '');
  if (siren && siren.length === 9) {
    loadEnrichedData(siren, enrichedSection, record);
  } else {
    enrichedSection.innerHTML = `
      <div class="drawer-section-title">Données RNE / INSEE non disponibles</div>
      <div style="font-size: 12px; color: var(--text-muted); padding: 4px 0;">Le numéro SIREN n'a pas pu être extrait pour cette annonce.</div>
    `;
  }
}

// Async loader of enriched data (Government API Search + Pappers fallback)
async function loadEnrichedData(siren, containerEl, record) {
  try {
    // 1. Fetch identity, officers and financials from free gouv search API
    // Priorité : la fiche ouverte passe devant les libellés APE en attente.
    let gouvData = null;
    try {
      gouvData = await entreprises.lookup(siren, { priority: true });
    } catch (e) {
      console.warn(`Données INSEE indisponibles pour le SIREN ${siren}:`, e.message);
    }

    // 2. Load financial reports from Pappers if API key is configured
    let financials = null;
    let usingRealPappers = false;
    let usingRealInpi = false;

    // Use gouvData finances if available
    if (gouvData && gouvData.finances) {
      const years = Object.keys(gouvData.finances).sort((a, b) => b - a);
      if (years.length > 0) {
        financials = {
          annee_1: { ca: gouvData.finances[years[0]]?.ca || 0, resultat_net: gouvData.finances[years[0]]?.resultat_net || 0, annee: parseInt(years[0]) },
          annee_2: { ca: gouvData.finances[years[1]]?.ca || 0, resultat_net: gouvData.finances[years[1]]?.resultat_net || 0, annee: parseInt(years[1]) || (parseInt(years[0])-1) },
          annee_3: { ca: gouvData.finances[years[2]]?.ca || 0, resultat_net: gouvData.finances[years[2]]?.resultat_net || 0, annee: parseInt(years[2]) || (parseInt(years[0])-2) }
        };
        usingRealInpi = true;
      }
    }

    if (!financials && state.pappersApiKey) {
      try {
        const pappersRes = await fetch(`https://api.pappers.fr/v2/entreprise?siren=${siren}&api_token=${state.pappersApiKey}`);
        if (pappersRes.ok) {
          const pData = await pappersRes.json();
          if (pData.entreprises_les_plus_recentes && pData.entreprises_les_plus_recentes[0]?.dernier_bilan_complet) {
            const pBilan = pData.entreprises_les_plus_recentes[0].dernier_bilan_complet;
            financials = {
              annee_1: { ca: pBilan.annee_1?.ca || 0, resultat_net: pBilan.annee_1?.resultat_net || 0, annee: 2024 },
              annee_2: { ca: pBilan.annee_2?.ca || 0, resultat_net: pBilan.annee_2?.resultat_net || 0, annee: 2023 },
              annee_3: { ca: pBilan.annee_3?.ca || 0, resultat_net: pBilan.annee_3?.resultat_net || 0, annee: 2022 }
            };
            usingRealPappers = true;
          }
        }
      } catch (e) {
        console.warn("Pappers API call failed:", e);
      }
    }

    // 3. Render the officers list HTML
    let officersHtml = '<div style="font-size:12px; color:var(--text-muted);">Aucun dirigeant listé</div>';
    if (gouvData && gouvData.dirigeants && gouvData.dirigeants.length > 0) {
      officersHtml = gouvData.dirigeants.slice(0, 3).map(dir => `
        <div style="display:flex; justify-content:space-between; font-size:12px; padding:4px 0; border-bottom:1px solid rgba(0,0,0,0.03);">
          <span style="font-weight:600; color:var(--text-main);">${dir.prenoms || ''} ${dir.nom || ''}</span>
          <span style="color:var(--accent); font-size:11px;">${dir.qualite || 'Mandataire'}</span>
        </div>
      `).join('');
    }

    const creationDate = gouvData ? formatDate(gouvData.date_creation) : 'Non disponible';
    const apeCodeOnly = gouvData ? gouvData.activite_principale : 'Non disponible';
    const apeLabel = gouvData ? gouvData.libelle_activite_principale || 'Libellé non spécifié' : '';

    // Start building HTML
    let htmlContent = `
      <div class="drawer-section-title">Fiche d'identité & Dirigeants (INSEE / RNE)</div>
      <div class="detail-row"><span class="detail-label">Date Création</span><span class="detail-value">${creationDate}</span></div>
      <div class="detail-row">
        <span class="detail-label">Activité (APE)</span>
        <span class="detail-value" style="font-size:12px; text-align:right; cursor:help; border-bottom:1px dashed var(--text-dimmed); font-weight:600;" title="${apeLabel}">
          ${apeCodeOnly}
        </span>
      </div>
      
      <div style="margin-top: 10px; font-weight: 600; font-size: 12px; color: var(--text-muted); margin-bottom: 6px;">Principaux Dirigeants réels</div>
      <div style="background: var(--bg-body); padding: 8px 12px; border-radius: 6px; margin-bottom: 16px;">
        ${officersHtml}
      </div>
    `;

    // Add financial section
    if ((usingRealPappers || usingRealInpi) && financials) {
      const sourceLabel = usingRealInpi ? 'Open Data Gouvernement (Gratuit)' : 'Via Pappers';
      
      htmlContent += `
        <div class="drawer-section-title" style="display:flex; justify-content:space-between; align-items:center;">
          <span>Données Financières Réelles</span>
          <span style="font-size:10px; background:var(--primary-glow); color:var(--primary); padding:2px 6px; border-radius:4px;">${sourceLabel}</span>
        </div>

        <table style="width:100%; border-collapse:collapse; font-size:12px; text-align:left; margin-top:8px;">
          <thead>
            <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-muted); font-weight:600;">
              <th style="padding:6px 0;">Indicateur (k€)</th>
              <th style="text-align:right; padding:6px 0;">${financials.annee_3?.annee || 'N-2'}</th>
              <th style="text-align:right; padding:6px 0;">${financials.annee_2?.annee || 'N-1'}</th>
              <th style="text-align:right; padding:6px 0;">${financials.annee_1?.annee || 'N'}</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom: 1px solid rgba(0,0,0,0.03);">
              <td style="padding:6px 0; font-weight:500;">Chiffre d'Affaires (CA)</td>
              <td style="text-align:right; padding:6px 0;">${(financials.annee_3?.ca / 1000 || 0).toFixed(0)}</td>
              <td style="text-align:right; padding:6px 0;">${(financials.annee_2?.ca / 1000 || 0).toFixed(0)}</td>
              <td style="text-align:right; padding:6px 0; font-weight:600;">${(financials.annee_1?.ca / 1000 || 0).toFixed(0)}</td>
            </tr>
            <tr style="border-bottom: 1px solid rgba(0,0,0,0.03);">
              <td style="padding:6px 0; font-weight:500;">Résultat Net</td>
              <td style="text-align:right; padding:6px 0;">${(financials.annee_3?.resultat_net / 1000 || 0).toFixed(0)}</td>
              <td style="text-align:right; padding:6px 0;">${(financials.annee_2?.resultat_net / 1000 || 0).toFixed(0)}</td>
              <td style="text-align:right; padding:6px 0; font-weight:600;">${(financials.annee_1?.resultat_net / 1000 || 0).toFixed(0)}</td>
            </tr>
          </tbody>
        </table>
      `;
    } else {
      htmlContent += `
        <div class="drawer-section-title" style="margin-top:15px;">Données Financières</div>
        <div style="background: var(--bg-body); border: 1px dashed var(--border-color); padding: 12px; border-radius: 6px; text-align: center;">
          <i data-lucide="eye-off" style="width: 20px; height: 20px; color: var(--text-dimmed); margin-bottom: 6px; display:inline-block;"></i>
          <div style="font-size: 12px; font-weight:600; color: var(--text-main); margin-bottom: 4px;">Comptes Confidentiels ou Non Déposés</div>
          <div style="font-size: 11px; color: var(--text-muted); line-height: 1.4;">
            L'entreprise a opté pour la confidentialité de ses comptes, ou les données ne sont pas encore disponibles publiquement.
          </div>
        </div>
      `;
    }

    containerEl.innerHTML = htmlContent;
    if (window.lucide) window.lucide.createIcons();
    
  } catch (err) {
    console.error("Error loading enriched data:", err);
    containerEl.innerHTML = `
      <div class="drawer-section-title">Erreur d'enrichissement</div>
      <div style="font-size:12px; color:var(--color-liquidation);">Impossible de contacter l'API d'enrichissement.</div>
    `;
  }
}

// Update state & elements of the pagination
function updatePaginationControls() {
  const prevBtn = document.getElementById('btn-prev');
  const nextBtn = document.getElementById('btn-next');
  const rangeLabel = document.getElementById('pagination-range');
  const totalLabel = document.getElementById('pagination-total');

  const currentStart = state.totalCount === 0 ? 0 : state.offset + 1;
  const currentEnd = Math.min(state.offset + state.limit, state.totalCount);

  rangeLabel.textContent = `${currentStart}-${currentEnd}`;
  totalLabel.textContent = state.totalCount.toLocaleString();

  prevBtn.disabled = state.offset === 0;
  nextBtn.disabled = currentEnd >= state.totalCount;

  // Draw page numbers
  const pagesContainer = document.getElementById('pagination-pages');
  pagesContainer.innerHTML = '';

  const totalPages = Math.ceil(state.totalCount / state.limit);
  const currentPage = Math.floor(state.offset / state.limit) + 1;

  const startPage = Math.max(1, currentPage - 1);
  const endPage = Math.min(totalPages, startPage + 2);

  for (let i = startPage; i <= endPage; i++) {
    const pageBtn = document.createElement('div');
    pageBtn.className = `page-num ${i === currentPage ? 'active' : ''}`;
    pageBtn.textContent = i;
    pageBtn.addEventListener('click', () => {
      state.offset = (i - 1) * state.limit;
      fetchRecords();
    });
    pagesContainer.appendChild(pageBtn);
  }
}

// Helper methods & formatting
function formatDate(dateStr) {
  if (!dateStr) return '---';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

function formatSiren(sirenStr) {
  if (!sirenStr) return '---';
  const clean = sirenStr.replace(/\s/g, '');
  if (clean.length === 9) {
    return `${clean.substring(0, 3)} ${clean.substring(3, 6)} ${clean.substring(6, 9)}`;
  }
  return sirenStr;
}

function getLegalFormAbbreviation(formName) {
  if (!formName) return 'ENT';
  const name = formName.toUpperCase();
  if (name.includes('ACTIONS SIMPLIFIÉE') || name.includes('SAS')) return 'SAS';
  if (name.includes('RESPONSABILITÉ LIMITÉE') || name.includes('SARL')) return 'SARL';
  if (name.includes('SOCIÉTÉ ANONYME') || name.includes(' SA ')) return 'SA';
  if (name.includes('CIVILE IMMOBILIÈRE') || name.includes('SCI')) return 'SCI';
  if (name.includes('NOM COLLECTIF') || name.includes('SNC')) return 'SNC';
  if (name.includes('ASSOCIATION')) return 'ASSO';
  return formName.substring(0, 4).toUpperCase();
}

function getProcedureTag(record) {
  const judgmentText = `${record.jugement || ''} ${record.modificationsgenerales || ''}`.toLowerCase();
  
  if (record.familleavis === 'dpc') {
    return `<span class="procedure-badge proc-autres">Dépôt de comptes</span>`;
  }

  if (judgmentText.includes('liquidation')) {
    return `<span class="procedure-badge proc-liquidation">Liquidation Judiciaire</span>`;
  }
  if (judgmentText.includes('redressement')) {
    return `<span class="procedure-badge proc-redressement">Redressement Judiciaire</span>`;
  }
  if (judgmentText.includes('sauvegarde')) {
    return `<span class="procedure-badge proc-sauvegarde">Sauvegarde Judiciaire</span>`;
  }

  // Default fallback or family name
  const famLib = record.familleavis_lib || record.familleavis || 'Autre';
  return `<span class="procedure-badge proc-autres">${famLib}</span>`;
}

// Smart address formatting from JSON
function formatAdresse(addrObj) {
  if (!addrObj) return 'Non renseignée';
  const parts = [];
  if (addrObj.numeroVoie) parts.push(addrObj.numeroVoie);
  if (addrObj.typeVoie) parts.push(addrObj.typeVoie);
  if (addrObj.nomVoie) parts.push(addrObj.nomVoie);
  if (addrObj.complGeographique) parts.push(addrObj.complGeographique);
  if (addrObj.codePostal) parts.push(addrObj.codePostal);
  if (addrObj.ville) parts.push(addrObj.ville);
  return parts.join(' ');
}

// Regex to extract judicial administrator name safely
function extractAdministrator(text) {
  if (!text) return '—';
  
  // Clean double spaces
  const cleanText = text.replace(/\s+/g, ' ');
  
  // 1. Detect professional entities first (Selarl, Selas, SCP, Maître, etc.) with word boundaries \b
  // The name must start with a capital letter: [A-ZÀ-ÿ]
  const entityRegex = /\b(selas|selarl|scp|selafa|selaf|aarpi|maître|me|m[eè]s)\b\s+([A-ZÀ-ÿ][A-ZÀ-ÿa-z0-9-]{1,}(?:\s+(?:[A-ZÀ-ÿ][A-ZÀ-ÿa-z0-9-]{1,}|et|de|du|d'))*)/i;
  
  // 2. Fallback to designation matching
  const designationRegex = /\b(liquidateur\s+judiciaire|liquidateur|mandataire\s+judiciaire|administrateur\s+judiciaire|représentant\s+des\s+créanciers)\b\s+([A-ZÀ-ÿ][A-ZÀ-ÿa-z0-9-]{2,}(?:\s+(?:[A-ZÀ-ÿ][A-ZÀ-ÿa-z0-9-]{1,}|et|de|du|d'))*)/i;

  let match = cleanText.match(entityRegex);
  if (match && match[2]) {
    let name = match[2].trim();
    
    // Clean up connectors, cities, or trailing notes
    name = name.replace(/\s+(?:en|la|personne|représenté|par|associé|mandataire|judiciaire|et|de|à|pour|dans|le|les|un|une)\b.*/i, '');
    name = name.replace(/[-,\s]+$/, '');
    
    // Reconstruct with the matched structure prefix
    const matchedTitle = match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase();
    const lowerName = name.toLowerCase();
    
    // Blacklist to avoid standard legal sentences false matches
    const blacklist = ['la présente', 'pour le', 'conformément', 'en toutes', 'ses dispositions', 'le jugement', 'rendu', 'cour', 'appel', 'cessation', 'paiements', 'société', 'entreprise', 'déclarations', 'créances'];
    
    if (name.length > 2 && !blacklist.some(word => lowerName.includes(word))) {
      return `${matchedTitle} ${name}`;
    }
  }
  
  match = cleanText.match(designationRegex);
  if (match && match[2]) {
    let name = match[2].trim();
    
    // If it started with "judiciaire", remove it
    if (name.toLowerCase().startsWith('judiciaire ')) {
      name = name.substring(11).trim();
    }
    
    name = name.replace(/\s+(?:en|la|personne|représenté|par|associé|mandataire|judiciaire|et|de|à|pour|dans|le|les|un|une)\b.*/i, '');
    name = name.replace(/[-,\s]+$/, '');
    
    const lowerName = name.toLowerCase();
    const blacklist = ['la présente', 'pour le', 'conformément', 'en toutes', 'ses dispositions', 'le jugement', 'rendu', 'cour', 'appel', 'cessation', 'paiements', 'société', 'entreprise', 'greffe', 'tribunal', 'déclarations', 'créances'];
    
    if (name.length > 2 && !blacklist.some(word => lowerName.includes(word))) {
      return name;
    }
  }
  
  return '—';
}

// Parse or Mock employee count realistically matching Lazarus
function getEffectif(record) {
  return record.effectif ?? 'Non renseigné';
}

function safeParseJSON(str) {
  if (!str) return null;
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}

// Notify element creator
function showNotification(message) {
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.bottom = '24px';
  container.style.right = '24px';
  container.style.backgroundColor = 'var(--bg-card)';
  container.style.border = '1px solid var(--primary)';
  container.style.color = 'var(--text-main)';
  container.style.padding = '12px 24px';
  container.style.borderRadius = '8px';
  container.style.zIndex = '9999';
  container.style.boxShadow = '0 10px 30px rgba(0,0,0,0.1)';
  container.style.fontSize = '14px';
  container.style.fontFamily = 'var(--font-main)';
  container.style.display = 'flex';
  container.style.alignItems = 'center';
  container.style.gap = '8px';
  container.innerHTML = `<i data-lucide="check-circle-2" style="width:16px; height:16px; color:var(--primary);"></i> <span>${message}</span>`;
  
  document.body.appendChild(container);
  
  if (window.lucide) window.lucide.createIcons();

  setTimeout(() => {
    container.style.opacity = '0';
    container.style.transition = 'opacity 0.5s ease';
    setTimeout(() => container.remove(), 500);
  }, 3000);
}



