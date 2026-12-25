// Maquette en carton : 472 bâtiments réels relevés sur OpenStreetMap. L'image n'est recalculée que si quelque chose bouge.
import * as THREE from "./vendor/three.module.min.js";
import { BATIMENTS, EMPLACEMENTS, MURS, RUES } from "./plan.js";

const E = 1 / 80, RELIEF = 1.55 * E, FOCALE = 26, LB = 28.6, PB = 27.4;
const TONS = {
  clair: { carton: "#c79f70", fibre: "#a9804f", rue: "#a77e50", blanc: "#fbfaf6", trait: "#a9a294", ciel: 1.55, sol: "#c9a57c", soleil: 2.1, encre: "#3f2c17", tranche: "#a47a4a", ombre: 0.2 },
  sombre: { carton: "#4d3d2c", fibre: "#3c2f21", rue: "#372b1e", blanc: "#8e918f", trait: "#4a4a46", ciel: 1.1, sol: "#33291e", soleil: 1.5, encre: "#d9c3a4", tranche: "#382b1d", ombre: 0.5 },
};
const POLICE = 'Bahnschrift, "DIN Alternate", "Roboto Condensed", "Arial Narrow", sans-serif';
const alea = (n) => { const s = Math.sin(n * 91.7 + 3.1) * 4375.5; return s - Math.floor(s); };
const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), doux = (v) => { v = borne(v); return v * v * (3 - 2 * v); }, mele = (a, b, t) => a + (b - a) * t;

// Caméra à chaque étape : lacet, plongée, distance (1 = toute la ville), cible en x et z.
const POSES = [[-0.42, 0.74, 0.86, 0, 0.4], [-0.1, 1.2, 0.92, 0, 0], [0.4, 0.8, 0.66, 0, 0.3], [0.95, 0.6, 0.55, 0.2, 0]];

export function creerScene(hote, { reduit, region, surChoix, surSurvol, surChamp, surCompte }) {
  const rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  rendu.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap;
  const el = rendu.domElement; el.setAttribute("aria-hidden", "true");
  const petit = hote.clientWidth < 700, fin = Math.min(8, rendu.capabilities.getMaxAnisotropy());
  const texture = (l, h) => { const c = document.createElement("canvas"); c.width = l; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = fin; return { x: c.getContext("2d"), t, l, h }; };
  const monde = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOCALE, 1, 0.5, 200);
  const ciel = new THREE.HemisphereLight(0xffffff, 0xc9a57c, 1.5), soleil = new THREE.DirectionalLight(0xfff0d8, 2);
  soleil.position.set(-13, 15, 8); soleil.castShadow = true; soleil.shadow.mapSize.setScalar(petit ? 2048 : 4096); soleil.shadow.bias = -0.0004; soleil.shadow.normalBias = 0.015;
  Object.assign(soleil.shadow.camera, { left: -17, right: 17, top: 15, bottom: -15, near: 1, far: 45 });
  monde.add(ciel, soleil);

  /* ---- Les murs montent du plan : chaque sommet connaît son retard ---- */
  const pousse = { value: reduit ? 1 : 0 }, tasse = { value: 1 };
  function levable(m) {
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = pousse; s.uniforms.uH = tasse;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aDep;\nuniform float uT;\nuniform float uH;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat kT = clamp((uT * 1.45 - aDep) / .45, 0., 1.); transformed.y *= uH * max(.004, kT * kT * (3. - 2. * kT) + sin(kT * 3.1416) * .22);");
    };
    m.customProgramCacheKey = () => "levable" + m.type; return m;
  }
  function volume(contours, groupes) { // [hauteur, contour, cours] -> toits et parois
    const pos = [], dep = [], coul = [], traits = [], td = [];
    const pousser = (d, c, ...v) => { pos.push(...v); for (let k = 0; k < v.length / 3; k++) { dep.push(d); coul.push(c, c, c); } };
    for (const [h, ex, cours = []] of contours) {
      const y = h * RELIEF, anneaux = [ex, ...cours].map((a) => { const r = []; for (let i = 0; i < a.length; i += 2) r.push(new THREE.Vector2(a[i] * E, a[i + 1] * E)); return r; });
      const d = borne(Math.hypot(ex[0], ex[1]) / 1000), c = groupes ? 1 : 0.93 + alea(ex[0] + ex[1]) * 0.07;
      if (THREE.ShapeUtils.isClockWise(anneaux[0])) anneaux[0].reverse();
      for (const t of anneaux.slice(1)) if (!THREE.ShapeUtils.isClockWise(t)) t.reverse();
      const tous = anneaux.flat();
      for (const [a, b, e] of THREE.ShapeUtils.triangulateShape(anneaux[0], anneaux.slice(1))) pousser(d, c, tous[a].x, y, tous[a].y, tous[e].x, y, tous[e].y, tous[b].x, y, tous[b].y);
      for (const r of anneaux) r.forEach((p, i) => {
        const q = r[(i + 1) % r.length];
        pousser(d, c, p.x, 0, p.y, p.x, y, p.y, q.x, y, q.y, p.x, 0, p.y, q.x, y, q.y, q.x, 0, q.y);
        traits.push(p.x, y + 0.002, p.y, q.x, y + 0.002, q.y); td.push(d, d);
      });
    }
    const f = (p, d, c) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("aDep", new THREE.Float32BufferAttribute(d, 1)); if (c) { g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); } return g; };
    return { faces: f(pos, dep, coul), aretes: f(traits, td) };
  }
  const carton = levable(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), crayon = levable(new THREE.LineBasicMaterial({ transparent: true, opacity: 0.75 }));
  const profondeur = levable(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }));
  const pris = new Set(EMPLACEMENTS), ville = volume(BATIMENTS.filter((_, i) => !pris.has(i)));
  const enceinte = volume(MURS.flatMap((m) => { const s = []; for (let i = 0; i + 3 < m.length; i += 2) { const [a, b, c, d] = m.slice(i, i + 4), n = Math.hypot(c - a, d - b) || 1, u = ((d - b) / n) * 2.3, v = (-(c - a) / n) * 2.3; s.push([9, [a + u, b + v, c + u, d + v, c - u, d - v, a - u, b - v]]); } return s; }));
  for (const v of [ville, enceinte]) { const m = new THREE.Mesh(v.faces, carton); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = profondeur; m.frustumCulled = false; monde.add(m); }
  const lignes = new THREE.LineSegments(ville.aretes, crayon); lignes.frustumCulled = false; monde.add(lignes);

  /* ---- La planche de carton ondulé ---- */
  const tp = petit ? 2048 : 3072, dessus = texture(tp, Math.round((tp * PB) / LB)), cote = texture(512, 32); cote.t.wrapS = THREE.RepeatWrapping; cote.t.repeat.x = 6;
  const flanc = new THREE.MeshLambertMaterial({ map: cote.t }), planche = new THREE.Mesh(new THREE.BoxGeometry(LB, 0.55, PB), [flanc, flanc, new THREE.MeshLambertMaterial({ map: dessus.t }), flanc, flanc, flanc]);
  planche.position.y = -0.277; planche.receiveShadow = true; monde.add(planche);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShadowMaterial({ opacity: 0.2 })); table.rotation.x = -Math.PI / 2; table.position.y = -0.56; table.receiveShadow = true; monde.add(table);

  /* ---- Les commerces d'exemple ---- */
  const tete = new THREE.SphereGeometry(1, 20, 14), tige = new THREE.CylinderGeometry(0.018, 0.012, 1, 6), acier = new THREE.MeshLambertMaterial({ color: "#59605f" });
  let commerces = [];
  const objets = EMPLACEMENTS.map((n, i) => {
    const b = BATIMENTS[n], v = volume([b], true), mat = levable(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), g = new THREE.Group();
    const m = new THREE.Mesh(v.faces, mat); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = profondeur; m.userData.i = i;
    let x = 0, z = 0; for (let k = 0; k < b[1].length; k += 2) { x += b[1][k]; z += b[1][k + 1]; } x *= (2 * E) / b[1].length; z *= (2 * E) / b[1].length;
    const pin = new THREE.Group(), t = new THREE.Mesh(tige, acier), boule = new THREE.Mesh(tete, new THREE.MeshLambertMaterial()), lettre = texture(96, 96);
    const jeton = new THREE.Sprite(new THREE.SpriteMaterial({ map: lettre.t, depthTest: true })); jeton.userData.i = boule.userData.i = i; t.castShadow = boule.castShadow = true;
    pin.add(t, boule, jeton); pin.position.set(x, b[0] * RELIEF, z); g.add(m, pin); monde.add(g);
    return { g, m, mat, pin, t, boule, jeton, lettre, x, z, h: b[0] * RELIEF, long: 0.75 + alea(i) * 0.55, u: alea(i + 40), f: { v: 0, d: 0 }, p: { v: 0, d: 0 }, lift: { v: 0, d: 0 }, teinte: new THREE.Color(), etat: {} };
  });

  /* ---- L'annonce, en bandes de carton qui se séparent ---- */
  const L = 3.3, dossier = new THREE.Group(), bandes = []; monde.add(dossier);
  let champ = -1, champs = [], choisi = -1, survol = -1;
  function peindreBande(b) {
    const { x, l, h } = b.tex, actif = b.k === champ; x.fillStyle = actif ? "#ffd84d" : "#fffdf8"; x.fillRect(0, 0, l, h);
    x.fillStyle = "#4d5a57"; x.font = "600 34px Consolas, ui-monospace, monospace"; x.textBaseline = "alphabetic"; x.fillText(b.c.cle, 34, 50);
    x.fillStyle = "#1c2321"; const px = b.c.gros ? 62 : 44; x.font = `${b.c.gros ? 700 : 500} ${px}px ${POLICE}`;
    let y = 50 + px * 1.12, l1 = ""; for (const mot of b.c.valeur.split(" ")) { const e = l1 ? `${l1} ${mot}` : mot; if (x.measureText(e).width > l - 68) { x.fillText(l1, 34, y); y += px * 1.16; l1 = mot; } else l1 = e; } x.fillText(l1, 34, y);
    b.tex.t.needsUpdate = true;
  }
  function monter() {
    for (const b of bandes) { dossier.remove(b.m); b.m.geometry.dispose(); b.tex.t.dispose(); b.m.material.forEach((m) => m.dispose()); } bandes.length = 0;
    // Chaque bande prend la hauteur de son texte.
    const m = document.createElement("canvas").getContext("2d");
    for (const c of champs) { const px = c.gros ? 62 : 44; m.font = `${c.gros ? 700 : 500} ${px}px ${POLICE}`; let n = 1, l1 = ""; for (const mot of c.valeur.split(" ")) { const e = l1 ? `${l1} ${mot}` : mot; if (m.measureText(e).width > 892) { n++; l1 = mot; } else l1 = e; } c.haut = Math.round(50 + px * (0.42 + n * 1.16)); }
    let y = 0; const H = champs.reduce((s, c) => s + c.haut, 0) * (L / 960);
    champs.forEach((c, k) => {
      const h = c.haut * (L / 960), tex = texture(960, c.haut), bord = new THREE.MeshLambertMaterial({ color: "#d9c7a8" }), face = new THREE.MeshBasicMaterial({ map: tex.t });
      const m = new THREE.Mesh(new THREE.BoxGeometry(L, h, 0.05), [bord, bord, bord, bord, face, bord]); m.userData.c = k; m.castShadow = true;
      const b = { m, tex, c, k, y: H / 2 - y - h / 2, s: { v: 0, d: 0 } }; y += h; dossier.add(m); bandes.push(b); peindreBande(b);
    });
    dossier.userData.H = H;
  }
  const fil = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(6, 3)), new THREE.LineBasicMaterial({ color: "#1c2321" })); fil.frustumCulled = false; monde.add(fil);

  /* ---- Thème ---- */
  let ton = TONS.clair; const blanc = new THREE.Color(), pale = new THREE.Color();
  function repeindre() {
    const { x, l, h } = dessus, u = l / LB, X = (v) => l / 2 + v * E * u, Y = (v) => h / 2 + v * E * u;
    x.fillStyle = ton.carton; x.fillRect(0, 0, l, h); x.strokeStyle = ton.fibre;
    for (let i = 0; i < 5200; i++) { x.globalAlpha = 0.06 + alea(i) * 0.2; const a = alea(i + 0.3) * l, b = alea(i * 1.7) * h, r = (6 + alea(i * 2.3) * 26) * (l / 3072), t = (alea(i * 3.1) - 0.5) * 1.1; x.beginPath(); x.moveTo(a, b); x.lineTo(a + r * Math.cos(t), b + r * Math.sin(t)); x.stroke(); }
    x.globalAlpha = 1; x.strokeStyle = ton.rue; x.lineCap = x.lineJoin = "round";
    for (const [t, p] of RUES) { x.lineWidth = (t === 2 ? 14 : 8) * E * u; x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(X(p[i]), Y(p[i + 1])); x.stroke(); }
    x.fillStyle = x.strokeStyle = ton.encre; x.textBaseline = "alphabetic"; x.textAlign = "left"; x.font = `600 ${0.85 * u}px ${POLICE}`; x.fillText("Neuf-Brisach", 0.8 * u, h - 1.75 * u);
    x.font = `400 ${0.46 * u}px ${POLICE}`; x.fillText("Bâtiments © contributeurs d’OpenStreetMap", 0.8 * u, h - 1.05 * u);
    const ex = l - 0.9 * u, cent = 2.5 * u; x.lineWidth = 0.06 * u; x.strokeRect(ex - 2 * cent, h - 1.3 * u, 2 * cent, 0.24 * u); x.fillRect(ex - 2 * cent, h - 1.3 * u, cent, 0.24 * u); x.textAlign = "right"; x.fillText("200 m", ex, h - 1.55 * u);
    x.save(); x.translate(l - 1.5 * u, 1.9 * u); x.beginPath(); x.moveTo(0, -0.9 * u); x.lineTo(0.32 * u, 0.5 * u); x.lineTo(0, 0.25 * u); x.lineTo(-0.32 * u, 0.5 * u); x.fill(); x.textAlign = "center"; x.fillText("N", 0, 1.05 * u); x.restore();
    dessus.t.needsUpdate = true;
    const c = cote.x; c.fillStyle = ton.tranche; c.fillRect(0, 0, 512, 32); c.strokeStyle = ton.carton; c.lineWidth = 3; c.strokeRect(-5, 2, 522, 28); c.beginPath(); for (let i = 0; i <= 512; i += 2) c.lineTo(i, 16 + Math.sin((i / 512) * Math.PI * 32) * 11); c.stroke(); cote.t.needsUpdate = true;
    carton.color.set(ton.blanc); crayon.color.set(ton.trait); blanc.set(ton.blanc); pale.set(ton.blanc).lerp(new THREE.Color("#8fb3c4"), 0.42);
    ciel.intensity = ton.ciel; ciel.groundColor.set(ton.sol); soleil.intensity = ton.soleil; table.material.opacity = ton.ombre;
  }

  /* ---- Cadrage : la ville reste dans la zone laissée libre par les panneaux ---- */
  const vue = { yaw: 0, pitch: 0, sx: 0, sy: 0, pret: false, a: null }, cible = new THREE.Vector3(), v3 = new THREE.Vector3(), tan = Math.tan((FOCALE * Math.PI) / 360);
  let l = 1, h = 1, zone, dVille = 40, dFeuille = 10, prog = 0;
  function disposer() {
    l = hote.clientWidth; h = hote.clientHeight; if (!l || !h) return;
    zone = region(); const zl = zone.x1 - zone.x0, zh = zone.y1 - zone.hauts[0]; camera.aspect = l / h;
    dVille = Math.max(27.5 / (2 * tan * camera.aspect * (zl / l)), 23 / (2 * tan * (zh / h)));
    rendu.setSize(l, h, false); vue.pret = false; mesurerFeuille(); demander();
  }
  function mesurerFeuille() { if (!zone) return; dFeuille = Math.max((L + 0.9) / (2 * tan * camera.aspect * ((zone.x1 - zone.x0) / l)), ((dossier.userData.H || 3) + 0.7) / (2 * tan * ((zone.y2 - zone.hauts[4]) / h))); }
  function pose(s) { // position voulue pour une avancée s
    const o = objets[Math.max(0, choisi)], feuille = [o.x, o.h + 3.1, o.z], P = POSES.map((p) => [p[0], p[1], p[2] * dVille, p[3], 0.3, p[4], zone.y1]);
    P.push([0.5, 0.3, dFeuille, ...feuille, zone.y2], [0.02, 0.34, dFeuille * 1.16 * Math.max(1, (zone.y2 - zone.hauts[4]) / (zone.y2 - zone.hauts[5])), feuille[0], feuille[1], feuille[2] + 0.5, zone.y2], [0, 1.5, dVille * 1.02, 0, 0, 0, zone.y2]);
    const k = Math.min(P.length - 2, Math.floor(s)), t = s - k; P.forEach((p, j) => p.push(zone.hauts[j])); return P[k].map((v, j) => mele(v, P[k + 1][j], t));
  }

  /* ---- Mouvement ---- */
  let image = 0, avant = 0, visible = true, compte = -1, naissance = reduit ? 1 : 0;
  function montre(o, i) {
    const e = o.etat, s = prog; if (!e.parue) return false;
    if (s < 0.25 + o.u * 0.5) return e.retenue;
    return s < 1.35 + o.u * 0.5 || (e.repond && (s < 2.35 + o.u * 0.5 || e.retenue));
  }
  function dessiner(t) {
    image = 0; if (!zone) return;
    const dt = avant && t - avant < 200 ? Math.min(0.034, (t - avant) / 1000) : 0.016; avant = t; let bouge = false;
    const ressort = (s, but, raideur = 110, frein = 12) => { if (reduit) { s.v = but; return; } for (let k = 0; k < 2; k++) { s.d += ((but - s.v) * raideur - s.d * frein) * dt / 2; s.v += s.d * dt / 2; } if (Math.abs(but - s.v) < 8e-4 && Math.abs(s.d) < 8e-3) { s.v = but; s.d = 0; } else bouge = true; };
    if (naissance < 1) { naissance = Math.min(1, naissance + dt / 2.1); bouge = true; }
    const aplat = doux((prog - 5.1) / 0.85); pousse.value = Math.min(1 - Math.pow(1 - naissance, 2), 1 - aplat); tasse.value = 1 - 0.82 * doux((prog - 3.7) / 0.9);

    // Caméra
    const p = pose(prog), o = objets[choisi], pres = o && prog < 0.5 && ouverte ? 1 - prog * 2 : 0;
    if (pres) { p[0] = mele(p[0], p[0] * 0.6, pres); p[2] = mele(p[2], dVille * 0.36, pres); p[3] = mele(p[3], o.x, pres); p[5] = mele(p[5], o.z, pres); }
    const v = [p[0] + vue.yaw + vue.sx, borne(p[1] + vue.pitch + vue.sy, 0.16, 1.52), ...p.slice(2)];
    if (!vue.pret) { vue.a = [...v]; if (!reduit && naissance < 0.1) { vue.a[0] -= 0.9; vue.a[1] = 1.4; vue.a[2] *= 1.25; } vue.pret = true; }
    const k = reduit ? 1 : 1 - Math.exp(-dt * (naissance < 1 ? 2.6 : 7));
    v.forEach((but, j) => { const e = but - vue.a[j]; if (Math.abs(e) < 5e-4) vue.a[j] = but; else { vue.a[j] += e * k; bouge = true; } });
    const [ya, pi, d, cx, cy, cz, bas, haut0] = vue.a; cible.set(cx, cy, cz);
    camera.position.set(cx + Math.sin(ya) * Math.cos(pi) * d, cy + Math.sin(pi) * d, cz + Math.cos(ya) * Math.cos(pi) * d); camera.lookAt(cible);
    camera.setViewOffset(l, h, l / 2 - (zone.x0 + zone.x1) / 2, h / 2 - (haut0 + bas) / 2, l, h); camera.updateMatrixWorld();

    // Commerces
    let n = 0; const px = (2 * d * tan) / h, f4 = doux((prog - 3.1) / 0.8) * (1 - doux((prog - 5) / 0.5));
    objets.forEach((o, i) => {
      const m = montre(o, i), vu = naissance > 0.75; if (m) n++;
      ressort(o.f, m && vu ? 1 : 0, 100, 13); ressort(o.p, o.etat.parue && vu ? 1 : 0, 90, 11);
      ressort(o.lift, (i === choisi && (ouverte || f4 > 0.3)) ? 0.35 : i === survol ? 0.16 : 0, 150, 14);
      const f = borne(o.f.v); o.mat.color.copy(o.etat.parue ? pale : blanc).lerp(o.teinte, f); o.mat.emissive.copy(o.teinte).multiplyScalar(f * 0.22);
      o.m.position.y = o.lift.v + f * 0.05; const plat = pousse.value;
      const r = (petit ? 8.5 : 12) * px * (0.42 + 0.58 * borne(o.f.v, 0, 1.3)) * (i === survol ? 1.25 : 1), haut = Math.max(0.05, o.long * (0.45 + 0.55 * f)) * mele(1, d / dVille, 0.6);
      o.pin.visible = o.p.v > 0.02 && plat > 0.05 && (i === choisi || f4 < 0.98); o.pin.position.y = o.h * plat * tasse.value + o.lift.v + (1 - o.p.v) * 5; const ech = plat * (i === choisi ? 1 : 1 - f4); o.pin.scale.setScalar(Math.max(0.001, ech));
      o.t.scale.set(r * 9, haut, r * 9); o.t.position.y = haut / 2 - 0.03; o.boule.scale.setScalar(r); o.boule.position.y = o.jeton.position.y = haut + r * 0.8;
      o.boule.material.color.copy(GRIS).lerp(o.teinte, f); o.jeton.visible = f > 0.5; o.jeton.scale.setScalar(r * 1.75);
      // la lettre passe devant la boule, vers la caméra
      v3.copy(camera.position).sub(o.pin.position).normalize(); o.jeton.position.set(v3.x * r * 1.5, haut + r * 0.8 + v3.y * r * 1.5, v3.z * r * 1.5);
    });
    if (n !== compte) { compte = n; surCompte(n); }

    // Annonce
    const c = objets[Math.max(0, choisi)], sort = doux((prog - 3.25) / 0.7) * (1 - doux((prog - 5.05) / 0.5)), ecl = doux((prog - 4.2) / 0.75);
    dossier.visible = fil.visible = sort > 0.004;
    if (dossier.visible) {
      dossier.position.set(c.x, mele(c.h, c.h + 3.1, sort), c.z); dossier.rotation.set(-0.3 * (1 - ecl * 0.4), 0.5 * (1 - ecl * 0.35), 0, "YXZ"); dossier.scale.setScalar(Math.max(0.01, sort));
      const milieu = (bandes.length - 1) / 2;
      bandes.forEach((b, k) => { ressort(b.s, b.k === champ ? 1 : 0, 140, 15); b.m.position.set(b.s.v * 0.12 + ecl * (k % 2 ? 0.16 : -0.16), b.y + ecl * (milieu - k) * 0.13, ecl * (k - milieu) * 0.42 + b.s.v * 0.35); });
      const a = fil.geometry.attributes.position; a.setXYZ(0, c.x, c.h * tasse.value, c.z); a.setXYZ(1, dossier.position.x, dossier.position.y - ((dossier.userData.H || 3) / 2) * sort, dossier.position.z); a.needsUpdate = true;
    }
    rendu.render(monde, camera); if (bouge) demander();
  }
  const GRIS = new THREE.Color("#7f8886"); let ouverte = false;
  const demander = () => { if (!image && visible && !document.hidden) image = requestAnimationFrame(dessiner); };

  /* ---- Souris et doigt ---- */
  const rayon = new THREE.Raycaster(), point = new THREE.Vector2(); let prise = null;
  function viser(e) {
    const r = el.getBoundingClientRect(); point.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); rayon.setFromCamera(point, camera);
    if (dossier.visible && prog > 3.6) { const b = rayon.intersectObjects(bandes.map((b) => b.m))[0]; return b ? { c: b.object.userData.c } : {}; }
    if (prog > 5) return {};
    // Une épingle est petite : on accepte le doigt posé à côté.
    let i = -1, mieux = e.pointerType === "touch" ? 26 : 17; objets.forEach((o, k) => { if (!o.etat.parue) return; v3.copy(o.boule.position).add(o.pin.position).project(camera); const q = Math.hypot(((v3.x - point.x) * r.width) / 2, ((v3.y - point.y) * r.height) / 2); if (q < mieux) { mieux = q; i = k; } });
    if (i < 0) i = rayon.intersectObjects(objets.map((o) => o.m))[0]?.object.userData.i ?? -1;
    return { i };
  }
  el.addEventListener("pointerdown", (e) => { prise = { x: e.clientX, y: e.clientY, yaw: vue.yaw, pitch: vue.pitch, loin: false }; el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", (e) => {
    if (prise) {
      const dx = e.clientX - prise.x, dy = e.clientY - prise.y; if (Math.hypot(dx, dy) > 6) prise.loin = true;
      if (prise.loin) { vue.yaw = prise.yaw - dx * 0.005; if (e.pointerType !== "touch") vue.pitch = borne(prise.pitch + dy * 0.004, -0.6, 0.6); survol = -1; surSurvol(-1); el.style.cursor = "grabbing"; demander(); }
      return;
    }
    if (e.pointerType === "touch") return;
    const { i = -1, c = -1 } = viser(e); survol = i; el.style.cursor = i >= 0 || c >= 0 ? "pointer" : "grab"; surSurvol(i);
    if (!reduit) { vue.sx = point.x * -0.05; vue.sy = point.y * 0.03; } demander();
  });
  el.addEventListener("pointerup", (e) => { if (prise && !prise.loin) { const { i, c } = viser(e); if (c >= 0) surChamp(c); else if (i !== undefined) surChoix(i); } prise = null; el.style.cursor = ""; });
  el.addEventListener("pointercancel", () => { prise = null; });
  el.addEventListener("pointerleave", () => { survol = -1; vue.sx = vue.sy = 0; surSurvol(-1); demander(); });

  new ResizeObserver(disposer).observe(hote);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; demander(); }).observe(hote);
  document.addEventListener("visibilitychange", demander);
  hote.append(el); repeindre();

  return {
    // lettres : [{ lettre, teinte }] pour chaque commerce, une seule fois.
    commerces(liste) { commerces = liste; objets.forEach((o, i) => { const { lettre, teinte } = commerces[i]; o.teinte.set(teinte); const { x } = o.lettre; x.clearRect(0, 0, 96, 96); x.fillStyle = "#fff"; x.font = `700 74px ${POLICE}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(lettre, 48, 52); o.lettre.t.needsUpdate = true; }); },
    etats(liste) { liste.forEach((e, i) => { objets[i].etat = e; }); demander(); },
    // Chaque étape retrouve son cadrage d’origine.
    avancer(s) { if (Math.round(s) !== Math.round(prog)) vue.yaw = vue.pitch = 0; prog = s; demander(); },
    choisir(i, voir, liste) { if (i >= 0) choisi = i; ouverte = voir; if (liste) { champs = liste; monter(); mesurerFeuille(); } demander(); },
    champ(k) { champ = k; bandes.forEach(peindreBande); demander(); },
    tourner(pas) { vue.yaw += pas; demander(); },
    theme(sombre) { ton = sombre ? TONS.sombre : TONS.clair; repeindre(); demander(); },
    ecran(i) { const o = objets[i]; v3.copy(o.boule.position).add(o.pin.position).project(camera); const r = el.getBoundingClientRect(); return [r.left + ((v3.x + 1) / 2) * r.width, r.top + ((1 - v3.y) / 2) * r.height]; },
    recadrer: disposer, dessine: () => image !== 0,
  };
}
