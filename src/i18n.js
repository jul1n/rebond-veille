// Langue de la page : français (le HTML d'origine), anglais ou russe.
// Le choix vient de ?lang=, sinon du dernier choix mémorisé, sinon du français.
// Les textes fixes sont remplacés au chargement, avant l'initialisation de la page ;
// changer de langue recharge la page. Les données officielles (annonces BODACC,
// libellés NAF de l'INSEE, fiches détaillées) restent en français.
import { STATIC_EN, STATIC_RU } from './i18n-static.js';

export const LANGS = ['fr', 'en', 'ru'];
const LOCALES = { fr: 'fr-FR', en: 'en-GB', ru: 'ru-RU' };

function detectLang() {
  const fromUrl = new URLSearchParams(location.search).get('lang');
  if (LANGS.includes(fromUrl)) {
    localStorage.setItem('rebond_lang', fromUrl);
    return fromUrl;
  }
  const saved = localStorage.getItem('rebond_lang');
  return LANGS.includes(saved) ? saved : 'fr';
}

export const lang = detectLang();
export const locale = LOCALES[lang];

// Pluriels : fr/en [un, plusieurs] ; ru [1, 2-4, 5+] (21 -> un, 22 -> 2-4, 25 -> 5+).
export function plural(n, forms) {
  if (lang === 'ru') {
    const mod10 = n % 10, mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return forms[0];
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
    return forms[2];
  }
  return n > 1 || (lang === 'en' && n === 0) ? forms[1] : forms[0];
}

export function fmt(n) {
  return Number(n).toLocaleString(locale);
}

const STRINGS = {
  fr: {
    'theme.dark': 'Mode sombre',
    'theme.light': 'Mode clair',
    'settings.saved': 'Paramètres enregistrés.',
    'dept': 'Département {code}',
    'fresh.upToDate': 'À jour · {date}',
    'fresh.last': 'Dernière parution : {date}',
    'fresh.unavailable': 'Indisponible',
    'search.freshness': 'Dernière parution BODACC : {date}',
    'search.freshOk': ' · source à jour.',
    'search.freshOld': ' · aucune parution depuis {days} jours, vérifier sur bodacc.fr.',
    'search.freshError': 'Impossible de joindre le BODACC pour le moment : la recherche peut échouer.',
    'search.checking': 'Dernière parution BODACC : vérification…',
    'info.tag': 'Annonces légales officielles (BODACC, interrogé en direct). Une procédure collective est une piste à approcher, pas une offre de vente ni un local disponible.',
    'naf.summaryAll': 'toutes activités',
    'naf.codes': ['{n} code coché', '{n} codes cochés'],
    'naf.disabled': 'Filtre NAF désactivé : toutes les activités sont affichées.',
    'naf.kept': ['{n} entreprise aux activités cochées, parmi {scanned} annonces examinées', '{n} entreprises aux activités cochées, parmi {scanned} annonces examinées'],
    'naf.capped': ' (les {max} plus récentes sur {total} : réduisez les dates pour remonter plus loin)',
    'naf.pending': [' {n} code NAF en cours de vérification : la liste se complète.', ' {n} codes NAF en cours de vérification : la liste se complète.'],
    'table.pending': 'Vérification des codes NAF en cours : les résultats apparaissent au fur et à mesure…',
    'table.empty': 'Aucune annonce ne correspond à vos critères de recherche.',
    'table.error': 'Une erreur est survenue lors de la connexion à l’API du BODACC.',
    'table.reload': 'Recharger la page',
    'opp.geolocaux': 'Geolocaux · locaux à louer à Neuilly',
    'opp.bpifrance': 'Bpifrance · fonds « bio » dans le 92',
    'opp.error': 'Collecte en échec · relevé du {date}',
    'opp.errorNever': 'Collecte en échec',
    'opp.never': 'Jamais relevé',
    'opp.old': 'Ancien · relevé du {date}',
    'opp.fresh': 'Relevé du {date}',
    'opp.count': ['{n} annonce', '{n} annonces'],
    'opp.none': 'aucune annonce',
    'opp.place': 'Localisation à préciser',
    'opp.rent': '{amount}/mois hors charges',
    'opp.sale': 'cession {amount}',
    'opp.confirm': 'Disponibilité et activité autorisée à confirmer.',
    'opp.blocked': 'Collecte bloquée : le relevé précédent est conservé. ',
    'opp.openSearch': 'Ouvrir la recherche sur le site ↗',
    'opp.intro': 'Un robot relève chaque matin les annonces de deux sites. C’est un complément : il est souvent vide et ne remplace pas une recherche directe (partie 2).',
    'opp.loadError': 'Impossible de charger les relevés. Les liens de la partie 2 restent disponibles.'
  },
  en: {
    'theme.dark': 'Dark mode',
    'theme.light': 'Light mode',
    'settings.saved': 'Settings saved.',
    'dept': 'Département {code}',
    'fresh.upToDate': 'Up to date · {date}',
    'fresh.last': 'Last issue: {date}',
    'fresh.unavailable': 'Unavailable',
    'search.freshness': 'Latest BODACC issue: {date}',
    'search.freshOk': ' · source up to date.',
    'search.freshOld': ' · nothing published for {days} days, check bodacc.fr.',
    'search.freshError': 'BODACC cannot be reached right now: the search may fail.',
    'search.checking': 'Latest BODACC issue: checking…',
    'info.tag': 'Official legal notices (BODACC, queried live). Insolvency proceedings are leads to approach, not businesses for sale or vacant premises.',
    'naf.summaryAll': 'all activities',
    'naf.codes': ['{n} code selected', '{n} codes selected'],
    'naf.disabled': 'NAF filter off: all activities are shown.',
    'naf.kept': ['{n} company in the selected activities, out of {scanned} notices checked', '{n} companies in the selected activities, out of {scanned} notices checked'],
    'naf.capped': ' (the {max} most recent of {total}: narrow the dates to go further back)',
    'naf.pending': [' {n} NAF code still being checked: the list will fill in.', ' {n} NAF codes still being checked: the list will fill in.'],
    'table.pending': 'Checking NAF codes: results appear as they come in…',
    'table.empty': 'No notice matches your search.',
    'table.error': 'Could not connect to the BODACC API.',
    'table.reload': 'Reload the page',
    'opp.geolocaux': 'Geolocaux · shops to rent in Neuilly',
    'opp.bpifrance': 'Bpifrance · “bio” businesses in the 92',
    'opp.error': 'Collection failed · listing from {date}',
    'opp.errorNever': 'Collection failed',
    'opp.never': 'Never collected',
    'opp.old': 'Outdated · listing from {date}',
    'opp.fresh': 'Listing from {date}',
    'opp.count': ['{n} listing', '{n} listings'],
    'opp.none': 'no listings',
    'opp.place': 'Location to be confirmed',
    'opp.rent': '{amount}/month excl. charges',
    'opp.sale': 'sale price {amount}',
    'opp.confirm': 'Availability and permitted use to be confirmed.',
    'opp.blocked': 'Collection blocked: the previous listing is kept. ',
    'opp.openSearch': 'Open the search on the site ↗',
    'opp.intro': 'A robot collects listings from two websites every morning. It is only a bonus: it is often empty and does not replace searching directly (part 2).',
    'opp.loadError': 'The listings could not be loaded. The links in part 2 still work.'
  },
  ru: {
    'theme.dark': 'Тёмная тема',
    'theme.light': 'Светлая тема',
    'settings.saved': 'Настройки сохранены.',
    'dept': 'Департамент {code}',
    'fresh.upToDate': 'Актуально · {date}',
    'fresh.last': 'Последний выпуск: {date}',
    'fresh.unavailable': 'Недоступно',
    'search.freshness': 'Последний выпуск BODACC: {date}',
    'search.freshOk': ' · источник актуален.',
    'search.freshOld': ' · публикаций нет уже {days} дн., проверьте на bodacc.fr.',
    'search.freshError': 'BODACC сейчас недоступен: поиск может не сработать.',
    'search.checking': 'Последний выпуск BODACC: проверка…',
    'info.tag': 'Официальные юридические объявления (BODACC, запрос в реальном времени). Процедура банкротства — это повод связаться, а не объявление о продаже или свободное помещение.',
    'naf.summaryAll': 'все виды деятельности',
    'naf.codes': ['выбран {n} код', 'выбрано {n} кода', 'выбрано {n} кодов'],
    'naf.disabled': 'Фильтр NAF отключён: показаны все виды деятельности.',
    'naf.kept': ['{n} компания с выбранными видами деятельности из {scanned} просмотренных объявлений', '{n} компании с выбранными видами деятельности из {scanned} просмотренных объявлений', '{n} компаний с выбранными видами деятельности из {scanned} просмотренных объявлений'],
    'naf.capped': ' (последние {max} из {total}: сузьте даты, чтобы заглянуть дальше)',
    'naf.pending': [' Проверяется ещё {n} код NAF: список дополняется.', ' Проверяются ещё {n} кода NAF: список дополняется.', ' Проверяются ещё {n} кодов NAF: список дополняется.'],
    'table.pending': 'Проверка кодов NAF: результаты появляются по мере готовности…',
    'table.empty': 'Нет объявлений, соответствующих вашему поиску.',
    'table.error': 'Не удалось подключиться к API BODACC.',
    'table.reload': 'Перезагрузить страницу',
    'opp.geolocaux': 'Geolocaux · помещения в аренду в Нёйи',
    'opp.bpifrance': 'Bpifrance · «био»-бизнесы в департаменте 92',
    'opp.error': 'Сбор не удался · данные от {date}',
    'opp.errorNever': 'Сбор не удался',
    'opp.never': 'Ещё не собиралось',
    'opp.old': 'Устарело · данные от {date}',
    'opp.fresh': 'Данные от {date}',
    'opp.count': ['{n} объявление', '{n} объявления', '{n} объявлений'],
    'opp.none': 'объявлений нет',
    'opp.place': 'Местоположение уточняется',
    'opp.rent': '{amount}/мес. без коммунальных платежей',
    'opp.sale': 'цена продажи {amount}',
    'opp.confirm': 'Доступность и разрешённый вид деятельности нужно уточнить.',
    'opp.blocked': 'Сбор заблокирован: сохранены предыдущие данные. ',
    'opp.openSearch': 'Открыть поиск на сайте ↗',
    'opp.intro': 'Каждое утро робот собирает объявления с двух сайтов. Это лишь дополнение: список часто пуст и не заменяет самостоятельный поиск (часть 2).',
    'opp.loadError': 'Не удалось загрузить объявления. Ссылки из части 2 работают.'
  }
};

// t('clé', { n, ... }) : texte dans la langue choisie, repli sur le français.
// Une valeur tableau est une liste de formes plurielles, choisie avec vars.n.
export function t(key, vars = {}, fallback) {
  let value = STRINGS[lang][key] ?? STRINGS.fr[key] ?? fallback ?? key;
  if (Array.isArray(value)) {
    const forms = STRINGS[lang][key] ? value : STRINGS.fr[key];
    value = plural(vars.n ?? 0, forms);
  }
  return value.replace(/\{(\w+)\}/g, (_, name) => (name in vars ? (typeof vars[name] === 'number' ? fmt(vars[name]) : vars[name]) : ''));
}

// Libellés NAF du filtre : traduits si disponibles, sinon le libellé français.
export function nafLabel(kind, id, fallback) {
  const table = lang === 'en' ? NAF_EN : lang === 'ru' ? NAF_RU : null;
  return table?.[kind]?.[id] ?? fallback;
}

const NAF_EN = {
  group: {
    'alimentation-generale': 'General food stores',
    'alimentation-specialisee': 'Specialist food stores',
    'artisans-bouche': 'Craft food shops',
    'boutiques': 'Non-food shops',
    'restauration': 'Cafés and restaurants'
  },
  code: {
    '47.11B': 'General grocery store (épicerie)', '47.11C': 'Convenience stores', '47.11A': 'Frozen food', '47.11D': 'Supermarkets', '47.11E': 'Multi-store outlets',
    '47.29Z': 'Other specialist food stores (organic, bulk, delicatessen…)', '47.21Z': 'Fruit and vegetables', '47.22Z': 'Butcher, meat', '47.23Z': 'Fishmonger', '47.24Z': 'Bread, pastry, confectionery', '47.25Z': 'Drinks, wine shop', '47.81Z': 'Food on market stalls',
    '10.71C': 'Bakery, bakery-pastry', '10.71D': 'Pastry shop', '10.13B': 'Charcuterie (delicatessen meats)',
    '47.19B': 'General goods (bazaar, concept store)', '47.71Z': 'Clothing', '47.72A': 'Footwear', '47.72B': 'Leather goods', '47.75Z': 'Perfume, beauty', '47.76Z': 'Flowers, plants, pet shop', '47.77Z': 'Watches, jewellery', '47.78C': 'Other specialist shops', '47.79Z': 'Second-hand goods', '47.51Z': 'Textiles', '47.59B': 'Household goods', '47.61Z': 'Bookshop', '47.62Z': 'Newsagent, stationery', '47.64Z': 'Sports goods', '47.65Z': 'Games and toys',
    '56.10A': 'Traditional restaurant', '56.10C': 'Fast food', '56.10B': 'Cafeterias, self-service', '56.30Z': 'Bars and cafés'
  }
};

const NAF_RU = {
  group: {
    'alimentation-generale': 'Продукты общего ассортимента',
    'alimentation-specialisee': 'Специализированные продукты',
    'artisans-bouche': 'Ремесленники с магазином',
    'boutiques': 'Непродовольственные магазины',
    'restauration': 'Кафе и рестораны'
  },
  code: {
    '47.11B': 'Продуктовый магазин (épicerie)', '47.11C': 'Магазины у дома', '47.11A': 'Замороженные продукты', '47.11D': 'Супермаркеты', '47.11E': 'Многопрофильные магазины',
    '47.29Z': 'Прочие специализированные продукты (био, развес, деликатесы…)', '47.21Z': 'Фрукты и овощи', '47.22Z': 'Мясная лавка', '47.23Z': 'Рыбный магазин', '47.24Z': 'Хлеб, выпечка, кондитерские изделия', '47.25Z': 'Напитки, винный магазин', '47.81Z': 'Продукты на рынках',
    '10.71C': 'Пекарня, пекарня-кондитерская', '10.71D': 'Кондитерская', '10.13B': 'Колбасная лавка (charcuterie)',
    '47.19B': 'Магазин широкого профиля (базар, концепт-стор)', '47.71Z': 'Одежда', '47.72A': 'Обувь', '47.72B': 'Кожгалантерея', '47.75Z': 'Парфюмерия, косметика', '47.76Z': 'Цветы, растения, зоотовары', '47.77Z': 'Часы, ювелирные изделия', '47.78C': 'Прочие специализированные магазины', '47.79Z': 'Товары б/у', '47.51Z': 'Текстиль', '47.59B': 'Товары для дома', '47.61Z': 'Книжный магазин', '47.62Z': 'Пресса, канцтовары', '47.64Z': 'Спорттовары', '47.65Z': 'Игры и игрушки',
    '56.10A': 'Традиционный ресторан', '56.10C': 'Фастфуд', '56.10B': 'Кафетерии, самообслуживание', '56.30Z': 'Бары и кафе'
  }
};

// Textes fixes du HTML : [sélecteur, propriété, valeur].
function applyStatic() {
  document.documentElement.lang = lang;
  const entries = lang === 'en' ? STATIC_EN : lang === 'ru' ? STATIC_RU : [];
  for (const [selector, prop, value] of entries) {
    if (selector === 'title') { document.title = value; continue; }
    const elements = document.querySelectorAll(selector);
    if (!elements.length) console.warn('i18n : sélecteur introuvable', selector);
    elements.forEach(el => {
      if (prop === 'html') el.innerHTML = value;
      else if (prop === 'text') el.textContent = value;
      else el.setAttribute(prop, value);
    });
  }
}

function setupSwitcher() {
  document.querySelectorAll('[data-lang]').forEach(btn => {
    const active = btn.dataset.lang === lang;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
    btn.addEventListener('click', () => {
      if (btn.dataset.lang === lang) return;
      localStorage.setItem('rebond_lang', btn.dataset.lang);
      const url = new URL(location.href);
      if (btn.dataset.lang === 'fr') url.searchParams.delete('lang');
      else url.searchParams.set('lang', btn.dataset.lang);
      location.assign(url);
    });
  });
}

applyStatic();
setupSwitcher();
