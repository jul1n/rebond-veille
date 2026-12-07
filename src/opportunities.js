import { t, locale } from './i18n.js';

export function sourceLabel(id) {
  return t(id === 'geolocaux' ? 'opp.geolocaux' : 'opp.bpifrance');
}

// Relevé quotidien : au-delà de 3 jours, les collectes récentes ont échoué.
const STALE_AFTER_MS = 3 * 24 * 3600000;

// État d'un relevé : à jour, ancien, ou dernière collecte en échec.
export function freshness(source, now = Date.now()) {
  const when = source.last_success ? new Date(source.last_success).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) : null;
  if (source.status === 'error') {
    return { cls: 'is-error', text: when ? t('opp.error', { date: when }) : t('opp.errorNever') };
  }
  if (!source.last_success) return { cls: 'is-error', text: t('opp.never') };
  const stale = now - Date.parse(source.last_success) > STALE_AFTER_MS;
  return { cls: stale ? 'is-stale' : 'is-fresh', text: t(stale ? 'opp.old' : 'opp.fresh', { date: when }) };
}
export async function loadOpportunities() {
  const container=document.getElementById('opportunities-list');
  const updated=document.getElementById('opportunities-updated');
  const button=document.getElementById('btn-reload-opportunities');
  if(!container)return;
  button.disabled=true;
  try {
    const res=await fetch(import.meta.env.BASE_URL+'data/opportunities.json',{cache:'no-store'});
    if(!res.ok)throw Error('HTTP '+res.status);
    const data=await res.json();
    if(data.schema_version!==1||!Array.isArray(data.sources))throw Error('Format inconnu');
    container.replaceChildren();
    const money=n=>new Intl.NumberFormat(locale,{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n);
    for(const source of data.sources) {
      const state=freshness(source);
      const badge=document.getElementById('fresh-'+source.id);
      if(badge){badge.textContent=state.text;badge.className='fresh '+state.cls;}
      const item=document.createElement('li');item.className='bonus-source';
      const head=document.createElement('div');head.className='bonus-head';
      const name=document.createElement('strong');name.textContent=sourceLabel(source.id);
      const tag=document.createElement('span');tag.className='fresh '+state.cls;tag.textContent=state.text;
      head.append(name,tag);
      const count=(source.annonces??[]).length;
      const summary=document.createElement('span');summary.className='bonus-count';
      summary.textContent=count?t('opp.count',{n:count}):t('opp.none');
      head.append(summary);
      item.append(head);
      if(count) {
        const list=document.createElement('ul');
        for(const row of source.annonces) {
          const li=document.createElement('li');
          const details=[row.ville??t('opp.place'),row.surface_m2!=null?row.surface_m2+' m²':null,
            row.loyer_mensuel_eur!=null?t('opp.rent',{amount:money(row.loyer_mensuel_eur)}):null,
            row.prix_cession_eur!=null?t('opp.sale',{amount:money(row.prix_cession_eur)}):null].filter(Boolean).join(' · ');
          const link=safeLink(row.source_url,row.titre);
          li.append(link??row.titre,' — '+details+'. '+t('opp.confirm'));
          list.append(li);
        }
        item.append(list);
      }
      const foot=document.createElement('p');foot.className='bonus-foot';
      if(source.status==='error')foot.append(t('opp.blocked'));
      const searchLink=safeLink(source.url,t('opp.openSearch'));
      if(searchLink)foot.append(searchLink);
      item.append(foot);
      container.append(item);
    }
    updated.textContent=t('opp.intro');
  } catch(error) {
    updated.textContent=t('opp.loadError');
    for(const id of ['geolocaux','bpifrance']){const b=document.getElementById('fresh-'+id);if(b){b.textContent=t('fresh.unavailable');b.className='fresh is-error';}}
  } finally {button.disabled=false;}
}
function safeLink(href,label) {
  try {
    const url=new URL(href);
    if(url.protocol!=='https:'||!['www.geolocaux.com','reprise-entreprise.bpifrance.fr'].includes(url.hostname))return null;
    const link=document.createElement('a');link.href=url.href;link.textContent=label;link.target='_blank';link.rel='noopener noreferrer';
    return link;
  } catch {return null;}
}
document.addEventListener('DOMContentLoaded',()=>{
  document.getElementById('btn-reload-opportunities')?.addEventListener('click',loadOpportunities);
  loadOpportunities();
});
