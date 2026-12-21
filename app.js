{
const CFG = window.GIONO_CONFIG || {};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const COLORS = ['#3F7A45', '#B08A2E', '#4D6FA0', '#9A5B4B', '#6E5C93', '#3F8F8A'];
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BASE = new URL('./', location.href).href;
const q = new URLSearchParams(location.search);

const S = { journal: [], all: [], by: {}, kids: {}, roots: [], color: {}, filter: '', demo: !CFG.apiUrl, from: null, mere: false, geo: null, abroad: false };

const fmtDate = d => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er '); };
const place = p => esc(p.ville) + (p.pays && p.pays !== 'France' ? ', ' + esc(p.pays) : '');
const rootOf = p => S.by[p.lignee] || p;
const genLabel = g => g === 0 ? 'plante mère' : g === 1 ? '1re génération' : g + 'e génération';
const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const fmtJour = s => s ? fmtDate(s + 'T12:00:00') : '';
function age(naissance) {
  if (!naissance) return '';
  const [y, m, d] = naissance.split('-').map(Number), n = new Date();
  let mois = (n.getFullYear() - y) * 12 + (n.getMonth() + 1 - m) - (n.getDate() < d ? 1 : 0);
  if (mois < 1) { const j = Math.max(0, Math.round((n - new Date(y, m - 1, d)) / 864e5)); return j <= 1 ? 'née ' + (j ? 'hier' : 'aujourd\'hui') : j + ' jours'; }
  const a = Math.floor(mois / 12), r = mois % 12;
  if (!a) return r + ' mois';
  return a + (a > 1 ? ' ans' : ' an') + (r ? ' et ' + r + ' mois' : '');
}


/* ─── données ─── */
function setData(list) {
  S.all = list.filter(p => p && p.code && isFinite(p.lat) && isFinite(p.lng));
  S.by = {}; S.kids = {}; S.desc = {};
  S.all.forEach(p => { S.by[p.code] = p; p.lignee = p.lignee || p.code; });
  // Parent écrit à la main avec le nom de la plante au lieu de son code : on retrouve le code
  S.all.forEach(p => { if (p.parent && !S.by[p.parent]) { const m = S.all.find(q => q !== p && norm(q.nom) === norm(p.parent)); p.parent = m ? m.code : null; } });
  // Famille et génération recalculées depuis la chaîne des parents
  S.all.forEach(p => { let r = p, g = 0; while (r.parent && S.by[r.parent] && g < 50) { r = S.by[r.parent]; g++; } p.lignee = r.code; p.generation = g; });
  S.all.forEach(p => { if (p.parent && S.by[p.parent]) (S.kids[p.parent] ||= []).push(p); });
  Object.values(S.kids).forEach(k => k.sort((a, b) => String(a.date).localeCompare(String(b.date))));
  S.roots = S.all.filter(p => !p.parent).sort((a, b) => countDesc(b.code) - countDesc(a.code));
  S.color = {};
  [...S.roots].sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach((r, i) => S.color[r.code] = COLORS[i % COLORS.length]);
}
function setNouvelles(list) {
  S.nouvelles = {};
  list.forEach(n => { if (n && n.code) (S.nouvelles[n.code] ||= []).push(n); });
  Object.values(S.nouvelles).forEach(l => l.sort((a, b) => String(b.date).localeCompare(String(a.date))));
}
function countDesc(code) {
  if (S.desc[code] != null) return S.desc[code];
  return S.desc[code] = (S.kids[code] || []).reduce((n, k) => n + 1 + countDesc(k.code), 0);
}
/* ─── médailles ─── */
function descendants(code) {
  const out = [];
  (function go(c, d) { (S.kids[c] || []).forEach(k => { out.push([k, d]); go(k.code, d + 1); }); })(code, 1);
  return out;
}
function anneesPleines(naissance) {
  if (!naissance) return 0;
  const [y, m, d] = naissance.split('-').map(Number), n = new Date();
  return n.getFullYear() - y - ((n.getMonth() + 1 < m || (n.getMonth() + 1 === m && n.getDate() < d)) ? 1 : 0);
}
const palier = (n, paliers) => paliers.filter(x => n >= x).pop() || 0;
// Plus une médaille a de cernes, plus elle est rare. Les couleurs vont du vert tendre au brun d'écorce.
const AUTOMNE = ['#6E9A4E', '#A3A24A', '#D2AE48', '#E2963C', '#D9732E', '#C2522A', '#A53D29', '#84302C', '#6B3A2A', '#4A2E22'];
const rang = (n, paliers) => paliers.filter(x => n >= x).length;   // 0 = pas encore
function medailles(p) {
  const m = [], ds = descendants(p.code), nom = esc(p.nom);
  const ans = anneesPleines(p.naissance);
  if (ans >= 1) m.push([ans, ans > 1 ? 'ans' : 'an', `${nom} a fêté ses ${ans > 1 ? ans + ' ans' : '1 an'}.`, ans, 'age']);
  const P1 = [1, 5, 10, 20, 50, 100, 200, 500, 1000, 5000], r1 = rang(ds.length, P1);
  const prof = ds.reduce((x, [, d]) => Math.max(x, d), 0);
  if (r1) {
    const n = ds.length, directes = prof === 1;   // le chiffre affiché est le vrai nombre ; les cernes suivent les paliers
    m.push([n, n === 1 ? 'bouture offerte' : directes ? 'boutures offertes' : 'descendantes',
      n === 1 ? `Une première bouture de ${nom} a été offerte.` : directes ? `${n} boutures de ${nom} ont été offertes.` : `${nom} compte ${n} descendantes.`, r1, 'boutures']);
  }
  if (prof >= 2) m.push([prof + 1, 'générations', prof === 2 ? `${nom} est grand-mère.` : prof === 3 ? `${nom} est arrière-grand-mère.` : `${prof + 1} générations descendent de ${nom}.`, prof - 1, 'generations']);
  const villes = new Set([p, ...ds.map(([k]) => k)].map(x => (x.ville || '').toLowerCase()).filter(Boolean)).size;
  const P2 = [3, 5, 10, 20, 50, 100, 200, 500, 1000, 2000], r2 = rang(villes, P2);
  if (r2) m.push([villes, 'villes', `La famille de ${nom} pousse dans ${villes} villes.`, r2, 'villes']);
  // La plante elle-même : première de sa famille dans sa ville, ou passée d'un pays à l'autre.
  if (p.parent) {
    const fam = S.all.filter(x => x.lignee === p.lignee && x !== p), v = norm(p.ville || '');
    const avant = x => String(x.naissance || x.date) < String(p.naissance || p.date);
    if (v && !fam.some(x => norm(x.ville || '') === v && avant(x))) m.push(['1re', 'dans sa ville', `${nom} est la première de sa famille à pousser à ${esc(p.ville)}.`, 2, 'premiere']);
    const par = S.by[p.parent];
    if (par && (par.pays || 'France') !== (p.pays || 'France')) m.push(['', 'frontière passée', `${nom} a passé une frontière : sa plante mère vit en ${esc(par.pays || 'France')}.`, 4, 'frontiere']);
  }
  const pays = new Set([p, ...ds.map(([k]) => k)].map(x => x.pays || 'France')).size;
  const P3 = [2, 3, 5, 10, 15, 20, 30, 50, 75, 100], r3 = rang(pays, P3);
  if (r3) m.push([pays, 'pays', `La famille de ${nom} a passé une frontière : elle pousse dans ${pays} pays.`, r3, 'pays']);
  return m;
}
const ICONES = {
  age: '<path d="M4 20h16M6 20v-6h12v6M12 14v-4M12 7.6c-1 0-1.6-.8-1.6-1.6S12 3.5 12 3.5s1.6 1.7 1.6 2.5-.6 1.6-1.6 1.6z"/>',
  boutures: '<path d="M12 20v-8M12 12c0-4-3-6.5-7-6.5 0 4 3 6.5 7 6.5zM12 14.5c0-3.2 2.6-5.5 6.5-5.5 0 3.2-2.6 5.5-6.5 5.5z"/>',
  generations: '<circle cx="12" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/><path d="M12 7v7.5M6 17v-2.5h12V17"/>',
  villes: '<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
  pays: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.5 3.5 5.5 3.5 8.5s-1.1 6-3.5 8.5c-2.4-2.5-3.5-5.5-3.5-8.5s1.1-6 3.5-8.5z"/>',
  premiere: '<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
  frontiere: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.5 3.5 5.5 3.5 8.5s-1.1 6-3.5 8.5c-2.4-2.5-3.5-5.5-3.5-8.5s1.1-6 3.5-8.5z"/>'
};
function medailleHTML([n, l, t, , type]) {
  return `<div class="medaille m-${type}" title="${t}"><span class="rond"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[type] || ''}</svg>${n !== '' ? `<b>${n}</b>` : ''}</span><span class="legende">${l}</span><span class="sr">${t}</span></div>`;
}
const LARGEURS = [4.6, 3.6, 5, 3.2, 4.2, 3.8, 4.8, 3.4, 4.4, 3.9];   // cernes irréguliers, comme dans un tronc
function medailleSVG(n, niveau) {
  const k = Math.min(Math.max(niveau, 1), AUTOMNE.length), coeur = 22, ecart = 1.3;
  const rayons = []; let r = coeur;
  for (let i = 0; i < k; i++) { r += ecart + LARGEURS[i]; rayons.push(r); }
  const t = Math.ceil(2 * r + 2), c = t / 2;
  let anneaux = '';
  for (let i = k - 1; i >= 0; i--) {
    anneaux += `<circle cx="${c}" cy="${c}" r="${rayons[i] - LARGEURS[i] / 2}" fill="none" stroke="${AUTOMNE[i]}" stroke-width="${LARGEURS[i]}"/>`;
  }
  return `<svg class="cernes" width="${t}" height="${t}" viewBox="0 0 ${t} ${t}" aria-hidden="true">${anneaux}<circle cx="${c}" cy="${c}" r="${coeur}" fill="#F7F1E6"/><text x="${c}" y="${c}" dy=".35em" text-anchor="middle" fill="#4A2E22">${n}</text></svg>`;
}
// Fiche : deux médailles au plus, les plus belles, dessinées comme les cernes d'un tronc ; le reste en une ligne de texte.
function medaillesFiche(p) {
  const m = medailles(p);
  if (!m.length) return '';
  const top = [...m].filter(x => x[0] !== '').sort((a, b) => b[3] - a[3]).slice(0, 2);
  const reste = m.filter(x => !top.includes(x) && x[0] !== '');
  return `<div class="medailles-fiche">${top.map(x => `<figure class="cerne" title="${x[2]}">${medailleSVG(x[0], x[3])}<figcaption>${x[1]}</figcaption><span class="sr">${x[2]}</span></figure>`).join('')}</div>` +
    (reste.length ? `<p class="chiffres-fiche">${reste.map(x => `<span><b>${x[0]}</b> ${x[1]}</span>`).join('<span aria-hidden="true"> · </span>')}</p>` : '');
}
function prochaineMedaille(p) {
  if (!p.naissance) return '';
  const [y, mo, d] = p.naissance.split('-').map(Number), a = anneesPleines(p.naissance) + 1;
  const jour = `${y + a}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return `Prochaine médaille : ${a > 1 ? 'ses ' + a + ' ans' : 'son premier anniversaire'}, le ${fmtJour(jour)}.`;
}

function appliquer(j) {
  setData(j.plantes);
  S.journal = j.journal || [];
  setNouvelles(j.nouvelles || []);
}
// Dernières plantes connues, gardées dans le navigateur : la page s'affiche tout de suite,
// puis se met à jour quand le tableur a répondu.
function lireCache() {
  try { const t = localStorage.getItem('nrc-cache'); const j = t && JSON.parse(t); if (j && j.ok) { S.empreinte = t; return j; } } catch (e) {}
  return null;
}
function chargement(on, texte) {
  document.body.classList.toggle('charge', on);
  if (texte !== undefined) {
    show('#view-plant');
    $('#plant').innerHTML = `<div class="attente"><span class="rond-attente" aria-hidden="true"></span><p>${texte}</p></div>`;
  }
}
async function load() {
  if (S.demo) {
    $('#demo').classList.remove('hidden');
    if (!S.all.length) { setData(demoData()); S.journal = demoJournal(); setNouvelles(demoNouvelles()); ['GIONO', 'A1', 'B2'].forEach(c => S.by[c] && (S.by[c].donne = true)); }
    return true;
  }
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const txt = await (await fetch(CFG.apiUrl, { signal: ctrl.signal })).text();
    const j = JSON.parse(txt);
    if (!j.ok) throw new Error(j.error);
    S.change = txt !== S.empreinte; S.empreinte = txt;
    appliquer(j);
    try { localStorage.setItem('nrc-cache', txt); } catch (e) {}
    return true;
  } catch (e) { console.error(e); return false; } finally { clearTimeout(t); }
}
async function post(data) {
  if (S.demo) {
    if (S.all.some(p => norm(p.nom) === norm(data.nom))) return { ok: false, error: 'Ce nom est déjà pris.' };
    const par = S.by[data.parent], a = new Uint32Array(6); crypto.getRandomValues(a);
    const code = [...a].map(n => ALPHA[n % 32]).join('');
    S.all.push({ ...data, photo: '', photoUrl: S.photo || '', code, parent: par ? par.code : null, lignee: par ? par.lignee : code,
      generation: par ? par.generation + 1 : 0, date: new Date().toISOString() });
    setData(S.all);
    return { ok: true, code, visible: true };
  }
  return (await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify(data) })).json();
}

/* ─── accueil ─── */
const rel = ['fille', 'petite-fille', 'arrière-petite-fille'];
function parente(p, links = true) {
  const chain = []; for (let c = S.by[p.parent]; c; c = S.by[c.parent]) chain.push(c);
  if (!chain.length) return '';
  const nm = c => links ? `<a href="#plante-${c.code}">${esc(c.nom)}</a>` : esc(c.nom);
  if (chain.length <= 3) return chain.map((c, i) => `${rel[i]} de ${nm(c)}`).join(', ');
  return `fille de ${nm(chain[0])}, descendante de ${nm(chain[chain.length - 1])} à la ${genLabel(p.generation)}`;
}
// Une image : identifiant ou lien Google Drive, adresse web, ou fichier du dossier « dessins ».
function imageUrl(v) {
  v = String(v || '').trim();
  const m = v.match(/\/d\/([\w-]{20,})/) || v.match(/[?&]id=([\w-]{20,})/) || v.match(/^([\w-]{25,})$/);
  if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1200';
  return v;
}
function imageDe(p) {
  if (p.photoUrl) return { src: p.photoUrl, photo: true };
  if (p.photo) return { src: imageUrl(p.photo), photo: true };
  const d = CFG.dessins && CFG.dessins.length ? CFG.dessins : ['dessins/bouture-1.svg'];
  let h = 0; for (const ch of p.code) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { src: d[h % d.length], photo: false };
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const slug = n => norm(n).replace(/ /g, '-');
const lienCourt = p => BASE + slug(p.nom);   // ex. nosracinescommunes.fr/giono
const adresseCourte = p => (CFG.siteUrl || location.host) + '/' + slug(p.nom);
const ATTENTE = p => `<p class="attente">${esc(p.nom)} attend sa première bouture. Ce sera peut-être la tienne.</p>`;

// Un exemple réel, en haut de l'accueil : la plus grande famille et la ville la plus lointaine où elle pousse.
function kmEntre(a, b) {
  const R = 6371, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function renderExemple() {
  const box = $('#exemple'), r = famillesTriees()[0];
  const fam = r ? S.all.filter(p => p.lignee === r.code && p !== r) : [];
  if (!fam.length) { box.classList.add('hidden'); return; }
  const loin = fam.reduce((x, p) => kmEntre(r, p) > kmEntre(r, x) ? p : x, fam[0]), km = Math.round(kmEntre(r, loin) / 10) * 10;
  box.innerHTML = `<a href="#plante-${r.code}"><span class="main">${esc(r.nom)}</span></a>, ${r.espece ? 'un ' + esc(r.espece.toLowerCase()) : 'une plante'} de ${esc(r.ville)}, a déjà ${fam.length > 1 ? fam.length + ' boutures qui poussent ailleurs' : 'une bouture qui pousse ailleurs'}${km >= 30 ? `. La plus lointaine vit à ${esc(loin.ville)}, à ${km} km` : ''}.`;
  box.classList.remove('hidden');
}

/* ─── objectif commun : une barre simple ─── */
function renderObjectif() {
  const o = CFG.objectif, box = $('#objectif');
  if (!o || !o.nombre) { box.classList.add('hidden'); return; }
  const n = S.all.filter(p => p.parent).length, pc = Math.min(100, n / o.nombre * 100), reste = o.nombre - n;
  const der = [...S.all].filter(p => p.parent).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
  box.classList.remove('hidden');
  box.innerHTML = `<div class="objectif-haut"><span>Le défi&nbsp;: ${o.nombre} boutures offertes ${esc(o.quand || '')}</span><b><span class="obj-n">${n}</span>&nbsp;/&nbsp;${o.nombre}</b></div>
    <div class="barre" role="progressbar" aria-valuemin="0" aria-valuemax="${o.nombre}" aria-valuenow="${n}" aria-label="Boutures offertes"><span class="barre-plein"></span><img class="barre-coureurs" src="dessins/perso-courent.png" alt=""></div>
    <p class="objectif-bas">${reste <= 0 ? 'Défi relevé, merci à toutes et à tous&nbsp;!' : `Encore ${reste} ${reste > 1 ? 'boutures' : 'bouture'}.`}${der ? ` Dernière arrivée&nbsp;: <a href="#plante-${der.code}"><span class="main">${esc(der.nom)}</span></a> à ${esc(der.ville || '')}, ${ilYa(der.date)}.` : ''}</p>`;
  const plein = box.querySelector('.barre-plein'), cour = box.querySelector('.barre-coureurs'), num = box.querySelector('.obj-n');
  const fin = Math.max(pc, 2).toFixed(1) + '%';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || box.dataset.vu) { plein.style.width = fin; cour.style.left = fin; return; }
  box.dataset.vu = '1';
  requestAnimationFrame(() => requestAnimationFrame(() => { plein.style.width = fin; cour.style.left = fin; }));
  const t0 = performance.now(), d = 1600;
  const pas = t => { const x = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - x, 3); num.textContent = Math.round(n * e); if (x < 1) requestAnimationFrame(pas); };
  requestAnimationFrame(pas);
}

/* ─── boutures à donner ─── */
function renderDonner() {
  const l = S.all.filter(p => p.donne).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  $('#donner-liste').innerHTML = l.length ? l.map(p => `<li>
      <div class="a-donner-ligne"><img class="vignette${imageDe(p).photo ? '' : ' dessin'}" src="${esc(imageDe(p).src)}" alt="" loading="lazy"><a href="#plante-${p.code}"><span class="main">${esc(p.nom)}</span></a>
        <span class="ou">${esc(rootOf(p).espece || 'plante')}, ${place(p)}</span>
        <button type="button" class="btn btn-clair btn-petit btn-perso" data-demande="${p.code}"><img class="perso-img" src="dessins/perso-joie.png" alt="">J'en voudrais une</button></div>
      <div class="demande-zone" id="dz-${p.code}"></div></li>`).join('')
    : `<li class="vide">Personne n'a encore de bouture à partager ici. Tu en as une&nbsp;? Sois la première ou le premier.</li>`;
}
// Le petit formulaire « J'en voudrais une », ouvert sous le bouton.
function ouvrirDemande(code) {
  const p = S.by[code], z = $('#dz-' + code);
  if (!p || !z) return;
  if (z.innerHTML) { z.innerHTML = ''; return; }
  z.innerHTML = `<form class="demande" novalidate>
      <p class="demande-titre">Une bouture de <span class="main">${esc(p.nom)}</span>, à ${esc(p.ville)}.</p>
      <div class="demande-champs">
        <div class="champ"><label for="dm-prenom-${code}">Ton prénom</label><input id="dm-prenom-${code}" name="prenom" type="text" maxlength="40" autocomplete="given-name"></div>
        <div class="champ"><label for="dm-email-${code}">Ton e-mail</label><input id="dm-email-${code}" name="email" type="email" maxlength="120" autocomplete="email"></div>
        <div class="champ"><label for="dm-ville-${code}">Ta ville <span class="pale">(facultatif)</span></label><input id="dm-ville-${code}" name="ville" type="text" maxlength="80"></div>
      </div>
      <div class="champ"><label for="dm-mot-${code}">Un petit mot <span class="pale">(facultatif)</span></label>
        <textarea id="dm-mot-${code}" name="message" rows="3" maxlength="500" placeholder="Bonjour, j'habite tout près, je peux passer la chercher quand ça t'arrange."></textarea></div>
      <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p class="aide">Ton mot et ton e-mail partent à la personne qui soigne ${esc(p.nom)}, pour qu'elle te réponde. Son adresse à elle reste cachée tant qu'elle ne répond pas.</p>
      <p class="err hidden" role="alert"></p>
      <button class="btn btn-perso" type="submit"><img class="perso-img" src="dessins/perso-coeur.png" alt=""><span>Envoyer ma demande</span></button>
    </form>`;
  const f = z.querySelector('form'), err = f.querySelector('.err'), btn = f.querySelector('button');
  f.querySelector('input').focus();
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const v = n => f.elements[n].value.trim();
    const dire = t => { err.textContent = t; err.classList.remove('hidden'); };
    err.classList.add('hidden');
    if (!v('prenom')) return dire('Indique ton prénom.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email'))) return dire('Indique un e-mail valide, pour qu\'on puisse te répondre.');
    btn.disabled = true; btn.lastChild.textContent = 'Envoi…';
    try {
      const r = S.demo ? { ok: true } : await (await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify({ action: 'demande', code, prenom: v('prenom'), email: v('email'), ville: v('ville'), message: v('message'), website: v('website') }) })).json();
      if (!r.ok) throw new Error(r.error);
      z.innerHTML = `<div class="demande demande-ok" role="status"><p><b>C'est parti.</b> Si elle a encore des boutures, la personne te répondra directement par e-mail.</p>
        <p class="pale">Le jour où tu la reçois, inscris-la avec le nom de sa plante&nbsp;: <span class="main">${esc(p.nom)}</span>.</p></div>`;
    } catch (x) { dire(x.message || 'L\'envoi n\'a pas marché, réessaie dans un instant.'); btn.disabled = false; btn.lastChild.textContent = 'Envoyer ma demande'; }
  });
}
document.addEventListener('click', e => { const b = e.target.closest('[data-demande]'); if (b) ouvrirDemande(b.dataset.demande); });

// Les dernières plantes inscrites.
function ilYa(iso) {
  const j = Math.floor((Date.now() - new Date(iso)) / 864e5);
  return j <= 0 ? 'aujourd\'hui' : j === 1 ? 'hier' : j < 30 ? `il y a ${j} jours` : `le ${fmtDate(iso)}`;
}
function renderArrivees() {
  const l = [...S.all].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6);
  $('#liste-arrivees').innerHTML = l.map(p => {
    const par = S.by[p.parent];
    return `<li><a href="#plante-${p.code}"><span class="main">${esc(p.nom)}</span></a>
      <span class="quoi">${par ? `fille de ${esc(par.nom)}` : `nouvelle famille de ${esc(p.espece || 'plante')}`}, à ${esc(p.ville)}</span>
      <span class="quand">${ilYa(p.date)}</span></li>`;
  }).join('') || '<li class="pale">Les premières arrivées s\'afficheront ici.</li>';
}
// Records calculés à partir des plantes inscrites.
function km(a, b) {
  const R = 6371, r = x => x * Math.PI / 180, dLa = r(b.lat - a.lat), dLo = r(b.lng - a.lng);
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLo / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}
function renderRecords() {
  const out = [], lien = p => `<a href="#plante-${p.code}" class="main">${esc(p.nom)}</a>`;
  const loin = S.all.filter(p => p.parent).map(p => [p, km(p, S.by[p.lignee] || p)]).sort((a, b) => b[1] - a[1])[0];
  if (loin && loin[1] >= 50) out.push(['Le plus long voyage', `${lien(loin[0])}, à ${loin[1].toLocaleString('fr-FR')} km de ${esc(S.by[loin[0].lignee].nom)}`]);
  const vieille = S.all.filter(p => p.naissance).sort((a, b) => a.naissance.localeCompare(b.naissance))[0];
  if (vieille) out.push(['La doyenne', `${lien(vieille)}, ${age(vieille.naissance)}`]);
  const fam = S.roots.map(r => [r, S.all.filter(p => p.lignee === r.code).length]).sort((a, b) => b[1] - a[1])[0];
  if (fam && fam[1] > 1) out.push(['La plus grande famille', `celle de ${lien(fam[0])}, ${plural(fam[1], 'plante')}`]);
  const gen = [...S.all].sort((a, b) => b.generation - a.generation)[0];
  if (gen && gen.generation >= 2) out.push(['La plus longue famille', `${gen.generation + 1} générations, jusqu'à ${lien(gen)}`]);
  const gene = [...S.all].sort((a, b) => (S.kids[b.code] || []).length - (S.kids[a.code] || []).length)[0];
  if (gene && (S.kids[gene.code] || []).length >= 2) out.push(['La plus généreuse', `${lien(gene)}, ${(S.kids[gene.code] || []).length} boutures offertes`]);
  $('#records').innerHTML = out.map(([t, v]) => `<li><span class="record-titre">${t}</span><span>${v}</span></li>`).join('');
  $('#records-bloc').classList.toggle('hidden', !out.length);
}

function renderHome() {
  show('#view-home');
  const villes = new Set(S.all.map(p => p.ville + '|' + p.pays)).size;
  $('#compte').textContent = `${plural(S.all.length, 'plante')} ${S.all.length > 1 ? 'inscrites' : 'inscrite'} dans ${plural(villes, 'ville')}, en ${plural(S.roots.length, 'famille')}.`;
  renderExemple(); renderDonner(); renderObjectif();
  $('#filtres').innerHTML = S.roots.length > 1
    ? `<button data-f="" aria-pressed="${!S.filter}">Toutes les familles</button>` +
      famillesTriees().map(r => `<button data-f="${r.code}" aria-pressed="${S.filter === r.code}"><i style="background:${S.color[r.code]}"></i>${esc(r.nom)}</button>`).join('')
    : '';
  renderLignees();
  renderMap();
}
// Arbre repliable : les premiers niveaux sont ouverts, le reste s'ouvre d'un clic.
function treeNode(p, prof = 0, ouverts = 1) {
  const kids = S.kids[p.code] || [];
  const ou = p.generation === 0 ? `${esc(p.espece)}, ${place(p)}` : place(p);
  const nom = `<a href="#plante-${p.code}"><span class="main">${esc(p.nom)}</span></a><span class="ou">${ou}</span>`;
  if (!kids.length) return nom;
  const n = countDesc(p.code);
  return `<details${prof < ouverts ? ' open' : ''}><summary>${nom}<span class="nb" title="${plural(n, 'descendante')}">${n}</span></summary>` +
    `<ul>${kids.map(k => `<li>${treeNode(k, prof + 1, ouverts)}</li>`).join('')}</ul></details>`;
}

// Accueil : une ligne par famille, les plus grandes d'abord, puis celles qui ont bougé le plus récemment.
const LIGNEES_VISIBLES = 6;
function activite(code) { // la date la plus récente d'une famille : une inscription ou une nouvelle dans un carnet
  let d = 0;
  for (const p of S.all) if (p.lignee === code) {
    d = Math.max(d, Date.parse(p.date) || 0);
    for (const x of S.nouvelles[p.code] || []) d = Math.max(d, Date.parse(x.date) || 0);
  }
  return d;
}
function famillesTriees() {
  const taille = r => S.all.filter(p => p.lignee === r.code).length;
  return [...S.roots].sort((a, b) => (taille(b) - taille(a)) || (activite(b.code) - activite(a.code)));
}
function renderLignees(toutes) {
  const fam = r => S.all.filter(p => p.lignee === r.code);
  const neuf = r => Date.now() - activite(r.code) < 10 * 864e5;
  const ligne = r => {
    const f = fam(r), gen = Math.max(...f.map(p => p.generation || 0)) + 1;
    const villes = new Set(f.map(p => p.ville + '|' + p.pays)).size;
    const chiffres = f.length > 1 ? `${plural(f.length, 'plante')} · ${plural(gen, 'génération')} · ${plural(villes, 'ville')}` : '';
    const recentes = f.filter(p => p !== r).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const apercu = recentes.length ? `<span class="apercu">${recentes.slice(0, 4).map(p => `<span class="petit-nom">${esc(p.nom)}</span>`).join(', ')}${recentes.length > 4 ? ` et ${plural(recentes.length - 4, 'autre')}` : ''}</span>` : '';
    const partage = f.some(p => p.donne) ? '<span class="du-neuf partage-pastille">boutures à partager</span>' : '';
    return `<li><a href="#plante-${r.code}"><span class="main">${esc(r.nom)}</span>${neuf(r) ? '<span class="du-neuf">du nouveau</span>' : ''}${partage}<span class="ou">${esc(r.espece)}, ${place(r)}</span>` +
      (chiffres ? `<span class="chiffres">${chiffres}</span>${apercu}` : ATTENTE(r)) + `</a></li>`;
  };
  const triees = famillesTriees(), liste = toutes ? triees : triees.slice(0, LIGNEES_VISIBLES);
  $('#registre').innerHTML = liste.map(ligne).join('') || '<li class="pale">Le registre est encore vide.</li>';
  const b = $('#toutes');
  b.classList.toggle('hidden', toutes || S.roots.length <= LIGNEES_VISIBLES);
  b.lastChild.textContent = `Voir les ${S.roots.length} familles`;
  b.onclick = () => renderLignees(true);
  $('#cherche').closest('.cherche').classList.toggle('hidden', S.all.length < 8);
}
function initCherche() {
  const inp = $('#cherche'), res = $('#cherche-res');
  inp.addEventListener('input', () => {
    const q = norm(inp.value);
    if (q.length < 2) { res.innerHTML = ''; return; }
    const trouves = S.all.filter(p => norm(p.nom).includes(q) || norm(p.ville || '').includes(q) || norm(p.pseudo || '').includes(q)).slice(0, 8);
    res.innerHTML = trouves.length ? trouves.map(p => `<li><a href="#plante-${p.code}"><span class="main">${esc(p.nom)}</span><span class="ou">${place(p)}${p.generation ? ', famille de ' + esc(rootOf(p).nom) : ', plante mère'}</span></a></li>`).join('')
      : '<li class="pale">Aucune plante ne porte ce nom pour l\'instant.</li>';
  });
}

let map, layer, miniMap;
let FONDS;
function fonds() { // le fond de carte n'est téléchargé qu'une fois, pour la grande carte et les petites
  return FONDS ||= { pays: fetch('lib/pays.geojson').then(r => r.json()), lacs: fetch('lib/lacs.geojson').then(r => r.json()), fleuves: fetch('lib/fleuves.geojson').then(r => r.json()) };
}
// La petite carte d'une fiche : toute la famille de la plante, la plante elle-même bien visible.
function renderMiniCarte(p) {
  if (miniMap) { miniMap.remove(); miniMap = null; }
  const el = $('#mini-carte'); if (!el || !window.L) return;
  const list = S.all.filter(q => q.lignee === p.lignee);
  miniMap = L.map(el, { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false, tap: false, attributionControl: false, zoomSnap: .25 });
  miniMap.createPane('terres').style.zIndex = 300;
  miniMap.createPane('eaux').style.zIndex = 350;
  fonds().pays.then(g => miniMap && L.geoJSON(g, { pane: 'terres', interactive: false, style: f => ({ color: '#ffffff', weight: 1, fillOpacity: 1, fillColor: f.properties.n === 'France' ? '#e3e6e1' : '#ececef' }) }).addTo(miniMap)).catch(() => {});
  fonds().fleuves.then(g => miniMap && L.geoJSON(g, { pane: 'eaux', interactive: false, style: { color: '#c3d4de', weight: 1, opacity: 1 } }).addTo(miniMap)).catch(() => {});
  const cadre = L.latLngBounds(list.map(q => [q.lat, q.lng]));
  miniMap.fitBounds(cadre.pad(0.35), { maxZoom: 9 });
  if (miniMap.getZoom() > 9) miniMap.setZoom(9);
  const { pos } = positionsCarte(list, miniMap), coul = S.color[p.lignee];
  list.forEach(q => { if (q.parent && pos[q.parent]) L.polyline(fil(pos[q.parent], pos[q.code]), { color: coul, weight: 2, opacity: .8, interactive: false }).addTo(miniMap); });
  list.forEach(q => {
    const moi = q.code === p.code;
    L.circleMarker(pos[q.code], { radius: moi ? 9 : q.generation === 0 ? 7 : 5, color: moi ? '#23304A' : '#ffffff', weight: moi ? 3 : 1.3, fillColor: coul, fillOpacity: 1, interactive: false })
      .bindTooltip(esc(q.nom), { permanent: moi, direction: 'right', offset: [10, 0], className: 'nom-carte' }).addTo(miniMap);
  });
}
function fil(a, b) {  // un fil légèrement courbé entre deux plantes
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
  const c = [mx - dy * .18, my + dx * .18], pts = [];
  for (let t = 0; t <= 1.0001; t += .05) pts.push([(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]]);
  return pts;
}
function renderMap() {
  if (!window.L) { $('#map').innerHTML = '<p class="pale" style="padding:24px">La carte n\'a pas pu se charger.</p>'; return; }
  if (!map) {
    map = L.map('map', { scrollWheelZoom: false, minZoom: 2, maxZoom: 11, zoomSnap: .5, worldCopyJump: true, attributionControl: true }).setView([46.6, 2.4], 5);
    map.attributionControl.setPrefix('');
    map.attributionControl.addAttribution('Fond de carte : Natural Earth');
    // Fond : terres, puis eaux (fleuves et lacs, bleu-gris très léger), sous les fils et les plantes.
    map.createPane('terres').style.zIndex = 300;
    map.createPane('eaux').style.zIndex = 350;
    fonds().pays.then(g => {
      L.geoJSON(g, { pane: 'terres', interactive: false,
        style: f => ({ color: '#ffffff', weight: 1, fillOpacity: 1, fillColor: f.properties.n === 'France' ? '#e3e6e1' : '#ececef' })
      }).addTo(map);
    }).catch(e => console.warn('fond de carte', e));
    fonds().lacs.then(g => {
      L.geoJSON(g, { pane: 'eaux', interactive: false, style: { stroke: false, fillColor: '#dfe8ee', fillOpacity: 1 } }).addTo(map);
    }).catch(e => console.warn('lacs', e));
    fonds().fleuves.then(g => {
      L.geoJSON(g, { pane: 'eaux', interactive: false, style: { color: '#c3d4de', weight: 1.1, opacity: 1, lineCap: 'round' } }).addTo(map);
    }).catch(e => console.warn('fleuves', e));
    layer = L.layerGroup().addTo(map);
    map.on('zoomend', () => { if (S.carte) dessinerCarte(S.carte); });
  }
  const list = S.filter ? S.all.filter(p => p.lignee === S.filter) : S.all;
  S.carte = list;
  dessinerCarte(list);
  // toujours au moins toute la France métropolitaine, élargie si des plantes sont plus loin
  const cadre = L.latLngBounds([[41.3, -5.2], [51.1, 9.6]]);
  list.forEach(p => cadre.extend([p.lat, p.lng]));
  map.fitBounds(cadre.pad(0.05), { maxZoom: 6 });
}

// Les plantes d'une même ville sont disposées en couronnes autour de la ville, à quelques pixels d'écart,
// recalculées à chaque zoom ; au-delà de 5 plantes, le nombre s'affiche au centre.
function positionsCarte(list, mp = map) {
  const map = mp, z = map.getZoom(), proche = z >= 9.5, groupes = {}, pos = {}, centres = [];
  list.forEach(p => { const k = p.lat.toFixed(3) + ',' + p.lng.toFixed(3); (groupes[k] ||= []).push(p); });
  Object.values(groupes).forEach(g => {
    g.sort((a, b) => (a.generation - b.generation) || String(a.date).localeCompare(String(b.date)));
    const c = map.project([g[0].lat, g[0].lng], z);
    if (g.length === 1) { pos[g[0].code] = [g[0].lat, g[0].lng]; return; }
    let i = 0, anneau = 0;
    while (i < g.length) {
      // vue d'ensemble : couronne serrée ; zoom à fond sur la ville : grande couronne, avec les noms
      const r = proche ? 55 + anneau * 48 : 16 + anneau * 13, place = Math.floor(2 * Math.PI * r / (proche ? 55 : 14));
      const n = Math.min(place, g.length - i);
      for (let j = 0; j < n; j++, i++) {
        const a = -Math.PI / 2 + j * 2 * Math.PI / n + anneau * .4;
        const ll = map.unproject(c.add([Math.cos(a) * r, Math.sin(a) * r]), z);
        pos[g[i].code] = [ll.lat, ll.lng];
      }
      anneau++;
    }
    if (g.length >= 5 && !proche) centres.push([[g[0].lat, g[0].lng], g.length, g[0].ville]);
  });
  return { pos, centres, proche };
}

function dessinerCarte(list) {
  layer.clearLayers();
  const { pos, centres, proche } = positionsCarte(list);
  list.forEach(p => {
    if (p.parent && pos[p.parent]) L.polyline(fil(pos[p.parent], pos[p.code]), { color: S.color[p.lignee], weight: 1.3, opacity: .7 }).addTo(layer);
  });
  list.forEach(p => {
    (m => proche ? m.bindTooltip(esc(p.nom), { permanent: true, direction: 'right', offset: [8, 0], className: 'nom-carte' }) : m)(L.circleMarker(pos[p.code], { radius: p.generation === 0 ? 8 : 5, color: '#23304A', weight: 1.3, fillColor: S.color[p.lignee], fillOpacity: .95 })
      .bindPopup(`${imageDe(p).photo ? `<img class="vignette" src="${esc(imageDe(p).src)}" alt="">` : ''}<span class="main">${esc(p.nom)}</span>${place(p)}<br><i>${p.generation === 0 ? 'plante mère, ' + esc(p.espece) : parente(p, false).split(', ')[0]}</i><br><a href="#plante-${p.code}">Lire sa fiche</a>`)
      .addTo(layer));
  });
  centres.forEach(([ll, n, ville]) => L.marker(ll, { keyboard: true, title: `${n} plantes à ${ville} : zoomer`,
    icon: L.divIcon({ className: 'compte-ville', html: `<span>${n}</span>`, iconSize: [20, 20] }) })
    .on('click', () => map.flyTo(ll, map.getMaxZoom(), { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : .8 }))
    .addTo(layer));
}

/* ─── inscription ─── */
const IDEES_NOMS = ['Basile Hic', 'Lucette', 'Le fou du Gers', 'Ficus Pocus', 'Porthos', 'Phil O\'Dendron', 'Mona Stera',
  'Lierre de rien', 'Menthe religieuse', 'Le thym des cerises', 'Aloé Véra', 'Romarin d\'eau douce', 'Cactus Jack',
  'Pile ou face', 'Sans-Souci', 'Percy le persil', 'Calathé au lait', 'Archi-Dée', 'Fifi Cus', 'Hoya Hoya'];
function ideesNom() {
  const t = [...IDEES_NOMS].sort(() => Math.random() - .5).slice(0, innerWidth < 600 ? 2 : 3);
  $('#nom').placeholder = t.join(', ') + '…';
}
function renderForm(de, mere) {
  ideesNom();
  show('#view-form');
  $('#f').reset();
  S.from = null; S.geo = null; S.photo = null;
  setMere(false);
  ['#from-sug', '#ville-sug', '#err', '#photo-apercu', '#photo-retirer'].forEach(s => $(s).classList.add('hidden'));
  $('#from-search').classList.remove('hidden'); $('#from-chosen').classList.add('hidden'); $('#to-mere-p').classList.remove('hidden');
  document.querySelectorAll('.err-champ').forEach(x => x.remove());
  document.querySelectorAll('#f .invalide').forEach(x => { x.classList.remove('invalide'); x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); });
  $('#nom-aide').className = 'aide'; $('#nom-aide').textContent = 'Un nom que personne n\'a encore pris. Choisis-le bienveillant : un nom blessant, offensant ou raciste sera modifié ou retiré.';
  $('#ville-ok').textContent = ''; $('#photo-label').textContent = 'Choisir une photo';
  $('#naissance').max = today();
  $('#photo-aide').className = 'aide'; $('#photo-aide').textContent = 'Tu pourras aussi me l\'envoyer plus tard par e-mail.';
  if (S.abroad) $('#abroad').click();
  $('#abroad').classList.toggle('hidden', S.demo);
  const intro = $('#form-intro');
  if (mere) {
    setMere(true); $('#to-mere-p').classList.add('hidden');
    intro.innerHTML = `Ta plante n'est pas encore sur le site&nbsp;: elle sera la première de sa famille, et chaque bouture que tu en donneras viendra s'y ajouter. Une minute suffit.`;
  } else if (de && S.by[de]) {
    pickFrom(de);
    intro.innerHTML = `Ta bouture vient de <span class="main" style="color:var(--feuille)">${esc(S.by[de].nom)}</span>. Bienvenue&nbsp;! Donne-lui un nom, une date et un lieu&nbsp;: une minute suffit. <a href="#accueil">Découvrir le projet</a>`;
  } else {
    intro.textContent = 'Cela peut être une nouvelle plante ou une bouture. Une minute suffit.';
  }
}
function origineNon() {
  setMere(true); $('#to-mere-p').classList.add('hidden');
  $('#form-intro').innerHTML = `Ta bouture vient d'une plante qui n'est pas encore sur le site&nbsp;: elle commence sa propre famille. Si sa plante d'origine s'inscrit un jour, <a href="#ecrire">écris-moi</a> et je les relierai.`;
}
function pickFrom(code) {
  S.from = code; S.mere = false;
  const p = S.by[code];
  $('#from-chosen').innerHTML = `<span>Issue de <span class="main">${esc(p.nom)}</span> <span class="pale">à ${place(p)}</span></span><button type="button" class="lien" id="from-clear">changer</button>`;
  $('#from-chosen').classList.remove('hidden');
  $('#from-search').classList.add('hidden');
  $('#to-mere-p').classList.add('hidden');
  $('#from-sug').classList.add('hidden');
  $('#from-clear').addEventListener('click', () => {
    S.from = null; $('#from-chosen').classList.add('hidden'); $('#from-search').classList.remove('hidden'); $('#to-mere-p').classList.remove('hidden');
    $('#from').value = ''; $('#from').focus();
  });
}
function setMere(on) {
  S.mere = on;
  if (on) S.from = null;
  $('#from-box').classList.toggle('hidden', on);
  $('#mere-box').classList.toggle('hidden', !on);
  if (!on) { $('#from-chosen').classList.add('hidden'); $('#from-search').classList.remove('hidden'); }
}
let deb;
function initForm() {
  $('#nom').addEventListener('input', e => {
    const v = norm(e.target.value), h = $('#nom-aide');
    if (!v) { h.className = 'aide'; h.textContent = 'Un nom que personne n\'a encore pris. Choisis-le bienveillant : un nom blessant, offensant ou raciste sera modifié ou retiré.'; return; }
    const taken = S.all.some(p => norm(p.nom) === v);
    h.className = 'aide ' + (taken ? 'non' : 'ok');
    h.textContent = taken ? 'Ce nom est déjà pris, choisis-en un autre.' : 'Ce nom est libre.';
  });
  $('#from').addEventListener('input', e => {
    const v = norm(e.target.value), box = $('#from-sug');
    if (!v) { box.classList.add('hidden'); return; }
    const hits = S.all.filter(p => norm(p.nom).includes(v))
      .sort((a, b) => norm(b.nom).startsWith(v) - norm(a.nom).startsWith(v) || a.nom.localeCompare(b.nom)).slice(0, 6);
    box.innerHTML = hits.length
      ? hits.map(p => `<li><button type="button" data-c="${p.code}"><span class="main">${esc(p.nom)}</span><span class="ou">${esc(rootOf(p).espece)}, ${place(p)}</span></button></li>`).join('')
      : `<li class="pale" style="padding:10px 14px;font-style:italic">Aucune plante de ce nom pour l'instant. Demande le nom exact à la personne qui te l'a offerte.</li>`;
    box.classList.remove('hidden');
  });
  $('#from-sug').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) pickFrom(b.dataset.c); });
  $('#to-mere').addEventListener('click', origineNon);
  $('#to-child').addEventListener('click', () => setMere(false));

  $('#ville').addEventListener('input', e => {
    S.geo = null; $('#ville-ok').textContent = '';
    clearTimeout(deb);
    const v = e.target.value.trim();
    if (v.length < 2) { $('#ville-sug').classList.add('hidden'); return; }
    deb = setTimeout(() => searchCity(v), 250);
  });
  $('#ville').addEventListener('blur', () => setTimeout(async () => {
    if (S.geo || S.abroad || !$('#ville').value.trim()) return;
    const g = await villeAuto($('#ville').value);
    if (g && !S.geo) { S.geo = g; $('#ville').value = g.ville; $('#ville-sug').classList.add('hidden'); }
  }, 250));
  $('#ville-sug').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    S.geo = JSON.parse(b.dataset.geo);
    $('#ville').value = S.geo.ville;
    $('#ville-ok').textContent = '✓ ' + S.geo.ville + (b.querySelector('.ou') ? ' ' + b.querySelector('.ou').textContent : '');
    $('#ville-sug').classList.add('hidden');
  });
  $('#abroad').addEventListener('click', () => {
    S.abroad = !S.abroad;
    $('#fr-box').classList.toggle('hidden', S.abroad);
    $('#abroad-box').classList.toggle('hidden', !S.abroad);
    $('#abroad').textContent = S.abroad ? 'Elle vit en France' : 'Elle vit hors de France';
    $('#ville-ok').textContent = '';
  });
  $('#photo').addEventListener('change', async e => {
    const file = e.target.files[0], aide = $('#photo-aide');
    if (!file) return;
    aide.className = 'aide'; aide.textContent = 'Préparation de la photo…';
    try {
      S.photo = await reduire(file, 1400);
      $('#photo-apercu').src = S.photo;
      $('#photo-apercu').classList.remove('hidden'); $('#photo-retirer').classList.remove('hidden');
      $('#photo-label').textContent = 'Changer de photo';
      aide.textContent = 'Belle photo.';
    } catch (x) {
      console.warn(x); S.photo = null;
      aide.className = 'aide non'; aide.textContent = 'Cette photo n\'a pas pu être lue. Essaie avec une autre, en JPEG ou PNG.';
    }
  });
  $('#photo-retirer').addEventListener('click', () => {
    S.photo = null; $('#photo').value = '';
    $('#photo-apercu').classList.add('hidden'); $('#photo-retirer').classList.add('hidden');
    $('#photo-label').textContent = 'Choisir une photo';
    $('#photo-aide').className = 'aide'; $('#photo-aide').textContent = 'Tu pourras aussi me l\'envoyer plus tard par e-mail.';
  });
  $('#f').addEventListener('submit', onSubmit);
}
/* réduit la photo dans le navigateur : JPEG, 1400 px de côté au plus */
function reduire(file, max) {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * r); c.height = Math.round(img.naturalHeight * r);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', .82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('image illisible')); };
    img.src = url;
  });
}
const ETRANGER = [['Bruxelles','Belgique',50.847,4.357],['Liège','Belgique',50.633,5.567],['Anvers','Belgique',51.219,4.402],['Genève','Suisse',46.204,6.143],['Lausanne','Suisse',46.52,6.633],['Zurich','Suisse',47.377,8.541],['Luxembourg','Luxembourg',49.611,6.13],['Londres','Royaume-Uni',51.507,-0.128],['Édimbourg','Royaume-Uni',55.953,-3.188],['Dublin','Irlande',53.35,-6.26],['Amsterdam','Pays-Bas',52.37,4.895],['Rotterdam','Pays-Bas',51.924,4.478],['Berlin','Allemagne',52.52,13.405],['Munich','Allemagne',48.137,11.576],['Hambourg','Allemagne',53.551,9.994],['Cologne','Allemagne',50.938,6.96],['Vienne','Autriche',48.208,16.373],['Barcelone','Espagne',41.387,2.17],['Madrid','Espagne',40.417,-3.704],['Valence','Espagne',39.47,-0.376],['Séville','Espagne',37.389,-5.984],['Lisbonne','Portugal',38.722,-9.139],['Porto','Portugal',41.158,-8.629],['Rome','Italie',41.903,12.496],['Milan','Italie',45.464,9.19],['Turin','Italie',45.07,7.687],['Naples','Italie',40.852,14.268],['Copenhague','Danemark',55.676,12.568],['Stockholm','Suède',59.329,18.069],['Oslo','Norvège',59.914,10.752],['Helsinki','Finlande',60.17,24.938],['Prague','Tchéquie',50.075,14.438],['Varsovie','Pologne',52.23,21.012],['Budapest','Hongrie',47.498,19.04],['Athènes','Grèce',37.984,23.728],['Montréal','Canada',45.502,-73.567],['Québec','Canada',46.813,-71.208],['New York','États-Unis',40.713,-74.006],['Dakar','Sénégal',14.716,-17.467],['Casablanca','Maroc',33.573,-7.59],['Marrakech','Maroc',31.629,-7.981],['Tunis','Tunisie',36.806,10.181],['Alger','Algérie',36.754,3.059],['Tokyo','Japon',35.676,139.65]];
let COMMUNES = null;
async function communes() {
  if (!COMMUNES) {
    COMMUNES = await (await fetch('lib/communes.json')).json();
    COMMUNES.push(['Fort-de-France','972',14.616,-61.059],['Le Lamentin','972',14.613,-60.999],['Pointe-à-Pitre','971',16.241,-61.533],['Les Abymes','971',16.271,-61.505],['Basse-Terre','971',15.998,-61.726],['Cayenne','973',4.938,-52.326],['Saint-Denis','974',-20.882,55.45],['Saint-Pierre','974',-21.339,55.478],['Saint-Paul','974',-21.01,55.27],['Le Tampon','974',-21.278,55.517],['Mamoudzou','976',-12.78,45.227]);
  }
  return COMMUNES;
}
function choixVille(ville, pays, lat, lng, detail) {
  return `<li><button type="button" data-geo='${esc(JSON.stringify({ ville, pays, lat, lng }))}'>${esc(ville)} <span class="ou">${esc(detail)}</span></button></li>`;
}
async function searchCity(v) {
  const n = norm(v);
  let fr = [];
  if (!S.demo) {
    try {
      fr = (await (await fetch(`https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(v)}&fields=nom,centre,codeDepartement&boost=population&limit=6`)).json())
        .filter(c => c.centre).map(c => [c.nom, c.codeDepartement, c.centre.coordinates[1], c.centre.coordinates[0]]);
    } catch (e) { fr = []; }
  }
  if (!fr.length) {   // aperçu, ou service de l'État indisponible : liste intégrée des communes
    try {
      const all = await communes(), debut = [], dedans = [];
      for (const c of all) {
        const k = norm(c[0]);
        if (k.startsWith(n)) { if (debut.length < 6) debut.push(c); }
        else if (dedans.length < 6 && k.includes(n)) dedans.push(c);
        if (debut.length >= 6) break;
      }
      fr = debut.concat(dedans).slice(0, 6);
    } catch (e) { console.warn(e); }
  }
  const etr = ETRANGER.filter(c => norm(c[0]).startsWith(n)).slice(0, 3);
  if (norm($('#ville').value) !== n) return;   // la saisie a changé entre-temps
  $('#ville-sug').innerHTML = fr.map(c => choixVille(c[0], 'France', c[2], c[3], '(' + c[1] + ')')).join('') +
    etr.map(c => choixVille(c[0], c[1], c[2], c[3], c[1])).join('');
  $('#ville-sug').classList.toggle('hidden', !(fr.length + etr.length));
}
// Si la personne tape une ville sans cliquer sur une proposition : on prend la commune au nom exact
// (la plus peuplée s'il y en a plusieurs, la liste est triée par population) et on l'affiche pour qu'elle puisse corriger.
async function villeAuto(v) {
  const n = norm(v); if (!n) return null;
  let c = null;
  try { const all = await communes(); c = all.find(x => norm(x[0]) === n) || null; } catch (e) {}
  if (c) {
    const homonymes = COMMUNES.filter(x => norm(x[0]) === n).length;
    $('#ville-ok').textContent = `✓ ${c[0]} (${c[1]})` + (homonymes > 1 ? ' — pas la bonne ? Choisis-la dans la liste.' : '');
    return { ville: c[0], pays: 'France', lat: c[2], lng: c[3] };
  }
  const e = ETRANGER.find(x => norm(x[0]) === n);
  if (e) { $('#ville-ok').textContent = `✓ ${e[0]} (${e[1]})`; return { ville: e[0], pays: e[1], lat: e[2], lng: e[3] }; }
  return null;
}
async function geocodeAbroad(ville, pays) {
  const j = await (await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=fr&city=${encodeURIComponent(ville)}&country=${encodeURIComponent(pays)}`)).json();
  return j.length ? { ville, pays, lat: Number(j[0].lat), lng: Number(j[0].lon) } : null;
}
async function onSubmit(e) {
  e.preventDefault();
  const err = $('#err'), btn = $('#submit'), val = id => $('#' + id).value.trim();
  // L'erreur s'affiche sous le champ concerné, et la page y descend : sur téléphone, le champ est souvent hors de l'écran.
  const fail = (m, id) => {
    err.textContent = m; err.classList.remove('hidden'); btn.disabled = false; btn.querySelector('span').textContent = 'Inscrire ma plante';
    const champ = id && $('#' + id);
    if (champ) {
      const bloc = champ.closest('.champ'), p = document.createElement('p');
      p.className = 'err-champ'; p.id = 'err-' + id; p.textContent = m;
      bloc.appendChild(p); champ.classList.add('invalide'); champ.setAttribute('aria-invalid', 'true'); champ.setAttribute('aria-describedby', p.id);
      champ.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      setTimeout(() => champ.focus({ preventScroll: true }), 250);
    }
  };
  document.querySelectorAll('.err-champ').forEach(x => x.remove());
  document.querySelectorAll('#f .invalide').forEach(x => { x.classList.remove('invalide'); x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); });
  err.classList.add('hidden'); btn.disabled = true; btn.querySelector('span').textContent = 'Inscription…';
  const nom = val('nom');
  if (!nom) return fail('Donne un nom à ta plante.', 'nom');
  if (S.all.some(p => norm(p.nom) === norm(nom))) return fail('Ce nom est déjà pris, choisis-en un autre.', 'nom');
  if (!S.mere && !S.from) return fail('Choisis sa plante d\'origine dans la liste, ou indique qu\'elle ne vient d\'aucune plante du site.', 'from');
  if (S.mere && !val('espece')) return fail('Indique son espèce.', 'espece');
  const naissance = val('naissance');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(naissance)) return fail('Indique sa date de naissance, même approximative.', 'naissance');
  if (naissance > today()) return fail('Sa date de naissance ne peut pas être dans le futur.', 'naissance');
  const parN = S.from && S.by[S.from].naissance;
  if (parN && naissance < parN) return fail(`Une bouture ne peut pas être née avant sa plante d'origine (née le ${fmtJour(parN)}).`, 'naissance');
  let geo = S.geo;
  if (S.abroad) {
    if (!val('ville2') || !val('pays')) return fail('Indique la ville et le pays.', 'ville2');
    try { geo = await geocodeAbroad(val('ville2'), val('pays')); } catch { geo = null; }
    if (!geo) return fail('Cette ville est introuvable. Essaie une autre orthographe.', 'ville2');
  } else if (!geo) {
    geo = await villeAuto(val('ville'));
    if (!geo) return fail('Ville introuvable. Vérifie l\'orthographe, ou choisis-la dans la liste qui s\'affiche quand tu tapes.', 'ville');
    S.geo = geo;
  }
  const email = val('email');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Cet e-mail n\'est pas valide.', 'email');
  const aDonner = $('#a-donner').checked;
  if (aDonner && !email) return fail('Pour qu\'on puisse te demander une bouture, indique ton e-mail. Il reste caché.', 'email');
  const data = {
    aDonner, donne: aDonner,
    nom, naissance, parent: S.mere ? '' : S.from, espece: S.mere ? val('espece') : '',
    pseudo: val('pseudo'), message: val('message'), email,
    ville: geo.ville, pays: geo.pays, lat: geo.lat, lng: geo.lng, accord: true, website: val('website'),
    photo: S.photo ? S.photo.split(',')[1] : ''
  };
  attenteInscription(true, nom, !!data.photo);
  try {
    const res = await post(data);
    attenteInscription(false);
    if (!res.ok) return fail(res.error || 'L\'inscription n\'est pas passée. Réessaie.');
    if (res.visible === false) {
      show('#view-plant');
      $('#plant').innerHTML = `<h1>Merci</h1><p><span class="main" style="font-size:26px;color:var(--feuille)">${esc(nom)}</span> est enregistrée. Elle apparaîtra sur le site une fois validée.</p><p><a href="#registre">Voir toutes les familles</a></p>`;
      return;
    }
    if (!S.demo) {
      // on ajoute la plante tout de suite, sans recharger tout le tableur
      const par = S.by[data.parent];
      S.all.push({ ...data, photo: '', photoUrl: S.photo || '', code: res.code, parent: par ? par.code : null,
        date: new Date().toISOString(), visible: true });
      setData(S.all);
      setTimeout(() => load(), 4000);
    }
    btn.disabled = false; btn.querySelector('span').textContent = 'Inscrire ma plante';
    S.welcome = res.code; S.welcomeMail = !!email;
    location.hash = 'plante-' + res.code;
  } catch (x) {
    console.error(x);
    attenteInscription(false);
    fail('Le serveur ne répond pas. Vérifie ta connexion et réessaie.');
  }
}

function attenteInscription(on, nom, photo) {
  const o = $('#attente-inscription');
  clearTimeout(S.t1); clearTimeout(S.t2);
  window.onbeforeunload = on ? () => true : null;
  if (!on) { o.classList.add('hidden'); return; }
  const m = $('#attente-msg');
  m.textContent = 'On inscrit ' + nom + '…';
  o.classList.remove('hidden');
  S.t1 = setTimeout(() => { m.textContent = photo ? 'Sa photo fait le voyage jusqu\'au registre…' : 'On lui trouve sa place sur la carte…'; }, 3000);
  S.t2 = setTimeout(() => { m.textContent = 'Encore quelques secondes. Ne ferme pas la page 🌱'; }, 7000);
}

/* ─── fiche ─── */
function renderPlant(code) {
  show('#view-plant');
  const welcome = S.welcome === code; S.welcome = null;
  const p = S.by[code];
  if (!p) { $('#plant').innerHTML = `<h1>Plante introuvable</h1><p class="pale">Elle a peut-être été retirée du site.</p><p><a href="#registre">Voir toutes les familles</a></p>`; return; }
  const root = rootOf(p), kids = S.kids[p.code] || [], n = countDesc(p.code);
  const link = lienCourt(p);
  const par = parente(p);
  $('#plant').innerHTML = `

    ${welcome ? `<div class="bienvenue-carte" role="status">
      <h2>C'est fait&nbsp;!</h2>
      <p><span class="main">${esc(p.nom)}</span> est inscrite${p.generation === 0 ? ' et ouvre une nouvelle famille.' : ` dans la famille de ${esc(root.nom)}.`}</p>
      <p class="suite">Cette page est la fiche de ta plante&nbsp;: garde-la.</p>
      <div class="bienvenue-actions"><a class="btn btn-perso" href="#" id="vers-fiche"><img class="perso-img" src="dessins/perso-impermeable.png" alt="">Voir ma fiche</a><a class="btn btn-clair btn-perso" href="#" id="vers-offrir"><img class="perso-img" src="dessins/perso-carton.png" alt="">Offrir une bouture</a></div>
      <p class="suite petit">Tu as déjà fait des boutures de ${esc(p.nom)}&nbsp;? <a href="#inscrire-de-${p.code}">Inscris-les</a> ou envoie-leur son lien.</p>
    </div>` : ''}
    <p class="parente">${par ? cap(par) + '.' : 'Plante mère&nbsp;: sa famille commence avec elle.'}</p>
    <div class="feuillet">
      ${(() => { const nv = (S.nouvelles[p.code] || []).find(x => x.photo), im = imageDe(p);
        const src = im.photo ? im.src : nv ? imageUrl(nv.photo) : ''; return src ? `<div class="portrait"><img src="${esc(src)}" alt="Photo de ${esc(p.nom)}"></div>` : ''; })()}
      <div><h1>${esc(p.nom)}</h1>${p.message ? `<p class="mot">« ${esc(p.message)} »</p>` : ''}
        ${(() => { const m = medailles(p).filter(x => x[0] !== ''); return m.length ? `<p class="chiffres-fiche">${m.map(x => `<span><b>${x[0]}</b> ${x[1]}</span>`).join('<span aria-hidden="true"> · </span>')}</p>` : ''; })()}</div>
      <div class="etiq"><div class="titre">Famille de ${esc(root.nom)}</div><dl>
        <dt>Nom</dt><dd class="main">${esc(p.nom)}</dd>
        <dt>Espèce</dt><dd>${esc(root.espece)}</dd>
        <dt>Lieu</dt><dd>${place(p)}</dd>
        ${p.naissance ? `<dt>Née le</dt><dd>${fmtJour(p.naissance)}<br><span class="pale">${age(p.naissance)}</span></dd>` : ''}
        ${p.pseudo ? `<dt>Soignée par</dt><dd>${esc(p.pseudo)}</dd>` : ''}</dl></div>
    </div>
    ${p.donne ? `<div class="a-donner-fiche"><p><b>${esc(p.nom)} a des boutures à donner.</b> Tu en voudrais une&nbsp;?</p>
      <button type="button" class="btn btn-perso" data-demande="${p.code}"><img class="perso-img pastille" src="dessins/perso-joie.png" alt="">J'en voudrais une</button><div class="demande-zone" id="dz-${p.code}"></div></div>` : ''}
    ${offrirHTML(p, link, `Offrir une bouture de <span class="main" style="color:var(--feuille)">${esc(p.nom)}</span>.`)}
    <div class="section-fiche">
      <h2>Sa famille.</h2>
      ${S.all.filter(q => q.lignee === p.lignee).length > 1 ? `<div id="mini-carte" class="mini-carte" role="img" aria-label="Carte de la famille de ${esc(rootOf(p).nom)}"></div>
        <p class="centre petit"><a href="#carte" id="voir-grande-carte">Voir toute la famille sur la grande carte</a></p>` : ''}
      ${kids.length ? `<p class="pale">${plural(n, 'plante')} à ce jour.</p><ul class="registre" style="margin-top:20px">${kids.map(k => `<li>${treeNode(k, 0, 1)}</li>`).join('')}</ul>`
                    : `<p class="pale">${esc(p.nom)} attend sa première bouture. Ce sera peut-être la tienne.</p>`}
    </div>
    <div class="section-fiche carnet">
      <h2>Son carnet.</h2>
      ${(S.nouvelles[p.code] || []).length ? `<ol class="carnet-liste">${S.nouvelles[p.code].map(x => `<li><time>${fmtDate(x.date)}</time>
          ${x.photo ? `<img src="${esc(imageUrl(x.photo))}" alt="Photo de ${esc(p.nom)} le ${fmtDate(x.date)}" loading="lazy">` : ''}
          ${x.texte ? `<p>${esc(x.texte)}</p>` : ''}</li>`).join('')}</ol>`
        : `<p class="pale">Pas encore de nouvelles de ${esc(p.nom)}.</p>`}
      <p class="aide">Tu soignes cette plante&nbsp;? Ton lien pour donner des nouvelles est dans les e-mails du site.</p>
    </div>
    <p class="centre" style="margin-top:48px"><a href="#registre">Voir toutes les familles</a></p>`;
  brancherOffrir($('#plant .offrir'), p, link);
  const va = $('#vers-offrir'); if (va) va.onclick = e => { e.preventDefault(); document.querySelector('.offrir').scrollIntoView({ behavior: 'smooth' }); };
  const vf = $('#vers-fiche'); if (vf) vf.onclick = e => { e.preventDefault(); document.querySelector('.feuillet').scrollIntoView({ behavior: 'smooth' }); };
  const vg = $('#voir-grande-carte'); if (vg) vg.onclick = () => { S.filter = p.lignee; };
  requestAnimationFrame(() => renderMiniCarte(p));
}

/* ─── étiquette à imprimer ─── */
/* « Offrir une bouture » : le nom à dire, le lien, deux boutons. Le téléphone propose lui-même WhatsApp, SMS… */
function offrirHTML(p, link, titre) {
  return `<div class="offrir">
      <h2>${titre}</h2>
      <p class="nom-a-donner">Dis-lui le nom de ta plante&nbsp;: <span class="main">${esc(p.nom)}</span>. C'est ce nom qui rattache sa bouture à la famille. Le plus simple, c'est de lui envoyer le lien&nbsp;:</p>
      <p class="lien-court">${esc(link.replace(/^https?:\/\//, ''))}</p>
      <div class="partage">
        <button class="btn btn-perso" type="button" data-envoyer><img class="perso-img pastille" src="dessins/perso-porte.png" alt=""><span>Envoyer le lien</span></button>
        <button class="btn btn-clair btn-perso" type="button" data-copier><img class="perso-img" src="dessins/perso-cles.png" alt=""><span>Copier le lien</span></button>
      </div>
      ${groupeHTML(p, link)}
      <div class="carton-bloc"><div><p>Tu peux aussi glisser un petit carton dans le pot. Sept dessins au choix.</p><a class="btn btn-clair btn-perso" href="#etiquette-${p.code}"><img class="perso-img" src="dessins/perso-saute.png" alt="">Imprimer le carton</a></div>${miniCarton(p)}</div>
    </div>`;
}
function brancherOffrir(box, p, link) {
  const env = box.querySelector('[data-envoyer]');
  if (navigator.share) env.onclick = () => navigator.share({ title: 'Une bouture de ' + p.nom, text: msgDon(p, ''), url: link }).catch(() => {});
  else {
    env.querySelector('span').textContent = 'Envoyer par e-mail';
    env.onclick = () => { location.href = 'mailto:?subject=' + encodeURIComponent('Une bouture de ' + p.nom + ' pour toi') + '&body=' + encodeURIComponent(msgDon(p, link)); };
  }
  copierLien(box.querySelector('[data-copier]'), link);
}
function miniCarton(p) {
  return `<a class="mini-carton" href="#etiquette-${p.code}" aria-hidden="true" tabindex="-1"><img src="dessins/bouture-manteau-m.webp" alt="" loading="lazy"><span><small>Bouture de</small><b>${esc(p.nom)}</b></span></a>`;
}
function copierLien(btn, link) {
  btn.onclick = async () => {
    try { await navigator.clipboard.writeText(link); btn.lastChild.textContent = 'Lien copié'; }
    catch { prompt('Copie ce lien :', link); }
  };
}
function msgGroupe(p, link) {
  const esp = rootOf(p).espece;
  return `🌱 Bouture à offrir\n\nJ'ai une bouture de ma plante « ${p.nom} »${esp ? ` (${esp})` : ''} à offrir, à ${p.ville}. Gratuitement, bien sûr : ici, les plantes s'offrent.\n\nSi elle vous fait envie, écrivez-moi ! Une fois chez vous, vous pourrez l'inscrire pour qu'elle rejoigne sa famille, et suivre son voyage sur une carte : ${link}`;
}
function groupeHTML(p, link) {
  return `<details class="groupe"><summary>Proposer une bouture dans un groupe (Facebook, voisins, association…)</summary>
    <p class="petit">Un message prêt à copier, à modifier comme tu veux. Celui ou celle qui la recevra n'aura plus qu'à suivre le lien.</p>
    <textarea rows="7">${esc(msgGroupe(p, link))}</textarea>
    <div class="groupe-actions"><button class="btn btn-clair btn-perso copier-groupe" type="button"><img class="perso-img" src="dessins/perso-cles.png" alt=""><span>Copier le message</span></button>
    <a class="btn btn-clair btn-perso" href="dessins/visuel-partage.jpg" download="nos-racines-communes.jpg"><img class="perso-img" src="dessins/perso-porte.png" alt="">Télécharger l'image à joindre</a></div>
    <p class="petit psst">Psst&nbsp;: <a href="#questions" data-faq="faq-groupes">on t'a listé des endroits où proposer tes boutures</a>, si tu le souhaites.</p></details>`;
}
document.addEventListener('click', e => {
  const l = e.target.closest('[data-faq]'); if (!l) return;
  setTimeout(() => { const d = document.getElementById(l.dataset.faq); if (d) { d.open = true; d.scrollIntoView({ block: 'center' }); } }, 300);
});
document.addEventListener('click', async e => {
  const b = e.target.closest('.copier-groupe'); if (!b) return;
  const t = b.parentElement.querySelector('textarea');
  try { await navigator.clipboard.writeText(t.value); b.lastChild.textContent = 'Message copié'; } catch { t.select(); }
});
function msgDon(p, link) {
  return `Je t'ai offert une bouture de ${p.nom} 🌱 Inscris-la ici pour qu'elle rejoigne sa famille sur Nos racines communes${link ? ' : ' + link : '.'}`;
}
const DESSINS_CARTON = [
  ['bouture-manteau-m', "L'homme au manteau rempli de boutures"],
  ['train-lyon-m', 'Elle part vivre à Lyon'],
  ['tapissage-monstera-m', "C'est lui, le 1, le monstera"],
  ['photo-plantes-m', 'La photo de famille'],
  ['courrier-grenier-m', 'Le courrier au grenier'],
  ['immeuble-partage-m', "La plante qui descend d'un balcon à l'autre"],
  ['carte-des-fils-m', 'Les fils sur la carte'],
];
function renderEtiquette(code) {
  show('#view-etiquette');
  const p = S.by[code];
  if (!p) { $('#etiquette').innerHTML = `<h1>Plante introuvable</h1><p><a href="#accueil">Revenir à l'accueil</a></p>`; return; }
  $('#etiquette').innerHTML = `
    <div class="centre"><h1>Un petit carton pour ta bouture.</h1>
    <p class="pale" style="max-width:32em;margin:0 auto 40px">Glisse-le dans le pot ou accroche-le à la tige. La personne qui la reçoit saura d'où vient sa plante et où l'inscrire.</p></div>
    <div class="etq-apercu"><div class="etiquette-carte">
      <img id="etq-img" src="dessins/bouture-manteau-m.webp" alt="">
      <div>
        <p class="etq-de">Bouture de</p>
        <p class="etq-nom">${esc(p.nom)}</p>
        <p class="etq-mot" id="etq-mot"></p>
        <p class="etq-site">Donne-moi un nom et suis ma famille sur<br><b>${esc(adresseCourte(p))}</b></p>
      </div>
    </div></div>
    <div class="fiche etq-champs">
      <div class="champ"><p class="label-like" id="etq-choix-l">Le dessin</p>
        <div class="etq-choix" role="radiogroup" aria-labelledby="etq-choix-l">${DESSINS_CARTON.map(([f, t], i) =>
          `<button type="button" role="radio" aria-checked="${i === 0}" data-f="${f}" title="${esc(t)}"><img src="dessins/${f}.webp" alt="${esc(t)}" loading="lazy"></button>`).join('')}</div></div>
      <div class="champ"><label for="etq-txt">Ton petit mot</label>
        <textarea id="etq-txt" maxlength="110" rows="2" placeholder="Prends soin d'elle, elle aime la lumière douce."></textarea>
        <p class="aide">Facultatif, quelques mots suffisent.</p></div>
      <div class="champ"><label for="etq-sig">Signé</label>
        <input id="etq-sig" type="text" maxlength="30" value="${esc(p.pseudo || '')}" placeholder="Ton prénom"></div>
      <p class="centre"><button class="btn btn-perso" type="button" id="etq-print"><img class="perso-img" src="dessins/perso-saute.png" alt="">Imprimer</button></p>
      <p class="aide centre">Sur un papier un peu épais, c'est mieux. Découpe le long des pointillés.</p>
      <p class="aide centre etq-mobile">Pour imprimer, ouvre plutôt cette page sur un ordinateur. Ou envoie simplement le lien de ta plante.</p>
    </div>
    <p class="centre" style="margin-top:48px"><a href="#plante-${p.code}">Revenir à la fiche de ${esc(p.nom)}</a></p>`;
  const maj = () => {
    const t = $('#etq-txt').value.trim(), sig = $('#etq-sig').value.trim();
    $('#etq-mot').innerHTML = (t ? esc(t) : '') + (sig ? `<span class="etq-sig">${t ? '<br>' : ''}${esc(sig)}</span>` : '');
  };
  $('#etq-txt').addEventListener('input', maj); $('#etq-sig').addEventListener('input', maj); maj();
  document.querySelectorAll('.etq-choix button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.etq-choix button').forEach(x => x.setAttribute('aria-checked', x === b));
    $('#etq-img').src = `dessins/${b.dataset.f}.webp`;
  }));
  $('#etq-print').addEventListener('click', () => window.print());
}

/* ─── journal ─── */
function renderJournal() {
  show('#view-journal');
  $('#journal').innerHTML = S.journal.length ? S.journal.map(a => `<article class="article">
      <time>${fmtDate(a.date)}</time><h2>${esc(a.titre)}</h2>
      ${a.image ? `<figure class="polaroid"><img src="${esc(imageUrl(a.image))}" alt="" loading="lazy"><figcaption>${fmtDate(a.date)}</figcaption></figure>` : ''}
      ${String(a.texte).split(/\n\s*\n/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}
    </article>`).join('') : '<p class="vide">Le journal commence bientôt.</p>';
}

/* ─── carnet : donner des nouvelles de sa plante (lien personnel reçu par e-mail) ─── */
function renderCarnet(code, token) {
  show('#view-carnet');
  const p = S.by[code];
  if (!p || !token) { $('#carnet').innerHTML = `<h1>Lien incomplet</h1><p class="pale">Ouvre le lien tel qu'il est dans ton e-mail.</p>`; return; }
  $('#carnet').innerHTML = `<h1>Des nouvelles de <span class="main" style="color:var(--feuille)">${esc(p.nom)}</span>.</h1>
    <p class="pale" style="margin-bottom:32px">Une photo, quelques mots : ils s'ajouteront au carnet de sa fiche.</p>
    <form id="fc" novalidate>
      <div class="champ"><label for="fc-photo">Une photo <span class="pale" style="font-weight:400">(facultatif)</span></label>
        <label class="btn btn-clair" for="fc-photo" id="fc-photo-label" style="cursor:pointer"><img class="perso-img" src="dessins/perso-joie.png" alt=""><span>Choisir une photo</span></label>
        <input id="fc-photo" type="file" accept="image/*" class="sr">
        <img id="fc-apercu" class="hidden" alt="" style="display:block;max-width:100%;margin-top:14px;border-radius:12px"></div>
      <div class="champ"><label for="fc-texte">Quelques mots <span class="pale" style="font-weight:400">(facultatif)</span></label>
        <textarea id="fc-texte" rows="4" maxlength="400" placeholder="Elle a fait trois nouvelles feuilles, et elle grimpe sur l'étagère."></textarea></div>
      <p class="err hidden" id="fc-err" role="alert"></p>
      <p><button class="btn btn-perso" type="submit" id="fc-submit"><img class="perso-img" src="dessins/perso-pot.png" alt=""><span>Ajouter au carnet</span></button></p>
      <p><a href="#plante-${p.code}">Voir la fiche de ${esc(p.nom)}</a></p>
    </form>
    <div class="stock">
      <label class="case"><input type="checkbox" id="fc-stock" ${p.donne ? 'checked' : ''}> J'ai des boutures de ${esc(p.nom)} à donner.</label>
      <p class="aide">${esc(p.nom)} apparaît alors dans «&nbsp;Boutures à donner&nbsp;», sur l'accueil. Les demandes t'arrivent par e-mail, et ton adresse reste cachée tant que tu ne réponds pas.</p>
      <p class="aide" id="fc-stock-etat" role="status"></p>
    </div>`;
  $('#fc-stock').addEventListener('change', async e => {
    const on = e.target.checked, etat = $('#fc-stock-etat');
    etat.textContent = 'On enregistre…';
    try {
      const r = S.demo ? { ok: true } : await (await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify({ action: 'stock', code, token, on }) })).json();
      if (!r.ok) throw new Error(r.error);
      p.donne = on;
      etat.textContent = on ? 'C\'est noté : ' + p.nom + ' est dans les boutures à donner.' : 'C\'est noté : ' + p.nom + ' n\'est plus dans les boutures à donner.';
    } catch (x) { e.target.checked = !on; etat.textContent = x.message || 'Ça n\'a pas marché, réessaie dans un instant.'; }
  });
  let photo = null;
  $('#fc-photo').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { photo = await reduire(f, 1400); $('#fc-apercu').src = photo; $('#fc-apercu').classList.remove('hidden'); $('#fc-photo-label').lastChild.textContent = 'Changer de photo'; }
    catch (_) { photo = null; }
  });
  $('#fc').addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('#fc-err'), btn = $('#fc-submit'), texte = $('#fc-texte').value.trim();
    err.classList.add('hidden');
    if (!photo && !texte) { err.textContent = 'Ajoute une photo ou quelques mots.'; err.classList.remove('hidden'); return; }
    btn.disabled = true; btn.lastChild.textContent = 'Envoi…';
    try {
      const r = S.demo ? { ok: true } : await (await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify({ action: 'nouvelle', code, token, texte, photo: photo ? photo.split(',')[1] : '' }) })).json();
      if (!r.ok) throw new Error(r.error || 'Erreur');
      if (S.demo) setNouvelles([...Object.values(S.nouvelles).flat(), { code, date: new Date().toISOString(), texte, photo: photo || '' }]);
      else await load();
      location.hash = 'plante-' + code;
    } catch (x) { err.textContent = x.message || 'L\'envoi n\'a pas marché, réessaie dans un instant.'; err.classList.remove('hidden'); }
    finally { btn.disabled = false; btn.lastChild.textContent = 'Ajouter au carnet'; }
  });
}


/* ─── le quiz des plantes ─── */
const Q = { liste: [], i: 0, score: 0 };
function melange(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function quizImg(q) { return 'dessins/quiz/' + q.img + '.webp'; }
function niveauQuiz(i) { return i < 6 ? 'Facile' : i < 14 ? 'Moyen' : 'Difficile'; }
function renderQuiz() {
  show('#view-quiz');
  Q.liste = window.GIONO_QUIZ || []; Q.i = 0; Q.score = 0;
  $('#quiz-zone').innerHTML = `
    <div class="centre quiz-intro">
      <img class="quiz-visuel" src="dessins/quiz-visuel.webp" alt="" width="960" height="640">
      <h1>Le quiz des plantes.</h1>
      <p class="chapo">On reconnaît tous les logos des grandes marques, mais on arrive de moins en moins à reconnaître les plantes. Sauras-tu prouver le contraire&nbsp;?</p>
      <p class="quiz-regle">${Q.liste.length} photos, de la plus facile à la plus coriace. Après chaque réponse, un petit mot sur la plante pour savoir si elle est faite pour toi.</p>
      <button class="btn btn-perso" id="quiz-go"><img class="perso-img" src="dessins/perso-saute.png" alt="">Commencer</button>
    </div>`;
  $('#quiz-go').onclick = questionQuiz;
}
function questionQuiz() {
  const q = Q.liste[Q.i], suiv = Q.liste[Q.i + 1];
  if (suiv) new Image().src = quizImg(suiv);
  const choix = melange([q.nom, ...q.faux]);
  $('#quiz-zone').innerHTML = `
    <div class="quiz-tete"><span>${Q.i + 1} / ${Q.liste.length}</span><span>${niveauQuiz(Q.i)}</span><span>${Q.score} point${Q.score > 1 ? 's' : ''}</span></div>
    <div class="quiz-barre"><i style="width:${Q.i / Q.liste.length * 100}%"></i></div>
    <figure class="quiz-photo"><img src="${quizImg(q)}" alt="Quelle est cette plante ?" width="400" height="500"></figure>
    <h2 class="quiz-q">Quelle est cette plante&nbsp;?</h2>
    <div class="quiz-choix">${choix.map(c => `<button type="button" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <div id="quiz-fiche" aria-live="polite"></div>`;
  $('#quiz-zone').querySelector('.quiz-choix').onclick = e => {
    const b = e.target.closest('button'); if (!b || b.closest('.repondu')) return;
    const bon = b.dataset.c === q.nom; if (bon) Q.score++;
    const zone = b.parentNode; zone.classList.add('repondu');
    zone.querySelectorAll('button').forEach(x => { x.disabled = true; if (x.dataset.c === q.nom) x.classList.add('bon'); });
    if (!bon) b.classList.add('rate');
    const fin = Q.i === Q.liste.length - 1;
    $('#quiz-fiche').innerHTML = `
      <div class="quiz-fiche">
        <p class="quiz-verdict ${bon ? 'oui' : 'non'}">${bon ? 'Bien vu !' : 'Raté, c\'était'} <strong>${esc(q.nom)}</strong>${bon ? '' : '.'}</p>
        <p>${esc(q.anecdote)}</p>
        <dl class="quiz-soins">
          <div><dt>Entretien</dt><dd>${esc(q.entretien)}</dd></div>
          <div><dt>Lumière</dt><dd>${esc(q.lumiere)}</dd></div>
          <div><dt>Eau</dt><dd>${esc(q.eau)}</dd></div>
        </dl>
        <button class="btn" id="quiz-suite">${fin ? 'Voir mon score' : 'Plante suivante'}</button>
      </div>`;
    $('#quiz-suite').onclick = () => { Q.i++; fin ? finQuiz() : questionQuiz(); };
    $('#quiz-suite').focus({ preventScroll: true });
    $('#quiz-fiche').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  window.scrollTo(0, 0);
}
function finQuiz() {
  const s = Q.score, n = Q.liste.length;
  const mot = s === n ? 'Sans faute. Tu pourrais ouvrir une jardinerie.'
    : s > 15 ? 'Plus de 15 : preuve faite, tu reconnais les plantes aussi bien que les logos.'
    : s > 10 ? 'Pas mal du tout. Encore quelques-unes, et tu passes la barre des 15 : celle qui prouve le contraire.'
    : s > 5 ? 'Les plantes ont encore quelques secrets pour toi. Le plus simple, c\'est d\'en adopter une.'
    : 'Les logos ont gagné cette fois. Une bouture sur ton rebord de fenêtre, et ça va vite changer.';
  const url = 'https://' + (CFG.siteUrl || 'nosracinescommunes.fr') + '/#quiz';
  const texte = `J'ai eu ${s}/${n} au quiz des plantes de Nos racines communes. Sauras-tu faire mieux ?`;
  $('#quiz-zone').innerHTML = `
    <div class="centre quiz-fin">
      <p class="quiz-score"><strong>${s}</strong>/${n}</p>
      <p class="chapo">${mot}</p>
      <div class="actions entrees">
        <button class="btn btn-perso" id="quiz-partage"><img class="perso-img large" src="dessins/perso-courent.png" alt=""><span>Défier un ami</span></button>
        <button class="btn btn-clair" id="quiz-rejouer">Rejouer</button>
      </div>
      <p class="quiz-adopte"><a href="#recre">Retour à la récré</a></p>
      <p class="quiz-adopte">Une de ces plantes t'a fait envie ? Demande une bouture autour de toi, puis <a href="#inscrire">inscris-la ici</a>.</p>
    </div>`;
  window.scrollTo(0, 0);
  $('#quiz-rejouer').onclick = renderQuiz;
  $('#quiz-partage').onclick = async e => {
    if (navigator.share) { try { await navigator.share({ title: 'Le quiz des plantes', text: texte, url }); } catch (x) {} return; }
    try { await navigator.clipboard.writeText(texte + ' ' + url); $('#quiz-partage').lastChild.textContent = 'Lien copié !'; }
    catch (x) { $('#quiz-partage').insertAdjacentHTML('afterend', `<p class="quiz-lien">${esc(texte)} ${esc(url)}</p>`); }
  };
}

/* ─── offrir une bouture : retrouver sa plante, puis envoyer son lien ─── */
function renderOffrir() {
  show('#view-offrir');
  const inp = $('#o-cherche'), res = $('#o-res');
  inp.value = ''; res.innerHTML = ''; $('#o-partage').innerHTML = '';
  inp.oninput = () => {
    const q = norm(inp.value);
    if (!q) { res.innerHTML = ''; return; }
    const l = S.all.filter(p => norm(p.nom).includes(q)).slice(0, 6);
    res.innerHTML = l.length ? l.map(p => `<li><button type="button" data-c="${p.code}"><span class="main">${esc(p.nom)}</span> <span class="pale">${esc(p.ville || '')}</span></button></li>`).join('')
      : '<li class="pale" style="padding:10px 4px">Aucune plante à ce nom. Vérifie l\'orthographe, ou ajoute-la d\'abord.</li>';
  };
  res.onclick = e => { const b = e.target.closest('button'); if (b) offrirPour(S.by[b.dataset.c]); };
  if (matchMedia('(pointer:fine)').matches) inp.focus();
}
function offrirPour(p) {
  const link = lienCourt(p);
  $('#o-res').innerHTML = ''; $('#o-cherche').value = p.nom;
  $('#o-partage').innerHTML = offrirHTML(p, link, `Une bouture de <span class="main" style="color:var(--feuille)">${esc(p.nom)}</span>.`);
  brancherOffrir($('#o-partage .offrir'), p, link);
  $('#o-partage').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ─── navigation ─── */
function show(sel) {
  ['#view-home', '#view-form', '#view-plant', '#view-etiquette', '#view-carnet', '#view-journal', '#view-quiz', '#view-vie', '#view-faq', '#view-offrir'].forEach(s => $(s).classList.toggle('hidden', s !== sel));
  window.scrollTo(0, 0);
  if (sel === '#view-home') setTimeout(() => map && map.invalidateSize(), 50);
}
async function start() {
  document.querySelectorAll('[data-name]').forEach(n => n.textContent = CFG.siteName || 'Nos racines communes');
  $('#filtres').addEventListener('click', e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    S.filter = b.dataset.f;
    document.querySelectorAll('#filtres button').forEach(c => c.setAttribute('aria-pressed', c === b));
    renderMap();
  });
  initForm(); initCherche();
  if (CFG.contact) {   // adresse assemblée ici pour la cacher aux robots
    const adr = CFG.contact.join('@');
    $('#mail-btn').href = 'mailto:' + adr + '?subject=' + encodeURIComponent(CFG.siteName || 'Nos racines communes');
    $('#mail-txt').textContent = adr;
  }
  const cache = !S.demo && lireCache();
  if (cache) {
    appliquer(cache);
    // mise à jour silencieuse : on ne redessine que si quelque chose a changé
    load().then(ok => { if (ok && S.change) rafraichir(); });
  } else {
    const h = location.hash.slice(1);
    chargement(true, (h && !['accueil', 'carte', 'registre', 'ecrire', 'comment'].includes(h)) || location.search ? 'On va chercher les plantes…' : undefined);
    const ok = await load();
    chargement(false);
    if (!ok) {
      show('#view-home');
      $('#compte').textContent = 'Les plantes n\'ont pas pu être chargées. Réessaie dans un instant.';
      return;
    }
  }
  // anciennes adresses en ?plante=… : on les convertit
  if (q.get('plante')) return location.replace(BASE + '#plante-' + q.get('plante'));
  // lien court : nosracinescommunes.fr/giono → inscription, avec Giono déjà choisie
  if (q.get('de') && !q.get('inscrire')) {
    const v = q.get('de'), p = S.by[v.toUpperCase()] || S.all.find(x => norm(x.nom) === norm(v));
    return location.replace(BASE + (p ? '#inscrire-de-' + p.code : '#accueil'));
  }
  if (q.get('inscrire')) return location.replace(BASE + (q.get('de') ? '#inscrire-de-' + q.get('de') : '#inscrire'));
  window.addEventListener('hashchange', route);
  route();
}
function rafraichir() {
  // pas pendant qu'on remplit un formulaire ou un carton
  if (!$('#view-form').classList.contains('hidden') || !$('#view-etiquette').classList.contains('hidden') || !$('#view-carnet').classList.contains('hidden')) return;
  const y = scrollY; route(); window.scrollTo(0, y);
}
function route() {
  const h = location.hash.slice(1);
  if (h.startsWith('plante-')) renderPlant(h.slice(7).toUpperCase());
  else if (h === 'inscrire') renderForm();
  else if (h === 'inscrire-mere') renderForm(null, true);
  else if (h.startsWith('inscrire-de-')) renderForm(h.slice(12).toUpperCase());
  else if (h.startsWith('etiquette-')) renderEtiquette(h.slice(10).toUpperCase());
  else if (h === 'journal') renderJournal();
  else if (h === 'quiz') renderQuiz();
  else if (h === 'offrir') renderOffrir();
  else if (h === 'recre' || h === 'arrivees') { show('#view-vie'); renderArrivees(); renderRecords(); }
  else if (h === 'questions') show('#view-faq');
  else if (h.startsWith('carnet-')) { const r = h.slice(7), i = r.indexOf('-'); renderCarnet(r.slice(0, i).toUpperCase(), i > 0 ? r.slice(i + 1) : ''); }
  else {
    renderHome();
    const cible = { carte: '#carte', registre: '#registre-section', ecrire: '#ecrire', donner: '#donner' }[h];
    if (cible) setTimeout(() => $(cible).scrollIntoView(), 60);
  }
  requestAnimationFrame(apparitions);
}

/* ─── apparition douce au défilement, et bouton « revenir en haut » ─── */
// Seuls les dessins de Pierre se dévoilent, une fois, du bas vers le haut. Tout le reste est là tout de suite.
// Rien n'est caché si le navigateur ne sait pas faire, ou si la personne a demandé moins d'animations.
const CALME = matchMedia('(prefers-reduced-motion: reduce)');
let observateur;
function apparitions() {
  if (CALME.matches || !('IntersectionObserver' in window)) return;
  observateur ||= new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('vu'); observateur.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px', threshold: .12 });
  document.querySelectorAll('main img.illus, main img.illus-carte')
    .forEach(el => {
      if (el.closest('.hero') || el.dataset.apparu) return;
      el.dataset.apparu = '1';
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) return;     // déjà à l'écran : on ne le fait pas clignoter
      el.classList.add('apparait'); observateur.observe(el);
    });
}
(() => {
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'haut'; b.className = 'haut';
  b.setAttribute('aria-label', 'Revenir en haut de la page'); b.title = 'Revenir en haut';
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>';
  document.body.appendChild(b);
  let prevu = false;
  const maj = () => {
    prevu = false; b.classList.toggle('visible', scrollY > innerHeight * 1.2);
    // un saut rapide (lien, bouton) peut passer par-dessus un élément sans le croiser : on l'affiche quand même
    document.querySelectorAll('.apparait:not(.vu)').forEach(el => {
      if (el.getBoundingClientRect().top < innerHeight) { el.classList.add('vu'); observateur && observateur.unobserve(el); }
    });
  };
  addEventListener('scroll', () => { if (!prevu) { prevu = true; requestAnimationFrame(maj); } }, { passive: true });
  b.addEventListener('click', () => {
    scrollTo({ top: 0, behavior: CALME.matches ? 'auto' : 'smooth' });
    document.querySelector('.brand').focus({ preventScroll: true });
  });
})();

/* ─── plantes fictives pour l'aperçu ─── */
function demoData() {
  const C = {
    clichy: ['Clichy', 48.904, 2.306], paris: ['Paris', 48.857, 2.352], stouen: ['Saint-Ouen-sur-Seine', 48.912, 2.334],
    levallois: ['Levallois-Perret', 48.895, 2.287], lyon: ['Lyon', 45.764, 4.836], nantes: ['Nantes', 47.218, -1.554],
    bordeaux: ['Bordeaux', 44.838, -0.579], lille: ['Lille', 50.629, 3.057], montreuil: ['Montreuil', 48.861, 2.443],
    grenoble: ['Grenoble', 45.188, 5.724], annecy: ['Annecy', 45.899, 6.129], geneve: ['Genève', 46.204, 6.143, 'Suisse'],
    rennes: ['Rennes', 48.117, -1.678], brest: ['Brest', 48.39, -4.486], bruxelles: ['Bruxelles', 50.847, 4.357, 'Belgique'],
    toulouse: ['Toulouse', 43.605, 1.444], marseille: ['Marseille', 43.296, 5.37], aix: ['Aix-en-Provence', 43.529, 5.447],
    dijon: ['Dijon', 47.322, 5.041], strasbourg: ['Strasbourg', 48.573, 7.752], tours: ['Tours', 47.394, 0.685], arles: ['Arles', 43.677, 4.631]
  };
  const rows = [
    ['GIONO', 'Giono', null, 'Pierre', 'clichy', '', 'Pothos'],
    ['A1', 'Lucette', 'GIONO', 'Léa', 'paris', 'Sur l\'étagère de la cuisine, elle déborde déjà.'],
    ['A2', 'Bastide', 'GIONO', 'Malik', 'stouen', ''], ['A3', 'Petite Tige', 'GIONO', 'Sophie', 'levallois', 'Ma première plante qui survit.'],
    ['A4', 'Manosque', 'GIONO', 'Antoine', 'lyon', ''], ['A5', 'Brume', 'GIONO', 'Camille', 'nantes', 'Trouvée sur Leboncoin, quelle belle idée.'],
    ['B1', 'Garonne', 'A1', 'Jules', 'bordeaux', ''], ['B2', 'Lilas', 'A1', 'Nina', 'lille', 'Offerte ensuite à ma voisine du dessous.'],
    ['B3', 'Mimi', 'A1', 'Hugo', 'montreuil', ''], ['B4', 'Belledonne', 'A4', 'Margaux', 'grenoble', ''],
    ['B5', 'Lac', 'A4', 'Yanis', 'annecy', ''], ['B6', 'Frontière', 'A4', 'Elsa', 'geneve', 'Elle a passé la frontière.'],
    ['B7', 'Vilaine', 'A5', 'Romain', 'rennes', ''], ['B8', 'Iroise', 'A5', 'Chloé', 'brest', ''],
    ['C1', 'Manneken', 'B2', 'Thomas', 'bruxelles', ''], ['C2', 'Capitole', 'B1', 'Inès', 'toulouse', ''],
    ['C3', 'Calanque', 'B4', 'Bastien', 'marseille', ''], ['D1', 'Sainte-Victoire', 'C3', 'Rose', 'aix', 'Arrière-arrière-petite-fille de Giono.'],
    ['COLETTE', 'Colette', null, 'Inès', 'lyon', 'Un monstera de douze ans, très généreux.', 'Monstera'],
    ['E1', 'Moutarde', 'COLETTE', 'Paul', 'dijon', ''], ['E2', 'Kougelhopf', 'COLETTE', 'Lou', 'strasbourg', ''], ['E3', 'Loire', 'E1', 'Théo', 'tours', ''],
    ['MIREILLE', 'Mireille', null, 'Mireille', 'arles', 'Le pilea de ma grand-mère.', 'Pilea'], ['F1', 'Mistral', 'MIREILLE', 'Sam', 'marseille', '']
  ];
  const by = {};
  return rows.map(([code, nom, parent, pseudo, city, message, espece], i) => {
    const [ville, lat, lng, pays = 'France'] = C[city], par = parent ? by[parent] : null;
    return by[code] = { code, nom, parent, pseudo, ville, pays, lat, lng, message, espece: espece || '',
      lignee: par ? par.lignee : code, generation: par ? par.generation + 1 : 0, date: new Date(2026, 3, 1 + i * 8).toISOString(),
      naissance: par ? new Date(2026, 2, 10 + i * 8).toISOString().slice(0, 10) : ({ GIONO: '2023-04-12', COLETTE: '2014-06-01', MIREILLE: '2019-09-20' })[code] };
  });
}
function demoNouvelles() {
  return [
    { code: 'GIONO', date: '2026-11-20T10:00:00Z', texte: 'Il a gagné un tuteur en coco et grimpe enfin vers le plafond.', photo: '' },
    { code: 'GIONO', date: '2026-06-02T10:00:00Z', texte: 'Trois boutures dans l\'eau sur le rebord de la fenêtre, prêtes à partir.', photo: '' }
  ];
}
function demoJournal() {
  return [
    { date: '2026-11-25T08:00:00Z', titre: 'Défi : une bouture pour un inconnu', texte: "Cet hiver, offre une bouture à quelqu'un que tu ne connais pas encore, via Leboncoin, un groupe Facebook ou une annonce dans ton quartier. Une rencontre, une plante qui change de main, et la famille s'agrandit un peu plus loin.\n\nRaconte-moi comment ça s'est passé !" },
    { date: '2026-11-23T10:00:00Z', titre: 'Des racines entre nous', texte: "On a tous besoin de nature. D'un peu de vert sur un rebord de fenêtre, d'une feuille qui se déplie un matin, de quelque chose de vivant qui pousse à côté de nous, même en ville, même dans un petit appartement.\n\nPourtant, la nature s'achète de plus en plus, en pot, en jardinerie, comme n'importe quel objet. Je crois qu'elle peut être autre chose qu'une marchandise : une façon de créer du lien entre les gens, de se retrouver, de se reconnecter un peu, à elle comme aux autres.\n\nC'est de là qu'est né ce site. Tout a commencé avec Giono, mon pothos, qui pousse plus vite que je ne le taille. Plutôt que de jeter les tiges, j'ai commencé à les offrir. Puis il y a eu mon basilic et ma ciboulette, si faciles à partager qu'ils ne devraient pas avoir à passer par un rayon de supermarché ni finir sur un ticket de caisse.\n\nIl ne s'agit pas de faire une révolution verte, juste de repenser un peu notre manière de partager. Quand on fait une bouture, on a déjà envie de donner une autre vie à sa plante, et de donner un peu de soi au passage. Ce site garde simplement la trace de ces petits gestes, pour voir jusqu'où ils vont.\n\nChaque bouture offerte est une racine de plus entre nous. J'espère que celle-ci voyagera loin.\n\nPierre" }
  ];
}

start();
}
