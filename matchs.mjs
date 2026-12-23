// Virage : choisit les 10 matchs du jour. Node 20 ou plus, aucune dépendance.
//   node matchs.mjs demo   essai avec de faux matchs, sans clé
//   node matchs.mjs        vrais matchs, écrits dans matchs.json
//   ajouts.txt             vos matchs ajoutés à la main (coupes, autres championnats), un par ligne :
//   2026-12-23 19:00 | Championnat grec | Olympiakos - AEK | 1.80 3.50 4.20 | 2-1
//   heure de Paris ; les cotes (domicile nul extérieur) et le résultat sont facultatifs
// Les clés se mettent dans un fichier .env, jamais dans le code ni sur GitHub.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

/* ===================== RÉGLAGES : tout se change ici ===================== */
export const R = {
  max: 10, foot: 6, autres: 4, parSport: 3, // base 6 / 4, 3 au plus par autre sport ; les places vides vont aux meilleurs restants
  seuil: 60, seuilCreux: 40,        // note minimum, puis note acceptée s'il reste de la place
  seuilVide: 25, minimum: 6,        // soirée très creuse : on descend jusque-là pour avoir au moins 6 matchs
  decouverte: 25,                   // au moins 1 match de chaque sport s'il atteint cette note
  incontournable: 90,               // passe même si le quota de son sport est plein
  sortie: 20,                       // les matchs du lendemain sont visibles à 20 h, heure de Paris
  avance: 1,                        // préparés 1 h avant, au cas où le robot a du retard
  finDeSoiree: 10,                  // un match NBA à 2 h du matin compte pour la soirée d'avant
  forcer: [], exclure: [],          // vos corrections à la main, ex. ['foot-12345']
  toutAfficher: ['WC', 'EC'],       // Coupe du monde et Euro : tous les matchs, même au-delà de 10
};
const COMPET = {                    // [nom affiché, points de hype]
  WC: ['Coupe du monde', 60], EC: ['Euro', 60], CL: ['Ligue des champions', 50], FL1: ['Ligue 1', 40],
  PL: ['Premier League', 35], PD: ['Liga', 35], SA: ['Serie A', 28], BL1: ['Bundesliga', 28],
  PPL: ['Liga Portugal', 12], DED: ['Eredivisie', 12], ELC: ['Championship', 5], BSA: ['Brasileirão', 5],
};
// Compétitions absentes de football-data.org, prises chez API-Football (hier, aujourd'hui, demain)
//   node matchs.mjs championnats   affiche les noms exacts disponibles aujourd'hui, pour en ajouter
const AUTRES = {                    // 'Pays|Nom chez API-Football': [nom affiché, points]
  'France|Coupe de France': ['Coupe de France', 38], 'France|Trophée des Champions': ['Trophée des Champions', 50],
  'World|UEFA Europa League': ['Ligue Europa', 32], 'World|UEFA Europa Conference League': ['Ligue Conférence', 22], 'World|UEFA Super Cup': ["Supercoupe d'Europe", 45], 'World|FIFA Club World Cup': ['Mondial des clubs', 40],
  'World|UEFA Nations League': ['Ligue des nations', 38], 'World|Africa Cup of Nations': ['CAN', 45], 'World|Copa America': ['Copa América', 45],
  'England|FA Cup': ['FA Cup', 26], 'England|League Cup': ['Coupe de la Ligue anglaise', 22], 'Spain|Copa del Rey': ["Coupe d'Espagne", 26], 'Spain|Super Cup': ["Supercoupe d'Espagne", 38], 'Italy|Coppa Italia': ["Coupe d'Italie", 22], 'Italy|Super Cup': ["Supercoupe d'Italie", 32], 'Germany|DFB Pokal': ["Coupe d'Allemagne", 22],
  'Belgium|Jupiler Pro League': ['Championnat belge', 18], 'Greece|Super League 1': ['Championnat grec', 18], 'Turkey|Süper Lig': ['Championnat turc', 18], 'Saudi-Arabia|Pro League': ['Championnat saoudien', 15], 'Saudi-Arabia|Super Cup': ['Supercoupe saoudienne', 25],
};
const ALIAS = { 'paris saint germain': 'paris saint-germain', marseille: 'olympique de marseille', lyon: 'olympique lyonnais', lens: 'racing club de lens', 'saint etienne': 'saint-étienne', rennes: 'stade rennais', barcelona: 'fc barcelona', 'atletico madrid': 'club atlético de madrid', inter: 'internazionale', 'sporting cp': 'sporting clube' };
const POP = {                       // popularité de 0 à 20, 3 si le club est absent
  foot: { 'paris saint-germain': 20, 'olympique de marseille': 18, 'olympique lyonnais': 15, 'monaco': 12, 'lille': 11, 'racing club de lens': 12, 'nice': 9, 'rennais': 8, 'saint-étienne': 10, 'strasbourg': 8, 'nantes': 8, 'bordeaux': 8,
    'real madrid': 20, 'fc barcelona': 20, 'club atlético de madrid': 13, 'manchester city': 18, 'manchester united': 17, 'liverpool': 18, 'arsenal': 17, 'chelsea': 16, 'tottenham': 12, 'newcastle': 9,
    'juventus': 14, 'ac milan': 14, 'internazionale': 14, 'napoli': 12, 'as roma': 11, 'bayern': 18, 'borussia dortmund': 14, 'leverkusen': 11, 'benfica': 9, 'sporting clube': 8, 'fc porto': 8, 'ajax': 9,
    'club brugge': 9, 'anderlecht': 8, 'olympiakos': 10, 'panathinaikos': 9, 'aek athens': 8, 'galatasaray': 11, 'fenerbah': 10, 'besiktas': 8, 'al-nassr': 10, 'al-hilal': 9 },
  basket: { lakers: 20, warriors: 19, spurs: 20, celtics: 17, knicks: 17, thunder: 16, nuggets: 15, mavericks: 14, bucks: 13, heat: 12, '76ers': 12, timberwolves: 12, rockets: 12, bulls: 11, cavaliers: 11, suns: 11, clippers: 10, paris: 14, monaco: 13, villeurbanne: 11, 'real madrid': 12, barcelona: 10, olympiacos: 9, panathinaikos: 9, fenerbah: 9 },
  nfl: { chiefs: 18, cowboys: 17, eagles: 15, '49ers': 15, packers: 14, bills: 14, patriots: 13, ravens: 13, steelers: 13, lions: 13, rams: 11, seahawks: 11, bears: 11, giants: 10, dolphins: 10, bengals: 10 },
  rugby: { france: 20, ireland: 15, england: 15, 'south africa': 15, 'new zealand': 16, wales: 11, scotland: 11, italy: 9, toulouse: 18, toulon: 14, rochelle: 14, clermont: 13, bordeaux: 15, racing: 12, 'stade fran': 12, lyon: 10, montpellier: 10, bayonne: 11, pau: 9, castres: 9, leinster: 12 },
  nhl: { canadiens: 15, 'maple leafs': 13, rangers: 13, oilers: 14, bruins: 12, penguins: 11, capitals: 11, 'golden knights': 11, avalanche: 11, panthers: 11, blackhawks: 10, lightning: 10 },
};
const RIVAUX = {
  foot: [['paris saint-germain', 'olympique de marseille'], ['olympique lyonnais', 'saint-étienne'], ['olympique lyonnais', 'olympique de marseille'], ['lille', 'racing club de lens'], ['monaco', 'nice'], ['rennais', 'nantes'],
    ['real madrid', 'fc barcelona'], ['real madrid', 'club atlético de madrid'], ['arsenal', 'tottenham'], ['liverpool', 'manchester united'], ['liverpool', 'everton'], ['manchester city', 'manchester united'], ['arsenal', 'chelsea'],
    ['ac milan', 'internazionale'], ['juventus', 'internazionale'], ['as roma', 'lazio'], ['bayern', 'borussia dortmund'], ['benfica', 'fc porto'], ['benfica', 'sporting clube'], ['ajax', 'feyenoord'], ['club brugge', 'anderlecht'], ['olympiakos', 'panathinaikos'], ['olympiakos', 'aek athens'], ['galatasaray', 'fenerbah']],
  basket: [['lakers', 'celtics'], ['lakers', 'clippers'], ['lakers', 'warriors'], ['knicks', 'celtics'], ['knicks', 'nets'], ['mavericks', 'spurs'], ['heat', 'celtics'], ['mavericks', 'rockets'], ['paris', 'monaco'], ['real madrid', 'barcelona'], ['olympiacos', 'panathinaikos']],
  nfl: [['cowboys', 'eagles'], ['packers', 'bears'], ['chiefs', 'raiders'], ['chiefs', 'bills'], ['steelers', 'ravens'], ['49ers', 'seahawks'], ['cowboys', 'commanders'], ['cowboys', 'giants'], ['patriots', 'jets']],
  rugby: [['france', 'england'], ['france', 'ireland'], ['england', 'scotland'], ['toulouse', 'bordeaux'], ['toulouse', 'toulon'], ['toulouse', 'rochelle'], ['racing', 'stade fran'], ['new zealand', 'south africa'], ['new zealand', 'france']],
  nhl: [['canadiens', 'maple leafs'], ['canadiens', 'bruins'], ['rangers', 'islanders'], ['rangers', 'devils'], ['penguins', 'capitals'], ['penguins', 'flyers'], ['oilers', 'flames']],
};

// Autres sports, tous avec la clé API_FOOTBALL_KEY. sigma = écart habituel, dom = avantage à domicile, bandes = écarts proposés
const US = 'America/New_York', PA = 'Europe/Paris';
export const SPORTS = {
  basket: { url: 'v1.basketball', fuseau: US, sigma: 13, dom: 2.5, bandes: [5, 10], compet: [[/^NBA$/, 'NBA', 28], [/^Euroleague$/i, 'Euroligue', 18]] },
  nfl: { url: 'v1.american-football', fuseau: US, sigma: 13.5, dom: 1.8, bandes: [7], compet: [[/^NFL$/, 'NFL', 34]] },
  rugby: { url: 'v1.rugby', fuseau: PA, sigma: 14, dom: 5, bandes: [7], nul: true, compet: [[/^Top 14$/i, 'Top 14', 32], [/^Six Nations$/i, 'Tournoi des 6 Nations', 60], [/Champions Cup$/i, 'Champions Cup', 38], [/^World Cup$/i, 'Coupe du monde', 60], [/^Nations Championship$/i, 'Championnat des nations', 50]] },
  nhl: { url: 'v1.hockey', fuseau: US, sigma: 2.5, dom: .25, bandes: [1], compet: [[/^NHL$/, 'NHL', 18]] },
};

/* ===================== OUTILS ===================== */
const FOOT = process.env.FOOT_URL || 'https://api.football-data.org/v4', APIF = process.env.APIF_URL || 'https://v3.football.api-sports.io';
const PAUSE = process.env.PAUSE ? +process.env.PAUSE : null;
const attendre = ms => new Promise(r => setTimeout(r, PAUSE ?? ms));
const jourPlus = (j, n) => new Date(Date.parse(j + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const paris = (d, o) => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', hourCycle: 'h23', ...o }).format(new Date(d));
const heure = d => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(d));
const jourParis = d => paris(d, { year: 'numeric', month: '2-digit', day: '2-digit' });
export const soiree = d => { const j = jourParis(d); return +heure(d).slice(0, 2) < R.finDeSoiree ? jourPlus(j, -1) : j; };
const deParis = (jour, h, min = 0) => { const mur = Date.parse(`${jour}T00:00:00Z`) + (h * 60 + min) * 6e4, deca = t => Date.parse(`${jourParis(t)}T${heure(t)}:00Z`) - t; return new Date(mur - deca(mur - deca(mur))).toISOString().replace('.000Z', 'Z'); };
async function lire(url, headers) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
    if (r.ok) return r.json();
    if (r.status == 429 || r.status >= 500) { await attendre(61000); continue; }   // quota : on attend une minute
    throw new Error(`${new URL(url).hostname} répond ${r.status}${[401, 403].includes(r.status) ? ' : vérifie ta clé' : ''}`);
  }
  throw new Error(new URL(url).hostname + ' ne répond pas après 3 essais');
}

/* ===================== COTES (calculées par nous) ===================== */
const MARGE = .945, borne = (x, a, b) => Math.min(b, Math.max(a, x));
export const cote = p => +borne(MARGE / Math.max(p, 1e-6), 1.05, 100).toFixed(2);
const poisson = (k, l) => { let f = 1; for (let i = 2; i <= k; i++) f *= i; return Math.exp(-l) * l ** k / f; };
// Force d'une équipe : ses buts marqués et encaissés, ramenés vers la moyenne quand elle a peu joué
function buts(d, e, moy, neutre) {
  const f = (t, c) => ((t?.[c] ?? 0) + 6 * moy) / ((t?.joues ?? 0) + 6) / moy, dom = neutre ? 1 : 1.12, ext = neutre ? 1 : .9;
  return [borne(moy * f(d, 'pour') * f(e, 'contre') * dom, .25, 4), borne(moy * f(e, 'pour') * f(d, 'contre') * ext, .25, 4)];
}
export const cotesFoot = (d, e, moy = 1.4, neutre = false) => cotesButs(...buts(d, e, moy, neutre));
function cotesButs(a, b) {
  const p = [0, 0, 0], s = {}; let tot = 0;
  for (let x = 0; x < 11; x++) for (let y = 0; y < 11; y++) { const q = poisson(x, a) * poisson(y, b); tot += q; p[x > y ? 0 : x == y ? 1 : 2] += q; if (x < 6 && y < 6) s[x + '-' + y] = cote(q); }
  const oui = (1 - Math.exp(-a)) * (1 - Math.exp(-b));
  return { vainqueur: { 1: cote(p[0] / tot), N: cote(p[1] / tot), 2: cote(p[2] / tot) }, deuxMarquent: { oui: cote(oui), non: cote(1 - oui) }, score: s };
}
// Retrouve les buts attendus à partir de 3 cotes, pour en déduire le score exact et les deux marquent
function cotesDepuis([c1, cn, c2]) {
  const t = 1 / c1 + 1 / cn + 1 / c2, v = [1 / c1 / t, 1 / c2 / t]; let best = [9, 1.4, 1.2];
  for (let a = .2; a <= 4; a += .05) for (let b = .2; b <= 4; b += .05) { let x1 = 0, x2 = 0; for (let x = 0; x < 9; x++) for (let y = 0; y < 9; y++) if (x != y) { const q = poisson(x, a) * poisson(y, b); if (x > y) x1 += q; else x2 += q; } const err = Math.abs(x1 - v[0]) + Math.abs(x2 - v[1]); if (err < best[0]) best = [err, a, b]; }
  return { ...cotesButs(best[1], best[2]), vainqueur: { 1: c1, N: cn, 2: c2 } };
}
const normale = z => { const t = 1 / (1 + .2316419 * Math.abs(z)), q = .3989423 * Math.exp(-z * z / 2) * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - q : q; };
// Sports à points : mu = écart attendu en faveur de l'équipe à domicile
export function cotesEcart(mu, sport) {
  const { sigma, bandes, nul } = SPORTS[sport], F = x => normale((x - mu) / sigma), n = F(.5) - F(-.5), moit = nul ? 0 : n / 2, p1 = 1 - F(.5) + moit, p2 = F(-.5) + moit, ecart = {};
  const lim = [0, ...bandes];                                                                       // une égalité finit en prolongation, donc sur un petit écart
  lim.forEach((d, i) => { const f = lim[i + 1], t = d + 1, nom = !f ? t + '+' : f == t ? '' + t : t + '-' + f, plus = i ? 0 : moit; ecart['1:' + nom] = cote((f ? F(f + .5) : 1) - F(t - .5) + plus); ecart['2:' + nom] = cote(F(-t + .5) - (f ? F(-f - .5) : 0) + plus); });
  return { vainqueur: { 1: cote(p1), ...(nul && { N: cote(n) }), 2: cote(p2) }, ecart };
}
function ecartDepuis(p1, sport) { let a = -60, b = 60; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; 1 - normale(-m / SPORTS[sport].sigma) > p1 ? b = m : a = m; } return (a + b) / 2; }

/* ===================== NOTE DE HYPE ===================== */
const nom = m => [m.domicile.cle, m.exterieur.cle];
const trouve = (sport, cle) => Object.entries(POP[sport]).find(([k]) => cle.includes(k))?.[1] ?? 3;
export function hype(m) {
  const [a, b] = nom(m), est = (k, c) => c.includes(k), d = {};
  d.competition = m.points; d.clubs = trouve(m.sport, a) + trouve(m.sport, b);
  if ((RIVAUX[m.sport] || []).some(([x, y]) => (est(x, a) && est(y, b)) || (est(y, a) && est(x, b)))) d.rivalite = 25;
  if (m.enjeu) d.enjeu = 10;
  if (Math.min(m.cotes.vainqueur[1], m.cotes.vainqueur[2]) > (m.sport == 'foot' ? 2 : 1.65)) d.serre = 10;
  return { note: Object.values(d).reduce((x, y) => x + y, 0), detail: d };
}

/* Une cote est fiable si elle vient du marché, ou si on a assez de résultats sur les deux équipes. Sinon le match n'est pas publié */
export const fiable = (m, mem) => m.force || m.source == 'marche' || (SPORTS[m.sport] ? [m.domicile, m.exterieur].every(q => (mem.eq?.[m.code + '|' + q.cle]?.[1] || 0) >= 6) : m.id.startsWith('apif-') ? Math.abs(trouve('foot', m.domicile.cle) - trouve('foot', m.exterieur.cle)) >= 8 : true);

/* ===================== CHOIX DES MATCHS D'UNE SOIRÉE ===================== */
export function choisir(liste, dejaPublies = []) {
  const ids = new Set(dejaPublies), l = liste.filter(m => !R.exclure.includes(m.id)).map(m => ({ ...m, ...(({ note, detail }) => ({ hype: note, pourquoi: detail }))(hype(m)) })).sort((a, b) => b.hype - a.hype || a.id.localeCompare(b.id));
  const pris = new Map(), n = s => [...pris.values()].filter(m => (m.sport == 'foot') == s).length;
  const ajoute = (test, libre) => { for (const m of l) if (!pris.has(m.id) && (libre || pris.size < R.max) && test(m)) pris.set(m.id, m); };
  ajoute(m => ids.has(m.id) || m.force || R.forcer.includes(m.id) || R.toutAfficher.includes(m.code), true);  // un match déjà publié ne disparaît jamais
  ajoute(m => m.hype >= R.incontournable);
  const nb = s => [...pris.values()].filter(m => m.sport == s).length;
  for (const s of [R.seuil, R.seuilCreux]) ajoute(m => m.hype >= s && (m.sport == 'foot' ? n(true) < R.foot : n(false) < R.autres && nb(m.sport) < R.parSport));
  ajoute(m => m.hype >= R.decouverte && m.sport != 'foot' && !nb(m.sport));
  ajoute(m => m.hype >= R.seuilCreux);                                                              // places restantes
  ajoute(m => m.hype >= R.seuilVide && pris.size < R.minimum);
  return [...pris.values()].sort((a, b) => a.debut.localeCompare(b.debut) || a.id.localeCompare(b.id));
}

/* ===================== SOURCES : une fonction par sport ===================== */
const ETAT = { FINISHED: 'fini', AWARDED: 'annule', CANCELLED: 'annule', POSTPONED: 'reporte', SUSPENDED: 'reporte', IN_PLAY: 'direct', PAUSED: 'direct', final: 'fini', in_progress: 'direct', delayed: 'prevu', postponed: 'reporte', suspended: 'reporte', canceled: 'annule', abandoned: 'annule' };
async function foot(du, au) {
  const h = { 'X-Auth-Token': process.env.FOOTBALL_DATA_KEY }, { matches } = await lire(`${FOOT}/matches?dateFrom=${jourPlus(du, -2)}&dateTo=${jourPlus(au, 1)}`, h), tables = {};
  for (const c of new Set(matches.map(m => m.competition.code))) {
    if (!COMPET[c]) continue;
    await attendre(6500);                                                                           // 10 requêtes par minute
    try { const l = (await lire(`${FOOT}/competitions/${c}/standings`, h)).standings.filter(s => s.type == 'TOTAL').flatMap(s => s.table), j = l.reduce((a, t) => a + t.playedGames, 0);
      tables[c] = { n: l.length, moy: j > 20 ? l.reduce((a, t) => a + t.goalsFor, 0) / j : 1.4, eq: Object.fromEntries(l.map(t => [t.team.id, { rang: t.position, joues: t.playedGames, pour: t.goalsFor, contre: t.goalsAgainst }])) };
    } catch (e) { console.warn(`Classement ${c} indisponible (${e.message}) : cotes moyennes`); }
  }
  return matches.filter(m => COMPET[m.competition.code] && m.homeTeam?.name && m.awayTeam?.name).map(m => {
    const c = m.competition.code, t = tables[c], d = t?.eq[m.homeTeam.id], e = t?.eq[m.awayTeam.id], champ = !['WC', 'EC', 'CL'].includes(c), s = m.score?.regularTime?.home != null ? m.score.regularTime : m.score?.fullTime;
    const haut = d && e && d.rang <= 5 && e.rang <= 5, bas = d && e && d.rang > t.n - 5 && e.rang > t.n - 5;
    const eq = q => ({ nom: q.shortName || q.name, cle: q.name.toLowerCase() });
    return { id: 'foot-' + m.id, sport: 'foot', code: c, competition: COMPET[c][0], points: COMPET[c][1], debut: m.utcDate, etat: ETAT[m.status] || 'prevu', domicile: eq(m.homeTeam), exterieur: eq(m.awayTeam),
      enjeu: champ ? !!(d?.joues > 5 && (haut || bas)) : !/GROUP|LEAGUE|REGULAR/.test(m.stage || ''), cotes: cotesFoot(d, e, t?.moy, ['WC', 'EC'].includes(c)), resultat: ETAT[m.status] == 'fini' && s?.home != null ? [s.home, s.away] : null };
  });
}
const COURT = { FT: 'fini', AET: 'fini', PEN: 'fini', PST: 'reporte', SUSP: 'reporte', INT: 'direct', CANC: 'annule', ABD: 'annule', AWD: 'annule', WO: 'annule', '1H': 'direct', HT: 'direct', '2H': 'direct', ET: 'direct', BT: 'direct', P: 'direct', LIVE: 'direct' };
async function jourApif(date) {
  const r = await lire(`${APIF}/fixtures?date=${date}`, { 'x-apisports-key': process.env.API_FOOTBALL_KEY }), err = Object.entries(r.errors || {});
  if (err.some(([k]) => k == 'plan')) return [];                                                     // date hors de la fenêtre gratuite
  if (err.length) throw new Error(err.map(e => e.join(' : ')).join(', '));
  return r.response || [];
}
async function autresCompet() {
  const j = jourPlus(new Date(process.env.MAINTENANT || Date.now()).toISOString().slice(0, 10), 0), tout = [];
  for (const n of [-1, 0, 1]) { tout.push(...await jourApif(jourPlus(j, n))); await attendre(6500); }
  return tout.filter(f => AUTRES[f.league.country + '|' + f.league.name] && f.teams.home?.name && f.teams.away?.name).map(f => {
    const [comp, points] = AUTRES[f.league.country + '|' + f.league.name], eq = t => { const c = t.name.toLowerCase(); return { nom: t.name, cle: ALIAS[c] || c }; }, d = eq(f.teams.home), e = eq(f.teams.away);
    // pas de classement ici : la popularité sert à estimer la force
    const x = (trouve('foot', d.cle) - trouve('foot', e.cle)) * .045, etat = COURT[f.fixture.status.short] || 'prevu', s = f.score?.fulltime?.home != null ? f.score.fulltime : f.goals;
    return { id: 'apif-' + f.fixture.id, sport: 'foot', code: 'APIF', competition: comp, points, debut: new Date(f.fixture.date).toISOString().replace('.000Z', 'Z'), etat, domicile: d, exterieur: e, enjeu: /final/i.test(f.league.round || '') && !/16|32|64|128/.test(f.league.round), cotes: cotesButs(borne(1.55 * Math.exp(x), .25, 4), borne(1.25 * Math.exp(-x), .25, 4)), resultat: etat == 'fini' && s?.home != null ? [s.home, s.away] : null };
  });
}
const surnom = n => / (Trail Blazers|Maple Leafs|Red Wings|Blue Jackets|Golden Knights)$/.exec(n)?.[1] || n.split(' ').pop();
const base = s => process.env.SPORT_URL ? process.env.SPORT_URL + '/' + s : `https://${SPORTS[s].url}.api-sports.io`;
async function jourSport(s, date) {
  const r = await lire(`${base(s)}/games?date=${date}&timezone=${SPORTS[s].fuseau}`, { 'x-apisports-key': process.env.API_FOOTBALL_KEY }), err = Object.entries(r.errors || {});
  if (err.some(([k]) => k == 'plan')) return [];
  if (err.length) throw new Error(err.map(e => e.join(' : ')).join(', '));
  return r.response || [];
}
const ETATS = c => ['FT', 'AOT', 'AET', 'AP', 'PEN', 'OT/FT'].includes(c) ? 'fini' : ['POST', 'PST', 'SUSP', 'INTR'].includes(c) ? 'reporte' : ['CANC', 'ABD', 'AWD', 'AW', 'WO'].includes(c) ? 'annule' : ['NS', 'TBD', '', undefined, null].includes(c) ? 'prevu' : 'direct';
const sport = s => async () => {
  const j = new Date(process.env.MAINTENANT || Date.now()).toISOString().slice(0, 10), tout = [];
  for (const n of [-1, 0, 1]) { tout.push(...await jourSport(s, jourPlus(j, n))); await attendre(6500); }
  return tout.flatMap(g => {
    const c = SPORTS[s].compet.find(x => x[0].test(g.league.name)); if (!c || !g.teams.home?.name || !g.teams.away?.name) return [];
    const jeu = g.game || g, t = jeu.date?.timestamp ?? g.timestamp, etat = ETATS(jeu.status?.short), pts = x => typeof x == 'object' && x ? x.total : x, a = pts(g.scores?.home), b = pts(g.scores?.away), us = /^(NBA|NFL|NHL)$/.test(c[1]), eq = x => ({ nom: us ? surnom(x.name) : x.name, cle: x.name.toLowerCase() }), po = /post.?season|play.?off|final/i.test(`${jeu.stage || ''} ${jeu.week || ''} ${g.stage || ''}`) && !/pre/i.test(jeu.stage || '');
    if (!t || /pre.?season/i.test(`${jeu.stage || ''}`)) return [];
    return [{ id: `${s}-${jeu.id}`, sport: s, code: c[1], competition: c[1] + (po ? ', phase finale' : ''), points: c[2] + (po ? 20 : 0), debut: new Date(t * 1000).toISOString().replace('.000Z', 'Z'), etat, domicile: eq(g.teams.home), exterieur: eq(g.teams.away), enjeu: po, cotes: null, resultat: etat == 'fini' && a != null && b != null ? [a, b] : null }];
  });
};
/* Niveau des équipes : tout le monde part à égalité, puis chaque résultat corrige l'écart attendu */
export function apprendre(tous, mem) {
  mem.eq ??= {}; mem.vus ??= [];
  const niv = (m, q) => mem.eq[m.code + '|' + q.cle] ??= [0, 0], attendu = m => SPORTS[m.sport].dom + niv(m, m.domicile)[0] - niv(m, m.exterieur)[0];
  for (const m of tous.filter(m => SPORTS[m.sport] && m.resultat && !mem.vus.includes(m.id)).sort((a, b) => a.debut.localeCompare(b.debut))) {
    const e = m.resultat[0] - m.resultat[1] - attendu(m); for (const [q, k] of [[m.domicile, 1], [m.exterieur, -1]]) { const v = niv(m, q); v[0] = +(v[0] + k * e / 2 / (4 + Math.min(v[1], 12))).toFixed(2); v[1]++; } mem.vus.push(m.id);
  }
  mem.vus = mem.vus.slice(-1200);
  for (const m of tous) if (SPORTS[m.sport]) m.cotes = cotesEcart(attendu(m), m.sport);
  return mem;
}
/* Une seule fois par sport : les résultats passés, pour connaître tout de suite le niveau des équipes */
const BDL = process.env.NBA_URL || 'https://api.balldontlie.io', nomNBA = t => t.full_name.toLowerCase().replace(/^la clippers$/, 'los angeles clippers');
async function graine(code, du, mem, tous) {
  const nfl = code == 'NFL', an = +du.slice(0, 4) - (+du.slice(5, 7) < 8 ? 1 : 0), url = nfl ? `${BDL}/nfl/v1/games?seasons[]=${an}&per_page=100` : `${BDL}/v1/games?start_date=${jourPlus(du, -45)}&end_date=${du}&per_page=100`;
  const l = []; let cur = '';
  for (let p = 0; p < 8; p++) {
    const r = await lire(`${url}${cur ? '&cursor=' + cur : ''}`, { Authorization: process.env.BALLDONTLIE_KEY });
    l.push(...r.data.filter(g => (g.status_state == 'final' || /^final/i.test(g.status || '')) && g.home_team_score != null)); cur = r.meta?.next_cursor; if (!cur) break; await attendre(12500);
  }
  if (l.length < 30) throw new Error(`seulement ${l.length} résultats reçus`);
  mem.eq ??= {}; mem.vus ??= []; for (const k of Object.keys(mem.eq)) if (k.startsWith(code + '|')) delete mem.eq[k];
  apprendre(l.map(g => ({ id: 'bdl-' + g.id, sport: nfl ? 'nfl' : 'basket', code, debut: g.datetime || g.date, domicile: { cle: nomNBA(g.home_team) }, exterieur: { cle: nomNBA(g.visitor_team) }, resultat: [g.home_team_score, g.visitor_team_score] })), mem);
  mem.vus = mem.vus.filter(x => !x.startsWith('bdl-')); mem.vus.push(...tous.filter(m => m.code == code && m.resultat && !mem.vus.includes(m.id)).map(m => m.id)); (mem.graines ??= {})[code] = du;
  return l.length;
}
/* Vraies cotes du marché, si l'offre gratuite les donne : une requête par match, gardée ensuite */
async function vraiesCotes(liste, mem, maintenant) {
  const parSport = {}, c = mem.cotes ??= {}, vus = new Set(liste.map(m => m.id)); let ok = 0;
  for (const k in c) if (!vus.has(k)) delete c[k];
  for (const m of liste) if (c[m.id]?.source) { m.cotes = c[m.id].cotes; m.source = c[m.id].source; }
  for (const m of liste.map(m => [hype(m).note, m]).sort((a, b) => b[0] - a[0]).map(x => x[1])) { const s = m.id.split('-')[0], l = parSport[s] ??= []; if ((s == 'apif' || SPORTS[s]) && !m.source && l.length < 6 && maintenant - (c[m.id]?.essai || 0) > 3 * 36e5) l.push(m); }
  await Promise.all(Object.entries(parSport).map(async ([s, l]) => { for (const m of l) {
    try {
      const f = s == 'apif', q = await lire(`${f ? APIF : base(s)}/odds?${f ? 'fixture' : 'game'}=${m.id.slice(s.length + 1)}`, { 'x-apisports-key': process.env.API_FOOTBALL_KEY });
      if (Object.keys(q.errors || {}).length) { console.warn(`Vraies cotes ${s} : ${Object.values(q.errors)[0]}`); return; }
      c[m.id] = { essai: maintenant };
      const trois = f || SPORTS[s].nul, noms = trois ? [/^(match winner|3 ?way result|fulltime result|1x2)$/i] : [/^(home\/away|money ?line|match winner|winner)$/i, /^3 ?way result$/i], somme = {}; let n = 0;
      for (const b of q.response?.[0]?.bookmakers || []) { const v = noms.map(o => b.bets?.find(x => o.test(x.name))).find(Boolean)?.values, c = k => +v?.find(x => x.value == k)?.odd; if (!(c('Home') > 1 && c('Away') > 1) || (trois && !(c('Draw') > 1))) continue; n++; for (const k of ['Home', 'Draw', 'Away']) if (c(k) > 1) somme[k] = (somme[k] || 0) + 1 / c(k); }
      if (n) { const t = somme.Home + somme.Away + (trois ? somme.Draw : 0), p = k => somme[k] / t; m.cotes = f ? cotesDepuis([cote(p('Home')), cote(p('Draw')), cote(p('Away'))]) : cotesEcart(ecartDepuis(trois ? p('Home') + p('Draw') / 2 : p('Home'), s), s); m.source = 'marche'; c[m.id] = { cotes: m.cotes, source: m.source }; ok++; }
    } catch (e) { console.warn(`Vraies cotes ${s} : ${e.message}`); return; }
    await attendre(6500);
  } }));
  return ok;
}
export function ajouts(texte) {
  return texte.replace(/^\uFEFF/, '').split(/\r?\n/).flatMap((ligne, i) => {
    if (!ligne.trim() || ligne.trim()[0] == '#') return [];
    const [quand, comp, eq, c, res] = ligne.split('|').map(x => x.trim()), q = /^(\d{4}-\d\d-\d\d) (\d\d?)[:h](\d\d)$/.exec(quand || ''), e = (eq || '').split(' - '), n = (c || '').replace(/,/g, '.').split(/\s+/).map(Number), s = /^(\d+)-(\d+)$/.exec(res || '');
    if (!q || !comp || e.length != 2 || (c && (n.length != 3 || n.some(x => !(x > 1)))) || (res && !s)) { console.warn(`ajouts.txt, ligne ${i + 1} ignorée : ${ligne}`); return []; }
    const mur = Date.parse(`${q[1]}T${q[2].padStart(2, '0')}:${q[3]}:00Z`); if (isNaN(mur)) { console.warn(`ajouts.txt, ligne ${i + 1} : date impossible`); return []; }
    const deca = t => { const d = new Date(t); return Date.parse(`${jourParis(d)}T${heure(d)}:00Z`) - t; }, debut = new Date(mur - deca(mur - deca(mur))).toISOString().replace('.000Z', 'Z');
    return [{ id: 'main-' + (q[1] + '-' + eq).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-'), sport: 'foot', code: 'MAIN', force: true, competition: comp, points: 40, debut, etat: s ? 'fini' : 'prevu', domicile: { nom: e[0], cle: e[0].toLowerCase() }, exterieur: { nom: e[1], cle: e[1].toLowerCase() }, enjeu: false, cotes: c ? cotesDepuis(n) : cotesFoot(), resultat: s ? [+s[1], +s[2]] : null }];
  });
}
const SOURCES = [['foot', foot, 'FOOTBALL_DATA_KEY'], ['coupes et autres championnats', autresCompet, 'API_FOOTBALL_KEY'], ...[['basket', 'basket'], ['NFL', 'nfl'], ['rugby', 'rugby'], ['NHL', 'nhl']].map(([n, s]) => [n, sport(s), 'API_FOOTBALL_KEY'])];

/* ===================== ASSEMBLAGE ===================== */
const nbJours = t => { const h = +heure(t).slice(0, 2); return h >= R.sortie - R.avance || h < R.finDeSoiree ? 2 : 1; };
export function assembler(tous, ancien, du, maintenant = Date.now(), jrs = nbJours(maintenant)) {
  const connus = new Map((ancien?.jours || []).flatMap(j => j.matchs).map(m => [m.id, m])), jours = [], vus = new Set();
  for (let i = -7; i < jrs; i++) {
    const date = jourPlus(du, i), dujour = tous.filter(m => soiree(m.debut) == date), l = i < 0 ? dujour.filter(m => connus.has(m.id)) : choisir(dujour.filter(m => connus.has(m.id) || (m.etat == 'prevu' && Date.parse(m.debut) > maintenant)), [...connus.keys()]);
    const matchs = l.map(m => { vus.add(m.id); const v = connus.get(m.id), fige = v && (v.source == 'marche' || Date.parse(m.debut) <= maintenant); return { ...m, cotes: fige ? v.cotes : m.cotes, source: v?.source || m.source, hype: m.hype ?? v?.hype, pourquoi: m.pourquoi ?? v?.pourquoi, heure: heure(m.debut) }; });
    // si une source est en panne, on garde ce qui était déjà publié
    for (const v of connus.values()) if (!vus.has(v.id) && soiree(v.debut) == date) { vus.add(v.id); matchs.push(v); }
    if (i >= 0 || matchs.length) jours.push({ date, visible: deParis(jourPlus(date, -1), R.sortie), matchs: matchs.sort((a, b) => a.debut.localeCompare(b.debut)) });
  }
  const ici = deParis(du, R.sortie);
  return { prochaineSortie: Date.parse(ici) > maintenant ? ici : deParis(jourPlus(du, 1), R.sortie), misAJour: new Date(maintenant).toISOString(), mention: 'Football data provided by the Football-Data.org API', jours };
}
export function afficher(r) {
  console.log(`\nProchaine sortie : ${jourParis(r.prochaineSortie)} ${heure(r.prochaineSortie)}`); for (const j of r.jours) { console.log(`\n${j.date} : ${j.matchs.length} matchs${Date.parse(j.visible) > Date.parse(r.misAJour) ? `, cachés jusqu'à ${heure(j.visible)}` : ''}`);
    for (const m of j.matchs) { const v = m.cotes.vainqueur; console.log(`  ${m.heure}  ${(m.domicile.nom + ' - ' + m.exterieur.nom).padEnd(30)} ${m.competition.padEnd(20)} hype ${String(m.hype ?? '-').padStart(3)}   ${[v[1], v.N, v[2]].filter(Boolean).join(' / ')}${m.resultat ? '   résultat ' + m.resultat.join('-') : m.etat != 'prevu' ? '   ' + m.etat : ''}${m.source ? '   vraie cote' : r.niveaux && !fiable(m, r.niveaux) ? '   cote approximative' : ''}`); } }
}
function demo() {
  const F = (id, c, h, d, e, rd, re, enjeu) => { const q = r => ({ joues: 17, pour: 40 - r * 1.3, contre: 12 + r }), n = s => ({ nom: s.split('|')[0], cle: (s.split('|')[1] || s).toLowerCase() }); return { id: 'foot-' + id, sport: 'foot', code: c, competition: COMPET[c][0], points: COMPET[c][1], debut: `2027-01-16T${h}:00Z`, etat: 'prevu', domicile: n(d), exterieur: n(e), enjeu: !!enjeu, cotes: cotesFoot(q(rd), q(re)), resultat: null }; };
  const N = (id, t, d, e, a, b, sp = 'basket') => { const n = x => ({ nom: x, cle: x.toLowerCase() }); return { id: sp + '-' + id, sport: sp, code: SPORTS[sp].compet[0][1], competition: SPORTS[sp].compet[0][1], points: SPORTS[sp].compet[0][2], debut: t, etat: 'prevu', domicile: n(d), exterieur: n(e), enjeu: false, cotes: cotesEcart(SPORTS[sp].dom + a - b, sp), resultat: null }; };
  return [F(1, 'FL1', '20:00', 'PSG|Paris Saint-Germain FC', 'Marseille|Olympique de Marseille', 1, 3, 1), F(2, 'FL1', '16:00', 'Angers|Angers SCO', 'Le Havre|Le Havre AC', 14, 15), F(3, 'FL1', '18:00', 'Lille|Lille OSC', 'Lens|Racing Club de Lens', 5, 4, 1), F(4, 'PD', '20:00', 'Real Madrid|Real Madrid CF', 'Barça|FC Barcelona', 1, 2, 1), F(5, 'PD', '15:15', 'Getafe', 'Alavés', 13, 14), F(6, 'PL', '12:30', 'Arsenal|Arsenal FC', 'Tottenham|Tottenham Hotspur FC', 2, 8), F(7, 'PL', '15:00', 'Man City|Manchester City FC', 'Burnley', 2, 19), F(8, 'SA', '19:45', 'Milan|AC Milan', 'Lecce', 3, 17), F(9, 'BL1', '17:30', 'Bayern|FC Bayern München', 'Dortmund|Borussia Dortmund', 1, 4, 1), F(10, 'FL1', '14:00', 'Lyon|Olympique Lyonnais', 'Nice|OGC Nice', 6, 7), F(11, 'PPL', '18:00', 'Braga', 'Famalicão', 4, 9),
    N(1, '2027-01-17T01:00:00Z', 'Lakers', 'Warriors', 3, 2), N(2, '2027-01-17T00:30:00Z', 'Celtics', 'Knicks', 6, 5), N(3, '2027-01-17T01:00:00Z', 'Spurs', 'Thunder', 5, 9), N(4, '2027-01-17T00:00:00Z', 'Wizards', 'Jazz', -9, -7), N(5, '2027-01-17T02:00:00Z', 'Nuggets', 'Suns', 4, 1), N(6, '2027-01-16T20:05:00Z', 'Toulouse', 'Bordeaux', 5, 3, 'rugby'), N(7, '2027-01-17T00:00:00Z', 'Canadiens', 'Maple Leafs', 0, 0, 'nhl'), N(8, '2027-01-16T21:30:00Z', 'Chiefs', 'Bills', 4, 4, 'nfl')];
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  if (process.argv[2] == 'demo') { const l = demo(), r = assembler(l, null, '2027-01-16', Date.parse('2027-01-16T10:00:00Z')); console.log(`Faux matchs : ${l.length} disponibles`); afficher(r); const g = new Set(r.jours[0].matchs.map(m => m.id)); console.log('\nÉcartés : ' + l.filter(m => !g.has(m.id)).map(m => `${m.domicile.nom} - ${m.exterieur.nom} (${hype(m).note})`).join(', ')); }
  else if (process.argv[2] == 'championnats') { try { process.loadEnvFile('.env'); } catch {} const j = new Date().toISOString().slice(0, 10); for (const s of ['foot', ...Object.keys(SPORTS)]) { try { const l = s == 'foot' ? await jourApif(j) : await jourSport(s, j), n = {}; for (const f of l) { const k = (f.league.country || f.country?.name || '') + '|' + f.league.name; n[k] = (n[k] || 0) + 1; } console.log(`\n${s}`); console.log(Object.keys(n).sort().map(k => `${(s == 'foot' ? AUTRES[k] : SPORTS[s].compet.some(c => c[0].test(k.split('|')[1]))) ? ' x' : '  '} ${k} (${n[k]})`).join('\n') || '   aucun match'); } catch (e) { console.log(`\n${s} en panne : ${e.message}`); } } }
  else {
    try { process.loadEnvFile('.env'); } catch {}
    const sortie = process.env.SORTIE || 'matchs.json', t = process.env.MAINTENANT ? Date.parse(process.env.MAINTENANT) : Date.now(), du = process.env.JOUR || soiree(t), ancien = existsSync(sortie) ? JSON.parse(readFileSync(sortie, 'utf8')) : null, tous = []; let ok = 0;
    for (const c of new Set(SOURCES.map(x => x[2]))) if (!process.env[c]) console.warn(`${c} manque dans .env`);
    console.log('Je cherche les matchs, environ une minute…');
    await Promise.all(SOURCES.filter(x => process.env[x[2]]).map(async ([n, f]) => { try { const l = await f(du, jourPlus(du, 1)); tous.push(...l); ok++; console.log(`  ${n} : ${l.length} match(s) trouvé(s)`); } catch (e) { console.error(`  ${n} en panne : ${e.message}`); } }));
    if (existsSync('ajouts.txt')) { const a = ajouts(readFileSync('ajouts.txt', 'utf8')); if (a.length) { console.log(`${a.length} ajouté(s) à la main`); tous.push(...a); ok++; } }
    if (!ok) { console.error('Aucune source disponible, matchs.json reste inchangé.'); process.exit(1); }
    const mem = ancien?.niveaux || {};
    if (process.env.BALLDONTLIE_KEY) for (const c of ['NBA', 'NFL']) if (!mem.graines?.[c]) { console.log(`J'apprends le niveau des équipes ${c} (une seule fois)…`); try { console.log(`  ${await graine(c, du, mem, tous)} matchs étudiés`); } catch (e) { console.warn('  impossible : ' + e.message); } await attendre(12500); }
    const niveaux = apprendre(tous, mem), jrs = nbJours(t), venir = tous.filter(m => m.etat == 'prevu' && Date.parse(m.debut) > t && soiree(m.debut) >= du && soiree(m.debut) < jourPlus(du, jrs));
    if (process.env.API_FOOTBALL_KEY) { console.log('Je cherche les vraies cotes…'); console.log(`  ${await vraiesCotes(venir, niveaux, t)} nouvelle(s)`); }
    const publies = new Set((ancien?.jours || []).flatMap(j => j.matchs.map(m => m.id))), sans = venir.filter(m => !publies.has(m.id) && !fiable(m, niveaux)), non = new Set(sans);
    if (sans.length) console.log(`  ${sans.length} match(s) laissé(s) de côté, faute de cote fiable`);
    const r = Object.assign(assembler(tous.filter(m => !non.has(m)), ancien, du, t, jrs), { niveaux }); writeFileSync(sortie, JSON.stringify(r, null, 1)); afficher(r);
  }
}
