// Textes fixes de index.html en anglais et en russe : [sélecteur, propriété, valeur].
// Propriété : 'html' (innerHTML), 'text' (textContent) ou un nom d'attribut.
// Les blocs remplacés en entier gardent les mêmes id, classes et liens que le français.

const A = 'target="_blank" rel="noopener noreferrer"';
const L = {
  bodacc: 'https://www.bodacc.fr/',
  dila: 'https://www.dila.premier-ministre.gouv.fr/',
  rj: 'https://www.legifrance.gouv.fr/codes/section_lc/LEGITEXT000005634379/LEGISCTA000006133198/',
  cession: 'https://www.legifrance.gouv.fr/codes/section_lc/LEGITEXT000005634379/LEGISCTA000006161368/',
  naf: 'https://www.insee.fr/fr/information/2406147',
  n4711b: 'https://www.insee.fr/fr/metadonnees/nafr2/sousClasse/47.11B',
  n4729z: 'https://www.insee.fr/fr/metadonnees/nafr2/sousClasse/47.29Z',
  inpi: 'https://data.inpi.fr/',
  cnajmj: 'https://www.cnajmj.fr/fr/annuaire',
  geolocaux: 'https://www.geolocaux.com/location/local-commercial/neuilly-sur-seine-92200/',
  bpi: 'https://reprise-entreprise.bpifrance.fr/commerce',
  annuaire: 'https://annuaire-entreprises.data.gouv.fr/',
  nafRef: 'https://github.com/SocialGouv/codes-naf',
  trans: 'https://www.transentreprise.com/',
  bureaux: 'https://www.bureauxlocaux.com/'
};
const tip = (text, label) => `<span class="tip" tabindex="0" data-tip="${text}">${label}</span>`;
const link = (href, text, label) => `<a class="tip" href="${href}" ${A} data-tip="${text}">${label}</a>`;

function sources(x) {
  const row = (href, name, sub, what, freshId, freshNote, qCls, q, qNote) => `
    <tr>
      <th scope="row"><a href="${href}" ${A}>${name} ↗</a><small>${sub}</small></th>
      <td>${what}</td>
      <td><span class="fresh"${freshId ? ` id="${freshId}"` : ''}>${freshId ? x.checking : freshNote[0]}</span><small>${freshNote[1]}</small></td>
      <td><span class="quality ${qCls}">${q}</span><small>${qNote}</small></td>
    </tr>`;
  return `
    <h2 id="sources-title">${x.title}</h2>
    <p class="panel-lead">${x.lead}</p>
    <div class="table-scroll">
      <table class="sources-table">
        <thead><tr>${x.head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
        <tbody>${x.rows.map(r => row(...r)).join('')}</tbody>
      </table>
    </div>`;
}

function extra(x) {
  return `
    <h2 id="extra-title">${x.title}</h2>
    <p class="panel-lead">${x.lead}</p>
    <ul class="extra-list">${x.items.map(([href, name, text]) => `<li><a href="${href}" ${A}>${name} ↗</a><span>${text}</span></li>`).join('')}</ul>
    <p class="panel-foot">${x.foot}</p>`;
}

function steps(items) {
  return items.map(([title, text, href, cta], i) =>
    `<li><span class="step-num">${i + 1}</span><div><strong>${title}</strong><p>${text}</p><a href="${href}">${cta}</a></div></li>`).join('');
}

function common(x) {
  return [
    ['title', 'text', x.title],
    ['.intro-title h1', 'text', x.h1],
    ['.chapeau-hello', 'text', x.hello],
    ['#btn-theme-toggle', 'title', x.themeTitle],
    ['#btn-settings span', 'text', x.settings],
    ['.chapeau', 'html', x.chapeau],
    ['header.intro > h2.chapeau-title', 'text', x.stepsTitle],
    ['.steps', 'html', steps(x.steps)],
    ['.intro-cta span', 'text', x.cta],
    ['#sources', 'html', sources(x.sources)],
    ['#search-title', 'text', x.searchTitle],
    ['#recherche .panel-heading .panel-lead', 'text', x.searchLead],
    ['#search-freshness', 'text', x.checkingBodacc],
    ['.tab-btn[data-filter="all"]', 'text', x.tabs[0]],
    ['.tab-btn[data-filter="liquidation"]', 'text', x.tabs[1]],
    ['.tab-btn[data-filter="redressement"]', 'text', x.tabs[2]],
    ['.tab-btn[data-filter="sauvegarde"]', 'text', x.tabs[3]],
    ['.tab-btn[data-filter="autres"]', 'text', x.tabs[4]],
    ['.control-panel > .settings-desc', 'text', x.tabsHelp],
    ['#search-input', 'placeholder', x.searchPlaceholder],
    ['#region-select option[value=""]', 'text', x.allRegions],
    ['#department-select', 'aria-label', x.department],
    ['#department-select option[value=""]', 'text', x.allDepartments],
    ['#city-input', 'aria-label', x.city],
    ['#city-input', 'placeholder', x.cityPlaceholder],
    ['#family-select option[value="collective"]', 'text', x.families[0]],
    ['#family-select option[value="dpc"]', 'text', x.families[1]],
    ['#family-select option[value="modification"]', 'text', x.families[2]],
    ['#family-select option[value="creation"]', 'text', x.families[3]],
    ['#family-select option[value="radiation"]', 'text', x.families[4]],
    ['#family-select option[value="vente"]', 'text', x.families[5]],
    ['#family-select option[value="all_families"]', 'text', x.families[6]],
    ['#date-start', 'title', x.dateStart],
    ['.date-separator', 'text', x.dateTo],
    ['#date-end', 'title', x.dateEnd],
    ['#btn-reset', 'title', x.resetTitle],
    ['#btn-reset span', 'text', x.reset],
    ['#naf-details summary > span', 'text', x.nafSummary],
    ['[data-naf-preset="default"]', 'text', x.nafPresets[0]],
    ['[data-naf-preset="all"]', 'text', x.nafPresets[1]],
    ['[data-naf-preset="none"]', 'text', x.nafPresets[2]],
    ['.naf-unknown', 'html', `<input type="checkbox" id="naf-unknown"> ${x.nafUnknown}`],
    ['.info-tag span', 'text', x.infoTag],
    ['.result-count span:last-child', 'text', x.entriesFound],
    ['.annonces-table th[data-sort="dateparution"]', 'html', `${x.th[0]} <i data-lucide="arrow-down-narrow-wide" class="sort-icon active"></i>`],
    ['.annonces-table thead th:nth-child(2)', 'text', x.th[1]],
    ['.annonces-table th.col-forme', 'text', x.th[2]],
    ['.annonces-table th.col-ape', 'text', x.th[3]],
    ['.annonces-table thead th:nth-child(5)', 'text', x.th[4]],
    ['.annonces-table th.col-dept', 'text', x.th[5]],
    ['.annonces-table th.col-effectif', 'text', x.th[6]],
    ['.annonces-table th.col-admin', 'text', x.th[7]],
    ['.annonces-table thead th.text-right', 'text', x.th[8]],
    ['.loading-state span', 'text', x.loading],
    ['.pagination-info', 'html', x.pagination],
    ['#a-consulter', 'html', extra(x.extra)],
    ['#sync-title', 'text', x.bonusTitle],
    ['#opportunities-updated', 'text', x.bonusLoading],
    ['#btn-reload-opportunities', 'text', x.reload],
    ['#releves .panel-foot a', 'text', x.download],
    ['#rss-link', 'text', x.rss[0]],
    ['#rss-help', 'text', x.rss[1]],
    ['#search-input', 'aria-label', x.labels[0]],
    ['#region-select', 'aria-label', x.labels[1]],
    ['#family-select', 'aria-label', x.labels[2]],
    ['#date-start', 'aria-label', x.dateStart],
    ['#date-end', 'aria-label', x.dateEnd],
    ['#btn-prev', 'aria-label', x.labels[3]],
    ['#btn-next', 'aria-label', x.labels[4]],
    ['#btn-close-drawer', 'aria-label', x.labels[5]],
    ['#btn-close-modal', 'aria-label', x.labels[6]],
    ['#table-workspace', 'aria-label', x.labels[7]],
    ['#drawer-pretitle', 'text', x.drawerPretitle],
    ['#btn-external-link span', 'text', x.viewOnBodacc],
    ['.modal-header h3', 'text', x.modal[0]],
    ['.modal-body .settings-group:first-child h4', 'text', x.modal[1]],
    ['.modal-body .settings-group:first-child .settings-desc', 'text', x.modal[2]],
    ['label[for="api-limit"]', 'text', x.modal[3]],
    ['#api-limit option[value="25"]', 'text', x.modal[4]],
    ['#api-limit option[value="50"]', 'text', x.modal[5]],
    ['#api-limit option[value="100"]', 'text', x.modal[6]],
    ['.modal-body .settings-group:nth-child(2) h4', 'text', x.modal[7]],
    ['.modal-body .settings-group:nth-child(2) .settings-desc', 'text', x.modal[8]],
    ['label[for="api-pappers-key"]', 'text', x.modal[9]],
    ['#api-pappers-key', 'placeholder', x.modal[10]],
    ['#btn-save-settings', 'text', x.modal[11]]
  ];
}

const EN = {
  title: 'Rebond · For Alexandre and Evgeniya — a shop or retail unit in Neuilly-sur-Seine',
  h1: 'For Alexandre and Evgeniya: finding a shop or retail unit in Neuilly-sur-Seine',
  hello: 'Alexandre and Evgeniya, here is how to read this page.',
  themeTitle: 'Switch between dark and light mode',
  settings: 'Settings',
  chapeau: `
    <p class="chapeau-hint">Words ${tip('Hover over (or tap) a word with a dotted underline to read its explanation. Links open in a new tab.', 'with a dotted underline')} are explained on hover; links open the official source (in French).</p>

    <h2 class="chapeau-title">Where to look: the BODACC</h2>
    <p>Companies in difficulty are announced in the ${link(L.bodacc, 'Bulletin officiel des annonces civiles et commerciales: you can read every notice in full and search for a company by name or SIREN number.', 'BODACC')}, the <em>Bulletin officiel des annonces civiles et commerciales</em> (official bulletin of civil and commercial notices). It is the official gazette for businesses, published by the French State (the ${link(L.dila, 'Direction de l’information légale et administrative: the Prime Minister’s department that publishes the Journal officiel and the BODACC.', 'DILA')}): every decision of a ${tip('The court that rules on traders and companies. For Neuilly-sur-Seine, it is the Nanterre commercial court.', 'commercial court')} appears there, such as the opening of a judicial reorganisation or a judicial liquidation, as well as sales of businesses. The search below queries it directly.</p>

    <h2 class="chapeau-title">Reorganisation or liquidation: what it means for you</h2>
    <div class="procedures">
      <article class="procedure procedure-best">
        <span class="procedure-tag">The most promising lead</span>
        <h3>${link(L.rj, 'French Commercial Code, articles L631-1 et seq. (Légifrance).', 'Judicial reorganisation')} <small>(redressement judiciaire)</small></h3>
        <p>The company is ${tip('It can no longer pay its debts as they fall due with the money it has available.', 'insolvent')} (<em>cessation de paiements</em>), but it keeps trading during the ${tip('A period of 6 months, renewable up to 18 months at most, during which the court assesses whether the business can be saved.', 'observation period')}, while the court looks for a solution. One of them is a ${link(L.cession, 'A buyer submits a written offer (assets taken over, staff kept, price). The court chooses the one that best protects jobs and repays creditors. French Commercial Code, L642-1 et seq.', 'sale plan')} (<em>plan de cession</em>): a buyer submits an offer to take over all or part of the business (goodwill, lease, staff, customers). You would therefore take over a shop <strong>that is still trading</strong>. Offers have a deadline: it is best to come forward soon after the notice.</p>
      </article>
      <article class="procedure">
        <span class="procedure-tag">More like a piecemeal sale</span>
        <h3>${tip('Ordered when reorganisation is impossible: the business stops and its assets are sold to pay the creditors.', 'Judicial liquidation')} <small>(liquidation judiciaire)</small></h3>
        <p>Trading usually stops. The ${tip('The court-appointed officer who sells the assets and shares the money among the creditors.', 'liquidator')} sells the assets <strong>one by one</strong>, at auction or by private sale: the ${tip('Everything needed to run the shop: customers, trading name, lease, equipment, stock.', 'business')} (<em>fonds de commerce</em>), the ${tip('The right to occupy the premises by taking over the trader’s commercial lease. The landlord must be informed; the use permitted by the lease matters.', 'lease rights')} (<em>droit au bail</em>, in other words the premises), the stock, the equipment. Taking over everything is still possible, but rarer. For you, it is mainly a way to get a location, sometimes at a good price.</p>
      </article>
    </div>
    <p class="chapeau-aside">You will also come across ${tip('Proceedings requested by the company itself, before it is insolvent, to reorganise while protected from its creditors.', 'safeguard proceedings')} (<em>sauvegarde</em>): the company itself asks for protection before it becomes insolvent. It then tries to reorganise, rarely to sell.</p>

    <h2 class="chapeau-title">How I sorted them: NAF codes</h2>
    <p>To help you find your way, I added each company’s ${link(L.naf, 'French classification of activities (INSEE): each company receives a code describing its main activity.', 'NAF code')} (or APE code), which classifies its main activity: for example ${link(L.n4711b, 'General food retail: grocery stores.', '47.11B')} for general food stores or ${link(L.n4729z, 'Other retail sale of food in specialised stores: organic, delicatessen and bulk grocers are often filed here.', '47.29Z')} for other specialist food stores. The search already filters on shops and retail; you can tick or untick other codes. These codes help, but they are not everything: there is no “organic” code, and the declared code does not always match what the shop really does.</p>

    <h2 class="chapeau-title">Little information online: you have to ask</h2>
    <p>On the Internet you will find very little about these companies, except for those that ${link(L.inpi, 'The INPI website gives access to annual accounts filed with the court registry, unless the company has made them confidential.', 'publish their annual accounts')}. The real documents (turnover, lease, rent, inventory, offer deadline) come from the <strong>professional appointed by the court</strong>:</p>
    <ul class="chapeau-list">
      <li>in a reorganisation: the ${tip('Assists or replaces the manager during the proceedings and receives takeover offers. Mandatory from 20 employees or €3M turnover.', 'court-appointed administrator')} (<em>administrateur judiciaire</em>). For a small shop the court often does not appoint one: you then contact the ${tip('Represents the creditors; in a liquidation, this is the person who becomes liquidator.', 'creditors’ representative')} (<em>mandataire judiciaire</em>);</li>
      <li>in a liquidation: the <strong>liquidator</strong> (<em>liquidateur judiciaire</em>).</li>
    </ul>
    <p>Their name appears in the BODACC notice: the search shows it in the “Administrator / Representative” column and in each company’s detail sheet. Their contact details are in the ${link(L.cnajmj, 'Official directory of court-appointed administrators and representatives (CNAJMJ): address, phone, email.', 'directory of administrators and representatives')}.</p>`,
  stepsTitle: 'The three parts of the page',
  steps: [
    ['The BODACC search', 'Shops in the area in reorganisation or liquidation, filtered by activity. These are leads to approach, not businesses for sale.', '#recherche', 'Start the search ↓'],
    ['Other sites to check', 'Takeover offers and shops to rent can also be found directly on specialist websites.', '#a-consulter', 'See the list ↓'],
    ['Bonus: collected listings', 'An automatic collection from two websites, often empty: worth a look now and then.', '#releves', 'See the listings ↓']
  ],
  cta: 'Go to the search',
  sources: {
    title: 'Where the data comes from',
    lead: 'What each source provides, when it was last updated and how far it can be trusted.',
    checking: 'Checking…',
    head: ['Source', 'What it provides', 'Freshness', 'Quality'],
    rows: [
      [L.bodacc, 'BODACC', 'Legal notices · DILA', 'Court rulings (liquidation, reorganisation, safeguard), sales and transfers of businesses. Feeds the search.', 'fresh-bodacc', ['', 'Queried live for every search.'], 'q-high', 'Official', 'A procedure proves neither an ongoing sale nor vacant premises.'],
      [L.geolocaux, 'Geolocaux', 'Automatic collection', 'Retail units to rent in Neuilly (excluding neighbouring towns and expired listings).', 'fresh-geolocaux', ['', 'Collected automatically every morning.'], 'q-mid', 'Commercial listing', 'Rent, charges, availability and permitted use to be confirmed.'],
      [L.bpi, 'Bpifrance Transmission', 'Automatic collection', 'Businesses for sale, keyword “bio” (organic), Hauts-de-Seine.', 'fresh-bpifrance', ['', 'Attempted every morning, but the site blocks automatic collection: check it directly.'], 'q-low', 'Partial', 'Listings may be missed; location sometimes approximate.'],
      [L.annuaire, 'Recherche d’entreprises', 'Public API · INSEE / RNE', 'Activity (APE code), managers, creation date and finances, from the SIREN number.', null, ['On demand', 'Queried when displayed; may lag by a few days.'], 'q-high', 'Official', 'Finances often missing for small shops.'],
      [L.nafRef, 'NAF classification', 'Reference list', 'Turns APE codes into readable labels.', null, ['Stable', 'Rarely changes.'], 'q-mid', 'Indicative', 'An APE code alone cannot identify an organic shop.']
    ]
  },
  searchTitle: '1. Search the legal notices (BODACC)',
  searchLead: 'By default: insolvency proceedings opened in Neuilly-sur-Seine for shops and retail (pre-selected NAF codes), most recent first. Change the town, activities or dates to widen the search. Click a row to see the company’s detail sheet. Notices are official French data and stay in French.',
  checkingBodacc: 'Latest BODACC issue: checking…',
  tabs: ['All', 'Liquidation', 'Reorganisation', 'Safeguard', 'Other'],
  tabsHelp: 'Proceedings: multiple choice. Click several buttons to combine them; “All” clears the selection.',
  searchPlaceholder: 'Search a company, SIREN, town, postcode...',
  allRegions: 'All regions',
  department: 'Département',
  allDepartments: 'All départements',
  city: 'Exact town',
  cityPlaceholder: 'Exact town (e.g. Lyon)',
  families: ['Insolvency proceedings (default)', 'Filed accounts', 'Various changes', 'New companies', 'Deregistrations', 'Sales and transfers', 'All BODACC notices'],
  dateStart: 'Publication start date',
  dateTo: 'to',
  dateEnd: 'Publication end date',
  resetTitle: 'Reset all filters',
  reset: 'Reset',
  nafSummary: 'Activities (NAF codes):',
  nafPresets: ['Shops and retail (default)', 'Tick all', 'All activities (no filter)'],
  nafUnknown: 'Include companies whose NAF code cannot be found',
  infoTag: 'BODACC notices via the public DILA / Opendatasoft API. Results are not offers of available premises.',
  entriesFound: 'entries found',
  th: ['Pub. date', 'Company', 'Form', 'Activity (APE)', 'Procedure', 'Département', 'Staff', 'Administrator / Representative', 'Actions'],
  loading: 'Loading notices...',
  pagination: 'Showing <span id="pagination-range">0-0</span> of <span id="pagination-total">0</span> notices',
  extra: {
    title: '2. Other sites to check',
    lead: 'These sites are not collected automatically. Search them for “Neuilly-sur-Seine” or “Hauts-de-Seine” with the activity you have in mind (the sites are in French).',
    items: [
      [L.bpi, 'Bpifrance Transmission', 'Businesses to take over, offers from many partners. Filter by département and activity.'],
      [L.trans, 'Transentreprise', 'Takeover marketplace of the chambers of commerce and of trades: shops and craft businesses for sale.'],
      [L.geolocaux, 'Geolocaux', 'Retail units to rent in Neuilly; widen to neighbouring towns if needed.'],
      [L.bureaux, 'BureauxLocaux', 'Another portal for retail units to rent or buy.'],
      [L.bodacc, 'BODACC.fr', 'The official site, to read a legal notice in full or check a date.'],
      [L.annuaire, 'Annuaire des entreprises', 'A company’s public record: managers, establishments, filed accounts.']
    ],
    foot: 'Also think of the commercial estate agents in the area and the town hall’s business department: many sales are never published online.'
  },
  bonusTitle: '3. Bonus: automatically collected listings',
  bonusLoading: 'Loading listings…',
  reload: 'Reload',
  download: 'Download the listings (JSON)',
  rss: ['RSS feed of new listings', ': add it to an RSS reader, or to an “RSS to email” service, to be told every day (in French).'],
  labels: ['Search the notices', 'Region', 'Type of notice', 'Previous page', 'Next page', 'Close details', 'Close settings', 'Table of notices'],
  drawerPretitle: 'Notice details',
  viewOnBodacc: 'View on BODACC.fr',
  modal: ['Settings', 'BODACC API configuration', 'Adjust the number of items loaded per page.', 'Results per page:', '25 notices (recommended)', '50 notices', '100 notices', 'APIs and registers', 'Choose and configure your enrichment sources.', 'Pappers API key (limited/paid):', 'Your API key...', 'Save']
};

const RU = {
  title: 'Rebond · Для Александра и Евгении — магазин или помещение в Нёйи-сюр-Сен',
  h1: 'Для Александра и Евгении: как найти магазин или торговое помещение в Нёйи-сюр-Сен',
  hello: 'Александр и Евгения, вот как читать эту страницу.',
  themeTitle: 'Переключить тёмную и светлую тему',
  settings: 'Настройки',
  chapeau: `
    <p class="chapeau-hint">Слова, ${tip('Наведите курсор (или нажмите) на слово, подчёркнутое пунктиром, чтобы прочитать пояснение. Ссылки открываются в новой вкладке.', 'подчёркнутые пунктиром')}, поясняются при наведении; ссылки ведут на официальный источник (на французском).</p>

    <h2 class="chapeau-title">Где искать: BODACC</h2>
    <p>О компаниях в трудном положении объявляется в ${link(L.bodacc, 'Bulletin officiel des annonces civiles et commerciales: здесь можно прочитать каждое объявление целиком и найти компанию по названию или номеру SIREN.', 'BODACC')} — <em>Bulletin officiel des annonces civiles et commerciales</em> (официальный бюллетень гражданских и коммерческих объявлений). Это официальный вестник для предприятий, который издаёт государство (служба ${link(L.dila, 'Direction de l’information légale et administrative: служба при премьер-министре, которая издаёт Journal officiel и BODACC.', 'DILA')}): в нём публикуется каждое решение ${tip('Суд, который рассматривает дела торговцев и компаний. Для Нёйи-сюр-Сен это коммерческий суд Нантера.', 'коммерческого суда')} — например, об открытии процедуры судебного оздоровления или судебной ликвидации, а также о продаже торговых бизнесов. Поиск ниже обращается к нему напрямую.</p>

    <h2 class="chapeau-title">Оздоровление или ликвидация: что это значит для вас</h2>
    <div class="procedures">
      <article class="procedure procedure-best">
        <span class="procedure-tag">Самый интересный вариант</span>
        <h3>${link(L.rj, 'Торговый кодекс Франции, статьи L631-1 и далее (Légifrance).', 'Судебное оздоровление')} <small>(redressement judiciaire)</small></h3>
        <p>Компания ${tip('Она больше не может оплачивать подлежащие погашению долги имеющимися средствами.', 'неплатёжеспособна')} (<em>cessation de paiements</em>), но продолжает работать в течение ${tip('Срок 6 месяцев, который можно продлить максимум до 18 месяцев: суд оценивает, можно ли спасти предприятие.', 'периода наблюдения')}, пока суд ищет решение. Одно из решений — ${link(L.cession, 'Покупатель подаёт письменное предложение (какое имущество берёт, каких сотрудников сохраняет, цена). Суд выбирает то, которое лучше сохраняет рабочие места и расчёт с кредиторами. Торговый кодекс, L642-1 и далее.', 'план передачи бизнеса')} (<em>plan de cession</em>): покупатель подаёт предложение о выкупе всего бизнеса или его части (торговый бизнес, аренда, сотрудники, клиентура). То есть вы получили бы магазин, <strong>который ещё работает</strong>. Предложения принимаются до определённой даты, поэтому лучше заявить о себе вскоре после объявления.</p>
      </article>
      <article class="procedure">
        <span class="procedure-tag">Скорее продажа по частям</span>
        <h3>${tip('Назначается, когда оздоровление невозможно: деятельность прекращается, имущество продаётся для расчёта с кредиторами.', 'Судебная ликвидация')} <small>(liquidation judiciaire)</small></h3>
        <p>Как правило, деятельность прекращается. ${tip('Назначенный судом специалист, который продаёт имущество и распределяет деньги между кредиторами.', 'Ликвидатор')} продаёт имущество <strong>по отдельности</strong>, с торгов или по договорённости: ${tip('Всё, что нужно для работы магазина: клиентура, вывеска, аренда, оборудование, товарный запас.', 'торговый бизнес')} (<em>fonds de commerce</em>), ${tip('Право занимать помещение, переняв коммерческую аренду торговца. Собственника нужно уведомить; важно, какая деятельность разрешена договором аренды.', 'право аренды')} (<em>droit au bail</em>, то есть само помещение), товарный запас, оборудование. Выкуп всего целиком тоже возможен, но реже. Для вас это прежде всего способ получить место, иногда по хорошей цене.</p>
      </article>
    </div>
    <p class="chapeau-aside">Вам также встретится ${tip('Процедура, которую запрашивает сама компания, пока она ещё платёжеспособна, чтобы реорганизоваться под защитой от кредиторов.', 'процедура защиты')} (<em>sauvegarde</em>): компания сама просит защиты, пока ещё платёжеспособна. Она стремится реорганизоваться и редко продаётся.</p>

    <h2 class="chapeau-title">Как я сортировал: коды NAF</h2>
    <p>Чтобы вам было проще, я добавил к каждой компании её ${link(L.naf, 'Французский классификатор видов деятельности (INSEE): каждая компания получает код, описывающий её основную деятельность.', 'код NAF')} (или код APE), который обозначает основной вид деятельности: например, ${link(L.n4711b, 'Розничная торговля продуктами общего ассортимента: продуктовые магазины.', '47.11B')} — продуктовые магазины общего ассортимента, ${link(L.n4729z, 'Прочая розничная торговля продуктами в специализированных магазинах: сюда часто относятся био-магазины, деликатесы и продукты на развес.', '47.29Z')} — прочие специализированные продуктовые магазины. Поиск уже отфильтрован по магазинам и розничной торговле; вы можете отмечать и снимать другие коды. Эти коды помогают, но не решают всего: кода «био» не существует, а заявленный код не всегда соответствует тому, чем магазин занимается на самом деле.</p>

    <h2 class="chapeau-title">В интернете мало информации: нужно спрашивать</h2>
    <p>В интернете об этих компаниях почти ничего нет, кроме тех, что ${link(L.inpi, 'Сайт INPI даёт доступ к годовой отчётности, сданной в реестр суда, если компания не сделала её конфиденциальной.', 'публикуют годовую отчётность')}. Настоящие документы (оборот, договор аренды, арендная плата, опись имущества, срок подачи предложений) можно получить у <strong>специалиста, назначенного судом</strong>:</p>
    <ul class="chapeau-list">
      <li>при оздоровлении — у ${tip('Помогает руководителю или заменяет его во время процедуры и принимает предложения о выкупе. Обязателен начиная с 20 сотрудников или 3 млн € оборота.', 'судебного управляющего')} (<em>administrateur judiciaire</em>). Для небольшого магазина суд его часто не назначает — тогда обращаются к ${tip('Представляет интересы кредиторов; при ликвидации именно он становится ликвидатором.', 'судебному уполномоченному')} (<em>mandataire judiciaire</em>);</li>
      <li>при ликвидации — у <strong>ликвидатора</strong> (<em>liquidateur judiciaire</em>).</li>
    </ul>
    <p>Его имя указано в объявлении BODACC: поиск показывает его в столбце «Управляющий / уполномоченный» и в карточке каждой компании. Контакты — в ${link(L.cnajmj, 'Официальный справочник судебных управляющих и уполномоченных (CNAJMJ): адрес, телефон, e-mail.', 'справочнике судебных управляющих и уполномоченных')}.</p>`,
  stepsTitle: 'Три части страницы',
  steps: [
    ['Поиск в BODACC', 'Магазины района в процедуре оздоровления или ликвидации, с фильтром по виду деятельности. Это повод связаться, а не объявления о продаже.', '#recherche', 'Начать поиск ↓'],
    ['Другие сайты', 'Предложения о выкупе бизнеса и помещения в аренду можно искать и напрямую на специализированных сайтах.', '#a-consulter', 'Смотреть список ↓'],
    ['Бонус: собранные объявления', 'Автоматический сбор с двух сайтов, часто пустой: стоит иногда заглядывать.', '#releves', 'Смотреть объявления ↓']
  ],
  cta: 'Перейти к поиску',
  sources: {
    title: 'Откуда берутся данные',
    lead: 'Что даёт каждый источник, когда он обновлялся и насколько ему можно доверять.',
    checking: 'Проверка…',
    head: ['Источник', 'Что он даёт', 'Актуальность', 'Качество'],
    rows: [
      [L.bodacc, 'BODACC', 'Юридические объявления · DILA', 'Судебные решения (ликвидация, оздоровление, защита), продажа и передача бизнесов. Основа поиска.', 'fresh-bodacc', ['', 'Запрашивается в реальном времени при каждом поиске.'], 'q-high', 'Официальный', 'Процедура не означает ни идущей продажи, ни свободного помещения.'],
      [L.geolocaux, 'Geolocaux', 'Автоматический сбор', 'Торговые помещения в аренду в Нёйи (без соседних городов и устаревших объявлений).', 'fresh-geolocaux', ['', 'Собирается автоматически каждое утро.'], 'q-mid', 'Коммерческое объявление', 'Аренду, коммунальные платежи, доступность и разрешённую деятельность нужно уточнять.'],
      [L.bpi, 'Bpifrance Transmission', 'Автоматический сбор', 'Торговые бизнесы на продажу, ключевое слово «bio», департамент О-де-Сен.', 'fresh-bpifrance', ['', 'Попытка каждое утро, но сайт блокирует автоматический сбор: смотрите его напрямую.'], 'q-low', 'Неполный', 'Часть объявлений может быть пропущена; местоположение иногда приблизительное.'],
      [L.annuaire, 'Recherche d’entreprises', 'Открытый API · INSEE / RNE', 'Вид деятельности (код APE), руководители, дата создания и финансы по номеру SIREN.', null, ['По запросу', 'Запрашивается при показе; может отставать на несколько дней.'], 'q-high', 'Официальный', 'У небольших магазинов финансовые данные часто отсутствуют.'],
      [L.nafRef, 'Классификатор NAF', 'Справочник', 'Превращает коды APE в понятные названия.', null, ['Стабильный', 'Меняется редко.'], 'q-mid', 'Ориентировочный', 'Одного кода APE недостаточно, чтобы распознать био-магазин.']
    ]
  },
  searchTitle: '1. Поиск по юридическим объявлениям (BODACC)',
  searchLead: 'По умолчанию: открытые процедуры банкротства в Нёйи-сюр-Сен для магазинов и розничной торговли (предварительно выбранные коды NAF), сначала самые новые. Измените город, виды деятельности или даты, чтобы расширить поиск. Нажмите на строку, чтобы открыть карточку компании. Объявления — официальные французские данные и остаются на французском.',
  checkingBodacc: 'Последний выпуск BODACC: проверка…',
  tabs: ['Все', 'Ликвидация', 'Оздоровление', 'Защита', 'Другое'],
  tabsHelp: 'Процедуры: можно выбрать несколько. Нажмите на несколько кнопок, чтобы объединить их; «Все» сбрасывает выбор.',
  searchPlaceholder: 'Компания, SIREN, город, почтовый индекс...',
  allRegions: 'Все регионы',
  department: 'Департамент',
  allDepartments: 'Все департаменты',
  city: 'Точный город',
  cityPlaceholder: 'Точный город (напр. Lyon)',
  families: ['Процедуры банкротства (по умолчанию)', 'Сдача отчётности', 'Различные изменения', 'Создание компаний', 'Исключение из реестра', 'Продажа и передача', 'Все объявления BODACC'],
  dateStart: 'Дата начала публикации',
  dateTo: 'по',
  dateEnd: 'Дата окончания публикации',
  resetTitle: 'Сбросить все фильтры',
  reset: 'Сбросить',
  nafSummary: 'Виды деятельности (коды NAF):',
  nafPresets: ['Магазины и розница (по умолчанию)', 'Отметить все', 'Все виды деятельности (без фильтра)'],
  nafUnknown: 'Включать компании, код NAF которых не найден',
  infoTag: 'Объявления BODACC через открытый API DILA / Opendatasoft. Результаты не являются предложениями свободных помещений.',
  entriesFound: 'найдено записей',
  th: ['Дата публ.', 'Компания', 'Форма', 'Деятельность (APE)', 'Процедура', 'Департамент', 'Штат', 'Управляющий / уполномоченный', 'Действия'],
  loading: 'Загрузка объявлений...',
  pagination: 'Показано <span id="pagination-range">0-0</span> из <span id="pagination-total">0</span> объявлений',
  extra: {
    title: '2. Другие сайты',
    lead: 'Эти сайты не собираются автоматически. Ищите на них «Neuilly-sur-Seine» или «Hauts-de-Seine» вместе с нужным видом деятельности (сайты на французском).',
    items: [
      [L.bpi, 'Bpifrance Transmission', 'Торговые бизнесы для выкупа, предложения многих партнёров. Фильтр по департаменту и виду деятельности.'],
      [L.trans, 'Transentreprise', 'Биржа торговых и ремесленных палат: магазины и ремесленные предприятия на продажу.'],
      [L.geolocaux, 'Geolocaux', 'Торговые помещения в аренду в Нёйи; при необходимости расширьте поиск на соседние города.'],
      [L.bureaux, 'BureauxLocaux', 'Ещё один портал торговых помещений в аренду и на продажу.'],
      [L.bodacc, 'BODACC.fr', 'Официальный сайт: прочитать юридическое объявление целиком или проверить дату.'],
      [L.annuaire, 'Annuaire des entreprises', 'Публичная карточка компании: руководители, филиалы, сданная отчётность.']
    ],
    foot: 'Подумайте также о коммерческих агентствах недвижимости района и об отделе торговли мэрии: многие продажи никогда не публикуются в интернете.'
  },
  bonusTitle: '3. Бонус: автоматически собранные объявления',
  bonusLoading: 'Загрузка объявлений…',
  reload: 'Обновить',
  download: 'Скачать объявления (JSON)',
  rss: ['RSS-лента новых объявлений', ': добавьте её в RSS-ридер или в сервис «RSS на почту», чтобы получать уведомления каждый день (на французском).'],
  labels: ['Поиск объявлений', 'Регион', 'Тип объявления', 'Предыдущая страница', 'Следующая страница', 'Закрыть подробности', 'Закрыть настройки', 'Таблица объявлений'],
  drawerPretitle: 'Подробности объявления',
  viewOnBodacc: 'Открыть на BODACC.fr',
  modal: ['Настройки', 'Настройка API BODACC', 'Укажите, сколько элементов загружать на страницу.', 'Результатов на странице:', '25 объявлений (рекомендуется)', '50 объявлений', '100 объявлений', 'API и реестры', 'Выберите и настройте источники дополнительных данных.', 'Ключ API Pappers (ограниченный/платный):', 'Ваш ключ API...', 'Сохранить']
};

export const STATIC_EN = common(EN);
export const STATIC_RU = common(RU);
