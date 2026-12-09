// ================= Welt / Karte =================
const W = MAP_W, H = MAP_H, N = W * H;
const land = new Uint8Array(N), realB = new Uint8Array(N), region = new Uint8Array(N);
const owner = new Int16Array(N), rad = new Uint16Array(N), bldAt = new Int32Array(N), cellPos = new Int32Array(N);
const isOcean = new Uint8Array(N), coastO = new Uint8Array(N), compId = new Int32Array(N), coastDist = new Uint8Array(N);
const tR = new Uint8Array(N), tG = new Uint8Array(N), tB = new Uint8Array(N);
const flashT = new Float64Array(N);
let compSize = [], oceanCoastCells = [], landCells = 0;
const Q = new Int32Array(N); // gemeinsame BFS-Queue
const visit = new Int32Array(N); let visitStamp = 1;

function decodeBits(b64, out) {
  const u = b64bytes(b64); let p = 0, v = 0, o = 0;
  while (p < u.length) { let n = 0, sh = 0, b; do { b = u[p++]; n += (b & 127) * Math.pow(2, sh); sh += 7; } while (b & 128); out.fill(v, o, o + n); o += n; v ^= 1; }
}
function decodeRegions(b64, out) {
  const u = b64bytes(b64); let p = 0, o = 0;
  while (p < u.length) { const id = u[p++]; let n = 0, sh = 0, b; do { b = u[p++]; n += (b & 127) * Math.pow(2, sh); sh += 7; } while (b & 128); out.fill(id, o, o + n); o += n; }
}
// Nachbarn (horizontal um die Welt herum verbunden)
const XL = i => (i % W) ? i - 1 : i + W - 1;
const XR = i => ((i + 1) % W) ? i + 1 : i + 1 - W;
function wrapDX(dx) { if (dx > W / 2) dx -= W; else if (dx < -W / 2) dx += W; return dx; }
function cellDist(a, b) { const dx = wrapDX((b % W) - (a % W)), dy = ((b / W) | 0) - ((a / W) | 0); return Math.sqrt(dx * dx + dy * dy); }
function cellXY(i) { return [i % W, (i / W) | 0]; }

function initWorld() {
  decodeBits(MAP_LAND, land); decodeBits(MAP_BORDERS, realB); decodeRegions(MAP_REGIONS, region);
  // Antarktis-Reste raus
  for (let i = 0; i < N; i++) if (land[i] && MAP_REGION_NAMES[region[i] - 1] === 'Antarctica') land[i] = 0;
  // Komponenten (Land und Wasser getrennt)
  compId.fill(-1); compSize = [];
  for (let s = 0; s < N; s++) {
    if (compId[s] >= 0) continue;
    const id = compSize.length, L = land[s]; let qh = 0, qt = 0; Q[qt++] = s; compId[s] = id; let cnt = 0;
    while (qh < qt) {
      const c = Q[qh++]; cnt++;
      const y = (c / W) | 0;
      const nb = [XL(c), XR(c), y > 0 ? c - W : -1, y < H - 1 ? c + W : -1];
      for (const n of nb) if (n >= 0 && compId[n] < 0 && land[n] === L) { compId[n] = id; Q[qt++] = n; }
    }
    compSize.push(cnt);
  }
  // Ozean = großes zusammenhängendes Wasser
  for (let i = 0; i < N; i++) if (!land[i] && compSize[compId[i]] > 3000) isOcean[i] = 1;
  oceanCoastCells = []; landCells = 0;
  for (let i = 0; i < N; i++) {
    if (!land[i]) continue; landCells++;
    const y = (i / W) | 0;
    if (isOcean[XL(i)] || isOcean[XR(i)] || (y > 0 && isOcean[i - W]) || (y < H - 1 && isOcean[i + W])) { coastO[i] = 1; oceanCoastCells.push(i); }
  }
  // Distanz zur Küste (Land) und Wassertiefe
  const dist = new Uint8Array(N).fill(255); let qh = 0, qt = 0;
  for (let i = 0; i < N; i++) {
    const y = (i / W) | 0;
    const L = land[i];
    if (land[XL(i)] !== L || land[XR(i)] !== L || (y > 0 && land[i - W] !== L) || (y < H - 1 && land[i + W] !== L)) { dist[i] = 0; Q[qt++] = i; }
  }
  while (qh < qt) {
    const c = Q[qh++]; const d = dist[c]; if (d >= 40) continue; const y = (c / W) | 0;
    const nb = [XL(c), XR(c), y > 0 ? c - W : -1, y < H - 1 ? c + W : -1];
    for (const n of nb) if (n >= 0 && dist[n] === 255 && land[n] === land[c]) { dist[n] = d + 1; Q[qt++] = n; }
  }
  coastDist.set(dist);
  computeTerrain();
}

// Gelände-Farben nach echter Geografie (Breitengrad, Region, Küstennähe)
const DESERT_REG = new Set(['Algeria', 'Libya', 'Egypt', 'Niger', 'Mali', 'Mauritania', 'Chad', 'Sudan', 'W. Sahara', 'Saudi Arabia', 'Yemen', 'Oman',
  'United Arab Emirates', 'Qatar', 'Kuwait', 'Iraq', 'Jordan', 'Syria', 'Iran', 'Afghanistan', 'Pakistan', 'Turkmenistan', 'Uzbekistan', 'Namibia', 'Botswana',
  'Australia', 'Somalia', 'Somaliland', 'Djibouti', 'Eritrea', 'Israel', 'Mongolia', 'Tunisia', 'Morocco', 'China', 'Kazakhstan', 'Chile', 'Peru', 'Argentina',
  'Mexico', 'United States of America', 'South Africa', 'India', 'Ethiopia', 'Kenya']);
const STRONG_DESERT = new Set(['Algeria', 'Libya', 'Egypt', 'Niger', 'Mali', 'Mauritania', 'Chad', 'W. Sahara', 'Saudi Arabia', 'Yemen', 'Oman', 'United Arab Emirates', 'Qatar', 'Kuwait', 'Jordan', 'Turkmenistan']);
function computeTerrain() {
  const C = {
    snow: [232, 238, 242], tundra: [150, 164, 136], taiga: [58, 104, 70], forest: [70, 126, 62], grass: [106, 158, 74], dry: [158, 160, 88],
    savanna: [178, 168, 94], desert: [226, 200, 134], desert2: [208, 174, 112], jungle: [42, 112, 54], steppe: [176, 172, 112], rock: [140, 128, 110]
  };
  for (let i = 0; i < N; i++) {
    const x = i % W, y = (i / W) | 0;
    if (!land[i]) { tR[i] = 0; tG[i] = 0; tB[i] = 0; continue; }
    const lat = MAP_TOP - (y + 0.5) * MAP_DEG, lon = (x + 0.5) * MAP_DEG - 180;
    const al = Math.abs(lat) + (vnoise(x + 77, y + 51, 7) - 0.5) * 9 + (vnoise(x, y, 2.5) - 0.5) * 3;
    const nm = MAP_REGION_NAMES[region[i] - 1] || '';
    const n1 = vnoise(x, y, 10), n2 = vnoise(x + 999, y + 333, 4), d = coastDist[i];
    let c;
    if (nm === 'Greenland' ? d > 1 : al > 76) c = C.snow;
    else if (nm === 'Greenland' || al > 66) c = n1 > 0.45 ? C.tundra : mixc(C.tundra, C.snow, 0.45);
    else if (al > 55) c = n1 > 0.25 ? C.taiga : C.tundra;
    else if (STRONG_DESERT.has(nm) && al < 36) c = n2 > 0.5 ? C.desert : C.desert2;
    else if (nm === 'Australia' && d > 4 + n1 * 10) c = n2 > 0.45 ? C.desert2 : C.savanna;
    else if (nm === 'China' && lat > 35 && lon < 105 && d > 6) c = n1 > 0.5 ? C.desert2 : C.steppe;
    else if (nm === 'Mongolia') c = lat < 45 ? C.desert2 : C.steppe;
    else if ((nm === 'Kazakhstan' || nm === 'Uzbekistan') && d > 2) c = n1 > 0.4 ? C.steppe : C.dry;
    else if (DESERT_REG.has(nm) && al > 15 && al < 36 && d > 5 + n1 * 10) c = n2 > 0.55 ? C.desert : (n2 > 0.3 ? C.desert2 : C.steppe);
    else if ((nm === 'Chile' || nm === 'Peru') && lat < -5 && lat > -28 && d < 6) c = C.desert2;
    else if (al < 10) c = (nm === 'Somalia' || nm === 'Kenya' || nm === 'Ethiopia') ? C.savanna : C.jungle;
    else if (al < 20) c = n1 > 0.55 ? C.jungle : C.savanna;
    else if (al < 30) c = n1 > 0.5 ? C.grass : C.dry;
    else if (al < 45) c = n1 > 0.55 ? C.forest : C.grass;
    else c = n1 > 0.4 ? C.forest : C.grass;
    const v = 0.9 + n2 * 0.14 + (hash2(x, y) - 0.5) * 0.07 + (d === 0 ? 0.05 : 0);
    tR[i] = clamp(c[0] * v, 0, 255); tG[i] = clamp(c[1] * v, 0, 255); tB[i] = clamp(c[2] * v, 0, 255);
  }
}
function mixc(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

// ================= Pixel-Bild der Karte =================
let mapCanvas, mapCtx, mapImg, px;
let dirtyList = new Int32Array(N), dirtyN = 0; const dirtyMark = new Uint8Array(N);
let flashList = [];
const FLASH_MS = 450;
let nowMs = 0;
let dMinX = W, dMaxX = -1, dMinY = H, dMaxY = -1;

function initMapCanvas() {
  mapCanvas = document.createElement('canvas'); mapCanvas.width = W; mapCanvas.height = H;
  mapCtx = mapCanvas.getContext('2d'); mapImg = mapCtx.createImageData(W, H); px = new Uint32Array(mapImg.data.buffer);
  // Ozean einmalig malen (Chamfer-Distanz -> runde Flachwasserzonen)
  const depth = new Float32Array(N);
  for (let i = 0; i < N; i++) depth[i] = (land[i] && compSize[compId[i]] >= 4) ? 0 : (land[i] ? 2.5 : 99);
  const D1 = 1, D2 = 1.414;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; let d = depth[i];
      const l = y * W + (x + W - 1) % W; if (depth[l] + D1 < d) d = depth[l] + D1;
      if (y > 0) { const u = i - W; if (depth[u] + D1 < d) d = depth[u] + D1; const ul = (y - 1) * W + (x + W - 1) % W, ur = (y - 1) * W + (x + 1) % W;
        if (depth[ul] + D2 < d) d = depth[ul] + D2; if (depth[ur] + D2 < d) d = depth[ur] + D2; }
      depth[i] = d;
    }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x; let d = depth[i];
      const r = y * W + (x + 1) % W; if (depth[r] + D1 < d) d = depth[r] + D1;
      if (y < H - 1) { const dn = i + W; if (depth[dn] + D1 < d) d = depth[dn] + D1; const dl = (y + 1) * W + (x + W - 1) % W, dr = (y + 1) * W + (x + 1) % W;
        if (depth[dl] + D2 < d) d = depth[dl] + D2; if (depth[dr] + D2 < d) d = depth[dr] + D2; }
      depth[i] = d;
    }
  }
  for (let i = 0; i < N; i++) if (!land[i]) {
    const x = i % W, y = (i / W) | 0;
    const d = Math.min(16, depth[i] + (vnoise(x + 300, y, 5) - 0.5) * 2.5); const t = clamp((d - 1) / 15, 0, 1); const nz = (vnoise(x, y, 6) - 0.5) * 10 + (hash2(x, y) - .5) * 4;
    let r, g, b;
    if (!isOcean[i]) { r = 86; g = 160; b = 206; }
    else { r = lerp(66, 26, t) + nz; g = lerp(148, 66, t) + nz; b = lerp(196, 124, t) + nz; }
    if (depth[i] < 1.5) { r += 22; g += 26; b += 18; }
    px[i] = (255 << 24 | (clamp(b, 0, 255) << 16) | (clamp(g, 0, 255) << 8) | clamp(r, 0, 255)) >>> 0;
  }
  repaintAll();
}
function repaintAll() { for (let i = 0; i < N; i++) if (land[i]) paint(i); mapCtx.putImageData(mapImg, 0, 0); dMinX = W; dMaxX = -1; }

function isBorderCell(i, o) {
  const y = (i / W) | 0; let n;
  n = XL(i); if (!land[n] || owner[n] !== o) return true;
  n = XR(i); if (!land[n] || owner[n] !== o) return true;
  if (y > 0) { n = i - W; if (!land[n] || owner[n] !== o) return true; }
  if (y < H - 1) { n = i + W; if (!land[n] || owner[n] !== o) return true; }
  return false;
}
function paint(i) {
  if (!land[i]) return;
  const o = owner[i]; let r = tR[i], g = tG[i], b = tB[i];
  if (rad[i]) {
    const f = 0.55 + Math.random() * 0.3;
    r = r * 0.3 + 170 * f; g = g * 0.3 + 230 * f; b = b * 0.25 + 30 * f;
  } else if (o > 0) {
    const c = G.countries[o].rgb;
    if (isBorderCell(i, o)) {
      const k = (o === G.player) ? 0.42 : 0.55; r = c[0] * k; g = c[1] * k; b = c[2] * k;
    } else { r = c[0] * 0.8 + r * 0.2; g = c[1] * 0.8 + g * 0.2; b = c[2] * 0.8 + b * 0.2; }
  } else if (realB[i]) { r *= 0.78; g *= 0.78; b *= 0.78; }
  const ft = flashT[i];
  if (ft > nowMs) { const k = (ft - nowMs) / FLASH_MS * 0.75; r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  px[i] = (255 << 24 | ((b | 0) << 16) | ((g | 0) << 8) | (r | 0)) >>> 0;
  const x = i % W, y = (i / W) | 0;
  if (x < dMinX) dMinX = x; if (x > dMaxX) dMaxX = x; if (y < dMinY) dMinY = y; if (y > dMaxY) dMaxY = y;
}
function markDirty(i) { if (i >= 0 && !dirtyMark[i]) { dirtyMark[i] = 1; dirtyList[dirtyN++] = i; } }
function markDirtyNb(i) {
  markDirty(i); markDirty(XL(i)); markDirty(XR(i)); const y = (i / W) | 0;
  if (y > 0) markDirty(i - W); if (y < H - 1) markDirty(i + W);
}
function flashCell(i) { flashT[i] = performance.now() + FLASH_MS; flashList.push(i); }
function flushMap() {
  // Blitz-Animation beim Einnehmen
  if (flashList.length) {
    const keep = [];
    for (const i of flashList) { markDirty(i); if (flashT[i] > nowMs) keep.push(i); }
    flashList = keep;
  }
  for (let k = 0; k < dirtyN; k++) { const i = dirtyList[k]; dirtyMark[i] = 0; paint(i); }
  dirtyN = 0;
  if (dMaxX >= 0) {
    mapCtx.putImageData(mapImg, 0, 0, dMinX, dMinY, dMaxX - dMinX + 1, dMaxY - dMinY + 1);
    dMinX = W; dMaxX = -1; dMinY = H; dMaxY = -1;
  }
}

// Wasser-Pfad (BFS, 8 Richtungen) von Land-Zelle a zu Land-Zelle b
function waterPath(a, b) {
  visitStamp++; const prev = waterPath.prev || (waterPath.prev = new Int32Array(N));
  let qh = 0, qt = 0;
  const goal = new Set();
  const nb8 = (c) => {
    const x = c % W, y = (c / W) | 0, out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const ny = y + dy; if (ny < 0 || ny >= H) continue;
      out.push(ny * W + ((x + dx + W) % W));
    }
    return out;
  };
  for (const n of nb8(b)) if (isOcean[n]) goal.add(n);
  if (!goal.size) return null;
  for (const n of nb8(a)) if (isOcean[n] && visit[n] !== visitStamp) { visit[n] = visitStamp; prev[n] = -1; Q[qt++] = n; }
  let found = -1;
  while (qh < qt) {
    const c = Q[qh++];
    if (goal.has(c)) { found = c; break; }
    const x = c % W, y = (c / W) | 0;
    for (let dy = -1; dy <= 1; dy++) {
      const ny = y + dy; if (ny < 0 || ny >= H) continue;
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const n = ny * W + ((x + dx + W) % W);
        if (!isOcean[n] || visit[n] === visitStamp) continue;
        if (dx && dy && (!isOcean[y * W + ((x + dx + W) % W)] || !isOcean[ny * W + x])) continue;
        visit[n] = visitStamp; prev[n] = c; Q[qt++] = n;
      }
    }
  }
  if (found < 0) return null;
  const path = []; for (let c = found; c >= 0; c = prev[c]) path.push(c);
  path.reverse(); return path;
}
