export function sourceLabel(id) {
  return id === 'geolocaux' ? 'Geolocaux · locaux à Neuilly' : 'Bpifrance · bio dans le 92';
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
      const section=document.createElement('article');section.className='source-card';
      const heading=document.createElement('h3');heading.textContent=sourceLabel(source.id);section.append(heading);
      const info=document.createElement('p');
      const date=source.last_success?new Date(source.last_success).toLocaleString('fr-FR'):'jamais';
      const stale=!source.last_success||Date.now()-Date.parse(source.last_success)>48*3600000;
      info.textContent='Dernier relevé réussi : '+date+(stale?' · À actualiser':'')+
        (source.status==='error'?' · Dernière tentative échouée, relevé précédent conservé.':'');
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
    updated.textContent='Relevés publics ciblés, indépendants des filtres BODACC. « Recharger » relit le dernier JSON publié ; il ne lance pas une collecte chez les sources.';
  } catch(error) {
    updated.textContent='Impossible de charger les relevés. Les liens de recherche restent disponibles.';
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
