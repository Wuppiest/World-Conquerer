// ================= Flaggen (24x16 Pixel) =================
const FW = 24, FH = 16;
const FLAG_PAL = ['#ffffff', '#c9ced6', '#7b828f', '#16181d', '#e3262f', '#8f1720', '#f57c1f', '#ffd21f', '#d9a514', '#8fd14f', '#2a9d3c', '#155c2a',
  '#35c6d4', '#7cc3ff', '#1f6fe0', '#102f7a', '#7d3fc4', '#d63cb8', '#ff9cc4', '#7a4a26', '#d8b07a', '#f3e6c4', '#0a8f8a', '#3f2a6e'];
const FLAG_SYMBOLS = {
  none: null,
  star: ['...#...', '..###..', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'],
  sun: ['..###..', '.#####.', '#######', '#######', '#######', '.#####.', '..###..'],
  moon: ['..###..', '.##....', '##.....', '##.....', '##.....', '.##....', '..###..'],
  crown: ['#..#..#', '#..#..#', '##.#.##', '#######', '#######', '.......', '#######'],
  skull: ['.#####.', '#######', '#..#..#', '#######', '.##.##.', '.#####.', '.#.#.#.'],
  cross: ['..###..', '..###..', '#######', '#######', '#######', '..###..', '..###..'],
  anchor: ['...#...', '..#.#..', '...#...', '.#####.', '...#...', '#..#..#', '.#####.'],
  sword: ['......#', '.....#.', '....#..', '#..#...', '.##....', '.##....', '#..#...'],
  tree: ['...#...', '..###..', '.#####.', '..###..', '.#####.', '#######', '...#...'],
  bolt: ['....##.', '...##..', '..##...', '.######', '...##..', '..##...', '.##....'],
  heart: ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...'],
  diamond: ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'],
};
const FLAG_LAYOUTS = ['solid', 'h2', 'h3', 'v3', 'v2', 'nordic', 'diag', 'canton', 'border', 'saltire', 'triangle', 'center'];

function makeSimpleFlag(o) {
  const f = new Uint8Array(FW * FH);
  const { layout, c1, c2, c3, sym, sc, spos } = o;
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
    let c = c1;
    switch (layout) {
      case 'h2': c = y < 8 ? c1 : c2; break;
      case 'h3': c = y < 5 ? c1 : y < 11 ? c2 : c3; break;
      case 'v3': c = x < 8 ? c1 : x < 16 ? c2 : c3; break;
      case 'v2': c = x < 12 ? c1 : c2; break;
      case 'nordic': c = (x >= 6 && x <= 9) || (y >= 6 && y <= 9) ? c2 : c1; if ((x === 7 || x === 8) || (y === 7 || y === 8)) c = c3; break;
      case 'diag': c = x * FH / FW + y < FH ? c1 : c2; break;
      case 'canton': c = (x < 10 && y < 8) ? c2 : (y % 4 < 2 ? c1 : c3); break;
      case 'border': c = (x < 2 || x > 21 || y < 2 || y > 13) ? c2 : c1; break;
      case 'saltire': { const a = Math.abs(x * FH / FW - y), b = Math.abs(x * FH / FW - (FH - 1 - y)); c = (a < 1.6 || b < 1.6) ? c2 : c1; break; }
      case 'triangle': c = x < 12 - Math.abs(y - 7.5) * 1.5 ? c2 : (y < 8 ? c1 : c3); break;
      case 'center': c = (y >= 4 && y < 12) ? c2 : c1; break;
    }
    f[y * FW + x] = c;
  }
  const s = FLAG_SYMBOLS[sym];
  if (s) {
    const ox = spos === 'k' ? 2 : 8, oy = spos === 'k' ? 1 : 4;
    const scale = spos === 'k' ? 1 : 1;
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (s[y][x] === '#') {
      for (let a = 0; a < scale; a++) f[(oy + y) * FW + ox + x + (spos === 'k' ? 0 : 0.5 | 0)] = sc;
    }
  }
  return f;
}
function randomSimpleOpts() {
  const cols = shuffle([...Array(FLAG_PAL.length).keys()]);
  const strong = [0, 3, 4, 5, 6, 7, 10, 11, 14, 15, 16, 22, 8, 12];
  const c = shuffle(strong.slice());
  return {
    layout: pick(FLAG_LAYOUTS), c1: c[0], c2: c[1], c3: c[2],
    sym: rand() < 0.55 ? pick(Object.keys(FLAG_SYMBOLS).filter(k => k !== 'none')) : 'none',
    sc: pick([0, 7, 3, 8, 4]), spos: rand() < 0.6 ? 'c' : 'k', _: cols[0]
  };
}
function flagToCanvas(f, cvs) {
  const c = cvs || document.createElement('canvas'); c.width = FW; c.height = FH;
  const x = c.getContext('2d'); const img = x.createImageData(FW, FH);
  for (let i = 0; i < FW * FH; i++) { const [r, g, b] = hexRgb(FLAG_PAL[f[i]] || '#ffffff'); img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255; }
  x.putImageData(img, 0, 0); return c;
}
function encodeFlag(f) { let s = ''; for (let i = 0; i < f.length; i++) s += String.fromCharCode(97 + f[i]); return s; }
function decodeFlag(s) { const f = new Uint8Array(FW * FH); for (let i = 0; i < f.length; i++) f[i] = (s.charCodeAt(i) - 97) || 0; return f; }
function drawFlagInto(canvasEl, f) { const x = canvasEl.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, canvasEl.width, canvasEl.height); x.drawImage(flagToCanvas(f), 0, 0, canvasEl.width, canvasEl.height); }

// ================= Flaggen-Setup-UI =================
const FlagUI = {
  simple: null, detail: null, tool: 'pen', color: 4, undo: [], lineStart: -1,
  initSimple() {
    if (!this.simple) this.simple = { layout: 'h3', c1: 3, c2: 4, c3: 7, sym: 'star', sc: 7, spos: 'c' };
    const lay = $('#sLayouts'); lay.innerHTML = '';
    for (const l of FLAG_LAYOUTS) {
      const d = document.createElement('div'); d.className = 'opt' + (this.simple.layout === l ? ' sel' : '');
      const cv = document.createElement('canvas'); drawFlagInto(cv, makeSimpleFlag({ layout: l, c1: 14, c2: 0, c3: 4, sym: 'none' }));
      d.appendChild(cv); d.onclick = () => { this.simple.layout = l; SFX.play('click'); this.initSimple(); }; lay.appendChild(d);
    }
    const sy = $('#sSymbols'); sy.innerHTML = '';
    for (const s in FLAG_SYMBOLS) {
      const d = document.createElement('div'); d.className = 'opt' + (this.simple.sym === s ? ' sel' : '');
      if (s === 'none') d.innerHTML = '<span style="font-size:16px">–</span>';
      else { const cv = document.createElement('canvas'); drawFlagInto(cv, makeSimpleFlag({ layout: 'solid', c1: 15, sym: s, sc: 7, spos: 'c' })); d.appendChild(cv); }
      d.onclick = () => { this.simple.sym = s; SFX.play('click'); this.initSimple(); }; sy.appendChild(d);
    }
    for (const [id, key] of [['#sC1', 'c1'], ['#sC2', 'c2'], ['#sC3', 'c3'], ['#sC4', 'sc']]) {
      const el = $(id); el.innerHTML = '';
      FLAG_PAL.forEach((col, i) => {
        const s = document.createElement('div'); s.className = 'swatch' + (this.simple[key] === i ? ' sel' : ''); s.style.background = col;
        s.onclick = () => { this.simple[key] = i; SFX.play('click'); this.initSimple(); }; el.appendChild(s);
      });
    }
    $('#sPosC').classList.toggle('active', this.simple.spos === 'c');
    $('#sPosK').classList.toggle('active', this.simple.spos === 'k');
    drawFlagInto($('#simplePreview'), makeSimpleFlag(this.simple));
  },
  initDetail() {
    if (!this.detail) this.detail = makeSimpleFlag(this.simple || { layout: 'h3', c1: 0, c2: 0, c3: 0, sym: 'none' });
    const pal = $('#dPalette'); pal.innerHTML = '';
    FLAG_PAL.forEach((col, i) => {
      const s = document.createElement('div'); s.className = 'swatch' + (this.color === i ? ' sel' : ''); s.style.background = col;
      s.onclick = () => { this.color = i; SFX.play('click'); this.initDetail(); }; pal.appendChild(s);
    });
    $$('.tool').forEach(b => b.classList.toggle('active', b.dataset.tool === this.tool));
    this.drawEditor();
  },
  drawEditor() {
    const cv = $('#pixEditor'), x = cv.getContext('2d'); const s = 16;
    for (let i = 0; i < FW * FH; i++) { x.fillStyle = FLAG_PAL[this.detail[i]]; x.fillRect((i % FW) * s, Math.floor(i / FW) * s, s, s); }
    x.strokeStyle = 'rgba(0,0,0,0.18)'; x.lineWidth = 1; x.beginPath();
    for (let i = 0; i <= FW; i++) { x.moveTo(i * s + .5, 0); x.lineTo(i * s + .5, FH * s); }
    for (let i = 0; i <= FH; i++) { x.moveTo(0, i * s + .5); x.lineTo(FW * s, i * s + .5); }
    x.stroke();
    if (this.lineStart >= 0) { x.strokeStyle = '#ff0'; x.lineWidth = 3; x.strokeRect((this.lineStart % FW) * s + 1, Math.floor(this.lineStart / FW) * s + 1, s - 2, s - 2); }
    drawFlagInto($('#detailPreview'), this.detail);
  },
  pushUndo() { this.undo.push(this.detail.slice()); if (this.undo.length > 40) this.undo.shift(); },
  cellFromEvent(e) {
    const cv = $('#pixEditor'), r = cv.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / r.width * FW), y = Math.floor((e.clientY - r.top) / r.height * FH);
    if (x < 0 || y < 0 || x >= FW || y >= FH) return -1; return y * FW + x;
  },
  fill(i, col) {
    const f = this.detail, from = f[i]; if (from === col) return;
    const st = [i]; while (st.length) {
      const c = st.pop(); if (f[c] !== from) continue; f[c] = col; const x = c % FW, y = (c / FW) | 0;
      if (x > 0) st.push(c - 1); if (x < FW - 1) st.push(c + 1); if (y > 0) st.push(c - FW); if (y < FH - 1) st.push(c + FW);
    }
  },
  line(a, b, col) {
    let x0 = a % FW, y0 = (a / FW) | 0; const x1 = b % FW, y1 = (b / FW) | 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let err = dx + dy;
    for (; ;) { this.detail[y0 * FW + x0] = col; if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
  },
  bindEditor() {
    const cv = $('#pixEditor'); let down = false;
    const act = (e, first) => {
      const i = this.cellFromEvent(e); if (i < 0) return;
      if (this.tool === 'pen') { if (first) this.pushUndo(); this.detail[i] = this.color; }
      else if (this.tool === 'fill' && first) { this.pushUndo(); this.fill(i, this.color); }
      else if (this.tool === 'pick' && first) { this.color = this.detail[i]; this.tool = 'pen'; this.initDetail(); return; }
      else if (this.tool === 'line' && first) {
        if (this.lineStart < 0) this.lineStart = i; else { this.pushUndo(); this.line(this.lineStart, i, this.color); this.lineStart = -1; }
      }
      this.drawEditor();
    };
    cv.addEventListener('pointerdown', e => { down = true; cv.setPointerCapture(e.pointerId); act(e, true); });
    cv.addEventListener('pointermove', e => { if (down && this.tool === 'pen') act(e, false); });
    cv.addEventListener('pointerup', () => { down = false; });
    $$('.tool').forEach(b => b.onclick = () => { this.tool = b.dataset.tool; this.lineStart = -1; SFX.play('click'); this.initDetail(); });
    $('#dUndo').onclick = () => { if (this.undo.length) { this.detail = this.undo.pop(); this.drawEditor(); SFX.play('click'); } };
    $('#dClear').onclick = () => { this.pushUndo(); this.detail.fill(0); this.drawEditor(); SFX.play('click'); };
    $('#dMirror').onclick = () => {
      this.pushUndo(); for (let y = 0; y < FH; y++) for (let x = 0; x < FW / 2; x++) this.detail[y * FW + FW - 1 - x] = this.detail[y * FW + x];
      this.drawEditor(); SFX.play('click');
    };
    $('#dTemplate').onclick = () => { this.pushUndo(); this.detail = makeSimpleFlag(randomSimpleOpts()); this.drawEditor(); SFX.play('click'); };
  }
};
