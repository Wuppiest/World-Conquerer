// ================= Spielzustand & Simulation =================
const G = {
  state: 'menu', countries: [null], player: 0, attacks: [], boats: [], missiles: [], trains: [], rails: [], radList: [],
  buildings: new Map(), nextBid: 1, nextAid: 1, time: 0, tickN: 0, speed: 1, diff: 'mittel', dc: DIFFS.mittel, botCount: 50,
  bm: new Int32Array(MAXC * MAXC), largest: 0, over: false, won: false, pathCache: new Map(), bfsBudget: 0, lastCause: 0,
  pendingAlly: null, lastAllyAsk: -999, warnT: {}, ranking: []
};
function P() { return G.countries[G.player]; }

function resetGame() {
  owner.fill(0); rad.fill(0); bldAt.fill(0); flashT.fill(0);
  Object.assign(G, {
    countries: [null], player: 0, attacks: [], boats: [], missiles: [], trains: [], rails: [], radList: [], buildings: new Map(),
    nextBid: 1, nextAid: 1, time: 0, tickN: 0, largest: 0, over: false, won: false, pathCache: new Map(), pendingAlly: null, lastAllyAsk: -999, warnT: {}, ranking: []
  });
  G.bm.fill(0);
  if (typeof FX !== 'undefined') FX.list = [];
  if (typeof UI !== 'undefined') { UI.tipT = {}; UI.nextTip = 25; UI.protWarn = 0; UI.protEnd = 0; }
}

function newCountry(o) {
  const id = G.countries.length;
  const C = {
    id, name: o.name, rgb: o.rgb, color: rgbHex(o.rgb), flag: o.flag, flagCanvas: flagToCanvas(o.flag), isPlayer: !!o.isPlayer, alive: true, spawned: false,
    cells: 0, list: [], money: o.money || 1800, pop: 2500, troops: 700, rp: 0, research: new Set(), bc: {}, blds: [], allies: new Set(),
    rel: new Float32Array(MAXC), pers: o.pers || null, mods: null, maxPop: 0, maxTroops: 1, income: 0, rpRate: 0,
    think: rand() * 3, nextNuke: 60 + rand() * 120, nextDiplo: 10 + rand() * 30, goalR: null, wantB: null, lx: 0, ly: 0, lsize: 0, peak: 0,
    killedBy: 0, capX: 0, capY: 0, lastAtkBy: 0, lastAtkT: -99, breakT: -999
  };
  for (const k of BUILD_ORDER) C.bc[k] = 0;
  G.countries.push(C); calcMods(C); return C;
}
function calcMods(C) {
  const m = { income: 1, pop: 1, popGrowth: 1, maxTroops: 1, recruit: 1, research: 1, defense: 1, atkCost: 1, atkSpeed: 1, boatSpeed: 1, trade: 1,
    samBonus: 0, rocketR: 4, rocketSpd: 1, cityDisc: 1, bldDisc: 1 };
  const d = G.dc;
  if (!C.isPlayer) { m.income *= d.inc; m.recruit *= d.trp; m.maxTroops *= d.trp; m.research *= d.rp; m.defense *= 0.85 + 0.15 * d.trp; }
  else { m.income *= d.pInc || 1; m.recruit *= d.pTrp || 1; m.maxTroops *= d.pTrp || 1; m.defense *= d.pDef || 1; }
  for (const k of C.research) RESEARCH[k].fx(m);
  C.mods = m;
}
// Schutzzeit: Bots greifen den Spieler am Anfang nicht an
const isProtected = id => id === G.player && G.time < (G.dc.protect || 0);
// Leicht: Bots lassen einen kleinen Spieler in Ruhe, außer er hat sie kürzlich angegriffen
const spares = (C, id) => {
  if (isProtected(id)) return true;
  const sp = G.dc.spareSmall; if (!sp || id !== G.player) return false;
  const P = G.countries[id];
  return P.cells / landCells * 100 < sp && !(C.lastAtkBy === id && G.time - C.lastAtkT < 120);
};
const isAllied = (a, b) => a > 0 && b > 0 && G.countries[a].allies.has(b);
function addRel(a, b, v) { if (a > 0 && b > 0 && a !== b) { const C = G.countries[a]; C.rel[b] = clamp(C.rel[b] + v, -100, 100); } }

// ---------- Zellen-Besitz ----------
function setOwner(i, o) {
  const old = owner[i]; if (old === o) return;
  if (old > 0) {
    const C = G.countries[old]; const idx = cellPos[i]; const last = C.list.pop();
    if (last !== i) { C.list[idx] = last; cellPos[last] = idx; } C.cells--;
  }
  owner[i] = o;
  if (o > 0) { const C = G.countries[o]; cellPos[i] = C.list.length; C.list.push(i); C.cells++; }
  if (bldAt[i]) { if (o > 0) captureBuilding(bldAt[i], o); else destroyBuilding(bldAt[i], o); }
  markDirtyNb(i);
  if (old > 0 && G.countries[old].cells <= 0 && G.countries[old].alive) eliminate(old, o > 0 ? o : G.lastCause);
}
function adjOwned(i, a) {
  const y = (i / W) | 0;
  if (owner[XL(i)] === a && land[XL(i)]) return true;
  if (owner[XR(i)] === a && land[XR(i)]) return true;
  if (y > 0 && owner[i - W] === a && land[i - W]) return true;
  if (y < H - 1 && owner[i + W] === a && land[i + W]) return true;
  return false;
}
function nbCount(i, a) {
  const y = (i / W) | 0; let n = 0;
  if (owner[XL(i)] === a && land[XL(i)]) n++;
  if (owner[XR(i)] === a && land[XR(i)]) n++;
  if (y > 0 && owner[i - W] === a && land[i - W]) n++;
  if (y < H - 1 && owner[i + W] === a && land[i + W]) n++;
  return n;
}

// ---------- Start ----------
let spawnPool = null;
function getSpawnPool() {
  if (!spawnPool) { spawnPool = []; for (let i = 0; i < N; i++) if (land[i] && compSize[compId[i]] >= 250) spawnPool.push(i); }
  return spawnPool;
}
function validSpawn(i) { return land[i] && compSize[compId[i]] >= 250 && owner[i] === 0 && !rad[i]; }
function claimSpawn(C, cell, R = 5) {
  const cx = cell % W, cy = (cell / W) | 0, comp = compId[cell];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    if (dx * dx + dy * dy > R * R + 1) continue; const y = cy + dy; if (y < 0 || y >= H) continue;
    const i = y * W + ((cx + dx + W) % W);
    if (land[i] && compId[i] === comp && owner[i] === 0 && !rad[i]) { setOwner(i, C.id); flashCell(i); }
  }
  C.spawned = true; C.capX = cx; C.capY = cy; C.lx = cx; C.ly = cy; C.lsize = 6;
  FX.add({ type: 'flag', x: cx, y: cy, c: C.id, dur: 2600 });
}
function pickSpawnCells(n, taken) {
  const pool = getSpawnPool(), out = []; let minD = 46, tries = 0;
  const all = taken.slice();
  while (out.length < n && tries < 60000) {
    tries++; if (tries % 1500 === 0) minD *= 0.88;
    const i = pool[(rand() * pool.length) | 0]; if (owner[i]) continue;
    let ok = true; for (const t of all) if (cellDist(i, t) < minD) { ok = false; break; }
    if (ok) { out.push(i); all.push(i); }
  }
  return out;
}

// ---------- Gebäude ----------
function bCost(C, type) {
  let c = BUILDINGS[type].cost * Math.pow(1.13, C.bc[type]) * C.mods.bldDisc;
  if (type === 'stadt') c *= C.mods.cityDisc;
  return Math.round(c / 10) * 10;
}
function bUnlocked(C, type) { const r = BUILDINGS[type].req; return !r || C.research.has(r); }
function canPlace(C, type, i) {
  if (i < 0 || !land[i] || owner[i] !== C.id || rad[i]) return 'Nur auf deinem eigenen Land';
  if (!bUnlocked(C, type)) return 'Forschung benötigt: ' + RESEARCH[BUILDINGS[type].req].name;
  if (BUILDINGS[type].coast && !coastO[i]) return 'Häfen nur direkt an der Meeresküste';
  const x = i % W, y = (i / W) | 0;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const yy = y + dy; if (yy < 0 || yy >= H) continue;
    if (bldAt[yy * W + ((x + dx + W) % W)]) return 'Zu nah an einem anderen Gebäude';
  }
  return null;
}
function placeBuilding(C, type, i, free) {
  const cost = bCost(C, type);
  if (!free) { if (C.money < cost) return false; C.money -= cost; }
  const b = { id: G.nextBid++, type, owner: C.id, cell: i, x: i % W, y: (i / W) | 0, cd: 0, born: performance.now() };
  G.buildings.set(b.id, b); bldAt[i] = b.id; C.bc[type]++; C.blds.push(b);
  return b;
}
// Eroberung: das Gebäude wechselt den Besitzer und bleibt stehen
function captureBuilding(id, o) {
  const b = G.buildings.get(id); if (!b || b.owner === o) return;
  const C = G.countries[b.owner], N = G.countries[o];
  C.bc[b.type]--; const k = C.blds.indexOf(b); if (k >= 0) C.blds.splice(k, 1);
  b.owner = o; b.cd = Math.max(b.cd, 10); N.bc[b.type]++; N.blds.push(b);
  if (G.state === 'play') {
    const nm = BUILDINGS[b.type].name;
    if (N.isPlayer) { if (b.type !== 'dorf') logMsg(`Erobert: ${nm} von ${C.name} gehört jetzt dir!`, 'good'); FX.add({ type: 'text', x: b.x, y: b.y, txt: nm + '!', col: '#7dff7a', dur: 1600 }); }
    else if (C.isPlayer && b.type !== 'dorf') logMsg(`Dein Gebäude „${nm}“ wurde von ${N.name} erobert!`, 'bad');
  }
}
function destroyBuilding(id, by) {
  const b = G.buildings.get(id); if (!b) return;
  G.buildings.delete(id); bldAt[b.cell] = 0;
  const C = G.countries[b.owner]; C.bc[b.type]--; const k = C.blds.indexOf(b); if (k >= 0) C.blds.splice(k, 1);
  FX.add({ type: 'smallboom', x: b.x, y: b.y, dur: 700 });
  if (C.isPlayer && G.state === 'play' && (b.type !== 'dorf')) logMsg(`Dein Gebäude „${BUILDINGS[b.type].name}“ wurde zerstört!`, 'bad');
}

// ---------- Wirtschaft ----------
// Ab dem 10. Gebäude einer Art wirkt jedes weitere schwächer (bremst Riesenreiche)
const BLD_SOFT = 10;
const effN = n => n <= BLD_SOFT ? n : BLD_SOFT + Math.pow(n - BLD_SOFT, 0.7);
function econ(C, dt) {
  const m = C.mods, bc = C.bc;
  const b = { dorf: effN(bc.dorf), stadt: effN(bc.stadt), fabrik: effN(bc.fabrik), kaserne: effN(bc.kaserne), basis: effN(bc.basis), labor: effN(bc.labor) };
  const cp = Math.pow(C.cells, 0.85);
  C.maxPop = (1500 + cp * 55 + b.dorf * 3000 + b.stadt * 12000) * m.pop;
  if (C.pop < C.maxPop) C.pop = Math.min(C.maxPop, C.pop + ((C.maxPop - C.pop) * 0.025 + 6) * dt * m.popGrowth);
  else C.pop -= (C.pop - C.maxPop) * 0.05 * dt;
  C.maxTroops = Math.max(100, (C.pop * 0.3 + b.kaserne * 1500 + b.basis * 5000) * m.maxTroops);
  const rec = (20 + C.pop * 0.003 + b.kaserne * 60) * m.recruit;
  if (C.troops < C.maxTroops) C.troops = Math.min(C.maxTroops, C.troops + rec * dt * clamp((1 - C.troops / C.maxTroops) * 2.2, 0.08, 1));
  else C.troops -= (C.troops - C.maxTroops) * 0.03 * dt;
  C.income = (8 + Math.pow(C.cells, 0.8) * 0.3 + C.pop * 0.0015 + b.fabrik * 18 + b.stadt * 8) * m.income;
  C.money += C.income * dt;
  C.rpRate = (0.12 + b.labor * 1.0) * m.research;
  C.rp += C.rpRate * dt;
  if (C.cells > C.peak) C.peak = C.cells;
}
function researchAvail(C, k) { const R = RESEARCH[k]; return !C.research.has(k) && R.req.every(r => C.research.has(r)); }
function doResearch(C, k) {
  const R = RESEARCH[k]; if (!researchAvail(C, k) || C.rp < R.cost) return false;
  C.rp -= R.cost; C.research.add(k); calcMods(C);
  if (C.isPlayer) { logMsg(`Forschung abgeschlossen: ${R.name}`, 'good'); SFX.play('research'); }
  return true;
}

// ---------- Angriffe (Stück für Stück einnehmen) ----------
function launchAttack(a, t, troops, focus) {
  const A = G.countries[a]; troops = Math.min(troops, A.troops);
  if (troops < 1 || a === t) return null;
  if (t > 0 && (isAllied(a, t) || !G.countries[t].alive)) return null;
  // leichte Stufen: nur wenige Bots dürfen den Spieler gleichzeitig angreifen
  const mx = G.dc.maxAtkPlayer;
  if (mx && t > 0 && !A.isPlayer && G.countries[t].isPlayer && !G.attacks.some(x => x.alive && x.a === a && x.t === t) &&
      G.attacks.filter(x => x.alive && x.t === t && x.a > 0 && !G.countries[x.a].isPlayer).length >= mx) return null;
  A.troops -= troops;
  if (t > 0) {
    // Gegenangriff: Truppen heben sich auf
    for (const at of G.attacks) if (at.alive && at.a === t && at.t === a) {
      const m = Math.min(at.troops, troops); at.troops -= m; troops -= m;
      if (at.troops <= 0.5) endAttack(at, false);
      if (troops <= 0.5) return null;
    }
    const D = G.countries[t];
    addRel(t, a, -30); D.lastAtkBy = a; D.lastAtkT = G.time;
    for (const al of D.allies) addRel(al, a, -10);
    if (D.isPlayer && (!G.warnT[a] || G.time - G.warnT[a] > 25)) { G.warnT[a] = G.time; logMsg(`${A.name} greift dich an!`, 'bad'); SFX.play('alarm'); }
  }
  let ex = G.attacks.find(x => x.alive && x.a === a && x.t === t);
  if (ex) { ex.troops += troops; if (focus >= 0) { ex.fx = focus % W; ex.fy = (focus / W) | 0; } return ex; }
  const at = { id: G.nextAid++, a, t, troops, start: troops, front: [], set: new Set(), acc: 0, alive: true, fx: -1, fy: -1, rebuilt: 0 };
  if (focus >= 0) { at.fx = focus % W; at.fy = (focus / W) | 0; }
  buildFront(at);
  if (!at.front.length) { A.troops += troops; return null; }
  G.attacks.push(at);
  return at;
}
function buildFront(at) {
  const A = G.countries[at.a], L = A.list;
  for (let k = 0; k < L.length; k++) {
    const c = L[k], y = (c / W) | 0;
    let n = XL(c); if (land[n] && owner[n] === at.t && !rad[n] && !at.set.has(n)) { at.set.add(n); at.front.push(n); }
    n = XR(c); if (land[n] && owner[n] === at.t && !rad[n] && !at.set.has(n)) { at.set.add(n); at.front.push(n); }
    if (y > 0) { n = c - W; if (land[n] && owner[n] === at.t && !rad[n] && !at.set.has(n)) { at.set.add(n); at.front.push(n); } }
    if (y < H - 1) { n = c + W; if (land[n] && owner[n] === at.t && !rad[n] && !at.set.has(n)) { at.set.add(n); at.front.push(n); } }
  }
}
function addFrontNb(at, c) {
  const y = (c / W) | 0; let n;
  n = XL(c); if (land[n] && owner[n] === at.t && !rad[n] && !at.set.has(n)) { at.set.add(n); at.front.push(n); }
  n = XR(c); if (land[n] && owner[n] === at.t && !rad[n] && !at.set.has(n)) { at.set.add(n); at.front.push(n); }
  if (y > 0) { n = c - W; if (land[n] && owner[n] === at.t && !rad[n] && !at.set.has(n)) { at.set.add(n); at.front.push(n); } }
  if (y < H - 1) { n = c + W; if (land[n] && owner[n] === at.t && !rad[n] && !at.set.has(n)) { at.set.add(n); at.front.push(n); } }
}
function pickFront(at) {
  const f = at.front, n = f.length; let bk = 0, bs = -1e9; const tries = n < 5 ? n : 5;
  for (let t = 0; t < tries; t++) {
    const k = (rand() * n) | 0, c = f[k];
    let s = nbCount(c, at.a) * 3 + rand() * 2.5;
    if (at.fx >= 0) { const dx = wrapDX((c % W) - at.fx), dy = ((c / W) | 0) - at.fy; s -= Math.sqrt(dx * dx + dy * dy) * 0.07; }
    if (s > bs) { bs = s; bk = k; }
  }
  const c = f[bk]; f[bk] = f[n - 1]; f.pop(); at.set.delete(c); return c;
}
function defMult(D, c) {
  let m = D.mods.defense * (1 + 0.6 * clamp(1 - D.cells / 1200, 0, 1));
  const cx = c % W, cy = (c / W) | 0;
  for (const b of D.blds) if (b.type === 'basis') {
    const dx = wrapDX(b.x - cx), dy = b.y - cy; if (dx * dx + dy * dy < BASE_RADIUS * BASE_RADIUS) { m *= 1.5; break; }
  }
  return m;
}
function attackTick(at) {
  const A = G.countries[at.a]; if (!A.alive) { at.alive = false; return; }
  let D = null;
  if (at.t > 0) { D = G.countries[at.t]; if (!D.alive || isAllied(at.a, at.t)) { endAttack(at, true); return; } }
  let speed;
  if (!D) speed = clamp(0.4 + at.troops / 700, 0.4, 3.5) * A.mods.atkSpeed;
  else { const ratio = at.troops / Math.max(40, D.troops); speed = clamp(0.35 + ratio * 1.3, 0.3, 12) * A.mods.atkSpeed; }
  at.acc += speed;
  let guard = 0, got = 0;
  while (at.acc >= 1 && guard++ < 400) {
    if (!at.front.length) {
      if (at.rebuilt < 2) { at.rebuilt++; buildFront(at); if (at.front.length) continue; }
      endAttack(at, true); return;
    }
    const c = pickFront(at);
    if (owner[c] !== at.t || rad[c] || !adjOwned(c, at.a)) continue;
    let cost, loss = 0;
    const over = 1 + A.cells / landCells * 1.6; // Überdehnung großer Reiche
    if (!D) cost = (2 + A.cells * 0.0012) * A.mods.atkCost;
    else {
      const dens = D.troops / Math.max(1, D.cells);
      cost = (2 + dens * 2 * defMult(D, c)) * A.mods.atkCost * over; loss = dens;
    }
    if (at.troops < cost) { at.troops = 0; endAttack(at, false); return; }
    at.troops -= cost;
    if (D) { D.troops = Math.max(0, D.troops - loss); D.pop = Math.max(0, D.pop - D.pop / Math.max(1, D.cells) * 0.6); }
    setOwner(c, at.a); flashCell(c); got++;
    if (!at.alive) return;
    addFrontNb(at, c);
    at.acc -= 1;
  }
  if (got && (at.a === G.player || at.t === G.player)) SFX.play('capture');
}
function endAttack(at, refund) {
  if (!at.alive) return; at.alive = false;
  if (refund && at.troops > 0) { const A = G.countries[at.a]; if (A.alive) A.troops += at.troops; }
  at.troops = 0; at.front.length = 0; at.set.clear();
}
function retreat(at) { if (!at.alive) return; const A = G.countries[at.a]; A.troops += at.troops * 0.75; at.troops = 0; endAttack(at, false); }

// ---------- Schiffe ----------
function findLanding(cell) {
  if (coastO[cell]) return cell;
  const o = owner[cell], cx = cell % W, cy = (cell / W) | 0; let best = -1, bd = 1e9;
  for (let r = 1; r <= 40 && best < 0; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const y = cy + dy; if (y < 0 || y >= H) continue;
      const i = y * W + ((cx + dx + W) % W);
      if (coastO[i] && owner[i] === o && !rad[i]) { const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
    }
  }
  return best;
}
function launchBoat(C, target, troops) {
  const ports = C.blds.filter(b => b.type === 'hafen');
  if (!ports.length) return 'Du brauchst einen Hafen für Seeangriffe!';
  if (!land[target]) return 'Ziel muss Land sein';
  if (rad[target]) return 'Dieses Gebiet ist verstrahlt!';
  const t = owner[target];
  if (t === C.id) return 'Das ist dein eigenes Land';
  if (isAllied(C.id, t)) return 'Das ist ein Verbündeter';
  const landing = findLanding(target); if (landing < 0) return 'Keine Küste in der Nähe des Ziels';
  ports.sort((a, b) => cellDist(a.cell, landing) - cellDist(b.cell, landing));
  let path = null, port = null;
  for (const p of ports.slice(0, 3)) { path = waterPath(p.cell, landing); if (path) { port = p; break; } }
  if (!path) return 'Ziel ist über das Meer nicht erreichbar';
  troops = Math.min(troops, C.troops); if (troops < 10) return 'Zu wenig Truppen';
  C.troops -= troops;
  G.boats.push({ kind: 'inv', owner: C.id, troops, path, pos: 0, speed: 18 * C.mods.boatSpeed, land: landing, from: port.cell });
  if (t > 0) { addRel(t, C.id, -15); const D = G.countries[t]; if (D.isPlayer) { logMsg(`Feindliche Schiffe von ${C.name} unterwegs zu dir!`, 'bad'); SFX.play('alarm'); } }
  return null;
}
function boatArrive(b) {
  const C = G.countries[b.owner]; if (!C.alive) return;
  if (b.kind === 'trade') {
    const pa = G.buildings.get(b.fromB), pb = G.buildings.get(b.toB);
    if (!pa || !pb) return;
    const val = (60 + b.path.length * 1.1);
    const A = G.countries[pa.owner], B = G.countries[pb.owner];
    const va = val * A.mods.trade, vb = val * 0.7 * B.mods.trade;
    A.money += va; B.money += vb;
    if (A.isPlayer) FX.add({ type: 'text', x: pb.x, y: pb.y, txt: '+' + fmt(va), col: '#ffd43b', dur: 1400 });
    if (B.isPlayer) FX.add({ type: 'text', x: pb.x, y: pb.y, txt: '+' + fmt(vb), col: '#ffd43b', dur: 1400 });
    return;
  }
  const L = b.land, t = owner[L];
  if (t === b.owner) { C.troops += b.troops; return; }
  if (rad[L] || (t > 0 && (isAllied(b.owner, t) || !G.countries[t].alive))) { C.troops += b.troops * 0.5; return; }
  let troops = b.troops;
  if (t > 0) { const D = G.countries[t]; const dens = D.troops / Math.max(1, D.cells); troops -= 2 + dens * 2; }
  if (troops <= 0) return;
  setOwner(L, b.owner); flashCell(L);
  FX.add({ type: 'smallboom', x: L % W, y: (L / W) | 0, dur: 500 });
  // Brückenkopf -> weiter angreifen
  let at = G.attacks.find(x => x.alive && x.a === b.owner && x.t === t);
  if (at) { at.troops += troops; addFrontNb(at, L); }
  else {
    at = { id: G.nextAid++, a: b.owner, t, troops, start: troops, front: [], set: new Set(), acc: 0, alive: true, fx: L % W, fy: (L / W) | 0, rebuilt: 2 };
    addFrontNb(at, L); if (at.front.length) G.attacks.push(at); else C.troops += troops;
  }
  if (t > 0 && G.countries[t].isPlayer) logMsg(`${C.name} ist an deiner Küste gelandet!`, 'bad');
}
function boatsTick(dt) {
  for (const b of G.boats) {
    b.pos += b.speed * dt;
    if (b.pos >= b.path.length - 1) { b.done = true; boatArrive(b); }
  }
  if (G.boats.some(b => b.done)) G.boats = G.boats.filter(b => !b.done);
}
function spawnTrade() {
  const ports = []; for (const b of G.buildings.values()) if (b.type === 'hafen') ports.push(b);
  if (ports.length < 2) return;
  let trade = 0; for (const b of G.boats) if (b.kind === 'trade') trade++;
  for (const p of ports) {
    if (trade >= 60 || G.bfsBudget <= 0) break;
    if (rand() > 1 / 28) continue;
    const q = pick(ports); if (q.owner === p.owner) continue;
    const A = G.countries[p.owner], B = G.countries[q.owner];
    if (A.rel[q.owner] < -40 || B.rel[p.owner] < -40) continue;
    if (G.attacks.some(a => a.alive && ((a.a === p.owner && a.t === q.owner) || (a.a === q.owner && a.t === p.owner)))) continue;
    const key = p.id + '-' + q.id; let path = G.pathCache.get(key);
    if (path === undefined) {
      G.bfsBudget--; path = waterPath(p.cell, q.cell);
      if (path && path.length > 900) path = null;
      G.pathCache.set(key, path); if (G.pathCache.size > 400) G.pathCache.delete(G.pathCache.keys().next().value);
    }
    if (!path) continue;
    G.boats.push({ kind: 'trade', owner: p.owner, to: q.owner, fromB: p.id, toB: q.id, path, pos: 0, speed: 12 });
    trade++;
  }
}

// ---------- Züge ----------
function railLineOk(C, a, b) {
  const cells = []; let x0 = a.x, y0 = a.y; let x1 = a.x + wrapDX(b.x - a.x), y1 = b.y;
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let err = dx + dy;
  for (let g = 0; g < 400; g++) {
    const i = y0 * W + ((x0 % W) + W) % W; if (!land[i] || owner[i] !== C.id) return null; cells.push(i);
    if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; }
  }
  return cells;
}
function spawnTrains() {
  for (const C of G.countries) {
    if (!C || !C.alive || !C.research.has('w2')) continue;
    if (rand() > 0.35) continue;
    const st = C.blds.filter(b => b.type === 'dorf' || b.type === 'stadt' || b.type === 'fabrik' || b.type === 'hafen');
    const myRails = G.rails.filter(r => r.owner === C.id);
    if (st.length < 2 || myRails.length >= Math.min(14, st.length)) continue;
    const a = pick(st);
    const cand = st.filter(b => b !== a && !myRails.some(r => (r.a === a && r.b === b) || (r.a === b && r.b === a)))
      .map(b => ({ b, d: cellDist(a.cell, b.cell) })).filter(o => o.d >= 6 && o.d <= 70).sort((p, q) => p.d - q.d);
    for (const o of cand.slice(0, 3)) {
      const cells = railLineOk(C, a, o.b);
      if (cells) { const r = { owner: C.id, a, b: o.b, cells }; G.rails.push(r); G.trains.push({ rail: r, t: 0, dir: 1, speed: 9 / cells.length }); break; }
    }
  }
}
function trainsTick(dt) {
  for (const tr of G.trains) {
    tr.t += tr.dir * tr.speed * dt;
    if (tr.t >= 1 || tr.t <= 0) {
      tr.t = clamp(tr.t, 0, 1); tr.dir *= -1;
      const r = tr.rail, C = G.countries[r.owner];
      let ok = C.alive && G.buildings.has(r.a.id) && G.buildings.has(r.b.id);
      if (ok) for (let k = 0; k < r.cells.length; k += 3) if (owner[r.cells[k]] !== r.owner) { ok = false; break; }
      if (!ok) { tr.dead = true; r.dead = true; continue; }
      const val = (20 + r.cells.length * 1.3) * C.mods.trade; C.money += val;
      if (C.isPlayer) { const st = tr.dir < 0 ? r.b : r.a; FX.add({ type: 'text', x: st.x, y: st.y, txt: '+' + fmt(val), col: '#ffe08a', dur: 1100 }); }
    }
  }
  if (G.trains.some(t => t.dead)) { G.trains = G.trains.filter(t => !t.dead); G.rails = G.rails.filter(r => !r.dead); }
}

// ---------- Raketen & Atomwaffen ----------
function weaponUnlocked(C, type) { return C.research.has(WEAPONS[type].req); }
function launchMissile(C, type, target) {
  const Wp = WEAPONS[type];
  if (!weaponUnlocked(C, type)) return 'Forschung benötigt: ' + RESEARCH[Wp.req].name;
  const silos = C.blds.filter(b => b.type === 'silo');
  if (!silos.length) return 'Du brauchst ein Raketensilo!';
  const ready = silos.filter(s => s.cd <= 0);
  if (!ready.length) return 'Alle Silos laden noch nach…';
  if (C.money < Wp.cost) return 'Zu wenig Geld';
  const to = owner[target];
  if (to > 0 && isAllied(C.id, to)) return 'Du kannst keine Verbündeten angreifen';
  ready.sort((a, b) => cellDist(a.cell, target) - cellDist(b.cell, target));
  const s = ready[0]; C.money -= Wp.cost; s.cd = Wp.cd;
  const tx0 = target % W, ty = (target / W) | 0; const tx = s.x + wrapDX(tx0 - s.x);
  const dist = Math.hypot(tx - s.x, ty - s.y);
  const spd = Wp.speed * (type === 'rakete' ? C.mods.rocketSpd : 1);
  const M = { owner: C.id, type, sx: s.x, sy: s.y, tx, ty, t: 0, dur: Math.max(1.4, dist / spd), icpt: -1, sam: null, target };
  // Abfangen durch Raketenabwehr (Ziel + Verbündete)
  if (to > 0) {
    const defs = [to, ...G.countries[to].allies];
    outer: for (const d of defs) {
      const D = G.countries[d]; if (!D.alive) continue;
      for (const sam of D.blds) if (sam.type === 'abwehr' && sam.cd <= 0 && cellDist(sam.cell, target) <= SAM_RANGE) {
        sam.cd = 6;
        if (rand() < Wp.icpt + D.mods.samBonus) { M.icpt = 0.6 + rand() * 0.25; M.sam = { x: sam.x, y: sam.y, owner: d }; break outer; }
      }
    }
    const D = G.countries[to];
    addRel(to, C.id, -Wp.hate); D.lastAtkBy = C.id; D.lastAtkT = G.time;
    if (D.isPlayer) { logMsg(Wp.nuke ? `☢ ${Wp.name} von ${C.name} im Anflug!` : `${C.name} feuert eine Rakete auf dich!`, Wp.nuke ? 'nuke' : 'bad'); SFX.play('alarm'); }
  }
  if (Wp.nuke) for (const O of G.countries) if (O && O.alive && O.id !== C.id) addRel(O.id, C.id, -6);
  G.missiles.push(M);
  if (C.isPlayer || to === G.player || onScreen(s.x, s.y, 50)) SFX.play('launch');
  return null;
}
function bunkerProtects(o, i) {
  const C = G.countries[o]; const x = i % W, y = (i / W) | 0;
  for (const b of C.blds) if (b.type === 'bunker') { const dx = wrapDX(b.x - x), dy = b.y - y; if (dx * dx + dy * dy <= BUNKER_RADIUS * BUNKER_RADIUS) return true; }
  return false;
}
function impact(M) {
  const Wp = WEAPONS[M.type], A = G.countries[M.owner];
  const tx = ((Math.round(M.tx) % W) + W) % W, ty = Math.round(M.ty);
  const R = M.type === 'rakete' ? A.mods.rocketR : Wp.r;
  FX.explosion(tx, ty, R, M.type);
  const lost = new Map(), hit = new Set(), prot = new Set();
  G.lastCause = M.owner;
  for (let dy = -R; dy <= R; dy++) {
    const y = ty + dy; if (y < 0 || y >= H) continue;
    for (let dx = -R; dx <= R; dx++) {
      const d = Math.sqrt(dx * dx + dy * dy); if (d > R) continue;
      const i = y * W + ((tx + dx + W) % W); if (!land[i]) continue;
      const o = owner[i]; if (o > 0) hit.add(o);
      if (Wp.nuke) {
        let p = d < R * 0.6 ? 1 : 1 - (d - R * 0.6) / (R * 0.4);
        if (o > 0 && bunkerProtects(o, i)) { p *= 0.2; prot.add(o); }
        if (rand() < p) {
          if (o > 0) { lost.set(o, (lost.get(o) || 0) + 1); setOwner(i, 0); }
          else if (bldAt[i]) destroyBuilding(bldAt[i], 0);
          const t = Math.round(Wp.radT * 2 * (1 - d / R * 0.5) * rf(0.8, 1.1));
          if (!rad[i]) G.radList.push(i); rad[i] = Math.max(rad[i], t); markDirty(i);
        }
      } else if (bldAt[i] && d <= R) {
        const b = G.buildings.get(bldAt[i]);
        if (b && !(b.type === 'bunker' && rand() < 0.7)) destroyBuilding(bldAt[i], M.owner);
      }
    }
  }
  G.lastCause = 0;
  for (const o of hit) {
    const C = G.countries[o]; if (!C.alive) continue;
    if (Wp.nuke) {
      const l = lost.get(o) || 0, f = l / Math.max(1, C.cells + l), k = prot.has(o) ? 0.5 : 1;
      C.troops *= 1 - Math.min(0.75, (f * 2.5 + 0.08) * k); C.pop *= 1 - Math.min(0.75, (f * 2 + 0.1) * k);
      if (C.isPlayer && l) logMsg(`☢ Atomschlag! Du hast ${fmt(l)} Felder Land verloren.`, 'nuke');
    } else { C.troops = Math.max(0, C.troops * 0.96 - 250); C.pop *= 0.985; }
  }
}
function missilesTick(dt) {
  for (const M of G.missiles) {
    M.t += dt / M.dur;
    if (M.icpt >= 0 && M.t >= M.icpt) {
      M.done = true; const [x, y] = missilePos(M);
      FX.add({ type: 'intercept', x, y: y, h: missileH(M), dur: 900 });
      if (onScreen(x, y, 30)) SFX.play('intercept');
      if (M.sam && M.sam.owner === G.player) logMsg('Deine Raketenabwehr hat eine Rakete abgefangen!', 'good');
      else if (M.owner === G.player) logMsg('Deine Rakete wurde abgefangen!', 'warn');
    } else if (M.t >= 1) { M.done = true; impact(M); }
  }
  if (G.missiles.some(m => m.done)) G.missiles = G.missiles.filter(m => !m.done);
}
function missilePos(M) { return [lerp(M.sx, M.tx, M.t), lerp(M.sy, M.ty, M.t)]; }
function missileH(M) { const d = Math.hypot(M.tx - M.sx, M.ty - M.sy); return Math.sin(Math.PI * M.t) * Math.min(90, 12 + d * 0.35); }
function radTick() {
  const L = G.radList; let w = 0;
  for (let k = 0; k < L.length; k++) {
    const i = L[k]; if (rad[i] > 0) rad[i]--;
    if (rad[i] > 0) { L[w++] = i; if (rand() < 0.25) markDirty(i); } else markDirtyNb(i);
  }
  L.length = w;
}

// ---------- Diplomatie ----------
function formAlliance(a, b) {
  const A = G.countries[a], B = G.countries[b]; if (!A.alive || !B.alive) return;
  A.allies.add(b); B.allies.add(a); addRel(a, b, 30); addRel(b, a, 30);
  for (const at of G.attacks) if (at.alive && ((at.a === a && at.t === b) || (at.a === b && at.t === a))) endAttack(at, true);
  if (a === G.player || b === G.player) { logMsg(`Bündnis mit ${(a === G.player ? B : A).name} geschlossen!`, 'good'); SFX.play('ally'); }
  else if (relevantToPlayer(A) || relevantToPlayer(B)) logMsg(`${A.name} und ${B.name} sind jetzt verbündet.`, '');
}
function breakAlliance(a, b) {
  const A = G.countries[a], B = G.countries[b]; if (!A.allies.has(b)) return;
  A.allies.delete(b); B.allies.delete(a); addRel(b, a, -60); A.breakT = G.time;
  for (const O of G.countries) if (O && O.alive && O.id !== a && O.id !== b) addRel(O.id, a, -8);
  if (b === G.player) { logMsg(`VERRAT! ${A.name} hat das Bündnis mit dir gebrochen!`, 'bad'); SFX.play('betray'); }
  else if (a === G.player) { logMsg(`Du hast das Bündnis mit ${B.name} gebrochen.`, 'warn'); SFX.play('betray'); }
  else if (relevantToPlayer(A) || relevantToPlayer(B)) logMsg(`${A.name} hat das Bündnis mit ${B.name} gebrochen.`, '');
}
function botAcceptAlliance(B, A) {
  // B entscheidet, ob es ein Bündnis mit A eingeht
  if (B.allies.size >= 3 || !B.alive || !A.alive) return false;
  let s = B.rel[A.id] + 20 * B.pers.loyal + rf(-20, 20);
  if (A.cells > B.cells * 2.5) s += 15; // Schutz durch Starke
  if (A.isPlayer) { s *= G.dc.allyPlayer; s -= G.dc.targetPlayer * 15; if (G.time < 120) s -= 10; }
  if (B.lastAtkBy === A.id && G.time - B.lastAtkT < 120) s -= 60;
  if (G.time - A.breakT < 300) s -= 40; // Verräter
  const L = G.countries[G.largest]; if (L && L.cells > landCells * 0.15 && L.id !== A.id && L.id !== B.id) s += 12;
  if (A.id === G.largest && A.cells > landCells * 0.15) s -= 30;
  return s > 18;
}
function relevantToPlayer(C) {
  if (!C || !G.player) return false; const me = P();
  return C.id === G.player || me.allies.has(C.id) || borderLen(G.player, C.id) > 0 || G.ranking.indexOf(C) < 3;
}
function eliminate(id, by) {
  const C = G.countries[id]; if (!C.alive) return;
  C.alive = false; C.troops = 0; C.killedBy = by || 0; C.deathT = G.time;
  for (const b of [...C.blds]) destroyBuilding(b.id, by);
  for (const at of G.attacks) if (at.a === id) endAttack(at, false);
  G.boats = G.boats.filter(b => b.owner !== id);
  for (const al of C.allies) G.countries[al].allies.delete(id);
  C.allies.clear();
  const B = by > 0 ? G.countries[by] : null;
  if (B) B.money += C.money * 0.5;
  C.money = 0;
  if (G.state === 'play') {
    if (C.isPlayer || by === G.player || relevantToPlayer(C) || (B && relevantToPlayer(B))) {
      logMsg(`${C.name} wurde ${B ? 'von ' + B.name + ' ' : ''}ausgelöscht!`, C.isPlayer ? 'bad' : (by === G.player ? 'good' : ''));
      SFX.play('elim');
    }
  }
  if (C.isPlayer) setTimeout(() => showDefeat(), 600);
}

// ---------- Grenzen scannen ----------
function scanBorders() {
  const bm = G.bm; bm.fill(0);
  for (let i = 0; i < N; i++) {
    if (!land[i] || rad[i]) continue; const o = owner[i];
    const r = ((i + 1) % W) ? i + 1 : i + 1 - W;
    if (land[r] && !rad[r]) { const o2 = owner[r]; if (o2 !== o) { bm[o * MAXC + o2]++; bm[o2 * MAXC + o]++; } }
    const d = i + W;
    if (d < N && land[d] && !rad[d]) { const o2 = owner[d]; if (o2 !== o) { bm[o * MAXC + o2]++; bm[o2 * MAXC + o]++; } }
  }
}
const borderLen = (a, b) => G.bm[a * MAXC + b];

// ---------- Haupt-Tick ----------
function tick() {
  G.time += TICK; G.tickN++;
  const sec = G.tickN % 10 === 0;
  for (const C of G.countries) if (C && C.alive && C.spawned) econ(C, TICK);
  for (const at of G.attacks) if (at.alive) attackTick(at);
  if (G.attacks.some(a => !a.alive)) G.attacks = G.attacks.filter(a => a.alive);
  boatsTick(TICK); missilesTick(TICK); trainsTick(TICK);
  for (const b of G.buildings.values()) if (b.cd > 0) b.cd -= TICK;
  if (G.tickN % 5 === 0) radTick();
  if (sec) {
    G.bfsBudget = 3;
    scanBorders();
    spawnTrade();
    if (G.tickN % 30 === 0) spawnTrains();
    updateRanking();
    for (const C of G.countries) if (C && C.alive) {
      for (let j = 1; j < G.countries.length; j++) if (C.rel[j]) C.rel[j] *= 0.997;
    }
    for (const at of G.attacks) if (at.t > 0) addRel(at.t, at.a, -0.6);
    // Koalition gegen übermächtige Reiche
    const L = G.countries[G.largest];
    if (L && L.cells > landCells * 0.15) for (const C of G.countries) if (C && C.alive && C.id !== L.id && !C.allies.has(L.id)) addRel(C.id, L.id, -0.25);
    checkEnd();
    if (G.player && typeof advisorTick === 'function') advisorTick();
  }
  for (const C of G.countries) {
    if (!C || !C.alive || C.isPlayer || !C.spawned) continue;
    C.think -= TICK;
    if (C.think <= 0) { C.think = G.dc.think * rf(0.7, 1.3); botThink(C); }
  }
}
function updateRanking() {
  const r = G.countries.filter(c => c && c.alive).sort((a, b) => b.cells - a.cells);
  G.ranking = r; G.largest = r.length ? r[0].id : 0;
}
function checkEnd() {
  if (G.over) return;
  const me = P(); if (!me || !me.alive) return;
  const rivals = G.countries.filter(c => c && c.alive && c.id !== G.player && !me.allies.has(c.id));
  // Sieg: alle Gegner besiegt ODER mindestens 99,5 % der Welt (wie oben angezeigt) gehören dir
  const pct = Math.round(me.cells / landCells * 1000) / 10;
  if ((!rivals.length || pct >= WIN_PCT) && !G.won) { G.won = true; showVictory(); }
}
