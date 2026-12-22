import {readFile, writeFile, mkdir, rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

export const GEO_URL='https://www.geolocaux.com/location/local-commercial/neuilly-sur-seine-92200/';
export const BPI_URL='https://reprise-entreprise.bpifrance.fr/recherche?sorts=Trier-par-recent-desc&searchText=bio&locationList%5B%5D=d-92&transfertPrice=0%3B5000&turnover=0%3B20000&employeesCount=0%3B200';
const output=new URL('../public/data/opportunities.json',import.meta.url);

export function decodeNuxt(a, start=0) {
  const seen=new Map();
  function d(i) {
    if(i===-1)return undefined;
    if(!Number.isInteger(i)||i<0||i>=a.length)throw Error('Référence JSON inattendue');
    if(seen.has(i))return seen.get(i);
    const v=a[i];
    if(v===null||typeof v!=='object')return v;
    if(Array.isArray(v)&&typeof v[0]==='string') {
      if(!['ShallowReactive','Reactive','Ref','ShallowRef'].includes(v[0]))throw Error('Type Nuxt inconnu');
      return d(v[1]);
    }
    const out=Array.isArray(v)?[]:Object.create(null);seen.set(i,out);
    for(const [k,n] of Object.entries(v))out[k]=d(n);
    return out;
  }
  return d(start);
}
export function parseGeo(html) {
  const scripts=[...html.matchAll(/<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const raw=scripts.find(m=>m[1].includes('listing-annonces'));
  if(!raw)throw Error('Données Geolocaux absentes : dernière collecte conservée');
  const a=JSON.parse(raw[1]);
  const root=typeof a[0][0]==='string'?a[a[0][1]]:a[0];
  const rootData=a[root.data];
  const data=Array.isArray(rootData)?a[rootData[1]]:rootData;
  const listRef=Object.entries(data).find(([key])=>key.startsWith('listing-annonces:'))?.[1];
  const list=Number.isInteger(listRef)?decodeNuxt(a,listRef):null;
  if(!list||!Array.isArray(list.annonces)||!Number.isInteger(list.count))throw Error('Structure Geolocaux modifiée');
  if(list.count!==list.annonces.length)throw Error('Résultats Geolocaux incomplets : pagination à traiter');
  return list.annonces.filter(a=>!a.expired).map(a=>{
    if(!a.id||!a.url||!a.titre||!Number.isFinite(a.surface))throw Error('Annonce Geolocaux invalide');
    const url=new URL(a.url,GEO_URL);
    if(url.origin!=='https://www.geolocaux.com')throw Error('Lien source inattendu');
    return {source:'geolocaux',source_id:String(a.id),source_url:url.href,titre:a.titre,
      type_opportunite:'location_local',ville:'Neuilly-sur-Seine',departement:'92',surface_m2:a.surface,
      loyer_mensuel_eur:Number.isFinite(a.tarif_mensuel_ou_global)?a.tarif_mensuel_ou_global:null,
      taxes_charges:null,reference:a.reference??null,agence:a.partenaire_name??null,
      activite_bio_confirmee:false,statut:'observe_en_ligne'};
  });
}
export function text(html) {
  return html.replace(/<[^>]+>/g,' ').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)))
    .replace(/&nbsp;|&#xA0;/gi,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"')
    .replace(/&#039;|&apos;/g,"'").replace(/\s+/g,' ').trim();
}
export function parseBpi(html) {
  const plain=text(html), count=plain.match(/([\d\s]+) annonces? d['’]entreprises à vendre/i);
  if(!count)throw Error('Compteur Bpifrance absent : collecte précédente conservée');
  const total=Number(count[1].replace(/\s/g,''));
  if(total===0)return [];
  // Only cards present in this targeted result page; do not infer availability elsewhere.
  const starts=[...html.matchAll(/<div\b[^>]*class=["'][^"']*annonce-card__content-wrapper[^"']*["'][^>]*>/gi)];
  if(!starts.length)throw Error('Cartes Bpifrance absentes');
  const records=starts.map(m=>{
    const rest=html.slice(m.index+m[0].length);let depth=1,end=-1;
    for(const t of rest.matchAll(/<\/?div\b[^>]*>/gi)){depth+=t[0].startsWith('</')?-1:1;if(!depth){end=t.index;break;}}
    if(end<0)throw Error('Carte HTML incomplète');
    const card=rest.slice(0,end), value=text(card);
    const path=card.match(/href=["']([^"']*\/annonce\/[^"']+)["']/i)?.[1];
    if(!path)throw Error('Lien Bpifrance absent');
    const url=new URL(path,BPI_URL);url.search='';
    if(url.origin!=='https://reprise-entreprise.bpifrance.fr')throw Error('Lien Bpifrance inattendu');
    const id=url.pathname.match(/-(\d+)$/)?.[1];
    const titleMatch=card.match(/<(?:h[1-6])\b[^>]*>([\s\S]*?)<\/(?:h[1-6])>/i);
    // Keep source text when the site's title markup changes; never invent a title.
    const price=value.match(/Prix de cession\s*:\s*([\d\s,.]+)\s*K€/i);
    return {source:'bpifrance',source_id:id,source_url:url.href,
      titre:titleMatch?text(titleMatch[1]):'Commerce bio — voir la fiche source',
      type_opportunite:'cession_commerce_a_preciser',ville:null,departement:'92',
      prix_cession_eur:price?Number(price[1].replace(/\s/g,'').replace(',','.'))*1000:null,
      activite_bio_confirmee:false,statut:'observe_en_ligne'};
  });
  if(total!==records.length)throw Error('Résultats Bpifrance incomplets : pagination à traiter');
  return records;
}
// Date à laquelle chaque annonce a été vue pour la première fois : c'est elle qui rend une annonce « nouvelle » dans le flux RSS.
export function keepFirstSeen(rows, old, now) {
  const known=new Map((old?.annonces??[]).map(a=>[a.source_id,a.first_seen??old.last_success??now]));
  return rows.map(a=>({...a,first_seen:known.get(a.source_id)??now}));
}
async function get(url) {
  const res=await fetch(url,{signal:AbortSignal.timeout(30000),headers:{'User-Agent':'Rebond-Veille/1.0'}});
  if(!res.ok)throw Error('HTTP '+res.status);
  return res.text();
}
export async function sync() {
  let previous={sources:[]};try{previous=JSON.parse(await readFile(output,'utf8'));}catch{}
  const sources=[];let failures=0;
  for(const [id,url,parse,scope] of [
    ['geolocaux',GEO_URL,parseGeo,'Locaux commerciaux à louer à Neuilly-sur-Seine'],
    ['bpifrance',BPI_URL,parseBpi,'Mot-clé bio · Hauts-de-Seine · plafonds du formulaire source']
  ]) {
    const attempt=new Date().toISOString();
    const old=previous.sources.find(s=>s.id===id);
    try {const annonces=keepFirstSeen(parse(await get(url)),old,attempt);sources.push({id,url,scope,last_success:attempt,last_attempt:attempt,status:'ok',annonces});}
    catch(error) {
      failures++;
      sources.push({...old,id,url,scope,last_attempt:attempt,last_success:old?.last_success??null,status:'error',error:error.message,annonces:old?.annonces??[]});
      console.error(id+': '+error.message);
    }
  }
  const data={schema_version:1,generated_at:new Date().toISOString(),sources};
  await mkdir(new URL('../public/data/',import.meta.url),{recursive:true});
  const temp=fileURLToPath(output)+'.tmp';await writeFile(temp,JSON.stringify(data,null,2)+'\n');await rename(temp,output);
  if(failures)process.exitCode=1;
  return data;
}
if(process.argv[1]===fileURLToPath(import.meta.url))await sync();
