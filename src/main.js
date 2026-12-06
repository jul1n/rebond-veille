// Import Styles
import './style.css';
import './opportunities.js';
import { entreprises } from './entreprises.js';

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
  limit: 100,                // Set default page limit to 100
  offset: 0,
  sortField: 'dateparution',
  sortOrder: 'desc',
  records: [],
  totalCount: 0,
  loading: false,
  watchlist: JSON.parse(localStorage.getItem('rebond_watchlist') || '[]'),
  currentNav: 'radar',       // 'radar', 'map', 'watchlist', 'crm'
  theme: localStorage.getItem('rebond_theme') || 'light', // default to light mode
  selectedRecord: null,
  pappersApiKey: localStorage.getItem('rebond_pappers_key') || '',
  codesNaf: {},
  sirenApeCache: loadSirenApeCache()
};

// Avant la file d'attente, une réponse 429 de l'API était enregistrée comme « Non spécifié ».
// On purge une fois ces entrées pour que les SIREN concernés soient de nouveau interrogés.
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
let mapInstance = null;
let mapMarkersGroup = null;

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
  setupSourcesDialog();
  setupKpiClickHandlers();

  // Load initial settings
  document.getElementById('api-limit').value = state.limit;
  updateWatchlistBadge();

  // Load stats & data
  loadCodesNaf().then(() => {
    fetchKpiStats();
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

// Setup sidebar navigation clicks
function setupNavigation() {
  const navItems = document.querySelectorAll('.sidebar-nav .nav-item');
  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      
      const navTarget = item.getAttribute('data-nav');
      if (!navTarget) return;

      navItems.forEach(nav => nav.classList.remove('active'));
      item.classList.add('active');
      
      state.currentNav = navTarget;
      
      // Select main panels
      const controlPanel = document.querySelector('.control-panel');
      const tableWorkspace = document.getElementById('table-workspace');
      const mapWorkspace = document.getElementById('map-workspace');
      const paginationFooter = document.querySelector('.pagination-footer');
      const dashboardHeader = document.querySelector('.dashboard-header');
      const tableTitle = document.querySelector('.header-welcome h1');
      const tableDesc = document.querySelector('.header-welcome p');

      // Hide all by default
      controlPanel.style.display = 'none';
      tableWorkspace.style.display = 'none';
      mapWorkspace.style.display = 'none';
      paginationFooter.style.display = 'none';
      dashboardHeader.style.display = 'flex'; // show kpis on other tabs

      if (state.currentNav === 'radar') {
        controlPanel.style.display = 'flex';
        tableWorkspace.style.display = 'block';
        paginationFooter.style.display = 'flex';
        tableTitle.textContent = 'Pour Alexandre';
        tableDesc.textContent = 'Veille des commerces — Neuilly-sur-Seine par défaut';
        fetchRecords();
      } else if (state.currentNav === 'map') {
        controlPanel.style.display = 'flex'; // Show same filters as radar on the map view!
        dashboardHeader.style.display = 'none'; // Hide big header to maximize map size
        mapWorkspace.style.display = 'flex';
        initMap();
        setTimeout(() => {
          if (mapInstance) mapInstance.invalidateSize();
        }, 100);
        renderMapMarkers();
      } else if (state.currentNav === 'watchlist') {
        tableWorkspace.style.display = 'block';
        tableTitle.textContent = 'Votre Watchlist';
        tableDesc.textContent = 'Suivez et surveillez vos entreprises cibles mises de côté';
        renderWatchlist();
      } else if (state.currentNav === 'crm') {
        tableWorkspace.style.display = 'block';
        tableTitle.textContent = 'CRM Rebond';
        tableDesc.textContent = 'Gérez vos opportunités, vos relances et le rachat d\'actifs';
        renderCrmMock();
      }
    });
  });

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
    document.getElementById('department-select').value = '';
    document.getElementById('city-input').value = '';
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
    state.departmentCode = '';
    state.city = '';
    state.offset = 0;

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

// KPI Tiles Click Handlers
function setupKpiClickHandlers() {
  const tabBtns = document.querySelectorAll('.tab-btn');
  
  const triggerTabFilter = (filterName) => {
    // Switch navigation to radar if we are on Map/Watchlist
    if (state.currentNav !== 'radar') {
      const radarNavItem = document.querySelector('.sidebar-nav [data-nav="radar"]');
      if (radarNavItem) radarNavItem.click();
    }

    tabBtns.forEach(btn => {
      if (btn.getAttribute('data-filter') === filterName) {
        btn.click();
      }
    });
  };

  document.getElementById('kpi-card-total').addEventListener('click', () => {
    triggerTabFilter('all');
  });

  document.getElementById('kpi-card-liquidations').addEventListener('click', () => {
    triggerTabFilter('liquidation');
  });

  document.getElementById('kpi-card-others').addEventListener('click', () => {
    triggerTabFilter('autres');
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

  // Watchlist toggle from drawer
  document.getElementById('btn-watchlist-toggle').addEventListener('click', () => {
    if (!state.selectedRecord) return;
    
    const index = state.watchlist.findIndex(r => r.id === state.selectedRecord.id);
    if (index === -1) {
      state.watchlist.push(state.selectedRecord);
      showNotification("Ajouté à la watchlist !");
    } else {
      state.watchlist.splice(index, 1);
      showNotification("Retiré de la watchlist !");
    }
    
    localStorage.setItem('rebond_watchlist', JSON.stringify(state.watchlist));
    updateWatchlistBadge();
    updateDrawerWatchlistButtonState();

    if (state.currentNav === 'watchlist') {
      renderWatchlist();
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
    fetchKpiStats();
    if (state.currentNav === 'radar') {
      state.offset = 0;
      fetchRecords();
    }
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

// Fetch KPI statistics from API
async function fetchKpiStats() {
  try {
    const today = new Date();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(today.getDate() - 30);
    const dateStr = thirtyDaysAgo.toISOString().split('T')[0];

    // Query for total active targets (Collective procedures in last 30 days - ONLY OPENINGS)
    const totalResult = await fetchWithFallback({
      where: `familleavis="collective" AND dateparution >= "${dateStr}" AND jugement LIKE "*ouverture*"`,
      limit: 0
    });
    document.getElementById('kpi-total').textContent = totalResult.data.total_count ? totalResult.data.total_count.toLocaleString() : '0';

    // Last update (Newest record)
    const newestResult = await fetchWithFallback({
      where: `familleavis="collective" AND jugement LIKE "*ouverture*"`,
      order_by: 'dateparution desc',
      limit: 1
    });
    if (newestResult.data.results && newestResult.data.results[0]) {
      const parsedDate = formatDate(newestResult.data.results[0].dateparution);
      document.getElementById('kpi-last-update').textContent = parsedDate;
    }

    // Liquidations
    const liqResult = await fetchWithFallback({
      where: `familleavis="collective" AND dateparution >= "${dateStr}" AND jugement LIKE "*ouverture*liquidation*"`,
      limit: 0
    });
    document.getElementById('kpi-liquidations').textContent = liqResult.data.total_count ? liqResult.data.total_count.toLocaleString() : '0';
    document.getElementById('kpi-liq-sub').textContent = "Sur les 30 derniers jours";

    // Others (Redressements + Sauvegardes)
    const othersResult = await fetchWithFallback({
      where: `familleavis="collective" AND dateparution >= "${dateStr}" AND (jugement LIKE "*ouverture*redressement*" OR jugement LIKE "*ouverture*sauvegarde*")`,
      limit: 0
    });
    document.getElementById('kpi-others').textContent = othersResult.data.total_count ? othersResult.data.total_count.toLocaleString() : '0';
    document.getElementById('kpi-others-sub').textContent = "Redressements & Sauvegardes";

  } catch (err) {
    console.error("Error fetching KPI stats:", err);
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
      infoTagText.textContent = "Accès complet et illimité. Les données proviennent directement de l'API bodacc.fr.";
    }

    renderTable();
    updatePaginationControls();
    if (state.currentNav === 'map') {
      renderMapMarkers();
    }

  } catch (err) {
    console.error("Fetch records error:", err);
    renderErrorState();
  } finally {
    state.loading = false;
  }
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
            <span>Aucune annonce ne correspond à vos critères de recherche.</span>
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
    const rec = state.records.find(r => r.id === id) || state.watchlist.find(r => r.id === id);
    if (rec) openDetailDrawer(rec);
  };

  resolveApePlaceholders();

  if (window.lucide) {
    window.lucide.createIcons();
  }
}

// Render local watchlist items
function renderWatchlist() {
  document.getElementById('active-filters-count').textContent = state.watchlist.length.toString();
  const tbody = document.getElementById('table-body');
  tbody.innerHTML = '';

  if (state.watchlist.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" class="text-center" style="padding: 40px; text-align: center; color: var(--text-muted);">
          <div style="display: flex; flex-direction: column; align-items: center; gap: 8px;">
            <i data-lucide="bookmark" style="width: 32px; height: 32px; color: var(--text-dimmed);"></i>
            <span>Votre watchlist est vide. Cliquez sur un dossier pour le mettre de côté.</span>
          </div>
        </td>
      </tr>
    `;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  state.watchlist.forEach(record => {
    const tr = document.createElement('tr');
    tr.addEventListener('click', () => openDetailDrawer(record));

    const dateFormatted = formatDate(record.dateparution);
    const parsedPersonnes = safeParseJSON(record.listepersonnes);
    const name = record.commercant || parsedPersonnes?.personne?.denomination || 'Dénomination inconnue';
    const formAbbreviation = getLegalFormAbbreviation(parsedPersonnes?.personne?.formeJuridique || record.formeJuridique);
    
    let siren = '---';
    if (record.registre && record.registre[0]) {
      siren = formatSiren(record.registre[0]);
    }

    const procTag = getProcedureTag(record);
    const departement = record.departement_nom_officiel ? `${record.numerodepartement} - ${record.departement_nom_officiel}` : `Dép. ${record.numerodepartement}`;
    
    const textToSearch = `${record.jugement || ''} ${record.modificationsgenerales || ''}`;
    const adminName = extractAdministrator(textToSearch);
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
            ${record.ville || '---'}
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

  resolveApePlaceholders();

  if (window.lucide) window.lucide.createIcons();
}

// Render CRM feature
function renderCrmMock() {
  document.getElementById('active-filters-count').textContent = state.watchlist.length.toString();
  const tbody = document.getElementById('table-body');
  
  if (state.watchlist.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" style="padding: 60px 20px; text-align: center;">
          <div style="max-width: 450px; margin: 0 auto; display: flex; flex-direction: column; align-items: center; gap: 16px;">
            <i data-lucide="users" style="width: 32px; height: 32px; color: var(--text-dimmed);"></i>
            <h2 style="font-family: var(--font-title); font-size: 18px; color: var(--text-main);">Aucun prospect qualifié</h2>
            <p style="font-size: 13px; color: var(--text-muted); line-height: 1.5;">
              Ajoutez d'abord des entreprises à votre Watchlist depuis le panneau de détails pour pouvoir les qualifier dans votre CRM.
            </p>
          </div>
        </td>
      </tr>
    `;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  tbody.innerHTML = '';
  state.watchlist.forEach(record => {
    const tr = document.createElement('tr');
    tr.addEventListener('click', () => openDetailDrawer(record));

    const parsedPersonnes = safeParseJSON(record.listepersonnes);
    const name = record.commercant || parsedPersonnes?.personne?.denomination || 'Dénomination';
    const siren = record.registre ? formatSiren(record.registre[0]) : '---';
    const city = record.ville || 'Non renseignée';
    const procTag = getProcedureTag(record);
    const effectif = getEffectif(record, parsedPersonnes);

    tr.innerHTML = `
      <td><span class="badge-form" style="background-color: var(--primary-glow); color: var(--primary);">PROSPECT</span></td>
      <td>
        <div class="company-cell">
          <div class="company-name" style="font-weight: 600;">${name}</div>
          <div class="company-details-row">
            ${city}
            <span class="mobile-only-detail" style="display: none; font-size: 11px; margin-top: 4px; color: var(--text-muted); font-weight: 500;">
              Eff: ${effectif}
            </span>
            <span class="mobile-only-detail ape-placeholder" data-siren="${siren}" style="display: none; font-size: 11px; margin-top: 2px; color: var(--text-dimmed); font-weight: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 250px;">Chargement APE...</span>
          </div>
        </div>
      </td>
      <td class="col-forme">---</td>
      <td class="col-ape"><span class="siren-number ape-placeholder" data-siren="${siren}" style="font-size: 12px; font-weight: 500; display: inline-block; max-width: 170px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">Chargement APE...</span></td>
      <td>${procTag}</td>
      <td class="col-dept">${effectif}</td>
      <td colspan="2" class="col-admin">
        <select class="crm-status-select" style="padding: 6px 12px; border-radius: 6px; border: 1px solid var(--border-color); background: var(--bg-card); color: var(--text-main); outline:none;" onclick="event.stopPropagation();">
          <option value="lead">Nouveau Lead</option>
          <option value="contacted">Contacté</option>
          <option value="negotiating">Offre de rachat en cours</option>
          <option value="closed">Dossier clôturé</option>
        </select>
      </td>
      <td class="text-right">
        <button class="btn btn-secondary" style="padding: 6px;" title="Détails">
          <i data-lucide="eye" style="width: 14px; height: 14px;"></i>
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  resolveApePlaceholders();

  if (window.lucide) window.lucide.createIcons();
}

// Leaflet Map Initialization
function initMap() {
  if (mapInstance) return;

  // Initialize Leaflet map centered on France center
  mapInstance = L.map('leaflet-map').setView([46.603354, 1.888334], 6);

  // Set OSM tile layer (default style with dark mode support built-in through styles.css filter)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(mapInstance);

  mapMarkersGroup = L.layerGroup().addTo(mapInstance);
}

// Render markers on map based on current records list
async function renderMapMarkers() {
  if (!mapInstance || !mapMarkersGroup) return;
  mapMarkersGroup.clearLayers();

  // If no records loaded, try fetching a larger batch specifically for plotting
  let recordsToPlot = state.records;
  if (recordsToPlot.length === 0) {
    try {
      const where = buildWhereClause();
      const params = { limit: 100 }; // Consistent with page size
      if (where) {
        params.where = where;
      }
      const { data } = await fetchWithFallback(params);
      recordsToPlot = data.results || [];
    } catch (err) {
      console.error("Error fetching records for mapping:", err);
    }
  }

  // Count to spread markers on the same department (avoid overlapping)
  const deptOffsets = {};

  recordsToPlot.forEach(record => {
    const dept = record.numerodepartement;
    if (!dept || !DEPT_COORDS[dept]) return;

    const baseCoords = DEPT_COORDS[dept];
    
    // Add small random jitter based on previous markers in the same dept
    if (!deptOffsets[dept]) deptOffsets[dept] = 0;
    deptOffsets[dept] += 1;

    const count = deptOffsets[dept];
    const angle = count * 0.7; // Golden angle-like offset
    const radius = 0.08 * Math.sqrt(count); // spiral out
    const lat = baseCoords[0] + radius * Math.sin(angle);
    const lng = baseCoords[1] + radius * Math.cos(angle);

    const parsedPersonnes = safeParseJSON(record.listepersonnes);
    const name = record.commercant || parsedPersonnes?.personne?.denomination || 'Dénomination inconnue';
    const city = record.ville || 'Ville non spécifiée';
    const jugementParsed = record.jugement ? (safeParseJSON(record.jugement)?.nature || record.jugement) : (record.modificationsgenerales || 'Procédure en cours');

    // Create marker with custom popup and button linking to the detail drawer
    const popupContent = `
      <div style="font-family: var(--font-main); min-width: 200px; color: #333;">
        <h4 style="margin: 0 0 6px 0; color: #0284c7; font-size:14px; font-weight:700;">${name}</h4>
        <div style="font-size:12px; color:#555; margin-bottom: 8px;"><strong>SIREN :</strong> ${record.registre ? formatSiren(record.registre[0]) : '---'}</div>
        <div style="font-size:12px; color:#333; margin-bottom: 8px;"><strong>Lieu :</strong> ${city} (${dept})</div>
        <div style="font-size:11px; background:#f5f5f5; padding:6px; border-radius:4px; max-height: 80px; overflow-y:auto; line-height: 1.4; color: #555;">${jugementParsed}</div>
        <div style="margin-top: 10px; text-align: right;">
          <button onclick="window.openRecordDetail('${record.id}')" style="background: #0284c7; color: #fff; border: none; padding: 6px 12px; border-radius: 4px; font-size: 11px; cursor: pointer; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;">
            Voir la fiche
          </button>
        </div>
      </div>
    `;

    // Red color for liquidations, orange for redressements, blue for other
    let color = '#3b82f6'; // default blue
    const jugText = jugementParsed.toLowerCase();
    if (jugText.includes('liquidation')) {
      color = '#ef4444';
    } else if (jugText.includes('redressement')) {
      color = '#f97316';
    }

    const marker = L.circleMarker([lat, lng], {
      radius: 8,
      fillColor: color,
      color: '#fff',
      weight: 1.5,
      opacity: 1,
      fillOpacity: 0.8
    });

    marker.bindPopup(popupContent);
    mapMarkersGroup.addLayer(marker);
  });

  // Automatically adjust map view to fit markers if they exist
  if (mapMarkersGroup.getLayers().length > 0) {
    const group = new L.featureGroup(mapMarkersGroup.getLayers());
    mapInstance.fitBounds(group.getBounds().pad(0.1));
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

  updateDrawerWatchlistButtonState();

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

// Change label and state of drawer add/remove button
function updateDrawerWatchlistButtonState() {
  if (!state.selectedRecord) return;
  
  const isWatched = state.watchlist.some(r => r.id === state.selectedRecord.id);
  const btn = document.getElementById('btn-watchlist-toggle');
  const btnText = document.getElementById('watchlist-toggle-text');
  
  if (isWatched) {
    btnText.textContent = "Retirer de la Watchlist";
    btn.className = "btn btn-secondary";
    btn.style.borderColor = "var(--color-liquidation)";
    btn.style.color = "var(--color-liquidation)";
  } else {
    btnText.textContent = "Ajouter à la Watchlist";
    btn.className = "btn btn-secondary";
    btn.style.borderColor = "var(--border-color)";
    btn.style.color = "var(--text-main)";
  }
}

// Update numbers of items in the watchlist
function updateWatchlistBadge() {
  const badge = document.getElementById('watchlist-count');
  if (badge) {
    badge.textContent = state.watchlist.length;
    badge.style.display = state.watchlist.length > 0 ? 'inline-block' : 'none';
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



function setupSourcesDialog() {
  const dialog = document.getElementById('sources-dialog');
  const opener = document.getElementById('btn-sources');
  opener.addEventListener('click', () => dialog.showModal());
  document.getElementById('btn-close-sources').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => opener.focus());
}
