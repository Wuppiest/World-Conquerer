// ================= Speichern & Laden (Browser-Speicher) =================
const SAVE_KEY = 'worldConquerer_save_v1';
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } }
function getSaveInfo() {
  try { const s = localStorage.getItem(SAVE_KEY); if (!s) return null; const o = JSON.parse(s); const me = o.countries[o.player - 1]; return `${me.name}, ${fmtTime(o.time)}`; }
  catch (e) { return null; }
}
function rleEncode(arr) { const out = []; let cur = arr[0], n = 0; for (let i = 0; i < arr.length; i++) { if (arr[i] === cur) n++; else { out.push(cur, n); cur = arr[i]; n = 1; } } out.push(cur, n); return out; }
function rleDecode(r, out) { let o = 0; for (let k = 0; k < r.length; k += 2) { out.fill(r[k], o, o + r[k + 1]); o += r[k + 1]; } }
function saveGame() {
  if (G.state !== 'play' && G.state !== 'over') return false;
  const me = P(); if (!me || !me.alive) { clearSave(); return false; }
  const K = G.countries.length;
  const o = {
    v: 1, time: G.time, diff: G.diff, botCount: G.botCount, player: G.player, won: G.won, nextBid: G.nextBid,
    cam: { x: cam.x, y: cam.y, z: cam.z }, owner: rleEncode(owner), rad: G.radList.map(i => [i, rad[i]]),
    countries: G.countries.slice(1).map(C => ({
      name: C.name, rgb: C.rgb, flag: encodeFlag(C.flag), isPlayer: C.isPlayer, alive: C.alive, spawned: C.spawned,
      money: Math.round(C.money), pop: Math.round(C.pop), troops: Math.round(C.troops), rp: Math.round(C.rp * 10) / 10,
      research: [...C.research], allies: [...C.allies], rel: Array.from(C.rel.slice(0, K), v => Math.round(v)), pers: C.pers,
      nextNuke: C.nextNuke, lastAtkBy: C.lastAtkBy, lastAtkT: C.lastAtkT, breakT: C.breakT, peak: C.peak, lx: C.lx, ly: C.ly, killedBy: C.killedBy,
      abCd: Object.fromEntries(Object.entries(C.abCd).map(([k, v]) => [k, Math.round((v - G.time) * 10) / 10]).filter(e => e[1] > 0)), orbCd: Math.round(C.orbCd || 0)
    })),
    buildings: [...G.buildings.values()].map(b => [b.type, b.owner, b.cell, Math.round(b.cd * 10) / 10]),
    attacks: G.attacks.filter(a => a.alive).map(a => [a.a, a.t, Math.round(a.troops), a.fx, a.fy]),
    boats: G.boats.filter(b => b.kind !== 'trade').map(b => [b.owner, Math.round(b.troops)])
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); return true; } catch (e) { console.warn('Speichern fehlgeschlagen', e); return false; }
}
function loadGame() {
  let o; try { o = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return false; }
  if (!o || o.v !== 1) return false;
  resetGame();
  G.diff = o.diff; G.dc = DIFFS[o.diff] || DIFFS.mittel; G.botCount = o.botCount; G.time = o.time; G.won = o.won;
  for (const c of o.countries) {
    const C = newCountry({ name: c.name, rgb: c.rgb, flag: decodeFlag(c.flag), isPlayer: c.isPlayer, pers: c.pers });
    Object.assign(C, { alive: c.alive, spawned: c.spawned, money: c.money, pop: c.pop, troops: c.troops, rp: c.rp, nextNuke: c.nextNuke,
      lastAtkBy: c.lastAtkBy, lastAtkT: c.lastAtkT, breakT: c.breakT, peak: c.peak, lx: c.lx, ly: c.ly, killedBy: c.killedBy || 0 });
    C.abCd = {}; for (const k in (c.abCd || {})) C.abCd[k] = o.time + c.abCd[k]; C.orbCd = c.orbCd || 0;
    C.research = new Set(c.research.filter(k => RESEARCH[k])); C.allies = new Set(c.allies); c.rel.forEach((v, j) => C.rel[j] = v);
  }
  for (const C of G.countries) if (C) calcMods(C);
  G.player = o.player;
  rleDecode(o.owner, owner);
  for (let i = 0; i < N; i++) { const w = owner[i]; if (w > 0) { const C = G.countries[w]; cellPos[i] = C.list.length; C.list.push(i); C.cells++; } }
  for (const [i, v] of o.rad) { rad[i] = v; G.radList.push(i); }
  for (const [type, ow, cell] of o.buildings) { const C = G.countries[ow]; if (C && BUILDINGS[type] && owner[cell] === ow) placeBuilding(C, type, cell, true).born = 0; }
  for (const b of G.buildings.values()) { const s = o.buildings.find(x => x[2] === b.cell); if (s) b.cd = s[3]; }
  for (const [a, t, tr, fx, fy] of o.attacks) {
    const A = G.countries[a]; if (!A.alive) continue; A.troops += tr;
    const at = launchAttack(a, t, tr, fx >= 0 ? fy * W + fx : -1);
  }
  for (const [ow, tr] of o.boats) { const C = G.countries[ow]; if (C && C.alive) C.troops += tr; }
  for (const C of G.countries) if (C && C.alive) { C.tx = undefined; computeLabel(C); C.lx = C.tx; C.ly = C.ty; C.lsize = C.lsizeT; }
  G.state = 'play'; G.over = false; scanBorders(); updateRanking();
  UI.protWarn = UI.protEnd = G.time >= (G.dc.protect || 0) ? 1 : 0; UI.nextTip = G.time + 30;
  showScreen(null); $('#hud').classList.remove('hidden'); $('#spawnHint').classList.add('hidden');
  cam.x = o.cam.x; cam.y = o.cam.y; cam.z = o.cam.z; resize();
  repaintAll(); setSpeed(1); UI.renderTab(); UI.updateHUD();
  logMsg(`Willkommen zurück, ${P().name}!`, 'good');
  return true;
}
