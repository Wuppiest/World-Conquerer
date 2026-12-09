// ================= Bot-KI =================
function makePersonality() {
  const b = pick(PERSONALITIES); const p = { name: b.name };
  for (const k of ['aggr', 'eco', 'tech', 'def', 'naval', 'loyal']) p[k] = clamp(b[k] + rf(-0.12, 0.12), 0, 1);
  return p;
}
function botThink(C) {
  // Forschung
  if (!C.goalR || C.research.has(C.goalR)) C.goalR = botChooseResearch(C);
  if (C.goalR && C.rp >= RESEARCH[C.goalR].cost) { doResearch(C, C.goalR); C.goalR = null; }
  // Bauen
  for (let k = 0; k < 3; k++) {
    const t = botChooseBuild(C); if (!t) break;
    if (C.money < bCost(C, t)) break;
    const cell = botFindCell(C, t); if (cell < 0) { C.wantB = null; break; }
    placeBuilding(C, t, cell); C.wantB = null;
  }
  botWeapons(C);
  botAbilities(C);
  botMilitary(C);
  C.nextDiplo -= G.dc.think;
  if (C.nextDiplo <= 0) { C.nextDiplo = rf(12, 30); botDiplomacy(C); }
}
function botChooseResearch(C) {
  const av = RESEARCH_ORDER.filter(k => researchAvail(C, k)); if (!av.length) return null;
  const p = C.pers; let best = null, bs = -1e9;
  for (const k of av) {
    const R = RESEARCH[k]; let w = 1;
    if (R.col === 0) w = 0.6 + p.eco; else if (R.col === 1) w = 0.6 + p.eco * 0.5 + p.def * 0.3; else if (R.col === 2) w = 0.5 + p.aggr * 0.7 + p.def * 0.3;
    else if (R.col === 3) w = 0.25 + p.tech * 0.4 + (1 - p.loyal) * 0.4; else if (R.col === 4) w = 0.4 + p.tech * 0.7 + p.def * 0.3; else w = 0.35 + p.tech * 0.9 + p.aggr * 0.3;
    if (k === 'mF') w *= 0.3; // Bots nutzen keine Luftlandung
    const s = w * 300 / (R.cost + 60) + rand() * 0.3;
    if (s > bs) { bs = s; best = k; }
  }
  return best;
}
function botChooseBuild(C) {
  if (C.wantB && rand() < 0.85 && bUnlocked(C, C.wantB)) return C.wantB;
  const p = C.pers, b = C.bc, popP = C.pop / Math.max(1, C.maxPop), trP = C.troops / Math.max(1, C.maxTroops);
  const enemyNukes = G.countries.some(o => o && o.alive && o.id !== C.id && o.bc.silo > 0 && !C.allies.has(o.id));
  const opts = {
    dorf: (popP > 0.85 ? 2.4 : 0.6) * (0.7 + p.eco * 0.5),
    stadt: (popP > 0.85 ? 2.0 : 0.5) * (C.cells > 1200 ? 1.5 : 0.6) * (C.money > bCost(C, 'stadt') * 1.5 ? 1.4 : 0.7),
    fabrik: 2.0 * (0.5 + p.eco),
    kaserne: 1.4 * (0.4 + p.aggr) * (trP > 0.8 ? 1.3 : 1),
    basis: C.cells > 700 ? 0.9 * (0.3 + p.def + p.aggr * 0.3) : 0,
    labor: b.labor < 1 + C.cells / 800 + p.tech * 2 ? 1.1 * (0.3 + p.tech) : 0.05,
    hafen: b.hafen < (p.naval > 0.7 ? 2 : 1) && (borderLen(C.id, 0) < 6 || p.naval > 0.6) && G.time > 60 ? 1.5 * (0.4 + p.naval) : 0,
    silo: bUnlocked(C, 'silo') && b.silo < 1 + Math.floor(p.aggr * 2.5) ? 1.2 * (0.4 + p.aggr) * G.dc.nuke : 0,
    abwehr: bUnlocked(C, 'abwehr') && enemyNukes && b.abwehr < 1 + C.cells / 1400 ? 1.5 * (0.5 + p.def) : 0,
    bunker: bUnlocked(C, 'bunker') && enemyNukes && b.bunker < 1 + C.cells / 2500 ? 1.0 * (0.4 + p.def) : 0,
    bank: b.bank < 2 + p.eco * 3 ? 0.9 * (0.3 + p.eco) : 0.1,
    uni: b.uni < 1 + C.cells / 1500 + p.tech * 2 ? 1.0 * (0.3 + p.tech) : 0.05,
    akw: C.money > bCost(C, 'akw') * 1.2 ? 1.3 * (0.4 + p.eco) : 0,
    laser: enemyNukes && b.laser < 1 + C.cells / 2500 ? 1.2 * (0.5 + p.def) : 0,
  };
  let tot = 0; const arr = [];
  for (const k in opts) { if (!bUnlocked(C, k)) continue; const s = opts[k] / (1 + b[k] * 0.12); if (s > 0) { arr.push([k, s]); tot += s; } }
  if (!tot) return null;
  let r = rand() * tot; for (const [k, s] of arr) { r -= s; if (r <= 0) { C.wantB = k; return k; } }
  return null;
}
function botFindCell(C, type) {
  const L = C.list; if (!L.length) return -1;
  if (type === 'hafen') {
    for (let t = 0; t < 400; t++) { const i = L[(rand() * L.length) | 0]; if (coastO[i] && !canPlace(C, type, i)) return i; }
    return -1;
  }
  for (let t = 0; t < 60; t++) { const i = L[(rand() * L.length) | 0]; if (!canPlace(C, type, i)) return i; }
  return -1;
}
function botWeapons(C) {
  if (G.time < C.nextNuke || (!C.bc.silo && !weaponUnlocked(C, 'orbital')) || G.time < 420) return;
  const p = C.pers; const d = G.dc;
  let type = null;
  const order = ['anti', 'hbomb', 'orbital', 'neutron', 'atom', 'emp', 'bbrecher', 'streu', 'rakete'];
  for (const t of order) {
    const Wp = WEAPONS[t]; if (!weaponUnlocked(C, t) || C.money < Wp.cost * (Wp.nuke || t === 'neutron' ? 1.15 : 1.5)) continue;
    if (Wp.noSilo ? C.orbCd > 0 : false) continue;
    if (t !== 'rakete' && rand() < 0.35) continue; // Abwechslung
    type = t; break;
  }
  if (!type) return;
  const big = WEAPONS[type].nuke || type === 'neutron';
  if (big && rand() > 0.35 * p.aggr * d.nuke + 0.05) { C.nextNuke = G.time + rf(20, 60); return; }
  if (!WEAPONS[type].noSilo && !C.bc.silo) return;
  // Ziel: Angreifer, starke Nachbarn, Spieler
  let best = null, bs = -1e9;
  for (const O of G.countries) {
    if (!O || !O.alive || O.id === C.id || C.allies.has(O.id) || spares(C, O.id)) continue;
    let s = -C.rel[O.id] * 0.05 + O.cells / 2000;
    if (borderLen(C.id, O.id) > 0) s += 2;
    if (O.lastAtkBy === C.id) s += 0.5;
    if (C.lastAtkBy === O.id && G.time - C.lastAtkT < 120) s += 3;
    if (O.isPlayer) s += d.targetPlayer * 1.5;
    if (O.id === G.largest) s += O.cells > landCells * 0.12 ? 2.5 : 1;
    s += rand();
    if (s > bs) { bs = s; best = O; }
  }
  if (!best) return;
  let target = -1;
  const prefs = WEAPONS[type].nuke || type === 'neutron' || type === 'orbital' ? ['stadt', 'silo', 'fabrik', 'akw', 'basis', 'labor'] : type === 'emp' ? ['silo', 'akw', 'fabrik', 'stadt'] : ['silo', 'laser', 'abwehr', 'akw', 'basis', 'fabrik'];
  for (const pt of prefs) { const bl = best.blds.filter(b => b.type === pt); if (bl.length) { target = pick(bl).cell; break; } }
  if (target < 0 && best.list.length) target = best.list[(rand() * best.list.length) | 0];
  if (target < 0) return;
  const err = launchMissile(C, type, target);
  C.nextNuke = G.time + (err ? rf(10, 30) : rf(35, 100) / (0.5 + p.aggr) / d.nuke);
}
function botAbilities(C) {
  if (G.time < C.nextAb) return;
  C.nextAb = G.time + rf(15, 40);
  const p = C.pers, ok = k => abilityUnlocked(C, k) && !abilityReady(C, k) && C.money >= ABILITIES[k].cost;
  if (ok('anleihe') && C.income > 30) { useAbility(C, 'anleihe', -1); return; }
  const underAttack = G.attacks.some(a => a.alive && a.t === C.id);
  if (ok('mobil') && (underAttack || p.aggr > 0.7) && C.troops < C.maxTroops * 0.5 && C.pop > C.maxPop * 0.7) { useAbility(C, 'mobil', -1); return; }
  if (G.time < 300) return;
  // Feind wählen: Angreifer oder Nachbar mit schlechter Beziehung
  let T = null, bs = -1e9;
  for (let j = 1; j < G.countries.length; j++) {
    const O = G.countries[j]; if (!O || !O.alive || j === C.id || C.allies.has(j) || spares(C, j)) continue;
    let s = -C.rel[j] * 0.05 + (borderLen(C.id, j) > 0 ? 1 : 0) + (C.lastAtkBy === j && G.time - C.lastAtkT < 120 ? 3 : 0) + rand();
    if (O.isPlayer) s += G.dc.targetPlayer;
    if (s > bs) { bs = s; T = O; }
  }
  if (!T || bs < 1) return;
  if (ok('sabotage') && T.blds.length && C.money > 9000 && rand() < 0.5) {
    const pr = ['silo', 'laser', 'abwehr', 'akw', 'basis', 'fabrik']; let tg = null;
    for (const t of pr) { const bl = T.blds.filter(b => b.type === t); if (bl.length) { tg = pick(bl); break; } }
    if (!tg) tg = pick(T.blds); useAbility(C, 'sabotage', tg.cell); return;
  }
  if (ok('cyber') && T.money > 15000 && rand() < 0.4) { useAbility(C, 'cyber', T.list[0]); return; }
  if (ok('propaganda') && borderLen(C.id, T.id) > 0 && C.money > 20000 && rand() < 0.4) {
    let c = -1; for (let t = 0; t < 30; t++) { const i = T.list[(rand() * T.list.length) | 0]; if (adjOwned(i, C.id)) { c = i; break; } }
    if (c >= 0) useAbility(C, 'propaganda', c);
  }
}
function botMilitary(C) {
  const p = C.pers, d = G.dc;
  const ratio = C.troops / Math.max(1, C.maxTroops);
  let mine = 0, hasNeutral = false;
  for (const at of G.attacks) if (at.alive && at.a === C.id) { mine++; if (at.t === 0) hasNeutral = true; }
  for (const b of G.boats) if (b.owner === C.id && b.kind === 'inv') mine++;
  const underAttack = G.attacks.some(a => a.alive && a.t === C.id);
  const thr = clamp(lerp(0.55, 0.22, p.aggr) / d.aggr + (underAttack ? 0.1 : 0), 0.15, 0.8);
  if (ratio < thr || mine >= 2 + Math.round(p.aggr * 2)) return;
  // 1) Neutrales Land
  if (borderLen(C.id, 0) > 0 && !hasNeutral && (rand() < 0.85 || G.time < 300)) {
    launchAttack(C.id, 0, C.troops * rf(0.3, 0.55), -1); return;
  }
  // 2) Feindliche Nachbarn
  let best = null, bs = -1e9;
  for (let j = 1; j < G.countries.length; j++) {
    if (j === C.id || borderLen(C.id, j) <= 0 || spares(C, j)) continue;
    const O = G.countries[j]; if (!O.alive || C.allies.has(j)) continue;
    if (G.attacks.some(a => a.alive && a.a === C.id && a.t === j)) continue;
    const adv = C.troops / (O.troops + 50);
    let s = adv * 2 - C.rel[j] * 0.02 + rand() * 0.6 + (O.isPlayer ? d.targetPlayer * 1.5 : 0);
    if (C.lastAtkBy === j && G.time - C.lastAtkT < 90) s += 1.5; // Rache
    if (j === G.largest && O.cells > landCells * 0.12) s += 1.2; // gegen den Anführer
    for (const al of C.allies) if (G.countries[al].lastAtkBy === j && G.time - G.countries[al].lastAtkT < 60) s += 0.8; // Verbündeten helfen
    if (s > bs) { bs = s; best = O; }
  }
  if (best) {
    // auf leichten Stufen greifen Bots den Spieler nur mit deutlicher Übermacht an
    const pk = best.isPlayer && d.targetPlayer < 0 ? 1 - d.targetPlayer : 1;
    const need = best.troops * lerp(1.5, 0.6, p.aggr) / d.aggr * pk * (best.isPlayer ? (d.pDef || 1) : 1);
    const send = C.troops * lerp(0.45, 0.75, p.aggr);
    if (send > need || (ratio > 0.92 && rand() < 0.4 * p.aggr + 0.1)) { launchAttack(C.id, best.id, send, -1); return; }
  }
  // 3) Über das Meer
  if (C.bc.hafen && (borderLen(C.id, 0) === 0 || rand() < p.naval * 0.15) && rand() < 0.4 + p.naval * 0.4 && G.bfsBudget > 0) {
    G.bfsBudget--;
    const port = pick(C.blds.filter(b => b.type === 'hafen'));
    let tgt = -1, bd = 1e9;
    for (let t = 0; t < 40; t++) {
      const i = oceanCoastCells[(rand() * oceanCoastCells.length) | 0]; const o = owner[i];
      if (o === C.id || rad[i] || (o > 0 && (C.allies.has(o) || spares(C, o) || G.countries[o].troops > C.troops * 0.5))) continue;
      const dd = cellDist(port.cell, i) * (o === 0 ? 0.6 : 1) * (o === G.player ? 1 - d.targetPlayer * 0.2 : 1);
      if (dd < bd && dd > 5) { bd = dd; tgt = i; }
    }
    if (tgt >= 0) launchBoat(C, tgt, C.troops * rf(0.3, 0.5));
  }
}
function botDiplomacy(C) {
  const p = C.pers;
  // Bündnis brechen?
  for (const a of [...C.allies]) {
    const A = G.countries[a];
    const strong = C.troops > A.troops * 2.2 && borderLen(C.id, a) > 0 && borderLen(C.id, 0) === 0;
    const chance = (1 - p.loyal) * (strong ? 0.35 : 0.03) * (A.isPlayer ? (1 + G.dc.targetPlayer * 0.5) : 1);
    if (rand() < chance) { breakAlliance(C.id, a); return; }
  }
  if (C.allies.size >= 3) return;
  // Bündnis vorschlagen
  let best = null, bs = -1e9;
  for (const O of G.countries) {
    if (!O || !O.alive || O.id === C.id || C.allies.has(O.id)) continue;
    let s = C.rel[O.id] + (borderLen(C.id, O.id) > 0 ? 10 : 0) + rand() * 15;
    // gemeinsamer Feind
    if (C.lastAtkBy && O.lastAtkBy === C.lastAtkBy) s += 20;
    const L = G.countries[G.largest]; if (L && L.cells > landCells * 0.15 && O.id !== L.id && C.id !== L.id) s += 15;
    if (O.id === G.largest && O.cells > landCells * 0.15) s -= 40;
    if (O.isPlayer) { s *= G.dc.allyPlayer; s -= G.dc.targetPlayer * 10; }
    if (s > bs) { bs = s; best = O; }
  }
  if (!best || bs < 24 + (1 - p.loyal) * 10 || G.time < 150) return;
  if (best.isPlayer) {
    if (!G.pendingAlly && G.time - G.lastAllyAsk > 90 && G.state === 'play') { G.lastAllyAsk = G.time; askPlayerAlliance(C); }
  } else if (botAcceptAlliance(best, C)) formAlliance(C.id, best.id);
}
