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
    for(const source of data.sources) {
      const state=freshness(source);
      const badge=document.getElementById('fresh-'+source.id);
      if(badge){badge.textContent=state.text;badge.className='fresh '+state.cls;}
      const section=document.createElement('article');section.className='source-card';
      const heading=document.createElement('h3');heading.textContent=sourceLabel(source.id);section.append(heading);
      const info=document.createElement('p');
      const tag=document.createElement('span');tag.className='fresh '+state.cls;tag.textContent=state.text;info.append(tag);
      if(source.status==='error')info.append(' Le relevé précédent est conservé ; consultez le site directement.');
      section.append(info);
      if(!source.annonces?.length) {
        const empty=document.createElement('p');
        empty.textContent=source.last_success?'Aucune annonce dans ce relevé ciblé. Cela ne couvre pas toutes les opportunités du marché.':'Collecte indisponible. Consultez la recherche sur le site source.';
        section.append(empty);
      }
      for(const row of source.annonces??[]) {
        const title=document.createElement('h4');title.textContent=row.titre;section.append(title);
        const details=document.createElement('p');
        const money=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n);
        details.textContent=[row.ville??'Localisation à préciser',row.surface_m2!=null?row.surface_m2+' m²':null,
          row.loyer_mensuel_eur!=null?money(row.loyer_mensuel_eur)+'/mois · taxes et charges à vérifier':null,
          row.prix_cession_eur!=null?'Cession : '+money(row.prix_cession_eur):null].filter(Boolean).join(' · ');
        section.append(details);
        const note=document.createElement('p');note.textContent='Disponibilité et activité autorisée à confirmer auprès de l’annonceur.';section.append(note);
        appendLink(section,row.source_url,'Voir l’annonce');
      }
      appendLink(section,source.url,'Ouvrir la recherche source');
      container.append(section);
    }
    updated.textContent='Offres observées en ligne sur deux sites, indépendantes de la recherche BODACC. Le relevé est mis à jour automatiquement chaque matin ; « Recharger » relit le dernier relevé publié.';
  } catch(error) {
    updated.textContent='Impossible de charger les relevés. Les liens de la partie 3 restent disponibles.';
    for(const id of ['geolocaux','bpifrance']){const b=document.getElementById('fresh-'+id);if(b){b.textContent='Indisponible';b.className='fresh is-error';}}
  } finally {button.disabled=false;}
}
function appendLink(parent,href,label) {
  try {
    const url=new URL(href);
    if(url.protocol!=='https:'||!['www.geolocaux.com','reprise-entreprise.bpifrance.fr'].includes(url.hostname))return;
    const link=document.createElement('a');link.href=url.href;link.textContent=label+' ↗';link.target='_blank';link.rel='noopener noreferrer';
    const p=document.createElement('p');p.append(link);parent.append(p);
  } catch {}
}
document.addEventListener('DOMContentLoaded',()=>{
  document.getElementById('btn-reload-opportunities')?.addEventListener('click',loadOpportunities);
  loadOpportunities();
});
