export function sourceLabel(id) {
  return id === 'geolocaux' ? 'Geolocaux · locaux à louer à Neuilly' : 'Bpifrance · fonds « bio » dans le 92';
}

// Relevé quotidien : au-delà de 3 jours, les collectes récentes ont échoué.
const STALE_AFTER_MS = 3 * 24 * 3600000;

// État d'un relevé : à jour, ancien, ou dernière collecte en échec.
export function freshness(source, now = Date.now()) {
  const when = source.last_success ? new Date(source.last_success).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : null;
  if (source.status === 'error') {
    return { cls: 'is-error', text: when ? `Collecte en échec · relevé du ${when}` : 'Collecte en échec' };
  }
  if (!source.last_success) return { cls: 'is-error', text: 'Jamais relevé' };
  const stale = now - Date.parse(source.last_success) > STALE_AFTER_MS;
  return { cls: stale ? 'is-stale' : 'is-fresh', text: stale ? `Ancien · relevé du ${when}` : `Relevé du ${when}` };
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
    const money=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n);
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
      summary.textContent=count?`${count} annonce${count>1?'s':''}`:'aucune annonce';
      head.append(summary);
      item.append(head);
      if(count) {
        const list=document.createElement('ul');
        for(const row of source.annonces) {
          const li=document.createElement('li');
          const details=[row.ville??'Localisation à préciser',row.surface_m2!=null?row.surface_m2+' m²':null,
            row.loyer_mensuel_eur!=null?money(row.loyer_mensuel_eur)+'/mois hors charges':null,
            row.prix_cession_eur!=null?'cession '+money(row.prix_cession_eur):null].filter(Boolean).join(' · ');
          const link=safeLink(row.source_url,row.titre);
          li.append(link??row.titre,' — '+details+'. Disponibilité et activité autorisée à confirmer.');
          list.append(li);
        }
        item.append(list);
      }
      const foot=document.createElement('p');foot.className='bonus-foot';
      if(source.status==='error')foot.append('Collecte bloquée : le relevé précédent est conservé. ');
      const searchLink=safeLink(source.url,'Ouvrir la recherche sur le site ↗');
      if(searchLink)foot.append(searchLink);
      item.append(foot);
      container.append(item);
    }
    updated.textContent='Un robot relève chaque matin les annonces de deux sites. C’est un complément : il est souvent vide et ne remplace pas une recherche directe (partie 2).';
  } catch(error) {
    updated.textContent='Impossible de charger les relevés. Les liens de la partie 3 restent disponibles.';
    for(const id of ['geolocaux','bpifrance']){const b=document.getElementById('fresh-'+id);if(b){b.textContent='Indisponible';b.className='fresh is-error';}}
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
