// ================= Kamera & Rendering =================
const canvas = $('#game'), ctx = canvas.getContext('2d');
const cam = { x: W / 2, y: H / 2 - 20, z: 2, minZ: 1, maxZ: 26, vx: 0 };
let cw = innerWidth, ch = innerHeight, dpr = 1, shake = 0;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1); cw = innerWidth; ch = innerHeight;
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  cam.minZ = Math.max(cw / W, ch / H * 0.75); clampCam();
  const bt = $('#bottom'); if (bt) document.documentElement.style.setProperty('--bottomH', bt.offsetHeight + 'px');
  const tb = $('#topbar'); if (tb) document.documentElement.style.setProperty('--topH', (tb.offsetHeight + 14) + 'px');
}
function clampCam() {
  cam.z = clamp(cam.z, cam.minZ, cam.maxZ); cam.x = ((cam.x % W) + W) % W;
  const halfH = ch / 2 / cam.z; if (H * cam.z <= ch) cam.y = H / 2; else cam.y = clamp(cam.y, halfH, H - halfH);
}
function s2w(sx, sy) { return [cam.x + (sx - cw / 2) / cam.z, cam.y + (sy - ch / 2) / cam.z]; }
function cellAt(sx, sy) {
  const [wx, wy] = s2w(sx, sy); const y = Math.floor(wy); if (y < 0 || y >= H) return -1;
  return y * W + ((Math.floor(wx) % W) + W) % W;
}
function w2s(wx, wy) { return [cw / 2 + wrapDX(wx - cam.x) * cam.z, ch / 2 + (wy - cam.y) * cam.z]; }
function onScreen(wx, wy, m = 0) { const [sx, sy] = w2s(wx, wy); const mm = m * cam.z; return sx > -mm && sx < cw + mm && sy > -mm && sy < ch + mm; }
function onScreenCountry(C) { return C && onScreen(C.lx, C.ly, 40); }
function zoomAt(sx, sy, f) {
  const [wx, wy] = s2w(sx, sy); cam.z = clamp(cam.z * f, cam.minZ, cam.maxZ);
  cam.x = wx - (sx - cw / 2) / cam.z; cam.y = wy - (sy - ch / 2) / cam.z; clampCam();
}
function centerOn(x, y, z) { cam.x = x; cam.y = y; if (z) cam.z = z; clampCam(); }

// ---------- Effekte ----------
const FX = {
  list: [],
  add(o) { o.t0 = nowMs; this.list.push(o); return o; },
  explosion(x, y, R, type) {
    const vis = onScreen(x, y, R * 3);
    if (type === 'rakete' || type === 'bbrecher') {
      this.add({ type: 'boom', x, y, r: R + (type === 'bbrecher' ? 1.5 : 0), dur: 1000, parts: mkParts(14) });
      if (vis) { shake = Math.max(shake, type === 'bbrecher' ? 9 : 5); SFX.play('boom'); }
    } else if (type === 'streu') {
      if (vis) { shake = Math.max(shake, 7); SFX.play('boom'); }
    } else if (type === 'emp') {
      this.add({ type: 'emp', x, y, r: R, dur: 1600 });
      if (vis) { shake = Math.max(shake, 4); SFX.play('emp'); flashScreen(0.25); }
    } else if (type === 'neutron') {
      this.add({ type: 'neutron', x, y, r: R, dur: 2600 });
      SFX.play('nuke'); if (vis) { shake = Math.max(shake, 10); flashScreen(0.55); }
    } else if (type === 'orbital') {
      this.add({ type: 'beam', x, y, r: R, dur: 1400 });
      this.add({ type: 'boom', x, y, r: R, dur: 1300, parts: mkParts(20) });
      SFX.play('boom'); if (vis) { shake = Math.max(shake, 12); flashScreen(0.4); }
    } else {
      const big = type === 'hbomb' || type === 'anti';
      this.add({ type: 'nuke', x, y, r: R, dur: big ? 5200 : 4200, parts: mkParts(big ? 60 : 40), anti: type === 'anti' });
      SFX.play('nuke');
      if (vis) { shake = Math.max(shake, big ? 26 : 16); flashScreen(big ? 0.95 : 0.75); }
      else shake = Math.max(shake, 3);
    }
  }
};
function mkParts(n) { const a = []; for (let i = 0; i < n; i++) a.push({ a: rand() * Math.PI * 2, v: rf(0.3, 1.3), s: rf(0.5, 1.4), up: rf(0.2, 1) }); return a; }
let flashV = 0;
function flashScreen(v) { flashV = Math.max(flashV, v); }

// Pixel-Kreis (Scanlines)
function pixCircle(cx, cy, r, col, blk) {
  if (r <= 0) return; blk = Math.max(1, Math.round(blk)); ctx.fillStyle = col;
  for (let yy = -r; yy <= r; yy += blk) {
    const w = Math.sqrt(Math.max(0, r * r - yy * yy)); const ww = Math.round(w / blk) * blk;
    if (ww <= 0) continue; ctx.fillRect(Math.round((cx - ww) / blk) * blk, Math.round((cy + yy) / blk) * blk, ww * 2, blk);
  }
}
function pixRing(cx, cy, r, col, blk) {
  ctx.fillStyle = col; const n = Math.max(12, Math.round(r * 0.8));
  for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; ctx.fillRect(Math.round(cx + Math.cos(a) * r - blk / 2), Math.round(cy + Math.sin(a) * r - blk / 2), blk, blk); }
}
const easeOutBounce = t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; };

function drawFX() {
  const z = cam.z; const keep = [];
  for (const f of FX.list) {
    const age = nowMs - f.t0, p = age / f.dur; if (p >= 1) continue; keep.push(f);
    const [sx, sy] = w2s(f.x + 0.5, f.y + 0.5);
    if (sx < -400 || sx > cw + 400 || sy < -400 || sy > ch + 400) continue;
    const blk = Math.max(2, Math.round(z * 0.7));
    switch (f.type) {
      case 'flag': {
        const C = G.countries[f.c]; if (!C) break;
        const q = Math.min(1, age / 600), drop = (1 - easeOutBounce(q)) * 90;
        const a = p > 0.8 ? (1 - p) / 0.2 : 1; ctx.globalAlpha = a;
        const s = Math.max(1.6, z * 0.9), fw = 24 * s * 0.55, fh = 16 * s * 0.55, ph = fh * 2.3;
        ctx.fillStyle = '#111'; ctx.fillRect(sx - 1, sy - ph - drop, Math.max(2, s * 0.6), ph);
        ctx.fillStyle = '#000'; ctx.fillRect(sx - 1, sy - ph - drop - 1, fw + 3, fh + 3);
        ctx.imageSmoothingEnabled = false; ctx.drawImage(C.flagCanvas, sx + 1, sy - ph - drop + 1, fw, fh);
        if (q >= 1 && age < 900) pixRing(sx, sy, (age - 600) / 300 * 30, '#ffffffaa', 3);
        ctx.globalAlpha = 1; break;
      }
      case 'smallboom': {
        const r = (0.6 + p * 1.6) * z; ctx.globalAlpha = 1 - p;
        pixCircle(sx, sy, r * 1.2, '#5a5a5a', Math.max(1, blk / 2)); pixCircle(sx, sy - p * z, r, p < 0.4 ? '#ffb02e' : '#8a8a8a', Math.max(1, blk / 2));
        ctx.globalAlpha = 1; break;
      }
      case 'boom': {
        const R = f.r * z; ctx.globalAlpha = Math.min(1, (1 - p) * 1.6);
        if (p < 0.5) pixRing(sx, sy, R * (0.4 + p * 2.4), '#ffffffcc', blk);
        pixCircle(sx, sy, R * (0.5 + p * 0.6), p < 0.3 ? '#ff6a00' : '#666', blk);
        pixCircle(sx, sy, R * (0.35 + p * 0.3) * (1 - p), p < 0.25 ? '#ffe066' : '#999', blk);
        pixCircle(sx, sy, R * 0.2 * (1 - p * 2), '#fff', blk);
        ctx.fillStyle = '#ffb02e';
        for (const q of f.parts) { const d = q.v * p * R * 1.6; ctx.fillRect(sx + Math.cos(q.a) * d, sy + Math.sin(q.a) * d - p * p * R * 0.6, blk, blk); }
        ctx.globalAlpha = 1; break;
      }
      case 'nuke': drawNuke(f, sx, sy, p, age, blk); if (f.anti) { ctx.globalAlpha = 0.45 * (1 - p); pixCircle(sx, sy, f.r * z * (0.6 + p * 0.8), '#b04dff', blk); pixRing(sx, sy, f.r * z * (0.4 + p * 3), '#e0b0ff', blk); ctx.globalAlpha = 1; } break;
      case 'emp': {
        const R = f.r * z; ctx.globalAlpha = 1 - p;
        pixRing(sx, sy, R * p * 1.1, '#7fe8ff', blk); pixRing(sx, sy, R * p * 0.8, '#ffffff', Math.max(1, blk / 2));
        ctx.globalAlpha = 0.18 * (1 - p); pixCircle(sx, sy, R * p, '#3ad0d8', blk);
        ctx.globalAlpha = 1 - p; ctx.fillStyle = '#e6fbff';
        for (let k = 0; k < 10; k++) { const a = k * 0.63 + age * 0.004, d = R * (0.2 + ((k * 37) % 10) / 12) * p; ctx.fillRect(sx + Math.cos(a) * d, sy + Math.sin(a) * d, blk, blk * 2); }
        ctx.globalAlpha = 1; break;
      }
      case 'neutron': {
        const R = f.r * z; ctx.globalAlpha = Math.max(0, 0.5 * (1 - p)); pixCircle(sx, sy, R * Math.min(1, p * 3), '#c6ff00', blk);
        ctx.globalAlpha = 1 - p; pixRing(sx, sy, R * (0.3 + p * 2.5), '#eaffb0', blk); pixCircle(sx, sy, R * 0.25 * (1 - p), '#ffffff', blk);
        ctx.globalAlpha = 1; break;
      }
      case 'beam': {
        const R = f.r * z, w = R * (p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8) * 0.9;
        ctx.globalAlpha = 0.85; ctx.fillStyle = '#ff2d6f'; ctx.fillRect(Math.round(sx - w / 2), 0, Math.max(2, Math.round(w)), sy);
        ctx.fillStyle = '#ffd0e0'; ctx.fillRect(Math.round(sx - w / 5), 0, Math.max(1, Math.round(w / 2.5)), sy);
        ctx.globalAlpha = 1; break;
      }
      case 'para': {
        if (z < 2) break; const fall = (1 - p) * 30; ctx.globalAlpha = p > 0.8 ? (1 - p) / 0.2 : 1;
        for (let k = -1; k <= 1; k++) { const px_ = sx + k * z * 2.2, py_ = sy - fall - Math.abs(k) * 4;
          ctx.fillStyle = '#fff'; ctx.fillRect(px_ - 5, py_ - 10, 10, 4); ctx.fillStyle = '#000'; ctx.fillRect(px_ - 1, py_ - 6, 2, 6); }
        ctx.globalAlpha = 1; break;
      }
      case 'intercept': {
        const hy = sy - f.h * z * 0.5; ctx.globalAlpha = 1 - p;
        pixRing(sx, hy, (0.5 + p * 4) * z, '#ffffff', Math.max(2, blk / 2));
        pixCircle(sx, hy, (1.4 - p) * z * 1.2, p < 0.3 ? '#fff6b0' : '#999', Math.max(1, blk / 2));
        ctx.globalAlpha = 1; break;
      }
      case 'text': {
        if (z < 2.5) break;
        ctx.globalAlpha = 1 - p; ctx.font = `${Math.round(clamp(z * 2.6, 10, 18))}px "Press Start 2P", monospace`; ctx.textAlign = 'center';
        ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(f.txt, sx, sy - 10 - p * 24); ctx.fillStyle = f.col || '#fff'; ctx.fillText(f.txt, sx, sy - 10 - p * 24);
        ctx.globalAlpha = 1; break;
      }
      case 'target': {
        ctx.globalAlpha = 1 - p; pixRing(sx, sy, (1 - p) * 6 * z + 6, '#ffffff', 2); ctx.globalAlpha = 1; break;
      }
    }
  }
  FX.list = keep;
}
function drawNuke(f, sx, sy, p, age, blk) {
  const z = cam.z, R = f.r * z;
  // Bodenglut
  ctx.globalAlpha = Math.max(0, 0.55 * (1 - p)); pixCircle(sx, sy, R * 1.05, '#ff5a00', blk); ctx.globalAlpha = 1;
  // Druckwelle
  if (p < 0.55) { ctx.globalAlpha = 1 - p / 0.55; pixRing(sx, sy, R * (0.3 + p * 4), '#ffffff', blk); pixRing(sx, sy, R * (0.2 + p * 3.2), '#ffd27a', blk); ctx.globalAlpha = 1; }
  // Feuerball -> Pilz
  const rise = Math.min(1, p / 0.4), stemH = R * 1.5 * rise, capY = sy - stemH;
  const smoke = p > 0.35; const fade = p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1;
  ctx.globalAlpha = fade;
  // Stamm
  if (p > 0.05) {
    const sw = R * 0.28;
    ctx.fillStyle = smoke ? '#7d6a60' : '#ff8c1a';
    for (let y = 0; y < stemH; y += blk) { const w = sw * (0.7 + 0.3 * Math.sin(y * 0.3 + age * 0.01)); ctx.fillRect(Math.round(sx - w / 2), Math.round(sy - y), Math.round(w), blk); }
    ctx.fillStyle = smoke ? '#a08070' : '#ffd23f';
    for (let y = 0; y < stemH; y += blk * 2) { const w = sw * 0.4; ctx.fillRect(Math.round(sx - w / 2), Math.round(sy - y), Math.round(w), blk); }
  }
  // Hut
  const cr = R * (0.45 + 0.4 * rise);
  pixCircle(sx, capY, cr * 1.08, smoke ? '#5e5048' : '#c0390b', blk);
  pixCircle(sx, capY - cr * 0.1, cr, smoke ? '#8a776c' : '#ff6a00', blk);
  pixCircle(sx, capY - cr * 0.2, cr * 0.7, smoke ? '#ab968a' : '#ffb020', blk);
  if (p < 0.45) pixCircle(sx, capY - cr * 0.25, cr * 0.4 * (1 - p / 0.45), '#fff7c0', blk);
  // Ring am Hut
  if (p > 0.15) { ctx.fillStyle = smoke ? '#6d5e55' : '#e0521a'; ctx.fillRect(Math.round(sx - cr * 1.25), Math.round(capY + cr * 0.45), Math.round(cr * 2.5), blk * 2); }
  // Trümmer
  ctx.fillStyle = smoke ? '#555' : '#ffb02e';
  for (const q of f.parts) { const d = q.v * Math.min(1, p * 2) * R * 1.8; ctx.fillRect(sx + Math.cos(q.a) * d, sy + Math.sin(q.a) * d * 0.6 - q.up * p * R, blk, blk); }
  ctx.globalAlpha = 1;
}

// ---------- Hauptzeichnen ----------
let hoverCell = -1, mouseX = -1, mouseY = -1;
const sparkles = [];
function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#123566'; ctx.fillRect(0, 0, cw, ch);
  const z = cam.z;
  let shx = 0, shy = 0;
  if (shake > 0.3) { shx = (rand() - .5) * shake; shy = (rand() - .5) * shake; shake *= 0.9; } else shake = 0;
  ctx.save(); ctx.translate(shx, shy);
  ctx.imageSmoothingEnabled = false;
  const ox = cw / 2 - cam.x * z, oy = ch / 2 - cam.y * z, span = W * z;
  for (let k = Math.floor(-ox / span) - 1; ox + k * span < cw; k++) {
    const dx = ox + k * span; if (dx + span < 0) continue;
    ctx.drawImage(mapCanvas, dx, oy, span, H * z);
  }
  drawSparkles();
  if (G.state === 'play' || G.state === 'over' || G.state === 'spawn') {
    drawRails(); drawBuildings(); drawTrains(); drawBoats(); drawLabels(); drawMissiles();
  }
  drawFX();
  drawCursor();
  ctx.restore();
  if (flashV > 0.01) { $('#flashOverlay').style.opacity = flashV; flashV *= 0.92; } else if (flashV) { flashV = 0; $('#flashOverlay').style.opacity = 0; }
}
function drawSparkles() {
  if (cam.z < 2) return;
  for (let k = 0; k < 3; k++) {
    const i = cellAt(rand() * cw, rand() * ch); if (i >= 0 && isOcean[i] && coastDist[i] > 1) sparkles.push({ i, t: nowMs });
  }
  ctx.fillStyle = '#ffffff';
  for (let k = sparkles.length - 1; k >= 0; k--) {
    const s = sparkles[k], a = (nowMs - s.t) / 900; if (a >= 1) { sparkles.splice(k, 1); continue; }
    ctx.globalAlpha = Math.sin(a * Math.PI) * 0.5; const [sx, sy] = w2s(s.i % W + 0.3, ((s.i / W) | 0) + 0.5);
    ctx.fillRect(sx, sy, Math.max(1, cam.z * 0.6), Math.max(1, cam.z * 0.25));
  }
  ctx.globalAlpha = 1;
}
function drawRails() {
  const z = cam.z; if (z < 3.2) return;
  ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = Math.max(1.5, z * 0.35);
  for (const r of G.rails) {
    const [ax, ay] = w2s(r.a.x + 0.5, r.a.y + 0.5); const bx = ax + wrapDX(r.b.x - r.a.x) * z, by = ay + (r.b.y - r.a.y) * z;
    if (Math.max(ax, bx) < -20 || Math.min(ax, bx) > cw + 20 || Math.max(ay, by) < -20 || Math.min(ay, by) > ch + 20) continue;
    ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    if (z > 4) { ctx.save(); ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = z * 0.9; ctx.setLineDash([1.5, z * 0.7]); ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.restore(); }
  }
}
function drawBuildings() {
  const z = cam.z;
  if (z < 2) return;
  const big = z >= 2.6; const s = Math.round(clamp(z * 2.7, 8, 36));
  for (const b of G.buildings.values()) {
    const [sx, sy] = w2s(b.x + 0.5, b.y + 0.5);
    if (sx < -40 || sx > cw + 40 || sy < -40 || sy > ch + 40) continue;
    const C = G.countries[b.owner];
    if (!big) { ctx.fillStyle = '#0008'; ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3); ctx.fillStyle = '#fff'; ctx.fillRect(sx - 0.5, sy - 0.5, 1.5, 1.5); continue; }
    let sc = 1; const age = nowMs - b.born; if (age < 500) sc = 0.3 + 0.7 * easeOutBounce(age / 500);
    const ss = Math.round(s * sc), x0 = Math.round(sx - ss / 2), y0 = Math.round(sy - ss / 2);
    ctx.fillStyle = '#000'; ctx.fillRect(x0 - 2, y0 - 2, ss + 4, ss + 4);
    ctx.fillStyle = C.color; ctx.fillRect(x0 - 1, y0 - 1, ss + 2, ss + 2);
    ctx.fillStyle = '#eef2f8'; ctx.fillRect(x0 + 1, y0 + 1, ss - 2, ss - 2);
    ctx.drawImage(SPR[b.type], x0 + 2, y0 + 2, ss - 4, ss - 4);
    if (b.off > 0) { ctx.globalAlpha = 0.55; ctx.fillStyle = '#0a1830'; ctx.fillRect(x0, y0, ss, ss); ctx.globalAlpha = 1; if (Math.floor(nowMs / 300) % 2) { ctx.fillStyle = '#7fe8ff'; ctx.fillRect(x0 + ss * 0.45, y0 + 2, ss * 0.12, ss - 4); } }
    if (b.cd > 0 && (b.type === 'silo' || b.type === 'abwehr' || b.type === 'laser')) {
      const mx = b.type === 'silo' ? 40 : b.type === 'laser' ? 3 : 6; ctx.fillStyle = '#000'; ctx.fillRect(x0, y0 + ss + 2, ss, 3);
      ctx.fillStyle = '#ffd43b'; ctx.fillRect(x0, y0 + ss + 2, ss * (1 - clamp(b.cd / mx, 0, 1)), 3);
    }
  }
}
function pathPoint(path, pos) {
  const k = Math.min(path.length - 1, Math.floor(pos)), k2 = Math.min(path.length - 1, k + 1), f = pos - k;
  const a = path[k], b = path[k2]; const ax = a % W, ay = (a / W) | 0;
  return [ax + wrapDX((b % W) - ax) * f + 0.5, ay + (((b / W) | 0) - ay) * f + 0.5, wrapDX((b % W) - ax), ((b / W) | 0) - ay];
}
function drawBoats() {
  const z = cam.z; const s = clamp(z * 2.6, 9, 28);
  ctx.font = `${Math.round(clamp(z * 1.6, 7, 13))}px "Press Start 2P", monospace`; ctx.textAlign = 'center';
  for (const b of G.boats) {
    const [wx, wy, dx] = pathPoint(b.path, b.pos);
    const [sx, sy] = w2s(wx, wy); if (sx < -30 || sx > cw + 30 || sy < -30 || sy > ch + 30) continue;
    const C = G.countries[b.owner];
    if (b.kind === 'air') {
      const [, , ddx, ddy] = pathPoint(b.path, b.pos); const ang = Math.atan2(ddy, ddx); const u = s / 4.5;
      ctx.fillStyle = '#0005'; ctx.fillRect(Math.round(sx - 2 * u), Math.round(sy + 3 * u), 4 * u, 1.5 * u);
      ctx.save(); ctx.translate(Math.round(sx), Math.round(sy - 2 * u)); ctx.rotate(ang);
      ctx.fillStyle = '#000'; ctx.fillRect(-4.5 * u, -1 * u, 9 * u, 2 * u); ctx.fillRect(-1.5 * u, -4.5 * u, 3 * u, 9 * u); ctx.fillRect(-4.5 * u, -2.5 * u, 1.5 * u, 5 * u);
      ctx.fillStyle = '#dfe6ee'; ctx.fillRect(-4 * u, -0.5 * u, 8 * u, 1 * u); ctx.fillStyle = C.color; ctx.fillRect(-1 * u, -4 * u, 2 * u, 8 * u); ctx.fillRect(-4 * u, -2 * u, 0.8 * u, 4 * u);
      ctx.restore();
      if (z >= 2) { ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(fmt(b.troops), sx, sy - s * 1.1); ctx.fillStyle = '#fff'; ctx.fillText(fmt(b.troops), sx, sy - s * 1.1); }
      continue;
    }
    // Kielwasser
    ctx.fillStyle = '#ffffff';
    for (let k = 1; k <= 4; k++) {
      if (b.pos - k * 1.2 < 0) break; const [px2, py2] = pathPoint(b.path, b.pos - k * 1.2); const [qx, qy] = w2s(px2, py2);
      ctx.globalAlpha = 0.5 - k * 0.1; ctx.fillRect(qx - 1, qy - 1, Math.max(2, z * 0.4), Math.max(2, z * 0.4));
    }
    ctx.globalAlpha = 1;
    const bob = Math.sin(nowMs / 200 + b.pos) * Math.max(0.5, z * 0.15);
    const flip = dx < 0 ? -1 : 1;
    ctx.save(); ctx.translate(Math.round(sx), Math.round(sy + bob)); ctx.scale(flip, 1);
    const u = s / 8;
    if (b.kind === 'trade') {
      ctx.fillStyle = '#000'; ctx.fillRect(-4 * u, -1 * u, 8 * u, 3 * u);
      ctx.fillStyle = '#8a5a30'; ctx.fillRect(-3.5 * u, -0.5 * u, 7 * u, 2 * u);
      ctx.fillStyle = '#ffd43b'; ctx.fillRect(-2 * u, -2.5 * u, 2 * u, 2 * u); ctx.fillStyle = '#e8413a'; ctx.fillRect(0.3 * u, -2.5 * u, 2 * u, 2 * u);
    } else {
      ctx.fillStyle = '#000'; ctx.fillRect(-4.5 * u, -1 * u, 9 * u, 3.2 * u); ctx.fillRect(-0.5 * u, -6 * u, 1 * u, 5 * u);
      ctx.fillStyle = C.color; ctx.fillRect(-4 * u, -0.5 * u, 8 * u, 2.2 * u);
      ctx.fillStyle = '#fff'; ctx.fillRect(0.5 * u, -5.5 * u, 3 * u, 4 * u);
      ctx.fillStyle = C.color; ctx.fillRect(0.5 * u, -5.5 * u, 3 * u, 1 * u);
    }
    ctx.restore();
    if (b.kind === 'inv' && z >= 2) {
      ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(fmt(b.troops), sx, sy - s * 0.9); ctx.fillStyle = '#fff'; ctx.fillText(fmt(b.troops), sx, sy - s * 0.9);
    }
  }
}
function drawTrains() {
  const z = cam.z; if (z < 3.2) return;
  const u = Math.max(1.5, z * 0.55);
  for (const tr of G.trains) {
    const r = tr.rail; const ax = r.a.x + 0.5, ay = r.a.y + 0.5, dx = wrapDX(r.b.x - r.a.x), dy = r.b.y - r.a.y;
    const [sx, sy] = w2s(ax + dx * tr.t, ay + dy * tr.t); if (sx < -30 || sx > cw + 30 || sy < -30 || sy > ch + 30) continue;
    const ang = Math.atan2(dy, dx) + (tr.dir < 0 ? Math.PI : 0);
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang);
    ctx.fillStyle = '#000'; ctx.fillRect(-7.5 * u, -1.2 * u, 10.5 * u, 2.4 * u);
    ctx.fillStyle = '#b8202a'; ctx.fillRect(0, -u, 2.8 * u, 2 * u);
    ctx.fillStyle = '#d8dde6'; ctx.fillRect(-3.5 * u, -u, 3 * u, 2 * u); ctx.fillRect(-7 * u, -u, 3 * u, 2 * u);
    ctx.fillStyle = '#ffd43b'; ctx.fillRect(2.2 * u, -0.4 * u, 0.6 * u, 0.8 * u);
    ctx.restore();
    if (z > 4 && Math.floor(nowMs / 150) % 4 === 0) { ctx.fillStyle = '#ffffff88'; ctx.fillRect(sx - u, sy - 3 * u, u * 1.5, u * 1.5); }
  }
}
// Label-Positionen (im tiefsten Inneren des Landes)
let labelIdx = 0;
function interiorDist(i, o) {
  const x = i % W, y = (i / W) | 0; let m = 110;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
  for (const [dx, dy] of dirs) {
    let d = 1; const step = (dx && dy) ? 1.41 : 1;
    for (; d < m; d++) { const yy = y + dy * d; if (yy < 0 || yy >= H) break; const j = yy * W + ((x + dx * d) % W + W) % W; if (owner[j] !== o) break; }
    m = Math.min(m, d * step);
  }
  return m;
}
function computeLabel(C) {
  const L = C.list; if (!L.length) return;
  let sx = 0, sy = 0; const n = Math.min(L.length, 300), ref = C.tx !== undefined ? C.tx : C.lx;
  for (let k = 0; k < n; k++) { const i = L[(rand() * L.length) | 0]; sx += wrapDX(i % W - ref); sy += (i / W) | 0; }
  const cx = ref + sx / n, cy = sy / n;
  let best = -1, bs = -1e9, bd = 1;
  const cand = [];
  if (C.tx !== undefined) { const pi = Math.round(C.ty) * W + ((Math.round(C.tx) % W) + W) % W; if (owner[pi] === C.id) cand.push(pi); }
  for (let k = 0; k < 50; k++) cand.push(L[(rand() * L.length) | 0]);
  for (const i of cand) {
    const d = interiorDist(i, C.id); const dx = wrapDX(i % W - cx), dy = ((i / W) | 0) - cy;
    const s = d * 1.5 - Math.sqrt(dx * dx + dy * dy) * 0.08 + (i === cand[0] && C.tx !== undefined ? 1 : 0);
    if (s > bs) { bs = s; best = i; bd = d; }
  }
  C.tx = best % W + 0.5; C.ty = ((best / W) | 0) + 0.5; C.lsizeT = bd;
}
function updateLabels() {
  const cs = G.countries; if (cs.length < 2) return;
  for (let k = 0; k < 6; k++) {
    labelIdx = labelIdx % (cs.length - 1) + 1; const C = cs[labelIdx];
    if (C && C.alive && C.spawned) computeLabel(C);
  }
  for (const C of cs) {
    if (!C || !C.alive || C.tx === undefined) continue;
    const dx = wrapDX(C.tx - C.lx); if (Math.abs(dx) > 40 || Math.abs(C.ty - C.ly) > 40) { C.lx = C.tx; C.ly = C.ty; }
    else { C.lx = ((C.lx + dx * 0.15) % W + W) % W; C.ly += (C.ty - C.ly) * 0.15; }
    C.lsize += ((C.lsizeT || 3) - C.lsize) * 0.1;
  }
}
function drawLabels() {
  const z = cam.z; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.imageSmoothingEnabled = false;
  for (const C of G.countries) {
    if (!C || !C.alive || !C.spawned) continue;
    const [sx, sy] = w2s(C.lx, C.ly); if (sx < -200 || sx > cw + 200 || sy < -100 || sy > ch + 100) continue;
    const room = C.lsize * z * 2.2;
    let fs = Math.min(clamp(Math.sqrt(C.cells) * 0.32 * z, 0, 34), room / Math.max(4, C.name.length) * 1.3, C.lsize * z * 0.9);
    if (C.isPlayer) fs = Math.max(fs, 7);
    if (fs < 5.5) continue;
    fs = Math.round(fs);
    const fh = Math.round(fs * 1.3), fw = Math.round(fh * 1.5);
    let y = sy - fs * 0.6;
    // Flagge
    ctx.fillStyle = '#000'; ctx.fillRect(Math.round(sx - fw / 2) - 1, Math.round(y - fh - fs * 0.4) - 1, fw + 2, fh + 2);
    ctx.drawImage(C.flagCanvas, Math.round(sx - fw / 2), Math.round(y - fh - fs * 0.4), fw, fh);
    // Krone für das größte Land
    if (C.id === G.largest) {
      const cs2 = Math.round(fh * 1.1), bob = Math.sin(nowMs / 300) * fs * 0.15;
      ctx.drawImage(SPR.crown, Math.round(sx - cs2 / 2), Math.round(y - fh - fs * 0.45 - cs2 + bob), cs2, cs2);
    }
    if (G.player && C.id !== G.player && P().allies.has(C.id)) { const a = Math.round(fh * 0.9); ctx.drawImage(SPR.ally, Math.round(sx + fw / 2 + 2), Math.round(y - fh - fs * 0.4), a, a); }
    ctx.font = `${fs}px "Press Start 2P", monospace`; ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2, fs / 3.5); ctx.strokeStyle = '#000'; ctx.strokeText(C.name, sx, y);
    ctx.fillStyle = C.isPlayer ? '#ffe66d' : '#ffffff'; ctx.fillText(C.name, sx, y);
    const ts = Math.max(5, Math.round(fs * 0.85));
    ctx.font = `${ts}px "Press Start 2P", monospace`;
    const tt = fmt(C.troops); ctx.lineWidth = Math.max(2, ts / 3.5); ctx.strokeText(tt, sx, y + fs * 1.25); ctx.fillStyle = '#dfe8ff'; ctx.fillText(tt, sx, y + fs * 1.25);
  }
  ctx.textBaseline = 'alphabetic';
}
function drawMissiles() {
  const z = cam.z;
  for (const M of G.missiles) {
    const W_ = WEAPONS[M.type];
    if (M.orbital) { // Zielpunkt des Satelliten
      const [tx, ty] = w2s(M.tx + 0.5, M.ty + 0.5); ctx.globalAlpha = 0.5 + 0.5 * Math.sin(nowMs / 60);
      pixRing(tx, ty, W_.r * z * (1.6 - M.t), '#ff2d6f', Math.max(2, z * 0.5)); ctx.fillStyle = '#ff2d6f'; ctx.fillRect(tx - 1, 0, 2, ty); ctx.globalAlpha = 1; continue;
    }
    // Zielmarkierung
    if (M.owner === G.player || owner[M.target] === G.player) {
      const [tx, ty] = w2s(M.tx + 0.5, M.ty + 0.5);
      if (Math.floor(nowMs / 250) % 2) pixRing(tx, ty, (M.type === 'rakete' ? 4 : W_.r) * z, M.owner === G.player ? '#ffd43b' : '#ff3030', Math.max(2, z * 0.5));
    }
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const t = M.t - k * 0.012; if (t < 0) break;
      const x = lerp(M.sx, M.tx, t), y = lerp(M.sy, M.ty, t), h = Math.sin(Math.PI * t) * Math.min(90, 12 + Math.hypot(M.tx - M.sx, M.ty - M.sy) * 0.35);
      const [sx, sy] = w2s(x + 0.5, y + 0.5); pts.push([sx, sy - h * z * 0.5]);
    }
    if (!pts.length) continue;
    const blk = Math.max(2, Math.round(z * 0.5));
    // Schatten
    const [gx, gy] = w2s(lerp(M.sx, M.tx, M.t) + 0.5, lerp(M.sy, M.ty, M.t) + 0.5);
    ctx.fillStyle = '#0006'; ctx.fillRect(gx - blk, gy - blk / 2, blk * 2, blk);
    // Rauchspur
    for (let k = pts.length - 1; k >= 1; k--) { ctx.globalAlpha = 0.6 * (1 - k / pts.length); ctx.fillStyle = k < 3 ? '#ffb02e' : '#ddd'; ctx.fillRect(pts[k][0] - blk / 2, pts[k][1] - blk / 2, blk, blk); }
    ctx.globalAlpha = 1;
    const [mx, my] = pts[0]; const nx = pts[1] ? pts[0][0] - pts[1][0] : 1, ny = pts[1] ? pts[0][1] - pts[1][1] : 0;
    const ang = Math.atan2(ny, nx); const big = W_.nuke ? (M.type === 'rakete' ? 1 : M.type === 'atom' ? 1.7 : 2.2) : M.type === 'neutron' ? 1.7 : M.type === 'rakete' ? 1.1 : 1.35;
    const u = Math.max(2, z * 0.45) * big;
    ctx.save(); ctx.translate(mx, my); ctx.rotate(ang);
    ctx.fillStyle = '#000'; ctx.fillRect(-3.5 * u, -1.1 * u, 6 * u, 2.2 * u);
    const bodyC = { anti: '#b04dff', neutron: '#c6ff00', emp: '#3ad0d8', streu: '#f5901e', bbrecher: '#5b6270' }[M.type];
    ctx.fillStyle = W_.nuke ? (Math.floor(nowMs / 120) % 2 ? (bodyC || '#ffd43b') : '#222') : (bodyC || '#e6e9ee'); ctx.fillRect(-3 * u, -0.7 * u, 5 * u, 1.4 * u);
    ctx.fillStyle = '#e8413a'; ctx.fillRect(1.5 * u, -0.7 * u, 1 * u, 1.4 * u);
    ctx.fillStyle = Math.floor(nowMs / 60) % 2 ? '#ffd43b' : '#ff6a00'; ctx.fillRect(-4.5 * u, -0.5 * u, 1.2 * u, u);
    ctx.restore();
    // Abfangrakete
    if (M.icpt >= 0 && M.sam && M.t > M.icpt - 0.22) {
      const q = clamp((M.t - (M.icpt - 0.22)) / 0.22, 0, 1);
      const [ssx, ssy] = w2s(M.sam.x + 0.5, M.sam.y + 0.5);
      const ix = lerp(M.sx, M.tx, M.icpt), iy = lerp(M.sy, M.ty, M.icpt);
      const ih = Math.sin(Math.PI * M.icpt) * Math.min(90, 12 + Math.hypot(M.tx - M.sx, M.ty - M.sy) * 0.35);
      const [isx, isy0] = w2s(ix + 0.5, iy + 0.5); const isy = isy0 - ih * z * 0.5;
      ctx.fillStyle = M.sam.laser ? '#ff3b6b' : '#bfe6ff';
      if (M.sam.laser) { if (q > 0.75) ctx.strokeStyle = '#ff3b6b'; ctx.lineWidth = Math.max(2, z * 0.4); ctx.beginPath(); ctx.moveTo(ssx, ssy); ctx.lineTo(isx, isy); ctx.stroke(); }
      else for (let k = 0; k < 6; k++) { const qq = q - k * 0.05; if (qq < 0) break; ctx.globalAlpha = 1 - k / 6; ctx.fillRect(lerp(ssx, isx, qq) - blk / 2, lerp(ssy, isy, qq) - blk / 2, blk, blk); }
      ctx.globalAlpha = 1;
    }
  }
}
function drawCursor() {
  if (hoverCell < 0) return;
  const z = cam.z; const x = hoverCell % W, y = (hoverCell / W) | 0;
  const [sx, sy] = w2s(x, y);
  if (G.state === 'spawn') {
    const ok = validSpawn(hoverCell);
    ctx.globalAlpha = 0.6 + Math.sin(nowMs / 150) * 0.2; pixCircle(sx + z / 2, sy + z / 2, 5.5 * z, ok ? (UI.setup.color || '#ffd43b') : '#ff3030', Math.max(2, z));
    ctx.globalAlpha = 1; return;
  }
  if (G.state !== 'play') return;
  const mode = UI.mode;
  if (mode && mode.kind === 'build') {
    const err = canPlace(P(), mode.type, hoverCell); const s = Math.round(clamp(z * 2.7, 10, 36));
    ctx.globalAlpha = 0.75; ctx.drawImage(SPR[mode.type], sx + z / 2 - s / 2, sy + z / 2 - s / 2, s, s); ctx.globalAlpha = 1;
    ctx.strokeStyle = err ? '#ff3030' : '#3fff6a'; ctx.lineWidth = 2; ctx.strokeRect(sx + z / 2 - s / 2 - 2, sy + z / 2 - s / 2 - 2, s + 4, s + 4);
  } else if (mode && mode.kind === 'weapon') {
    const R = mode.type === 'rakete' ? P().mods.rocketR : WEAPONS[mode.type].r;
    ctx.globalAlpha = 0.25; pixCircle(sx + z / 2, sy + z / 2, R * z, '#ff3030', Math.max(2, z)); ctx.globalAlpha = 1;
    pixRing(sx + z / 2, sy + z / 2, R * z, '#ff3030', Math.max(2, z * 0.5));
    ctx.fillStyle = '#fff'; ctx.fillRect(sx + z / 2 - 8, sy + z / 2 - 1, 16, 2); ctx.fillRect(sx + z / 2 - 1, sy + z / 2 - 8, 2, 16);
  } else if (mode && mode.kind === 'ability') {
    const col = mode.type === 'luft' ? '#7fe8ff' : '#c58bff';
    pixRing(sx + z / 2, sy + z / 2, (mode.type === 'propaganda' ? 8 : 4) * z, col, Math.max(2, z * 0.5));
    ctx.fillStyle = col; ctx.fillRect(sx + z / 2 - 8, sy + z / 2 - 1, 16, 2); ctx.fillRect(sx + z / 2 - 1, sy + z / 2 - 8, 2, 16);
    if (mode.type === 'luft') for (const b of P().blds) if (b.type === 'flughafen') { const [ax, ay] = w2s(b.x + 0.5, b.y + 0.5); ctx.globalAlpha = 0.5; pixRing(ax, ay, AIR_RANGE * z, '#7fe8ff', Math.max(2, z * 0.4)); ctx.globalAlpha = 1; }
  } else if (z >= 3) {
    ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 1; ctx.strokeRect(sx + .5, sy + .5, z - 1, z - 1);
  }
}
