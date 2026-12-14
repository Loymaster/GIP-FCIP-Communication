/* Mots clés en relief, commun aux outils de visuels (réseaux sociaux et supports imprimés).
 *
 * Balisage manuel, dans n'importe quel champ de texte :
 *   *mots*  → en gras (mot clé)        _mots_  → en italique
 * Un astérisque ou un tiret bas au milieu d'un mot (adresse, fichier) n'est pas pris pour une balise.
 *
 * Détection automatique (titres, citations) : chiffres et leur nom (« 523 mobilités »), sigles (VAE, CFA),
 * vocabulaire de la formation et de l'emploi, puis les mots porteurs les plus longs. Deux groupes au plus en
 * gras ; dans un texte assez long, un groupe de plus en italique, pour varier la mise en relief dans la ligne.
 *
 * Script classique : expose window.MotsCles.
 */
(function () {
  'use strict';

  const sansAccent = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  // Mots vides : jamais mis en relief seuls
  const VIDES = new Set(('a à au aux avec ce ces cet cette chez comme dans de des du d elle elles en entre est et été être '
    + 'il ils je la le les leur leurs l lui ma mais me mes moi mon ne ni nos notre nous on ont ou où par pas plus pour qu '
    + 'que qui quoi s sa sans se ses si son sont sous sur ta te tes toi ton tous tout toute toutes très tu un une vers vos '
    + 'votre vous y c j m n t avoir fait faire peut peuvent bien aussi donc car or dont ici là cela ça déjà encore '
    + 'quand comment pourquoi quel quelle quels quelles chaque autre autres même mêmes après avant depuis pendant').split(' ').map(sansAccent));

  // Vocabulaire du GIP FCIP : formation, emploi, dispositifs (comparé sans accents, au début du mot)
  const LEXIQUE = ['apprentissage', 'apprenti', 'alternance', 'alternant', 'formation', 'former', 'formez', 'formateur', 'formatrice',
    'competence', 'diplome', 'certifi', 'qualifi', 'experience', 'reconversion', 'reconvertir', 'emploi', 'metier', 'recrut', 'embauch',
    'orientation', 'avenir', 'reussi', 'reussite', 'gratuit', 'nouveau', 'nouvelle', 'inscription', 'inscrivez', 'inscrire', 'forum',
    'salon', 'mobilite', 'erasmus', 'europe', 'international', 'bilan', 'accompagn', 'insertion', 'numerique', 'handicap', 'inclusion',
    'entreprise', 'salarie', 'jeune', 'adulte', 'pedagog', 'decouvr', 'rencontr', 'ouvertes', 'temoign', 'parcours', 'projet',
    'evolution', 'evoluer', 'carriere', 'savoir-faire', 'talent', 'stage', 'cpf', 'afest', 'vae', 'greta', 'cfa', 'cafoc', 'dava',
    'dabm', 'retraite', 'remplacer', 'transmettre', 'transmission', 'innovation', 'ia', 'intelligence'];
  const duLexique = (mot) => { const m = sansAccent(mot); return LEXIQUE.some(r => m === r || (r.length >= 4 && m.startsWith(r))); };

  /* ----- Balisage manuel : *gras* et _italique_ ----- */
  const AV = '(^|[\\s(«“"\'’\\[/-])', AP = '(?=$|[\\s).,;:!?»”"\'’\\]/-])';
  const RE_G = new RegExp(AV + '\\*(?=\\S)([^*\\n]*?\\S)\\*' + AP, 'g');
  const RE_I = new RegExp(AV + '_(?=\\S)([^_\\n]*?\\S)_' + AP, 'g');
  const aMarques = (t) => { RE_G.lastIndex = 0; RE_I.lastIndex = 0; const r = RE_G.test(t) || RE_I.test(t); RE_G.lastIndex = 0; RE_I.lastIndex = 0; return r; };
  // \u0001 / \u0002 : début et fin du gras · \u0003 / \u0004 : début et fin de l'italique
  const coder = (t) => String(t == null ? '' : t).replace(RE_G, (m, a, x) => a + '\u0001' + x + '\u0002').replace(RE_I, (m, a, x) => a + '\u0003' + x + '\u0004');

  /* Texte balisé → morceaux { t, b, i } (balises retirées) */
  function enRuns(t) {
    const s = coder(t), res = []; let b = false, i = false, cur = '';
    const pousser = () => { if (cur) res.push({ t: cur, b, i }); cur = ''; };
    for (const ch of s) {
      if (ch === '\u0001') { pousser(); b = true; } else if (ch === '\u0002') { pousser(); b = false; }
      else if (ch === '\u0003') { pousser(); i = true; } else if (ch === '\u0004') { pousser(); i = false; }
      else cur += ch;
    }
    pousser();
    return res.length ? res : [{ t: '', b: false, i: false }];
  }
  const sans = (t) => enRuns(t).map(r => r.t).join('');

  /* HTML déjà échappé : balises manuelles → <b> / <i> */
  const versHtml = (h) => coder(h).replace(/\u0001/g, '<b>').replace(/\u0002/g, '</b>').replace(/\u0003/g, '<i>').replace(/\u0004/g, '</i>');

  /* ----- Détection automatique ----- */
  /* Renvoie les groupes à mettre en relief : [{ debut, fin, style: 'b' | 'i' }], positions dans le texte. */
  function analyser(texte) {
    const t = String(texte || ''), mots = [];
    const re = /[\p{L}\p{N}][\p{L}\p{N}'’+\-]*%?/gu; let m;
    while ((m = re.exec(t))) {
      let x = m[0].replace(/['’]$/, ''), debut = m.index;
      const el = /^(l|d|qu|j|n|s|c|m|t|jusqu|lorsqu|puisqu)['’](?=\p{L})/iu.exec(x);          // « l’AFEST » : l'article reste hors du relief
      if (el) { debut += el[0].length; x = x.slice(el[0].length); }
      mots.push({ x, debut, fin: debut + x.length });
    }
    const n = mots.length; if (n < 3) return [];
    const toutMaj = t === t.toUpperCase(), espace = (a, b) => /^[\s ]+$/.test(t.slice(mots[a].fin, mots[b].debut));
    for (const [k, w] of mots.entries()) {
      const nu = sansAccent(w.x), vide = VIDES.has(nu), avant = t.slice(0, w.debut).replace(/\p{L}+['’]$/u, '').trim(), debutPhrase = !avant || /[.!?«“:]$/.test(avant);
      let s = 0;
      if (/^(19|20)\d\d$/.test(w.x)) s = 3;                                             // année
      else if (/\d/.test(w.x)) s = /\d{2,}|%/.test(w.x) || (mots[k + 1] && !VIDES.has(sansAccent(mots[k + 1].x))) ? 6 : 3;
      else if (!toutMaj && /^[A-ZÉÈ]{2,}\+?$/.test(w.x)) s = 5;                        // sigle
      else if (/^erasmus\+?$/i.test(w.x)) s = 5;
      else if (!vide && duLexique(nu)) s = 4;
      else if (!toutMaj && !debutPhrase && /^\p{Lu}/u.test(w.x)) s = 3.5;               // nom propre (lieu, événement)
      else if (!vide && nu.length >= 7) s = 1 + nu.length / 10;
      else if (!vide && nu.length >= 5) s = 0.6;
      w.s = s; w.vide = vide; w.k = k;
    }
    // un chiffre emmène le nom qui le suit (« 523 mobilités », « 3 ans »)
    const lies = new Map();
    for (let k = 0; k < n - 1; k++) if (/\d/.test(mots[k].x) && !mots[k + 1].vide && espace(k, k + 1)) lies.set(k, k + 1);
    const nMax = n <= 4 ? 1 : n <= 8 ? 2 : 3, limite = Math.max(1, Math.floor(n / 2));
    const groupesDe = (ens) => {
      const ks = [...ens].sort((a, b) => a - b), gs = [];
      for (const k of ks) {
        const g = gs[gs.length - 1];
        // contigus, ou séparés par un seul petit mot (« Foire de Châlons », « 2 ou 3 ans »)
        const pont = g && g.kFin === k - 2 && /^(de|du|des|d|ou|et|à|en|sur)$/i.test(mots[k - 1].x) && espace(k - 2, k - 1) && espace(k - 1, k);
        if (g && ((g.kFin === k - 1 && espace(k - 1, k)) || pont)) { g.kFin = k; g.fin = mots[k].fin; g.s = Math.max(g.s, mots[k].s); }
        else gs.push({ kFin: k, debut: mots[k].debut, fin: mots[k].fin, s: mots[k].s });
      }
      return gs;
    };
    const tries = mots.filter(w => w.s > 0).sort((a, b) => b.s - a.s || b.x.length - a.x.length);
    let pris = new Set();
    for (const w of tries) {
      if (pris.size && w.s < 2) break;                                      // au-delà du premier, seulement des mots vraiment porteurs
      const essai = new Set(pris); essai.add(w.k); if (lies.has(w.k)) essai.add(lies.get(w.k));
      if (essai.size > limite || groupesDe(essai).length > nMax) continue;  // jamais plus de la moitié du texte, ni trop de groupes
      pris = essai;
    }
    const groupes = groupesDe(pris);
    // les plus forts en gras ; dans un texte assez long, le plus faible passe en italique
    const parScore = groupes.slice().sort((a, b) => b.s - a.s || (b.fin - b.debut) - (a.fin - a.debut));
    parScore.forEach((g, i) => { g.style = n >= 6 && groupes.length >= 2 && i === parScore.length - 1 && g.s < 6 ? 'i' : 'b'; });
    return groupes.map(g => ({ debut: g.debut, fin: g.fin, style: g.style }));
  }

  /* Texte brut → texte balisé (*…* / _…_) ; laissé tel quel s'il porte déjà des balises */
  function baliser(texte) {
    const t = String(texte || ''); if (!t.trim() || aMarques(t)) return t;
    const G = analyser(t); if (!G.length) return t;
    let r = '', p = 0;
    for (const g of G) { const m = g.style === 'b' ? '*' : '_'; r += t.slice(p, g.debut) + m + t.slice(g.debut, g.fin) + m; p = g.fin; }
    return r + t.slice(p);
  }

  /* HTML (supports imprimés) : enveloppe les mots clés dans <b class="mc"> / <i class="mc">.
     Rien n'est fait si le texte porte déjà une mise en valeur choisie par l'usager (<b>, <i>, <strong>, <em>, <mark>). */
  const MANUEL = /<(b|strong|i|em|mark)(\s|>)(?![^>]*class="mc")|<span[^>]*\sdata-(g|i)=/i;
  function retirer(html) { return String(html || '').replace(/<(b|i) class="mc">([\s\S]*?)<\/\1>/g, '$2'); }
  function html(h) {
    const src = retirer(h); if (!src.trim() || MANUEL.test(src) || typeof document === 'undefined') return src;
    const box = document.createElement('div'); box.innerHTML = src;
    const noeuds = []; const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); let x;
    while ((x = w.nextNode())) noeuds.push(x);
    // texte complet, les <br> comptent comme des espaces
    let plat = '', pos = [];
    for (const nd of noeuds) { pos.push(plat.length); plat += nd.nodeValue; if (nd.nextSibling && nd.nextSibling.nodeName === 'BR') plat += ' '; }
    const G = analyser(plat); if (!G.length) return src;
    // de la fin vers le début, pour garder les positions valables
    for (const g of G.slice().reverse()) {
      const i = noeuds.findIndex((nd, j) => pos[j] <= g.debut && g.debut < pos[j] + nd.nodeValue.length);
      if (i < 0 || g.fin > pos[i] + noeuds[i].nodeValue.length) continue;          // un groupe à cheval sur deux lignes est laissé
      const nd = noeuds[i], a = g.debut - pos[i], b = g.fin - pos[i];
      const milieu = nd.splitText(a); milieu.splitText(b - a);
      const env = document.createElement(g.style === 'b' ? 'b' : 'i'); env.className = 'mc';
      milieu.parentNode.insertBefore(env, milieu); env.append(milieu);
    }
    return box.innerHTML;
  }

  /* Typographie française : un signe ne reste jamais seul en début de ligne. L'espace devant ! ? : ; » % et
     après « devient insécable, de même qu'entre un nombre et ce qui le suit (« 3 ans », « 12 h »), et devant un tiret
     d'incise isolé. */
  const RE_INS = [[/[ \t]+([!?:;»%€])/g, '\u00A0$1'], [/«[ \t]+/g, '«\u00A0'], [/(\d)[ \t]+(?=[\p{L}%€]{1,4}\b|\d{3}\b)/gu, '$1\u00A0'], [/[ \t]+([–—])(?=[ \t])/g, '\u00A0$1']];
  function insecables(t) { let r = String(t == null ? '' : t); for (const [re, v] of RE_INS) r = r.replace(re, v); return r; }
  /* Même chose dans un fragment HTML déjà affiché (nœuds de texte), sans toucher aux balises */
  function insecablesDom(racine) {
    if (!racine || typeof document === 'undefined') return;
    const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT); const L = []; let n;
    while ((n = w.nextNode())) L.push(n);
    L.forEach((nd, i) => {
      let v = insecables(nd.nodeValue);
      // espace en fin de nœud suivie d'un signe au début du nœud suivant (« mot <b>!</b> »)
      const s = L[i + 1]; if (/[ \t]$/.test(v) && s && /^[!?:;»%]/.test(s.nodeValue)) v = v.replace(/[ \t]+$/, '\u00A0');
      if (v !== nd.nodeValue) nd.nodeValue = v;
    });
  }

  window.MotsCles = { analyser, baliser, enRuns, sans, aMarques, versHtml, html, retirer, insecables, insecablesDom };
})();
