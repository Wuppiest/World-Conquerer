// ================= Spiel-Konfiguration =================
const MAXC = 128; // max. Länder
const TICK = 0.1; // Sekunden Spielzeit pro Tick

const DIFFS = {
  leicht: { name: 'Leicht', desc: 'Zum Lernen: 10 Min. Schutzzeit, du bekommst mehr Geld & Truppen, Bots sind schwach, nutzen kaum Atomwaffen und lassen dich in Ruhe, solange du klein bist und sie nicht angreifst. Mit Tipps vom Berater.',
    inc: 0.6, trp: 0.7, rp: 0.6, aggr: 0.55, nuke: 0.15, think: 3.4, targetPlayer: -1.5, allyPlayer: 1.8, startMoney: 3500,
    pInc: 1.5, pTrp: 1.4, pDef: 1.6, protect: 600, maxAtkPlayer: 1, spareSmall: 4, startR: 8, tips: true },
  mittel: { name: 'Mittel', desc: 'Faire Gegner mit eigener Strategie, 5 Min. Schutzzeit und kleiner Bonus für dich. Bündnisse, Verrat und später Atomwaffen. Ca. 45–75 Min.',
    inc: 0.9, trp: 0.9, rp: 0.9, aggr: 0.9, nuke: 0.8, think: 2.6, targetPlayer: -0.3, allyPlayer: 1.2, startMoney: 2200,
    pInc: 1.2, pTrp: 1.15, pDef: 1.25, protect: 300, maxAtkPlayer: 2, startR: 6, tips: true },
  schwer: { name: 'Schwer', desc: 'Bots wirtschaften stärker, greifen öfter an und rüsten schneller auf. Nur 2 Min. Schutzzeit. Ca. 60–90 Min.',
    inc: 1.3, trp: 1.25, rp: 1.3, aggr: 1.3, nuke: 1.5, think: 1.8, targetPlayer: 0.7, allyPlayer: 0.7, startMoney: 1600,
    pInc: 1, pTrp: 1, pDef: 1.05, protect: 120, startR: 5, tips: false },
  extrem: { name: 'Unmöglich', desc: 'Nur für Profis: keine Schutzzeit, Bots sind übermächtig, misstrauisch und haben es auf dich abgesehen. 90+ Min.',
    inc: 1.7, trp: 1.5, rp: 1.6, aggr: 1.6, nuke: 2.2, think: 1.3, targetPlayer: 1.6, allyPlayer: 0.35, startMoney: 1400,
    pInc: 1, pTrp: 1, pDef: 1, protect: 0, startR: 5, tips: false },
};

const PERSONALITIES = [
  { name: 'Aggressiv', aggr: 0.9, eco: 0.45, tech: 0.4, def: 0.3, naval: 0.5, loyal: 0.3 },
  { name: 'Wirtschaftlich', aggr: 0.35, eco: 0.95, tech: 0.55, def: 0.5, naval: 0.55, loyal: 0.65 },
  { name: 'Defensiv', aggr: 0.2, eco: 0.6, tech: 0.5, def: 0.95, naval: 0.3, loyal: 0.85 },
  { name: 'Forscher', aggr: 0.4, eco: 0.5, tech: 0.95, def: 0.5, naval: 0.4, loyal: 0.6 },
  { name: 'Seefahrer', aggr: 0.55, eco: 0.6, tech: 0.45, def: 0.4, naval: 0.95, loyal: 0.5 },
  { name: 'Ausgewogen', aggr: 0.55, eco: 0.6, tech: 0.6, def: 0.55, naval: 0.5, loyal: 0.55 },
  { name: 'Kriegstreiber', aggr: 1.0, eco: 0.3, tech: 0.6, def: 0.2, naval: 0.6, loyal: 0.1 },
  { name: 'Opportunist', aggr: 0.7, eco: 0.6, tech: 0.5, def: 0.4, naval: 0.5, loyal: 0.2 },
];

const BUILDINGS = {
  dorf: { name: 'Dorf', cost: 400, desc: '+3.000 max. Einwohner. Günstig, aber klein.' },
  stadt: { name: 'Stadt', cost: 1800, desc: '+12.000 max. Einwohner und +8 Geld/s.' },
  fabrik: { name: 'Fabrik', cost: 900, desc: '+18 Geld pro Sekunde.' },
  kaserne: { name: 'Kaserne', cost: 900, desc: '+60 Truppen/s Rekrutierung, +1.500 max. Truppen.' },
  basis: { name: 'Militärbasis', cost: 2500, desc: '+5.000 max. Truppen, +50% Verteidigung im Umkreis.' },
  labor: { name: 'Labor', cost: 1500, desc: '+1 Forschungspunkt pro Sekunde.' },
  hafen: { name: 'Hafen', cost: 2000, desc: 'Ermöglicht Seeangriffe über Ozeane und Handelsschiffe. Nur an der Küste.', coast: true },
  silo: { name: 'Raketensilo', cost: 5000, desc: 'Startet Raketen und Atomwaffen.', req: 'r1' },
  abwehr: { name: 'Raketenabwehr', cost: 4000, desc: 'Fängt feindliche Raketen im Umkreis ab (auch für Verbündete).', req: 'r2' },
  bunker: { name: 'Atombunker', cost: 6000, desc: 'Schützt Gebiet, Einwohner und Gebäude im Umkreis vor Atomschlägen.', req: 'r5' },
};
const WIN_PCT = 99.5; // ab diesem Weltanteil hat man gewonnen
const BUILD_ORDER = ['dorf', 'stadt', 'fabrik', 'kaserne', 'basis', 'labor', 'hafen', 'silo', 'abwehr', 'bunker'];
const BASE_RADIUS_TXT = 18, SAM_RANGE_TXT = 42, BUNKER_RADIUS_TXT = 14;
// Ausführliche Infos für den Index (Gebäude-Lexikon)
const BUILD_INFO = {
  dorf: { cat: 'Bevölkerung', fx: ['+3.000 maximale Einwohner', 'Mehr Einwohner = mehr Truppen-Limit, Rekrutierung und Steuern', 'Bahnhof für Züge (mit Eisenbahn-Forschung)'],
    tip: 'Die günstigste Art zu wachsen. Perfekt am Anfang, wenn deine Einwohner am Limit sind.' },
  stadt: { cat: 'Bevölkerung', fx: ['+12.000 maximale Einwohner', '+8 Geld pro Sekunde', 'Bahnhof für Züge (mit Eisenbahn-Forschung)'],
    tip: 'Teurer als ein Dorf, bringt aber 4× so viele Einwohner und zusätzlich Geld. „Urbanisierung“ macht Städte 25% günstiger.' },
  fabrik: { cat: 'Wirtschaft', fx: ['+18 Geld pro Sekunde', 'Bahnhof für Züge (mit Eisenbahn-Forschung)'],
    tip: 'Die wichtigste Geldquelle. Alle Wirtschafts-Forschungen verstärken das Einkommen zusätzlich.' },
  kaserne: { cat: 'Militär', fx: ['+60 Truppen pro Sekunde Rekrutierung', '+1.500 maximale Truppen'],
    tip: 'Füllt deine Armee nach einem Angriff schneller wieder auf.' },
  basis: { cat: 'Militär', fx: ['+5.000 maximale Truppen', `+50% Verteidigung im Umkreis von ${BASE_RADIUS_TXT} Feldern`, 'Angreifer verlieren dort deutlich mehr Truppen'],
    tip: 'Baue sie an gefährdete Grenzen zu starken Nachbarn.' },
  labor: { cat: 'Forschung', fx: ['+1 Forschungspunkt pro Sekunde'],
    tip: 'Ohne Labore forschst du kaum (nur +0,1/s). Forschung schaltet Boni, Raketen und Atomwaffen frei.' },
  hafen: { cat: 'Seefahrt', fx: ['Ermöglicht Seeangriffe über Ozeane (Truppenschiffe)', 'Handelsschiffe fahren zu fremden Häfen und bringen beiden Seiten Geld', 'Bahnhof für Züge (mit Eisenbahn-Forschung)'],
    tip: 'Nur direkt an der Meeresküste baubar. Ohne Hafen kommst du nicht auf andere Kontinente!' },
  silo: { cat: 'Waffen', fx: ['Startet Raketen, Atombomben und Wasserstoffbomben', 'Nach jedem Start lädt das Silo nach (Rakete 8 s, Atombombe 25 s, H-Bombe 40 s)', 'Mehrere Silos = mehrere Starts gleichzeitig'],
    tip: 'Die Waffe startet automatisch aus dem nächsten bereiten Silo. Die Waffen selbst kosten extra Geld.' },
  abwehr: { cat: 'Schutz', fx: [`Fängt feindliche Raketen im Umkreis von ${SAM_RANGE_TXT} Feldern ab`, 'Trefferchance: Rakete 55%, Atombombe 40%, Wasserstoffbombe 28%', '+20% Trefferchance mit „Raketenschild“', 'Lädt 6 s nach, schützt auch deine Verbündeten'],
    tip: 'Mehrere Abwehrstellungen in Reichweite schießen nacheinander – so wird fast jede Rakete abgefangen.' },
  bunker: { cat: 'Schutz', fx: [`Schützt den Umkreis von ${BUNKER_RADIUS_TXT} Feldern vor Atomschlägen`, 'Land geht dort nur zu 20% verloren statt ganz', 'Truppen- und Einwohnerverluste werden halbiert', 'Übersteht normale Raketen meistens (70%)'],
    tip: 'Baue Bunker bei deinen wichtigsten Städten, Fabriken und Silos.' },
};
const BASE_RADIUS = 18, SAM_RANGE = 42, BUNKER_RADIUS = 14;

const RESEARCH_COLS = ['Wirtschaft', 'Bevölkerung', 'Militär', 'Waffen'];
const RESEARCH = {
  w1: { col: 0, name: 'Industrialisierung', cost: 40, req: [], desc: '+20% Geld', fx: m => { m.income *= 1.2; } },
  w2: { col: 0, name: 'Eisenbahn', cost: 120, req: ['w1'], desc: '+15% Geld. Züge fahren zwischen deinen Städten und bringen Geld.', fx: m => { m.income *= 1.15; } },
  w3: { col: 0, name: 'Welthandel', cost: 260, req: ['w2'], desc: '+10% Geld, Handelsschiffe & Züge +60% Ertrag', fx: m => { m.income *= 1.1; m.trade *= 1.6; } },
  w4: { col: 0, name: 'Automatisierung', cost: 560, req: ['w3'], desc: '+30% Geld', fx: m => { m.income *= 1.3; } },
  w5: { col: 0, name: 'Globalisierung', cost: 1200, req: ['w4'], desc: '+25% Geld, Gebäude 15% günstiger', fx: m => { m.income *= 1.25; m.bldDisc *= 0.85; } },
  b1: { col: 1, name: 'Medizin', cost: 60, req: [], desc: '+20% max. Einwohner, schnelleres Wachstum', fx: m => { m.pop *= 1.2; m.popGrowth *= 1.3; } },
  b2: { col: 1, name: 'Urbanisierung', cost: 220, req: ['b1'], desc: '+25% max. Einwohner, Städte 25% günstiger', fx: m => { m.pop *= 1.25; m.cityDisc *= 0.75; } },
  b3: { col: 1, name: 'Wehrpflicht', cost: 420, req: ['b2'], desc: 'Mehr Truppen pro Einwohner (+20% max. Truppen)', fx: m => { m.maxTroops *= 1.2; } },
  b4: { col: 1, name: 'Gentechnik', cost: 900, req: ['b3'], desc: '+30% max. Einwohner', fx: m => { m.pop *= 1.3; } },
  m1: { col: 2, name: 'Drill', cost: 40, req: [], desc: '+25% Rekrutierung', fx: m => { m.recruit *= 1.25; } },
  m2: { col: 2, name: 'Taktik', cost: 150, req: ['m1'], desc: 'Angriffe kosten 20% weniger Truppen', fx: m => { m.atkCost *= 0.8; } },
  m3: { col: 2, name: 'Befestigung', cost: 160, req: ['m1'], desc: '+30% Verteidigung', fx: m => { m.defense *= 1.3; } },
  m4: { col: 2, name: 'Logistik', cost: 380, req: ['m2'], desc: '+25% max. Truppen, schnellere Schiffe', fx: m => { m.maxTroops *= 1.25; m.boatSpeed *= 1.4; } },
  m5: { col: 2, name: 'Blitzkrieg', cost: 760, req: ['m4', 'm3'], desc: '+40% Angriffstempo', fx: m => { m.atkSpeed *= 1.4; } },
  r1: { col: 3, name: 'Raketentechnik', cost: 260, req: [], desc: 'Schaltet Raketensilo und normale Raketen frei', fx: m => { } },
  r2: { col: 3, name: 'Radar', cost: 300, req: ['r1'], desc: 'Schaltet Raketenabwehr frei', fx: m => { } },
  r3: { col: 3, name: 'Lenkraketen', cost: 650, req: ['r1'], desc: 'Raketen: größerer Radius und schneller', fx: m => { m.rocketR = 6; m.rocketSpd = 1.4; } },
  r4: { col: 3, name: 'Urananreicherung', cost: 1400, req: ['r3'], desc: 'Grundlage für Atomwaffen', fx: m => { } },
  r5: { col: 3, name: 'Kernspaltung', cost: 2600, req: ['r4'], desc: 'Schaltet ATOMBOMBE und Atombunker frei', fx: m => { } },
  r6: { col: 3, name: 'Raketenschild', cost: 1300, req: ['r2'], desc: 'Raketenabwehr +20% Trefferchance', fx: m => { m.samBonus += 0.2; } },
  r7: { col: 3, name: 'Kernfusion', cost: 5000, req: ['r5'], desc: 'Schaltet die WASSERSTOFFBOMBE frei', fx: m => { } },
};
const RESEARCH_ORDER = Object.keys(RESEARCH);

const WEAPONS = {
  rakete: { name: 'Rakete', cost: 2500, req: 'r1', r: 4, speed: 55, cd: 8, icpt: 0.55, hate: 18, icon: 'rakete',
    desc: 'Zerstört Gebäude und tötet Truppen in kleinem Radius.' },
  atom: { name: 'Atombombe', cost: 30000, req: 'r5', r: 13, speed: 32, cd: 25, icpt: 0.4, hate: 70, nuke: true, radT: 150, icon: 'atom',
    desc: 'Vernichtet Land, Gebäude & Einwohner. Hinterlässt radioaktives Gebiet.' },
  hbomb: { name: 'Wasserstoffbombe', cost: 90000, req: 'r7', r: 26, speed: 26, cd: 40, icpt: 0.28, hate: 100, nuke: true, radT: 260, icon: 'hbomb',
    desc: 'Die ultimative Waffe. Riesiger Radius, lange Verstrahlung.' },
};

const COUNTRY_COLORS = (() => {
  const out = []; const base = [
    '#e6194b', '#3cb44b', '#ffe119', '#4363d8', '#f58231', '#911eb4', '#46f0f0', '#f032e6', '#bcf60c', '#fabebe', '#008080', '#e6beff', '#9a6324',
    '#fffac8', '#800000', '#aaffc3', '#808000', '#ffd8b1', '#ff6f61', '#6b5b95', '#88b04b', '#f7cac9', '#92a8d1', '#955251', '#b565a7',
    '#009b77', '#dd4124', '#d65076', '#45b8ac', '#efc050', '#5b5ea6', '#9b2335', '#bc243c', '#c3447a', '#98b4d4', '#7fcdcd', '#e15d44', '#ff9a00',
    '#00a6ed', '#7fb800', '#f6511d', '#ff4f79', '#2ec4b6', '#cbf3f0', '#ffbf69', '#8338ec', '#3a86ff', '#fb5607', '#ff006e', '#06d6a0', '#ff7f50', '#c71585', '#ffa07a', '#b8860b',
    '#ef476f', '#ffd166', '#8ac926', '#6a4c93', '#c1121f', '#669bbc'];
  for (const h of base) out.push(hexRgb(h));
  for (let i = 0; out.length < MAXC; i++) out.push(hsl2rgb(i * 0.618, 0.55 + (i % 3) * 0.12, 0.45 + (i % 4) * 0.06));
  return out;
})();
const PLAYER_COLORS = ['#e6194b', '#ff9a00', '#ffe119', '#7fb800', '#3cb44b', '#06d6a0', '#46f0f0', '#00a6ed', '#4363d8', '#8338ec', '#f032e6', '#ff4f79', '#9a6324', '#ffffff', '#222233'];
