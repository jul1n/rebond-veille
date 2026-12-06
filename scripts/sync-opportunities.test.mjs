import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decodeNuxt,parseGeo,parseBpi} from './sync-opportunities.mjs';
test('references Nuxt : objets, tableaux et false',()=>{
 assert.equal(decodeNuxt([['ShallowReactive',1],{active:2,list:3},false,[4],'x']).active,false);
 assert.deepEqual(decodeNuxt([['ShallowReactive',1],{active:2,list:3},false,[4],'x']).list,['x']);
});
test('Bpifrance : vrai zéro, refus HTTP et HTML modifié',()=>{
 assert.deepEqual(parseBpi('<p>0 annonces d’entreprises à vendre</p>'),[]);
 assert.throws(()=>parseBpi('<h1>Access denied</h1>'));
 assert.throws(()=>parseBpi('<p>3 annonces d’entreprises à vendre</p>'));
});
test('Geolocaux : aucune fausse remise à zéro sur changement de structure',()=>{
 assert.throws(()=>parseGeo('<html>captcha</html>'));
});
test('Bpifrance : prix en milliers et lien sans suivi',()=>{
 const html='<p>1 annonce d’entreprise à vendre</p><div class="annonce-card__content-wrapper"><h3>Boutique bio</h3><a href="/annonce/boutique-bio-123?s=42"></a><div>Prix de cession : 160 K€</div></div>';
 // The production counter uses entreprises even for one result.
 const row=parseBpi(html.replace('d’entreprise','d’entreprises'))[0];
 assert.equal(row.prix_cession_eur,160000);
 assert.equal(row.source_url,'https://reprise-entreprise.bpifrance.fr/annonce/boutique-bio-123');
});
