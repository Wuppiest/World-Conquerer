const { chromium } = require('playwright');
const topojson = require('topojson-client');
const fs = require('fs');
const W = 1200, H = 464, TOP = 83.4, DEG = 0.3, SS = 4;
const land = JSON.parse(fs.readFileSync('node_modules/world-atlas/land-50m.json'));
const countries = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-50m.json'));
const landGeo = topojson.feature(land, land.objects.land);
const borders = topojson.mesh(countries, countries.objects.countries, (a, b) => a !== b);
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const res = await page.evaluate(({ landGeo, borders, W, H, TOP, DEG, SS }) => {
    function proj(lon, lat, s) { return [((lon + 180) / DEG) * s, ((TOP - lat) / DEG) * s]; }
    function drawPolys(ctx, geom, s) {
      const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
      for (const poly of polys) {
        for (const off of [-360, 0, 360]) {
          ctx.beginPath();
          for (const ring of poly) {
            let prev = null, shift = 0;
            ring.forEach((p, i) => {
              if (prev !== null) { const dl = p[0] - prev; if (dl > 180) shift -= 360; else if (dl < -180) shift += 360; }
              prev = p[0];
              const [x, y] = proj(p[0] + shift + off, p[1], s); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            });
            ctx.closePath();
          }
          ctx.fill('evenodd');
        }
      }
    }
    const c = document.createElement('canvas'); c.width = W * SS; c.height = H * SS;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff';
    const feats = landGeo.type === 'FeatureCollection' ? landGeo.features : [landGeo];
    for (const f of feats) drawPolys(ctx, f.geometry, SS);
    const d = ctx.getImageData(0, 0, W * SS, H * SS).data;
    const mask = new Array(W * H).fill(0);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let sum = 0;
      for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) sum += d[(((y * SS + j) * W * SS) + x * SS + i) * 4 + 3];
      mask[y * W + x] = sum / (SS * SS) > 90 ? 1 : 0;
    }
    const b = document.createElement('canvas'); b.width = W; b.height = H;
    const bx = b.getContext('2d'); bx.strokeStyle = '#fff'; bx.lineWidth = 1;
    const lines = borders.type === 'MultiLineString' ? borders.coordinates : [borders.coordinates];
    for (const ln of lines) { bx.beginPath(); let pl=null; ln.forEach((p, i) => { const [x, y] = proj(p[0], p[1], 1); (i && Math.abs(p[0]-pl)<180) ? bx.lineTo(x, y) : bx.moveTo(x, y); pl=p[0]; }); bx.stroke(); }
    const bd = bx.getImageData(0, 0, W, H).data;
    const bmask = new Array(W * H).fill(0);
    for (let i = 0; i < W * H; i++) bmask[i] = (bd[i * 4 + 3] > 110 && mask[i]) ? 1 : 0;
    return { mask, bmask };
  }, { landGeo, borders, W, H, TOP, DEG, SS });
  await browser.close();
  // RLE encode: alternating run lengths starting with 0-run, varint bytes
  function rle(arr) {
    const out = []; let cur = 0, run = 0;
    const push = n => { while (n >= 128) { out.push((n & 127) | 128); n >>= 7; } out.push(n); };
    for (const v of arr) { if (v === cur) run++; else { push(run); cur = v; run = 1; } }
    push(run);
    return Buffer.from(out).toString('base64');
  }
  const landCount = res.mask.reduce((a, b) => a + b, 0);
  const m = rle(res.mask), bm = rle(res.bmask);
  console.log('land cells', landCount, 'mask b64', m.length, 'border b64', bm.length);
  fs.writeFileSync('mapdata.js', `const MAP_W=${W},MAP_H=${H},MAP_TOP=${TOP},MAP_DEG=${DEG};\nconst MAP_LAND="${m}";\nconst MAP_BORDERS="${bm}";\n`);
  // preview
  let s = ''; for (let y = 0; y < H; y += 8) { for (let x = 0; x < W; x += 6) s += res.mask[y * W + x] ? (res.bmask[y*W+x]?'+':'#') : '.'; s += '\n'; } console.log(s);
})();
