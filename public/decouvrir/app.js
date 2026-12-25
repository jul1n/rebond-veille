import { BOUTIQUES, COMPTAGES, INDEX_NAF, JOURS, MOIS, PROCEDURES, VILLE } from "./donnees.js";
import { NAF_GROUPS, buildWhereClause, extractAdministrator, filterRows, libelleNaf, procedureDe, repond, sirenFromRegistre } from "./regles.js";

const $ = (s) => document.querySelector(s), tous = (s) => [...document.querySelectorAll(s)], racine = document.documentElement;
const reduit = !racine.classList.contains("anime"), form = $("#filtres"), fiche = $("#fiche"), curseur = $("#jour"), DEFAUT = 10;
let jour = 3, base = 3, manuel = false, choisi = DEFAUT, ouverte = false, scene = null, etats = [], retenues = [], avancee = 0, champ = -1, retour = false;
const creer = (nom, props = {}, ...enfants) => { const e = Object.assign(document.createElement(nom), props); e.append(...enfants); return e; };
const s = (n) => (n > 1 ? "s" : ""), fr = (n) => n.toLocaleString("fr-FR"), texteDe = (a) => a.jugement || a.acte, court = (j) => JOURS[j - 1].texte.replace(/^\S+ /, "");
const cleDe = (b) => (b.annonce ? procedureDe(texteDe(b.annonce), b.annonce.familleavis) : "autres");

/* ---- Tri, avec les règles de l'outil ---- */
$("#metiers").append(...NAF_GROUPS.map((g) => creer("label", {}, creer("input", { type: "checkbox", name: "naf", value: g.id, checked: g.preselected }), ` ${g.label}`)),
  creer("label", {}, creer("input", { type: "checkbox", name: "inconnu" }), " Commerces sans code connu"));

function calculer() {
  const d = new FormData(form), groupes = d.getAll("naf"), question = { family: d.get("famille"), city: VILLE, dateEnd: JOURS[jour - 1].iso, procedures: d.getAll("proc") };
  const codes = new Set(NAF_GROUPS.filter((g) => groupes.includes(g.id)).flatMap((g) => Object.keys(g.codes)));
  const reponses = BOUTIQUES.filter((b) => b.annonce && repond(b.annonce, question));
  // Comme dans l'outil : aucun métier coché, aucun tri par métier.
  const gardees = new Set(codes.size ? filterRows(reponses.map((b) => ({ id: b.i, siren: sirenFromRegistre(b.siren) })), INDEX_NAF, codes, d.has("inconnu")).kept.map((r) => r.id) : reponses.map((b) => b.i));
  etats = BOUTIQUES.map((b) => ({ parue: !!b.annonce && b.annonce.jour <= jour, repond: reponses.includes(b), retenue: gardees.has(b.i) }));
  retenues = BOUTIQUES.filter((b) => gardees.has(b.i)).sort((a, b) => b.annonce.jour - a.annonce.jour || a.i - b.i);
  $("#clause").textContent = buildWhereClause(question);
}
function compter(n) {
  const parues = etats.filter((e) => e.parue).length, tri = avancee < 0.25 || avancee > 1.35;
  $("#nombre").textContent = n; $("#compte").textContent = tri ? `retenue${s(n)} sur ${parues}` : `parue${s(n)}`;
}
function actualiser(dire) {
  calculer(); const quand = JOURS[jour - 1].texte, n = retenues.length;
  curseur.value = jour; curseur.setAttribute("aria-valuetext", quand); $("#date").textContent = quand;
  $("#suivant").textContent = jour === JOURS.length ? "Revenir au 2 mars" : "Bulletin suivant";
  if (!scene) compter(n);
  if (dire) annoncer(`${quand} : ${n} annonce${s(n)} retenue${s(n)}.`);
  $("#lignes").replaceChildren(...(n ? retenues.map((b) => {
    const [nom, teinte] = PROCEDURES[cleDe(b)], pastille = creer("i", { className: "pastille" }); pastille.style.background = teinte;
    const bouton = creer("button", { type: "button", className: "lien", textContent: b.nom, onclick: () => { retour = avancee > 0.12; base = Math.max(base, jour, b.annonce.jour); ouvrir(b.i); scrollTo({ top: 0, behavior: reduit ? "auto" : "smooth" }); fiche.focus({ preventScroll: true }); } });
    return creer("tr", {}, creer("td", { textContent: court(b.annonce.jour) }), creer("td", {}, bouton), creer("td", { textContent: b.naf ? `${b.naf} ${libelleNaf(b.naf)}` : "Code inconnu" }), creer("td", {}, pastille, nom), creer("td", { textContent: extractAdministrator(b.annonce.jugement) }));
  }) : [creer("tr", {}, creer("td", { colSpan: 5, textContent: "Aucune annonce ne répond. Cochez un métier de plus, ou avancez dans le mois." }))]));
  scene?.etats(etats); scene && compter(+$("#nombre").textContent);
  if (!ouverte && n && !etats[choisi].retenue) prendre(retenues[0].i); else resumer();
  if (ouverte) remplirFiche();
}
const voix = creer("p", { className: "sr" }); voix.setAttribute("role", "status"); document.body.append(voix);
const annoncer = (t) => { voix.textContent = t; };

/* ---- Lecture d'un texte ---- */
function surligner(brut) {
  const texte = brut.replace(/\s+/g, " "), nom = extractAdministrator(texte), marques = [], proc = /liquidation|redressement|sauvegarde/i.exec(texte), out = [];
  if (proc) marques.push([proc.index, proc[0].length]);
  if (nom !== "—") { const i = texte.toLowerCase().indexOf(nom.toLowerCase()); if (i >= 0) marques.push([i, nom.length]); }
  let fin = 0; for (const [i, l] of marques.sort((a, b) => a[0] - b[0])) { if (i < fin) continue; out.push(texte.slice(fin, i), creer("mark", { textContent: texte.slice(i, i + l) })); fin = i + l; }
  return [...out, texte.slice(fin)];
}
const ESSAIS = [$("#texte").value, "Jugement prononçant l’ouverture d’une procédure de redressement judiciaire, désignant administrateur judiciaire SCP Gabarit, 1 rue de l’Exemple. Date de cessation des paiements le 1er mars.", "Jugement prononçant la clôture de la procédure pour insuffisance d’actif."];
function lire() { const t = $("#texte").value, n = extractAdministrator(t); $("#surligne").replaceChildren(...surligner(t)); $("#lu-proc").textContent = PROCEDURES[procedureDe(t)][0]; $("#lu-nom").textContent = n === "—" ? "Aucun nom repéré" : n; }
$("#texte").oninput = lire; tous("[data-essai]").forEach((b) => { b.onclick = () => { $("#texte").value = ESSAIS[b.dataset.essai]; lire(); }; });

/* ---- Une annonce : fiche, bandes, champs ---- */
function champsDe(b) {
  const a = b.annonce, vente = a.familleavis === "vente", m = extractAdministrator(a.jugement), nature = vente ? null : texteDe(a).split(/, désignant|\. /)[0].replace(/\.$/, "");
  return [
    { cle: "familleavis_lib", valeur: vente ? "Ventes et cessions" : "Procédures collectives", note: "La famille d’annonce. C’est le premier tri de Rebond." },
    { cle: "dateparution", valeur: `${a.dateparution} · annonce n° ${100 + b.i}`, note: "La date de parution. Le compte à rebours des offres et des créances part de là." },
    { cle: "tribunal", valeur: `Greffe du tribunal de commerce de ${VILLE}`, note: "Le greffe qui a envoyé l’annonce." },
    { cle: "commercant · registre", valeur: `${b.nom} · ${b.siren.replace(/(...)(?=.)/g, "$1\u00a0")}`, gros: true, note: "Le commerce et son numéro SIREN. Avec lui, Rebond retrouve le code NAF, donc le métier." },
    vente ? { cle: "acte.descriptif", valeur: a.acte, note: "Pour une vente, le texte de l’acte. L’outil l’affiche dans la fiche." } : { cle: "jugement.nature", valeur: nature, note: "Rebond y cherche « ouverture », puis liquidation, redressement ou sauvegarde." },
    ...(vente ? [] : [{ cle: "jugement.complementJugement", valeur: m === "—" ? "Aucun mandataire désigné." : texteDe(a).slice(nature.length + 2).replace(/^./, (c) => c.toUpperCase()), note: m === "—" ? "Aucun nom à relever ici." : `Le nom à retenir : ${m}. Demandez-lui le bail, le loyer et la date limite.` }]),
  ];
}
let champs = [];
function resumer() { const b = BOUTIQUES[choisi]; if (b.annonce) $("#resume").textContent = `${b.nom} : ${PROCEDURES[cleDe(b)][0].toLowerCase()}, annonce parue le ${court(b.annonce.jour)}.`; }
function prendre(i) {
  choisi = i; resumer(); if (!BOUTIQUES[i].annonce) return scene?.choisir(i, ouverte);
  champs = champsDe(BOUTIQUES[i]); champ = -1; $("#note-champ").textContent = "";
  $("#champs").replaceChildren(...champs.map((c, k) => { const b = creer("button", { type: "button", onclick: () => toucher(k) }, creer("code", { textContent: c.cle }), creer("span", { textContent: c.valeur })); b.setAttribute("aria-pressed", "false"); return b; }));
  scene?.choisir(i, ouverte, champs);
}
function toucher(k) { champ = k === champ ? -1 : k; [...$("#champs").children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === champ))); $("#note-champ").textContent = champ < 0 ? "" : champs[champ].note; scene?.champ(champ); }
tous("[data-pas]").forEach((b) => { b.onclick = () => { if (!retenues.length) return; const k = retenues.findIndex((r) => r.i === choisi); prendre(retenues[(k + +b.dataset.pas + retenues.length) % retenues.length].i); annoncer($("#resume").textContent); }; });

function remplirFiche() {
  const b = BOUTIQUES[choisi], e = etats[choisi], a = b.annonce, fermer = creer("button", { type: "button", className: "fermer", textContent: "Fermer", onclick: () => { fermerFiche(); $("#suivant").focus({ preventScroll: true }); } });
  const contenu = [creer("h2", { id: "fiche-nom", textContent: b.nom }), creer("p", { className: "naf", textContent: b.naf ? `${b.naf} · ${libelleNaf(b.naf)}` : "Code NAF inconnu" })];
  if (!e.parue) contenu.push(creer("p", { textContent: `Rien n’a paru sur ce commerce d’exemple au ${court(jour)}.` }));
  else {
    const [nom, teinte] = PROCEDURES[cleDe(b)], tag = creer("span", { className: "tag", textContent: nom }), m = extractAdministrator(a.jugement); tag.style.background = teinte;
    contenu.push(creer("p", {}, tag, ` parue le ${court(a.jour)}`));
    if (!e.retenue) contenu.push(creer("p", { className: "ecartee", textContent: !e.repond ? "Écartée : ce type d’annonce n’est pas demandé." : b.naf ? "Écartée : ce métier n’est pas coché." : "Écartée : métier inconnu." }));
    contenu.push(creer("p", {}, ...surligner(texteDe(a))));
    if (m !== "—") contenu.push(creer("p", { className: "suite", textContent: `Bail, loyer, date limite : à demander à ${m}.` }));
  }
  fiche.replaceChildren(fermer, ...contenu);
}
function ouvrir(i) { ouverte = true; prendre(i); remplirFiche(); fiche.hidden = false; $("#bulle").hidden = true; }
function fermerFiche() { if (!ouverte) return; ouverte = false; fiche.hidden = true; scene?.choisir(choisi, false); }
addEventListener("keydown", (e) => { if (e.key === "Escape") fermerFiche(); });

/* ---- Le temps ---- */
const allerAu = (j, dire) => { jour = j; if (avancee < 0.05) base = j; else manuel = true; actualiser(dire); };
$("#suivant").onclick = () => allerAu(jour === JOURS.length ? 1 : jour + 1, true);
curseur.oninput = () => allerAu(+curseur.value, false);
document.addEventListener("input", (e) => { if (e.target.form === form) { actualiser(true); } });
form.onsubmit = (e) => e.preventDefault();
tous("[data-tour]").forEach((b) => { b.onclick = () => scene?.tourner(+b.dataset.tour); });

/* ---- Le défilement fait avancer la maquette, dans les deux sens ---- */
const etapes = tous(".etape"), regie = $("#regie");
function defiler() {
  if (reduit) return;
  const y = -$("#recit").getBoundingClientRect().top, H = etapes[1].offsetTop - etapes[0].offsetTop, brut = Math.max(0, Math.min(etapes.length - 1, y / H)), k = Math.floor(brut), t = Math.min(1, Math.max(0, (brut - k - 0.42) / 0.58));
  avancee = Math.min(etapes.length - 1, k + t * t * (3 - 2 * t));
  if (avancee < 0.05) retour = false;
  if (avancee > 0.12 && ouverte && !retour) fermerFiche();
  if (avancee < 0.02) manuel = false;
  if (!manuel) { const j = Math.round(base + (JOURS.length - base) * Math.min(1, avancee / 0.95)); if (j !== jour) { jour = j; actualiser(false); } }
  const cachee = avancee > 3.45; if (regie.inert !== cachee) { regie.inert = cachee; regie.classList.toggle("partie", cachee); }
  scene?.avancer(avancee); if (scene) compter(+$("#nombre").textContent);
}
addEventListener("scroll", defiler, { passive: true }); addEventListener("resize", defiler);

/* ---- Les vrais nombres, en piles de carton ---- */
let serie = "liquidation"; const piles = $("#piles");
piles.replaceChildren(...MOIS.map((m) => creer("li", {}, creer("b"), creer("i"), creer("span", { textContent: m }))));
function empiler() {
  const v = COMPTAGES[serie], total = v.reduce((a, b) => a + b, 0);
  $("#nombres-titre").textContent = `En un an, ${fr(total)} ouvertures de ${serie} sont parues`;
  piles.style.setProperty("--c", PROCEDURES[serie][1]); [...piles.children].forEach((li, i) => { li.children[0].textContent = fr(v[i]); li.style.setProperty("--n", v[i] / 100); });
  tous("[data-serie]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.serie === serie)));
}
tous("[data-serie]").forEach((b) => { b.onclick = () => { serie = b.dataset.serie; empiler(); }; });
if (!reduit) { // les piles montent à mesure qu'elles entrent dans l'écran
  const monter = () => { const r = piles.getBoundingClientRect(), t = (innerHeight * 0.98 - r.top) / (Math.min(r.height, innerHeight * 0.75)); [...piles.children].forEach((li, i) => li.style.setProperty("--t", Math.min(1, Math.max(0, t * 1.7 - i * 0.06)).toFixed(3))); };
  addEventListener("scroll", monter, { passive: true }); monter();
}

/* ---- Thème ---- */
const bouton = $("#theme"), sombre = () => racine.dataset.theme === "sombre";
function peindre() { bouton.textContent = sombre() ? "Thème clair" : "Thème sombre"; $("meta[name=theme-color]").content = sombre() ? "#151b1a" : "#dde5e3"; scene?.theme(sombre()); }
bouton.onclick = () => { if (sombre()) delete racine.dataset.theme; else racine.dataset.theme = "sombre"; try { localStorage.setItem("rebond-decouvrir-theme", sombre() ? "sombre" : "clair"); } catch {} peindre(); };

for (const id of ["theme", "regie", "question", "essais", "pas", "series"]) $("#" + id).hidden = false;
empiler(); prendre(DEFAUT); defiler(); actualiser(false); peindre();

/* ---- La 3D vient après le texte ---- */
const bulle = $("#bulle"), plateau = $("#plateau");
function survoler(i) {
  bulle.hidden = i < 0; if (i < 0) return;
  const b = BOUTIQUES[i], e = etats[i], [x, y] = scene.ecran(i), r = plateau.getBoundingClientRect();
  bulle.textContent = `${b.nom} · ${!e.parue ? "rien de paru" : e.retenue ? "retenue" : "écartée"}`;
  bulle.style.left = `${Math.min(r.width - 130, Math.max(130, x - r.left))}px`; bulle.style.top = `${y - r.top - 58}px`;
}
// La zone de l'écran que les panneaux laissent libre.
function region() {
  const r = plateau.getBoundingClientRect(), cartes = tous(".carte").map((c) => c.offsetHeight), bas = r.height - regie.offsetHeight - 14, memes = (v) => cartes.map(() => v);
  if (reduit) return { x0: 0, x1: r.width, hauts: memes(50), y1: bas, y2: bas };
  return matchMedia("(max-width:899px)").matches ? { x0: 0, x1: r.width, hauts: cartes.map((h) => 56 + h), y1: bas, y2: r.height - 12 } : { x0: 12, x1: r.width - 436, hauts: memes(54), y1: bas, y2: r.height - 24 };
}
requestAnimationFrame(() => setTimeout(async () => {
  try {
    const { creerScene } = await import("./scene.js");
    scene = creerScene($("#scene"), { reduit, region, surSurvol: survoler, surCompte: compter, surChamp: toucher, surChoix: (i) => { if (i < 0 || (ouverte && i === choisi)) fermerFiche(); else if (avancee < 0.12) ouvrir(i); else if (etats[i].retenue) { prendre(i); annoncer($("#resume").textContent); } } });
    scene.commerces(BOUTIQUES.map((b) => ({ lettre: PROCEDURES[cleDe(b)][2], teinte: PROCEDURES[cleDe(b)][1] })));
    scene.theme(sombre()); scene.etats(etats); scene.avancer(avancee); scene.choisir(choisi, ouverte, champs);
    $("#scene").classList.add("prete"); window.__scene = scene;
  } catch (e) { console.info("Maquette 3D indisponible, plan fixe conservé.", e.message); }
}));
